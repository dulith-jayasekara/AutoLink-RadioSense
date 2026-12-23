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

  override fun definition() = ModuleDefinition {
    Name("AutoLinkWifiInfo")
    Events("onWifiInfoChanged")

    AsyncFunction("startMonitoring") {
      startMonitoring()
      snapshot()
    }

    AsyncFunction("getSnapshot") {
      snapshot()
    }

    AsyncFunction("fetchDeviceInfo") {
      fetchDeviceInfo()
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

    val callback = object : ConnectivityManager.NetworkCallback() {
      override fun onAvailable(network: Network) {
        if (hasWifiTransport(network)) {
          connectionStarts.putIfAbsent(network.toString(), System.currentTimeMillis())
        }
        emitSnapshot()
      }

      override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
        if (capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
          connectionStarts.putIfAbsent(network.toString(), System.currentTimeMillis())
        }
        emitSnapshot()
      }

      override fun onLinkPropertiesChanged(network: Network, linkProperties: LinkProperties) {
        emitSnapshot()
      }

      override fun onLost(network: Network) {
        connectionStarts.remove(network.toString())
        emitSnapshot()
      }
    }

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
  }

  private fun hasWifiTransport(network: Network): Boolean =
    connectivityManager?.getNetworkCapabilities(network)
      ?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true

  private fun snapshot(): Map<String, Any?> {
    val app = context()
    val wifi = wifiManager ?: (app.getSystemService(Context.WIFI_SERVICE) as WifiManager)
    val connectivity = connectivityManager
      ?: (app.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager)
    val wifiEnabled = wifi.isWifiEnabled
    val permissionGranted = hasIdentifierPermission(app)
    val network = findWifiNetwork(connectivity)
    val capabilities = network?.let(connectivity::getNetworkCapabilities)
    val wifiInfo = getWifiInfo(capabilities, wifi)
    val linkProperties = network?.let(connectivity::getLinkProperties)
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

  private fun fetchDeviceInfo(): String {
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

    val connection = network.openConnection(
      URL("http://192.168.4.1/api/device-info")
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
        throw IllegalStateException("The ESP32 returned HTTP $responseCode")
      }
      return connection.inputStream.bufferedReader().use { it.readText() }
    } finally {
      connection.disconnect()
    }
  }

  private fun findWifiNetwork(connectivity: ConnectivityManager): Network? =
    connectivity.allNetworks.firstOrNull { network ->
      connectivity.getNetworkCapabilities(network)
        ?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true
    }

  @Suppress("DEPRECATION")
  private fun getWifiInfo(capabilities: NetworkCapabilities?, wifi: WifiManager): WifiInfo? {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      return capabilities?.transportInfo as? WifiInfo ?: wifi.connectionInfo
    }
    return wifi.connectionInfo
  }

  private fun hasIdentifierPermission(context: Context): Boolean {
    val permission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      Manifest.permission.NEARBY_WIFI_DEVICES
    } else {
      Manifest.permission.ACCESS_FINE_LOCATION
    }
    return context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED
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
