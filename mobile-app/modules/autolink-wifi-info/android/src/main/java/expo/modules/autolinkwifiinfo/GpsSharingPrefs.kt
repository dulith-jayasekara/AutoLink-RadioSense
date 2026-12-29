package expo.modules.autolinkwifiinfo

import android.content.Context
import android.content.SharedPreferences

internal object GpsSharingPrefs {
  const val ACTION_START = "expo.modules.autolinkwifiinfo.action.START_GPS_SHARING"
  const val ACTION_STOP = "expo.modules.autolinkwifiinfo.action.STOP_GPS_SHARING"

  private const val PREFERENCES = "autolink_gps_sharing"
  const val KEY_ENABLED = "enabled"
  const val KEY_SERVICE_RUNNING = "service_running"
  const val KEY_LATITUDE = "latitude"
  const val KEY_LONGITUDE = "longitude"
  const val KEY_ACCURACY = "accuracy"
  const val KEY_SPEED = "speed"
  const val KEY_HEADING = "heading"
  const val KEY_LAST_FIX_AT = "last_fix_at"
  const val KEY_LAST_UPLOAD_AT = "last_upload_at"
  const val KEY_LAST_ERROR = "last_error"

  fun preferences(context: Context): SharedPreferences =
    context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
}
