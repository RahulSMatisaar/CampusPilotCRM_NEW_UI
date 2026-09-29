package com.anonymous.CampusPilotCRM.dialer
 
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.telephony.TelephonyManager
import android.util.Log
import com.anonymous.CampusPilotCRM.overlay.CampusPilotOverlayService

/**
 * BroadcastReceiver listening to TelephonyManager.ACTION_PHONE_STATE_CHANGED
 * and Intent.ACTION_NEW_OUTGOING_CALL.
 * Detects incoming and outgoing calls with the OEM phone dialer
 * and starts/updates the CampusPilot floating call overlay.
 */
class PhoneStateReceiver : BroadcastReceiver() {

    companion object {
        private const val TAG = "PhoneStateReceiver"
        private var lastState = TelephonyManager.EXTRA_STATE_IDLE
        private var lastIncomingNumber: String? = null
        private var lastOutgoingNumber: String? = null
        private var lastOutgoingTimestamp: Long = 0L
    }

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action
        Log.i(TAG, "PhoneStateReceiver onReceive action=$action")

        // Intercept outgoing call intent if broadcasted by the OS
        if (action == Intent.ACTION_NEW_OUTGOING_CALL || action == "android.intent.action.NEW_OUTGOING_CALL") {
            val outgoingNumber = intent.getStringExtra(Intent.EXTRA_PHONE_NUMBER)
                ?: intent.getStringExtra("android.intent.extra.PHONE_NUMBER")
                ?: intent.data?.schemeSpecificPart
            Log.i(TAG, "NEW_OUTGOING_CALL detected: $outgoingNumber")
            if (!outgoingNumber.isNullOrBlank()) {
                lastOutgoingNumber = outgoingNumber
                lastOutgoingTimestamp = System.currentTimeMillis()
                CampusPilotOverlayService.setLastKnownNumber(outgoingNumber)
                CampusPilotOverlayService.show(
                    context = context,
                    phone = outgoingNumber,
                    callType = "outgoing",
                )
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

        when (stateStr) {
            TelephonyManager.EXTRA_STATE_RINGING -> {
                // Incoming call is ringing
                lastState = TelephonyManager.EXTRA_STATE_RINGING
                if (!incomingNumber.isNullOrBlank()) {
                    lastIncomingNumber = incomingNumber
                    CampusPilotOverlayService.setLastKnownNumber(incomingNumber)
                    CampusPilotOverlayService.show(
                        context = context,
                        phone = incomingNumber,
                        callType = "incoming",
                    )
                }
            }

            TelephonyManager.EXTRA_STATE_OFFHOOK -> {
                // Call was answered or outgoing call started
                if (lastState == TelephonyManager.EXTRA_STATE_RINGING) {
                    // Incoming call was answered
                    CampusPilotOverlayService.updateCallState(context, "ongoing")
                } else if (lastState == TelephonyManager.EXTRA_STATE_IDLE) {
                    // Outgoing call initiated from OEM dialer
                    val phoneToUse = if (!incomingNumber.isNullOrBlank()) {
                        incomingNumber
                    } else if (!lastOutgoingNumber.isNullOrBlank() && (System.currentTimeMillis() - lastOutgoingTimestamp < 60000L)) {
                        lastOutgoingNumber.orEmpty()
                    } else {
                        CampusPilotOverlayService.getBestOutgoingNumber(context)
                    }

                    Log.i(TAG, "Starting outgoing overlay with phoneToUse=$phoneToUse")
                    CampusPilotOverlayService.show(
                        context = context,
                        phone = phoneToUse,
                        callType = "outgoing",
                    )
                }
                lastState = TelephonyManager.EXTRA_STATE_OFFHOOK
            }

            TelephonyManager.EXTRA_STATE_IDLE -> {
                // Call ended / phone returned to idle
                // IMPORTANT: Do NOT remove overlay automatically!
                // The overlay remains visible with Close (X) button so user can save or view lead.
                if (lastState != TelephonyManager.EXTRA_STATE_IDLE) {
                    CampusPilotOverlayService.updateCallState(context, "ended")
                }
                lastState = TelephonyManager.EXTRA_STATE_IDLE
                lastIncomingNumber = null
                lastOutgoingNumber = null
            }
        }
    }
}
