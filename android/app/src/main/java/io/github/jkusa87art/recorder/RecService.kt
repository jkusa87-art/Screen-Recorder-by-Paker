package io.github.jkusa87art.recorder

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.media.MediaRecorder
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.DisplayMetrics
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt

/** Stan nagrywania, który interfejs (WebView) odczytuje co chwilę. */
object RecState {
    @Volatile var state = "idle"   // idle | count | rec | pause | save
    @Volatile var count = 0
    @Volatile var since = 0L
    @Volatile var before = 0L
    @Volatile var last = ""
    @Volatile var error = ""
    fun elapsed(): Long = before + if (state == "rec") SystemClock.elapsedRealtime() - since else 0L
    fun json(): String {
        val e = error; error = ""
        return JSONObject().put("state", state).put("count", count).put("t", elapsed()).put("last", last).put("error", e).toString()
    }
}

/** Nagrywanie ekranu w usłudze pierwszoplanowej: MediaProjection + MediaRecorder (+ dźwięk z telefonu przez AudioPlaybackCapture). */
class RecService : Service() {
    companion object {
        const val ACTION_START = "start"; const val ACTION_PAUSE = "pause"; const val ACTION_RESUME = "resume"; const val ACTION_STOP = "stop"
        const val CHANNEL = "rec2"; const val DONE = "done"; const val NID = 7; const val NID_DONE = 8
    }
    private val h = Handler(Looper.getMainLooper())
    private var projection: MediaProjection? = null
    private var vd: VirtualDisplay? = null
    private var recorder: MediaRecorder? = null
    private var audio: AudioCapture? = null
    private var videoTmp: File? = null
    private var audioTmp: File? = null
    private var opts = JSONObject()
    private var wake: PowerManager.WakeLock? = null
    private var stopping = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> begin(intent)
            ACTION_PAUSE -> pause()
            ACTION_RESUME -> resume()
            ACTION_STOP -> finish()
        }
        return START_NOT_STICKY
    }

    private fun hasMic() = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    private fun begin(i: Intent) {
        if (RecState.state != "idle") return
        opts = try { JSONObject(i.getStringExtra("opts") ?: "{}") } catch (e: Exception) { JSONObject() }
        val code = i.getIntExtra("code", Activity.RESULT_CANCELED)
        @Suppress("DEPRECATION") val data: Intent? = if (Build.VERSION.SDK_INT >= 33) i.getParcelableExtra("data", Intent::class.java) else i.getParcelableExtra("data")
        channel()
        val audioMode = opts.optString("audio", "none")
        val type = if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION or (if (audioMode != "none" && hasMic() && Build.VERSION.SDK_INT >= 30) ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE else 0) else 0
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NID, note(getString(R.string.n_starting)), type) else startForeground(NID, note(getString(R.string.n_starting)))
        } catch (e: Exception) { RecState.error = "Nie udało się rozpocząć nagrywania."; stopSelf(); return }
        val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val p = try { if (data != null) mpm.getMediaProjection(code, data) else null } catch (e: Exception) { null }
        if (p == null) { RecState.error = "Brak zgody na nagrywanie ekranu."; quit(); return }
        projection = p
        p.registerCallback(object : MediaProjection.Callback() { override fun onStop() { h.post { if (RecState.state == "rec" || RecState.state == "pause") finish() } } }, h)
        wake = (getSystemService(Context.POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "paker:rec").apply { setReferenceCounted(false); acquire(6 * 3600_000L) }
        var n = opts.optInt("countdown", 0)
        RecState.state = "count"
        val tick = object : Runnable {
            override fun run() {
                if (RecState.state != "count") return
                if (n <= 0) { RecState.count = 0; startRecording(); return }
                RecState.count = n; notify(getString(R.string.n_count, n)); n--
                h.postDelayed(this, 1000)
            }
        }
        h.postDelayed(tick, 400)
    }

    @SuppressLint("WrongConstant")
    private fun startRecording() {
        val p = projection ?: return
        val dm = getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
        val m = DisplayMetrics()
        @Suppress("DEPRECATION") dm.getDisplay(android.view.Display.DEFAULT_DISPLAY).getRealMetrics(m)
        val w = m.widthPixels; val hgt = m.heightPixels
        val dpi = m.densityDpi
        val fps = opts.optInt("fps", 30).coerceIn(15, 60)
        val q = opts.optInt("q", 3).coerceIn(1, 4)
        var audioMode = opts.optString("audio", "none")
        if (audioMode != "none" && !hasMic()) { RecState.error = "Brak dostępu do mikrofonu."; audioMode = "none" }
        if (Build.VERSION.SDK_INT < 29) { if (audioMode == "internal") audioMode = "none"; if (audioMode == "both") audioMode = "mic" }
        val wanted = opts.optInt("res", 0)
        val caps = listOf(if (wanted > 0) wanted else 0, 1080, 720).distinct()
        videoTmp = File(cacheDir, "rec-video.mp4").also { it.delete() }
        var ok = false
        for (cap in caps) {
            val short = minOf(w, hgt); val k = if (cap > 0 && short > cap) cap.toDouble() / short else 1.0
            val vw = ((w * k) / 16).roundToInt() * 16; val vh = ((hgt * k) / 16).roundToInt() * 16
            val bpp = doubleArrayOf(0.04, 0.07, 0.11, 0.18)[q - 1]
            val br = (vw.toDouble() * vh * fps * bpp).coerceIn(1e6, 40e6).toInt()
            val r = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(this) else @Suppress("DEPRECATION") MediaRecorder()
            try {
                if (audioMode == "mic") r.setAudioSource(MediaRecorder.AudioSource.MIC)
                r.setVideoSource(MediaRecorder.VideoSource.SURFACE)
                r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                r.setOutputFile(videoTmp!!.path)
                r.setVideoEncoder(MediaRecorder.VideoEncoder.H264)
                r.setVideoSize(vw, vh); r.setVideoFrameRate(fps); r.setVideoEncodingBitRate(br)
                if (audioMode == "mic") { r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC); r.setAudioSamplingRate(44100); r.setAudioEncodingBitRate(128000); r.setAudioChannels(1) }
                r.prepare()
                recorder = r
                vd = p.createVirtualDisplay("Paker", vw, vh, dpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, r.surface, null, null)
                ok = true; break
            } catch (e: Exception) { try { r.release() } catch (x: Exception) { /* ignoruj */ } }
        }
        if (!ok) { RecState.error = "Nie udało się rozpocząć nagrywania."; quit(); return }
        if (Build.VERSION.SDK_INT >= 29 && (audioMode == "internal" || audioMode == "both")) {
            audioTmp = File(cacheDir, "rec-audio.m4a").also { it.delete() }
            audio = try { AudioCapture(p, audioMode == "both", audioTmp!!).also { it.start() } } catch (e: Exception) { null }
        }
        try { recorder!!.start() } catch (e: Exception) { RecState.error = "Nie udało się rozpocząć nagrywania."; quit(); return }
        RecState.before = 0; RecState.since = SystemClock.elapsedRealtime(); RecState.state = "rec"
        timer()
    }

    private val timerTick = object : Runnable {
        override fun run() {
            if (RecState.state != "rec" && RecState.state != "pause") return
            val t = RecState.elapsed()
            val auto = opts.optInt("autoStop", 0) * 60_000L
            if (auto > 0 && t >= auto) { finish(); return }
            notify((if (RecState.state == "pause") getString(R.string.n_paused) else getString(R.string.n_rec)) + " · " + fmt(t))
            h.postDelayed(this, 1000)
        }
    }
    private fun timer() { h.removeCallbacks(timerTick); h.post(timerTick) }
    private fun fmt(ms: Long): String { val s = ms / 1000; return if (s >= 3600) String.format(Locale.ROOT, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60) else String.format(Locale.ROOT, "%02d:%02d", s / 60, s % 60) }

    private fun pause() {
        if (RecState.state != "rec") return
        try { recorder?.pause() } catch (e: Exception) { return }
        audio?.paused = true
        RecState.before = RecState.elapsed(); RecState.state = "pause"; timer()
    }
    private fun resume() {
        if (RecState.state != "pause") return
        try { recorder?.resume() } catch (e: Exception) { return }
        audio?.paused = false
        RecState.since = SystemClock.elapsedRealtime(); RecState.state = "rec"; timer()
    }

    private fun finish() {
        if (stopping) return
        if (RecState.state == "count") { RecState.state = "idle"; quit(); return }
        if (RecState.state != "rec" && RecState.state != "pause") { quit(); return }
        stopping = true
        RecState.before = RecState.elapsed(); RecState.state = "save"
        notify(getString(R.string.n_saving))
        var good = true
        try { recorder?.stop() } catch (e: Exception) { good = false }
        try { recorder?.release() } catch (e: Exception) { /* ignoruj */ }
        recorder = null
        try { vd?.release() } catch (e: Exception) { /* ignoruj */ }
        vd = null
        val a = audio; audio = null
        try { projection?.stop() } catch (e: Exception) { /* ignoruj */ }
        projection = null
        Thread {
            try { a?.stop() } catch (e: Exception) { /* ignoruj */ }
            var result: String? = null
            val v = videoTmp
            if (good && v != null && v.length() > 0) {
                val name = (opts.optString("prefix", "Recording") + " " + SimpleDateFormat("yyyy-MM-dd HH-mm-ss", Locale.ROOT).format(Date())).replace(Regex("[\\\\/:*?\"<>|]"), "_") + ".mp4"
                var src = v
                val at = audioTmp
                if (a != null && at != null && at.length() > 0) {
                    val m = File(cacheDir, "rec-final.mp4"); m.delete()
                    if (Store.mux(v, at, m)) src = m
                }
                result = Store.publish(this, src, name, "video/mp4")
            }
            listOfNotNull(videoTmp, audioTmp, File(cacheDir, "rec-final.mp4")).forEach { it.delete() }
            h.post {
                if (result != null) { RecState.last = result; comeBack() } else RecState.error = "Nie udało się zapisać nagrania."
                RecState.state = "idle"; quit()
            }
        }.start()
    }

    private fun quit() {
        h.removeCallbacksAndMessages(null)
        try { recorder?.release() } catch (e: Exception) { /* ignoruj */ }
        try { vd?.release() } catch (e: Exception) { /* ignoruj */ }
        try { projection?.stop() } catch (e: Exception) { /* ignoruj */ }
        recorder = null; vd = null; projection = null
        if (RecState.state != "save") RecState.state = "idle"
        try { wake?.release() } catch (e: Exception) { /* ignoruj */ }
        stopping = false
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE) else @Suppress("DEPRECATION") stopForeground(true)
        stopSelf()
    }

    override fun onDestroy() { if (RecState.state == "rec" || RecState.state == "pause") finish(); super.onDestroy() }

    /* ---------- powiadomienie z przyciskami ---------- */
    private fun channel() {
        if (Build.VERSION.SDK_INT >= 26) {
            val nm = getSystemService(NotificationManager::class.java)
            nm.deleteNotificationChannel("rec") // stary, cichy kanał
            nm.createNotificationChannel(NotificationChannel(CHANNEL, getString(R.string.n_channel), NotificationManager.IMPORTANCE_DEFAULT).apply { setShowBadge(false); setSound(null, null); enableVibration(false); lockscreenVisibility = Notification.VISIBILITY_PUBLIC })
            nm.createNotificationChannel(NotificationChannel(DONE, getString(R.string.app_name), NotificationManager.IMPORTANCE_HIGH).apply { setSound(null, null) })
        }
    }
    private fun pi(action: String, req: Int): PendingIntent =
        PendingIntent.getService(this, req, Intent(this, RecService::class.java).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    /** Zatrzymanie przez okno programu: nagranie się zapisuje, a program od razu wraca na ekran. */
    private fun stopAndOpen(): PendingIntent =
        PendingIntent.getActivity(this, 5, Intent(this, MainActivity::class.java).setAction(MainActivity.STOP).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    /** Po zapisaniu: otwórz program, a gdy Android na to nie pozwala, pokaż powiadomienie, które go otwiera. */
    private fun comeBack() {
        if (MainActivity.visible) return
        val i = Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        try { startActivity(i) } catch (e: Exception) { /* pokażemy powiadomienie */ }
        val app = applicationContext
        Handler(Looper.getMainLooper()).postDelayed({
            if (!MainActivity.visible) try {
                val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(app, DONE) else @Suppress("DEPRECATION") Notification.Builder(app)
                app.getSystemService(NotificationManager::class.java).notify(NID_DONE, b.setSmallIcon(android.R.drawable.presence_video_online).setContentTitle(app.getString(R.string.app_name)).setContentText(app.getString(R.string.n_saved)).setAutoCancel(true)
                    .setContentIntent(PendingIntent.getActivity(app, 6, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)).build())
            } catch (e: Exception) { /* bez powiadomień */ }
        }, 1200)
    }
    private fun note(text: String): Notification {
        val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CHANNEL) else @Suppress("DEPRECATION") Notification.Builder(this)
        b.setSmallIcon(android.R.drawable.presence_video_online).setContentTitle(getString(R.string.app_name)).setContentText(text).setOngoing(true).setOnlyAlertOnce(true)
            .setContentIntent(PendingIntent.getActivity(this, 1, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE))
        val st = RecState.state
        if (st == "rec") b.addAction(Notification.Action.Builder(null, getString(R.string.n_pause), pi(ACTION_PAUSE, 2)).build())
        if (st == "pause") b.addAction(Notification.Action.Builder(null, getString(R.string.n_resume), pi(ACTION_RESUME, 3)).build())
        if (st == "rec" || st == "pause" || st == "count") b.addAction(Notification.Action.Builder(null, getString(R.string.n_stop), if (st == "count") pi(ACTION_STOP, 4) else stopAndOpen()).build())
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
        b.setCategory(Notification.CATEGORY_SERVICE).setVisibility(Notification.VISIBILITY_PUBLIC).setColor(0xFFE5323B.toInt())
        if (st == "rec") b.setUsesChronometer(true).setShowWhen(true).setWhen(System.currentTimeMillis() - RecState.elapsed())
        return b.build()
    }
    private fun notify(text: String) { try { getSystemService(NotificationManager::class.java).notify(NID, note(text)) } catch (e: Exception) { /* bez powiadomień */ } }
}

