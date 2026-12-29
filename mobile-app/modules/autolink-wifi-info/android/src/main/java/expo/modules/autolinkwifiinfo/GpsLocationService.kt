package expo.modules.autolinkwifiinfo

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Build
import android.os.IBinder
import android.os.Looper
import android.util.Log
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

class GpsLocationService : Service(), LocationListener {
  private val preferences by lazy { GpsSharingPrefs.preferences(this) }
  private val pendingLocation = AtomicReference<Location?>(null)
  private val uploadScheduled = AtomicBoolean(false)
  private var executor = Executors.newSingleThreadExecutor()
  private var locationManager: LocationManager? = null
  private var started = false
  private var timeSynced = false

  override fun onCreate() {
    super.onCreate()
    createNotificationChannel()
    startForeground(NOTIFICATION_ID, buildNotification())
    preferences.edit()
      .putBoolean(GpsSharingPrefs.KEY_SERVICE_RUNNING, true)
      .remove(GpsSharingPrefs.KEY_LAST_ERROR)
      .apply()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      GpsSharingPrefs.ACTION_STOP -> {
        preferences.edit().putBoolean(GpsSharingPrefs.KEY_ENABLED, false).apply()
        stopLocationUpdates()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf(startId)
        return START_NOT_STICKY
      }
      GpsSharingPrefs.ACTION_START, null -> Unit
      else -> return START_NOT_STICKY
    }

    if (!preferences.getBoolean(GpsSharingPrefs.KEY_ENABLED, false)) {
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf(startId)
      return START_NOT_STICKY
    }

