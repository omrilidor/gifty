package io.github.omrilidor.gifty.devicecredential

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.launch

private const val KEYGUARD_REQUEST_CODE = 4711

/**
 * Asks for the phone's own screen lock (PIN, pattern or password) and nothing else.
 * Fingerprint and face are never offered: the prompt only allows DEVICE_CREDENTIAL.
 *
 * Results: "ok", "cancel", "not_enrolled" (no screen lock set), "lockout", "busy", "error".
 */
class DeviceCredentialModule : Module() {
  private var pending: Promise? = null
  private var cancel: CancellationSignal? = null

  override fun definition() = ModuleDefinition {
    Name("GiftyDeviceCredential")

    /** The phone has a PIN, pattern or password. */
    Function("isAvailable") {
      keyguard.isDeviceSecure
    }

    AsyncFunction("authenticate") { title: String, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.resolve("error")
        return@AsyncFunction
      }
      if (!keyguard.isDeviceSecure) {
        promise.resolve("not_enrolled")
        return@AsyncFunction
      }
      appContext.mainQueue.launch { start(activity, title, promise) }
    }

    OnActivityResult { _, (requestCode, resultCode, _) ->
      if (requestCode == KEYGUARD_REQUEST_CODE) {
        finish(if (resultCode == Activity.RESULT_OK) "ok" else "cancel")
      }
    }

    OnDestroy {
      cancel?.cancel()
    }
  }

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val keyguard: KeyguardManager
    get() = context.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager

  private fun start(activity: Activity, title: String, promise: Promise) {
    if (pending != null) {
      promise.resolve("busy")
      return
    }
    pending = promise

    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
      // Before Android 11, BiometricPrompt can't be limited to the screen lock; the keyguard screen can.
      @Suppress("DEPRECATION")
      val intent = keyguard.createConfirmDeviceCredentialIntent(title, null)
      if (intent == null) {
        finish("not_enrolled")
      } else {
        @Suppress("DEPRECATION")
        activity.startActivityForResult(intent, KEYGUARD_REQUEST_CODE)
      }
      return
    }

    val signal = CancellationSignal()
    cancel = signal
    val prompt = BiometricPrompt.Builder(activity)
      .setTitle(title)
      .setAllowedAuthenticators(BiometricManager.Authenticators.DEVICE_CREDENTIAL)
      .build()
    try {
      prompt.authenticate(signal, activity.mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
        override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
          finish("ok")
        }

        override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
          finish(
            when (errorCode) {
              BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED,
              BiometricPrompt.BIOMETRIC_ERROR_CANCELED -> "cancel"
              BiometricPrompt.BIOMETRIC_ERROR_NO_DEVICE_CREDENTIAL -> "not_enrolled"
              BiometricPrompt.BIOMETRIC_ERROR_LOCKOUT,
              BiometricPrompt.BIOMETRIC_ERROR_LOCKOUT_PERMANENT -> "lockout"
              else -> "error"
            }
          )
        }
      })
    } catch (e: Exception) {
      finish("error")
    }
  }

  private fun finish(result: String) {
    val promise = pending ?: return
    pending = null
    cancel = null
    promise.resolve(result)
  }
}
