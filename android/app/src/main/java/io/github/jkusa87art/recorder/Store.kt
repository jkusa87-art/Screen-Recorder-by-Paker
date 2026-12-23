package io.github.jkusa87art.recorder

import android.content.ContentUris
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.media.MediaMuxer
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.DocumentsContract
import android.provider.MediaStore
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.nio.ByteBuffer

/** Nagrania w Pobrane/Paker/Nagrywanie ekranu albo w wybranym folderze: zapis, lista, miniatury, łączenie obrazu z dźwiękiem, przycinanie. */
object Store {
    private val MEDIA = Regex("\\.(mp4|m4v|webm|mkv|3gp|gif)$", RegexOption.IGNORE_CASE)

    private fun legacyDir(image: Boolean): File {
        @Suppress("DEPRECATION")
        val d = File(Environment.getExternalStoragePublicDirectory(if (image) Environment.DIRECTORY_PICTURES else Environment.DIRECTORY_MOVIES), "Paker")
        d.mkdirs(); return d
    }

    /** Kopiuje plik do Galerii; zwraca adres (content:// albo file://) lub null. */
    fun publish(ctx: Context, src: File, name: String, mime: String): String? {
        return try {
            val u = PakerFolder.save(ctx, name, mime) { out -> src.inputStream().use { it.copyTo(out, 1 shl 16) } }
            /* ten sam zapis adresu co na liście, żeby program rozpoznał świeże nagranie */
            if (u != null) (if (u.authority == MediaStore.AUTHORITY) ContentUris.withAppendedId(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), ContentUris.parseId(u)) else u).toString()
            else if (Build.VERSION.SDK_INT >= 29) null
            else {
                @Suppress("DEPRECATION")
                val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), PakerFolder.sub(ctx)).apply { mkdirs() }
                var f = File(dir, name); var k = 2
                while (f.exists()) { f = File(dir, name.substringBeforeLast('.') + " ($k)." + name.substringAfterLast('.')); k++ }
                src.copyTo(f)
                android.media.MediaScannerConnection.scanFile(ctx, arrayOf(f.absolutePath), arrayOf(mime), null)
                Uri.fromFile(f).toString()
            }
        } catch (e: Exception) { null }
    }

    fun list(ctx: Context): JSONArray {
        val out = ArrayList<JSONObject>()
        if (Build.VERSION.SDK_INT >= 29) {
            val q = { coll: Uri, rel: String, sel: String? ->
                val cols = arrayOf(MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME, MediaStore.MediaColumns.SIZE, MediaStore.MediaColumns.DATE_MODIFIED, MediaStore.MediaColumns.MIME_TYPE)
                try {
                    ctx.contentResolver.query(coll, cols, MediaStore.MediaColumns.RELATIVE_PATH + " LIKE ?" + (sel ?: ""), arrayOf("$rel%"), null)?.use { c ->
                        while (c.moveToNext()) {
                            val u = ContentUris.withAppendedId(coll, c.getLong(0))
                            out.add(JSONObject().put("uri", u.toString()).put("name", c.getString(1) ?: "video.mp4").put("size", c.getLong(2)).put("mtime", c.getLong(3) * 1000))
                        }
                    }
                } catch (e: Exception) { /* brak dostępu */ }
            }
            q(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), PakerFolder.relative(ctx), null)
            /* nagrania z wcześniejszych wersji */
            q(MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), Environment.DIRECTORY_MOVIES + "/Paker", null)
            q(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), Environment.DIRECTORY_PICTURES + "/Paker", " AND " + MediaStore.MediaColumns.MIME_TYPE + "='image/gif'")
        } else {
            @Suppress("DEPRECATION")
            val now = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), PakerFolder.sub(ctx))
            for ((img, dir) in listOf(false to now, false to legacyDir(false), true to legacyDir(true))) {
                dir.listFiles()?.forEach { f ->
                    if (f.isFile && MEDIA.containsMatchIn(f.name) && (!img || f.name.endsWith(".gif", true)))
                        out.add(JSONObject().put("uri", Uri.fromFile(f).toString()).put("name", f.name).put("size", f.length()).put("mtime", f.lastModified()))
                }
            }
        }
        for (f in PakerFolder.list(ctx)) if (MEDIA.containsMatchIn(f.name)) out.add(JSONObject().put("uri", f.uri.toString()).put("name", f.name).put("size", f.size).put("mtime", f.time))
        out.sortByDescending { it.getLong("mtime") }
        return JSONArray(out)
    }

    fun delete(ctx: Context, uri: Uri): Boolean = try {
        if (uri.scheme == "file") File(uri.path ?: "").delete() else if (DocumentsContract.isDocumentUri(ctx, uri)) DocumentsContract.deleteDocument(ctx.contentResolver, uri) else ctx.contentResolver.delete(uri, null, null) > 0
    } catch (e: Exception) { false }

    fun thumb(ctx: Context, uri: Uri): ByteArray? {
        return try {
            val type = ctx.contentResolver.getType(uri) ?: ""
            val bmp: Bitmap? = if (type == "image/gif" || uri.toString().endsWith(".gif", true)) {
                ctx.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it) }
            } else {
                val r = MediaMetadataRetriever()
                try { r.setDataSource(ctx, uri); r.getFrameAtTime(1_000_000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC) ?: r.frameAtTime } finally { r.release() }
            }
            if (bmp == null) return null
            val k = 256f / maxOf(bmp.width, bmp.height)
            val s = if (k < 1) Bitmap.createScaledBitmap(bmp, (bmp.width * k).toInt().coerceAtLeast(1), (bmp.height * k).toInt().coerceAtLeast(1), true) else bmp
            val o = ByteArrayOutputStream(); s.compress(Bitmap.CompressFormat.JPEG, 80, o); o.toByteArray()
        } catch (e: Exception) { null }
    }

    /** Łączy obraz (mp4 bez dźwięku) z dźwiękiem (m4a) w jeden plik mp4. */
    fun mux(video: File, audio: File, out: File): Boolean {
        val ve = MediaExtractor(); val ae = MediaExtractor()
        var muxer: MediaMuxer? = null
        return try {
            ve.setDataSource(video.path); ae.setDataSource(audio.path)
            muxer = MediaMuxer(out.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
            val vi = (0 until ve.trackCount).first { ve.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("video/") == true }
            val ai = (0 until ae.trackCount).first { ae.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true }
            ve.selectTrack(vi); ae.selectTrack(ai)
            val vt = muxer.addTrack(ve.getTrackFormat(vi)); val at = muxer.addTrack(ae.getTrackFormat(ai))
            muxer.start()
            val buf = ByteBuffer.allocate(4 shl 20); val info = MediaCodec.BufferInfo()
            var vDone = false; var aDone = false
            while (!vDone || !aDone) {
                val useV = !vDone && (aDone || ve.sampleTime <= ae.sampleTime)
                val ex = if (useV) ve else ae
                val n = ex.readSampleData(buf, 0)
                if (n < 0) { if (useV) vDone = true else aDone = true; continue }
                info.offset = 0; info.size = n; info.presentationTimeUs = ex.sampleTime
                info.flags = if (ex.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0
                muxer.writeSampleData(if (useV) vt else at, buf, info)
                ex.advance()
            }
            muxer.stop(); true
        } catch (e: Exception) { false }
        finally { try { muxer?.release() } catch (e: Exception) { /* ignoruj */ }; ve.release(); ae.release() }
    }

    /** Przycina bez ponownego kodowania (początek na najbliższej klatce kluczowej). */
    fun trim(ctx: Context, src: Uri, startMs: Long, endMs: Long, out: File): Boolean {
        val ex = MediaExtractor(); var muxer: MediaMuxer? = null
        return try {
            ex.setDataSource(ctx, src, null)
            muxer = MediaMuxer(out.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
            val map = HashMap<Int, Int>()
            for (i in 0 until ex.trackCount) {
                val f = ex.getTrackFormat(i); val m = f.getString(MediaFormat.KEY_MIME) ?: continue
                if (m.startsWith("video/") || m.startsWith("audio/")) { ex.selectTrack(i); map[i] = muxer.addTrack(f) }
            }
            if (map.isEmpty()) return false
            muxer.start()
            val startUs = startMs * 1000; val endUs = endMs * 1000
            ex.seekTo(startUs, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
            val buf = ByteBuffer.allocate(4 shl 20); val info = MediaCodec.BufferInfo()
            var base = -1L; var wrote = false
            while (true) {
                val n = ex.readSampleData(buf, 0); if (n < 0) break
                val t = ex.sampleTime
                if (t > endUs) { ex.advance(); if (ex.sampleTime < 0) break; continue }
                if (base < 0) base = t
                info.offset = 0; info.size = n; info.presentationTimeUs = (t - base).coerceAtLeast(0)
                info.flags = if (ex.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0
                muxer.writeSampleData(map[ex.sampleTrackIndex] ?: break, buf, info); wrote = true
                ex.advance()
            }
            muxer.stop(); wrote
        } catch (e: Exception) { false }
        finally { try { muxer?.release() } catch (e: Exception) { /* ignoruj */ }; ex.release() }
    }
}
