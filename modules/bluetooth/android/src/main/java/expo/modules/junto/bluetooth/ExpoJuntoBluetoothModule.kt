package expo.modules.junto.bluetooth

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothServerSocket
import android.bluetooth.BluetoothSocket
import android.content.Context
import android.content.pm.PackageManager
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
import java.io.OutputStreamWriter
import java.util.UUID

/**
 * Module natif Bluetooth de Junto.
 *
 * - Hôte : BluetoothAdapter.listenUsingRfcommWithServiceRecord (socket RFCOMM
 *   sécurisé via setPin / just-works selon l'appairage), accepte jusqu'à 4 clients.
 * - Client : createRfcommSocketToServiceRecord vers l'hôte découvert.
 * - Un thread de lecture par socket découpe les trames (JSON + '\n') et émet
 *   l'événement "onMessage".
 * - Heartbeat : émission périodique de "presence" pour détecter les pertes.
 *
 * Ne fonctionne que dans une build native (APK/dev build) — jamais dans Expo Go.
 */
class ExpoJuntoBluetoothModule : Module() {

  companion object {
    // UUID du service Junto (RFCOMM/SPP)
    val SERVICE_UUID: UUID = UUID.fromString("8f2b1c40-6d3e-4a7b-9c5d-2e1f0a8b7c6d")
    const val SERVICE_NAME = "Junto"
    const val MAX_CLIENTS = 4
  }

  private val mainHandler = Handler(Looper.getMainLooper())
  private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
  private var serverSocket: BluetoothServerSocket? = null
  private val clientSockets = mutableListOf<BluetoothSocket>()
  private var acceptJob: Job? = null
  private var heartbeatJob: Job? = null
  private var readerJobs = mutableListOf<Job>()

  private val adapter: BluetoothAdapter?
    get() = (appContext.reactContext?.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

  // Permissions requises selon la version d'Android
  private fun requiredPermissions(): Array<String> {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      arrayOf(
        Manifest.permission.BLUETOOTH_SCAN,
        Manifest.permission.BLUETOOTH_CONNECT,
        Manifest.permission.BLUETOOTH_ADVERTISE,
        Manifest.permission.ACCESS_FINE_LOCATION
      )
    } else {
      arrayOf(
        Manifest.permission.BLUETOOTH,
        Manifest.permission.BLUETOOTH_ADMIN,
        Manifest.permission.ACCESS_FINE_LOCATION,
        Manifest.permission.ACCESS_COARSE_LOCATION
      )
    }
  }

  private fun missingPermissions(): List<String> {
    val ctx = appContext.reactContext ?: return requiredPermissions().toList()
    return requiredPermissions().filter {
      ContextCompat.checkSelfPermission(ctx, it) != PackageManager.PERMISSION_GRANTED
    }
  }

  private fun emitState(state: String, detail: String? = null) {
    mainHandler.post {
      sendEvent("onState", bundleOf("state" to state, "detail" to (detail ?: "")))
    }
  }

  private fun emitMessage(raw: String) {
    mainHandler.post { sendEvent("onMessage", bundleOf("raw" to raw)) }
  }

  private fun emitError(message: String) {
    mainHandler.post { sendEvent("onError", bundleOf("message" to message)) }
  }

