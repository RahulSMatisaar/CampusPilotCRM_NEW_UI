package com.anonymous.CampusPilotCRM.dialer

import android.app.Activity
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.telecom.TelecomManager
import android.net.Uri
import android.database.Cursor
import android.provider.MediaStore
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class DialerModule(
    
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(
    reactContext,
),
    ActivityEventListener {
        @ReactMethod
fun addListener(
    eventName: String,
) {
    // Required by React Native NativeEventEmitter.
}

@ReactMethod
fun removeListeners(
    count: Int,
) {
    // Required by React Native NativeEventEmitter.
}

    companion object {

        private const val MODULE_NAME =
            "DialerModule"

        private const val REQUEST_CODE_SET_DEFAULT_DIALER =
            4271

        private const val EVENT_PHONE_STATE_CHANGED =
            "phone-state-changed"
    }

    private var pendingPromise: Promise? =
        null

    private val phoneStateObserver =
        PhoneStateObserver(
            reactContext,
        )

    init {
        reactContext.addActivityEventListener(
            this,
        )
    }

    override fun getName(): String =
        MODULE_NAME

    // ============================================================
    // NEW PHONE-STATE OBSERVER
    // ============================================================

    @ReactMethod
    fun startPhoneStateObserver(
        promise: Promise,
    ) { 

        try {

            val started =
                phoneStateObserver.start { event ->

                    val map =
                        Arguments.createMap().apply {

                            putString(
                                "state",
                                event.state.name.lowercase(),
                            )

                            event.phoneNumber
                                ?.let { phone ->
                                    putString(
                                        "phoneNumber",
                                        phone,
                                    )
                                }
                        }

                    emitEvent(
                        EVENT_PHONE_STATE_CHANGED,
                        map,
                    )
                }

            if (started) {
                promise.resolve(true)
            } else {
                promise.reject(
                    "PHONE_STATE_OBSERVER_START_ERROR",
                    "Unable to start phone-state observer. " +
                        "READ_PHONE_STATE may not be granted.",
                )
            }

        } catch (error: Exception) {

            promise.reject(
                "PHONE_STATE_OBSERVER_START_ERROR",
                error.message,
                error,
            )
        }
    }
    @ReactMethod
fun openDialer(
    phoneNumber: String,
    promise: Promise,
) {
    try {
        val cleanedNumber =
            phoneNumber
                .trim()
                .replace(" ", "")
                .replace("-", "")
                .replace("(", "")
                .replace(")", "")

        if (cleanedNumber.isBlank()) {
            promise.reject(
                "OPEN_DIALER_INVALID_NUMBER",
                "Phone number is empty.",
            )
            return
        }

        val intent =
            Intent(
                Intent.ACTION_DIAL,
                Uri.parse(
                    "tel:$cleanedNumber",
                ),
            )

        intent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK,
        )

        reactContext.startActivity(
            intent,
        )

        promise.resolve(true)

    } catch (error: Exception) {
        promise.reject(
            "OPEN_DIALER_ERROR",
            error.message,
            error,
        )
    }
}

    @ReactMethod
    fun stopPhoneStateObserver(
        promise: Promise,
    ) {

        try {

            phoneStateObserver.stop()

            promise.resolve(true)

        } catch (error: Exception) {

            promise.reject(
                "PHONE_STATE_OBSERVER_STOP_ERROR",
                error.message,
                error,
            )
        }
    }
    
@ReactMethod
fun getRecentAudioRecordings(
    afterTimeMillis: Double,
    promise: Promise,
) {
    try {

        val afterSeconds =
            (afterTimeMillis / 1000.0)
                .toLong()

        val recordings =
            Arguments.createArray()

        val seenIds =
            mutableSetOf<String>()

        val resolver =
            reactContext.contentResolver

        /*
         * ============================================================
         * 1. Query MediaStore.Audio
         * ============================================================
         *
         * This is the normal audio collection.
         */
        val audioProjection =
            arrayOf(
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.DISPLAY_NAME,
                MediaStore.Audio.Media.DATE_ADDED,
                MediaStore.Audio.Media.DATE_MODIFIED,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.MIME_TYPE,
                MediaStore.Audio.Media.SIZE,
                MediaStore.Audio.Media.DATA,
            )

        val audioSelection =
            "(" +
                "${MediaStore.Audio.Media.DATE_MODIFIED} >= ? " +
                "OR " +
                "${MediaStore.Audio.Media.DATE_ADDED} >= ?" +
            ")"

        val audioSelectionArgs =
            arrayOf(
                afterSeconds.toString(),
                afterSeconds.toString(),
            )

        val audioSortOrder =
            "${MediaStore.Audio.Media.DATE_MODIFIED} DESC"

        resolver.query(
            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
            audioProjection,
            audioSelection,
            audioSelectionArgs,
            audioSortOrder,
        )?.use { cursor ->

            val idIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media._ID,
                )

            val nameIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.DISPLAY_NAME,
                )

            val addedIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.DATE_ADDED,
                )

            val modifiedIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.DATE_MODIFIED,
                )

            val durationIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.DURATION,
                )

            val mimeIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.MIME_TYPE,
                )

            val sizeIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.SIZE,
                )

            val dataIndex =
                cursor.getColumnIndex(
                    MediaStore.Audio.Media.DATA,
                )

            while (cursor.moveToNext()) {

                val id =
                    if (idIndex >= 0)
                        cursor.getLong(idIndex)
                    else
                        -1L

                if (id < 0L) {
                    continue
                }

                val idString =
                    id.toString()

                if (!seenIds.add(idString)) {
                    continue
                }

                val displayName =
                    if (
                        nameIndex >= 0 &&
                        !cursor.isNull(nameIndex)
                    ) {
                        cursor.getString(nameIndex)
                    } else {
                        null
                    }

                val dateAdded =
                    if (addedIndex >= 0)
                        cursor.getLong(addedIndex)
                    else
                        0L

                val dateModified =
                    if (modifiedIndex >= 0)
                        cursor.getLong(modifiedIndex)
                    else
                        0L

                val duration =
                    if (durationIndex >= 0)
                        cursor.getLong(durationIndex)
                    else
                        0L

                val mimeType =
                    if (
                        mimeIndex >= 0 &&
                        !cursor.isNull(mimeIndex)
                    ) {
                        cursor.getString(mimeIndex)
                    } else {
                        null
                    }

                val size =
                    if (sizeIndex >= 0)
                        cursor.getLong(sizeIndex)
                    else
                        0L

                val filePath =
                    if (
                        dataIndex >= 0 &&
                        !cursor.isNull(dataIndex)
                    ) {
                        cursor.getString(dataIndex)
                    } else {
                        null
                    }

                val contentUri =
                    MediaStore.Audio.Media
                        .EXTERNAL_CONTENT_URI
                        .buildUpon()
                        .appendPath(idString)
                        .build()
                        .toString()

                /*
                 * Only audio records.
                 */
                if (
                    mimeType != null &&
                    !mimeType
                        .lowercase()
                        .startsWith("audio/")
                ) {
                    continue
                }

                val item =
                    Arguments.createMap().apply {

                        putString(
                            "id",
                            idString,
                        )

                        displayName?.let {
                            putString(
                                "displayName",
                                it,
                            )
                        }

                        putDouble(
                            "dateAdded",
                            dateAdded.toDouble(),
                        )

                        putDouble(
                            "dateModified",
                            dateModified.toDouble(),
                        )

                        putDouble(
                            "duration",
                            duration.toDouble(),
                        )

                        mimeType?.let {
                            putString(
                                "mimeType",
                                it,
                            )
                        }

                        putDouble(
                            "size",
                            size.toDouble(),
                        )

                        filePath?.let {
                            putString(
                                "filePath",
                                it,
                            )
                        }

                        putString(
                            "contentUri",
                            contentUri,
                        )
                    }

                recordings.pushMap(item)
            }
        }

        /*
         * ============================================================
         * 2. Query MediaStore.Files
         * ============================================================
         *
         * Some OEM recorders may appear in the general MediaStore
         * files collection even when the Audio collection does not
         * return them as expected.
         *
         * IMPORTANT:
         * No OEM directory is hard-coded here.
         */
        val filesProjection =
            arrayOf(
                MediaStore.Files.FileColumns._ID,
                MediaStore.Files.FileColumns.DISPLAY_NAME,
                MediaStore.Files.FileColumns.DATE_ADDED,
                MediaStore.Files.FileColumns.DATE_MODIFIED,
                MediaStore.Files.FileColumns.MEDIA_TYPE,
                MediaStore.Files.FileColumns.MIME_TYPE,
                MediaStore.Files.FileColumns.SIZE,
                MediaStore.Files.FileColumns.DATA,
            )

        val filesSelection =
            "(" +
                "${MediaStore.Files.FileColumns.DATE_MODIFIED} >= ? " +
                "OR " +
                "${MediaStore.Files.FileColumns.DATE_ADDED} >= ?" +
            ") AND " +
                "${MediaStore.Files.FileColumns.MEDIA_TYPE} = ?"

        val filesSelectionArgs =
            arrayOf(
                afterSeconds.toString(),
                afterSeconds.toString(),
                MediaStore.Files.FileColumns.MEDIA_TYPE_AUDIO
                    .toString(),
            )

        val filesSortOrder =
            "${MediaStore.Files.FileColumns.DATE_MODIFIED} DESC"

        resolver.query(
            MediaStore.Files.getContentUri(
                "external",
            ),
            filesProjection,
            filesSelection,
            filesSelectionArgs,
            filesSortOrder,
        )?.use { cursor ->

            val idIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns._ID,
                )

            val nameIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.DISPLAY_NAME,
                )

            val addedIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.DATE_ADDED,
                )

            val modifiedIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.DATE_MODIFIED,
                )

            val mimeIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.MIME_TYPE,
                )

            val sizeIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.SIZE,
                )

            val dataIndex =
                cursor.getColumnIndex(
                    MediaStore.Files.FileColumns.DATA,
                )

            while (cursor.moveToNext()) {

                val id =
                    if (idIndex >= 0)
                        cursor.getLong(idIndex)
                    else
                        -1L

                if (id < 0L) {
                    continue
                }

                val idString =
                    id.toString()

                /*
                 * Already returned by MediaStore.Audio.
                 */
                if (!seenIds.add(idString)) {
                    continue
                }

                val displayName =
                    if (
                        nameIndex >= 0 &&
                        !cursor.isNull(nameIndex)
                    ) {
                        cursor.getString(nameIndex)
                    } else {
                        null
                    }

                val dateAdded =
                    if (addedIndex >= 0)
                        cursor.getLong(addedIndex)
                    else
                        0L

                val dateModified =
                    if (modifiedIndex >= 0)
                        cursor.getLong(modifiedIndex)
                    else
                        0L

                val mimeType =
                    if (
                        mimeIndex >= 0 &&
                        !cursor.isNull(mimeIndex)
                    ) {
                        cursor.getString(mimeIndex)
                    } else {
                        null
                    }

                val size =
                    if (sizeIndex >= 0)
                        cursor.getLong(sizeIndex)
                    else
                        0L

                val filePath =
                    if (
                        dataIndex >= 0 &&
                        !cursor.isNull(dataIndex)
                    ) {
                        cursor.getString(dataIndex)
                    } else {
                        null
                    }

                /*
                 * Files collection URI.
                 *
                 * This is generated dynamically from the ID.
                 */
                val contentUri =
                    MediaStore.Files
                        .getContentUri(
                            "external",
                        )
                        .buildUpon()
                        .appendPath(idString)
                        .build()
                        .toString()

                val item =
                    Arguments.createMap().apply {

                        putString(
                            "id",
                            idString,
                        )

                        displayName?.let {
                            putString(
                                "displayName",
                                it,
                            )
                        }

                        putDouble(
                            "dateAdded",
                            dateAdded.toDouble(),
                        )

                        putDouble(
                            "dateModified",
                            dateModified.toDouble(),
                        )

                        /*
                         * Files collection may not provide
                         * Audio.Media.DURATION in this projection.
                         */
                        putDouble(
                            "duration",
                            0.0,
                        )

                        mimeType?.let {
                            putString(
                                "mimeType",
                                it,
                            )
                        }

                        putDouble(
                            "size",
                            size.toDouble(),
                        )

                        filePath?.let {
                            putString(
                                "filePath",
                                it,
                            )
                        }

                        putString(
                            "contentUri",
                            contentUri,
                        )
                    }

                recordings.pushMap(item)
            }
        }

        promise.resolve(
            recordings,
        )

    } catch (error: Exception) {

        promise.reject(
            "MEDIASTORE_RECORDINGS_ERROR",
            error.message,
            error,
        )
    }
}

    @ReactMethod
    fun isPhoneStateObserverStarted(
        promise: Promise,
    ) {

        try {

            promise.resolve(
                phoneStateObserver.isStarted(),
            )

        } catch (error: Exception) {

            promise.reject(
                "PHONE_STATE_OBSERVER_STATUS_ERROR",
                error.message,
                error,
            )
        }
    }

    // ============================================================
    // EXISTING DEFAULT-DIALER METHODS
    // ============================================================

    @ReactMethod
    fun isDefaultDialer(
        promise: Promise,
    ) {

        try {

            val telecomManager =
                reactContext.getSystemService(
                    Context.TELECOM_SERVICE,
                ) as? TelecomManager

            val isDefault =
                telecomManager
                    ?.defaultDialerPackage ==
                    reactContext.packageName

            promise.resolve(
                isDefault,
            )

        } catch (error: Exception) {

            promise.reject(
                "IS_DEFAULT_DIALER_ERROR",
                error.message,
                error,
            )
        }
    }

    @ReactMethod
    fun requestDefaultDialerRole(
        promise: Promise,
    ) {

        val activity =
            reactContext.currentActivity

        if (activity == null) {

            promise.reject(
                "NO_ACTIVITY",
                "No current activity available.",
            )

            return
        }

        if (pendingPromise != null) {

            promise.reject(
                "REQUEST_IN_PROGRESS",
                "A dialer role request is already pending.",
            )

            return
        }

        pendingPromise =
            promise

        try {

            if (
                Build.VERSION.SDK_INT >=
                Build.VERSION_CODES.Q
            ) {

                val roleManager =
                    reactContext.getSystemService(
                        Context.ROLE_SERVICE,
                    ) as RoleManager

                val intent =
                    roleManager
                        .createRequestRoleIntent(
                            RoleManager.ROLE_DIALER,
                        )

                activity.startActivityForResult(
                    intent,
                    REQUEST_CODE_SET_DEFAULT_DIALER,
                )

            } else {

                val intent =
                    Intent(
                        TelecomManager
                            .ACTION_CHANGE_DEFAULT_DIALER,
                    )

                intent.putExtra(
                    TelecomManager
                        .EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME,
                    reactContext.packageName,
                )

                activity.startActivityForResult(
                    intent,
                    REQUEST_CODE_SET_DEFAULT_DIALER,
                )
            }

        } catch (error: Exception) {

            pendingPromise = null

            promise.reject(
                "REQUEST_DEFAULT_DIALER_ERROR",
                error.message,
                error,
            )
        }
    }

    override fun onActivityResult(
        activity: Activity,
        requestCode: Int,
        resultCode: Int,
        data: Intent?,
    ) {

        if (
            requestCode !=
            REQUEST_CODE_SET_DEFAULT_DIALER
        ) {
            return
        }

        val telecomManager =
            reactContext.getSystemService(
                Context.TELECOM_SERVICE,
            ) as? TelecomManager

        val isDefault =
            telecomManager
                ?.defaultDialerPackage ==
                reactContext.packageName

        pendingPromise?.resolve(
            isDefault,
        )

        pendingPromise = null
    }

    override fun onNewIntent(
        intent: Intent,
    ) {
        // No-op.
    }

    // ============================================================
    // DEFAULT DIALER INFORMATION
    // ============================================================

    @ReactMethod
    fun getDefaultDialerPackage(
        promise: Promise,
    ) {

        try {

            val telecomManager =
                reactContext.getSystemService(
                    Context.TELECOM_SERVICE,
                ) as? TelecomManager

            promise.resolve(
                telecomManager
                    ?.defaultDialerPackage,
            )

        } catch (error: Exception) {

            promise.reject(
                "GET_DEFAULT_DIALER_ERROR",
                error.message,
                error,
            )
        }
    }

    @ReactMethod
    fun getDefaultDialerName(
        promise: Promise,
    ) {

        try {

            val telecomManager =
                reactContext.getSystemService(
                    Context.TELECOM_SERVICE,
                ) as? TelecomManager

            val defaultPackage =
                telecomManager
                    ?.defaultDialerPackage

            if (defaultPackage == null) {

                promise.resolve(
                    "none",
                )

                return
            }

            val packageManager =
                reactContext.packageManager

            val appName =
                try {

                    val appInfo =
                        packageManager
                            .getApplicationInfo(
                                defaultPackage,
                                0,
                            )

                    packageManager
                        .getApplicationLabel(
                            appInfo,
                        )
                        .toString()

                } catch (_: Exception) {

                    "Unknown ($defaultPackage)"
                }

            promise.resolve(
                appName,
            )

        } catch (error: Exception) {

            promise.reject(
                "GET_DEFAULT_DIALER_NAME_ERROR",
                error.message,
                error,
            )
        }
    }

    @ReactMethod
    fun hasNonGoogleDialer(
        promise: Promise,
    ) {

        try {

            val packageManager =
                reactContext.packageManager

            val dialIntent =
                Intent(
                    Intent.ACTION_DIAL,
                )

            val resolveInfos =
                packageManager
                    .queryIntentActivities(
                        dialIntent,
                        0,
                    )

            val googlePackages =
                setOf(
                    "com.google.android.dialer",
                    "com.google.android.apps.dialer",
                )

            val hasAlternative =
                resolveInfos.any { info ->

                    val pkg =
                        info.activityInfo
                            .packageName

                    pkg !=
                        reactContext.packageName &&
                        pkg !in googlePackages
                }

            promise.resolve(
                hasAlternative,
            )

        } catch (error: Exception) {

            promise.reject(
                "HAS_NON_GOOGLE_DIALER_ERROR",
                error.message,
                error,
            )
        }
    }

    // ============================================================
    // PERMISSIONS
    // ============================================================

    @ReactMethod
    fun requestCallPermissions(
        promise: Promise,
    ) {

        try {

            val activity =
                reactContext.currentActivity

            if (activity == null) {

                promise.reject(
                    "NO_ACTIVITY",
                    "No current activity available.",
                )

                return
            }

            val permissions =
                arrayOf(
                    android.Manifest.permission
                        .RECORD_AUDIO,

                    android.Manifest.permission
                        .READ_PHONE_STATE,

                    android.Manifest.permission
                        .READ_PHONE_NUMBERS,

                    android.Manifest.permission
                        .CALL_PHONE,

                    android.Manifest.permission
                        .ANSWER_PHONE_CALLS,

                    android.Manifest.permission
                        .READ_CALL_LOG,

                    android.Manifest.permission
                        .READ_MEDIA_AUDIO,
                )

            var allGranted =
                true

            for (permission in permissions) {

                if (
                    ContextCompat.checkSelfPermission(
                        reactContext,
                        permission,
                    ) !=
                    android.content.pm.PackageManager
                        .PERMISSION_GRANTED
                ) {

                    allGranted =
                        false

                    break
                }
            }

            if (allGranted) {

                promise.resolve(
                    true,
                )

                return
            }

            ActivityCompat.requestPermissions(
                activity,
                permissions,
                REQUEST_CODE_SET_DEFAULT_DIALER + 1,
            )

            promise.resolve(
                true,
            )

        } catch (error: Exception) {

            promise.reject(
                "REQUEST_PERMISSIONS_ERROR",
                error.message,
                error,
            )
        }
    }

    @ReactMethod
    fun canRequestDefaultDialerRole(
        promise: Promise,
    ) {

        try {

            if (
                Build.VERSION.SDK_INT >=
                Build.VERSION_CODES.Q
            ) {

                val roleManager =
                    reactContext.getSystemService(
                        Context.ROLE_SERVICE,
                    ) as RoleManager

                promise.resolve(
                    roleManager.isRoleAvailable(
                        RoleManager.ROLE_DIALER,
                    ),
                )

            } else {

                promise.resolve(
                    false,
                )
            }

        } catch (error: Exception) {

            promise.reject(
                "CAN_REQUEST_DIALER_ERROR",
                error.message,
                error,
            )
        }
    }

    @ReactMethod
    fun refreshDialerApps(
        promise: Promise,
    ) {

        try {

            promise.resolve(
                true,
            )

        } catch (error: Exception) {

            promise.reject(
                "REFRESH_ERROR",
                error.message,
                error,
            )
        }
    }

    // ============================================================
    // EVENT HELPER
    // ============================================================

    private fun emitEvent(
        eventName: String,
        event: com.facebook.react.bridge.WritableMap,
    ) {

        val reactContext =
            currentReactContext()

        if (reactContext == null) {
            return
        }

        reactContext
            .getJSModule(
                DeviceEventManagerModule
                    .RCTDeviceEventEmitter::class.java,
            )
            .emit(
                eventName,
                event,
            )
    }

    private fun currentReactContext():
        ReactApplicationContext? {

        return if (
            reactContext.hasActiveCatalystInstance()
        ) {
            reactContext
        } else {
            null
        }
    }
}