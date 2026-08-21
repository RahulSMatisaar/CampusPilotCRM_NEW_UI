package com.anonymous.CampusPilotCRM.dialer

import android.app.Activity
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.telecom.TelecomManager
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.Arguments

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
            val telecomManager = reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            val isDefault = telecomManager?.defaultDialerPackage == reactContext.packageName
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
                val roleManager = reactContext.getSystemService(Context.ROLE_SERVICE) as RoleManager
                val intent = roleManager.createRequestRoleIntent(RoleManager.ROLE_DIALER)
                activity.startActivityForResult(intent, REQUEST_CODE_SET_DEFAULT_DIALER)
            } else {
                val intent = Intent(TelecomManager.ACTION_CHANGE_DEFAULT_DIALER)
                intent.putExtra(TelecomManager.EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME, reactContext.packageName)
                activity.startActivityForResult(intent, REQUEST_CODE_SET_DEFAULT_DIALER)
            }
        } catch (e: Exception) {
            pendingPromise = null
            promise.reject("REQUEST_DEFAULT_DIALER_ERROR", e.message, e)
        }
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != REQUEST_CODE_SET_DEFAULT_DIALER) return
        val telecomManager = reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
        val isDefault = telecomManager?.defaultDialerPackage == reactContext.packageName
        pendingPromise?.resolve(isDefault)
        pendingPromise = null
    }

    override fun onNewIntent(intent: Intent) {}

    // ==================== CORE METHODS ====================

    @ReactMethod
    fun getDefaultDialerPackage(promise: Promise) {
        try {
            val telecomManager = reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            promise.resolve(telecomManager?.defaultDialerPackage)
        } catch (e: Exception) {
            promise.reject("GET_DEFAULT_DIALER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getDefaultDialerName(promise: Promise) {
        try {
            val telecomManager = reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            val defaultPackage = telecomManager?.defaultDialerPackage
            if (defaultPackage == null) {
                promise.resolve("none")
                return
            }
            val packageManager = reactContext.packageManager
            val appName = try {
                val appInfo = packageManager.getApplicationInfo(defaultPackage, 0)
                packageManager.getApplicationLabel(appInfo).toString()
            } catch (e: Exception) {
                "Unknown ($defaultPackage)"
            }
            promise.resolve(appName)
        } catch (e: Exception) {
            promise.reject("GET_DEFAULT_DIALER_NAME_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun hasNonGoogleDialer(promise: Promise) {
        try {
            val packageManager = reactContext.packageManager
            val dialIntent = Intent(Intent.ACTION_DIAL)
            val resolveInfos = packageManager.queryIntentActivities(dialIntent, 0)

            val googlePackages = setOf(
                "com.google.android.dialer",
                "com.google.android.apps.dialer",
            )

            val hasAlternative = resolveInfos.any { info ->
                val pkg = info.activityInfo.packageName
                pkg != reactContext.packageName && pkg !in googlePackages
            }

            promise.resolve(hasAlternative)
        } catch (e: Exception) {
            promise.reject("HAS_NON_GOOGLE_DIALER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun requestCallPermissions(promise: Promise) {
        try {
            val activity = reactContext.currentActivity
            if (activity == null) {
                promise.reject("NO_ACTIVITY", "No current activity available.")
                return
            }
            val permissions = arrayOf(
                android.Manifest.permission.RECORD_AUDIO,
                android.Manifest.permission.READ_PHONE_STATE,
                android.Manifest.permission.CALL_PHONE
            )
            var allGranted = true
            for (perm in permissions) {
                if (androidx.core.content.ContextCompat.checkSelfPermission(reactContext, perm) !=
                    android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    allGranted = false
                    break
                }
            }
            if (allGranted) {
                promise.resolve(true)
                return
            }
            androidx.core.app.ActivityCompat.requestPermissions(
                activity,
                permissions,
                REQUEST_CODE_SET_DEFAULT_DIALER + 1
            )
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("REQUEST_PERMISSIONS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun canRequestDefaultDialerRole(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val roleManager = reactContext.getSystemService(Context.ROLE_SERVICE) as RoleManager
                promise.resolve(roleManager.isRoleAvailable(RoleManager.ROLE_DIALER))
            } else {
                promise.resolve(false)
            }
        } catch (e: Exception) {
            promise.reject("CAN_REQUEST_DIALER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun refreshDialerApps(promise: Promise) {
        try {
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("REFRESH_ERROR", e.message, e)
        }
    }
}