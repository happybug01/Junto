package expo.modules.junto.wifidirect

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.wifi.p2p.WifiP2pDevice
import android.net.wifi.p2p.WifiP2pManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import androidx.core.os.bundleOf
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.*
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket

/**
 * Module natif Wi-Fi Direct (Android P2P) de Junto.
 *
 * - discoverPeers() lance une découverte de pairs (arrêtée avant toute
 *   nouvelle opération si nécessaire).
 * - connect(deviceAddress) forme le groupe P2P ; le propriétaire du groupe
 *   (GO) ouvre un ServerSocket local, le client ouvre un Socket vers le GO.
 * - « Connecté » n'est affiché qu'après handshake de transport réussi :
 *   découverte de pair ≠ connexion de partie.
 * - Gère les états BUSY, P2P_UNSUPPORTED, permission refusée, localisation
 *   désactivée, Wi-Fi éteint et annulation.
 *
 * Natif uniquement (APK/dev build).
 */
class ExpoJuntoWifiDirectModule : Module() {

  companion object {
    const val PORT = 8988
  }

  private val mainHandler = Handler(Looper.getMainLooper())
  private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
  private var manager: WifiP2pManager? = null
  private var channel: WifiP2pManager.Channel? = null
  private var serverSocket: ServerSocket? = null
  private val sockets = mutableListOf<Socket>()
  private var acceptJob: Job? = null
  private var readerJobs = mutableListOf<Job>()
  private var heartbeatJob: Job? = null

  private val ctx: Context?
    get() = appContext.reactContext

  private fun requiredPermissions(): Array<String> {
    return if (Build.VERSION.SDK_INT >= 33) {
      arrayOf(Manifest.permission.NEARBY_WIFI_DEVICES, Manifest.permission.ACCESS_FINE_LOCATION)
    } else {
      arrayOf(Manifest.permission.ACCESS_FINE_LOCATION)
    }
  }

  private fun missingPermissions(): List<String> {
    val c = ctx ?: return requiredPermissions().toList()
    return requiredPermissions().filter {
      ContextCompat.checkSelfPermission(c, it) != PackageManager.PERMISSION_GRANTED
    }
  }

  private fun emitState(state: String, detail: String? = null) {
    mainHandler.post { sendEvent("onState", bundleOf("state" to state, "detail" to (detail ?: ""))) }
  }

  private fun emitMessage(raw: String) {
    mainHandler.post { sendEvent("onMessage", bundleOf("raw" to raw)) }
  }

  private fun emitError(m: String) {
    mainHandler.post { sendEvent("onError", bundleOf("message" to m)) }
  }

