package com.anonymous.CampusPilotCRM.dialer

import android.telecom.Call
import android.telecom.InCallService
import com.facebook.react.ReactApplication
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

class CampusPilotInCallService : InCallService() {

    private var activeCall: Call? = null
    private var callStartTimeIso: String? = null

    private val callCallback = object : Call.Callback() {
        override fun onStateChanged(call: Call, state: Int) {
            emitCallState(call, state)
        }
    }

    override fun onCallAdded(call: Call) {
        activeCall = call
        callStartTimeIso = isoNow()
        call.registerCallback(callCallback)
        emitCallState(call, call.state)
    }

    override fun onCallRemoved(call: Call) {
        emitCallState(call, Call.STATE_DISCONNECTED)
        call.unregisterCallback(callCallback)
        if (activeCall == call) {
            activeCall = null
            callStartTimeIso = null
        }
    }

    private fun emitCallState(call: Call, state: Int) {
        val phone =
            call.details?.handle?.schemeSpecificPart ?: ""

        val callType =
            if (call.details?.callDirection == Call.Details.DIRECTION_INCOMING) "incoming" else "outgoing"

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
        }

        sendEvent("dialer-call-state-changed", map)
    }

    private fun sendEvent(eventName: String, params: WritableMap) {
        val reactContext =
            (application as? ReactApplication)
                ?.reactHost
                ?.currentReactContext ?: return

                

        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    private fun isoNow(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date())
    }
}