package com.matisaar.campuspilotcrm.dialer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import com.matisaar.campuspilotcrm.overlay.CampusPilotOverlayService

/**
 * Ensures CampusPilotOverlayService is running in background after device boot
 * or app update, so Truecaller-style overlay and call tracking work everywhere seamlessly.
 */
class BootReceiver : BroadcastReceiver() {

    companion object {
        private const val TAG = "BootReceiver"
    }

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action
        Log.i(TAG, "BootReceiver onReceive action=$action")
        if (CampusPilotOverlayService.isUserLoggedIn(context)) {
            Log.i(TAG, "User logged in; starting CampusPilotOverlayService from BootReceiver")
            CampusPilotOverlayService.start(context)
        }
    }
}
