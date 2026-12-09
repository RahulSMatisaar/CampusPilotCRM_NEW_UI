package com.matisaar.campuspilotcrm.dialer

import android.Manifest
import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.telecom.PhoneAccount
import android.telecom.TelecomManager
import android.telecom.PhoneAccountHandle
import android.telephony.SubscriptionManager
import android.telephony.SubscriptionInfo
import android.telephony.TelephonyManager
import android.util.Log
import android.net.Uri
import android.database.Cursor
import android.provider.CallLog
import android.provider.MediaStore
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

import com.matisaar.campuspilotcrm.MainActivity
import com.matisaar.campuspilotcrm.overlay.CampusPilotOverlayService
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Dynamic
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableType
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule

class DialerModule(
    
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(
    reactContext,
),
    ActivityEventListener {
        @ReactMethod
fun addListener(
    eventName: String,
) {
    // Required by React Native NativeEventEmitter.
}

@ReactMethod
fun removeListeners(
    count: Int,
) {
    // Required by React Native NativeEventEmitter.
}

    companion object {

        private const val MODULE_NAME =
            "DialerModule"

        private const val REQUEST_CODE_SET_DEFAULT_DIALER =
            4271

        private const val REQUEST_CODE_CALL_SCREENING_ROLE =
            4273

        private const val EVENT_PHONE_STATE_CHANGED =
            "phone-state-changed"

        private const val CALL_REQUEST_CHANNEL_ID =
            "campuspilot_call_requests"

        private const val REMOTE_CALL_ACTION =
            "RemoteCall"

        private const val TAG = "DialerModule"

        /** String extras passed through to JS with an overlay/notification action. */
        private val OVERLAY_EXTRA_KEYS = listOf(
            "leadId", "phone", "name", "email", "programId", "courseId",
            "initialTab", "requestId", "ackToken",
        )
    }

    private var pendingPromise: Promise? =
        null

    private var pendingCallScreeningPromise: Promise? =
        null

    private val phoneStateObserver =
        PhoneStateObserver(
            reactContext,
        )

    init {
        reactContext.addActivityEventListener(
            this,
        )
    }

    override fun getName(): String =
        MODULE_NAME

    // ============================================================
    // NEW PHONE-STATE OBSERVER
    // ============================================================

    @ReactMethod
    fun startPhoneStateObserver(
        promise: Promise,
    ) { 

        try {

            val started =
                phoneStateObserver.start { event ->

                    val map =
                        Arguments.createMap().apply {

                            putString(
                                "state",
                                event.state.name.lowercase(),
                            )

                            event.phoneNumber
                                ?.let { phone ->
                                    putString(
                                        "phoneNumber",
                                        phone,
                                    )
                                }
                        }

                    emitEvent(
                        EVENT_PHONE_STATE_CHANGED,
                        map,
                    )
                }

            if (started) {
                promise.resolve(true)
            } else {
                promise.reject(
                    "PHONE_STATE_OBSERVER_START_ERROR",
                    "Unable to start phone-state observer. " +
                        "READ_PHONE_STATE may not be granted.",
                )
            }

        } catch (error: Exception) {

            promise.reject(
                "PHONE_STATE_OBSERVER_START_ERROR",
                error.message,
                error,
            )
        }
    }
    @ReactMethod
fun openDialer(
    phoneNumber: String,
    promise: Promise,
) {
    try {
        val cleanedNumber =
            phoneNumber
                .trim()
                .replace(" ", "")
                .replace("-", "")
                .replace("(", "")
                .replace(")", "")

        if (cleanedNumber.isBlank()) {
            promise.reject(
                "OPEN_DIALER_INVALID_NUMBER",
                "Phone number is empty.",
            )
            return
        }

        CampusPilotOverlayService.setLastKnownNumber(cleanedNumber)

        val intent =
            Intent(
                Intent.ACTION_DIAL,
                Uri.parse(
                    "tel:$cleanedNumber",
                ),
            )

        intent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK,
        )

        reactContext.startActivity(
            intent,
        )

        promise.resolve(true)

    } catch (error: Exception) {
        promise.reject(
            "OPEN_DIALER_ERROR",
            error.message,
            error,
        )
    }
}

    // ============================================================
    // REMOTE CALL (web CRM "Call" -> this phone)
    // ============================================================

    /**
     * Starts a call for a request from the web CRM. With CALL_PHONE granted the call is placed
     * directly (ACTION_CALL; dual-SIM phones show their SIM picker), otherwise the dialer opens
     * with the number filled in (ACTION_DIAL). Resolves "call" or "dial".
     *
     * From the background this needs the "Display over other apps" permission (Android's
     * background-activity-start exemption); callers fall back to a notification otherwise.
     */
    @ReactMethod
    fun getSimCards(promise: Promise) {
        try {
            val simList = Arguments.createArray()

            val hasPhoneState = ContextCompat.checkSelfPermission(
                reactContext,
                Manifest.permission.READ_PHONE_STATE,
            ) == PackageManager.PERMISSION_GRANTED

            val hasPhoneNumbers = ContextCompat.checkSelfPermission(
                reactContext,
                Manifest.permission.READ_PHONE_NUMBERS,
            ) == PackageManager.PERMISSION_GRANTED

            if (!hasPhoneState && !hasPhoneNumbers) {
                promise.resolve(simList)
                return
            }

            val subscriptionManager =
                reactContext.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager

            if (subscriptionManager != null) {
                val activeList: List<SubscriptionInfo>? = subscriptionManager.activeSubscriptionInfoList
                if (activeList != null) {
                    for (info in activeList) {
                        val map = Arguments.createMap()
                        map.putInt("simSlotIndex", info.simSlotIndex)
                        map.putInt("subscriptionId", info.subscriptionId)
                        val carrier = info.carrierName?.toString().orEmpty().trim()
                        val display = info.displayName?.toString().orEmpty().trim()

                        var simLabel = "SIM ${info.simSlotIndex + 1}"
                        if (display.isNotBlank() &&
                            !display.equals("SIM 1", ignoreCase = true) &&
                            !display.equals("SIM 2", ignoreCase = true) &&
                            !display.equals("SIM1", ignoreCase = true) &&
                            !display.equals("SIM2", ignoreCase = true)
                        ) {
                            simLabel = "$simLabel ($display)"
                        } else if (carrier.isNotBlank()) {
                            simLabel = "$simLabel ($carrier)"
                        }

                        map.putString("displayName", simLabel)
                        map.putString("carrierName", carrier)

                        var simPhoneNumber = ""
                        try {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                simPhoneNumber = subscriptionManager.getPhoneNumber(info.subscriptionId).orEmpty().trim()
                            }
                        } catch (_: Exception) {}

                        if (simPhoneNumber.isBlank()) {
                            try {
                                @Suppress("DEPRECATION")
                                simPhoneNumber = info.number?.toString().orEmpty().trim()
                            } catch (_: Exception) {}
                        }

                        val countryIso = info.countryIso?.toString().orEmpty().trim()
                        map.putString("countryIso", countryIso)

                        val iccId = try {
                            info.iccId?.toString().orEmpty().trim()
                        } catch (_: Exception) { "" }
                        map.putString("iccId", iccId)

                        map.putString("phoneNumber", simPhoneNumber)
                        simList.pushMap(map)
                    }
                }
            }

            promise.resolve(simList)
        } catch (e: Exception) {
            Log.w(MODULE_NAME, "Failed to get SIM cards: ${e.message}")
            promise.resolve(Arguments.createArray())
        }
    }

    @ReactMethod
    fun findMatchingSim(registeredMobile: String, promise: Promise) {
        try {
            val resultMap = Arguments.createMap()
            val cleanRegistered = registeredMobile.replace(Regex("[^0-9]"), "")
            if (cleanRegistered.isBlank() || cleanRegistered.length < 5) {
                resultMap.putString("status", "INVALID_REGISTERED_NUMBER")
                promise.resolve(resultMap)
                return
            }

            val hasPhoneState = ContextCompat.checkSelfPermission(
                reactContext,
                Manifest.permission.READ_PHONE_STATE,
            ) == PackageManager.PERMISSION_GRANTED

            val hasPhoneNumbers = ContextCompat.checkSelfPermission(
                reactContext,
                Manifest.permission.READ_PHONE_NUMBERS,
            ) == PackageManager.PERMISSION_GRANTED

            if (!hasPhoneState && !hasPhoneNumbers) {
                resultMap.putString("status", "PERMISSION_DENIED")
                promise.resolve(resultMap)
                return
            }

            val subscriptionManager =
                reactContext.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager
            val activeList: List<SubscriptionInfo>? = subscriptionManager?.activeSubscriptionInfoList

            if (activeList.isNullOrEmpty()) {
                resultMap.putString("status", "NO_SIM")
                promise.resolve(resultMap)
                return
            }

            val regTarget = if (cleanRegistered.length >= 10) {
                cleanRegistered.substring(cleanRegistered.length - 10)
            } else {
                cleanRegistered
            }

            var hasAnyPhoneNumber = false
            for (info in activeList) {
                var simPhoneNumber = ""
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        simPhoneNumber = subscriptionManager.getPhoneNumber(info.subscriptionId).orEmpty().trim()
                    }
                } catch (_: Exception) {}

                if (simPhoneNumber.isBlank()) {
                    try {
                        @Suppress("DEPRECATION")
                        simPhoneNumber = info.number?.toString().orEmpty().trim()
                    } catch (_: Exception) {}
                }

                val cleanSimNumber = simPhoneNumber.replace(Regex("[^0-9]"), "")
                if (cleanSimNumber.isNotBlank() && cleanSimNumber.length >= 5) {
                    hasAnyPhoneNumber = true
                    val simTarget = if (cleanSimNumber.length >= 10) {
                        cleanSimNumber.substring(cleanSimNumber.length - 10)
                    } else {
                        cleanSimNumber
                    }

                    if (cleanSimNumber == cleanRegistered || simTarget == regTarget) {
                        resultMap.putString("status", "MATCHED")
                        resultMap.putInt("simSlotIndex", info.simSlotIndex)
                        resultMap.putInt("subscriptionId", info.subscriptionId)
                        resultMap.putString("carrierName", info.carrierName?.toString().orEmpty().trim())
                        resultMap.putString("phoneNumber", simPhoneNumber)
                        promise.resolve(resultMap)
                        return
                    }
                }
            }

            if (hasAnyPhoneNumber) {
                resultMap.putString("status", "MISMATCH")
            } else {
                resultMap.putString("status", "NUMBER_UNAVAILABLE")
            }
            promise.resolve(resultMap)
        } catch (e: Exception) {
            Log.w(MODULE_NAME, "Failed to find matching SIM: ${e.message}")
            val errorMap = Arguments.createMap()
            errorMap.putString("status", "ERROR")
            errorMap.putString("error", e.message.orEmpty())
            promise.resolve(errorMap)
        }
    }

    @ReactMethod
    fun placeCall(
        phoneNumber: String,
        promise: Promise,
    ) {
        // Generic call without explicit verified SIM is strictly blocked.
        promise.reject(
            "CALL_BLOCKED_NO_SIM",
            "Outgoing call blocked: Outgoing calls require a verified registered SIM subscription."
        )
    }

    @ReactMethod
    fun placeCallWithSubscription(
        phoneNumber: String,
        simSlotIndex: Int,
        subscriptionId: Int,
        promise: Promise,
    ) {
        placeCallInternal(phoneNumber, simSlotIndex, subscriptionId, promise)
    }

    @ReactMethod
    fun placeCallWithSim(
        phoneNumber: String,
        simSlotIndex: Int,
        subscriptionId: Int,
        promise: Promise,
    ) {
        placeCallInternal(phoneNumber, simSlotIndex, subscriptionId, promise)
    }

    private data class PhoneAccountResolution(
        val handle: PhoneAccountHandle?,
        val resolvedSubId: Int,
        val strategy: String,
        val simAccountCount: Int,
        val totalAccountCount: Int,
        val hasPhoneStatePermission: Boolean,
    )

    private fun placeCallInternal(
        phoneNumber: String,
        simSlotIndex: Int,
        subscriptionId: Int,
        promise: Promise,
    ) {
        try {
            val cleanedNumber = cleanPhoneNumber(phoneNumber)

            if (cleanedNumber.isBlank()) {
                promise.reject("PLACE_CALL_INVALID_NUMBER", "Phone number is empty.")
                return
            }

            // Critical Rule: Never place a call without a verified matching subscription.
            if (simSlotIndex < 0 && subscriptionId <= 0) {
                promise.reject(
                    "CALL_BLOCKED_NO_SIM",
                    "Outgoing call blocked: A verified registered SIM subscription is required."
                )
                return
            }

            val canCallDirectly =
                ContextCompat.checkSelfPermission(
                    reactContext,
                    Manifest.permission.CALL_PHONE,
                ) == PackageManager.PERMISSION_GRANTED

            if (!canCallDirectly) {
                promise.reject(
                    "CALL_PERMISSION_DENIED",
                    "CALL_PHONE permission is required to place calls through LeadNest."
                )
                return
            }

            val subscriptionManager =
                reactContext.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager
            val activeList: List<SubscriptionInfo>? = subscriptionManager?.activeSubscriptionInfoList

            if (activeList.isNullOrEmpty()) {
                promise.reject(
                    "CALL_BLOCKED_NO_ACTIVE_SIM",
                    "Outgoing call blocked: No active SIM cards found on device."
                )
                return
            }

            // Strictly locate the active SubscriptionInfo matching the requested SIM.
            val subInfo = activeList.find { info ->
                (subscriptionId > 0 && info.subscriptionId == subscriptionId) ||
                (subscriptionId <= 0 && simSlotIndex >= 0 && info.simSlotIndex == simSlotIndex)
            }

            if (subInfo == null) {
                Log.w(
                    TAG,
                    "placeCallInternal blocked: api=${Build.VERSION.SDK_INT} requestedSlot=$simSlotIndex requestedSubId=$subscriptionId not found in active SIMs (${activeList.size})"
                )
                promise.reject(
                    "CALL_BLOCKED_SIM_NOT_FOUND",
                    "Outgoing call blocked: Registered SIM is not available on this phone."
                )
                return
            }

            val actualSlot = subInfo.simSlotIndex
            val actualSubId = subInfo.subscriptionId
            val telecomManager =
                reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            val telephonyManager =
                reactContext.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager

            val simState = getSimStateSafe(telephonyManager, actualSlot)
            if (simState == TelephonyManager.SIM_STATE_ABSENT ||
                simState == TelephonyManager.SIM_STATE_PERM_DISABLED ||
                simState == TelephonyManager.SIM_STATE_NOT_READY
            ) {
                Log.w(
                    TAG,
                    "placeCallInternal blocked: SIM not ready api=${Build.VERSION.SDK_INT} actualSlot=$actualSlot actualSubId=$actualSubId simState=$simState"
                )
                promise.reject(
                    "CALL_BLOCKED_SIM_NOT_READY",
                    "Outgoing call blocked: Registered SIM is not ready to place calls."
                )
                return
            }

            val resolution = resolvePhoneAccountHandle(
                telecomManager = telecomManager,
                telephonyManager = telephonyManager,
                subInfo = subInfo,
                activeSimCount = activeList.size,
            )

            // On dual/multi-SIM devices, never silently place a call without a verified PhoneAccountHandle,
            // because the system or OEM dialer could route the call over the wrong SIM or drop it.
            if (resolution.handle == null && activeList.size > 1) {
                Log.w(
                    TAG,
                    "placeCallInternal blocked (dual-SIM unverified account): api=${Build.VERSION.SDK_INT} " +
                        "requestedSlot=$simSlotIndex requestedSubId=$subscriptionId actualSlot=$actualSlot " +
                        "actualSubId=$actualSubId strategy=${resolution.strategy} " +
                        "simAccounts=${resolution.simAccountCount}/${resolution.totalAccountCount} " +
                        "hasReadPhoneState=${resolution.hasPhoneStatePermission}"
                )
                if (!resolution.hasPhoneStatePermission) {
                    promise.reject(
                        "CALL_PERMISSION_DENIED",
                        "READ_PHONE_STATE permission is required to verify your registered SIM on dual-SIM devices."
                    )
                } else {
                    promise.reject(
                        "CALL_BLOCKED_PHONE_ACCOUNT_UNAVAILABLE",
                        "Outgoing call blocked: Could not verify the calling account for your registered SIM. Please check SIM call settings and try again."
                    )
                }
                return
            }

            CampusPilotOverlayService.setLastKnownNumber(cleanedNumber)
            val targetUri = Uri.fromParts("tel", cleanedNumber, null)

            var initiationMethod = "none"
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && telecomManager != null) {
                val extras = Bundle()
                if (resolution.handle != null) {
                    extras.putParcelable(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, resolution.handle)
                }

                try {
                    telecomManager.placeCall(targetUri, extras)
                    initiationMethod = if (resolution.handle != null) {
                        "telecom_place_call"
                    } else {
                        "telecom_place_call_single_sim"
                    }
                    logCallPlacementDiagnostics(
                        requestedSlot = simSlotIndex,
                        requestedSubId = subscriptionId,
                        subInfo = subInfo,
                        simState = simState,
                        resolution = resolution,
                        initiationMethod = initiationMethod,
                        result = "success",
                    )
                    promise.resolve("call")
                    return
                } catch (secEx: SecurityException) {
                    logCallPlacementDiagnostics(
                        requestedSlot = simSlotIndex,
                        requestedSubId = subscriptionId,
                        subInfo = subInfo,
                        simState = simState,
                        resolution = resolution,
                        initiationMethod = "telecom_place_call",
                        result = "security_exception:${secEx.message}",
                    )
                    promise.reject(
                        "CALL_PERMISSION_DENIED",
                        secEx.message ?: "Missing permission to place outgoing call."
                    )
                    return
                } catch (telecomEx: Exception) {
                    // Documented fallback for OEM ROMs where TelecomManager.placeCall throws a runtime error.
                    // Keep intent strictly clean: only attach EXTRA_PHONE_ACCOUNT_HANDLE (never undocumented OEM slot/sub extras).
                    Log.w(
                        TAG,
                        "TelecomManager.placeCall failed (${telecomEx.javaClass.simpleName}: ${telecomEx.message}); falling back to clean ACTION_CALL"
                    )
                }
            }

            val fallbackIntent = Intent(Intent.ACTION_CALL, targetUri).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                if (resolution.handle != null) {
                    putExtra(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, resolution.handle)
                }
            }
            reactContext.startActivity(fallbackIntent)
            initiationMethod = if (resolution.handle != null) {
                "action_call_handle_fallback"
            } else {
                "action_call_single_sim_fallback"
            }
            logCallPlacementDiagnostics(
                requestedSlot = simSlotIndex,
                requestedSubId = subscriptionId,
                subInfo = subInfo,
                simState = simState,
                resolution = resolution,
                initiationMethod = initiationMethod,
                result = "success",
            )
            promise.resolve("call")
        } catch (error: Exception) {
            Log.e(
                TAG,
                "placeCallInternal error: api=${Build.VERSION.SDK_INT} requestedSlot=$simSlotIndex requestedSubId=$subscriptionId error=${error.message}",
                error
            )
            promise.reject("PLACE_CALL_ERROR", error.message, error)
        }
    }

    private fun getSimStateSafe(telephonyManager: TelephonyManager?, slotIndex: Int): Int {
        if (telephonyManager == null) return TelephonyManager.SIM_STATE_UNKNOWN
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && slotIndex >= 0) {
                telephonyManager.getSimState(slotIndex)
            } else {
                telephonyManager.simState
            }
        } catch (_: Exception) {
            TelephonyManager.SIM_STATE_UNKNOWN
        }
    }

    private fun resolvePhoneAccountHandle(
        telecomManager: TelecomManager?,
        telephonyManager: TelephonyManager?,
        subInfo: SubscriptionInfo,
        activeSimCount: Int,
    ): PhoneAccountResolution {
        val hasPhoneState = ContextCompat.checkSelfPermission(
            reactContext,
            Manifest.permission.READ_PHONE_STATE,
        ) == PackageManager.PERMISSION_GRANTED

        if (!hasPhoneState) {
            return PhoneAccountResolution(
                handle = null,
                resolvedSubId = -1,
                strategy = "READ_PHONE_STATE_DENIED",
                simAccountCount = 0,
                totalAccountCount = 0,
                hasPhoneStatePermission = false,
            )
        }

        if (telecomManager == null) {
            return PhoneAccountResolution(
                handle = null,
                resolvedSubId = -1,
                strategy = "TELECOM_UNAVAILABLE",
                simAccountCount = 0,
                totalAccountCount = 0,
                hasPhoneStatePermission = true,
            )
        }

        val allAccounts = try {
            telecomManager.callCapablePhoneAccounts.orEmpty()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to query callCapablePhoneAccounts: ${e.message}")
            emptyList()
        }

        val simAccounts = allAccounts.filter { handle ->
            isVerifiedSimCallAccount(telecomManager, handle)
        }

        if (simAccounts.isEmpty()) {
            return PhoneAccountResolution(
                handle = null,
                resolvedSubId = -1,
                strategy = "NO_SIM_CAPABLE_PHONE_ACCOUNTS",
                simAccountCount = 0,
                totalAccountCount = allAccounts.size,
                hasPhoneStatePermission = true,
            )
        }

        val actualSubId = subInfo.subscriptionId
        val actualSlot = subInfo.simSlotIndex
        val iccId = try {
            subInfo.iccId?.trim().orEmpty()
        } catch (_: Exception) {
            ""
        }

        // Helper to read OS-reported subscriptionId for a PhoneAccountHandle on Android 10+ (API 29+).
        fun getHandleSubId(handle: PhoneAccountHandle): Int {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && telephonyManager != null) {
                return try {
                    val subId = telephonyManager.getSubscriptionId(handle)
                    if (SubscriptionManager.isValidSubscriptionId(subId)) subId else -1
                } catch (_: Exception) {
                    -1
                }
            }
            return -1
        }

        // 1. Primary (API 29+): exact TelephonyManager.getSubscriptionId(handle) match.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && actualSubId > 0) {
            for (handle in simAccounts) {
                val handleSubId = getHandleSubId(handle)
                if (handleSubId == actualSubId) {
                    return PhoneAccountResolution(
                        handle = handle,
                        resolvedSubId = handleSubId,
                        strategy = "TELEPHONY_GET_SUBSCRIPTION_ID",
                        simAccountCount = simAccounts.size,
                        totalAccountCount = allAccounts.size,
                        hasPhoneStatePermission = true,
                    )
                }
            }
        }

        // 2. Secondary: match SIM handle metadata (only if OS did not assign it to a different valid subId).
        for (handle in simAccounts) {
            val handleSubId = getHandleSubId(handle)
            if (handleSubId > 0 && actualSubId > 0 && handleSubId != actualSubId) {
                continue
            }

            val handleId = handle.id.orEmpty()
            val strategy = when {
                actualSubId > 0 && handleId == actualSubId.toString() -> "HANDLE_ID_SUB_ID"
                iccId.isNotBlank() && handleId.contains(iccId, ignoreCase = true) -> "HANDLE_ID_ICCID"
                hasMatchingAccountExtraSubId(telecomManager, handle, actualSubId) -> "PHONE_ACCOUNT_EXTRAS_SUB_ID"
                actualSlot >= 0 && (
                    handleId.endsWith("_$actualSlot") ||
                    handleId.endsWith(":$actualSlot") ||
                    handleId == actualSlot.toString()
                ) -> "HANDLE_ID_SLOT_SUFFIX"
                else -> null
            }

            if (strategy != null) {
                return PhoneAccountResolution(
                    handle = handle,
                    resolvedSubId = if (handleSubId > 0) handleSubId else actualSubId,
                    strategy = strategy,
                    simAccountCount = simAccounts.size,
                    totalAccountCount = allAccounts.size,
                    hasPhoneStatePermission = true,
                )
            }
        }

        // 3. Unambiguous single-SIM 1:1 fallback when there is exactly 1 active SIM and 1 enabled SIM account.
        if (activeSimCount == 1 && simAccounts.size == 1) {
            val onlyHandle = simAccounts[0]
            val handleSubId = getHandleSubId(onlyHandle)
            if (handleSubId <= 0 || actualSubId <= 0 || handleSubId == actualSubId) {
                return PhoneAccountResolution(
                    handle = onlyHandle,
                    resolvedSubId = if (handleSubId > 0) handleSubId else actualSubId,
                    strategy = "SINGLE_SIM_ONLY_ACCOUNT",
                    simAccountCount = simAccounts.size,
                    totalAccountCount = allAccounts.size,
                    hasPhoneStatePermission = true,
                )
            }
        }

        return PhoneAccountResolution(
            handle = null,
            resolvedSubId = -1,
            strategy = "NO_MATCHING_PHONE_ACCOUNT",
            simAccountCount = simAccounts.size,
            totalAccountCount = allAccounts.size,
            hasPhoneStatePermission = true,
        )
    }

    private fun isVerifiedSimCallAccount(
        telecomManager: TelecomManager,
        handle: PhoneAccountHandle,
    ): Boolean {
        val account: PhoneAccount? = try {
            telecomManager.getPhoneAccount(handle)
        } catch (_: Exception) {
            null
        }

        if (account != null) {
            if (!account.isEnabled) {
                return false
            }
            if (account.hasCapabilities(PhoneAccount.CAPABILITY_SIM_SUBSCRIPTION)) {
                return true
            }
            // Reject third-party VoIP/self-managed accounts; allow only carrier/telephony call providers if SIM capability flag is omitted.
            val pkg = handle.componentName.packageName.lowercase()
            val cls = handle.componentName.className.lowercase()
            return account.hasCapabilities(PhoneAccount.CAPABILITY_CALL_PROVIDER) &&
                (pkg.contains("phone") || pkg.contains("telecom") || cls.contains("telephony"))
        }

        val pkg = handle.componentName.packageName.lowercase()
        val cls = handle.componentName.className.lowercase()
        return pkg.contains("phone") || pkg.contains("telecom") || cls.contains("telephony")
    }

    private fun hasMatchingAccountExtraSubId(
        telecomManager: TelecomManager,
        handle: PhoneAccountHandle,
        targetSubId: Int,
    ): Boolean {
        if (targetSubId <= 0) return false
        return try {
            val extras = telecomManager.getPhoneAccount(handle)?.extras ?: return false
            val candidateKeys = listOf(
                "android.telephony.extra.SUBSCRIPTION_INDEX",
                "sub_id",
                "Subscription",
                "subscription",
            )
            candidateKeys.any { key ->
                extras.containsKey(key) && extras.getInt(key, -1) == targetSubId
            }
        } catch (_: Exception) {
            false
        }
    }

    private fun logCallPlacementDiagnostics(
        requestedSlot: Int,
        requestedSubId: Int,
        subInfo: SubscriptionInfo,
        simState: Int,
        resolution: PhoneAccountResolution,
        initiationMethod: String,
        result: String,
    ) {
        val handleSummary = resolution.handle?.let {
            "${it.componentName.flattenToShortString()}#${it.id}"
        } ?: "none"

        Log.i(
            TAG,
            "CallPlacementDiagnostics api=${Build.VERSION.SDK_INT} oem=${Build.MANUFACTURER}/${Build.MODEL} " +
                "requestedSlot=$requestedSlot requestedSubId=$requestedSubId " +
                "actualSlot=${subInfo.simSlotIndex} actualSubId=${subInfo.subscriptionId} " +
                "carrier=${subInfo.carrierName} simState=$simState " +
                "resolvedHandle=$handleSummary resolvedSubId=${resolution.resolvedSubId} " +
                "strategy=${resolution.strategy} simAccounts=${resolution.simAccountCount}/${resolution.totalAccountCount} " +
                "method=$initiationMethod result=$result"
        )
    }

    /**
     * Heads-up "Tap to call" notification, used when a call request arrives while the app
     * cannot start the call by itself. Tapping opens the app with overlay_action=RemoteCall,
     * delivered to JS through onNewIntent / getPendingOverlayAction like the overlay actions.
     */
    @ReactMethod
    fun showCallRequestNotification(
        requestId: String,
        phoneNumber: String,
        leadName: String?,
        leadId: String?,
        ackToken: String?,
        timeoutMs: Double,
        promise: Promise,
    ) {
        try {
            // Android 13+ drops notifications silently without POST_NOTIFICATIONS: report it as not shown.
            if (!NotificationManagerCompat.from(reactContext).areNotificationsEnabled()) {
                promise.resolve(false)
                return
            }

            val manager =
                reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                manager.createNotificationChannel(
                    NotificationChannel(
                        CALL_REQUEST_CHANNEL_ID,
                        "Call requests",
                        NotificationManager.IMPORTANCE_HIGH,
                    ).apply {
                        description = "Calls started from the CampusPilot web CRM"
                    },
                )
            }

            val intent =
                Intent(reactContext, MainActivity::class.java).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
                    putExtra("overlay_action", REMOTE_CALL_ACTION)
                    putExtra("requestId", requestId)
                    putExtra("phone", phoneNumber)
                    if (!leadName.isNullOrBlank()) putExtra("name", leadName)
                    if (!leadId.isNullOrBlank()) putExtra("leadId", leadId)
                    if (!ackToken.isNullOrBlank()) putExtra("ackToken", ackToken)
                    OverlayIntentAuth.sign(reactContext, this)
                }

            val pendingIntent =
                PendingIntent.getActivity(
                    reactContext,
                    requestId.hashCode(),
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                )

            val builder =
                NotificationCompat.Builder(reactContext, CALL_REQUEST_CHANNEL_ID)
                    .setSmallIcon(android.R.drawable.sym_action_call)
                    .setContentTitle(if (leadName.isNullOrBlank()) "Call request" else "Call $leadName")
                    .setContentText("Tap to call $phoneNumber")
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setCategory(NotificationCompat.CATEGORY_CALL)
                    .setWhen(System.currentTimeMillis())
                    .setShowWhen(true)
                    .setAutoCancel(true)
                    .setContentIntent(pendingIntent)
                    .addAction(android.R.drawable.sym_action_call, "Call", pendingIntent)

            if (timeoutMs > 0) {
                // The request expires on the server too; don't leave a stale "Tap to call".
                builder.setTimeoutAfter(timeoutMs.toLong())
            }

            manager.notify(requestId.hashCode(), builder.build())
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("CALL_REQUEST_NOTIFICATION_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun cancelCallRequestNotification(
        requestId: String,
        promise: Promise,
    ) {
        try {
            val manager =
                reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.cancel(requestId.hashCode())
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("CANCEL_CALL_REQUEST_NOTIFICATION_ERROR", error.message, error)
        }
    }

    private fun cleanPhoneNumber(phoneNumber: String): String =
        phoneNumber
            .trim()
            .replace(" ", "")
            .replace("-", "")
            .replace("(", "")
            .replace(")", "")

    @ReactMethod
    fun stopPhoneStateObserver(
        promise: Promise,
    ) {

        try {

            phoneStateObserver.stop()

            promise.resolve(true)

        } catch (error: Exception) {

            promise.reject(
                "PHONE_STATE_OBSERVER_STOP_ERROR",
                error.message,
                error,
            )
        }
    }
    
