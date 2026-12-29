package expo.modules.autolinkwifiinfo

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log

class GpsSharingBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Intent.ACTION_BOOT_COMPLETED) return

    val preferences = GpsSharingPrefs.preferences(context)
    if (!preferences.getBoolean(GpsSharingPrefs.KEY_ENABLED, false)) return

    val hasFineLocation =
      context.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) ==
        PackageManager.PERMISSION_GRANTED
    val hasCoarseLocation =
      context.checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) ==
        PackageManager.PERMISSION_GRANTED
    val hasBackgroundLocation =
      Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
        context.checkSelfPermission(android.Manifest.permission.ACCESS_BACKGROUND_LOCATION) ==
        PackageManager.PERMISSION_GRANTED

    if ((!hasFineLocation && !hasCoarseLocation) || !hasBackgroundLocation) {
      preferences.edit()
        .putBoolean(GpsSharingPrefs.KEY_SERVICE_RUNNING, false)
        .putString(GpsSharingPrefs.KEY_LAST_ERROR, "Background location permission is required.")
        .apply()
      return
    }

    try {
      val serviceIntent = Intent(context, GpsLocationService::class.java)
        .setAction(GpsSharingPrefs.ACTION_START)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(serviceIntent)
      } else {
        context.startService(serviceIntent)
      }
    } catch (exception: Exception) {
      Log.e("AutoLinkGps", "Could not restart GPS sharing after boot", exception)
      preferences.edit()
        .putBoolean(GpsSharingPrefs.KEY_SERVICE_RUNNING, false)
        .putString(GpsSharingPrefs.KEY_LAST_ERROR, exception.message ?: "Could not resume after reboot.")
        .apply()
    }
  }
}
