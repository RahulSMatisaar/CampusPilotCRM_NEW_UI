package com.matisaar.campuspilotcrm.overlay

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.database.ContentObserver
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.CallLog
import android.provider.Settings
import android.telephony.PhoneStateListener
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.Base64
import android.util.Log
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import com.matisaar.campuspilotcrm.MainActivity
import com.facebook.react.ReactApplication
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * Native Android Floating Call Overlay Service.
 *
 * Renders on top of the OEM/default phone dialer during incoming/outgoing calls:
 * - State 1: Lead exists -> Displays Lead Name, Phone, Email, Status, and 4 icon buttons
 *            (Edit, Details, Activity, WhatsApp).
 * - State 2: Lead does not exist -> Displays detected Phone, Student Name input, Program dropdown,
 *            Register Lead, Add Lead buttons.
 * - Program: Fetched dynamically from GET /api/Dropdown/GetMultiple?keys=Program,course,LeadStatus,SubStatus.
 * - Register Lead: Calls POST /api/Leads/Create with studentName, studentMobile, and preferences[].programId.
 * - Add Lead: Opens CampusPilotCRM directly on AddLeadScreen with pre-filled phone number, name, and program.
 * - Non-intrusive: Starts with FLAG_NOT_FOCUSABLE so dialer keys and in-call buttons are never blocked.
 * - Remains visible during and after call disconnect until closed by the user via (X) button.
 */
class CampusPilotOverlayService : Service() {

    companion object {
        private const val TAG = "CampusPilotOverlay"
        private const val CHANNEL_ID = "campuspilot_overlay_channel"
        private const val NOTIFICATION_ID = 2025

        const val ACTION_START = "com.matisaar.campuspilotcrm.START_OVERLAY_SERVICE"
        const val ACTION_STOP = "com.matisaar.campuspilotcrm.STOP_OVERLAY_SERVICE"
        const val ACTION_SHOW = "com.matisaar.campuspilotcrm.SHOW_OVERLAY"
        const val ACTION_HIDE = "com.matisaar.campuspilotcrm.HIDE_OVERLAY"
        const val ACTION_UPDATE_STATE = "com.matisaar.campuspilotcrm.UPDATE_CALL_STATE"

        const val EXTRA_PHONE = "phone"
        const val EXTRA_CALL_TYPE = "callType"
        const val EXTRA_CALL_STATE = "callState"
        const val EXTRA_LEAD_NAME = "leadName"
        const val EXTRA_LEAD_ID = "leadId"
        const val EXTRA_LEAD_EMAIL = "leadEmail"
        const val EXTRA_LEAD_STATUS = "leadStatus"

        const val PREFS_NAME = "campuspilot_auth"
        const val PREF_ACCESS_TOKEN = "access_token"
        const val PREF_API_URL = "api_url"
        const val PREF_USER_ID = "user_id"
        const val DEFAULT_API_URL = "http://114.143.208.204:9094/api"

        fun isUserLoggedIn(context: Context): Boolean {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val token = prefs.getString(PREF_ACCESS_TOKEN, "").orEmpty()
            if (token.isNotBlank()) return true

            try {
                @Suppress("DEPRECATION")
                val defPrefs = android.preference.PreferenceManager.getDefaultSharedPreferences(context)
                val defToken = defPrefs.getString(PREF_ACCESS_TOKEN, "")
                    ?: defPrefs.getString("accessToken", "")
                    ?: ""
                if (defToken.isNotBlank()) {
                    prefs.edit().putString(PREF_ACCESS_TOKEN, defToken).apply()
                    return true
                }
            } catch (_: Exception) {}

            return false
        }

        fun extractUserIdFromToken(token: String): String? {
            if (token.isBlank()) return null
            return try {
                val parts = token.split(".")
                if (parts.size >= 2) {
                    val decoded = Base64.decode(parts[1], Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
                    val json = String(decoded, Charsets.UTF_8)
                    val obj = JSONObject(json)
                    val id = obj.optString(
                        "loginId",
                        obj.optString(
                            "nameid",
                            obj.optString(
                                "sub",
                                obj.optString(
                                    "userId",
                                    obj.optString(
                                        "UserId",
                                        obj.optString("http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier", "")
                                    )
                                )
                            )
                        )
                    )
                    if (id.isNotBlank() && id != "0") id else null
                } else null
            } catch (_: Exception) {
                null
            }
        }

        @Volatile
        var instance: CampusPilotOverlayService? = null
            internal set

        @Volatile
        var isServiceRunning: Boolean = false
            internal set

        private var lastKnownNumber: String? = null
        private var lastKnownTimestamp: Long = 0L

        fun getLastKnownNumber(): String? = lastKnownNumber
        fun getLastKnownTimestamp(): Long = lastKnownTimestamp

        fun clearLastKnownNumber() {
            lastKnownNumber = null
            lastKnownTimestamp = 0L
            Log.i(TAG, "clearLastKnownNumber: cleared stale numbers")
        }

        fun isShowing(): Boolean = isServiceRunning && (instance?.isViewAttached == true)

        fun start(context: Context) {
            if (!isUserLoggedIn(context)) {
                Log.i(TAG, "Cannot start overlay service: user not logged in")
                return
            }
            if (isServiceRunning && instance != null) return

            val intent = Intent(context, CampusPilotOverlayService::class.java).apply {
                action = ACTION_START
            }
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(intent)
                } else {
                    context.startService(intent)
                }
            } catch (e: Exception) {
                Log.e(TAG, "Failed to start overlay service: ${e.message}", e)
            }
        }

        fun stop(context: Context) {
            val running = instance
            if (running != null) {
                running.mainHandler.post {
                    running.removeOverlayView()
                    running.stopSelf()
                }
                return
            }
            val intent = Intent(context, CampusPilotOverlayService::class.java).apply {
                action = ACTION_STOP
            }
            try {
                context.startService(intent)
            } catch (_: Exception) {}
        }