@ReactMethod
fun getRecentAudioRecordings(
    afterTimeMillis: Double,
    promise: Promise,
) {
    try {

        val afterSeconds =
            (afterTimeMillis / 1000.0)
                .toLong()

        val recordings =
            Arguments.createArray()

        val seenIds =
            mutableSetOf<String>()

        val resolver =
            reactContext.contentResolver

        /*
         * ============================================================
         * 1. Query MediaStore.Audio
         * ============================================================
         *
         * This is the normal audio collection.
         */
        val audioProjection =
            arrayOf(
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.DISPLAY_NAME,
                MediaStore.Audio.Media.DATE_ADDED,
                MediaStore.Audio.Media.DATE_MODIFIED,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.MIME_TYPE,
                MediaStore.Audio.Media.SIZE,
                MediaStore.Audio.Media.DATA,
            )

        val audioSelection =
            "(" +
                "${MediaStore.Audio.Media.DATE_MODIFIED} >= ? " +
                "OR " +
                "${MediaStore.Audio.Media.DATE_ADDED} >= ?" +
            ")"

        val audioSelectionArgs =
            arrayOf(
                afterSeconds.toString(),
                afterSeconds.toString(),
            )

        val audioSortOrder =
            "${MediaStore.Audio.Media.DATE_MODIFIED} DESC"

        resolver.query(
            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
            audioProjection,
            audioSelection,
            audioSelectionArgs,
            audioSortOrder,
        )?.use { cursor ->

            val idIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media._ID,
                )

            val nameIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.DISPLAY_NAME,
                )

            val addedIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.DATE_ADDED,
                )

            val modifiedIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.DATE_MODIFIED,
                )

            val durationIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.DURATION,
                )

            val mimeIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.MIME_TYPE,
                )

            val sizeIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.SIZE,
                )

            val dataIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.DATA,
                )

            while (cursor.moveToNext()) {

                val id =
                    if (idIndex >= 0)
                        cursor.getLong(idIndex)
                    else
                        -1L

                if (id < 0L) {
                    continue
                }

                val idString =
                    id.toString()

                if (!seenIds.add(idString)) {
                    continue
                }

                val displayName =
                    if (
                        nameIndex >= 0 &&
                        !cursor.isNull(nameIndex)
                    ) {
                        cursor.getString(nameIndex)
                    } else {
                        null
                    }

                val dateAdded =
                    if (addedIndex >= 0)
                        cursor.getLong(addedIndex)
                    else
                        0L

                val dateModified =
                    if (modifiedIndex >= 0)
                        cursor.getLong(modifiedIndex)
                    else
                        0L

                val duration =
                    if (durationIndex >= 0)
                        cursor.getLong(durationIndex)
                    else
                        0L

                val mimeType =
                    if (
                        mimeIndex >= 0 &&
                        !cursor.isNull(mimeIndex)
                    ) {
                        cursor.getString(mimeIndex)
                    } else {
                        null
                    }

                val size =
                    if (sizeIndex >= 0)
                        cursor.getLong(sizeIndex)
                    else
                        0L

                val filePath =
                    if (
                        dataIndex >= 0 &&
                        !cursor.isNull(dataIndex)
                    ) {
                        cursor.getString(dataIndex)
                    } else {
                        null
                    }

                val contentUri =
                    MediaStore.Audio.Media
                        .EXTERNAL_CONTENT_URI
                        .buildUpon()
                        .appendPath(idString)
                        .build()
                        .toString()

                val fileNameFromPath = if (!filePath.isNullOrBlank()) {
                    try {
                        java.io.File(filePath).name
                    } catch (_: Exception) {
                        null
                    }
                } else null

                val oemFileName = when {
                    !displayName.isNullOrBlank() && displayName.contains(".") -> displayName
                    !fileNameFromPath.isNullOrBlank() && fileNameFromPath.contains(".") -> fileNameFromPath
                    !displayName.isNullOrBlank() -> displayName
                    !fileNameFromPath.isNullOrBlank() -> fileNameFromPath
                    else -> null
                }

                val isAudioExt = oemFileName != null && (
                    oemFileName.endsWith(".m4a", ignoreCase = true) ||
                    oemFileName.endsWith(".mp3", ignoreCase = true) ||
                    oemFileName.endsWith(".aac", ignoreCase = true) ||
                    oemFileName.endsWith(".amr", ignoreCase = true) ||
                    oemFileName.endsWith(".3gp", ignoreCase = true) ||
                    oemFileName.endsWith(".wav", ignoreCase = true) ||
                    oemFileName.endsWith(".ogg", ignoreCase = true) ||
                    oemFileName.endsWith(".opus", ignoreCase = true)
                )

                val isAudioMime = mimeType != null && (
                    mimeType.lowercase().startsWith("audio/") ||
                    mimeType.lowercase() == "video/3gpp" ||
                    mimeType.lowercase() == "application/ogg" ||
                    mimeType.lowercase() == "application/octet-stream"
                )

                if (!isAudioExt && !isAudioMime) {
                    continue
                }

                val item =
                    Arguments.createMap().apply {

                        putString(
                            "id",
                            idString,
                        )

                        oemFileName?.let {
                            putString(
                                "displayName",
                                it,
                            )
                            putString(
                                "fileName",
                                it,
                            )
                        }

                        putDouble(
                            "dateAdded",
                            dateAdded.toDouble(),
                        )

                        putDouble(
                            "dateModified",
                            dateModified.toDouble(),
                        )

                        putDouble(
                            "duration",
                            duration.toDouble(),
                        )

                        mimeType?.let {
                            putString(
                                "mimeType",
                                it,
                            )
                        }

                        putDouble(
                            "size",
                            size.toDouble(),
                        )

                        filePath?.let {
                            putString(
                                "filePath",
                                it,
                            )
                        }

                        putString(
                            "contentUri",
                            contentUri,
                        )
                    }

                recordings.pushMap(item)
            }
        }

        /*
         * ============================================================
         * 2. Query MediaStore.Files
         * ============================================================
         *
         * Some OEM recorders may appear in the general MediaStore
         * files collection even when the Audio collection does not
         * return them as expected.
         *
         * IMPORTANT:
         * No OEM directory is hard-coded here.
         */
        val filesProjection =
            arrayOf(
                MediaStore.Files.FileColumns._ID,
                MediaStore.Files.FileColumns.DISPLAY_NAME,
                MediaStore.Files.FileColumns.DATE_ADDED,
                MediaStore.Files.FileColumns.DATE_MODIFIED,
                MediaStore.Files.FileColumns.MEDIA_TYPE,
                MediaStore.Files.FileColumns.MIME_TYPE,
                MediaStore.Files.FileColumns.SIZE,
                MediaStore.Files.FileColumns.DATA,
            )

        val filesSelection =
            "(" +
                "${MediaStore.Files.FileColumns.DATE_MODIFIED} >= ? " +
                "OR " +
                "${MediaStore.Files.FileColumns.DATE_ADDED} >= ?" +
            ") AND (" +
                "${MediaStore.Files.FileColumns.MEDIA_TYPE} = ? " +
                "OR ${MediaStore.Files.FileColumns.MIME_TYPE} LIKE 'audio/%' " +
                "OR ${MediaStore.Files.FileColumns.MIME_TYPE} = 'video/3gpp' " +
                "OR ${MediaStore.Files.FileColumns.DISPLAY_NAME} LIKE '%.m4a' " +
                "OR ${MediaStore.Files.FileColumns.DISPLAY_NAME} LIKE '%.mp3' " +
                "OR ${MediaStore.Files.FileColumns.DISPLAY_NAME} LIKE '%.amr' " +
                "OR ${MediaStore.Files.FileColumns.DISPLAY_NAME} LIKE '%.3gp' " +
                "OR ${MediaStore.Files.FileColumns.DISPLAY_NAME} LIKE '%.wav' " +
                "OR ${MediaStore.Files.FileColumns.DISPLAY_NAME} LIKE '%.aac'" +
            ")"

        val filesSelectionArgs =
            arrayOf(
                afterSeconds.toString(),
                afterSeconds.toString(),
                MediaStore.Files.FileColumns.MEDIA_TYPE_AUDIO
                    .toString(),
            )

        val filesSortOrder =
            "${MediaStore.Files.FileColumns.DATE_MODIFIED} DESC"

        resolver.query(
            MediaStore.Files.getContentUri(
                "external",
            ),
            filesProjection,
            filesSelection,
            filesSelectionArgs,
            filesSortOrder,
        )?.use { cursor ->

            val idIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns._ID,
                )

            val nameIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.DISPLAY_NAME,
                )

            val addedIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.DATE_ADDED,
                )

            val modifiedIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.DATE_MODIFIED,
                )

            val mimeIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.MIME_TYPE,
                )

            val sizeIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.SIZE,
                )

            val dataIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.DATA,
                )

            while (cursor.moveToNext()) {

                val id =
                    if (idIndex >= 0)
                        cursor.getLong(idIndex)
                    else
                        -1L

                if (id < 0L) {
                    continue
                }

                val idString =
                    id.toString()

                /*
                 * Already returned by MediaStore.Audio.
                 */
                if (!seenIds.add(idString)) {
                    continue
                }

                val displayName =
                    if (
                        nameIndex >= 0 &&
                        !cursor.isNull(nameIndex)
                    ) {
                        cursor.getString(nameIndex)
                    } else {
                        null
                    }

                val dateAdded =
                    if (addedIndex >= 0)
                        cursor.getLong(addedIndex)
                    else
                        0L

                val dateModified =
                    if (modifiedIndex >= 0)
                        cursor.getLong(modifiedIndex)
                    else
                        0L

                val mimeType =
                    if (
                        mimeIndex >= 0 &&
                        !cursor.isNull(mimeIndex)
                    ) {
                        cursor.getString(mimeIndex)
                    } else {
                        null
                    }

                val size =
                    if (sizeIndex >= 0)
                        cursor.getLong(sizeIndex)
                    else
                        0L

                val filePath =
                    if (
                        dataIndex >= 0 &&
                        !cursor.isNull(dataIndex)
                    ) {
                        cursor.getString(dataIndex)
                    } else {
                        null
                    }

                /*
                 * Files collection URI.
                 *
                 * This is generated dynamically from the ID.
                 */
                val contentUri =
                    MediaStore.Files
                        .getContentUri(
                            "external",
                        )
                        .buildUpon()
                        .appendPath(idString)
                        .build()
                        .toString()

                val fileNameFromPath = if (!filePath.isNullOrBlank()) {
                    try {
                        java.io.File(filePath).name
                    } catch (_: Exception) {
                        null
                    }
                } else null

                val oemFileName = when {
                    !displayName.isNullOrBlank() && displayName.contains(".") -> displayName
                    !fileNameFromPath.isNullOrBlank() && fileNameFromPath.contains(".") -> fileNameFromPath
                    !displayName.isNullOrBlank() -> displayName
                    !fileNameFromPath.isNullOrBlank() -> fileNameFromPath
                    else -> null
                }

                val isAudioExt = oemFileName != null && (
                    oemFileName.endsWith(".m4a", ignoreCase = true) ||
                    oemFileName.endsWith(".mp3", ignoreCase = true) ||
                    oemFileName.endsWith(".aac", ignoreCase = true) ||
                    oemFileName.endsWith(".amr", ignoreCase = true) ||
                    oemFileName.endsWith(".3gp", ignoreCase = true) ||
                    oemFileName.endsWith(".wav", ignoreCase = true) ||
                    oemFileName.endsWith(".ogg", ignoreCase = true) ||
                    oemFileName.endsWith(".opus", ignoreCase = true)
                )

                val isAudioMime = mimeType != null && (
                    mimeType.lowercase().startsWith("audio/") ||
                    mimeType.lowercase() == "video/3gpp" ||
                    mimeType.lowercase() == "application/ogg" ||
                    mimeType.lowercase() == "application/octet-stream"
                )

                if (!isAudioExt && !isAudioMime) {
                    continue
                }

                val item =
                    Arguments.createMap().apply {

                        putString(
                            "id",
                            idString,
                        )

                        oemFileName?.let {
                            putString(
                                "displayName",
                                it,
                            )
                            putString(
                                "fileName",
                                it,
                            )
                        }

                        putDouble(
                            "dateAdded",
                            dateAdded.toDouble(),
                        )

                        putDouble(
                            "dateModified",
                            dateModified.toDouble(),
                        )

                        /*
                         * Files collection may not provide
                         * Audio.Media.DURATION in this projection.
                         */
                        putDouble(
                            "duration",
                            0.0,
                        )

                        mimeType?.let {
                            putString(
                                "mimeType",
                                it,
                            )
                        }

                        putDouble(
                            "size",
                            size.toDouble(),
                        )

                        filePath?.let {
                            putString(
                                "filePath",
                                it,
                            )
                        }

                        putString(
                            "contentUri",
                            contentUri,
                        )
                    }

                recordings.pushMap(item)
            }
        }

        promise.resolve(
            recordings,
        )

    } catch (error: Exception) {

        promise.reject(
            "MEDIASTORE_RECORDINGS_ERROR",
            error.message,
            error,
        )
    }
}

    @ReactMethod
    fun isPhoneStateObserverStarted(
        promise: Promise,
    ) {

        try {

            promise.resolve(
                phoneStateObserver.isStarted(),
            )

        } catch (error: Exception) {

            promise.reject(
                "PHONE_STATE_OBSERVER_STATUS_ERROR",
                error.message,
                error,
            )
        }
    }

    // ============================================================
    // EXISTING DEFAULT-DIALER METHODS
    // ============================================================

    @ReactMethod
    fun isDefaultDialer(
        promise: Promise,
    ) {

        try {

            val telecomManager =
                reactContext.getSystemService(
                    Context.TELECOM_SERVICE,
                ) as? TelecomManager

            val isDefault =
                telecomManager
                    ?.defaultDialerPackage ==
                    reactContext.packageName

            promise.resolve(
                isDefault,
            )

        } catch (error: Exception) {

            promise.reject(
                "IS_DEFAULT_DIALER_ERROR",
                error.message,
                error,
            )
        }
    }

    @ReactMethod
    fun requestDefaultDialerRole(
        promise: Promise,
    ) {

        val activity =
            reactContext.currentActivity

        if (activity == null) {

            promise.reject(
                "NO_ACTIVITY",
                "No current activity available.",
            )

            return
        }

        if (pendingPromise != null) {

            promise.reject(
                "REQUEST_IN_PROGRESS",
                "A dialer role request is already pending.",
            )

            return
        }

        pendingPromise =
            promise

        try {

            if (
                Build.VERSION.SDK_INT >=
                Build.VERSION_CODES.Q
            ) {

                val roleManager =
                    reactContext.getSystemService(
                        Context.ROLE_SERVICE,
                    ) as RoleManager

                val intent =
                    roleManager
                        .createRequestRoleIntent(
                            RoleManager.ROLE_DIALER,
                        )

                activity.startActivityForResult(
                    intent,
                    REQUEST_CODE_SET_DEFAULT_DIALER,
                )

            } else {

                val intent =
                    Intent(
                        TelecomManager
                            .ACTION_CHANGE_DEFAULT_DIALER,
                    )

                intent.putExtra(
                    TelecomManager
                        .EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME,
                    reactContext.packageName,
                )

                activity.startActivityForResult(
                    intent,
                    REQUEST_CODE_SET_DEFAULT_DIALER,
                )
            }

        } catch (error: Exception) {

            pendingPromise = null

            promise.reject(
                "REQUEST_DEFAULT_DIALER_ERROR",
                error.message,
                error,
            )
        }
    }

    override fun onActivityResult(
        activity: Activity,
        requestCode: Int,
        resultCode: Int,
        data: Intent?,
    ) {

        if (requestCode == REQUEST_CODE_CALL_SCREENING_ROLE) {
            val isHeld = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val roleManager = reactContext.getSystemService(Context.ROLE_SERVICE) as? RoleManager
                roleManager?.isRoleHeld(RoleManager.ROLE_CALL_SCREENING) == true
            } else {
                false
            }
            pendingCallScreeningPromise?.resolve(isHeld)
            pendingCallScreeningPromise = null
            return
        }

        if (
            requestCode !=
            REQUEST_CODE_SET_DEFAULT_DIALER
        ) {
            return
        }

        val telecomManager =
            reactContext.getSystemService(
                Context.TELECOM_SERVICE,
            ) as? TelecomManager

        val isDefault =
            telecomManager
                ?.defaultDialerPackage ==
                reactContext.packageName

        pendingPromise?.resolve(
            isDefault,
        )

        pendingPromise = null
    }

    override fun onNewIntent(
        intent: Intent,
    ) {
        readOverlayAction(intent)?.let { emitEvent("overlay-navigate", it) }
    }

    /**
     * Reads (and consumes) an overlay/notification action from an intent that opened MainActivity.
     * Only intents signed by this app are accepted: MainActivity is exported, so other apps could
     * otherwise send e.g. overlay_action=RemoteCall with any phone number and make the app dial it.
     */
    private fun readOverlayAction(intent: Intent?): WritableMap? {
        if (intent == null) return null
        val action = intent.getStringExtra(OverlayIntentAuth.EXTRA_ACTION)
        if (action.isNullOrBlank()) return null

        if (!OverlayIntentAuth.isTrusted(reactContext, intent)) {
            Log.w(TAG, "Ignoring unsigned overlay_action '$action' from an external intent")
            OverlayIntentAuth.consume(intent)
            return null
        }

        val map = Arguments.createMap().apply {
            putString("action", action)
            for (key in OVERLAY_EXTRA_KEYS) {
                intent.getStringExtra(key)?.let { putString(key, it) }
            }
        }
        OverlayIntentAuth.consume(intent)
        return map
    }

    // ============================================================
    // DEFAULT DIALER INFORMATION
    // ============================================================

    @ReactMethod
    fun getDefaultDialerPackage(
        promise: Promise,
    ) {

        try {

            val telecomManager =
                reactContext.getSystemService(
                    Context.TELECOM_SERVICE,
                ) as? TelecomManager

            promise.resolve(
                telecomManager
                    ?.defaultDialerPackage,
            )

        } catch (error: Exception) {

            promise.reject(
                "GET_DEFAULT_DIALER_ERROR",
                error.message,
                error,
            )
        }
    }

    @ReactMethod
    fun getDefaultDialerName(
        promise: Promise,
    ) {

        try {

            val telecomManager =
                reactContext.getSystemService(
                    Context.TELECOM_SERVICE,
                ) as? TelecomManager

            val defaultPackage =
                telecomManager
                    ?.defaultDialerPackage

            if (defaultPackage == null) {

                promise.resolve(
                    "none",
                )

                return
            }

            val packageManager =
                reactContext.packageManager

            val appName =
                try {

                    val appInfo =
                        packageManager
                            .getApplicationInfo(
                                defaultPackage,
                                0,
                            )

                    packageManager
                        .getApplicationLabel(
                            appInfo,
                        )
                        .toString()

                } catch (_: Exception) {

                    "Unknown ($defaultPackage)"
                }

            promise.resolve(
                appName,
            )

        } catch (error: Exception) {

            promise.reject(
                "GET_DEFAULT_DIALER_NAME_ERROR",
                error.message,
                error,
            )
        }
    }

    @ReactMethod
    fun hasNonGoogleDialer(
        promise: Promise,
    ) {

        try {

            val packageManager =
                reactContext.packageManager

            val dialIntent =
                Intent(
                    Intent.ACTION_DIAL,
                )

            val resolveInfos =
                packageManager
                    .queryIntentActivities(
                        dialIntent,
                        0,
                    )

            val googlePackages =
                setOf(
                    "com.google.android.dialer",
                    "com.google.android.apps.dialer",
                )

            val hasAlternative =
                resolveInfos.any { info ->

                    val pkg =
                        info.activityInfo
                            .packageName

                    pkg !=
                        reactContext.packageName &&
                        pkg !in googlePackages
                }

            promise.resolve(
                hasAlternative,
            )

        } catch (error: Exception) {

            promise.reject(
                "HAS_NON_GOOGLE_DIALER_ERROR",
                error.message,
                error,
            )
        }
    }

    // ============================================================
    // PERMISSIONS
    // ============================================================

    @ReactMethod
    fun requestCallPermissions(
        promise: Promise,
    ) {

        try {

            val activity =
                reactContext.currentActivity

            if (activity == null) {

                promise.reject(
                    "NO_ACTIVITY",
                    "No current activity available.",
                )

                return
            }

            val permissionsList = mutableListOf(
                android.Manifest.permission.READ_PHONE_STATE,
                android.Manifest.permission.READ_PHONE_NUMBERS,
                android.Manifest.permission.CALL_PHONE,
                android.Manifest.permission.ANSWER_PHONE_CALLS,
                android.Manifest.permission.READ_CALL_LOG,
                android.Manifest.permission.READ_MEDIA_AUDIO,
            )

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                permissionsList.add(android.Manifest.permission.POST_NOTIFICATIONS)
            }

            val permissions = permissionsList.toTypedArray()

            var allGranted = true

            for (permission in permissions) {
                if (
                    ContextCompat.checkSelfPermission(
                        reactContext,
                        permission,
                    ) != android.content.pm.PackageManager.PERMISSION_GRANTED
                ) {
                    allGranted = false
                    break
                }
            }

            if (allGranted) {
                promise.resolve(true)
                return
            }

            ActivityCompat.requestPermissions(
                activity,
                permissions,
                REQUEST_CODE_SET_DEFAULT_DIALER + 1,
            )

            promise.resolve(true)

        } catch (error: Exception) {
            promise.reject(
                "REQUEST_PERMISSIONS_ERROR",
                error.message,
                error,
            )
        }
    }

    // ============================================================
    // OVERLAY MANAGEMENT & PERMISSIONS
    // ============================================================

    @ReactMethod
    fun canDrawOverlays(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                promise.resolve(Settings.canDrawOverlays(reactContext))
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("CAN_DRAW_OVERLAYS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun requestOverlayPermission(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val intent = Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:${reactContext.packageName}")
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(intent)
                promise.resolve(true)
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("REQUEST_OVERLAY_PERMISSION_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun openAppDetailsSettings(promise: Promise) {
        try {
            val intent = Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${reactContext.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("OPEN_APP_DETAILS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getDeviceManufacturer(promise: Promise) {
        promise.resolve(Build.MANUFACTURER.lowercase())
    }

    @ReactMethod
    fun isIgnoringBatteryOptimizations(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val powerManager = reactContext.getSystemService(Context.POWER_SERVICE) as PowerManager
                promise.resolve(powerManager.isIgnoringBatteryOptimizations(reactContext.packageName))
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun requestIgnoreBatteryOptimizations(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                    data = Uri.parse("package:${reactContext.packageName}")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(intent)
                promise.resolve(true)
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("IGNORE_BATTERY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun openOemPermissionSettings(promise: Promise) {
        val manufacturer = Build.MANUFACTURER.lowercase()
        try {
            val intent = when {
                manufacturer.contains("xiaomi") || manufacturer.contains("redmi") || manufacturer.contains("poco") -> {
                    Intent("miui.intent.action.APP_PERM_EDITOR").apply {
                        setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
                        putExtra("extra_pkgname", reactContext.packageName)
                    }
                }
                manufacturer.contains("oppo") || manufacturer.contains("realme") -> {
                    Intent().apply {
                        setClassName("com.coloros.safecenter", "com.coloros.safecenter.permission.PermissionManagerActivity")
                    }
                }
                manufacturer.contains("vivo") || manufacturer.contains("iqoo") -> {
                    Intent().apply {
                        setClassName("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.SoftPermissionDetailActivity")
                        putExtra("packagename", reactContext.packageName)
                    }
                }
                manufacturer.contains("huawei") || manufacturer.contains("honor") -> {
                    Intent().apply {
                        setClassName("com.huawei.systemmanager", "com.huawei.permissionmanager.ui.MainActivity")
                    }
                }
                else -> {
                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${reactContext.packageName}"))
                }
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (_: Exception) {
            try {
                val fallbackIntent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${reactContext.packageName}")).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(fallbackIntent)
                promise.resolve(true)
            } catch (fallbackError: Exception) {
                promise.reject("OEM_SETTINGS_ERROR", fallbackError.message, fallbackError)
            }
        }
    }

    @ReactMethod
    fun showOverlay(
        phone: String,
        callType: String,
        leadName: String?,
        leadId: Dynamic,
        leadEmail: String?,
        leadStatus: String?,
        promise: Promise
    ) {
        try {
            val parsedLeadId: String? = try {
                when {
                    leadId.isNull -> null
                    leadId.type == ReadableType.String -> leadId.asString()
                    leadId.type == ReadableType.Number -> {
                        val num = leadId.asDouble()
                        if (num == num.toLong().toDouble()) num.toLong().toString() else num.toString()
                    }
                    else -> null
                }
            } catch (_: Exception) {
                null
            }

            if (phone.isNotBlank() && !callType.equals("incoming", ignoreCase = true)) {
                CampusPilotOverlayService.setLastKnownNumber(phone)
            }
            CampusPilotOverlayService.show(
                context = reactContext,
                phone = phone,
                callType = callType,
                leadName = leadName,
                leadId = parsedLeadId,
                leadEmail = leadEmail,
                leadStatus = leadStatus,
            )
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("SHOW_OVERLAY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun updateCallState(callState: String, promise: Promise) {
        try {
            CampusPilotOverlayService.updateCallState(reactContext, callState)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("UPDATE_CALL_STATE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun hideOverlay(promise: Promise) {
        try {
            CampusPilotOverlayService.hide(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("HIDE_OVERLAY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun startOverlayService(promise: Promise) {
        try {
            CampusPilotOverlayService.start(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("START_OVERLAY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun stopOverlayService(promise: Promise) {
        try {
            CampusPilotOverlayService.stop(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("STOP_OVERLAY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getLastRegisteredLead(promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(
                CampusPilotOverlayService.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val phone = prefs.getString("last_registered_phone", null)
            val leadId = prefs.getString("last_registered_lead_id", null)
            val time = prefs.getLong("last_registered_time", 0L)

            // Valid within 15 minutes of registration
            if (!phone.isNullOrBlank() && !leadId.isNullOrBlank() && (System.currentTimeMillis() - time < 900_000L)) {
                val map = Arguments.createMap().apply {
                    putString("phone", phone)
                    putString("leadId", leadId)
                }
                promise.resolve(map)
            } else {
                promise.resolve(null)
            }
        } catch (e: Exception) {
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun getLatestCallNumber(promise: Promise) {
        try {
            val lastKnown = CampusPilotOverlayService.getLastKnownNumber()
            if (!lastKnown.isNullOrBlank()) {
                promise.resolve(lastKnown)
                return
            }
            val incoming = CampusPilotOverlayService.queryLatestIncomingCallLog(reactContext)
            val outgoing = CampusPilotOverlayService.queryLatestOutgoingCallLog(reactContext)
            val best = incoming ?: outgoing ?: ""
            promise.resolve(best)
        } catch (e: Exception) {
            promise.resolve("")
        }
    }

    @ReactMethod
    fun getLatestCallLog(
        phoneNumber: String?,
        callType: String?,
        promise: Promise,
    ) {
        try {
            if (ContextCompat.checkSelfPermission(
                    reactContext,
                    Manifest.permission.READ_CALL_LOG,
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                promise.resolve(null)
                return
            }

            val projection = arrayOf(
                CallLog.Calls.NUMBER,
                CallLog.Calls.DATE,
                CallLog.Calls.DURATION,
                CallLog.Calls.TYPE,
            )
            val sortOrder = "${CallLog.Calls.DATE} DESC"
            val uri = try {
                CallLog.Calls.CONTENT_URI.buildUpon()
                    .appendQueryParameter(CallLog.Calls.LIMIT_PARAM_KEY, "20")
                    .build()
            } catch (_: Exception) {
                CallLog.Calls.CONTENT_URI
            }

            val targetDigits = if (!phoneNumber.isNullOrBlank()) {
                phoneNumber.replace(Regex("[^0-9]"), "").let {
                    if (it.length >= 10) it.takeLast(10) else it
                }
            } else ""

            val now = System.currentTimeMillis()
            var bestMatch: com.facebook.react.bridge.WritableMap? = null

            reactContext.contentResolver.query(
                uri,
                projection,
                null,
                null,
                sortOrder,
            )?.use { cursor ->
                val numIdx = cursor.getColumnIndex(CallLog.Calls.NUMBER)
                val dateIdx = cursor.getColumnIndex(CallLog.Calls.DATE)
                val durIdx = cursor.getColumnIndex(CallLog.Calls.DURATION)
                val typeIdx = cursor.getColumnIndex(CallLog.Calls.TYPE)

                while (cursor.moveToNext()) {
                    val num = if (numIdx >= 0) cursor.getString(numIdx).orEmpty() else ""
                    val date = if (dateIdx >= 0) cursor.getLong(dateIdx) else 0L
                    val duration = if (durIdx >= 0) cursor.getLong(durIdx) else 0L
                    val typeInt = if (typeIdx >= 0) cursor.getInt(typeIdx) else -1

                    val callEndApprox = date + (duration * 1000L)
                    val diffFromEnd = Math.abs(now - callEndApprox)
                    if (diffFromEnd > 120_000L) continue

                    val cleanNum = num.replace(Regex("[^0-9]"), "").let {
                        if (it.length >= 10) it.takeLast(10) else it
                    }

                    val direction = when (typeInt) {
                        CallLog.Calls.OUTGOING_TYPE -> "outgoing"
                        else -> "incoming"
                    }

                    val outcomeStatus = when {
                        typeInt == 5 || typeInt == 6 -> "rejected"
                        typeInt == CallLog.Calls.MISSED_TYPE || typeInt == 4 -> "missed"
                        direction == "outgoing" -> {
                            if (duration > 0) "answered" else "unanswered"
                        }
                        else -> {
                            if (duration > 0) "answered" else "missed"
                        }
                    }

                    val typeStr = when (typeInt) {
                        CallLog.Calls.INCOMING_TYPE -> "incoming"
                        CallLog.Calls.OUTGOING_TYPE -> "outgoing"
                        CallLog.Calls.MISSED_TYPE -> "missed"
                        5 -> "rejected"
                        6 -> "blocked"
                        else -> if (typeInt == CallLog.Calls.OUTGOING_TYPE) "outgoing" else "incoming"
                    }

                    val map = Arguments.createMap().apply {
                        putString("phoneNumber", num)
                        putDouble("callDate", date.toDouble())
                        putDouble("durationSeconds", duration.toDouble())
                        putString("direction", direction)
                        putString("callStatus", outcomeStatus)
                        putInt("rawType", typeInt)
                        putString("type", typeStr)
                        putBoolean("isAnswered", outcomeStatus == "answered")
                    }

                    val isPhoneMatch = targetDigits.isNotBlank() && cleanNum.isNotBlank() && (
                        cleanNum.endsWith(targetDigits) || targetDigits.endsWith(cleanNum)
                    )
                    val isDirectionMatch = callType.isNullOrBlank() || direction.equals(callType, ignoreCase = true)

                    if (isPhoneMatch && isDirectionMatch) {
                        bestMatch = map
                        break
                    } else if (isPhoneMatch && bestMatch == null) {
                        bestMatch = map
                    }

                    // Only allow blind fallback if target phone number was not provided
                    if (targetDigits.isBlank() && bestMatch == null && diffFromEnd < 60_000L && isDirectionMatch) {
                        bestMatch = map
                    }
                }
            }

            promise.resolve(bestMatch)
        } catch (e: Exception) {
            Log.w(MODULE_NAME, "Failed to get latest call log: ${e.message}")
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun syncAuthCredentials(token: String, apiUrl: String, promise: Promise) {
        syncAuthCredentialsWithUser(token, apiUrl, null, promise)
    }

    @ReactMethod
    fun syncAuthCredentialsWithUser(token: String, apiUrl: String, userId: String?, promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(
                CampusPilotOverlayService.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val resolvedUserId = if (!userId.isNullOrBlank()) userId else CampusPilotOverlayService.extractUserIdFromToken(token)
            val editor = prefs.edit()
                .putString(CampusPilotOverlayService.PREF_ACCESS_TOKEN, token)
                .putString(CampusPilotOverlayService.PREF_API_URL, apiUrl)
            if (!resolvedUserId.isNullOrBlank()) {
                editor.putString(CampusPilotOverlayService.PREF_USER_ID, resolvedUserId)
            }
            editor.apply()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("SYNC_AUTH_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getPendingOverlayAction(promise: Promise) {
        try {
            promise.resolve(readOverlayAction(reactContext.currentActivity?.intent))
        } catch (e: Exception) {
            promise.reject("GET_OVERLAY_ACTION_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun canRequestCallScreeningRole(promise: Promise) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val roleManager = reactContext.getSystemService(Context.ROLE_SERVICE) as? RoleManager
            val available = roleManager?.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING) == true
            promise.resolve(available)
        } else {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun isCallScreeningRoleHeld(promise: Promise) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val roleManager = reactContext.getSystemService(Context.ROLE_SERVICE) as? RoleManager
            val held = roleManager?.isRoleHeld(RoleManager.ROLE_CALL_SCREENING) == true
            promise.resolve(held)
        } else {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun requestCallScreeningRole(promise: Promise) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val activity = reactContext.currentActivity
            if (activity == null) {
                promise.reject("ACTIVITY_NULL", "Current activity is null")
                return
            }
            val roleManager = reactContext.getSystemService(Context.ROLE_SERVICE) as? RoleManager
            if (roleManager == null || !roleManager.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)) {
                promise.resolve(false)
                return
            }
            if (roleManager.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)) {
                promise.resolve(true)
                return
            }
            try {
                pendingCallScreeningPromise = promise
                val intent = roleManager.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING)
                activity.startActivityForResult(intent, REQUEST_CODE_CALL_SCREENING_ROLE)
            } catch (e: Exception) {
                pendingCallScreeningPromise = null
                promise.reject("ROLE_REQUEST_FAILED", e.message)
            }
        } else {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun canRequestDefaultDialerRole(
        promise: Promise,
    ) {

        try {

            if (
                Build.VERSION.SDK_INT >=
                Build.VERSION_CODES.Q
            ) {

                val roleManager =
                    reactContext.getSystemService(
                        Context.ROLE_SERVICE,
                    ) as RoleManager

                promise.resolve(
                    roleManager.isRoleAvailable(
                        RoleManager.ROLE_DIALER,
                    ),
                )

            } else {

                promise.resolve(
                    false,
                )
            }

        } catch (error: Exception) {

            promise.reject(
                "CAN_REQUEST_DIALER_ERROR",
                error.message,
                error,
            )
        }
    }

    @ReactMethod
    fun refreshDialerApps(
        promise: Promise,
    ) {

        try {

            promise.resolve(
                true,
            )

        } catch (error: Exception) {

            promise.reject(
                "REFRESH_ERROR",
                error.message,
                error,
            )
        }
    }

    // ============================================================
    // EVENT HELPER
    // ============================================================

    private fun emitEvent(
        eventName: String,
        event: com.facebook.react.bridge.WritableMap,
    ) {

        val reactContext =
            currentReactContext()

        if (reactContext == null) {
            return
        }

        reactContext
            .getJSModule(
                DeviceEventManagerModule
                    .RCTDeviceEventEmitter::class.java,
            )
            .emit(
                eventName,
                event,
            )
    }

    private fun currentReactContext():
        ReactApplicationContext? {

        return if (
            reactContext.hasActiveCatalystInstance()
        ) {
            reactContext
        } else {
            null
        }
    }
}