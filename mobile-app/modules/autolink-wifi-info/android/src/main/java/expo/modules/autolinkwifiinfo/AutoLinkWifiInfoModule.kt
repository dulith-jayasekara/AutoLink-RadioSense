package expo.modules.autolinkwifiinfo

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.LinkProperties
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.SupplicantState
import android.net.wifi.WifiInfo
import android.net.wifi.WifiManager
import android.location.LocationManager
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.URL
import java.util.concurrent.ConcurrentHashMap

class AutoLinkWifiInfoModule : Module() {
  private var connectivityManager: ConnectivityManager? = null
  private var wifiManager: WifiManager? = null
  private var networkCallback: ConnectivityManager.NetworkCallback? = null
  private var wifiStateReceiver: BroadcastReceiver? = null
  private val connectionStarts = ConcurrentHashMap<String, Long>()
  private val wifiNetworkCapabilities = ConcurrentHashMap<Network, NetworkCapabilities>()
  private val wifiNetworkLinkProperties = ConcurrentHashMap<Network, LinkProperties>()

  override fun definition() = ModuleDefinition {
    Name("AutoLinkWifiInfo")
    Events("onWifiInfoChanged")

    AsyncFunction("startMonitoring") {
      startMonitoring()
      snapshot(refreshNetworkCache = true)
    }

    AsyncFunction("getSnapshot") {
      snapshot(refreshNetworkCache = true)
    }

    AsyncFunction("fetchDeviceInfo") {
      fetchDeviceInfo()
    }

    AsyncFunction("fetchNeighbourSnapshot") {
      fetchNeighbourSnapshot()
    }

    AsyncFunction("restartDevice") {
      restartDevice()
    }

    AsyncFunction("startGpsSharing") {
      startGpsSharing()
    }

    AsyncFunction("stopGpsSharing") {
      stopGpsSharing()
    }

    AsyncFunction("getGpsSharingState") {
      gpsSharingState()
    }

    AsyncFunction("stopMonitoring") {
      stopMonitoring()
    }

    OnDestroy {
      stopMonitoring()
    }
  }

  private fun context(): Context =
    appContext.reactContext?.applicationContext
      ?: throw IllegalStateException("Android application context is unavailable")

