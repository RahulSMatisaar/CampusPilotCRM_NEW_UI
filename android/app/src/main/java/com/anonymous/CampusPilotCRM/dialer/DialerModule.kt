package com.anonymous.CampusPilotCRM.dialer

import android.app.Activity
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.telecom.TelecomManager
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class DialerModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext), ActivityEventListener {

    companion object {
        private const val MODULE_NAME = "DialerModule"
        private const val REQUEST_CODE_SET_DEFAULT_DIALER = 4271
    }

    private var pendingPromise: Promise? = null

    init {
        reactContext.addActivityEventListener(this)
    }

    override fun getName(): String = MODULE_NAME

    @ReactMethod
    fun isDefaultDialer(promise: Promise) {
        try {
            val telecomManager =
                reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager

            val isDefault =
                telecomManager?.defaultDialerPackage == reactContext.packageName

            promise.resolve(isDefault)
        } catch (e: Exception) {
            promise.reject("IS_DEFAULT_DIALER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun requestDefaultDialerRole(promise: Promise) {
        val activity = reactContext.currentActivity

        if (activity == null) {
            promise.reject("NO_ACTIVITY", "No current activity available.")
            return
        }

        if (pendingPromise != null) {
            promise.reject("REQUEST_IN_PROGRESS", "A dialer role request is already pending.")
            return
        }

        pendingPromise = promise

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val roleManager =
                    reactContext.getSystemService(Context.ROLE_SERVICE) as RoleManager

                val intent = roleManager.createRequestRoleIntent(RoleManager.ROLE_DIALER)
                activity.startActivityForResult(intent, REQUEST_CODE_SET_DEFAULT_DIALER)
            } else {
                val intent = Intent(TelecomManager.ACTION_CHANGE_DEFAULT_DIALER)
                intent.putExtra(
                    TelecomManager.EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME,
                    reactContext.packageName,
                )
                activity.startActivityForResult(intent, REQUEST_CODE_SET_DEFAULT_DIALER)
            }

            
        } catch (e: Exception) {
            pendingPromise = null
            promise.reject("REQUEST_DEFAULT_DIALER_ERROR", e.message, e)
        }
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != REQUEST_CODE_SET_DEFAULT_DIALER) return

        val telecomManager =
            reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager

        val isDefault =
            telecomManager?.defaultDialerPackage == reactContext.packageName

        pendingPromise?.resolve(isDefault)
        pendingPromise = null
    }

    override fun onNewIntent(intent: Intent) {
    // no-op
}
}