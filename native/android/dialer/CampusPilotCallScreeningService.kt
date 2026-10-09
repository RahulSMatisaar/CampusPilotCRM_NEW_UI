package com.matisaar.campuspilotcrm.dialer

import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService
import android.util.Log
import androidx.annotation.RequiresApi
import com.matisaar.campuspilotcrm.overlay.CampusPilotOverlayService

/**
 * Modern Android CallScreeningService (Android 10+ / API 29+).
 * Intercepts incoming and outgoing calls to reliably detect the phone number.
 * Allows the call without blocking or filtering.
 */
@RequiresApi(Build.VERSION_CODES.Q)
class CampusPilotCallScreeningService : CallScreeningService() {

    companion object {
        private const val TAG = "CampusPilotScreening"
    }

    override fun onScreenCall(callDetails: Call.Details) {
        val number = callDetails.handle?.schemeSpecificPart.orEmpty().trim()
        val isOutgoing = callDetails.callDirection == Call.Details.DIRECTION_OUTGOING

        Log.i(TAG, "onScreenCall: number=$number, direction=${callDetails.callDirection}, isOutgoing=$isOutgoing")

        if (number.isNotBlank()) {
            CampusPilotOverlayService.setLastKnownNumber(number)
        }

        // Always allow the call to proceed normally through the system dialer
        val response = CallResponse.Builder()
            .setDisallowCall(false)
            .setRejectCall(false)
            .setSkipCallLog(false)
            .setSkipNotification(false)
            .build()
        respondToCall(callDetails, response)

        if (number.isNotBlank()) {
            val callType = if (isOutgoing) "outgoing" else "incoming"
            CampusPilotOverlayService.show(
                context = applicationContext,
                phone = number,
                callType = callType,
            )
        }
    }
}