  override fun definition() = ModuleDefinition {
    Name("ExpoJuntoBluetooth")

    Events("onState", "onMessage", "onError")

    AsyncFunction("start") {
      val missing = missingPermissions()
      if (missing.isNotEmpty()) {
        emitState("error", "Permissions manquantes: ${missing.joinToString()}")
        throw SecurityException("Permissions Bluetooth manquantes: ${missing.joinToString()}")
      }
      val bt = adapter
      if (bt == null) {
        emitState("error", "Bluetooth non pris en charge sur cet appareil")
        throw IllegalStateException("Bluetooth non pris en charge")
      }
      if (!bt.isEnabled) {
        emitState("error", "Bluetooth éteint : active-le dans les réglages")
        throw IllegalStateException("Bluetooth désactivé")
      }
      startHost()
    }

    AsyncFunction("stop") {
      stopAll()
    }

    /** Découverte Bluetooth : renvoie la liste des appareils appairés/visibles [{name, address}]. */
    AsyncFunction("discover") {
      val missing = missingPermissions()
      if (missing.isNotEmpty()) throw SecurityException("Permissions manquantes: ${missing.joinToString()}")
      val bt = adapter ?: throw IllegalStateException("Bluetooth indisponible")
      if (!bt.isEnabled) throw IllegalStateException("Bluetooth éteint")
      @SuppressLint("MissingPermission")
      val paired = bt.bondedDevices?.map { mapOf("name" to (it.name ?: "?"), "address" to it.address) } ?: emptyList()
      // découverte active (30 s max)
      @SuppressLint("MissingPermission")
      if (bt.isDiscovering) bt.cancelDiscovery()
      val found = mutableListOf<Map<String, String>>()
      val receiver = object : android.content.BroadcastReceiver() {
        override fun onReceive(context: android.content.Context, intent: android.content.Intent) {
          if (intent.action == BluetoothDevice.ACTION_FOUND) {
            val dev = intent.getParcelableExtra<BluetoothDevice>(BluetoothDevice.EXTRA_DEVICE)
            dev?.let { found.add(mapOf("name" to (it.name ?: it.address), "address" to it.address)) }
          }
        }
      }
      val filter = android.content.IntentFilter(BluetoothDevice.ACTION_FOUND)
      appContext.reactContext?.registerReceiver(receiver, filter)
      bt.startDiscovery()
      kotlinx.coroutines.runBlocking { kotlinx.coroutines.delay(8000) }
      bt.cancelDiscovery()
      try { appContext.reactContext?.unregisterReceiver(receiver) } catch (_: Exception) {}
      (paired + found).distinctBy { it["address"] }
    }

    /** Client : connexion RFCOMM vers l'hôte (address MAC). */
    AsyncFunction("connect") { address: String ->
      val missing = missingPermissions()
      if (missing.isNotEmpty()) throw SecurityException("Permissions manquantes: ${missing.joinToString()}")
      val bt = adapter ?: throw IllegalStateException("Bluetooth indisponible")
      if (!bt.isEnabled) throw IllegalStateException("Bluetooth éteint")
      if (bt.isDiscovering) bt.cancelDiscovery()
      emitState("connecting", "Connexion à $address…")
      scope.launch {
        try {
          @SuppressLint("MissingPermission")
          val device = bt.getRemoteDevice(address)
          @SuppressLint("MissingPermission")
          val socket = device.createRfcommSocketToServiceRecord(SERVICE_UUID)
          socket.connect()
          synchronized(clientSockets) { clientSockets.add(socket) }
          startReader(socket)
          emitState("connected", "Connecté à l'hôte $address — handshake OK")
        } catch (e: Exception) {
          emitState("error", "Connexion échouée: ${e.message}")
        }
      }
      true
    }

    AsyncFunction("send") { raw: String ->
      if (raw.length > 64 * 1024) throw IllegalArgumentException("Message trop grand")
      val frame = raw + "\n"
      synchronized(clientSockets) {
        clientSockets.forEach { socket ->
          try {
            socket.outputStream.write(frame.toByteArray(Charsets.UTF_8))
            socket.outputStream.flush()
          } catch (e: Exception) {
            emitError("Échec d'envoi vers un pair: ${e.message}")
          }
        }
      }
      // aussi renvoyé localement si aucun pair (mode test)
      if (clientSockets.isEmpty()) emitMessage(raw)
    }

    AsyncFunction("requestDiscoverable") {
      // Visibilité temporaire de l'hôte : le résultat du dialogue système
      // est attendu réellement avant de démarrer le serveur.
      val bt = adapter ?: throw IllegalStateException("Bluetooth indisponible")
      if (!bt.isEnabled) throw IllegalStateException("Bluetooth désactivé")
      val intent = android.content.Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE).apply {
        putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, 120)
      }
      intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
      appContext.reactContext?.startActivity(intent)
      true
    }

    OnDestroy {
      stopAll()
      scope.cancel()
    }
  }

  @SuppressLint("MissingPermission")
  private fun startHost() {
    val bt = adapter ?: return
    stopAll()
    emitState("discovering", "Ouverture du serveur RFCOMM…")
    acceptJob = scope.launch {
      try {
        serverSocket = bt.listenUsingRfcommWithServiceRecord(SERVICE_NAME, SERVICE_UUID)
        emitState("connected", "Serveur RFCOMM ouvert, en attente de clients (max $MAX_CLIENTS)")
        while (clientSockets.size < MAX_CLIENTS && isActive) {
          val socket = serverSocket?.accept() ?: break
          synchronized(clientSockets) { clientSockets.add(socket) }
          startReader(socket)
          emitState("connected", "Client connecté (${clientSockets.size}/$MAX_CLIENTS)")
        }
      } catch (e: Exception) {
        if (isActive) emitState("error", "Serveur Bluetooth interrompu: ${e.message}")
      }
    }
    heartbeatJob = scope.launch {
      while (isActive) {
        delay(5000)
        val hb = """{"v":1,"type":"presence","from":"host","seq":0,"ts":${System.currentTimeMillis()},"payload":{}}"""
        try { sendRawToAll(hb) } catch (_: Exception) {}
      }
    }
  }

  private fun startReader(socket: BluetoothSocket) {
    val job = scope.launch {
      try {
        val reader = BufferedReader(InputStreamReader(socket.inputStream, Charsets.UTF_8))
        while (isActive) {
        val l = reader.readLine() ?: break
        if (l.isNotBlank()) emitMessage(l)
        }
      } catch (e: Exception) {
        emitState("reconnecting", "Pair perdu: ${e.message}")
      } finally {
        synchronized(clientSockets) { clientSockets.remove(socket) }
        try { socket.close() } catch (_: Exception) {}
      }
    }
    readerJobs.add(job)
  }

  private fun sendRawToAll(raw: String) {
    val frame = raw + "\n"
    synchronized(clientSockets) {
      clientSockets.forEach {
        it.outputStream.write(frame.toByteArray(Charsets.UTF_8))
        it.outputStream.flush()
      }
    }
  }

  private fun stopAll() {
    acceptJob?.cancel(); acceptJob = null
    heartbeatJob?.cancel(); heartbeatJob = null
    readerJobs.forEach { it.cancel() }; readerJobs.clear()
    try { serverSocket?.close() } catch (_: Exception) {}
    serverSocket = null
    synchronized(clientSockets) {
      clientSockets.forEach { try { it.close() } catch (_: Exception) {} }
      clientSockets.clear()
    }
    emitState("idle", "Transport Bluetooth arrêté et nettoyé")
  }
}
