package com.anonymous.CampusPilotCRM.dialer

import android.telecom.Call
import android.telecom.InCallService
import com.anonymous.CampusPilotCRM.recording.RecordingController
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

    private var recordingStartedForCall = false

    private val callCallback =
        object : Call.Callback() {

            override fun onStateChanged(
                call: Call,
                state: Int,
            ) {
                handleCallState(
                    call,
                    state,
                )
            }
        }

    override fun onCreate() {
        super.onCreate()

        RecordingController.initialize(
            applicationContext,
        )
    }

    override fun onCallAdded(
        call: Call,
    ) {

        activeCall = call

        callStartTimeIso =
            isoNow()

        recordingStartedForCall = false

        call.registerCallback(
            callCallback,
        )

        emitCallState(
            call,
            call.state,
        )
    }

    override fun onCallRemoved(
        call: Call,
    ) {

        handleCallState(
            call,
            Call.STATE_DISCONNECTED,
        )

        try {
            call.unregisterCallback(
                callCallback,
            )
        } catch (_: Exception) {
        }

        if (activeCall == call) {

            activeCall = null

            callStartTimeIso = null

            recordingStartedForCall = false
        }
    }

    private fun handleCallState(
        call: Call,
        state: Int,
    ) {

        when (state) {

            Call.STATE_ACTIVE -> {

                if (!recordingStartedForCall) {

                    val phone =
                        call.details
                            ?.handle
                            ?.schemeSpecificPart
                            .orEmpty()

                    val callType =
                        if (
                            call.details?.callDirection ==
                            Call.Details.DIRECTION_INCOMING
                        ) {
                            "incoming"
                        } else {
                            "outgoing"
                        }

                    val started =
                        RecordingController.startRecording(
                            context =
                                applicationContext,
                            phone = phone,
                            callTypeValue =
                                callType,
                        )

                    recordingStartedForCall =
                        started
                }
            }

            Call.STATE_DISCONNECTED -> {

                if (
                    recordingStartedForCall ||
                    RecordingController.isRecording()
                ) {

                    RecordingController.stopIfRecording(
                        applicationContext,
                    )

                    recordingStartedForCall =
                        false
                }
            }
        }

        emitCallState(
            call,
            state,
        )
    }

    private fun emitCallState(
        call: Call,
        state: Int,
    ) {

        val phone =
            call.details
                ?.handle
                ?.schemeSpecificPart
                .orEmpty()

        val callType =
            if (
                call.details?.callDirection ==
                Call.Details.DIRECTION_INCOMING
            ) {
                "incoming"
            } else {
                "outgoing"
            }

        val callStatus =
            when (state) {

                Call.STATE_RINGING ->
                    "ringing"

                Call.STATE_DIALING,
                Call.STATE_CONNECTING ->
                    "connecting"

                Call.STATE_ACTIVE ->
                    "ongoing"

                Call.STATE_HOLDING ->
                    "held"

                Call.STATE_DISCONNECTED ->
                    "ended"

                else ->
                    "connecting"
            }

        val map: WritableMap =
            Arguments.createMap().apply {

                putString(
                    "phone",
                    phone,
                )

                putString(
                    "callType",
                    callType,
                )

                putString(
                    "callStatus",
                    callStatus,
                )

                putString(
                    "startTime",
                    callStartTimeIso
                        ?: isoNow(),
                )

                putString(
                    "provider",
                    "native-dialer",
                )
            }

        sendEvent(
            "dialer-call-state-changed",
            map,
        )
    }

    private fun sendEvent(
        eventName: String,
        params: WritableMap,
    ) {

        val reactContext =
            (application as? ReactApplication)
                ?.reactHost
                ?.currentReactContext
                ?: return

        reactContext
            .getJSModule(
                DeviceEventManagerModule
                    .RCTDeviceEventEmitter::class.java,
            )
            .emit(
                eventName,
                params,
            )
    }

    private fun isoNow(): String {

        val sdf =
            SimpleDateFormat(
                "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
                Locale.US,
            )

        sdf.timeZone =
            TimeZone.getTimeZone(
                "UTC",
            )

        return sdf.format(
            Date(),
        )
    }
}