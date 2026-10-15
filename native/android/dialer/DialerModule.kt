package com.matisaar.campuspilotcrm.dialer

import android.Manifest
import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.PowerManager
import android.telecom.TelecomManager
import android.telecom.PhoneAccountHandle
import android.telephony.SubscriptionManager
import android.telephony.SubscriptionInfo
import android.util.Log
import android.net.Uri
import android.database.Cursor
import android.provider.MediaStore
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

import com.matisaar.campuspilotcrm.MainActivity
import com.matisaar.campuspilotcrm.overlay.CampusPilotOverlayService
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

        private const val CALL_REQUEST_CHANNEL_ID =
            "campuspilot_call_requests"

        private const val REMOTE_CALL_ACTION =
            "RemoteCall"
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

        CampusPilotOverlayService.setLastKnownNumber(cleanedNumber)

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

    // ============================================================
    // REMOTE CALL (web CRM "Call" -> this phone)
    // ============================================================

    /**
     * Starts a call for a request from the web CRM. With CALL_PHONE granted the call is placed
     * directly (ACTION_CALL; dual-SIM phones show their SIM picker), otherwise the dialer opens
     * with the number filled in (ACTION_DIAL). Resolves "call" or "dial".
     *
     * From the background this needs the "Display over other apps" permission (Android's
     * background-activity-start exemption); callers fall back to a notification otherwise.
     */
    @ReactMethod
    fun getSimCards(promise: Promise) {
        try {
            val simList = Arguments.createArray()

            val hasPermission = ContextCompat.checkSelfPermission(
                reactContext,
                Manifest.permission.READ_PHONE_STATE,
            ) == PackageManager.PERMISSION_GRANTED

            if (!hasPermission) {
                promise.resolve(simList)
                return
            }

            val subscriptionManager =
                reactContext.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager

            if (subscriptionManager != null) {
                val activeList: List<SubscriptionInfo>? = subscriptionManager.activeSubscriptionInfoList
                if (activeList != null) {
                    for (info in activeList) {
                        val map = Arguments.createMap()
                        map.putInt("simSlotIndex", info.simSlotIndex)
                        map.putInt("subscriptionId", info.subscriptionId)
                        val carrier = info.carrierName?.toString().orEmpty().trim()
                        val display = info.displayName?.toString().orEmpty().trim()

                        var simLabel = "SIM ${info.simSlotIndex + 1}"
                        if (display.isNotBlank() &&
                            !display.equals("SIM 1", ignoreCase = true) &&
                            !display.equals("SIM 2", ignoreCase = true) &&
                            !display.equals("SIM1", ignoreCase = true) &&
                            !display.equals("SIM2", ignoreCase = true)
                        ) {
                            simLabel = "$simLabel ($display)"
                        } else if (carrier.isNotBlank()) {
                            simLabel = "$simLabel ($carrier)"
                        }

                        map.putString("displayName", simLabel)
                        map.putString("carrierName", carrier)
                        simList.pushMap(map)
                    }
                }
            }

            promise.resolve(simList)
        } catch (e: Exception) {
            Log.w(MODULE_NAME, "Failed to get SIM cards: ${e.message}")
            promise.resolve(Arguments.createArray())
        }
    }

    @ReactMethod
    fun placeCall(
        phoneNumber: String,
        promise: Promise,
    ) {
        placeCallInternal(phoneNumber, -1, promise)
    }

    @ReactMethod
    fun placeCallWithSim(
        phoneNumber: String,
        simSlotIndex: Int,
        promise: Promise,
    ) {
        placeCallInternal(phoneNumber, simSlotIndex, promise)
    }

    private fun placeCallInternal(
        phoneNumber: String,
        simSlotIndex: Int,
        promise: Promise,
    ) {
        try {
            val cleanedNumber = cleanPhoneNumber(phoneNumber)

            if (cleanedNumber.isBlank()) {
                promise.reject("PLACE_CALL_INVALID_NUMBER", "Phone number is empty.")
                return
            }

            CampusPilotOverlayService.setLastKnownNumber(cleanedNumber)

            val canCallDirectly =
                ContextCompat.checkSelfPermission(
                    reactContext,
                    Manifest.permission.CALL_PHONE,
                ) == PackageManager.PERMISSION_GRANTED

            val intent =
                Intent(
                    if (canCallDirectly) Intent.ACTION_CALL else Intent.ACTION_DIAL,
                    Uri.parse("tel:$cleanedNumber"),
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

            if (canCallDirectly && simSlotIndex >= 0) {
                applySimSlotToIntent(intent, simSlotIndex)
            }

            reactContext.startActivity(intent)

            promise.resolve(if (canCallDirectly) "call" else "dial")
        } catch (error: Exception) {
            promise.reject("PLACE_CALL_ERROR", error.message, error)
        }
    }

    private fun applySimSlotToIntent(intent: Intent, simSlotIndex: Int) {
        try {
            val telecomManager =
                reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            val subscriptionManager =
                reactContext.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager

            var targetSubscriptionId = -1
            if (ContextCompat.checkSelfPermission(
                    reactContext,
                    Manifest.permission.READ_PHONE_STATE,
                ) == PackageManager.PERMISSION_GRANTED
            ) {
                val subList = subscriptionManager?.activeSubscriptionInfoList
                val subInfo = subList?.find { it.simSlotIndex == simSlotIndex }
                if (subInfo != null) {
                    targetSubscriptionId = subInfo.subscriptionId
                }

                val accounts = telecomManager?.callCapablePhoneAccounts
                if (accounts != null) {
                    var selectedHandle: PhoneAccountHandle? = null
                    if (subInfo != null) {
                        for (handle in accounts) {
                            if (handle.id == subInfo.subscriptionId.toString() ||
                                (subInfo.iccId != null && handle.id.contains(subInfo.iccId))
                            ) {
                                selectedHandle = handle
                                break
                            }
                        }
                    }
                    if (selectedHandle == null && simSlotIndex < accounts.size) {
                        selectedHandle = accounts[simSlotIndex]
                    }

                    if (selectedHandle != null) {
                        intent.putExtra(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, selectedHandle)
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            intent.putExtra(
                                "android.telecom.extra.PHONE_ACCOUNT_HANDLE",
                                selectedHandle,
                            )
                        }
                    }
                }
            }

            intent.putExtra("com.android.phone.force.slot", true)
            intent.putExtra("Cdma_SimId", simSlotIndex)
            intent.putExtra("simSlot", simSlotIndex)
            intent.putExtra("slot", simSlotIndex)
            intent.putExtra("sim_slot", simSlotIndex)
            intent.putExtra("sim_index", simSlotIndex)
            intent.putExtra("simId", simSlotIndex)
            intent.putExtra("com.android.phone.extra.slot", simSlotIndex)
            if (targetSubscriptionId != -1) {
                intent.putExtra("Subscription", targetSubscriptionId)
                intent.putExtra("subscription", targetSubscriptionId)
                intent.putExtra("sub_id", targetSubscriptionId)
            }
        } catch (e: Exception) {
            Log.w(MODULE_NAME, "Failed to apply SIM slot: ${e.message}")
        }
    }

    /**
     * Heads-up "Tap to call" notification, used when a call request arrives while the app
     * cannot start the call by itself. Tapping opens the app with overlay_action=RemoteCall,
     * delivered to JS through onNewIntent / getPendingOverlayAction like the overlay actions.
     */
    @ReactMethod
    fun showCallRequestNotification(
        requestId: String,
        phoneNumber: String,
        leadName: String?,
        leadId: String?,
        ackToken: String?,
        timeoutMs: Double,
        promise: Promise,
    ) {
        try {
            // Android 13+ drops notifications silently without POST_NOTIFICATIONS: report it as not shown.
            if (!NotificationManagerCompat.from(reactContext).areNotificationsEnabled()) {
                promise.resolve(false)
                return
            }

            val manager =
                reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                manager.createNotificationChannel(
                    NotificationChannel(
                        CALL_REQUEST_CHANNEL_ID,
                        "Call requests",
                        NotificationManager.IMPORTANCE_HIGH,
                    ).apply {
                        description = "Calls started from the CampusPilot web CRM"
                    },
                )
            }

            val intent =
                Intent(reactContext, MainActivity::class.java).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
                    putExtra("overlay_action", REMOTE_CALL_ACTION)
                    putExtra("requestId", requestId)
                    putExtra("phone", phoneNumber)
                    if (!leadName.isNullOrBlank()) putExtra("name", leadName)
                    if (!leadId.isNullOrBlank()) putExtra("leadId", leadId)
                    if (!ackToken.isNullOrBlank()) putExtra("ackToken", ackToken)
                }

            val pendingIntent =
                PendingIntent.getActivity(
                    reactContext,
                    requestId.hashCode(),
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                )

            val builder =
                NotificationCompat.Builder(reactContext, CALL_REQUEST_CHANNEL_ID)
                    .setSmallIcon(android.R.drawable.sym_action_call)
                    .setContentTitle(if (leadName.isNullOrBlank()) "Call request" else "Call $leadName")
                    .setContentText("Tap to call $phoneNumber")
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setCategory(NotificationCompat.CATEGORY_CALL)
                    .setAutoCancel(true)
                    .setContentIntent(pendingIntent)
                    .addAction(android.R.drawable.sym_action_call, "Call", pendingIntent)

            if (timeoutMs > 0) {
                // The request expires on the server too; don't leave a stale "Tap to call".
                builder.setTimeoutAfter(timeoutMs.toLong())
            }

            manager.notify(requestId.hashCode(), builder.build())
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("CALL_REQUEST_NOTIFICATION_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun cancelCallRequestNotification(
        requestId: String,
        promise: Promise,
    ) {
        try {
            val manager =
                reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.cancel(requestId.hashCode())
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("CANCEL_CALL_REQUEST_NOTIFICATION_ERROR", error.message, error)
        }
    }

    private fun cleanPhoneNumber(phoneNumber: String): String =
        phoneNumber
            .trim()
            .replace(" ", "")
            .replace("-", "")
            .replace("(", "")
            .replace(")", "")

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

                val fileNameFromPath = if (!filePath.isNullOrBlank()) {
                    try {
                        java.io.File(filePath).name
                    } catch (_: Exception) {
                        null
                    }
                } else null

                val oemFileName = when {
                    !displayName.isNullOrBlank() && displayName.contains(".") -> displayName
                    !fileNameFromPath.isNullOrBlank() && fileNameFromPath.contains(".") -> fileNameFromPath
                    !displayName.isNullOrBlank() -> displayName
                    !fileNameFromPath.isNullOrBlank() -> fileNameFromPath
                    else -> null
                }

                val item =
                    Arguments.createMap().apply {

                        putString(
                            "id",
                            idString,
                        )

                        oemFileName?.let {
                            putString(
                                "displayName",
                                it,
                            )
                            putString(
                                "fileName",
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

                val fileNameFromPath = if (!filePath.isNullOrBlank()) {
                    try {
                        java.io.File(filePath).name
                    } catch (_: Exception) {
                        null
                    }
                } else null

                val oemFileName = when {
                    !displayName.isNullOrBlank() && displayName.contains(".") -> displayName
                    !fileNameFromPath.isNullOrBlank() && fileNameFromPath.contains(".") -> fileNameFromPath
                    !displayName.isNullOrBlank() -> displayName
                    !fileNameFromPath.isNullOrBlank() -> fileNameFromPath
                    else -> null
                }

                val item =
                    Arguments.createMap().apply {

                        putString(
                            "id",
                            idString,
                        )

                        oemFileName?.let {
                            putString(
                                "displayName",
                                it,
                            )
                            putString(
                                "fileName",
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
        val action = intent.getStringExtra("overlay_action")
        if (!action.isNullOrBlank()) {
            val map = Arguments.createMap().apply {
                putString("action", action)
                intent.getStringExtra("leadId")?.let { putString("leadId", it) }
                intent.getStringExtra("phone")?.let { putString("phone", it) }
                intent.getStringExtra("name")?.let { putString("name", it) }
                intent.getStringExtra("email")?.let { putString("email", it) }
                intent.getStringExtra("initialTab")?.let { putString("initialTab", it) }
                intent.getStringExtra("requestId")?.let { putString("requestId", it) }
                intent.getStringExtra("ackToken")?.let { putString("ackToken", it) }
            }
            intent.removeExtra("overlay_action")
            emitEvent("overlay-navigate", map)
        }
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

            val permissionsList = mutableListOf(
                android.Manifest.permission.READ_PHONE_STATE,
                android.Manifest.permission.READ_PHONE_NUMBERS,
                android.Manifest.permission.CALL_PHONE,
                android.Manifest.permission.ANSWER_PHONE_CALLS,
                android.Manifest.permission.READ_CALL_LOG,
                android.Manifest.permission.READ_MEDIA_AUDIO,
            )

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                permissionsList.add(android.Manifest.permission.POST_NOTIFICATIONS)
            }

            val permissions = permissionsList.toTypedArray()

            var allGranted = true

            for (permission in permissions) {
                if (
                    ContextCompat.checkSelfPermission(
                        reactContext,
                        permission,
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

            ActivityCompat.requestPermissions(
                activity,
                permissions,
                REQUEST_CODE_SET_DEFAULT_DIALER + 1,
            )

            promise.resolve(true)

        } catch (error: Exception) {
            promise.reject(
                "REQUEST_PERMISSIONS_ERROR",
                error.message,
                error,
            )
        }
    }

    // ============================================================
    // OVERLAY MANAGEMENT & PERMISSIONS
    // ============================================================

    @ReactMethod
    fun canDrawOverlays(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                promise.resolve(Settings.canDrawOverlays(reactContext))
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("CAN_DRAW_OVERLAYS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun requestOverlayPermission(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val intent = Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:${reactContext.packageName}")
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(intent)
                promise.resolve(true)
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("REQUEST_OVERLAY_PERMISSION_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun openAppDetailsSettings(promise: Promise) {
        try {
            val intent = Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${reactContext.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("OPEN_APP_DETAILS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getDeviceManufacturer(promise: Promise) {
        promise.resolve(Build.MANUFACTURER.lowercase())
    }

    @ReactMethod
    fun isIgnoringBatteryOptimizations(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val powerManager = reactContext.getSystemService(Context.POWER_SERVICE) as PowerManager
                promise.resolve(powerManager.isIgnoringBatteryOptimizations(reactContext.packageName))
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun requestIgnoreBatteryOptimizations(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                    data = Uri.parse("package:${reactContext.packageName}")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(intent)
                promise.resolve(true)
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("IGNORE_BATTERY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun openOemPermissionSettings(promise: Promise) {
        val manufacturer = Build.MANUFACTURER.lowercase()
        try {
            val intent = when {
                manufacturer.contains("xiaomi") || manufacturer.contains("redmi") || manufacturer.contains("poco") -> {
                    Intent("miui.intent.action.APP_PERM_EDITOR").apply {
                        setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
                        putExtra("extra_pkgname", reactContext.packageName)
                    }
                }
                manufacturer.contains("oppo") || manufacturer.contains("realme") -> {
                    Intent().apply {
                        setClassName("com.coloros.safecenter", "com.coloros.safecenter.permission.PermissionManagerActivity")
                    }
                }
                manufacturer.contains("vivo") || manufacturer.contains("iqoo") -> {
                    Intent().apply {
                        setClassName("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.SoftPermissionDetailActivity")
                        putExtra("packagename", reactContext.packageName)
                    }
                }
                manufacturer.contains("huawei") || manufacturer.contains("honor") -> {
                    Intent().apply {
                        setClassName("com.huawei.systemmanager", "com.huawei.permissionmanager.ui.MainActivity")
                    }
                }
                else -> {
                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${reactContext.packageName}"))
                }
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (_: Exception) {
            try {
                val fallbackIntent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${reactContext.packageName}")).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(fallbackIntent)
                promise.resolve(true)
            } catch (fallbackError: Exception) {
                promise.reject("OEM_SETTINGS_ERROR", fallbackError.message, fallbackError)
            }
        }
    }

    @ReactMethod
    fun showOverlay(
        phone: String,
        callType: String,
        leadName: String?,
        leadId: String?,
        leadEmail: String?,
        leadStatus: String?,
        promise: Promise
    ) {
        try {
            if (phone.isNotBlank() && !callType.equals("incoming", ignoreCase = true)) {
                CampusPilotOverlayService.setLastKnownNumber(phone)
            }
            CampusPilotOverlayService.show(
                context = reactContext,
                phone = phone,
                callType = callType,
                leadName = leadName,
                leadId = leadId,
                leadEmail = leadEmail,
                leadStatus = leadStatus,
            )
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("SHOW_OVERLAY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun updateCallState(callState: String, promise: Promise) {
        try {
            CampusPilotOverlayService.updateCallState(reactContext, callState)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("UPDATE_CALL_STATE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun hideOverlay(promise: Promise) {
        try {
            CampusPilotOverlayService.hide(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("HIDE_OVERLAY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getLatestCallNumber(promise: Promise) {
        try {
            val incoming = CampusPilotOverlayService.queryLatestIncomingCallLog(reactContext)
            val outgoing = CampusPilotOverlayService.queryLatestOutgoingCallLog(reactContext)
            val best = incoming ?: outgoing ?: ""
            promise.resolve(best)
        } catch (e: Exception) {
            promise.resolve("")
        }
    }

    @ReactMethod
    fun syncAuthCredentials(token: String, apiUrl: String, promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(
                CampusPilotOverlayService.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            prefs.edit()
                .putString(CampusPilotOverlayService.PREF_ACCESS_TOKEN, token)
                .putString(CampusPilotOverlayService.PREF_API_URL, apiUrl)
                .apply()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("SYNC_AUTH_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getPendingOverlayAction(promise: Promise) {
        try {
            val activity = reactContext.currentActivity
            val intent = activity?.intent
            val action = intent?.getStringExtra("overlay_action")
            if (!action.isNullOrBlank()) {
                val map = Arguments.createMap().apply {
                    putString("action", action)
                    intent.getStringExtra("leadId")?.let { putString("leadId", it) }
                    intent.getStringExtra("phone")?.let { putString("phone", it) }
                    intent.getStringExtra("name")?.let { putString("name", it) }
                    intent.getStringExtra("email")?.let { putString("email", it) }
                    intent.getStringExtra("initialTab")?.let { putString("initialTab", it) }
                intent.getStringExtra("requestId")?.let { putString("requestId", it) }
                intent.getStringExtra("ackToken")?.let { putString("ackToken", it) }
                }
                intent.removeExtra("overlay_action")
                promise.resolve(map)
            } else {
                promise.resolve(null)
            }
        } catch (e: Exception) {
            promise.reject("GET_OVERLAY_ACTION_ERROR", e.message, e)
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