/** Dźwięk z telefonu (Android 10+) i opcjonalnie mikrofon, zmiksowane i zakodowane do AAC (plik m4a). */
class AudioCapture(projection: MediaProjection, private val withMic: Boolean, private val out: File) {
    private val rate = 44100
    @Volatile var paused = false
    @Volatile private var running = false
    private var thread: Thread? = null
    private val internal: AudioRecord
    private val mic: AudioRecord?
    private val frames = 1024

    init {
        if (Build.VERSION.SDK_INT < 29) throw IllegalStateException("api")
        val cfg = AudioPlaybackCaptureConfiguration.Builder(projection)
            .addMatchingUsage(AudioAttributes.USAGE_MEDIA).addMatchingUsage(AudioAttributes.USAGE_GAME).addMatchingUsage(AudioAttributes.USAGE_UNKNOWN).build()
        val fmt = AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(rate).setChannelMask(AudioFormat.CHANNEL_IN_STEREO).build()
        val minBuf = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_STEREO, AudioFormat.ENCODING_PCM_16BIT).coerceAtLeast(frames * 4) * 2
        @SuppressLint("MissingPermission")
        val ir = AudioRecord.Builder().setAudioFormat(fmt).setBufferSizeInBytes(minBuf).setAudioPlaybackCaptureConfig(cfg).build()
        internal = ir
        @SuppressLint("MissingPermission")
        val m = if (withMic) AudioRecord(MediaRecorder.AudioSource.MIC, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT,
            AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT).coerceAtLeast(frames * 2) * 2) else null
        mic = m
    }

    fun start() {
        running = true
        internal.startRecording(); mic?.startRecording()
        thread = Thread { loop() }.also { it.start() }
    }
    fun stop() { running = false; thread?.join(4000) }

    private fun loop() {
        val fmt = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, rate, 2).apply {
            setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
            setInteger(MediaFormat.KEY_BIT_RATE, 160000); setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, frames * 4 * 4)
        }
        val enc = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
        enc.configure(fmt, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); enc.start()
        val muxer = MediaMuxer(out.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        var track = -1; var started = false; var written = 0L
        val info = MediaCodec.BufferInfo()
        val st = ShortArray(frames * 2); val mo = ShortArray(frames); val mix = ShortArray(frames * 2)
        val bytes = java.nio.ByteBuffer.allocate(frames * 4).order(java.nio.ByteOrder.LITTLE_ENDIAN)
        var waits = 0
        fun drain(end: Boolean) {
            while (true) {
                val o = enc.dequeueOutputBuffer(info, if (end) 10_000 else 0)
                if (o == MediaCodec.INFO_TRY_AGAIN_LATER) { if (!end || ++waits > 200) return else continue }
                if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) { track = muxer.addTrack(enc.outputFormat); muxer.start(); started = true; continue }
                if (o < 0) continue
                val b = enc.getOutputBuffer(o)
                if (b != null && info.size > 0 && started && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) { b.position(info.offset); b.limit(info.offset + info.size); muxer.writeSampleData(track, b, info) }
                enc.releaseOutputBuffer(o, false)
                if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
            }
        }
        try {
            while (running) {
                val n = internal.read(st, 0, st.size)
                if (n <= 0) { Thread.sleep(5); continue }
                val f = n / 2
                if (mic != null) {
                    var got = 0
                    while (got < f) { val r = mic.read(mo, got, f - got); if (r <= 0) break; got += r }
                    for (i in 0 until f) { val mv = if (i < got) mo[i].toInt() else 0
                        mix[i * 2] = (st[i * 2] + mv).coerceIn(-32768, 32767).toShort(); mix[i * 2 + 1] = (st[i * 2 + 1] + mv).coerceIn(-32768, 32767).toShort() }
                } else System.arraycopy(st, 0, mix, 0, f * 2)
                if (paused) continue
                bytes.clear(); for (i in 0 until f * 2) bytes.putShort(mix[i]); bytes.flip()
                while (bytes.hasRemaining()) {
                    val ix = enc.dequeueInputBuffer(10_000); if (ix < 0) { drain(false); continue }
                    val ib = enc.getInputBuffer(ix) ?: continue
                    ib.clear(); val len = minOf(ib.remaining(), bytes.remaining())
                    val chunk = bytes.slice(); chunk.limit(len); ib.put(chunk); bytes.position(bytes.position() + len)
                    enc.queueInputBuffer(ix, 0, len, written * 1_000_000L / rate, 0)
                    written += len / 4
                }
                drain(false)
            }
            val ix = enc.dequeueInputBuffer(10_000)
            if (ix >= 0) enc.queueInputBuffer(ix, 0, 0, written * 1_000_000L / rate, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
            drain(true)
        } catch (e: Exception) { /* zapisze to, co jest */ }
        finally {
            try { internal.stop(); internal.release() } catch (e: Exception) { /* ignoruj */ }
            try { mic?.stop(); mic?.release() } catch (e: Exception) { /* ignoruj */ }
            try { enc.stop(); enc.release() } catch (e: Exception) { /* ignoruj */ }
            try { if (started) muxer.stop(); muxer.release() } catch (e: Exception) { /* ignoruj */ }
        }
    }
}
