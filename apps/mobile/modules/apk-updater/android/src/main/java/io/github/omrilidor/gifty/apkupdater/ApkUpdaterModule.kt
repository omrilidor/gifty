package io.github.omrilidor.gifty.apkupdater

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/** Its own subclass so it can't clash with another library's FileProvider in the merged manifest. */
class ApkUpdaterFileProvider : FileProvider()

private const val APK_MIME = "application/vnd.android.package-archive"

/**
 * Updates Gifty from a new APK without the Play Store: downloads it into the app's cache and opens
 * the system installer. Android only accepts it as an update when it's signed with the same key,
 * so the app's data (cards, settings) stays.
 *
 * Events: "onProgress" { received, total } while downloading (total -1 when unknown).
 */
class ApkUpdaterModule : Module() {
  @Volatile private var downloading = false

  override fun definition() = ModuleDefinition {
    Name("GiftyApkUpdater")
    Events("onProgress")

    /** android:versionCode of the installed APK. */
    Function("versionCode") {
      val info = context.packageManager.getPackageInfo(context.packageName, 0)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode.toInt() else @Suppress("DEPRECATION") info.versionCode
    }

    /** The user has allowed Gifty to install apps ("Install unknown apps" → Allow from this source). */
    Function("canInstall") {
      Build.VERSION.SDK_INT < Build.VERSION_CODES.O || context.packageManager.canRequestPackageInstalls()
    }

    /** Opens Gifty's "Install unknown apps" switch in the phone settings. */
    Function("openInstallPermission") {
      val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    /**
     * Downloads the APK (https only; redirects are followed, e.g. GitHub → its file CDN) and opens
     * the installer. Resolves "started" once the installer is shown; rejects on download errors.
     */
    AsyncFunction("downloadAndInstall") { url: String, promise: Promise ->
      if (!url.startsWith("https://")) {
        promise.reject("ERR_APK_URL", "Only https downloads are allowed", null)
        return@AsyncFunction
      }
      if (downloading) {
        promise.reject("ERR_APK_BUSY", "A download is already running", null)
        return@AsyncFunction
      }
      downloading = true
      Thread {
        try {
          val file = download(url)
          install(file)
          promise.resolve("started")
        } catch (e: Exception) {
          promise.reject("ERR_APK_DOWNLOAD", e.message ?: e.toString(), e)
        } finally {
          downloading = false
        }
      }.start()
    }
  }

  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No React context")

  private fun download(url: String): File {
    val dir = File(context.cacheDir, "apk-updates").apply { mkdirs() }
    dir.listFiles()?.forEach { it.delete() } // only ever keep the latest download
    val part = File(dir, "Gifty.apk.part")
    var current = URL(url)
    var conn: HttpURLConnection
    var hops = 0
    while (true) {
      conn = (current.openConnection() as HttpURLConnection).apply {
        instanceFollowRedirects = false
        connectTimeout = 20_000
        readTimeout = 30_000
      }
      val code = conn.responseCode
      if (code in 300..399) {
        val next = URL(current, conn.getHeaderField("Location") ?: throw IllegalStateException("Redirect without Location"))
        conn.disconnect()
        if (next.protocol != "https") throw IllegalStateException("Redirect away from https")
        if (++hops > 5) throw IllegalStateException("Too many redirects")
        current = next
        continue
      }
      if (code != 200) {
        conn.disconnect()
        throw IllegalStateException("HTTP $code")
      }
      break
    }
    val total = conn.contentLengthLong
    var received = 0L
    var lastSent = 0L
    conn.inputStream.use { input ->
      part.outputStream().use { output ->
        val buffer = ByteArray(64 * 1024)
        while (true) {
          val n = input.read(buffer)
          if (n < 0) break
          output.write(buffer, 0, n)
          received += n
          if (received - lastSent >= 512 * 1024) {
            lastSent = received
            sendEvent("onProgress", mapOf("received" to received.toDouble(), "total" to total.toDouble()))
          }
        }
      }
    }
    conn.disconnect()
    if (total > 0 && received != total) throw IllegalStateException("Download incomplete")
    sendEvent("onProgress", mapOf("received" to received.toDouble(), "total" to received.toDouble()))
    val apk = File(dir, "Gifty.apk")
    if (!part.renameTo(apk)) throw IllegalStateException("Could not save the download")
    return apk
  }

  private fun install(apk: File) {
    val uri = FileProvider.getUriForFile(context, "${context.packageName}.apkupdater", apk)
    val intent = Intent(Intent.ACTION_VIEW)
      .setDataAndType(uri, APK_MIME)
      .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    (appContext.currentActivity ?: context).startActivity(intent)
  }
}