    if (!started) startLocationUpdates()
    return START_STICKY
  }

  override fun onLocationChanged(location: Location) {
    preferences.edit()
      .putString(GpsSharingPrefs.KEY_LATITUDE, location.latitude.toString())
      .putString(GpsSharingPrefs.KEY_LONGITUDE, location.longitude.toString())
      .putFloat(GpsSharingPrefs.KEY_ACCURACY, location.accuracy)
      .putBoolean("has_speed", location.hasSpeed())
      .putFloat(GpsSharingPrefs.KEY_SPEED, if (location.hasSpeed()) location.speed else 0f)
      .putBoolean("has_heading", location.hasBearing())
      .putFloat(GpsSharingPrefs.KEY_HEADING, if (location.hasBearing()) location.bearing else 0f)
      .putLong(GpsSharingPrefs.KEY_LAST_FIX_AT, location.time)
      .apply()

    pendingLocation.set(Location(location))
    scheduleUpload()
  }

  override fun onProviderDisabled(provider: String) {
    updateError("Phone location services are disabled.")
  }

  override fun onProviderEnabled(provider: String) {
    preferences.edit().remove(GpsSharingPrefs.KEY_LAST_ERROR).apply()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onDestroy() {
    stopLocationUpdates()
    executor.shutdownNow()
    preferences.edit().putBoolean(GpsSharingPrefs.KEY_SERVICE_RUNNING, false).apply()
    super.onDestroy()
  }

  private fun startLocationUpdates() {
    val fineGranted =
      checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) ==
        PackageManager.PERMISSION_GRANTED
    val coarseGranted =
      checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) ==
        PackageManager.PERMISSION_GRANTED
    if (!fineGranted && !coarseGranted) {
      updateError("Location permission is not granted.")
      preferences.edit().putBoolean(GpsSharingPrefs.KEY_ENABLED, false).apply()
      stopSelf()
      return
    }

    try {
      val manager = getSystemService(Context.LOCATION_SERVICE) as LocationManager
      locationManager = manager
      manager.requestLocationUpdates(
        LocationManager.GPS_PROVIDER,
        UPDATE_INTERVAL_MS,
        0f,
        this,
        Looper.getMainLooper(),
      )
      started = true
      executor.execute { synchronizePhoneTime() }
    } catch (exception: SecurityException) {
      updateError(exception.message ?: "Location permission is not available.")
      preferences.edit().putBoolean(GpsSharingPrefs.KEY_ENABLED, false).apply()
      stopSelf()
    } catch (exception: IllegalArgumentException) {
      updateError(exception.message ?: "The GPS provider is unavailable.")
      preferences.edit().putBoolean(GpsSharingPrefs.KEY_ENABLED, false).apply()
      stopSelf()
    }
  }

  private fun stopLocationUpdates() {
    if (!started) return
    try {
      locationManager?.removeUpdates(this)
    } catch (exception: SecurityException) {
      Log.w(TAG, "Could not remove GPS updates", exception)
    }
    started = false
  }

  private fun scheduleUpload() {
    if (!uploadScheduled.compareAndSet(false, true)) return
    executor.execute {
      try {
        while (preferences.getBoolean(GpsSharingPrefs.KEY_ENABLED, false)) {
          val location = pendingLocation.getAndSet(null) ?: break
          uploadLocation(location)
        }
      } finally {
        uploadScheduled.set(false)
        if (pendingLocation.get() != null &&
          preferences.getBoolean(GpsSharingPrefs.KEY_ENABLED, false)
        ) {
          scheduleUpload()
        }
      }
    }
  }

  private fun uploadLocation(location: Location) {
    try {
      val network = findAutoLinkNetwork()
      if (!timeSynced) timeSynced = synchronizePhoneTime(network)

      val fields = linkedMapOf(
        "latitude" to location.latitude.toString(),
        "longitude" to location.longitude.toString(),
        "accuracy" to location.accuracy.toString(),
        "speed" to if (location.hasSpeed()) location.speed.toString() else "null",
        "heading" to if (location.hasBearing()) location.bearing.toString() else "null",
        "fixTimestamp" to location.time.toString(),
      )
      val responseCode = postForm(network, "/location", fields)
      if (responseCode != HttpURLConnection.HTTP_OK) {
        throw IllegalStateException("ESP32 rejected the GPS fix (HTTP $responseCode).")
      }
      preferences.edit()
        .putLong(GpsSharingPrefs.KEY_LAST_UPLOAD_AT, System.currentTimeMillis())
        .remove(GpsSharingPrefs.KEY_LAST_ERROR)
        .apply()
    } catch (exception: Exception) {
      Log.w(TAG, "Could not upload GPS fix to AutoLink", exception)
      updateError(exception.message ?: "Could not send GPS data to the ESP32.")
    }
  }

  private fun synchronizePhoneTime(): Boolean {
    return try {
      synchronizePhoneTime(findAutoLinkNetwork())
    } catch (exception: Exception) {
      updateError(exception.message ?: "Could not synchronize time with the ESP32.")
      false
    }
  }

  private fun synchronizePhoneTime(network: Network): Boolean {
    return try {
      val responseCode = postForm(
        network,
        "/timestamp",
        mapOf("timestamp" to System.currentTimeMillis().toString()),
      )
      responseCode == HttpURLConnection.HTTP_OK
    } catch (exception: Exception) {
      Log.w(TAG, "Could not synchronize the ESP32 clock", exception)
      false
    }
  }

  private fun postForm(network: Network, path: String, fields: Map<String, String>): Int {
    val connection = network.openConnection(
      URL("http://$DEVICE_ADDRESS$path"),
    ) as HttpURLConnection
    connection.requestMethod = "POST"
    connection.connectTimeout = NETWORK_TIMEOUT_MS
    connection.readTimeout = NETWORK_TIMEOUT_MS
    connection.instanceFollowRedirects = false
    connection.useCaches = false
    connection.doOutput = true
    connection.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
    connection.setRequestProperty("Accept", "text/plain")

    val body = fields.entries.joinToString("&") { (key, value) ->
      "${encode(key)}=${encode(value)}"
    }

    try {
      connection.outputStream.bufferedWriter(Charsets.UTF_8).use { it.write(body) }
      val responseCode = connection.responseCode
      val responseStream = if (responseCode < 400) connection.inputStream else connection.errorStream
      responseStream?.close()
      return responseCode
    } finally {
      connection.disconnect()
    }
  }

  private fun findAutoLinkNetwork(): Network {
    val connectivity = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    return connectivity.allNetworks.firstOrNull { candidate ->
      connectivity.getNetworkCapabilities(candidate)
        ?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true &&
        connectivity.getLinkProperties(candidate)
          ?.routes
          ?.any { route -> route.isDefaultRoute && route.gateway?.hostAddress == DEVICE_ADDRESS } == true
    } ?: throw IllegalStateException("Connect to the AutoLink ESP32 Wi-Fi network.")
  }

  private fun updateError(message: String) {
    preferences.edit().putString(GpsSharingPrefs.KEY_LAST_ERROR, message).apply()
  }

  private fun encode(value: String): String = URLEncoder.encode(value, "UTF-8")

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val channel = NotificationChannel(
      CHANNEL_ID,
      "Live GPS sharing",
      NotificationManager.IMPORTANCE_LOW,
    ).apply {
      description = "Shown while GPS is being shared with the AutoLink vehicle node."
      setShowBadge(false)
    }
    (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager)
      .createNotificationChannel(channel)
  }

  private fun buildNotification(): Notification {
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    return builder
      .setContentTitle("AutoLink GPS sharing is on")
      .setContentText("Sending phone location to the ESP32 when connected over Wi-Fi.")
      .setSmallIcon(applicationInfo.icon)
      .setOngoing(true)
      .setCategory(Notification.CATEGORY_SERVICE)
      .build()
  }

  companion object {
    private const val TAG = "AutoLinkGps"
    private const val CHANNEL_ID = "autolink_live_gps"
    private const val NOTIFICATION_ID = 1909
    private const val DEVICE_ADDRESS = "192.168.4.1"
    private const val UPDATE_INTERVAL_MS = 1_000L
    private const val NETWORK_TIMEOUT_MS = 4_000
  }
}
