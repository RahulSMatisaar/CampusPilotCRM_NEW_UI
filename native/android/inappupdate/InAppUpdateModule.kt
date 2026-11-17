package com.matisaar.campuspilotcrm.inappupdate

import android.app.Activity
import android.content.Intent
import android.util.Log
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallState
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.ActivityResult
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability

class InAppUpdateModule(
    private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext),
    ActivityEventListener,
    LifecycleEventListener {

    companion object {
        const val NAME = "InAppUpdateModule"
        private const val TAG = "InAppUpdateModule"
        private const val REQUEST_CODE_IN_APP_UPDATE = 42125
        private const val EVENT_INSTALL_STATUS = "onInstallStatusChanged"
    }

    private val appUpdateManager: AppUpdateManager by lazy {
        AppUpdateManagerFactory.create(reactContext)
    }

    private var pendingUpdatePromise: Promise? = null
    private var cachedAppUpdateInfo: AppUpdateInfo? = null

    // Debug simulation state (isolated to BuildConfig.DEBUG, zero effect on production)
    private var isSimulationEnabled = false
    private var simulatedPriority = 0
    private var simulatedStalenessDays = 0
    private var simulatedUpdateType = AppUpdateType.FLEXIBLE
    private var simulatedInstallStatus = InstallStatus.UNKNOWN
    private var simulatedBytesDownloaded: Long = 0
    private var simulatedTotalBytes: Long = 100_000_000

    private val installStateUpdatedListener = InstallStateUpdatedListener { state: InstallState ->
        sendInstallStateEvent(
            status = state.installStatus(),
            bytesDownloaded = state.bytesDownloaded(),
            totalBytesToDownload = state.totalBytesToDownload(),
            errorCode = state.installErrorCode()
        )
    }

    init {
        reactContext.addActivityEventListener(this)
        reactContext.addLifecycleEventListener(this)
        try {
            appUpdateManager.registerListener(installStateUpdatedListener)
        } catch (e: Exception) {
            Log.w(TAG, "Failed to register initial InstallStateUpdatedListener: ${e.message}")
        }
    }

    override fun getName(): String = NAME

    override fun getConstants(): MutableMap<String, Any> {
        val constants = mutableMapOf<String, Any>()
        constants["UPDATE_AVAILABILITY_UNKNOWN"] = UpdateAvailability.UNKNOWN
        constants["UPDATE_AVAILABILITY_NOT_AVAILABLE"] = UpdateAvailability.UPDATE_NOT_AVAILABLE
        constants["UPDATE_AVAILABILITY_AVAILABLE"] = UpdateAvailability.UPDATE_AVAILABLE
        constants["UPDATE_AVAILABILITY_DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS"] =
            UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS

        constants["UPDATE_TYPE_FLEXIBLE"] = AppUpdateType.FLEXIBLE
        constants["UPDATE_TYPE_IMMEDIATE"] = AppUpdateType.IMMEDIATE

        constants["INSTALL_STATUS_UNKNOWN"] = InstallStatus.UNKNOWN
        constants["INSTALL_STATUS_PENDING"] = InstallStatus.PENDING
        constants["INSTALL_STATUS_DOWNLOADING"] = InstallStatus.DOWNLOADING
        constants["INSTALL_STATUS_DOWNLOADED"] = InstallStatus.DOWNLOADED
        constants["INSTALL_STATUS_INSTALLING"] = InstallStatus.INSTALLING
        constants["INSTALL_STATUS_INSTALLED"] = InstallStatus.INSTALLED
        constants["INSTALL_STATUS_FAILED"] = InstallStatus.FAILED
        constants["INSTALL_STATUS_CANCELED"] = InstallStatus.CANCELED

        try {
            val pInfo = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
                reactContext.packageManager.getPackageInfo(
                    reactContext.packageName,
                    android.content.pm.PackageManager.PackageInfoFlags.of(0)
                )
            } else {
                @Suppress("DEPRECATION")
                reactContext.packageManager.getPackageInfo(reactContext.packageName, 0)
            }
            constants["CURRENT_VERSION_NAME"] = pInfo.versionName ?: "Unknown"
            val code = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.P) {
                pInfo.longVersionCode.toInt()
            } else {
                @Suppress("DEPRECATION")
                pInfo.versionCode
            }
            constants["CURRENT_VERSION_CODE"] = code
            constants["APPLICATION_ID"] = reactContext.packageName
        } catch (e: Exception) {
            constants["CURRENT_VERSION_NAME"] = "Unknown"
            constants["CURRENT_VERSION_CODE"] = -1
            constants["APPLICATION_ID"] = reactContext.packageName
        }

        return constants
    }

    private fun sendInstallStateEvent(
        status: Int,
        bytesDownloaded: Long,
        totalBytesToDownload: Long,
        errorCode: Int
    ) {
        try {
            val params = Arguments.createMap().apply {
                putInt("installStatus", status)
                putDouble("bytesDownloaded", bytesDownloaded.toDouble())
                putDouble("totalBytesToDownload", totalBytesToDownload.toDouble())
                putInt("installErrorCode", errorCode)
            }
            if (reactContext.hasActiveReactInstance()) {
                reactContext
                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit(EVENT_INSTALL_STATUS, params)
            }
        } catch (e: Exception) {
            Log.w(TAG, "Failed to emit install state event: ${e.message}")
        }
    }

    @ReactMethod
    fun getAppVersion(promise: Promise) {
        try {
            val pInfo = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
                reactContext.packageManager.getPackageInfo(
                    reactContext.packageName,
                    android.content.pm.PackageManager.PackageInfoFlags.of(0)
                )
            } else {
                @Suppress("DEPRECATION")
                reactContext.packageManager.getPackageInfo(reactContext.packageName, 0)
            }
            val versionName = pInfo.versionName ?: "Unknown"
            val versionCode = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.P) {
                pInfo.longVersionCode.toInt()
            } else {
                @Suppress("DEPRECATION")
                pInfo.versionCode
            }
            val map = Arguments.createMap().apply {
                putString("versionName", versionName)
                putInt("versionCode", versionCode)
                putString("packageName", reactContext.packageName)
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("E_APP_VERSION", e.message ?: "Failed to get package info")
        }
    }

    @ReactMethod
    fun checkForUpdate(promise: Promise) {
        if (com.matisaar.campuspilotcrm.BuildConfig.DEBUG && isSimulationEnabled) {
            val map = Arguments.createMap().apply {
                putInt("updateAvailability", UpdateAvailability.UPDATE_AVAILABLE)
                putInt("availableVersionCode", 9999)
                putInt("updatePriority", simulatedPriority)
                putInt("clientVersionStalenessDays", simulatedStalenessDays)
                putBoolean("isImmediateAllowed", simulatedUpdateType == AppUpdateType.IMMEDIATE)
                putBoolean("isFlexibleAllowed", simulatedUpdateType == AppUpdateType.FLEXIBLE)
                putInt("installStatus", simulatedInstallStatus)
            }
            promise.resolve(map)
            return
        }

        try {
            appUpdateManager.appUpdateInfo
                .addOnSuccessListener { info ->
                    cachedAppUpdateInfo = info
                    val map = Arguments.createMap().apply {
                        putInt("updateAvailability", info.updateAvailability())
                        putInt("availableVersionCode", info.availableVersionCode())
                        putInt("updatePriority", info.updatePriority())
                        val staleness = info.clientVersionStalenessDays()
                        putInt("clientVersionStalenessDays", staleness ?: -1)
                        putBoolean("isImmediateAllowed", info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE))
                        putBoolean("isFlexibleAllowed", info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE))
                        putInt("installStatus", info.installStatus())
                    }
                    promise.resolve(map)
                }
                .addOnFailureListener { exception ->
                    Log.w(TAG, "checkForUpdate failed: ${exception.message}")
                    // Graceful fallback for sideloaded, offline, or unavailable Google Play
                    val fallback = Arguments.createMap().apply {
                        putInt("updateAvailability", UpdateAvailability.UPDATE_NOT_AVAILABLE)
                        putInt("availableVersionCode", -1)
                        putInt("updatePriority", 0)
                        putInt("clientVersionStalenessDays", -1)
                        putBoolean("isImmediateAllowed", false)
                        putBoolean("isFlexibleAllowed", false)
                        putInt("installStatus", InstallStatus.UNKNOWN)
                        putString("error", exception.message ?: "Update check unavailable")
                    }
                    promise.resolve(fallback)
                }
        } catch (e: Exception) {
            Log.e(TAG, "Exception during checkForUpdate: ${e.message}", e)
            val fallback = Arguments.createMap().apply {
                putInt("updateAvailability", UpdateAvailability.UPDATE_NOT_AVAILABLE)
                putString("error", e.message ?: "Exception thrown")
            }
            promise.resolve(fallback)
        }
    }

    @ReactMethod
    fun startUpdate(updateType: Int, promise: Promise) {
        if (com.matisaar.campuspilotcrm.BuildConfig.DEBUG && isSimulationEnabled) {
            simulatedInstallStatus = InstallStatus.DOWNLOADING
            sendInstallStateEvent(
                status = InstallStatus.DOWNLOADING,
                bytesDownloaded = 10_000_000,
                totalBytesToDownload = simulatedTotalBytes,
                errorCode = 0
            )
            promise.resolve("SIMULATED_STARTED")
            return
        }

        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.reject("E_NO_ACTIVITY", "Current activity is null. Cannot start update flow.")
            return
        }

        val info = cachedAppUpdateInfo
        if (info == null) {
            promise.reject("E_NO_UPDATE_INFO", "No cached update info available. Call checkForUpdate first.")
            return
        }

        val appUpdateType = if (updateType == AppUpdateType.IMMEDIATE) {
            AppUpdateType.IMMEDIATE
        } else {
            AppUpdateType.FLEXIBLE
        }

        if (!info.isUpdateTypeAllowed(appUpdateType)) {
            promise.reject(
                "E_UPDATE_NOT_ALLOWED",
                "Update type $appUpdateType is not allowed by Google Play for this build."
            )
            return
        }

        try {
            pendingUpdatePromise = promise
            val options = AppUpdateOptions.defaultOptions(appUpdateType)
            val started = appUpdateManager.startUpdateFlowForResult(
                info,
                activity,
                options,
                REQUEST_CODE_IN_APP_UPDATE
            )
            if (!started) {
                pendingUpdatePromise = null
                promise.reject("E_START_FAILED", "Failed to start Google Play update flow.")
            }
        } catch (e: Exception) {
            Log.e(TAG, "startUpdate exception: ${e.message}", e)
            pendingUpdatePromise = null
            promise.reject("E_START_EXCEPTION", e.message)
        }
    }

    @ReactMethod
    fun completeUpdate(promise: Promise) {
        if (com.matisaar.campuspilotcrm.BuildConfig.DEBUG && isSimulationEnabled) {
            simulatedInstallStatus = InstallStatus.INSTALLED
            sendInstallStateEvent(
                status = InstallStatus.INSTALLED,
                bytesDownloaded = simulatedTotalBytes,
                totalBytesToDownload = simulatedTotalBytes,
                errorCode = 0
            )
            promise.resolve("SIMULATED_COMPLETED")
            return
        }

        try {
            appUpdateManager.completeUpdate()
                .addOnSuccessListener {
                    promise.resolve("UPDATE_COMPLETED")
                }
                .addOnFailureListener { exception ->
                    Log.w(TAG, "completeUpdate failed: ${exception.message}")
                    promise.reject("E_COMPLETE_FAILED", exception.message)
                }
        } catch (e: Exception) {
            Log.e(TAG, "completeUpdate exception: ${e.message}", e)
            promise.reject("E_COMPLETE_EXCEPTION", e.message)
        }
    }

    @ReactMethod
    fun resumeImmediateUpdateIfInProgress(promise: Promise) {
        if (com.matisaar.campuspilotcrm.BuildConfig.DEBUG && isSimulationEnabled) {
            promise.resolve(false)
            return
        }

        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve(false)
            return
        }

        try {
            appUpdateManager.appUpdateInfo
                .addOnSuccessListener { info ->
                    if (info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) {
                        cachedAppUpdateInfo = info
                        val started = appUpdateManager.startUpdateFlowForResult(
                            info,
                            activity,
                            AppUpdateOptions.defaultOptions(AppUpdateType.IMMEDIATE),
                            REQUEST_CODE_IN_APP_UPDATE
                        )
                        promise.resolve(started)
                    } else {
                        promise.resolve(false)
                    }
                }
                .addOnFailureListener {
                    promise.resolve(false)
                }
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    override fun onActivityResult(
        activity: Activity,
        requestCode: Int,
        resultCode: Int,
        data: Intent?
    ) {
        if (requestCode == REQUEST_CODE_IN_APP_UPDATE) {
            when (resultCode) {
                Activity.RESULT_OK -> {
                    pendingUpdatePromise?.resolve("RESULT_OK")
                }
                Activity.RESULT_CANCELED -> {
                    pendingUpdatePromise?.resolve("RESULT_CANCELED")
                }
                ActivityResult.RESULT_IN_APP_UPDATE_FAILED -> {
                    pendingUpdatePromise?.reject("E_UPDATE_FAILED", "Google Play in-app update failed.")
                }
                else -> {
                    pendingUpdatePromise?.resolve("RESULT_CODE_$resultCode")
                }
            }
            pendingUpdatePromise = null
        }
    }

    override fun onNewIntent(intent: Intent) {}

    override fun onHostResume() {
        val activity = reactContext.currentActivity ?: return
        try {
            appUpdateManager.appUpdateInfo.addOnSuccessListener { info ->
                if (info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) {
                    cachedAppUpdateInfo = info
                    appUpdateManager.startUpdateFlowForResult(
                        info,
                        activity,
                        AppUpdateOptions.defaultOptions(AppUpdateType.IMMEDIATE),
                        REQUEST_CODE_IN_APP_UPDATE
                    )
                } else if (info.installStatus() == InstallStatus.DOWNLOADED) {
                    sendInstallStateEvent(
                        status = InstallStatus.DOWNLOADED,
                        bytesDownloaded = 0L,
                        totalBytesToDownload = 0L,
                        errorCode = 0
                    )
                }
            }
        } catch (e: Exception) {
            Log.w(TAG, "onHostResume error checking update status: ${e.message}")
        }
    }

    override fun onHostPause() {}

    override fun onHostDestroy() {
        try {
            appUpdateManager.unregisterListener(installStateUpdatedListener)
        } catch (e: Exception) {
            Log.w(TAG, "Error unregistering listener: ${e.message}")
        }
    }

    // --- Debug Testing Simulation API (isolated from production) ---

    @ReactMethod
    fun enableDebugSimulation(
        enabled: Boolean,
        priority: Int,
        stalenessDays: Int,
        updateType: Int,
        promise: Promise
    ) {
        if (!com.matisaar.campuspilotcrm.BuildConfig.DEBUG) {
            promise.reject("E_NOT_ALLOWED", "Debug simulation is only allowed in debug builds.")
            return
        }
        isSimulationEnabled = enabled
        simulatedPriority = priority
        simulatedStalenessDays = stalenessDays
        simulatedUpdateType = updateType
        simulatedInstallStatus = InstallStatus.UNKNOWN
        promise.resolve(true)
    }

    @ReactMethod
    fun simulateDownloadProgress(percent: Double, promise: Promise) {
        if (!com.matisaar.campuspilotcrm.BuildConfig.DEBUG || !isSimulationEnabled) {
            promise.reject("E_NOT_ALLOWED", "Simulation is not active.")
            return
        }
        val clampedPercent = percent.coerceIn(0.0, 100.0)
        simulatedInstallStatus = InstallStatus.DOWNLOADING
        simulatedBytesDownloaded = ((clampedPercent / 100.0) * simulatedTotalBytes).toLong()
        sendInstallStateEvent(
            status = InstallStatus.DOWNLOADING,
            bytesDownloaded = simulatedBytesDownloaded,
            totalBytesToDownload = simulatedTotalBytes,
            errorCode = 0
        )
        promise.resolve(true)
    }

    @ReactMethod
    fun simulateDownloadComplete(promise: Promise) {
        if (!com.matisaar.campuspilotcrm.BuildConfig.DEBUG || !isSimulationEnabled) {
            promise.reject("E_NOT_ALLOWED", "Simulation is not active.")
            return
        }
        simulatedInstallStatus = InstallStatus.DOWNLOADED
        sendInstallStateEvent(
            status = InstallStatus.DOWNLOADED,
            bytesDownloaded = simulatedTotalBytes,
            totalBytesToDownload = simulatedTotalBytes,
            errorCode = 0
        )
        promise.resolve(true)
    }

    @ReactMethod
    fun simulateDownloadFailure(errorCode: Int, promise: Promise) {
        if (!com.matisaar.campuspilotcrm.BuildConfig.DEBUG || !isSimulationEnabled) {
            promise.reject("E_NOT_ALLOWED", "Simulation is not active.")
            return
        }
        simulatedInstallStatus = InstallStatus.FAILED
        sendInstallStateEvent(
            status = InstallStatus.FAILED,
            bytesDownloaded = 0,
            totalBytesToDownload = simulatedTotalBytes,
            errorCode = errorCode
        )
        promise.resolve(true)
    }

    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Int) {}
}
