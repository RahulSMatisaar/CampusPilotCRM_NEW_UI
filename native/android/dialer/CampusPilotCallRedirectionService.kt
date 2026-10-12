package com.matisaar.campuspilotcrm.dialer

import android.net.Uri
import android.os.Build
import android.telecom.CallRedirectionService
import android.telecom.PhoneAccountHandle
import android.util.Log
import androidx.annotation.RequiresApi
import com.matisaar.campuspilotcrm.overlay.CampusPilotOverlayService

/**
 * Android Telecom CallRedirectionService (Android 10+ / API 29+).
 * Called immediately when an outgoing call is placed from the native phone dialer.
 * Captures the dialed phone number and launches the overlay.
 */
@RequiresApi(Build.VERSION_CODES.Q)
class CampusPilotCallRedirectionService : CallRedirectionService() {

    companion object {
        private const val TAG = "CampusPilotRedirect"
    }

    override fun onPlaceCall(
        handle: Uri,
        initialPhoneAccount: PhoneAccountHandle,
        allowInteractiveResponse: Boolean,
    ) {
        val number = handle.schemeSpecificPart.orEmpty().trim()
        Log.i(TAG, "onPlaceCall detected outgoing number: $number")

        if (number.isNotBlank()) {
            CampusPilotOverlayService.setLastKnownNumber(number)
            CampusPilotOverlayService.show(
                context = applicationContext,
                phone = number,
                callType = "outgoing",
            )
        }

        // Place the call as normal through the device's telephony network
        placeCallUnmodified()
    }
}
