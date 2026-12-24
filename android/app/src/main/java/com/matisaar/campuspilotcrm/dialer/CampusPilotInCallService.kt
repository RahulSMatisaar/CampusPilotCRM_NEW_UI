package com.matisaar.campuspilotcrm.dialer

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.telecom.Call
import android.telecom.InCallService
import android.util.Log

import com.matisaar.campuspilotcrm.overlay.CampusPilotOverlayService

import com.facebook.react.ReactApplication
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * Passive InCallService for call state and overlay synchronization.
 *
 * Note: Android only binds an InCallService when the app holds the default dialer role
 * (RoleManager.ROLE_DIALER) or car-mode/companion privileges. When the user keeps their OEM
 * or Google dialer as default, this service is not bound by Android and DisconnectCause is
 * unavailable to non-default-dialer apps.
 */
class CampusPilotInCallService : InCallService() {

    companion object {
        private const val TAG = "CampusPilotInCallService"
    }

    private var activeCall: Call? = null
    private var callStartTimeIso: String? = null

    private val callCallback = object : Call.Callback() {
        override fun onStateChanged(call: Call, state: Int) {
            Log.i(TAG, "onStateChanged state=$state")
            handleCallState(call, state)
        }
    }

    override fun onCreate() {
        super.onCreate()
        Log.i(TAG, "InCallService onCreate")
    }

    override fun onCallAdded(call: Call) {
        Log.i(TAG, "onCallAdded state=${call.state}")
        activeCall = call
        callStartTimeIso = isoNow()

        call.registerCallback(callCallback)

        handleOverlayForCall(call, call.state)
        emitCallState(call, call.state)
        handleCallState(call, call.state)
    }

    override fun onCallRemoved(call: Call) {
        Log.i(TAG, "onCallRemoved")
        handleCallState(call, Call.STATE_DISCONNECTED)

        if (CampusPilotOverlayService.isShowing()) {
            CampusPilotOverlayService.updateCallState(
                applicationContext,
                "ended",
            )
        }

        try {
            call.unregisterCallback(callCallback)
        } catch (_: Exception) {}

        if (activeCall == call) {
            activeCall = null
            callStartTimeIso = null
        }
    }

    private fun handleCallState(call: Call, state: Int) {
        Log.i(TAG, "handleCallState state=$state")
        handleOverlayForCall(call, state)

        when (state) {
            Call.STATE_ACTIVE -> {
                Log.i(TAG, "CALL ACTIVE")
                if (CampusPilotOverlayService.isShowing()) {
                    CampusPilotOverlayService.updateCallState(
                        applicationContext,
                        "ongoing",
                    )
                }
            }
            Call.STATE_DISCONNECTED -> {
                val disconnectCause = call.details?.disconnectCause
                Log.i(
                    TAG,
                    "CALL DISCONNECTED code=${disconnectCause?.code} label=${disconnectCause?.label} reason=${disconnectCause?.reason}"
                )
            }
        }

        emitCallState(call, state)
    }

    private fun handleOverlayForCall(call: Call, state: Int) {
        val phone = call.details?.handle?.schemeSpecificPart.orEmpty()
        val callType = if (call.details?.callDirection == Call.Details.DIRECTION_INCOMING) {
            "incoming"
        } else {
            "outgoing"
        }

        when (state) {
            Call.STATE_RINGING,
            Call.STATE_DIALING,
            Call.STATE_CONNECTING,
            Call.STATE_ACTIVE,
            Call.STATE_HOLDING -> {
                Log.i(TAG, "Starting/updating overlay state=$state phone=$phone type=$callType")
                startOverlay(phone = phone, callType = callType)
            }
            Call.STATE_DISCONNECTED -> {
                Log.i(TAG, "Call disconnected: updating overlay state to ended")
                if (CampusPilotOverlayService.isShowing()) {
                    CampusPilotOverlayService.updateCallState(applicationContext, "ended")
                }
            }
        }
    }

    private fun startOverlay(phone: String, callType: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            if (!Settings.canDrawOverlays(applicationContext)) {
                Log.w(TAG, "SYSTEM_ALERT_WINDOW permission not granted; skipping overlay")
                return
            }
        }

        CampusPilotOverlayService.show(
            context = applicationContext,
            phone = phone,
            callType = callType,
        )
    }

    private fun emitCallState(call: Call, state: Int) {
        try {
            val phone = call.details?.handle?.schemeSpecificPart.orEmpty()
            val callType = if (call.details?.callDirection == Call.Details.DIRECTION_INCOMING) {
                "incoming"
            } else {
                "outgoing"
            }

            val callStatus = when (state) {
                Call.STATE_RINGING -> "ringing"
                Call.STATE_DIALING, Call.STATE_CONNECTING -> "connecting"
                Call.STATE_ACTIVE -> "ongoing"
                Call.STATE_HOLDING -> "held"
                Call.STATE_DISCONNECTED -> "ended"
                else -> "connecting"
            }

            val map: WritableMap = Arguments.createMap().apply {
                putString("phone", phone)
                putString("callType", callType)
                putString("callStatus", callStatus)
                putString("startTime", callStartTimeIso ?: isoNow())
                putString("provider", "native-dialer")
                if (state == Call.STATE_DISCONNECTED) {
                    call.details?.disconnectCause?.let { cause ->
                        putInt("disconnectCode", cause.code)
                        cause.label?.toString()?.takeIf { it.isNotBlank() }?.let {
                            putString("disconnectLabel", it)
                        }
                        cause.reason?.takeIf { it.isNotBlank() }?.let {
                            putString("disconnectReason", it)
                        }
                    }
                }
            }

            sendEvent("dialer-call-state-changed", map)
        } catch (e: Exception) {
            Log.w(TAG, "Failed to emit call state: ${e.message}")
        }
    }

    private fun sendEvent(eventName: String, params: WritableMap) {
        try {
            val reactContext = (application as? ReactApplication)
                ?.reactHost
                ?.currentReactContext
                ?: return

            reactContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(eventName, params)
        } catch (_: Exception) {}
    }

    private fun isoNow(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date())
    }
}