  private fun startMonitoring() {
    if (networkCallback != null) return

    val app = context()
    connectivityManager = app.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    wifiManager = app.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager

    val callback = createNetworkCallback()

    connectivityManager?.registerNetworkCallback(
      NetworkRequest.Builder()
        .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
        .build(),
      callback
    )
    networkCallback = callback

    val receiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context?, intent: Intent?) {
        emitSnapshot()
      }
    }
    val filter = IntentFilter().apply {
      addAction(WifiManager.WIFI_STATE_CHANGED_ACTION)
      addAction(WifiManager.NETWORK_STATE_CHANGED_ACTION)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      app.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      @Suppress("DEPRECATION")
      app.registerReceiver(receiver, filter)
    }
    wifiStateReceiver = receiver
  }

  private fun createNetworkCallback(): ConnectivityManager.NetworkCallback {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      object : ConnectivityManager.NetworkCallback(
        ConnectivityManager.NetworkCallback.FLAG_INCLUDE_LOCATION_INFO
      ) {
        override fun onAvailable(network: Network) {
          emitSnapshot()
        }

        override fun onCapabilitiesChanged(
          network: Network,
          capabilities: NetworkCapabilities
        ) {
          updateNetworkCapabilities(network, capabilities)
        }

        override fun onLinkPropertiesChanged(
          network: Network,
          linkProperties: LinkProperties
        ) {
          if (wifiNetworkCapabilities.containsKey(network)) {
            wifiNetworkLinkProperties[network] = linkProperties
          }
          emitSnapshot()
        }

        override fun onLost(network: Network) {
          removeNetwork(network)
        }
      }
    } else {
      object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
          emitSnapshot()
        }

        override fun onCapabilitiesChanged(
          network: Network,
          capabilities: NetworkCapabilities
        ) {
          updateNetworkCapabilities(network, capabilities)
        }

        override fun onLinkPropertiesChanged(
          network: Network,
          linkProperties: LinkProperties
        ) {
          if (wifiNetworkCapabilities.containsKey(network)) {
            wifiNetworkLinkProperties[network] = linkProperties
          }
          emitSnapshot()
        }

        override fun onLost(network: Network) {
          removeNetwork(network)
        }
      }
    }
  }

  private fun updateNetworkCapabilities(
    network: Network,
    capabilities: NetworkCapabilities
  ) {
    if (capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
      wifiNetworkCapabilities[network] = capabilities
      connectionStarts.putIfAbsent(network.toString(), System.currentTimeMillis())
    } else {
      removeNetwork(network)
      return
    }
    emitSnapshot()
  }

  private fun removeNetwork(network: Network) {
    wifiNetworkCapabilities.remove(network)
    wifiNetworkLinkProperties.remove(network)
    connectionStarts.remove(network.toString())
    emitSnapshot()
  }

  private fun stopMonitoring() {
    networkCallback?.let { callback ->
      connectivityManager?.unregisterNetworkCallback(callback)
    }
    networkCallback = null
    wifiStateReceiver?.let { receiver ->
      context().unregisterReceiver(receiver)
    }
    wifiStateReceiver = null
    connectionStarts.clear()
    wifiNetworkCapabilities.clear()
    wifiNetworkLinkProperties.clear()
  }

  private fun snapshot(refreshNetworkCache: Boolean = false): Map<String, Any?> {
    val app = context()
    val connectivity = connectivityManager
      ?: (app.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager)
    val wifi = wifiManager ?: (app.getSystemService(Context.WIFI_SERVICE) as WifiManager)
    if (refreshNetworkCache) refreshNetworkState(connectivity)
    val wifiEnabled = wifi.isWifiEnabled
    val permissionGranted = hasIdentifierPermission(app)
    val locationEnabled = isLocationEnabled(app)
    val network = wifiNetworkCapabilities.keys.firstOrNull()
    val capabilities = network?.let(wifiNetworkCapabilities::get)
    val wifiInfo = getWifiInfo(capabilities, wifi)
    val linkProperties = network?.let(wifiNetworkLinkProperties::get)
    val connectionId = network?.toString()
    val connected = capabilities?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true
    val connecting = !connected && wifiEnabled && isConnecting(wifiInfo)

    if (connected && connectionId != null) {
      connectionStarts.putIfAbsent(connectionId, System.currentTimeMillis())
    }

    val status = when {
      !wifiEnabled -> "WI-FI DISABLED"
      !permissionGranted -> "PERMISSION REQUIRED"
      connected -> "CONNECTED"
      connecting -> "CONNECTING"
      else -> "DISCONNECTED"
    }

    val ssid = if (permissionGranted) cleanSsid(wifiInfo?.ssid) else null
    val bssid = if (permissionGranted) cleanMac(wifiInfo?.bssid) else null
    val phoneMac = if (permissionGranted) cleanMac(wifiInfo?.macAddress) else null
    val ipv4 = linkProperties?.linkAddresses
      ?.mapNotNull { it.address as? Inet4Address }
      ?.firstOrNull { !it.isLoopbackAddress }
      ?.hostAddress
    val gateway = linkProperties?.routes
      ?.firstOrNull { it.isDefaultRoute && it.gateway is Inet4Address }
      ?.gateway
      ?.hostAddress

    return mapOf(
      "status" to status,
      "wifiEnabled" to wifiEnabled,
      "permissionGranted" to permissionGranted,
      "locationEnabled" to locationEnabled,
      "ssid" to ssid,
      "bssid" to bssid,
      "phoneMac" to phoneMac,
      "phoneIp" to ipv4,
      "gatewayIp" to gateway,
      "txMbps" to if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) wifiInfo?.txLinkSpeedMbps?.takeIf { it > 0 } else null,
      "rxMbps" to if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) wifiInfo?.rxLinkSpeedMbps?.takeIf { it > 0 } else null,
      "rssi" to wifiInfo?.rssi?.takeIf { it > -127 },
      "frequencyMhz" to wifiInfo?.frequency?.takeIf { it > 0 },
      "security" to securityType(wifiInfo),
      "connectionId" to connectionId,
      "connectionStartedAt" to connectionId?.let(connectionStarts::get)
    )
  }

  private fun refreshNetworkState(connectivity: ConnectivityManager) {
    val currentWifiNetworks = connectivity.allNetworks.mapNotNull { network ->
      val capabilities = connectivity.getNetworkCapabilities(network)
      if (capabilities?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) != true) {
        return@mapNotNull null
      }
      network to (capabilities to connectivity.getLinkProperties(network))
    }.toMap()

    wifiNetworkCapabilities.keys
      .filter { it !in currentWifiNetworks }
      .forEach { network ->
        wifiNetworkCapabilities.remove(network)
        wifiNetworkLinkProperties.remove(network)
        connectionStarts.remove(network.toString())
      }

    currentWifiNetworks.forEach { (network, networkState) ->
      wifiNetworkCapabilities[network] = networkState.first
      val linkProperties = networkState.second
      if (linkProperties == null) {
        wifiNetworkLinkProperties.remove(network)
      } else {
        wifiNetworkLinkProperties[network] = linkProperties
      }
      connectionStarts.putIfAbsent(network.toString(), System.currentTimeMillis())
    }
  }

  private fun fetchDeviceInfo(): String =
    fetchAutoLinkEndpoint(80, "/api/device-info")

  private fun fetchNeighbourSnapshot(): String =
    fetchAutoLinkEndpoint(8082, "/api/neighbours")

  private fun fetchAutoLinkEndpoint(port: Int, path: String): String {
    val network = connectedAutoLinkNetwork()
    val connection = network.openConnection(
      URL("http://192.168.4.1:$port$path")
    ) as HttpURLConnection
    connection.requestMethod = "GET"
    connection.connectTimeout = 2_500
    connection.readTimeout = 2_500
    connection.instanceFollowRedirects = false
    connection.useCaches = false
    connection.setRequestProperty("Accept", "application/json")

    try {
      val responseCode = connection.responseCode
      if (responseCode != HttpURLConnection.HTTP_OK) {
        throw IllegalStateException("The ESP32 returned HTTP $responseCode for $path")
      }
      return connection.inputStream.bufferedReader().use { it.readText() }
    } finally {
      connection.disconnect()
    }
  }

  private fun restartDevice() {
    val network = connectedAutoLinkNetwork()
    val connection = network.openConnection(
      URL("http://192.168.4.1:8081/api/restart")
    ) as HttpURLConnection
    connection.requestMethod = "POST"
    connection.connectTimeout = 2_500
    connection.readTimeout = 2_500
    connection.instanceFollowRedirects = false
    connection.useCaches = false
    connection.setRequestProperty("Accept", "application/json")

    try {
      val responseCode = connection.responseCode
      if (responseCode != HttpURLConnection.HTTP_ACCEPTED) {
        throw IllegalStateException("The ESP32 did not accept the restart command (HTTP $responseCode)")
      }
    } finally {
      connection.disconnect()
    }
  }

  private fun startGpsSharing() {
    val app = context()
    val hasFineLocation =
      app.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) ==
        PackageManager.PERMISSION_GRANTED
    val hasCoarseLocation =
      app.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) ==
        PackageManager.PERMISSION_GRANTED
    if ((!hasFineLocation && !hasCoarseLocation) ||
      (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
        app.checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) !=
        PackageManager.PERMISSION_GRANTED)
    ) {
      throw IllegalStateException("Grant foreground and background location permission before enabling GPS sharing.")
    }

    val preferences = GpsSharingPrefs.preferences(app)
    preferences.edit()
      .putBoolean(GpsSharingPrefs.KEY_ENABLED, true)
      .remove(GpsSharingPrefs.KEY_LAST_ERROR)
      .apply()

    val intent = Intent(app, GpsLocationService::class.java)
      .setAction(GpsSharingPrefs.ACTION_START)
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        app.startForegroundService(intent)
      } else {
        app.startService(intent)
      }
    } catch (exception: Exception) {
      preferences.edit().putBoolean(GpsSharingPrefs.KEY_ENABLED, false).apply()
      throw exception
    }
  }

  private fun stopGpsSharing() {
    val app = context()
    GpsSharingPrefs.preferences(app).edit()
      .putBoolean(GpsSharingPrefs.KEY_ENABLED, false)
      .apply()
    app.stopService(Intent(app, GpsLocationService::class.java))
  }

  private fun gpsSharingState(): Map<String, Any?> {
    val preferences = GpsSharingPrefs.preferences(context())
    return mapOf(
      "enabled" to preferences.getBoolean(GpsSharingPrefs.KEY_ENABLED, false),
      "serviceRunning" to preferences.getBoolean(GpsSharingPrefs.KEY_SERVICE_RUNNING, false),
      "latitude" to preferences.getString(GpsSharingPrefs.KEY_LATITUDE, null)?.toDoubleOrNull(),
      "longitude" to preferences.getString(GpsSharingPrefs.KEY_LONGITUDE, null)?.toDoubleOrNull(),
      "accuracy" to preferences.getFloat(GpsSharingPrefs.KEY_ACCURACY, Float.NaN)
        .takeUnless { it.isNaN() }?.toDouble(),
      "speed" to if (preferences.getBoolean("has_speed", false))
        preferences.getFloat(GpsSharingPrefs.KEY_SPEED, 0f).toDouble() else null,
      "heading" to if (preferences.getBoolean("has_heading", false))
        preferences.getFloat(GpsSharingPrefs.KEY_HEADING, 0f).toDouble() else null,
      "lastFixAt" to preferences.getLong(GpsSharingPrefs.KEY_LAST_FIX_AT, 0L)
        .takeIf { it > 0L },
      "lastUploadAt" to preferences.getLong(GpsSharingPrefs.KEY_LAST_UPLOAD_AT, 0L)
        .takeIf { it > 0L },
      "lastError" to preferences.getString(GpsSharingPrefs.KEY_LAST_ERROR, null),
    )
  }

  private fun connectedAutoLinkNetwork(): Network {
    val app = context()
    val connectivity = connectivityManager
      ?: (app.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager)
    val network = findWifiNetwork(connectivity)
      ?: throw IllegalStateException("No connected Wi-Fi network is available")
    val gateway = connectivity.getLinkProperties(network)
      ?.routes
      ?.firstOrNull { it.isDefaultRoute && it.gateway is Inet4Address }
      ?.gateway
      ?.hostAddress

    if (gateway != "192.168.4.1") {
      throw IllegalStateException("The connected Wi-Fi network is not using the AutoLink access point address")
    }

    return network
  }

  private fun findWifiNetwork(connectivity: ConnectivityManager): Network? =
    connectivity.allNetworks.firstOrNull { network ->
      connectivity.getNetworkCapabilities(network)
        ?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true
    }

  @Suppress("DEPRECATION")
  private fun getWifiInfo(capabilities: NetworkCapabilities?, wifi: WifiManager): WifiInfo? {
    val networkInfo = capabilities?.transportInfo as? WifiInfo
    if (networkInfo?.let { cleanSsid(it.ssid) } != null) return networkInfo

    val managerInfo = wifi.connectionInfo
    return managerInfo?.takeIf { cleanSsid(it.ssid) != null }
      ?: networkInfo
      ?: managerInfo
  }

  private fun hasIdentifierPermission(context: Context): Boolean {
    val locationGranted =
      context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) ==
        PackageManager.PERMISSION_GRANTED
    if (!locationGranted) return false

    return Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
      context.checkSelfPermission(Manifest.permission.NEARBY_WIFI_DEVICES) ==
        PackageManager.PERMISSION_GRANTED
  }

  private fun isLocationEnabled(context: Context): Boolean {
    val locationManager =
      context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      locationManager.isLocationEnabled
    } else {
      locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER) ||
        locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
    }
  }

  private fun cleanSsid(value: String?): String? {
    val ssid = value?.trim('"')?.takeIf { it.isNotBlank() && !it.equals("<unknown ssid>", true) }
    return ssid
  }

  private fun cleanMac(value: String?): String? {
    if (value.isNullOrBlank() || value.equals("02:00:00:00:00:00", true)) return null
    if (!value.matches(Regex("(?i)([0-9a-f]{2}:){5}[0-9a-f]{2}"))) return null
    return value.uppercase()
  }

  private fun isConnecting(info: WifiInfo?): Boolean =
    info?.supplicantState in setOf(
      SupplicantState.SCANNING,
      SupplicantState.ASSOCIATING,
      SupplicantState.ASSOCIATED,
      SupplicantState.FOUR_WAY_HANDSHAKE,
      SupplicantState.GROUP_HANDSHAKE
    )

  private fun securityType(info: WifiInfo?): String? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || info == null) return null
    return when (info.currentSecurityType) {
      0 -> "Open"
      1 -> "WEP"
      2 -> "WPA/WPA2-Personal (PSK)"
      3 -> "Enterprise (EAP)"
      4 -> "WPA3-Personal"
      5 -> "WPA3-Enterprise 192-bit"
      6 -> "Enhanced Open (OWE)"
      7 -> "WAPI-PSK"
      8 -> "WAPI-CERT"
      9 -> "WPA3-Enterprise"
      10 -> "OSEN"
      11 -> "Passpoint R1/R2"
      12 -> "Passpoint R3"
      13 -> "DPP"
      else -> "Unknown"
    }
  }

  private fun emitSnapshot() {
    try {
      sendEvent("onWifiInfoChanged", snapshot())
    } catch (exception: IllegalStateException) {
      // The JavaScript runtime may be shutting down while the system callback is delivered.
    }
  }
}
