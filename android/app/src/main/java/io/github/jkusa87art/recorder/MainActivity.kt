package io.github.jkusa87art.recorder

import android.Manifest
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.util.concurrent.Executors

/** Nagrywanie ekranu by Paker – interfejs to wspólny kod z folderu shared/ (WebView), nagrywanie w RecService. */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private val io = Executors.newSingleThreadExecutor()
    private var pendingOpts: JSONObject? = null

    companion object {
        private var goneAt = -60_000L
        const val STOP = "io.github.jkusa87art.recorder.STOP"
        @Volatile var visible = false
        const val HOST = "appassets.androidplatform.net"
        const val REQ_PROJ = 21
        const val REQ_PERM = 22
        const val REQ_STORAGE = 23
        val OK_SCHEME = Regex("^(https?|mailto):", RegexOption.IGNORE_CASE)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null && intent?.action == STOP) service(RecService.ACTION_STOP)
        val dark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val bar = Color.parseColor(if (dark) "#141B2A" else "#FFFFFF")
        window.statusBarColor = bar
        window.navigationBarColor = bar
        @Suppress("DEPRECATION")
        if (!dark && Build.VERSION.SDK_INT >= 26) window.decorView.systemUiVisibility = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR

        web = WebView(this)
        web.setBackgroundColor(Color.parseColor(if (dark) "#0B101B" else "#F6F7FA"))
        setContentView(PakerEdge.wrap(this, web))

        val loader = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.allowFileAccess = false
        s.allowContentAccess = false
        s.mediaPlaybackRequiresUserGesture = false
        s.userAgentString = s.userAgentString + " RecorderByPaker"

        web.webViewClient = object : WebViewClient() {
            /* Gdy systemowi zabraknie pamięci, zamyka proces strony. Bez tej obsługi Android zamykał wtedy cały program, razem z trwającym nagraniem. */
            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                android.util.Log.w("PakerRecorder", "WebView renderer gone, crash=" + detail.didCrash())
                (view.parent as? android.view.ViewGroup)?.removeView(view); view.destroy()
                gone = true; if (visible) window.decorView.post { revive() }
                return true
            }
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val u = request.url
                if (u.host == HOST && u.path == "/uri") return serveUri(u.getQueryParameter("u"), request.requestHeaders["Range"] ?: request.requestHeaders["range"])
                if (u.host == HOST && u.path == "/thumb") return serveThumb(u.getQueryParameter("u"))
                return loader.shouldInterceptRequest(u)
            }
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == HOST) return false
                if (!request.isForMainFrame && request.url.scheme == "https" && request.url.host == "pakersoft.com") return false // instrukcja w ramce
                openExternal(request.url.toString()); return true
            }
        }
        web.addJavascriptInterface(Bridge(), "PakerAndroid")
        web.addJavascriptInterface(PakerFolder.Js(this), "PakerFolderAndroid")
        web.loadUrl("https://$HOST/assets/index.html")
        if (Build.VERSION.SDK_INT < 29 && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE, Manifest.permission.READ_EXTERNAL_STORAGE), REQ_STORAGE)
    }

    /** Plik wideo dla <video>: obsługa zakresów, żeby działało przewijanie. */
    private fun serveUri(s: String?, range: String?): WebResourceResponse? {
        if (s == null) return null
        return try {
            val u = Uri.parse(s)
            val type = contentResolver.getType(u) ?: if (s.endsWith(".gif", true)) "image/gif" else "video/mp4"
            val len = try { contentResolver.openAssetFileDescriptor(u, "r")?.use { it.length } ?: -1L } catch (e: Exception) { -1L }
            val m = range?.let { Regex("bytes=(\\d*)-(\\d*)").find(it) }
            val headers = mutableMapOf("Cache-Control" to "no-store", "Access-Control-Allow-Origin" to "https://$HOST", "Accept-Ranges" to "bytes")
            if (m != null && len > 0) {
                val a = m.groupValues[1].toLongOrNull() ?: 0L
                val z = (m.groupValues[2].toLongOrNull() ?: (len - 1)).coerceAtMost(len - 1)
                if (a > z) return WebResourceResponse(type, null, 416, "Range Not Satisfiable", headers, ByteArrayInputStream(ByteArray(0)))
                val st = contentResolver.openInputStream(u) ?: return null
                headers["Content-Range"] = "bytes $a-$z/$len"; headers["Content-Length"] = (z - a + 1).toString()
                return WebResourceResponse(type, null, 206, "Partial Content", headers, RangeStream(st, a, z, len))
            }
            val st = contentResolver.openInputStream(u) ?: return null
            if (len > 0) headers["Content-Length"] = len.toString()
            WebResourceResponse(type, null, 200, "OK", headers, st)
        } catch (e: Exception) { WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null) }
    }
    /** WebView sam przesuwa podany strumień o początek zakresu (skip liczone od początku pliku), więc podajemy cały plik i pilnujemy pozycji. */
    private class RangeStream(st: java.io.InputStream, private val from: Long, private val to: Long, private val len: Long) : java.io.FilterInputStream(st) {
        private var pos = 0L; private var started = false
        private fun forward(n: Long): Long { var left = n; while (left > 0) { val k = super.skip(left); if (k <= 0) break; left -= k }; pos += n - left; return n - left }
        private fun begin() { if (!started) { started = true; if (pos < from) forward(from - pos) } }
        override fun available(): Int = if (len > Int.MAX_VALUE) 0 else (if (started) to + 1 - pos else len - pos).coerceAtLeast(0).toInt()
        override fun skip(n: Long): Long = forward(n)
        override fun read(): Int { begin(); if (pos > to) return -1; val r = super.read(); if (r >= 0) pos++; return r }
        override fun read(b: ByteArray, off: Int, l: Int): Int { begin(); if (pos > to) return -1; val r = super.read(b, off, minOf(l.toLong(), to + 1 - pos).toInt()); if (r > 0) pos += r; return r }
    }
    private fun serveThumb(s: String?): WebResourceResponse? {
        if (s == null) return null
        val b = Store.thumb(this, Uri.parse(s)) ?: return WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null)
        return WebResourceResponse("image/jpeg", null, 200, "OK", mapOf("Cache-Control" to "max-age=3600", "Access-Control-Allow-Origin" to "https://$HOST"), ByteArrayInputStream(b))
    }

    private fun cb(id: Int, json: String) = runOnUiThread { web.evaluateJavascript("window.RecApp&&RecApp.cb($id," + JSONObject.quote(json) + ")", null) }

    /* ---------- start nagrywania: uprawnienia -> zgoda na przechwytywanie -> usługa ---------- */
    private fun begin(o: JSONObject) {
        pendingOpts = o
        val sp = getSharedPreferences("paker", Context.MODE_PRIVATE)
        val nm = getSystemService(android.app.NotificationManager::class.java)
        // bez powiadomień nie ma przycisków Pauza i Zatrzymaj; po odmowie Android już o nie nie pyta, więc prowadzimy do ustawień
        val asked = Build.VERSION.SDK_INT < 33 || (sp.getBoolean("nAsked", false) && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))
        if (Build.VERSION.SDK_INT >= 26 && !nm.areNotificationsEnabled() && asked && !skipNote) {
            question(R.string.n_off_t, R.string.n_off_x, { startActivity(Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, packageName)) }) { skipNote = true; begin(o) }
            return
        }
        if (Build.VERSION.SDK_INT >= 29 && !sp.getBoolean("oAsked", false) && !android.provider.Settings.canDrawOverlays(this)) {
            sp.edit().putBoolean("oAsked", true).apply()
            question(R.string.o_t, R.string.o_x, { startActivity(Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))) }) { begin(o) }
            return
        }
        sp.edit().putBoolean("nAsked", true).apply()
        val need = ArrayList<String>()
        if (o.optString("audio", "none") != "none" && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.RECORD_AUDIO)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.POST_NOTIFICATIONS)
        if (need.isNotEmpty()) requestPermissions(need.toTypedArray(), REQ_PERM) else askProjection()
    }
    private var skipNote = false
    private fun question(title: Int, text: Int, yes: () -> Unit, no: () -> Unit) {
        android.app.AlertDialog.Builder(this).setTitle(title).setMessage(text)
            .setPositiveButton(R.string.n_on) { _, _ -> try { yes() } catch (e: Exception) { no() } }
            .setNegativeButton(R.string.n_without) { _, _ -> no() }.show()
    }
    private fun askProjection() {
        val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        try { startActivityForResult(mpm.createScreenCaptureIntent(), REQ_PROJ) } catch (e: ActivityNotFoundException) { RecState.error = "Nie udało się rozpocząć nagrywania." }
    }
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_PERM) {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED && pendingOpts?.optString("audio", "none") != "none") {
                RecState.error = "Brak dostępu do mikrofonu."; pendingOpts?.put("audio", "none")
            }
            askProjection()
        }
        if (requestCode == REQ_STORAGE) web.evaluateJavascript("window.RecApp&&RecApp.test&&RecApp.test.refreshLib()", null)
    }
    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQ_PROJ) return
        if (resultCode != RESULT_OK || data == null) { RecState.error = "Brak zgody na nagrywanie ekranu."; return }
        val i = Intent(this, RecService::class.java).setAction(RecService.ACTION_START)
            .putExtra("code", resultCode).putExtra("data", data).putExtra("opts", (pendingOpts ?: JSONObject()).toString())
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(i) else startService(i)
        moveTaskToBack(true)
    }
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("Boolean(window.pakerBack&&window.pakerBack())") { done -> @Suppress("DEPRECATION") if (done != "true" && !isFinishing) super.onBackPressed() }
    }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); if (intent.action == STOP) service(RecService.ACTION_STOP) }
    private var gone = false
    /** Okno od nowa: od razu, gdy je widać, a w tle dopiero po powrocie. Usługa działa przez cały czas. */
    private fun revive() {
        if (!gone || isFinishing || isDestroyed) return
        gone = false; val now = android.os.SystemClock.elapsedRealtime(); val again = now - goneAt < 10_000; goneAt = now
        if (again) finish() else recreate() // pada raz za razem: nie kręcimy się w kółko
    }
    override fun onStart() { super.onStart(); visible = true; if (gone) window.decorView.post { revive() }; getSystemService(android.app.NotificationManager::class.java).cancel(RecService.NID_DONE) }
    override fun onStop() { visible = false; super.onStop() }
    private fun service(action: String) { try { startService(Intent(this, RecService::class.java).setAction(action)) } catch (e: Exception) { /* usługa niedostępna */ } }

    private fun openExternal(url: String) {
        if (!OK_SCHEME.containsMatchIn(url)) return
        try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        catch (e: ActivityNotFoundException) { Toast.makeText(this, getString(R.string.no_app), Toast.LENGTH_SHORT).show() }
    }
    /** content:// do udostępnienia (pliki file:// ze starszych Androidów idą przez FileProvider). */
    private fun shareable(s: String): Uri { val u = Uri.parse(s); return if (u.scheme == "file") FileProvider.getUriForFile(this, "$packageName.files", File(u.path ?: "")) else u }
    private fun mimeOf(u: Uri, s: String) = contentResolver.getType(u) ?: if (s.endsWith(".gif", true)) "image/gif" else "video/mp4"

    inner class Bridge {
        /** „Aktualizuj” przy nowej wersji: Menedżer aplikacji Paker instaluje sam; bez niego program otwiera plik z wydania. */
        @JavascriptInterface fun openManager(): Boolean {
            val p = "io.github.jkusa87art.pakermenedzer"; val i = packageManager.getLaunchIntentForPackage(p) ?: packageManager.getLeanbackLaunchIntentForPackage(p) ?: return false
            runOnUiThread { try { startActivity(i) } catch (e: android.content.ActivityNotFoundException) { } }; return true
        }
        @JavascriptInterface fun version(): String = try { packageManager.getPackageInfo(packageName, 0).versionName ?: "" } catch (e: Exception) { "" }
        @JavascriptInterface fun setLang(l: String) { /* nazwa w systemie z zasobów */ }
        @JavascriptInterface fun openUrl(u: String) = runOnUiThread { openExternal(u) }
        @JavascriptInterface fun start(json: String) = runOnUiThread { if (RecState.state == "idle") begin(try { JSONObject(json) } catch (e: Exception) { JSONObject() }) }
        @JavascriptInterface fun pause() = service(RecService.ACTION_PAUSE)
        @JavascriptInterface fun resume() = service(RecService.ACTION_RESUME)
        @JavascriptInterface fun stop() = service(RecService.ACTION_STOP)
        @JavascriptInterface fun state(): String = RecState.json()
        @JavascriptInterface fun list(): String = Store.list(this@MainActivity).toString()
        @JavascriptInterface fun play(s: String) = runOnUiThread {
            try { val u = shareable(s); startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(u, mimeOf(u, s)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) }
            catch (e: Exception) { Toast.makeText(this@MainActivity, getString(R.string.no_app), Toast.LENGTH_SHORT).show() }
        }
        @JavascriptInterface fun share(s: String) = runOnUiThread {
            try { val u = shareable(s); startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType(mimeOf(u, s)).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), null)) }
            catch (e: Exception) { /* nie udało się udostępnić */ }
        }
        @JavascriptInterface fun del(s: String): Boolean = Store.delete(this@MainActivity, Uri.parse(s))
        @JavascriptInterface fun trim(s: String, startMs: Long, endMs: Long, name: String, id: Int) {
            io.execute {
                val tmp = File(cacheDir, "trim.mp4"); tmp.delete()
                val ok = Store.trim(this@MainActivity, Uri.parse(s), startMs, endMs, tmp)
                val r = if (ok) Store.publish(this@MainActivity, tmp, name, "video/mp4") else null
                tmp.delete()
                cb(id, if (r != null) JSONObject().put("ok", true).put("name", name).put("uri", r).toString() else "{\"ok\":false}")
            }
        }
        @JavascriptInterface fun saveFile(name: String, mime: String, b64: String, id: Int) {
            io.execute {
                val r = try {
                    val tmp = File(cacheDir, "save.tmp"); tmp.writeBytes(Base64.decode(b64, Base64.DEFAULT))
                    Store.publish(this@MainActivity, tmp, name, mime).also { tmp.delete() }
                } catch (e: Exception) { null }
                cb(id, if (r != null) JSONObject().put("ok", true).put("name", name).put("uri", r).toString() else "{\"ok\":false}")
            }
        }
    }
}
