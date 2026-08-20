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

    // ==================== EXISTING METHODS ====================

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

    // ==================== NEW METHODS ====================

    @ReactMethod
    fun hasDialerApp(promise: Promise) {
        try {
            val packageManager = reactContext.packageManager

            val dialIntent = Intent(Intent.ACTION_DIAL)
            val dialerApps = packageManager.queryIntentActivities(dialIntent, 0)

            val callIntent = Intent(Intent.ACTION_CALL)
            val callApps = packageManager.queryIntentActivities(callIntent, 0)

            val telecomManager =
                reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager

            val hasDialer = !dialerApps.isEmpty() || !callApps.isEmpty() || telecomManager != null

            promise.resolve(hasDialer)
        } catch (e: Exception) {
            promise.reject("HAS_DIALER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getDefaultDialerPackage(promise: Promise) {
        try {
            val telecomManager =
                reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager

            val defaultDialer = telecomManager?.defaultDialerPackage
            promise.resolve(defaultDialer)
        } catch (e: Exception) {
            promise.reject("GET_DEFAULT_DIALER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun canRequestDefaultDialerRole(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val roleManager =
                    reactContext.getSystemService(Context.ROLE_SERVICE) as RoleManager

                val canRequest = roleManager.isRoleAvailable(RoleManager.ROLE_DIALER)
                promise.resolve(canRequest)
            } else {
                val telecomManager =
                    reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager

                val canRequest = telecomManager != null &&
                        Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                promise.resolve(canRequest)
            }
        } catch (e: Exception) {
            promise.reject("CAN_REQUEST_DIALER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getDefaultDialerName(promise: Promise) {
        try {
            val telecomManager =
                reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager

            val defaultPackage = telecomManager?.defaultDialerPackage

            if (defaultPackage == null) {
                promise.resolve("none")
                return
            }

            val packageManager = reactContext.packageManager
            
            val appName = try {
                val appInfo = packageManager.getApplicationInfo(defaultPackage, 0)
                packageManager.getApplicationLabel(appInfo).toString()
            } catch (e: PackageManager.NameNotFoundException) {
                "Unknown ($defaultPackage)"
            } catch (e: Exception) {
                "Unknown ($defaultPackage)"
            }

            promise.resolve(appName)
        } catch (e: Exception) {
            promise.reject("GET_DEFAULT_DIALER_NAME_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getInstalledDialerApps(promise: Promise) {
        try {
            val packageManager = reactContext.packageManager
            val telecomManager =
                reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager

            val dialerPackages = mutableSetOf<String>()
            
            // METHOD 1: Get ALL installed apps
            val allApps = packageManager.getInstalledApplications(PackageManager.GET_META_DATA)
            
            for (appInfo in allApps) {
                val pkg = appInfo.packageName
                if (pkg == reactContext.packageName) continue
                
                val dialIntent = Intent(Intent.ACTION_DIAL)
                dialIntent.setPackage(pkg)
                val resolveInfo = packageManager.queryIntentActivities(dialIntent, 0)
                if (resolveInfo.isNotEmpty()) {
                    dialerPackages.add(pkg)
                    continue
                }
                
                val callIntent = Intent(Intent.ACTION_CALL)
                callIntent.setPackage(pkg)
                val callInfo = packageManager.queryIntentActivities(callIntent, 0)
                if (callInfo.isNotEmpty()) {
                    dialerPackages.add(pkg)
                }
            }
            
            // METHOD 2: Check known dialer packages
            val knownDialers = listOf(
                "com.google.android.dialer",
                "com.google.android.apps.dialer",
                "com.samsung.android.dialer",
                "com.oneplus.dialer",
                "com.truecaller",
                "com.truecaller.phone",
                "com.drupe.phone",
                "com.android.dialer",
                "com.android.phone",
                "com.xiaomi.dialer",
                "com.oppo.dialer",
                "com.vivo.dialer",
                "com.motorola.dialer"
            )
            
            for (pkg in knownDialers) {
                try {
                    packageManager.getApplicationInfo(pkg, 0)
                    if (pkg != reactContext.packageName) {
                        dialerPackages.add(pkg)
                    }
                } catch (e: PackageManager.NameNotFoundException) {
                    // Not installed, skip
                }
            }
            
            // METHOD 3: Add default dialer
            val defaultDialer = telecomManager?.defaultDialerPackage
            if (defaultDialer != null && defaultDialer != reactContext.packageName) {
                dialerPackages.add(defaultDialer)
            }

            val dialerArray: WritableArray = Arguments.createArray()

            for (packageName in dialerPackages) {
                val appName = try {
                    val appInfo = packageManager.getApplicationInfo(packageName, 0)
                    packageManager.getApplicationLabel(appInfo).toString()
                } catch (e: Exception) {
                    packageName
                }
                
                val isDefault = packageName == telecomManager?.defaultDialerPackage

                val map: WritableMap = Arguments.createMap()
                map.putString("packageName", packageName)
                map.putString("appName", appName)
                map.putBoolean("isDefault", isDefault)
                
                dialerArray.pushMap(map)
            }

            promise.resolve(dialerArray)
        } catch (e: Exception) {
            promise.reject("GET_INSTALLED_DIALERS_ERROR", e.message, e)
        }
    }

    // ✅ NEW METHOD: Force refresh the package list
    @ReactMethod
    fun refreshDialerApps(promise: Promise) {
        try {
            // Clear any cached data
            // Force PackageManager to refresh by sending a broadcast
            val intent = Intent(Intent.ACTION_PACKAGE_ADDED)
            intent.data = android.net.Uri.parse("package:com.example")
            reactContext.sendBroadcast(intent)
            
            // Return success
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("REFRESH_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun isPackageDefaultDialer(packageName: String, promise: Promise) {
        try {
            val telecomManager =
                reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager

            val isDefault = telecomManager?.defaultDialerPackage == packageName
            promise.resolve(isDefault)
        } catch (e: Exception) {
            promise.reject("IS_PACKAGE_DEFAULT_DIALER_ERROR", e.message, e)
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
                if (androidx.core.content.ContextCompat.checkSelfPermission(
                        reactContext, perm
                    ) != android.content.pm.PackageManager.PERMISSION_GRANTED
                ) {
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
}