        fun show(
            context: Context,
            phone: String,
            callType: String,
            leadName: String? = null,
            leadId: String? = null,
            leadEmail: String? = null,
            leadStatus: String? = null,
        ) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(context)) {
                Log.w(TAG, "SYSTEM_ALERT_WINDOW permission not granted; skipping overlay show")
                return
            }

            if (!isUserLoggedIn(context)) {
                Log.i(TAG, "User not logged in; skipping overlay show")
                return
            }

            val running = instance
            if (running != null && isServiceRunning) {
                running.mainHandler.post {
                    running.handleShowAction(phone, callType, leadName, leadId, leadEmail, leadStatus)
                }
                return
            }

            val intent = Intent(context, CampusPilotOverlayService::class.java).apply {
                action = ACTION_SHOW
                putExtra(EXTRA_PHONE, phone)
                putExtra(EXTRA_CALL_TYPE, callType)
                if (!leadName.isNullOrBlank()) putExtra(EXTRA_LEAD_NAME, leadName)
                if (!leadId.isNullOrBlank()) putExtra(EXTRA_LEAD_ID, leadId)
                if (!leadEmail.isNullOrBlank()) putExtra(EXTRA_LEAD_EMAIL, leadEmail)
                if (!leadStatus.isNullOrBlank()) putExtra(EXTRA_LEAD_STATUS, leadStatus)
            }

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(intent)
                } else {
                    context.startService(intent)
                }
            } catch (e: Exception) {
                Log.e(TAG, "Failed to start overlay service: ${e.message}", e)
            }
        }

        fun updateCallState(context: Context, callState: String) {
            val running = instance
            if (running != null && isServiceRunning) {
                running.mainHandler.post {
                    running.handleUpdateStateAction(callState)
                }
                return
            }
            if (!isServiceRunning) return
            val intent = Intent(context, CampusPilotOverlayService::class.java).apply {
                action = ACTION_UPDATE_STATE
                putExtra(EXTRA_CALL_STATE, callState)
            }
            try {
                context.startService(intent)
            } catch (e: Exception) {
                Log.w(TAG, "Failed to update call state: ${e.message}")
            }
        }

        fun hide(context: Context) {
            val running = instance
            if (running != null) {
                running.mainHandler.post {
                    running.isDismissedForCurrentSession = true
                    running.removeOverlayView()
                }
                return
            }
            if (!isServiceRunning) return
            val intent = Intent(context, CampusPilotOverlayService::class.java).apply {
                action = ACTION_HIDE
            }
            try {
                context.startService(intent)
            } catch (e: Exception) {
                Log.w(TAG, "Failed to stop overlay service: ${e.message}")
            }
        }

        fun setLastKnownNumber(phone: String) {
            val cleaned = phone.trim()
            if (cleaned.isNotBlank()) {
                lastKnownNumber = cleaned
                lastKnownTimestamp = System.currentTimeMillis()
                Log.i(TAG, "setLastKnownNumber: $cleaned")
            }
        }

        fun getBestOutgoingNumber(context: Context): String {
            if (!lastKnownNumber.isNullOrBlank() && (System.currentTimeMillis() - lastKnownTimestamp < 60_000L)) {
                return lastKnownNumber!!
            }
            val fromCallLog = queryLatestOutgoingCallLog(context)
            if (!fromCallLog.isNullOrBlank()) {
                lastKnownNumber = fromCallLog
                lastKnownTimestamp = System.currentTimeMillis()
                return fromCallLog
            }
            return ""
        }

        fun queryLatestOutgoingCallLog(context: Context, maxAgeMs: Long = 60_000L): String? {
            if (ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.READ_CALL_LOG,
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                return null
            }
            return try {
                val projection = arrayOf(
                    CallLog.Calls.NUMBER,
                    CallLog.Calls.DATE,
                    CallLog.Calls.TYPE,
                )
                val sortOrder = "${CallLog.Calls.DATE} DESC"

                val uriToQuery = try {
                    CallLog.Calls.CONTENT_URI.buildUpon()
                        .appendQueryParameter(CallLog.Calls.LIMIT_PARAM_KEY, "15")
                        .build()
                } catch (_: Exception) {
                    CallLog.Calls.CONTENT_URI
                }

                context.contentResolver.query(
                    uriToQuery,
                    projection,
                    null,
                    null,
                    sortOrder,
                )?.use { cursor ->
                    var count = 0
                    var fallbackNum: String? = null
                    while (cursor.moveToNext() && count < 15) {
                        count++
                        val numberIndex = cursor.getColumnIndex(CallLog.Calls.NUMBER)
                        val dateIndex = cursor.getColumnIndex(CallLog.Calls.DATE)
                        val typeIndex = cursor.getColumnIndex(CallLog.Calls.TYPE)
                        if (numberIndex >= 0 && dateIndex >= 0) {
                            val num = cursor.getString(numberIndex)
                            val callDate = cursor.getLong(dateIndex)
                            val callType = if (typeIndex >= 0) cursor.getInt(typeIndex) else -1
                            val diff = Math.abs(System.currentTimeMillis() - callDate)

                            if (!num.isNullOrBlank() && callType == CallLog.Calls.OUTGOING_TYPE && diff < maxAgeMs) {
                                return num
                            }

                            if (fallbackNum == null && !num.isNullOrBlank() && diff < maxAgeMs) {
                                fallbackNum = num
                            }
                        }
                    }
                    fallbackNum
                }
            } catch (e: Exception) {
                Log.e(TAG, "Failed to query CallLog: ${e.message}", e)
                null
            }
        }

        fun queryLatestIncomingCallLog(context: Context, maxAgeMs: Long = 60_000L): String? {
            if (ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.READ_CALL_LOG,
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                return null
            }
            return try {
                val projection = arrayOf(
                    CallLog.Calls.NUMBER,
                    CallLog.Calls.DATE,
                    CallLog.Calls.TYPE,
                )
                val sortOrder = "${CallLog.Calls.DATE} DESC"

                val uriToQuery = try {
                    CallLog.Calls.CONTENT_URI.buildUpon()
                        .appendQueryParameter(CallLog.Calls.LIMIT_PARAM_KEY, "15")
                        .build()
                } catch (_: Exception) {
                    CallLog.Calls.CONTENT_URI
                }

                context.contentResolver.query(
                    uriToQuery,
                    projection,
                    null,
                    null,
                    sortOrder,
                )?.use { cursor ->
                    var count = 0
                    var fallbackNum: String? = null
                    while (cursor.moveToNext() && count < 15) {
                        count++
                        val numberIndex = cursor.getColumnIndex(CallLog.Calls.NUMBER)
                        val dateIndex = cursor.getColumnIndex(CallLog.Calls.DATE)
                        val typeIndex = cursor.getColumnIndex(CallLog.Calls.TYPE)
                        if (numberIndex >= 0 && dateIndex >= 0) {
                            val num = cursor.getString(numberIndex)
                            val callDate = cursor.getLong(dateIndex)
                            val callType = if (typeIndex >= 0) cursor.getInt(typeIndex) else -1
                            val diff = Math.abs(System.currentTimeMillis() - callDate)

                            if (!num.isNullOrBlank() && (callType == CallLog.Calls.INCOMING_TYPE || callType == CallLog.Calls.MISSED_TYPE || callType == 5 || callType == 6) && diff < maxAgeMs) {
                                return num
                            }

                            if (fallbackNum == null && !num.isNullOrBlank() && diff < maxAgeMs) {
                                fallbackNum = num
                            }
                        }
                    }
                    fallbackNum
                }
            } catch (e: Exception) {
                Log.e(TAG, "Failed to query incoming CallLog: ${e.message}", e)
                null
            }
        }
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private val backgroundExecutor = Executors.newSingleThreadExecutor()

    // Session-scoped call state tracking
    @Volatile
    private var currentCallSessionId: String = ""
    @Volatile
    private var isDismissedForCurrentSession: Boolean = false
    private var sessionStartTimeMs: Long = 0L

    private var currentPhone = ""
    private var currentCallType = "Call"
    private var currentCallState = "idle"
    private var matchedLeadId: String? = null
    private var matchedLeadName: String? = null
    private var matchedLeadEmail: String? = null
    private var matchedLeadStatus: String? = null
    private var matchedLeadProgram: String? = null

    data class ProgramOption(
        val id: Int,
        val name: String,
    )

    @Volatile

    private var cachedPrograms: List<ProgramOption>? = null
    private var isLoadingPrograms: Boolean = false
    private var programLoadError: String? = null
    private var selectedProgramId: Int? = null
    private var selectedProgramName: String? = null
    private var isProgramDropdownOpen: Boolean = false
    private var isSubmittingLead: Boolean = false

    @Volatile
    private var defaultStatusId: Int? = null
    @Volatile
    private var defaultSubStatusId: Int? = null

    private var currentNameDraft: String = ""

    private var isMinimized: Boolean = false
    private var minimizeButtonRef: TextView? = null
    private var dividerView: View? = null

    private val leadCache = object : LinkedHashMap<String, LeadResult>(25, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, LeadResult>?): Boolean {
            return size > 80
        }
    }

    @Synchronized
    private fun getCachedLead(phone: String): LeadResult? {
        val clean = phone.replace(Regex("[^0-9]"), "")
        val key = if (clean.length >= 10) clean.takeLast(10) else clean
        if (key.isBlank()) return null
        return leadCache[key]
    }

    @Synchronized
    private fun putCachedLead(phone: String, lead: LeadResult) {
        val clean = phone.replace(Regex("[^0-9]"), "")
        val key = if (clean.length >= 10) clean.takeLast(10) else clean
        if (key.isNotBlank()) {
            leadCache[key] = lead
        }
    }

    private var telephonyCallback: TelephonyCallback? = null
    @Suppress("DEPRECATION")
    private var legacyPhoneStateListener: PhoneStateListener? = null
    private var lastTelephonyState: Int = TelephonyManager.CALL_STATE_IDLE

    private var callLogObserver: ContentObserver? = null

    private var overlayView: View? = null
    private var windowManager: WindowManager? = null
    private var currentParams: WindowManager.LayoutParams? = null
    private var isViewAttached = false

    // UI element references
    private var statusBadge: TextView? = null
    private var contentContainer: LinearLayout? = null
    private var loadingProgressBar: ProgressBar? = null

    override fun onCreate() {
        super.onCreate()
        instance = this
        isServiceRunning = true
        createNotificationChannel()
        startForegroundSafe()
        registerTelephonyListener()
        registerCallLogObserver()
        fetchPrograms()
    }

    private fun startForegroundSafe() {
        try {
            val notification = buildForegroundNotification()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val fgsType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                } else {
                    0
                }
                startForeground(NOTIFICATION_ID, notification, fgsType)
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        } catch (e: Exception) {
            Log.e(TAG, "startForeground error: ${e.message}", e)
            try {
                val notification = buildForegroundNotification()
                startForeground(NOTIFICATION_ID, notification)
            } catch (e2: Exception) {
                Log.e(TAG, "Fallback startForeground error: ${e2.message}", e2)
            }
        }
    }

    private fun isNewCallSession(incomingPhone: String, callType: String): Boolean {
        if (currentCallSessionId.isBlank()) return true
        if (currentCallState == "ended" || currentCallState == "idle") return true

        // If call direction changed (e.g. outgoing -> incoming)
        if (!currentCallType.equals(callType, ignoreCase = true) && currentCallType.isNotBlank() && callType.isNotBlank()) {
            return true
        }

        // If incoming phone is provided and differs from current active phone
        val cleanIncoming = incomingPhone.replace(Regex("[^0-9]"), "")
        val cleanCurrent = currentPhone.replace(Regex("[^0-9]"), "")
        if (cleanIncoming.isNotBlank() && cleanCurrent.isNotBlank()) {
            val suffIncoming = if (cleanIncoming.length >= 10) cleanIncoming.takeLast(10) else cleanIncoming
            val suffCurrent = if (cleanCurrent.length >= 10) cleanCurrent.takeLast(10) else cleanCurrent
            if (suffIncoming != suffCurrent) {
                return true
            }
        }

        return false
    }

    private fun startNewCallSession(phone: String, callType: String) {
        currentCallSessionId = java.util.UUID.randomUUID().toString()
        isDismissedForCurrentSession = false
        sessionStartTimeMs = System.currentTimeMillis()
        Log.i(TAG, "Starting new call session: id=$currentCallSessionId, callType=$callType, phone=$phone")

        if (isViewAttached) {
            removeOverlayView()
        }

        currentPhone = phone.trim()
        currentCallType = callType
        currentCallState = if (callType.equals("outgoing", ignoreCase = true)) "dialing" else "ringing"
        matchedLeadName = null
        matchedLeadId = null
        matchedLeadEmail = null
        matchedLeadStatus = null
        matchedLeadProgram = null
        selectedProgramId = null
        selectedProgramName = null
        currentNameDraft = ""
        isProgramDropdownOpen = false
        isMinimized = false

        if (currentPhone.isNotBlank() && !callType.equals("incoming", ignoreCase = true)) {
            setLastKnownNumber(currentPhone)
        }
    }

    fun handleShowAction(
        incomingPhone: String,
        callType: String,
        leadName: String?,
        leadId: String?,
        leadEmail: String?,
        leadStatus: String?,
    ) {
        val trimmedPhone = incomingPhone.trim()

        if (isNewCallSession(trimmedPhone, callType)) {
            startNewCallSession(trimmedPhone, callType)
        } else {
            // Same call session: if dismissed by user, do not recreate or reopen overlay
            if (isDismissedForCurrentSession) {
                Log.i(TAG, "Suppressed handleShowAction: session $currentCallSessionId was dismissed by user")
                if (trimmedPhone.isNotBlank() && currentPhone.isBlank()) {
                    currentPhone = trimmedPhone
                    if (!callType.equals("incoming", ignoreCase = true)) {
                        setLastKnownNumber(trimmedPhone)
                    }
                }
                return
            }

            // Same active call session: update phone if previously blank and now resolved
            if (currentPhone.isBlank() && trimmedPhone.isNotBlank()) {
                currentPhone = trimmedPhone
                if (!callType.equals("incoming", ignoreCase = true)) {
                    setLastKnownNumber(trimmedPhone)
                }
            }
        }

        // Guard: if dismissed for this session, never show or recreate overlay
        if (isDismissedForCurrentSession) {
            return
        }

        if (callType.equals("outgoing", ignoreCase = true)) {
            if (currentCallState != "ongoing" && currentCallState != "ended") {
                currentCallState = "dialing"
            }
        } else {
            if (currentCallState != "ongoing" && currentCallState != "ended") {
                currentCallState = "ringing"
            }
        }

        if (!leadName.isNullOrBlank()) matchedLeadName = leadName
        if (!leadId.isNullOrBlank()) matchedLeadId = leadId
        if (!leadEmail.isNullOrBlank()) matchedLeadEmail = leadEmail
        if (!leadStatus.isNullOrBlank()) matchedLeadStatus = leadStatus

        displayOverlay()

        if (currentPhone.isBlank()) {
            if (callType.equals("outgoing", ignoreCase = true)) {
                startOutgoingNumberDetection()
            } else if (callType.equals("incoming", ignoreCase = true)) {
                startIncomingNumberDetection()
            }
        }
    }

    fun handleUpdateStateAction(state: String) {
        if (state.isNotBlank()) {
            when (state.lowercase()) {
                "ongoing" -> setCallStateOngoing()
                "ended" -> setCallStateEnded()
                else -> {
                    currentCallState = state
                    updateStatusBadge()
                }
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!isUserLoggedIn(this)) {
            Log.i(TAG, "User not logged in; stopping overlay service")
            removeOverlayView()
            stopSelf()
            return START_NOT_STICKY
        }

        when (intent?.action) {
            ACTION_START, null -> {
                Log.i(TAG, "CampusPilotOverlayService active in background (persistent)")
            }
            ACTION_SHOW -> {
                val incomingPhone = intent.getStringExtra(EXTRA_PHONE).orEmpty()
                val callType = intent.getStringExtra(EXTRA_CALL_TYPE).orEmpty()
                val leadName = intent.getStringExtra(EXTRA_LEAD_NAME)
                val leadId = intent.getStringExtra(EXTRA_LEAD_ID)
                val leadEmail = intent.getStringExtra(EXTRA_LEAD_EMAIL)
                val leadStatus = intent.getStringExtra(EXTRA_LEAD_STATUS)
                handleShowAction(incomingPhone, callType, leadName, leadId, leadEmail, leadStatus)
            }
            ACTION_UPDATE_STATE -> {
                val state = intent.getStringExtra(EXTRA_CALL_STATE).orEmpty()
                handleUpdateStateAction(state)
            }
            ACTION_HIDE -> {
                isDismissedForCurrentSession = true
                removeOverlayView()
            }
            ACTION_STOP -> {
                removeOverlayView()
                stopSelf()
                return START_NOT_STICKY
            }
        }
        return START_STICKY
    }

    private fun registerTelephonyListener() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) != PackageManager.PERMISSION_GRANTED) {
            Log.w(TAG, "READ_PHONE_STATE not granted; relying on PhoneStateReceiver")
            return
        }

        val tm = getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val cb = object : TelephonyCallback(), TelephonyCallback.CallStateListener {
                    override fun onCallStateChanged(state: Int) {
                        handleInternalCallState(state, null)
                    }
                }
                telephonyCallback = cb
                tm.registerTelephonyCallback(backgroundExecutor, cb)
            } else {
                @Suppress("DEPRECATION")
                val listener = object : PhoneStateListener() {
                    @Deprecated("Deprecated in Java")
                    override fun onCallStateChanged(state: Int, phoneNumber: String?) {
                        handleInternalCallState(state, phoneNumber)
                    }
                }
                legacyPhoneStateListener = listener
                @Suppress("DEPRECATION")
                tm.listen(listener, PhoneStateListener.LISTEN_CALL_STATE)
            }
            Log.i(TAG, "TelephonyListener registered in CampusPilotOverlayService")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to register TelephonyListener: ${e.message}", e)
        }
    }

    private fun unregisterTelephonyListener() {
        val tm = getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                telephonyCallback?.let { tm.unregisterTelephonyCallback(it) }
            } else {
                legacyPhoneStateListener?.let {
                    @Suppress("DEPRECATION")
                    tm.listen(it, PhoneStateListener.LISTEN_NONE)
                }
            }
        } catch (_: Exception) {}
        telephonyCallback = null
        legacyPhoneStateListener = null
    }

    private fun handleInternalCallState(state: Int, incomingNumber: String?) {
        mainHandler.post {
            if (!isUserLoggedIn(this)) return@post
            val canDraw = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(this)
            if (!canDraw) return@post

            when (state) {
                TelephonyManager.CALL_STATE_RINGING -> {
                    lastTelephonyState = TelephonyManager.CALL_STATE_RINGING
                    val phone = incomingNumber?.takeIf { it.isNotBlank() }
                        ?: com.matisaar.campuspilotcrm.dialer.PhoneStateReceiver.getLastIncoming()
                        ?: ""
                    handleShowAction(phone, "incoming", null, null, null, null)
                }
                TelephonyManager.CALL_STATE_OFFHOOK -> {
                    if (lastTelephonyState == TelephonyManager.CALL_STATE_RINGING) {
                        handleUpdateStateAction("ongoing")
                    } else if (lastTelephonyState == TelephonyManager.CALL_STATE_IDLE || currentCallState == "ended" || currentCallState == "idle") {
                        val phone = getBestOutgoingNumber(this)
                        handleShowAction(phone, "outgoing", null, null, null, null)
                    }
                    lastTelephonyState = TelephonyManager.CALL_STATE_OFFHOOK
                }
                TelephonyManager.CALL_STATE_IDLE -> {
                    if (lastTelephonyState != TelephonyManager.CALL_STATE_IDLE && isViewAttached) {
                        handleUpdateStateAction("ended")
                    }
                    lastTelephonyState = TelephonyManager.CALL_STATE_IDLE
                    clearLastKnownNumber()
                }
            }
        }
    }

    private fun registerCallLogObserver() {
        if (callLogObserver != null) return
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) return

        try {
            val observer = object : ContentObserver(mainHandler) {
                override fun onChange(selfChange: Boolean, uri: Uri?) {
                    super.onChange(selfChange, uri)
                    if (currentPhone.isBlank() && isViewAttached) {
                        backgroundExecutor.execute {
                            val num = if (currentCallType.equals("incoming", ignoreCase = true)) {
                                queryLatestIncomingCallLog(applicationContext)
                            } else {
                                queryLatestOutgoingCallLog(applicationContext)
                            }
                            if (!num.isNullOrBlank()) {
                                mainHandler.post {
                                    if (currentPhone.isBlank() && isViewAttached) {
                                        Log.i(TAG, "ContentObserver detected number: $num")
                                        currentPhone = num
                                        if (!currentCallType.equals("incoming", ignoreCase = true)) {
                                            setLastKnownNumber(num)
                                        }
                                        updateOverlayUI()
                                    }
                                }
                            }
                        }
                    }
                }
            }
            contentResolver.registerContentObserver(CallLog.Calls.CONTENT_URI, true, observer)
            callLogObserver = observer
        } catch (e: Exception) {
            Log.w(TAG, "Failed to register CallLog ContentObserver: ${e.message}")
        }
    }

    private fun unregisterCallLogObserver() {
        callLogObserver?.let {
            try {
                contentResolver.unregisterContentObserver(it)
            } catch (_: Exception) {}
        }
        callLogObserver = null
    }

    private fun setCallStateOngoing() {
        currentCallState = "ongoing"
        updateStatusBadge()
    }

    private fun setCallStateEnded() {
        currentCallState = "ended"
        updateStatusBadge()

        val sessionId = currentCallSessionId
        if (currentPhone.isBlank() && isViewAttached && !isDismissedForCurrentSession) {
            val delays = longArrayOf(150L, 500L, 1200L, 2500L)
            for (delay in delays) {
                mainHandler.postDelayed({
                    if (currentPhone.isBlank() && isViewAttached && !isDismissedForCurrentSession && currentCallSessionId == sessionId) {
                        backgroundExecutor.execute {
                            val num = if (currentCallType.equals("incoming", ignoreCase = true)) {
                                queryLatestIncomingCallLog(applicationContext, 30_000L)
                            } else {
                                queryLatestOutgoingCallLog(applicationContext, 30_000L)
                            }
                            if (!num.isNullOrBlank()) {
                                mainHandler.post {
                                    if (currentPhone.isBlank() && isViewAttached && !isDismissedForCurrentSession && currentCallSessionId == sessionId) {
                                        Log.i(TAG, "Resolved number after call end: $num")
                                        currentPhone = num
                                        if (!currentCallType.equals("incoming", ignoreCase = true)) {
                                            setLastKnownNumber(num)
                                        }
                                        updateOverlayUI()
                                    }
                                }
                            }
                        }
                    }
                }, delay)
            }
        }
    }

    private fun startOutgoingNumberDetection() {
        val delays = longArrayOf(300L, 800L, 1800L, 3500L)
        val sessionId = currentCallSessionId
        for (delay in delays) {
            mainHandler.postDelayed({
                if (currentPhone.isBlank() && isViewAttached && !isDismissedForCurrentSession && currentCallSessionId == sessionId) {
                    backgroundExecutor.execute {
                        val num = queryLatestOutgoingCallLog(applicationContext, 15_000L)
                        if (!num.isNullOrBlank()) {
                            mainHandler.post {
                                if (currentPhone.isBlank() && isViewAttached && !isDismissedForCurrentSession && currentCallSessionId == sessionId) {
                                    Log.i(TAG, "Outgoing number detected: $num")
                                    currentPhone = num
                                    setLastKnownNumber(num)
                                    updateOverlayUI()
                                }
                            }
                        }
                    }
                }
            }, delay)
        }
    }

    private fun startIncomingNumberDetection() {
        val delays = longArrayOf(300L, 800L, 1800L, 3500L)
        val sessionId = currentCallSessionId
        for (delay in delays) {
            mainHandler.postDelayed({
                if (currentPhone.isBlank() && isViewAttached && !isDismissedForCurrentSession && currentCallSessionId == sessionId) {
                    backgroundExecutor.execute {
                        val num = queryLatestIncomingCallLog(applicationContext, 15_000L)
                        if (!num.isNullOrBlank()) {
                            mainHandler.post {
                                if (currentPhone.isBlank() && isViewAttached && !isDismissedForCurrentSession && currentCallSessionId == sessionId) {
                                    Log.i(TAG, "Incoming number detected: $num")
                                    currentPhone = num
                                    updateOverlayUI()
                                }
                            }
                        }
                    }
                }
            }, delay)
        }
    }

    private fun displayOverlay() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
            Log.w(TAG, "SYSTEM_ALERT_WINDOW permission not granted; cannot display overlay")
            return
        }

        if (!isUserLoggedIn(this)) {
            Log.i(TAG, "User not logged in; skipping overlay display")
            return
        }

        // GUARD: If user dismissed the overlay for this session, never attach a new view
        if (isDismissedForCurrentSession) {
            Log.i(TAG, "displayOverlay: suppressed because session $currentCallSessionId is dismissed")
            return
        }

        if (isViewAttached && overlayView != null) {
            updateStatusBadge()
            updateOverlayUI()
            return
        }

        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        val view = buildCardView()
        overlayView = view

        val layoutType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        // IMPORTANT: Start with FLAG_NOT_FOCUSABLE so the dialer / in-call screen retains full key focus.
        val flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
            WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN

        val screenWidth = resources.displayMetrics.widthPixels
        val cardWidth = minOf(screenWidth - dpToPx(24), dpToPx(360))

        val params = WindowManager.LayoutParams(
            cardWidth,
            WindowManager.LayoutParams.WRAP_CONTENT,
            layoutType,
            flags,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (screenWidth - cardWidth) / 2
            y = dpToPx(80)
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
        }

        currentParams = params

        try {
            if (view.parent != null) {
                try {
                    windowManager?.removeViewImmediate(view)
                } catch (_: Exception) {}
            }
            windowManager?.addView(view, params)
            isViewAttached = true
            updateOverlayUI()
        } catch (e: Exception) {
            Log.e(TAG, "Failed to add overlay view: ${e.message}", e)
            isViewAttached = false
            overlayView = null
        }
    }

    private fun buildCardView(): View {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = createCardDrawable()
            elevation = dpToPx(14).toFloat()
            setPadding(dpToPx(16), dpToPx(14), dpToPx(16), dpToPx(16))
        }

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dpToPx(10))
        }

        val titleLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1.0f)
        }

        val appTitle = TextView(this).apply {
            text = "LeadNest"
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#596AF0"))
        }

        val badge = TextView(this).apply {
            text = getCallBadgeText()
            textSize = 11f
            setTextColor(Color.parseColor("#858A98"))
            setPadding(0, dpToPx(2), 0, 0)
        }
        statusBadge = badge

        titleLayout.addView(appTitle)
        titleLayout.addView(badge)

        val headerButtons = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val minimizeBtn = TextView(this).apply {
            text = "—"
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#858A98"))
            setPadding(dpToPx(8), dpToPx(4), dpToPx(8), dpToPx(8))
            setOnClickListener {
                toggleMinimize()
            }
        }
        minimizeButtonRef = minimizeBtn

        val closeButton = TextView(this).apply {
            text = "✕"
            textSize = 17f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#858A98"))
            setPadding(dpToPx(8), dpToPx(4), dpToPx(6), dpToPx(8))
            setOnClickListener {
                isDismissedForCurrentSession = true
                Log.i(TAG, "Overlay cross button tapped: session $currentCallSessionId dismissed by user")
                removeOverlayView()
            }
        }

        headerButtons.addView(minimizeBtn)
        headerButtons.addView(closeButton)

        header.addView(titleLayout)
        header.addView(headerButtons)

        setupDragListener(header)
        setupDragListener(root)
        root.addView(header)

        val divider = View(this).apply {
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dpToPx(1)).apply {
                bottomMargin = dpToPx(12)
            }
            setBackgroundColor(Color.parseColor("#EEF0F2"))
        }
        dividerView = divider
        root.addView(divider)

        val progress = ProgressBar(this).apply {
            isIndeterminate = true
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(dpToPx(32), dpToPx(32)).apply {
                gravity = Gravity.CENTER_HORIZONTAL
                bottomMargin = dpToPx(8)
            }
        }
        loadingProgressBar = progress
        root.addView(progress)

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
        }
        contentContainer = container
        root.addView(container)

        return root
    }

    private fun setupDragListener(dragView: View) {
        var initialX = 0
        var initialY = 0
        var initialTouchX = 0f
        var initialTouchY = 0f
        var isDragging = false
        val touchSlop = dpToPx(6)

        dragView.setOnTouchListener { _, event ->
            val params = currentParams ?: return@setOnTouchListener false
            if (!isViewAttached || overlayView == null) return@setOnTouchListener false
            val wm = windowManager ?: return@setOnTouchListener false
            val screenWidth = resources.displayMetrics.widthPixels
            val screenHeight = resources.displayMetrics.heightPixels

            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    initialTouchX = event.rawX
                    initialTouchY = event.rawY
                    isDragging = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - initialTouchX).toInt()
                    val dy = (event.rawY - initialTouchY).toInt()
                    if (Math.hypot(dx.toDouble(), dy.toDouble()) > touchSlop) {
                        isDragging = true
                    }
                    if (isDragging) {
                        params.x = initialX + dx
                        params.y = initialY + dy
                        val cardWidth = params.width
                        val cardHeight = overlayView?.height ?: dpToPx(160)
                        params.x = maxOf(dpToPx(4), minOf(params.x, screenWidth - cardWidth - dpToPx(4)))
                        params.y = maxOf(dpToPx(24), minOf(params.y, screenHeight - cardHeight - dpToPx(32)))
                        try {
                            wm.updateViewLayout(overlayView, params)
                        } catch (e: Exception) {
                            Log.w(TAG, "Failed to update layout during drag: ${e.message}")
                        }
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (!isDragging && isMinimized) {
                        toggleMinimize()
                    }
                    true
                }
                else -> false
            }
        }
    }

    private fun toggleMinimize() {
        isMinimized = !isMinimized
        val view = overlayView ?: return
        val params = currentParams ?: return
        val wm = windowManager ?: return

        val screenWidth = resources.displayMetrics.widthPixels
        if (isMinimized) {
            contentContainer?.visibility = View.GONE
            loadingProgressBar?.visibility = View.GONE
            dividerView?.visibility = View.GONE
            minimizeButtonRef?.text = "▢"
            params.width = minOf(screenWidth - dpToPx(48), dpToPx(280))
        } else {
            contentContainer?.visibility = View.VISIBLE
            dividerView?.visibility = View.VISIBLE
            minimizeButtonRef?.text = "—"
            params.width = minOf(screenWidth - dpToPx(24), dpToPx(360))
        }
        try {
            wm.updateViewLayout(view, params)
        } catch (_: Exception) {}
    }

    private fun updateStatusBadge() {
        mainHandler.post {
            statusBadge?.text = getCallBadgeText()
            when (currentCallState.lowercase()) {
                "ongoing" -> statusBadge?.setTextColor(Color.parseColor("#10B981"))
                "ringing" -> statusBadge?.setTextColor(Color.parseColor("#3B82F6"))
                "dialing", "calling" -> statusBadge?.setTextColor(Color.parseColor("#F59E0B"))
                "ended" -> statusBadge?.setTextColor(Color.parseColor("#64748B"))
                else -> statusBadge?.setTextColor(Color.parseColor("#858A98"))
            }
        }
    }

    private fun getCallBadgeText(): String {
        val typeLabel = if (currentCallType.equals("outgoing", ignoreCase = true)) "Outgoing" else "Incoming"
        val stateLabel = when (currentCallState.lowercase()) {
            "ringing" -> "Ringing..."
            "dialing", "calling" -> "Calling..."
            "ongoing" -> "Call Active"
            "ended" -> "Call Ended"
            else -> "Call"
        }
        return "$typeLabel • $stateLabel"
    }

    private fun updateOverlayUI() {
        val container = contentContainer ?: return
        if (!isViewAttached) return

        saveDraftsFromContainer(container)

        if (!matchedLeadName.isNullOrBlank()) {
            container.removeAllViews()
            renderMatchedLeadView(container, matchedLeadName!!, currentPhone, matchedLeadId.orEmpty())

            if (matchedLeadEmail.isNullOrBlank() || matchedLeadStatus.isNullOrBlank() || matchedLeadProgram.isNullOrBlank()) {
                val idToFetch = matchedLeadId.orEmpty()
                val phoneToFetch = currentPhone
                val sessionId = currentCallSessionId
                backgroundExecutor.execute {
                    val details = if (idToFetch.isNotBlank()) {
                        fetchLeadDetailsById(idToFetch)
                    } else if (phoneToFetch.isNotBlank()) {
                        val r = queryLeadByPhone(phoneToFetch)
                        if (r != null) Triple(r.email, r.status, r.program) else null
                    } else null

                    if (details != null) {
                        mainHandler.post {
                            if (!isViewAttached || contentContainer == null || isDismissedForCurrentSession || currentCallSessionId != sessionId) return@post
                            var changed = false
                            if (matchedLeadEmail.isNullOrBlank() && details.first.isNotBlank()) {
                                matchedLeadEmail = details.first
                                changed = true
                            }
                            if (matchedLeadStatus.isNullOrBlank() && details.second.isNotBlank()) {
                                matchedLeadStatus = details.second
                                changed = true
                            }
                            if (matchedLeadProgram.isNullOrBlank() && details.third.isNotBlank()) {
                                matchedLeadProgram = details.third
                                changed = true
                            }
                            if (changed && contentContainer != null) {
                                contentContainer?.removeAllViews()
                                renderMatchedLeadView(contentContainer!!, matchedLeadName!!, currentPhone, matchedLeadId.orEmpty())
                            }
                        }
                    }
                }
            }
            return
        }

        if (currentPhone.isBlank()) {
            container.removeAllViews()
            renderDetectingCallerCard(container)
            return
        }

        // Fast path: check memory cache first (0ms instantaneous display)
        val cached = getCachedLead(currentPhone)
        if (cached != null) {
            matchedLeadName = cached.name
            matchedLeadId = cached.id
            matchedLeadEmail = cached.email
            matchedLeadStatus = cached.status
            matchedLeadProgram = cached.program
            container.removeAllViews()
            renderMatchedLeadView(container, cached.name, currentPhone, cached.id)
            return
        }

        // Instant caller preview (Truecaller style: number + status + quick actions rendered immediately)
        container.removeAllViews()
        renderInstantCallerCard(container, currentPhone)

        val phoneToSearch = currentPhone
        val sessionId = currentCallSessionId
        backgroundExecutor.execute {
            val lead = queryLeadByPhone(phoneToSearch)
            mainHandler.post {
                if (!isViewAttached || contentContainer == null || isDismissedForCurrentSession || currentCallSessionId != sessionId) return@post

                val cleanSearch = phoneToSearch.replace(Regex("[^0-9]"), "")
                val cleanCurrent = currentPhone.replace(Regex("[^0-9]"), "")
                if (cleanSearch.takeLast(10) != cleanCurrent.takeLast(10)) {
                    return@post
                }

                contentContainer?.removeAllViews()
                if (lead != null) {
                    putCachedLead(phoneToSearch, lead)
                    matchedLeadName = lead.name
                    matchedLeadId = lead.id
                    matchedLeadEmail = lead.email
                    matchedLeadStatus = lead.status
                    matchedLeadProgram = lead.program
                    renderMatchedLeadView(contentContainer!!, lead.name, lead.phone, lead.id)
                } else {
                    renderNewLeadForm(contentContainer!!, currentPhone)
                }
            }
        }
    }

    private fun saveDraftsFromContainer(container: LinearLayout) {
        for (i in 0 until container.childCount) {
            val child = container.getChildAt(i)
            if (child is EditText) {
                when (child.hint?.toString()) {
                    "Student Name *", "Lead Name *" -> currentNameDraft = child.text.toString()
                }
            }
        }
    }

    // =========================================================================
    // INSTANT CALLER PREVIEW CARDS (TRUECALLER STYLE)
    // =========================================================================
    private fun renderInstantCallerCard(
        container: LinearLayout,
        phone: String,
    ) {
        val phoneHeading = TextView(this).apply {
            text = formatPhoneNumber(phone)
            textSize = 20f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#1E293B"))
        }

        val searchRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dpToPx(4), 0, dpToPx(12))
        }

        val searchSpinner = ProgressBar(this).apply {
            isIndeterminate = true
            layoutParams = LinearLayout.LayoutParams(dpToPx(14), dpToPx(14)).apply {
                marginEnd = dpToPx(6)
            }
        }

        val searchStatus = TextView(this).apply {
            text = "Checking LeadNest CRM..."
            textSize = 12.5f
            setTextColor(Color.parseColor("#64748B"))
        }

        searchRow.addView(searchSpinner)
        searchRow.addView(searchStatus)

        container.addView(phoneHeading)
        container.addView(searchRow)

        val actionsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
        }

        val quickAddBtn = createActionButton("Quick Save", "#596AF0", "#FFFFFF") {
            container.removeAllViews()
            renderNewLeadForm(container, phone)
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dpToPx(42), 1.0f).apply {
                marginEnd = dpToPx(6)
            }
        }

        val whatsappBtn = createIconButton(
            android.R.drawable.stat_notify_chat,
            "#E9F8F1",
            "#25D366",
        ) {
            launchMainActivity(
                route = "WhatsAppSend",
                phone = phone,
            )
            removeOverlayView()
            stopSelf()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(dpToPx(44), dpToPx(42))
        }

        actionsRow.addView(quickAddBtn)
        actionsRow.addView(whatsappBtn)
        container.addView(actionsRow)
    }

    private fun renderDetectingCallerCard(container: LinearLayout) {
        val heading = TextView(this).apply {
            text = if (currentCallType.equals("outgoing", ignoreCase = true)) "Outgoing Call..." else "Incoming Call..."
            textSize = 18f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#1E293B"))
        }

        val detectingRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dpToPx(4), 0, dpToPx(12))
        }

        val spinner = ProgressBar(this).apply {
            isIndeterminate = true
            layoutParams = LinearLayout.LayoutParams(dpToPx(14), dpToPx(14)).apply {
                marginEnd = dpToPx(6)
            }
        }

        val statusText = TextView(this).apply {
            text = "Detecting phone number..."
            textSize = 12.5f
            setTextColor(Color.parseColor("#64748B"))
        }

        detectingRow.addView(spinner)
        detectingRow.addView(statusText)

        container.addView(heading)
        container.addView(detectingRow)
    }

    private fun formatPhoneNumber(raw: String): String {
        val clean = raw.trim()
        val digits = clean.replace(Regex("[^0-9]"), "")
        return if (digits.length == 10) {
            "+91 ${digits.substring(0, 5)} ${digits.substring(5)}"
        } else if (digits.length == 12 && digits.startsWith("91")) {
            "+91 ${digits.substring(2, 7)} ${digits.substring(7)}"
        } else {
            clean.ifBlank { "Unknown" }
        }
    }

    // =========================================================================
    // STATE 1: MATCHED LEAD VIEW
    // =========================================================================
    private fun renderMatchedLeadView(
        container: LinearLayout,
        leadName: String,
        phone: String,
        leadId: String,
    ) {
        val nameView = TextView(this).apply {
            text = leadName
            textSize = 18f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#252A3A"))
        }

        val phoneView = TextView(this).apply {
            text = phone.ifBlank { "No number" }
            textSize = 14f
            setTextColor(Color.parseColor("#858A98"))
            setPadding(0, dpToPx(2), 0, dpToPx(10))
        }

        container.addView(nameView)
        container.addView(phoneView)

        // Email Row
        val emailLabel = TextView(this).apply {
            text = "EMAIL"
            textSize = 10f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#9298A7"))
            setPadding(0, dpToPx(4), 0, 0)
        }
        val emailValue = TextView(this).apply {
            text = matchedLeadEmail?.ifBlank { "-" } ?: "-"
            textSize = 13f
            setTextColor(Color.parseColor("#252A3A"))
            setPadding(0, dpToPx(2), 0, dpToPx(6))
        }
        container.addView(emailLabel)
        container.addView(emailValue)

        // Status Row
        val statusLabel = TextView(this).apply {
            text = "STATUS"
            textSize = 10f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#9298A7"))
            setPadding(0, dpToPx(2), 0, 0)
        }
        val statusValue = TextView(this).apply {
            text = matchedLeadStatus?.ifBlank { "-" } ?: "-"
            textSize = 13f
            setTextColor(Color.parseColor("#252A3A"))
            setPadding(0, dpToPx(2), 0, dpToPx(12))
        }
        container.addView(statusLabel)
        container.addView(statusValue)

        if (!matchedLeadProgram.isNullOrBlank()) {
            val programLabel = TextView(this).apply {
                text = "PROGRAM"
                textSize = 10f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(Color.parseColor("#9298A7"))
                setPadding(0, dpToPx(2), 0, 0)
            }
            val programValue = TextView(this).apply {
                text = matchedLeadProgram
                textSize = 13f
                setTextColor(Color.parseColor("#252A3A"))
                setPadding(0, dpToPx(2), 0, dpToPx(6))
            }
            container.addView(programLabel)
            container.addView(programValue)
        }

        val iconsDivider = View(this).apply {
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dpToPx(1)).apply {
                bottomMargin = dpToPx(10)
            }
            setBackgroundColor(Color.parseColor("#EEF0F2"))
        }
        container.addView(iconsDivider)

        val iconsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
            background = createIconsRowDrawable()
            setPadding(dpToPx(4), dpToPx(4), dpToPx(4), dpToPx(4))
        }

        val editIcon = createIconButton(
            android.R.drawable.ic_menu_edit,
            "#F1F5F9",
            "#596AF0",
        ) {
            launchMainActivity(
                route = "EditLead",
                leadId = leadId,
                phone = phone,
            )
            removeOverlayView()
            stopSelf()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dpToPx(44), 1.0f).apply {
                marginEnd = dpToPx(4)
            }
        }

        val detailsIcon = createIconButton(
            android.R.drawable.ic_menu_view,
            "#F1F5F9",
            "#596AF0",
        ) {
            launchMainActivity(
                route = "LeadDetails",
                leadId = leadId,
                phone = phone,
            )
            removeOverlayView()
            stopSelf()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dpToPx(44), 1.0f).apply {
                marginEnd = dpToPx(4)
            }
        }

        val activityIcon = createIconButton(
            android.R.drawable.ic_menu_agenda,
            "#F1F5F9",
            "#596AF0",
        ) {
            launchMainActivity(
                route = "Activities",
                leadId = leadId,
                phone = phone,
            )
            removeOverlayView()
            stopSelf()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dpToPx(44), 1.0f).apply {
                marginEnd = dpToPx(4)
            }
        }

        val whatsappIcon = createIconButton(
            android.R.drawable.stat_notify_chat,
            "#E9F8F1",
            "#25D366",
        ) {
            launchMainActivity(
                route = "WhatsAppSend",
                leadId = leadId,
                phone = phone,
            )
            removeOverlayView()
            stopSelf()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dpToPx(44), 1.0f)
        }

        iconsRow.addView(editIcon)
        iconsRow.addView(detailsIcon)
        iconsRow.addView(activityIcon)
        iconsRow.addView(whatsappIcon)

        container.addView(iconsRow)
    }

    // =========================================================================
    // STATE 2: NEW LEAD FORM VIEW
    // =========================================================================
    private fun renderNewLeadForm(container: LinearLayout, detectedPhone: String) {
        val promptText = TextView(this).apply {
            text = "New Caller"
            textSize = 16f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#252A3A"))
        }
        container.addView(promptText)

        val phoneToDisplay = detectedPhone.ifBlank { currentPhone }
        val phoneDisplay = TextView(this).apply {
            text = if (phoneToDisplay.isNotBlank()) "Phone: $phoneToDisplay" else "Phone: Detecting..."
            textSize = 14f
            typeface = if (phoneToDisplay.isNotBlank()) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
            setTextColor(if (phoneToDisplay.isNotBlank()) Color.parseColor("#374151") else Color.parseColor("#858A98"))
            setPadding(0, dpToPx(2), 0, dpToPx(10))
        }
        container.addView(phoneDisplay)

        val nameInput = EditText(this).apply {
            hint = "Student Name *"
            textSize = 14f
            setTextColor(Color.parseColor("#252A3A"))
            setHintTextColor(Color.parseColor("#A0A9AE"))
            background = createInputDrawable()
            setPadding(dpToPx(12), dpToPx(10), dpToPx(12), dpToPx(10))
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_WORDS
            if (currentNameDraft.isNotBlank()) {
                setText(currentNameDraft)
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply {
                bottomMargin = dpToPx(8)
            }
            setupFocusListener(this)
        }
        container.addView(nameInput)

        // -----------------------------------------------------------------
        // Program Dropdown (replaces Email)
        // -----------------------------------------------------------------
        val dropdownWrapper = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply {
                bottomMargin = dpToPx(12)
            }
        }

        val selectorBox = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = createInputDrawable()
            setPadding(dpToPx(12), dpToPx(11), dpToPx(12), dpToPx(11))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                dpToPx(44),
            )
        }

        val selectorText = TextView(this).apply {
            textSize = 14f
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1.0f)
            when {
                !selectedProgramName.isNullOrBlank() -> {
                    text = selectedProgramName
                    setTextColor(Color.parseColor("#252A3A"))
                }
                isLoadingPrograms -> {
                    text = "Loading programs..."
                    setTextColor(Color.parseColor("#9CA3AF"))
                }
                programLoadError != null -> {
                    text = "Tap to retry loading programs"
                    setTextColor(Color.parseColor("#EF4444"))
                }
                else -> {
                    text = "Program *"
                    setTextColor(Color.parseColor("#A0A9AE"))
                }
            }
        }
        selectorBox.addView(selectorText)

        val selectorArrow = TextView(this).apply {
            text = if (isProgramDropdownOpen) "▲" else "▼"
            textSize = 11f
            setTextColor(Color.parseColor("#858A98"))
            setPadding(dpToPx(4), 0, dpToPx(2), 0)
        }
        selectorBox.addView(selectorArrow)

        dropdownWrapper.addView(selectorBox)

        val dropdownListContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = createDropdownContainerDrawable()
            elevation = dpToPx(4).toFloat()
            visibility = if (isProgramDropdownOpen) View.VISIBLE else View.GONE
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply {
                topMargin = dpToPx(4)
            }
        }
        dropdownWrapper.addView(dropdownListContainer)
        container.addView(dropdownWrapper)

        fun filterProgramListItems(query: String) {
            val itemsContainer = dropdownListContainer.findViewWithTag<LinearLayout>("program_items_container") ?: return
            itemsContainer.removeAllViews()
            val programs = cachedPrograms ?: return
            val filtered = if (query.isBlank()) programs else programs.filter { it.name.lowercase().contains(query) }
            if (filtered.isEmpty()) {
                val noMatch = TextView(this).apply {
                    text = "No matching programs"
                    textSize = 13f
                    setTextColor(Color.parseColor("#858A98"))
                    setPadding(dpToPx(12), dpToPx(10), dpToPx(12), dpToPx(10))
                }
                itemsContainer.addView(noMatch)
                return
            }

            for (idx in filtered.indices) {
                val program = filtered[idx]
                val isSelected = program.id == selectedProgramId

                val itemRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(dpToPx(12), dpToPx(10), dpToPx(12), dpToPx(10))
                    setBackgroundColor(if (isSelected) Color.parseColor("#EEF2FF") else Color.TRANSPARENT)
                    setOnClickListener {
                        selectedProgramId = program.id
                        selectedProgramName = program.name
                        selectorText.text = program.name
                        selectorText.setTextColor(Color.parseColor("#252A3A"))
                        isProgramDropdownOpen = false
                        dropdownListContainer.visibility = View.GONE
                        selectorArrow.text = "▼"
                    }
                }

                val itemText = TextView(this).apply {
                    text = program.name
                    textSize = 13.5f
                    typeface = if (isSelected) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
                    setTextColor(if (isSelected) Color.parseColor("#596AF0") else Color.parseColor("#252A3A"))
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1.0f)
                }
                itemRow.addView(itemText)

                if (isSelected) {
                    val check = TextView(this).apply {
                        text = "✓"
                        textSize = 14f
                        typeface = Typeface.DEFAULT_BOLD
                        setTextColor(Color.parseColor("#596AF0"))
                    }
                    itemRow.addView(check)
                }

                itemsContainer.addView(itemRow)

                if (idx < filtered.size - 1) {
                    val sep = View(this).apply {
                        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dpToPx(1))
                        setBackgroundColor(Color.parseColor("#F1F5F9"))
                    }
                    itemsContainer.addView(sep)
                }
            }
        }

        fun updateDropdownOptions(filter: String) {
            dropdownListContainer.removeAllViews()

            if (isLoadingPrograms) {
                val loadingRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(dpToPx(12), dpToPx(12), dpToPx(12), dpToPx(12))
                }
                val spinner = ProgressBar(this).apply {
                    isIndeterminate = true
                    layoutParams = LinearLayout.LayoutParams(dpToPx(20), dpToPx(20)).apply {
                        marginEnd = dpToPx(10)
                    }
                }
                val lbl = TextView(this).apply {
                    text = "Loading programs..."
                    textSize = 13f
                    setTextColor(Color.parseColor("#858A98"))
                }
                loadingRow.addView(spinner)
                loadingRow.addView(lbl)
                dropdownListContainer.addView(loadingRow)
                return
            }

            if (programLoadError != null) {
                val errorRow = TextView(this).apply {
                    text = "${programLoadError} — Tap to retry"
                    textSize = 13f
                    setTextColor(Color.parseColor("#EF4444"))
                    setPadding(dpToPx(12), dpToPx(12), dpToPx(12), dpToPx(12))
                    setOnClickListener {
                        selectorText.text = "Loading programs..."
                        selectorText.setTextColor(Color.parseColor("#9CA3AF"))
                        fetchPrograms(forceRefresh = true) {
                            if (!isViewAttached || contentContainer == null) return@fetchPrograms
                            updateOverlayUI()
                        }
                    }
                }
                dropdownListContainer.addView(errorRow)
                return
            }

            val programs = cachedPrograms
            if (programs.isNullOrEmpty()) {
                val emptyRow = TextView(this).apply {
                    text = "No programs available"
                    textSize = 13f
                    setTextColor(Color.parseColor("#858A98"))
                    setPadding(dpToPx(12), dpToPx(12), dpToPx(12), dpToPx(12))
                }
                dropdownListContainer.addView(emptyRow)
                return
            }

            if (programs.size > 5) {
                val searchBox = EditText(this).apply {
                    hint = "Search programs..."
                    textSize = 13f
                    setTextColor(Color.parseColor("#252A3A"))
                    setHintTextColor(Color.parseColor("#9CA3AF"))
                    background = createSearchInputDrawable()
                    setPadding(dpToPx(10), dpToPx(8), dpToPx(10), dpToPx(8))
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                    ).apply {
                        setMargins(dpToPx(8), dpToPx(8), dpToPx(8), dpToPx(4))
                    }
                    if (filter.isNotBlank()) {
                        setText(filter)
                        setSelection(filter.length)
                    }
                    addTextChangedListener(object : TextWatcher {
                        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
                        override fun afterTextChanged(s: Editable?) {
                            val query = s?.toString().orEmpty().trim().lowercase()
                            filterProgramListItems(query)
                        }
                    })
                    setupFocusListener(this)
                }
                dropdownListContainer.addView(searchBox)
            }

            val scroll = ScrollView(this).apply {
                val maxHeight = if (programs.size > 4) dpToPx(160) else LinearLayout.LayoutParams.WRAP_CONTENT
                layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, maxHeight)
                isFillViewport = true
            }

            val itemsContainer = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                tag = "program_items_container"
            }

            scroll.addView(itemsContainer)
            dropdownListContainer.addView(scroll)
            filterProgramListItems(filter)
        }

        selectorBox.setOnClickListener {
            if (programLoadError != null) {
                selectorText.text = "Loading programs..."
                selectorText.setTextColor(Color.parseColor("#9CA3AF"))
                fetchPrograms(forceRefresh = true) {
                    if (!isViewAttached || contentContainer == null) return@fetchPrograms
                    updateOverlayUI()
                }
                return@setOnClickListener
            }

            if (isLoadingPrograms) {
                Toast.makeText(applicationContext, "Loading programs, please wait...", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }

            isProgramDropdownOpen = !isProgramDropdownOpen
            selectorArrow.text = if (isProgramDropdownOpen) "▲" else "▼"
            dropdownListContainer.visibility = if (isProgramDropdownOpen) View.VISIBLE else View.GONE
            if (isProgramDropdownOpen) {
                updateDropdownOptions("")
            }
        }

        nameInput.setOnFocusChangeListener { _, hasFocus ->
            if (hasFocus && isProgramDropdownOpen) {
                isProgramDropdownOpen = false
                dropdownListContainer.visibility = View.GONE
                selectorArrow.text = "▼"
            }
            val params = currentParams ?: return@setOnFocusChangeListener
            if (!isViewAttached || overlayView == null) return@setOnFocusChangeListener

            if (hasFocus) {
                params.flags = params.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE.inv()
            } else {
                params.flags = params.flags or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
            }
            try {
                windowManager?.updateViewLayout(overlayView, params)
            } catch (e: Exception) {
                Log.w(TAG, "Failed to update layout flags on focus change: ${e.message}")
            }
        }

        if (cachedPrograms == null && !isLoadingPrograms) {
            fetchPrograms {
                if (!isViewAttached || contentContainer == null) return@fetchPrograms
                if (!selectedProgramName.isNullOrBlank()) {
                    selectorText.text = selectedProgramName
                    selectorText.setTextColor(Color.parseColor("#252A3A"))
                } else if (programLoadError != null) {
                    selectorText.text = "Tap to retry loading programs"
                    selectorText.setTextColor(Color.parseColor("#EF4444"))
                } else {
                    selectorText.text = "Program *"
                    selectorText.setTextColor(Color.parseColor("#A0A9AE"))
                }
                if (isProgramDropdownOpen) {
                    updateDropdownOptions("")
                }
            }
        }

        val buttonsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
        }

        val registerLeadBtn = createActionButton("Quick Save", "#FFFFFF", "#000000") {
            if (isSubmittingLead) return@createActionButton

            val name = nameInput.text.toString().trim()
            val phone = detectedPhone.ifBlank { currentPhone.ifBlank { if (!currentCallType.equals("incoming", ignoreCase = true)) getBestOutgoingNumber(this) else "" } }
            val cleanPhone = phone.replace(Regex("[^0-9]"), "")

            if (cleanPhone.isBlank()) {
                Toast.makeText(applicationContext, "Detecting phone number... please wait a moment.", Toast.LENGTH_SHORT).show()
                return@createActionButton
            }

            if (cleanPhone.length < 10) {
                Toast.makeText(applicationContext, "Please enter a valid 10-digit mobile number", Toast.LENGTH_SHORT).show()
                return@createActionButton
            }

            if (name.isBlank()) {
                Toast.makeText(applicationContext, "Please enter student name", Toast.LENGTH_SHORT).show()
                nameInput.requestFocus()
                return@createActionButton
            }

            val programId = selectedProgramId
            if (programId == null || programId <= 0) {
                Toast.makeText(applicationContext, "Please select a program", Toast.LENGTH_SHORT).show()
                if (!isProgramDropdownOpen) {
                    isProgramDropdownOpen = true
                    selectorArrow.text = "▲"
                    dropdownListContainer.visibility = View.VISIBLE
                    updateDropdownOptions("")
                }
                return@createActionButton
            }

            isSubmittingLead = true
            loadingProgressBar?.visibility = View.VISIBLE

            backgroundExecutor.execute {
                val result = executeCreateLead(name, phone, programId)
                mainHandler.post {
                    isSubmittingLead = false
                    loadingProgressBar?.visibility = View.GONE
                    if (!isViewAttached || contentContainer == null) return@post

                    when (result) {
                        is CreateLeadResult.Success -> {
                            Toast.makeText(applicationContext, result.message, Toast.LENGTH_SHORT).show()
                            matchedLeadName = name
                            currentPhone = phone
                            matchedLeadId = result.leadId
                            currentNameDraft = ""
                            matchedLeadProgram = null
            selectedProgramId = null
                            selectedProgramName = null
                            isProgramDropdownOpen = false
                            contentContainer?.removeAllViews()
                            renderMatchedLeadView(contentContainer!!, name, phone, result.leadId.orEmpty())

                            // Notify React Native that this lead was created on the overlay
                            try {
                                val eventMap = Arguments.createMap().apply {
                                    putString("leadId", result.leadId ?: "")
                                    putString("phone", phone)
                                    putString("name", name)
                                }
                                sendEvent("lead-created-on-overlay", eventMap)
                            } catch (e: Exception) {
                                Log.w(TAG, "Failed to emit lead-created-on-overlay: ${e.message}")
                            }
                        }
                        is CreateLeadResult.Error -> {
                            Toast.makeText(applicationContext, result.message, Toast.LENGTH_LONG).show()
                        }
                    }
                }
            }
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dpToPx(44), 1.0f).apply {
                marginEnd = dpToPx(8)
            }
        }

        val addLeadBtn = createActionButton("Add Lead", "#596AF0", "#FFFFFF") {
            val name = nameInput.text.toString().trim()
            val phone = detectedPhone.ifBlank { currentPhone.ifBlank { if (!currentCallType.equals("incoming", ignoreCase = true)) getBestOutgoingNumber(this) else "" } }
            val programId = selectedProgramId

            launchMainActivity(
                route = "AddLead",
                phone = phone,
                name = name,
                programId = programId?.toString(),
                courseId = programId?.toString(),
            )
            removeOverlayView()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dpToPx(44), 1.0f)
        }

        buttonsRow.addView(registerLeadBtn)
        buttonsRow.addView(addLeadBtn)
        container.addView(buttonsRow)
    }

    // =========================================================================
    // FOCUS MANAGEMENT FOR SOFT KEYBOARD
    // =========================================================================
    private fun makeWindowFocusable(focusable: Boolean) {
        val params = currentParams ?: return
        val wm = windowManager ?: return
        val view = overlayView ?: return
        if (focusable) {
            params.flags = params.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE.inv()
        } else {
            params.flags = params.flags or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
        }
        try {
            wm.updateViewLayout(view, params)
        } catch (_: Exception) {}
    }

    private fun setupFocusListener(editText: EditText) {
        editText.setOnTouchListener { v, event ->
            if (event.action == MotionEvent.ACTION_DOWN) {
                makeWindowFocusable(true)
                v.requestFocus()
            }
            false
        }

        editText.setOnFocusChangeListener { _, hasFocus ->
            if (!hasFocus) {
                makeWindowFocusable(false)
            }
        }
    }

    // =========================================================================
    // NAVIGATION & EXTERNAL INTENTS
    // =========================================================================
    private fun launchMainActivity(
        route: String,
        leadId: String? = null,
        phone: String? = null,
        name: String? = null,
        email: String? = null,
        initialTab: String? = null,
        programId: String? = null,
        courseId: String? = null,
    ) {
        val intent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("overlay_action", route)
            if (!leadId.isNullOrBlank()) putExtra("leadId", leadId)
            if (!phone.isNullOrBlank()) putExtra("phone", phone)
            if (!name.isNullOrBlank()) putExtra("name", name)
            if (!email.isNullOrBlank()) putExtra("email", email)
            if (!initialTab.isNullOrBlank()) putExtra("initialTab", initialTab)
            if (!programId.isNullOrBlank()) putExtra("programId", programId)
            if (!courseId.isNullOrBlank()) putExtra("courseId", courseId)
            com.matisaar.campuspilotcrm.dialer.OverlayIntentAuth.sign(this@CampusPilotOverlayService, this)
        }
        try {
            startActivity(intent)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to start MainActivity: ${e.message}", e)
        }
    }

    // =========================================================================
    // API CALLS (LEAD MATCHING & QUICK SAVE)
    // =========================================================================
    private data class LeadResult(
        val id: String,
        val name: String,
        val phone: String,
        val email: String,
        val status: String,
        val program: String = "",
    )

    private fun fetchLeadDetailsById(leadId: String): Triple<String, String, String>? {
        if (leadId.isBlank()) return null
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val token = prefs.getString(PREF_ACCESS_TOKEN, "").orEmpty()
        val baseUrl = prefs.getString(PREF_API_URL, DEFAULT_API_URL).orEmpty().trimEnd('/')

        try {
            val detailUrl = "$baseUrl/Leads/GetLeadById/$leadId"
            val url = URL(detailUrl)
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 5000
                readTimeout = 5000
                if (token.isNotBlank()) {
                    setRequestProperty("Authorization", "Bearer $token")
                }
            }

            if (conn.responseCode in 200..299) {
                val responseStr = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                val root = JSONObject(responseStr)
                val data = root.optJSONObject("data") ?: root

                val email = data.optString("email", "")
                var status = data.optString("status", "")
                if (status.isBlank()) {
                    val journey = data.optJSONObject("leadJourney")
                    status = journey?.optString("leadStatusName", "") ?: ""
                }
                if (status.isBlank()) {
                    val journey = data.optJSONObject("leadJourney")
                    status = journey?.optString("status", "") ?: ""
                }
                if (status.isBlank()) {
                    status = data.optString("leadStatusName", "")
                }
                conn.disconnect()
                var program = data.optString("programName", "")
                if (program.isBlank()) {
                    program = data.optString("preferredProgramName", "")
                }
                if (program.isBlank()) {
                    val prefsArr = data.optJSONArray("preferences")
                    if (prefsArr != null && prefsArr.length() > 0) {
                        val prefObj = prefsArr.optJSONObject(0)
                        program = prefObj?.optString("programName", "") ?: ""
                        if (program.isBlank()) {
                            program = prefObj?.optString("courseName", "") ?: ""
                        }
                    }
                }
                if (program.isBlank()) {
                    program = data.optString("courseName", "")
                }
                return Triple(email, status, program)
            }
            conn.disconnect()
        } catch (e: Exception) {
            Log.w(TAG, "Lead detail query failed: ${e.message}")
        }
        return null
    }

    private fun queryLeadByPhone(phoneNumber: String): LeadResult? {
        val cleanNumber = phoneNumber.replace(Regex("[^0-9]"), "")
        if (cleanNumber.isBlank()) return null

        val searchNumber = if (cleanNumber.length >= 10) cleanNumber.takeLast(10) else cleanNumber

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val token = prefs.getString(PREF_ACCESS_TOKEN, "").orEmpty()
        val baseUrl = prefs.getString(PREF_API_URL, DEFAULT_API_URL).orEmpty().trimEnd('/')

        // STEP 1 — find the lead's ID by phone from the list endpoint
        var matchedId: String? = null
        var matchedName = ""
        var matchedPhone = ""
        var email = ""
        var status = ""
        var program = ""

        try {
            val listUrl = "$baseUrl/Leads/GetLeadsAssignedToUser?search=$searchNumber&pageNumber=1&pageSize=10"
            val url = URL(listUrl)
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 5000
                readTimeout = 5000
                if (token.isNotBlank()) {
                    setRequestProperty("Authorization", "Bearer $token")
                }
            }

            if (conn.responseCode in 200..299) {
                val responseStr = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                val root = JSONObject(responseStr)
                val dataObj = root.optJSONObject("data")
                val items: JSONArray? = dataObj?.optJSONArray("data")
                    ?: dataObj?.optJSONArray("items")
                    ?: root.optJSONArray("data")
                    ?: root.optJSONArray("items")

                if (items != null && items.length() > 0) {
                    for (i in 0 until items.length()) {
                        val item = items.getJSONObject(i)
                        val studentMobile = item.optString("studentMobile", "")
                        val cleanStudentMobile = studentMobile.replace(Regex("[^0-9]"), "")
                        val parentMobile = item.optString("parentMobile", "")
                        val cleanParentMobile = parentMobile.replace(Regex("[^0-9]"), "")

                        val matchStudent = cleanStudentMobile.isNotBlank() && (
                            cleanStudentMobile.endsWith(searchNumber) || searchNumber.endsWith(cleanStudentMobile)
                        )
                        val matchParent = cleanParentMobile.isNotBlank() && (
                            cleanParentMobile.endsWith(searchNumber) || searchNumber.endsWith(cleanParentMobile)
                        )

                        if (matchStudent || matchParent) {
                            matchedId = item.optString("id", "")
                            matchedName = item.optString("studentName", "Unknown Lead")
                            matchedPhone = if (matchStudent) studentMobile else parentMobile
                            val itemEmail = item.optString("email", "")
                            if (itemEmail.isNotBlank()) {
                                email = itemEmail
                            }
                            val itemStatus = item.optString("status", "").ifBlank {
                                item.optString("leadStatusName", "").ifBlank {
                                    item.optString("subStatus", "")
                                }
                            }
                            if (itemStatus.isNotBlank()) {
                                status = itemStatus
                            }
                            val itemProgram = item.optString("programName", "").ifBlank {
                                item.optString("preferredProgramName", "").ifBlank {
                                    item.optString("courseName", "")
                                }
                            }
                            if (itemProgram.isNotBlank()) {
                                program = itemProgram
                            }
                            break
                        }
                    }
                }
            }
            conn.disconnect()
        } catch (e: Exception) {
            Log.w(TAG, "Lead list query failed: ${e.message}")
        }

        // STEP 1.5 — Fallback: If not found in assigned leads, query the general filter endpoint
        if (matchedId.isNullOrBlank()) {
            try {
                val filterUrl = "$baseUrl/Leads/GetLeads/filter?Search=$searchNumber&PageNumber=1&PageSize=10"
                val url = URL(filterUrl)
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 5000
                    readTimeout = 5000
                    if (token.isNotBlank()) {
                        setRequestProperty("Authorization", "Bearer $token")
                    }
                }

                if (conn.responseCode in 200..299) {
                    val responseStr = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                    val root = JSONObject(responseStr)
                    val dataObj = root.optJSONObject("data")
                    val items: JSONArray? = dataObj?.optJSONArray("data")
                        ?: dataObj?.optJSONArray("items")
                        ?: root.optJSONArray("data")
                        ?: root.optJSONArray("items")

                    if (items != null && items.length() > 0) {
                        for (i in 0 until items.length()) {
                            val item = items.getJSONObject(i)
                            val studentMobile = item.optString("studentMobile", "")
                            val cleanStudentMobile = studentMobile.replace(Regex("[^0-9]"), "")
                            val parentMobile = item.optString("parentMobile", "")
                            val cleanParentMobile = parentMobile.replace(Regex("[^0-9]"), "")

                            val matchStudent = cleanStudentMobile.isNotBlank() && (
                                cleanStudentMobile.endsWith(searchNumber) || searchNumber.endsWith(cleanStudentMobile)
                            )
                            val matchParent = cleanParentMobile.isNotBlank() && (
                                cleanParentMobile.endsWith(searchNumber) || searchNumber.endsWith(cleanParentMobile)
                            )

                            if (matchStudent || matchParent) {
                                matchedId = item.optString("id", "")
                                matchedName = item.optString("studentName", "Unknown Lead")
                                matchedPhone = if (matchStudent) studentMobile else parentMobile
                                val itemEmail = item.optString("email", "")
                                if (itemEmail.isNotBlank()) {
                                    email = itemEmail
                                }
                                val itemStatus = item.optString("status", "").ifBlank {
                                    item.optString("leadStatusName", "").ifBlank {
                                        item.optString("subStatus", "")
                                    }
                                }
                                if (itemStatus.isNotBlank()) {
                                    status = itemStatus
                                }
                                val itemProgram = item.optString("programName", "").ifBlank {
                                    item.optString("preferredProgramName", "").ifBlank {
                                        item.optString("courseName", "")
                                    }
                                }
                                if (itemProgram.isNotBlank()) {
                                    program = itemProgram
                                }
                                break
                            }
                        }
                    }
                }
                conn.disconnect()
            } catch (e: Exception) {
                Log.w(TAG, "Lead filter query failed: ${e.message}")
            }
        }

        if (matchedId.isNullOrBlank()) return null

        // STEP 2 — fetch full lead details (GetLeadById) if email or status is blank
        if (email.isBlank() || status.isBlank() || program.isBlank()) {
            val details = fetchLeadDetailsById(matchedId)
            if (details != null) {
                if (email.isBlank()) email = details.first
                if (status.isBlank()) status = details.second
                if (program.isBlank()) program = details.third
            }
        }

        return LeadResult(
            id = matchedId,
            name = matchedName,
            phone = matchedPhone.ifBlank { phoneNumber },
            email = email,
            status = status,
            program = program,
        )
    }

    sealed class CreateLeadResult {
        data class Success(val leadId: String?, val message: String) : CreateLeadResult()
        data class Error(val message: String, val isAuthExpired: Boolean = false) : CreateLeadResult()
    }

    private fun fetchPrograms(forceRefresh: Boolean = false, onLoaded: (() -> Unit)? = null) {
        if (!forceRefresh && cachedPrograms != null && cachedPrograms!!.isNotEmpty()) {
            onLoaded?.invoke()
            return
        }

        if (isLoadingPrograms) return
        isLoadingPrograms = true
        programLoadError = null

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val token = prefs.getString(PREF_ACCESS_TOKEN, "").orEmpty()
        val baseUrl = prefs.getString(PREF_API_URL, DEFAULT_API_URL).orEmpty().trimEnd('/')

        backgroundExecutor.execute {
            var conn: HttpURLConnection? = null
            try {
                val url = URL("$baseUrl/Dropdown/GetMultiple?keys=Program,course,LeadStatus,SubStatus")
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8000
                    readTimeout = 8000
                    setRequestProperty("Accept", "application/json")
                    if (token.isNotBlank()) {
                        setRequestProperty("Authorization", "Bearer $token")
                    }
                }

                val code = conn.responseCode
                if (code in 200..299) {
                    val responseStr = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                    val root = JSONObject(responseStr)
                    val programObj = root.optJSONObject("Program") ?: root.optJSONObject("program") ?: root.optJSONObject("Course") ?: root.optJSONObject("course") ?: root
                        ?: root.optJSONObject("Course")
                        ?: root

                    val dataArray = programObj.optJSONArray("data")
                        ?: root.optJSONArray("data")

                    val list = mutableListOf<ProgramOption>()
                    if (dataArray != null) {
                        for (i in 0 until dataArray.length()) {
                            val item = dataArray.optJSONObject(i) ?: continue
                            val id = item.optInt("id", item.optInt("programId", item.optInt("courseId", item.optString("id", "0").toIntOrNull() ?: 0)))
                            val name = item.optString("name", item.optString("programName", item.optString("courseName", ""))).trim()
                            if (id > 0 && name.isNotBlank()) {
                                list.add(ProgramOption(id, name))
                            }
                        }
                    }
                    cachedPrograms = list
                    programLoadError = null

                    // Background fetch first elements of status and sub-status arrays
                    fetchStatusAndSubStatusInBackground(baseUrl, token, root)
                } else if (code == 401) {
                    programLoadError = "Session expired. Please open the app."
                } else {
                    programLoadError = "Failed to load programs (HTTP $code)"
                }
            } catch (e: Exception) {
                Log.e(TAG, "Error fetching programs: ${e.message}", e)
                programLoadError = "Network error loading programs"
            } finally {
                conn?.disconnect()
                isLoadingPrograms = false
                mainHandler.post {
                    onLoaded?.invoke()
                }
            }
        }
    }

    private fun fetchStatusAndSubStatusInBackground(baseUrl: String, token: String, root: JSONObject? = null) {
        try {
            var statusId: Int? = defaultStatusId
            var subStatusId: Int? = defaultSubStatusId

            // 1. Inspect passed root JSON from GetMultiple if available
            if (root != null) {
                val statusObj = root.optJSONObject("LeadStatus")
                    ?: root.optJSONObject("leadStatus")
                    ?: root.optJSONObject("Status")
                    ?: root.optJSONObject("status")

                val statusArray = statusObj?.optJSONArray("data")
                    ?: statusObj?.optJSONArray("list")
                    ?: root.optJSONArray("LeadStatus")
                    ?: root.optJSONArray("leadStatus")

                if (statusArray != null && statusArray.length() > 0) {
                    val first = statusArray.optJSONObject(0)
                    if (first != null) {
                        val id = first.optInt("id", first.optInt("leadStatusMasterId", first.optInt("statusId", first.optString("id", "0").toIntOrNull() ?: 0)))
                        if (id > 0) {
                            statusId = id
                            defaultStatusId = id
                            Log.d(TAG, "First status element ID from GetMultiple: $id")
                        }
                    }
                }

                val subStatusObj = root.optJSONObject("SubStatus")
                    ?: root.optJSONObject("subStatus")
                    ?: root.optJSONObject("Substatus")
                    ?: root.optJSONObject("substatus")

                val subStatusArray = subStatusObj?.optJSONArray("data")
                    ?: subStatusObj?.optJSONArray("list")
                    ?: root.optJSONArray("SubStatus")
                    ?: root.optJSONArray("subStatus")

                if (subStatusArray != null && subStatusArray.length() > 0) {
                    val firstSub = subStatusArray.optJSONObject(0)
                    if (firstSub != null) {
                        val id = firstSub.optInt("id", firstSub.optInt("subStatusId", firstSub.optString("id", "0").toIntOrNull() ?: 0))
                        if (id > 0) {
                            subStatusId = id
                            defaultSubStatusId = id
                            Log.d(TAG, "First sub-status element ID from GetMultiple: $id")
                        }
                    }
                }
            }

            // 2. If statusId is still null, fetch from GetMultiple?keys=LeadStatus
            if (statusId == null) {
                var sConn: HttpURLConnection? = null
                try {
                    val sUrl = URL("$baseUrl/Dropdown/GetMultiple?keys=LeadStatus")
                    sConn = (sUrl.openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 8000
                        readTimeout = 8000
                        setRequestProperty("Accept", "application/json")
                        if (token.isNotBlank()) {
                            setRequestProperty("Authorization", "Bearer $token")
                        }
                    }
                    if (sConn.responseCode in 200..299) {
                        val sResp = BufferedReader(InputStreamReader(sConn.inputStream)).use { it.readText() }
                        val sRoot = JSONObject(sResp)
                        val sObj = sRoot.optJSONObject("LeadStatus") ?: sRoot.optJSONObject("leadStatus") ?: sRoot
                        val sArray = sObj.optJSONArray("data") ?: sRoot.optJSONArray("data")
                        if (sArray != null && sArray.length() > 0) {
                            val first = sArray.optJSONObject(0)
                            if (first != null) {
                                val id = first.optInt("id", first.optInt("leadStatusMasterId", first.optInt("statusId", first.optString("id", "0").toIntOrNull() ?: 0)))
                                if (id > 0) {
                                    statusId = id
                                    defaultStatusId = id
                                    Log.d(TAG, "First status element ID from dedicated call: $id")
                                }
                            }
                        }
                    }
                } catch (e: Exception) {
                    Log.e(TAG, "Error fetching LeadStatus: ${e.message}")
                } finally {
                    sConn?.disconnect()
                }
            }

            // 3. If subStatusId is still null, fetch cascading sub-statuses using statusId
            if (subStatusId == null) {
                val targetStatusId = statusId ?: 23
                var subConn: HttpURLConnection? = null
                try {
                    val subUrl = URL("$baseUrl/Dropdown/lookup/SubStatus?parentId=$targetStatusId")
                    subConn = (subUrl.openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 8000
                        readTimeout = 8000
                        setRequestProperty("Accept", "application/json")
                        if (token.isNotBlank()) {
                            setRequestProperty("Authorization", "Bearer $token")
                        }
                    }
                    if (subConn.responseCode in 200..299) {
                        val subResp = BufferedReader(InputStreamReader(subConn.inputStream)).use { it.readText() }
                        val trimmed = subResp.trim()
                        val subArray = if (trimmed.startsWith("[")) {
                            JSONArray(trimmed)
                        } else {
                            val subJson = JSONObject(trimmed)
                            subJson.optJSONArray("data") ?: subJson.optJSONArray("list")
                        }
                        if (subArray != null && subArray.length() > 0) {
                            val firstSub = subArray.optJSONObject(0)
                            if (firstSub != null) {
                                val id = firstSub.optInt("id", firstSub.optInt("subStatusId", firstSub.optString("id", "0").toIntOrNull() ?: 0))
                                if (id > 0) {
                                    defaultSubStatusId = id
                                    Log.d(TAG, "First sub-status element ID from lookup: $id")
                                }
                            }
                        }
                    }
                } catch (e: Exception) {
                    Log.e(TAG, "Error looking up SubStatus: ${e.message}")
                } finally {
                    subConn?.disconnect()
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error in fetchStatusAndSubStatusInBackground: ${e.message}", e)
        }
    }

    private fun executeCreateLead(
        name: String,
        phone: String,
        programId: Int,
    ): CreateLeadResult {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val token = prefs.getString(PREF_ACCESS_TOKEN, "").orEmpty()
        val baseUrl = prefs.getString(PREF_API_URL, DEFAULT_API_URL).orEmpty().trimEnd('/')

        // Ensure status and substatus are populated in background if not already loaded
        if (defaultStatusId == null || defaultSubStatusId == null) {
            fetchStatusAndSubStatusInBackground(baseUrl, token)
        }
        val statusId = defaultStatusId ?: 23
        val subStatusId = defaultSubStatusId ?: 2

        val urlString = "$baseUrl/Leads/Create"
        var conn: HttpURLConnection? = null
        try {
            val url = URL(urlString)
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 8000
                readTimeout = 8000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                setRequestProperty("Accept", "application/json")
                if (token.isNotBlank()) {
                    setRequestProperty("Authorization", "Bearer $token")
                }
            }

            val userIdStr = prefs.getString(PREF_USER_ID, null) ?: extractUserIdFromToken(token)
            val userId = userIdStr?.toIntOrNull() ?: 0

            val body = JSONObject().apply {
                put("studentName", name)
                put("studentMobile", phone)
                put("parentMobile", JSONObject.NULL)
                put("email", JSONObject.NULL)
                put("stateId", JSONObject.NULL)
                put("cityId", JSONObject.NULL)
                put("districtId", JSONObject.NULL)
                put("talukaId", JSONObject.NULL)
                put("casteId", JSONObject.NULL)
                put("gender", JSONObject.NULL)
                put("remarks", "Registered via Over-Screen")

                val academicObj = JSONObject().apply {
                    put("tenthPercentage", JSONObject.NULL)
                    put("twelthPercentage", JSONObject.NULL)
                    put("diplomaPercentage", JSONObject.NULL)
                    put("graduationPercentage", JSONObject.NULL)
                    put("hscPcmTotal", JSONObject.NULL)
                    put("hscPmsTotal", JSONObject.NULL)
                    put("jeeScore", JSONObject.NULL)
                    put("cetPcmScore", JSONObject.NULL)
                    put("diplomaStreamId", JSONObject.NULL)
                    put("entranceExamId", JSONObject.NULL)
                    put("entranceExamPercentile", JSONObject.NULL)
                    put("lastInstitute", "")
                    put("comment", "")
                }
                put("academic", academicObj)

                val prefArray = JSONArray().apply {
                    val prefObj = JSONObject().apply {
                        put("preferenceId", JSONObject.NULL)
                        put("programId", programId)
                        put("programIds", JSONArray().apply { put(programId) })
                        put("courseId", JSONObject.NULL)
                        put("courseIds", JSONArray())

                        put("shiftId", JSONObject.NULL)
                        put("admissionTypeId", JSONObject.NULL)
                        put("admissionCategoryId", JSONObject.NULL)
                        put("escalationCallId", JSONObject.NULL)
                    }
                    put(prefObj)
                }
                put("preferences", prefArray)

                val journeyObj = JSONObject().apply {
                    put("channelId", JSONObject.NULL)
                    put("sourceIds", JSONArray())
                    put("leadStatusMasterId", statusId)
                    put("subStatusId", subStatusId)
                    if (userId > 0) {
                        put("leadOwnerId", userId)
                    } else {
                        put("leadOwnerId", JSONObject.NULL)
                    }
                    put("sendEmail", false)
                    put("sendSms", false)
                    put("enquiredForId", JSONObject.NULL)
                    put("notes", "Registered via Over-Screen")
                    put("uniqueSourceId", JSONObject.NULL)
                    put("nextActionAt", JSONObject.NULL)
                }
                put("leadJourney", journeyObj)

                put("leadDocuments", JSONArray())
                put("submittedDocumentTypeIds", JSONArray())
            }

            OutputStreamWriter(conn.outputStream, "UTF-8").use { writer ->
                writer.write(body.toString())
                writer.flush()
            }

            val code = conn.responseCode
            if (code in 200..299) {
                val responseStr = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                Log.i(TAG, "Create lead response: $responseStr")
                var leadId: String? = null
                var successMsg = "Lead registered successfully!"
                try {
                    val resObj = JSONObject(responseStr)
                    var parsedId = ""
                    if (resObj.has("data")) {
                        val dataVal = resObj.get("data")
                        if (dataVal is JSONObject) {
                            parsedId = dataVal.optString("id", dataVal.optString("leadId", dataVal.optString("Id", dataVal.optString("LeadId", ""))))
                        } else if (dataVal is Number || dataVal is String) {
                            parsedId = dataVal.toString()
                        }
                    }
                    if (parsedId.isBlank()) {
                        parsedId = resObj.optString("id", resObj.optString("leadId", resObj.optString("Id", resObj.optString("LeadId", ""))))
                    }
                    leadId = parsedId.ifBlank { null }
                    val msg = resObj.optString("message", "")
                    if (msg.isNotBlank()) successMsg = msg
                } catch (e: Exception) {
                    Log.w(TAG, "Error parsing create lead response: ${e.message}")
                }

                // If leadId was not found directly in the response body, query by phone immediately
                if (leadId.isNullOrBlank()) {
                    try {
                        val searched = queryLeadByPhone(phone)
                        if (searched != null && searched.id.isNotBlank()) {
                            leadId = searched.id
                            Log.i(TAG, "Resolved leadId via post-create phone query: $leadId")
                        }
                    } catch (e: Exception) {
                        Log.w(TAG, "Post-create queryLeadByPhone failed: ${e.message}")
                    }
                }

                if (!leadId.isNullOrBlank()) {
                    putCachedLead(phone, LeadResult(id = leadId, name = name, phone = phone, email = "", status = "New Lead", program = ""))
                    prefs.edit()
                        .putString("last_registered_phone", phone)
                        .putString("last_registered_lead_id", leadId)
                        .putLong("last_registered_time", System.currentTimeMillis())
                        .apply()
                    Log.i(TAG, "Stored last_registered_lead in prefs: phone=$phone, leadId=$leadId")
                }

                return CreateLeadResult.Success(leadId, successMsg)
            } else if (code == 401) {
                return CreateLeadResult.Error("Session expired. Please open the app and log in.", isAuthExpired = true)
            } else {
                val errorStream = conn.errorStream
                var errorMsg = "Registration failed (HTTP $code)"
                if (errorStream != null) {
                    try {
                        val errStr = BufferedReader(InputStreamReader(errorStream)).use { it.readText() }
                        val errObj = JSONObject(errStr)
                        val msg = errObj.optString("message", errObj.optString("error", ""))
                        if (msg.isNotBlank()) {
                            errorMsg = msg
                        } else {
                            val errors = errObj.optJSONObject("errors")
                            if (errors != null && errors.length() > 0) {
                                val firstKey = errors.keys().next()
                                val firstArr = errors.optJSONArray(firstKey)
                                if (firstArr != null && firstArr.length() > 0) {
                                    errorMsg = firstArr.getString(0)
                                }
                            }
                        }
                    } catch (_: Exception) {}
                }
                return CreateLeadResult.Error(errorMsg)
            }
        } catch (e: Exception) {
            Log.e(TAG, "Create lead error: ${e.message}", e)
            val msg = if (e is java.net.UnknownHostException || e is java.net.SocketTimeoutException) {
                "Network error. Please check your internet connection."
            } else {
                "Unable to register lead: ${e.message ?: "Unknown error"}"
            }
            return CreateLeadResult.Error(msg)
        } finally {
            conn?.disconnect()
        }
    }

    // =========================================================================
    // DRAWABLE & STYLING HELPERS
    // =========================================================================
    private fun createCardDrawable(): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            setColor(Color.WHITE)
            cornerRadius = dpToPx(16).toFloat()
            setStroke(dpToPx(1), Color.parseColor("#E8EAF1"))
        }
    }

    private fun createInputDrawable(): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            setColor(Color.parseColor("#F8FAFB"))
            cornerRadius = dpToPx(8).toFloat()
            setStroke(dpToPx(1), Color.parseColor("#E3E8EA"))
        }
    }

    private fun createDropdownContainerDrawable(): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            setColor(Color.WHITE)
            cornerRadius = dpToPx(8).toFloat()
            setStroke(dpToPx(1), Color.parseColor("#D9DEE3"))
        }
    }

    private fun createSearchInputDrawable(): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            setColor(Color.parseColor("#F3F4F6"))
            cornerRadius = dpToPx(6).toFloat()
            setStroke(dpToPx(1), Color.parseColor("#E5E7EB"))
        }
    }

    private fun createIconsRowDrawable(): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            setColor(Color.parseColor("#F7F8FA"))
            cornerRadius = dpToPx(12).toFloat()
            setStroke(dpToPx(1), Color.parseColor("#E8EAF1"))
        }
    }

    private fun createActionButton(
        label: String,
        bgColor: String,
        textColor: String,
        onClick: () -> Unit,
    ): Button {
        val drawable = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            setColor(Color.parseColor(bgColor))
            cornerRadius = dpToPx(8).toFloat()
            if (bgColor == "#FFFFFF" || bgColor == "#F1F5F9" || bgColor == "#EEF2FF") {
                setStroke(dpToPx(1), Color.parseColor("#E8EAF1"))
            }
        }

        return Button(this).apply {
            text = label
            textSize = 13f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor(textColor))
            background = drawable
            isAllCaps = false
            setPadding(dpToPx(8), 0, dpToPx(8), 0)
            setOnClickListener { onClick() }
        }
    }

    private fun createIconButton(
        iconResId: Int,
        bgColor: String,
        tintColor: String,
        onClick: () -> Unit,
    ): ImageView {
        val drawable = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            setColor(Color.parseColor(bgColor))
            cornerRadius = dpToPx(10).toFloat()
        }

        return ImageView(this).apply {
            setImageResource(iconResId)
            setColorFilter(Color.parseColor(tintColor))
            background = drawable
            setPadding(dpToPx(10), dpToPx(10), dpToPx(10), dpToPx(10))
            scaleType = ImageView.ScaleType.CENTER_INSIDE
            setOnClickListener { onClick() }
        }
    }

    private fun removeOverlayView() {
        mainHandler.removeCallbacksAndMessages(null)
        unregisterCallLogObserver()

        val view = overlayView
        if (view != null && isViewAttached) {
            try {
                windowManager?.removeView(view)
            } catch (e: Exception) {
                Log.w(TAG, "Error removing overlay view: ${e.message}")
            }
        }
        isViewAttached = false
        overlayView = null
        currentParams = null
        statusBadge = null
        contentContainer = null
        loadingProgressBar = null
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "CampusPilot Call Overlay",
                NotificationManager.IMPORTANCE_LOW,
            ).apply {
                description = "CampusPilot Call Overlay Service"
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }

    private fun buildForegroundNotification(): Notification {
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE,
        )

        val showIntent = Intent(this, CampusPilotOverlayService::class.java).apply {
            action = ACTION_SHOW
        }
        val showPending = PendingIntent.getService(
            this,
            1,
            showIntent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }

        builder
            .setContentTitle("LeadNest Call Assistant")
            .setContentText("Overlay active - tap to open anytime")
            .setSmallIcon(android.R.drawable.ic_menu_call)
            .setContentIntent(showPending)
            .setOngoing(true)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT_WATCH) {
            val action = Notification.Action.Builder(
                null,
                "Open Over-Screen",
                showPending,
            ).build()
            builder.addAction(action)
        }

        return builder.build()
    }

    private fun dpToPx(dp: Int): Int {
        return (dp * resources.displayMetrics.density).toInt()
    }

    private fun sendEvent(eventName: String, params: WritableMap) {
        try {
            val reactApp = application as? ReactApplication
            val reactContext = reactApp?.reactHost?.currentReactContext
                ?: (reactApp?.reactNativeHost?.reactInstanceManager?.currentReactContext)
                ?: return

            reactContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(eventName, params)
            Log.i(TAG, "Successfully emitted $eventName to React Native: $params")
        } catch (e: Exception) {
            Log.w(TAG, "sendEvent $eventName failed: ${e.message}")
        }
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        super.onTaskRemoved(rootIntent)
        Log.i(TAG, "onTaskRemoved: CampusPilotOverlayService remains active in background")
    }

    override fun onDestroy() {
        instance = null
        isServiceRunning = false
        currentCallSessionId = ""
        isDismissedForCurrentSession = false
        clearLastKnownNumber()
        unregisterTelephonyListener()
        unregisterCallLogObserver()
        removeOverlayView()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE)
            } else {
                @Suppress("DEPRECATION")
                stopForeground(true)
            }
        } catch (_: Exception) {}
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
