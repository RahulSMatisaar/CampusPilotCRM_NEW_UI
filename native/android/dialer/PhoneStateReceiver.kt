package com.matisaar.campuspilotcrm.dialer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import android.telephony.TelephonyManager
import android.util.Log
import com.matisaar.campuspilotcrm.overlay.CampusPilotOverlayService

/**
 * BroadcastReceiver listening to TelephonyManager.ACTION_PHONE_STATE_CHANGED
 * and Intent.ACTION_NEW_OUTGOING_CALL.
 * Detects incoming and outgoing calls with the OEM phone dialer
 * and updates the CampusPilot floating call overlay safely without crashes.
 */
class PhoneStateReceiver : BroadcastReceiver() {

    companion object {
        private const val TAG = "PhoneStateReceiver"
        private var lastState = TelephonyManager.EXTRA_STATE_IDLE
        @Volatile
        private var lastIncomingNumber: String? = null
        @Volatile
        private var lastOutgoingNumber: String? = null
        @Volatile
        private var lastOutgoingTimestamp: Long = 0L

        fun getLastIncoming(): String? = lastIncomingNumber
        fun getLastOutgoing(): String? = lastOutgoingNumber
    }

    override fun onReceive(context: Context, intent: Intent) {
        try {
            val action = intent.action
            Log.i(TAG, "PhoneStateReceiver onReceive action=$action")

            val canDraw = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(context)

            // Intercept outgoing call intent if broadcasted by the OS (legacy / Android 9 and below)
            if (action == Intent.ACTION_NEW_OUTGOING_CALL || action == "android.intent.action.NEW_OUTGOING_CALL") {
                val outgoingNumber = intent.getStringExtra(Intent.EXTRA_PHONE_NUMBER)
                    ?: intent.getStringExtra("android.intent.extra.PHONE_NUMBER")
                    ?: intent.data?.schemeSpecificPart
                Log.i(TAG, "NEW_OUTGOING_CALL detected: $outgoingNumber")
                if (!outgoingNumber.isNullOrBlank()) {
                    lastOutgoingNumber = outgoingNumber
                    lastOutgoingTimestamp = System.currentTimeMillis()
                    CampusPilotOverlayService.setLastKnownNumber(outgoingNumber)
                    if (canDraw) {
                        CampusPilotOverlayService.show(
                            context = context,
                            phone = outgoingNumber,
                            callType = "outgoing",
                        )
                    }
                }
                return
            }

            if (action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) {
                return
            }

            val stateStr = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return
            val incomingNumber = intent.getStringExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)
                ?: intent.getStringExtra(Intent.EXTRA_PHONE_NUMBER)
                ?: intent.getStringExtra("android.intent.extra.PHONE_NUMBER")

            Log.i(TAG, "PhoneStateChanged: state=$stateStr, incomingNumber=$incomingNumber, lastState=$lastState")

            if (!incomingNumber.isNullOrBlank()) {
                lastIncomingNumber = incomingNumber
                CampusPilotOverlayService.setLastKnownNumber(incomingNumber)
            }

            when (stateStr) {
                TelephonyManager.EXTRA_STATE_RINGING -> {
                    // Incoming call is ringing
                    lastState = TelephonyManager.EXTRA_STATE_RINGING
                    val phoneToDisplay = if (!incomingNumber.isNullOrBlank()) {
                        incomingNumber
                    } else {
                        lastIncomingNumber ?: ""
                    }
                    if (canDraw) {
                        CampusPilotOverlayService.show(
                            context = context,
                            phone = phoneToDisplay,
                            callType = "incoming",
                        )
                    }
                }

                TelephonyManager.EXTRA_STATE_OFFHOOK -> {
                    // Call was answered or outgoing call started
                    if (lastState == TelephonyManager.EXTRA_STATE_RINGING || !lastIncomingNumber.isNullOrBlank()) {
                        // Incoming call was answered
                        CampusPilotOverlayService.updateCallState(context, "ongoing")
                    } else if (lastState == TelephonyManager.EXTRA_STATE_IDLE) {
                        // Outgoing call initiated from OEM dialer (Samsung Phone, Google Phone, WhatsApp, etc.)
                        val isRecentOutgoing = !lastOutgoingNumber.isNullOrBlank() && (System.currentTimeMillis() - lastOutgoingTimestamp < 20000L)
                        val lastKnown = CampusPilotOverlayService.getLastKnownNumber()
                        val isRecentKnown = !lastKnown.isNullOrBlank() && (System.currentTimeMillis() - CampusPilotOverlayService.getLastKnownTimestamp() < 20000L)

                        val phoneToUse = if (isRecentOutgoing) {
                            lastOutgoingNumber.orEmpty()
                        } else if (isRecentKnown && !lastKnown.isNullOrBlank()) {
                            lastKnown
                        } else {
                            CampusPilotOverlayService.getBestOutgoingNumber(context)
                        }

                        // Always display overlay for outgoing calls
                        if (canDraw) {
                            Log.i(TAG, "Starting outgoing overlay with phoneToUse=$phoneToUse")
                            CampusPilotOverlayService.show(
                                context = context,
                                phone = phoneToUse,
                                callType = "outgoing",
                            )
                        }
                    }
                    lastState = TelephonyManager.EXTRA_STATE_OFFHOOK
                }

                TelephonyManager.EXTRA_STATE_IDLE -> {
                    // Call ended / phone returned to idle
                    // Overlay remains visible with (X) close button so user can quick-save or view lead
                    if (lastState != TelephonyManager.EXTRA_STATE_IDLE && CampusPilotOverlayService.isShowing()) {
                        CampusPilotOverlayService.updateCallState(context, "ended")
                    }
                    lastState = TelephonyManager.EXTRA_STATE_IDLE
                    lastIncomingNumber = null
                    lastOutgoingNumber = null
                    CampusPilotOverlayService.clearLastKnownNumber()
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "PhoneStateReceiver error: ${e.message}", e)
        }
    }
}