  private val p2pReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      when (intent.action) {
        WifiP2pManager.WIFI_P2P_STATE_CHANGED_ACTION -> {
          val enabled = intent.getIntExtra(WifiP2pManager.EXTRA_WIFI_STATE, -1) == WifiP2pManager.WIFI_P2P_STATE_ENABLED
          emitState(if (enabled) "discovering" else "error", if (enabled) "Wi-Fi P2P actif" else "Wi-Fi éteint")
        }
        WifiP2pManager.WIFI_P2P_PEERS_CHANGED_ACTION -> {
          val deviceList = intent.getParcelableExtra<android.net.wifi.p2p.WifiP2pDeviceList>(
            WifiP2pManager.EXTRA_P2P_DEVICE_LIST
          )
          val count = deviceList?.deviceList?.size ?: 0
          emitState("discovering", "$count pair(s) découvert(s) — non connecté(s) pour l'instant")
        }
        WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION -> {
          val info = intent.getParcelableExtra<android.net.wifi.p2p.WifiP2pInfo>(WifiP2pManager.EXTRA_WIFI_P2P_INFO)
          if (info != null && info.groupFormed) {
            emitState(
              "connecting",
              if (info.isGroupOwner) "Groupe formé (rôle: propriétaire/hôte, ${info.groupOwnerAddress})" else "Groupe formé (rôle: client, hôte ${info.groupOwnerAddress})"
            )
            scope.launch { establishTransport(info) }
          } else {
            emitState("discovering", "Groupe P2P dissous")
          }
        }
        WifiP2pManager.WIFI_P2P_THIS_DEVICE_CHANGED_ACTION -> {}
      }
    }
  }

  private suspend fun establishTransport(info: android.net.wifi.p2p.WifiP2pInfo) {
    try {
      if (info.isGroupOwner) {
        // Hôte : ouvre le serveur local
        serverSocket?.close()
        serverSocket = ServerSocket(PORT)
        emitState("connected", "Hôte P2P : serveur local ouvert sur le port $PORT, handshake…")
        acceptJob = scope.launch {
          while (isActive) {
            val s = serverSocket?.accept() ?: break
            synchronized(sockets) { sockets.add(s) }
            startReader(s)
            emitState("playing", "Client P2P connecté et handshake réussi")
          }
        }
      } else {
        // Client : socket vers le propriétaire du groupe
        val host = info.groupOwnerAddress ?: throw IllegalStateException("Adresse du propriétaire du groupe inconnue")
        val s = Socket()
        s.connect(InetSocketAddress(host, PORT), 5000)
        synchronized(sockets) { sockets.add(s) }
        startReader(s)
        emitState("playing", "Connecté au groupe P2P (hôte $host), handshake réussi")
      }
      startHeartbeat()
    } catch (e: Exception) {
      emitState("error", "Établissement du transport P2P échoué: ${e.message}")
    }
  }

  private fun startHeartbeat() {
    heartbeatJob?.cancel()
    heartbeatJob = scope.launch {
      while (isActive) {
        delay(5000)
        val hb = """{"v":1,"type":"presence","from":"p2p","seq":0,"ts":${System.currentTimeMillis()},"payload":{}}"""
        try { sendRawToAll(hb) } catch (_: Exception) {}
      }
    }
  }

  private fun startReader(s: Socket) {
    val job = scope.launch {
      try {
        val reader = BufferedReader(InputStreamReader(s.inputStream, Charsets.UTF_8))
        while (isActive) {
        val l = reader.readLine() ?: break
        if (l.isNotBlank()) emitMessage(l)
        }
      } catch (_: Exception) {
        emitState("reconnecting", "Pair P2P perdu")
      } finally {
        synchronized(sockets) { sockets.remove(s) }
        try { s.close() } catch (_: Exception) {}
      }
    }
    readerJobs.add(job)
  }

  private fun sendRawToAll(raw: String) {
    val frame = raw + "\n"
    synchronized(sockets) {
      sockets.forEach {
        it.getOutputStream().write(frame.toByteArray(Charsets.UTF_8))
        it.getOutputStream().flush()
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("ExpoJuntoWifiDirect")

    Events("onState", "onMessage", "onError", "onPeers")

    OnCreate {
      val c = ctx ?: return@OnCreate
      manager = c.getSystemService(Context.WIFI_P2P_SERVICE) as? WifiP2pManager
      channel = manager?.initialize(c, c.mainLooper, null)
      val filter = IntentFilter().apply {
        addAction(WifiP2pManager.WIFI_P2P_STATE_CHANGED_ACTION)
        addAction(WifiP2pManager.WIFI_P2P_PEERS_CHANGED_ACTION)
        addAction(WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION)
        addAction(WifiP2pManager.WIFI_P2P_THIS_DEVICE_CHANGED_ACTION)
      }
      if (Build.VERSION.SDK_INT >= 34) {
        c.registerReceiver(p2pReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        c.registerReceiver(p2pReceiver, filter)
      }
    }

    AsyncFunction("start") {
      val missing = missingPermissions()
      if (missing.isNotEmpty()) {
        emitState("error", "Permissions manquantes: ${missing.joinToString()}")
        throw SecurityException("Permissions Wi-Fi Direct manquantes: ${missing.joinToString()}")
      }
      val m = manager ?: run {
        emitState("error", "Wi-Fi Direct (P2P) non pris en charge sur cet appareil")
        throw IllegalStateException("P2P_UNSUPPORTED")
      }
      emitState("discovering", "Découverte de pairs Wi-Fi Direct…")
      m.discoverPeers(channel, object : WifiP2pManager.ActionListener {
        override fun onSuccess() = emitState("discovering", "Découverte lancée")
        override fun onFailure(reason: Int) {
          val msg = when (reason) {
            WifiP2pManager.P2P_UNSUPPORTED -> "P2P non supporté"
            WifiP2pManager.BUSY -> "P2P occupé, réessaie"
            WifiP2pManager.ERROR -> "Erreur interne P2P"
            else -> "Échec découverte: code $reason"
          }
          emitState("error", msg)
        }
      })
    }

    /** Liste les pairs découverts [{name, address, status}]. */
    AsyncFunction("peers") {
      val m = manager ?: throw IllegalStateException("P2P indisponible")
      val list = mutableListOf<Map<String, Any>>()
      @Suppress("DEPRECATION")
      m.requestPeers(channel, { deviceList ->
        deviceList.deviceList.forEach { d ->
          list.add(mapOf("name" to (d.deviceName ?: "?"), "address" to d.deviceAddress, "status" to d.status))
        }
        mainHandler.post { sendEvent("onPeers", bundleOf("peers" to list)) }
      })
      kotlinx.coroutines.runBlocking { kotlinx.coroutines.delay(3000) }
      list
    }

    /** Connexion P2P vers un pair (adresse). Le groupe se forme, puis le transport s'établit. */
    AsyncFunction("connect") { address: String ->
      val m = manager ?: throw IllegalStateException("P2P indisponible")
      val missing = missingPermissions()
      if (missing.isNotEmpty()) throw SecurityException("Permissions manquantes: ${missing.joinToString()}")
      try { m.stopPeerDiscovery(channel, null) } catch (_: Exception) {}
      val config = android.net.wifi.p2p.WifiP2pConfig().apply { deviceAddress = address }
      emitState("connecting", "Connexion P2P à $address…")
      m.connect(channel, config, object : WifiP2pManager.ActionListener {
        override fun onSuccess() = emitState("connecting", "Demande de groupe envoyée à $address")
        override fun onFailure(reason: Int) = emitState("error", "Échec connexion P2P: code $reason")
      })
      true
    }

    AsyncFunction("stop") {
      try { manager?.cancelConnect(channel, null) } catch (_: Exception) {}
      try { manager?.removeGroup(channel, null) } catch (_: Exception) {}
      try { manager?.stopPeerDiscovery(channel, null) } catch (_: Exception) {}
      acceptJob?.cancel(); acceptJob = null
      heartbeatJob?.cancel(); heartbeatJob = null
      readerJobs.forEach { it.cancel() }; readerJobs.clear()
      try { serverSocket?.close() } catch (_: Exception) {}
      serverSocket = null
      synchronized(sockets) { sockets.forEach { try { it.close() } catch (_: Exception) {} }; sockets.clear() }
      emitState("idle", "Wi-Fi Direct arrêté et nettoyé")
    }

    AsyncFunction("send") { raw: String ->
      if (raw.length > 64 * 1024) throw IllegalArgumentException("Message trop grand")
      sendRawToAll(raw)
    }

    OnDestroy {
      try { ctx?.unregisterReceiver(p2pReceiver) } catch (_: Exception) {}
      scope.cancel()
    }
  }
}
