package com.anonymous.CampusPilotCRM.dialer

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.telecom.Call
import android.telecom.InCallService
import android.util.Log

import com.anonymous.CampusPilotCRM.overlay.CampusPilotOverlayService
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

    companion object {

        private const val TAG =
            "CampusPilotInCallService"
    }

    private var activeCall: Call? = null

    private var callStartTimeIso: String? = null

    private var recordingStartedForCall = false

    private val callCallback =
        object : Call.Callback() {

            override fun onStateChanged(
                call: Call,
                state: Int,
            ) {

                Log.i(
                    TAG,
                    "onStateChanged state=$state",
                )

                handleCallState(
                    call,
                    state,
                )
            }
        }

    override fun onCreate() {

        super.onCreate()

        Log.i(
            TAG,
            "InCallService onCreate",
        )

        RecordingController.initialize(
            applicationContext,
        )
    }

    override fun onCallAdded(
        call: Call,
    ) {

        Log.i(
            TAG,
            "onCallAdded state=${call.state}",
        )

        activeCall = call

        callStartTimeIso =
            isoNow()

        recordingStartedForCall =
            false

        call.registerCallback(
            callCallback,
        )

        /*
         * Start the CampusPilot overlay for the new call.
         *
         * This does not replace the React Native call-state
         * event. Both systems continue independently.
         */
        handleOverlayForCall(
            call,
            call.state,
        )

        emitCallState(
            call,
            call.state,
        )

        /*
         * If the call is already ACTIVE when the callback
         * is registered, process the current state immediately.
         */
        handleCallState(
            call,
            call.state,
        )
    }

    override fun onCallRemoved(
        call: Call,
    ) {

        Log.i(
            TAG,
            "onCallRemoved",
        )

        handleCallState(
            call,
            Call.STATE_DISCONNECTED,
        )

        CampusPilotOverlayService.updateCallState(
            applicationContext,
            "ended",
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

            recordingStartedForCall =
                false
        }
    }

    private fun handleCallState(
        call: Call,
        state: Int,
    ) {

        Log.i(
            TAG,
            "handleCallState state=$state",
        )

        /*
         * Overlay lifecycle
         */
        handleOverlayForCall(
            call,
            state,
        )

        when (state) {

            Call.STATE_ACTIVE -> {

                Log.i(
                    TAG,
                    "CALL ACTIVE",
                )

                CampusPilotOverlayService.updateCallState(
                    applicationContext,
                    "ongoing",
                )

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

                    Log.i(
                        TAG,
                        "Starting recording phone=$phone type=$callType",
                    )

                    val started =
                        RecordingController.startRecording(
                            context =
                                applicationContext,
                            phone = phone,
                            callTypeValue =
                                callType,
                        )

                    Log.i(
                        TAG,
                        "RecordingController.startRecording result=$started",
                    )

                    Log.i(
                        TAG,
                        "capturePath=" +
                            RecordingController
                                .currentCapturePath(),
                    )

                    recordingStartedForCall =
                        started
                }
            }

            Call.STATE_DISCONNECTED -> {

                Log.i(
                    TAG,
                    "CALL DISCONNECTED recordingStarted=$recordingStartedForCall " +
                        "controllerRecording=" +
                        RecordingController.isRecording(),
                )

                if (
                    recordingStartedForCall ||
                    RecordingController.isRecording()
                ) {

                    RecordingController.stopIfRecording(
                        applicationContext,
                    )

                    recordingStartedForCall =
                        false

                    Log.i(
                        TAG,
                        "Recording stop requested",
                    )
                }
            }
        }

        emitCallState(
            call,
            state,
        )
    }

    /**
     * Controls the CampusPilot overlay according to the
     * current Android Telecom call state.
     */
    private fun handleOverlayForCall(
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

        when (state) {

            Call.STATE_RINGING,
            Call.STATE_DIALING,
            Call.STATE_CONNECTING,
            Call.STATE_ACTIVE,
            Call.STATE_HOLDING -> {

                Log.i(
                    TAG,
                    "Starting/updating overlay " +
                        "state=$state phone=$phone type=$callType",
                )

                startOverlay(
                    phone = phone,
                    callType = callType,
                )
            }

            Call.STATE_DISCONNECTED -> {

                Log.i(
                    TAG,
                    "Call disconnected: updating overlay state to ended",
                )

                CampusPilotOverlayService.updateCallState(
                    applicationContext,
                    "ended",
                )
            }
        }
    }

    /**
     * Starts the real CampusPilot overlay service.
     *
     * If overlay permission has not been granted, Android's
     * "Display over other apps" settings page is opened.
     */
    private fun startOverlay(
        phone: String,
        callType: String,
    ) {

        if (
            Build.VERSION.SDK_INT >=
            Build.VERSION_CODES.M
        ) {

            if (
                !Settings.canDrawOverlays(
                    applicationContext,
                )
            ) {

                Log.w(
                    TAG,
                    "SYSTEM_ALERT_WINDOW permission not granted",
                )

                openOverlayPermissionSettings()

                return
            }
        }

        val intent =
            Intent(
                applicationContext,
                CampusPilotOverlayService::class.java,
            ).apply {

                action =
                    CampusPilotOverlayService.ACTION_SHOW

                putExtra(
                    CampusPilotOverlayService.EXTRA_PHONE,
                    phone,
                )

                putExtra(
                    CampusPilotOverlayService.EXTRA_CALL_TYPE,
                    callType,
                )
            }

        try {

            if (
                Build.VERSION.SDK_INT >=
                Build.VERSION_CODES.O
            ) {

                applicationContext.startForegroundService(
                    intent,
                )

            } else {

                applicationContext.startService(
                    intent,
                )
            }

            Log.i(
                TAG,
                "Overlay service started",
            )

        } catch (e: Exception) {

            Log.e(
                TAG,
                "Failed to start overlay service",
                e,
            )
        }
    }

    /**
     * Opens Android's real "Display over other apps"
     * permission screen.
     */
    private fun openOverlayPermissionSettings() {

        if (
            Build.VERSION.SDK_INT <
            Build.VERSION_CODES.M
        ) {
            return
        }

        try {

            val intent =
                Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse(
                        "package:$packageName",
                    ),
                ).apply {

                    addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK,
                    )
                }

            startActivity(
                intent,
            )

            Log.i(
                TAG,
                "Opened Display over other apps settings",
            )

        } catch (e: Exception) {

            Log.e(
                TAG,
                "Unable to open overlay settings",
                e,
            )
        }
    }

    /**
     * Stops and removes the CampusPilot overlay.
     */
    private fun removeOverlay() {

        val intent =
            Intent(
                applicationContext,
                CampusPilotOverlayService::class.java,
            ).apply {

                action =
                    CampusPilotOverlayService.ACTION_HIDE
            }

        try {

            applicationContext.startService(
                intent,
            )

            Log.i(
                TAG,
                "Overlay stop requested",
            )

        } catch (e: Exception) {

            Log.e(
                TAG,
                "Failed to stop overlay service",
                e,
            )
        }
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
