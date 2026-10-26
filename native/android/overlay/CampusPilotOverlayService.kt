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
import android.text.InputType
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
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import com.matisaar.campuspilotcrm.MainActivity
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
 * - State 2: Lead does not exist -> Displays detected Phone, Lead Name input, Email input,
 *            Quick Save, Add Lead buttons.
 * - Quick Save: Calls POST /api/Leads/QuickLead with studentName, studentMobile, email.
 * - Add Lead: Opens CampusPilotCRM directly on AddLeadScreen with pre-filled phone number.
 * - Non-intrusive: Starts with FLAG_NOT_FOCUSABLE so dialer keys and in-call buttons are never blocked.
 * - Remains visible during and after call disconnect until closed by the user via (X) button.
 */
class CampusPilotOverlayService : Service() {

    companion object {
        private const val TAG = "CampusPilotOverlay"
        private const val CHANNEL_ID = "campuspilot_overlay_channel"
        private const val NOTIFICATION_ID = 2025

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
        const val DEFAULT_API_URL = "http://114.143.208.204:9094/api"

        @Volatile
        var isServiceRunning: Boolean = false
            private set

        private var lastKnownNumber: String? = null
        private var lastKnownTimestamp: Long = 0L

        fun getLastKnownNumber(): String? = lastKnownNumber
        fun getLastKnownTimestamp(): Long = lastKnownTimestamp

        fun isShowing(): Boolean = isServiceRunning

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

        fun queryLatestOutgoingCallLog(context: Context): String? {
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

                            if (!num.isNullOrBlank() && callType == CallLog.Calls.OUTGOING_TYPE && diff < 1_800_000L) {
                                return num
                            }

                            if (fallbackNum == null && !num.isNullOrBlank() && diff < 300_000L) {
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

        fun queryLatestIncomingCallLog(context: Context): String? {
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

                            if (!num.isNullOrBlank() && (callType == CallLog.Calls.INCOMING_TYPE || callType == CallLog.Calls.MISSED_TYPE || callType == 5 || callType == 6) && diff < 1_800_000L) {
                                return num
                            }

                            if (fallbackNum == null && !num.isNullOrBlank() && diff < 300_000L) {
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

    private var currentPhone = ""
    private var currentCallType = "Call"
    private var currentCallState = "ringing"
    private var matchedLeadId: String? = null
    private var matchedLeadName: String? = null
    private var matchedLeadEmail: String? = null
    private var matchedLeadStatus: String? = null

    private var currentNameDraft: String = ""
    private var currentEmailDraft: String = ""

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
        isServiceRunning = true
        createNotificationChannel()
        registerCallLogObserver()
        startForegroundSafe()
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
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_SHOW -> {
                val incomingPhone = intent.getStringExtra(EXTRA_PHONE).orEmpty()
                val callType = intent.getStringExtra(EXTRA_CALL_TYPE).orEmpty()
                val leadName = intent.getStringExtra(EXTRA_LEAD_NAME)
                val leadId = intent.getStringExtra(EXTRA_LEAD_ID)
                val leadEmail = intent.getStringExtra(EXTRA_LEAD_EMAIL)
                val leadStatus = intent.getStringExtra(EXTRA_LEAD_STATUS)

                val cleanIncoming = incomingPhone.replace(Regex("[^0-9]"), "")
                val cleanCurrent = currentPhone.replace(Regex("[^0-9]"), "")
                val isDifferentPhone = if (cleanIncoming.isNotBlank() && cleanCurrent.isNotBlank()) {
                    val suffIncoming = if (cleanIncoming.length >= 10) cleanIncoming.takeLast(10) else cleanIncoming
                    val suffCurrent = if (cleanCurrent.length >= 10) cleanCurrent.takeLast(10) else cleanCurrent
                    suffIncoming != suffCurrent
                } else {
                    false
                }

                if (isDifferentPhone) {
                    matchedLeadName = null
                    matchedLeadId = null
                    matchedLeadEmail = null
                    matchedLeadStatus = null
                    currentNameDraft = ""
                    currentEmailDraft = ""
                }

                var phone = incomingPhone
                if (phone.isNotBlank()) {
                    if (!callType.equals("incoming", ignoreCase = true)) {
                        setLastKnownNumber(phone)
                    }
                } else {
                    phone = if (currentPhone.isNotBlank()) {
                        currentPhone
                    } else if (callType.equals("outgoing", ignoreCase = true)) {
                        getBestOutgoingNumber(this)
                    } else {
                        ""
                    }
                }

                currentPhone = phone
                currentCallType = callType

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

            ACTION_UPDATE_STATE -> {
                val state = intent.getStringExtra(EXTRA_CALL_STATE).orEmpty()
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

            ACTION_HIDE -> {
                removeOverlayView()
                stopSelf()
            }

            else -> {
                // If started with unknown or null action, keep running if overlay is visible
                if (!isViewAttached) {
                    stopSelf()
                }
            }
        }
        return START_NOT_STICKY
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

        if (currentPhone.isBlank() && isViewAttached) {
            val delays = longArrayOf(150L, 500L, 1200L, 2500L)
            for (delay in delays) {
                mainHandler.postDelayed({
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
        for (delay in delays) {
            mainHandler.postDelayed({
                if (currentPhone.isBlank() && isViewAttached) {
                    backgroundExecutor.execute {
                        val num = queryLatestOutgoingCallLog(applicationContext)
                        if (!num.isNullOrBlank()) {
                            mainHandler.post {
                                if (currentPhone.isBlank() && isViewAttached) {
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
        for (delay in delays) {
            mainHandler.postDelayed({
                if (currentPhone.isBlank() && isViewAttached) {
                    backgroundExecutor.execute {
                        val num = queryLatestIncomingCallLog(applicationContext)
                        if (!num.isNullOrBlank()) {
                            mainHandler.post {
                                if (currentPhone.isBlank() && isViewAttached) {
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
            Log.w(TAG, "SYSTEM_ALERT_WINDOW permission not granted")
            stopSelf()
            return
        }

        if (isViewAttached && overlayView != null) {
            updateStatusBadge()
            // If we have a phone number but haven't queried lead yet, query now
            if (currentPhone.isNotBlank() && matchedLeadName.isNullOrBlank()) {
                updateOverlayUI()
            }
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
            WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH

        val params = WindowManager.LayoutParams(
            dpToPx(350),
            WindowManager.LayoutParams.WRAP_CONTENT,
            layoutType,
            flags,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = dpToPx(80)
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
        }

        currentParams = params

        try {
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

        val closeButton = TextView(this).apply {
            text = "✕"
            textSize = 18f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#858A98"))
            setPadding(dpToPx(10), dpToPx(4), dpToPx(8), dpToPx(8))
            setOnClickListener {
                removeOverlayView()
                stopSelf()
            }
        }

        header.addView(titleLayout)
        header.addView(closeButton)

        setupDragListener(header)
        root.addView(header)

        val divider = View(this).apply {
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dpToPx(1)).apply {
                bottomMargin = dpToPx(12)
            }
            setBackgroundColor(Color.parseColor("#EEF0F2"))
        }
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

        dragView.setOnTouchListener { _, event ->
            val params = currentParams ?: return@setOnTouchListener false
            if (!isViewAttached || overlayView == null) return@setOnTouchListener false

            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    initialTouchX = event.rawX
                    initialTouchY = event.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = initialX + (event.rawX - initialTouchX).toInt()
                    params.y = initialY + (event.rawY - initialTouchY).toInt()
                    try {
                        windowManager?.updateViewLayout(overlayView, params)
                    } catch (e: Exception) {
                        Log.w(TAG, "Failed to update layout during drag: ${e.message}")
                    }
                    true
                }
                else -> false
            }
        }
    }

    private fun updateStatusBadge() {
        mainHandler.post {
            statusBadge?.text = getCallBadgeText()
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

            if (matchedLeadEmail.isNullOrBlank() || matchedLeadStatus.isNullOrBlank()) {
                val idToFetch = matchedLeadId.orEmpty()
                val phoneToFetch = currentPhone
                backgroundExecutor.execute {
                    val details = if (idToFetch.isNotBlank()) {
                        fetchLeadDetailsById(idToFetch)
                    } else if (phoneToFetch.isNotBlank()) {
                        val r = queryLeadByPhone(phoneToFetch)
                        if (r != null) Pair(r.email, r.status) else null
                    } else null

                    if (details != null) {
                        mainHandler.post {
                            if (!isViewAttached || contentContainer == null) return@post
                            var changed = false
                            if (matchedLeadEmail.isNullOrBlank() && details.first.isNotBlank()) {
                                matchedLeadEmail = details.first
                                changed = true
                            }
                            if (matchedLeadStatus.isNullOrBlank() && details.second.isNotBlank()) {
                                matchedLeadStatus = details.second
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
            renderNewLeadForm(container, "")
            return
        }

        loadingProgressBar?.visibility = View.VISIBLE
        backgroundExecutor.execute {
            val lead = queryLeadByPhone(currentPhone)
            mainHandler.post {
                loadingProgressBar?.visibility = View.GONE
                if (!isViewAttached || contentContainer == null) return@post

                contentContainer?.removeAllViews()
                if (lead != null) {
                    matchedLeadName = lead.name
                    matchedLeadId = lead.id
                    matchedLeadEmail = lead.email
                    matchedLeadStatus = lead.status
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
                    "Lead Name *" -> currentNameDraft = child.text.toString()
                    "Email Address" -> currentEmailDraft = child.text.toString()
                }
            }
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
            hint = "Lead Name *"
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

        val emailInput = EditText(this).apply {
            hint = "Email Address"
            textSize = 14f
            setTextColor(Color.parseColor("#252A3A"))
            setHintTextColor(Color.parseColor("#A0A9AE"))
            background = createInputDrawable()
            setPadding(dpToPx(12), dpToPx(10), dpToPx(12), dpToPx(10))
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
            if (currentEmailDraft.isNotBlank()) {
                setText(currentEmailDraft)
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply {
                bottomMargin = dpToPx(12)
            }
            setupFocusListener(this)
        }
        container.addView(emailInput)

        val buttonsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
        }

        val quickSaveBtn = createActionButton("Quick Save", "#FFFFFF", "#252A3A") {
            val name = nameInput.text.toString().trim()
            val email = emailInput.text.toString().trim()
            val phone = detectedPhone.ifBlank { currentPhone.ifBlank { if (!currentCallType.equals("incoming", ignoreCase = true)) getBestOutgoingNumber(this) else "" } }

            if (phone.isBlank()) {
                Toast.makeText(applicationContext, "Detecting phone number... please wait a moment.", Toast.LENGTH_SHORT).show()
                return@createActionButton
            }

            if (name.isBlank()) {
                Toast.makeText(applicationContext, "Please enter a lead name", Toast.LENGTH_SHORT).show()
                return@createActionButton
            }

            loadingProgressBar?.visibility = View.VISIBLE
            backgroundExecutor.execute {
                val success = executeQuickSave(name, phone, email)
                mainHandler.post {
                    loadingProgressBar?.visibility = View.GONE
                    if (!isViewAttached || contentContainer == null) return@post

                    if (success) {
                        Toast.makeText(applicationContext, "Lead saved successfully!", Toast.LENGTH_SHORT).show()
                        matchedLeadName = name
                        currentPhone = phone
                        contentContainer?.removeAllViews()
                        renderMatchedLeadView(contentContainer!!, name, phone, "")
                    } else {
                        Toast.makeText(applicationContext, "Quick Save failed. Please try again.", Toast.LENGTH_SHORT).show()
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
            val email = emailInput.text.toString().trim()
            val phone = detectedPhone.ifBlank { currentPhone.ifBlank { if (!currentCallType.equals("incoming", ignoreCase = true)) getBestOutgoingNumber(this) else "" } }

            launchMainActivity(
                route = "AddLead",
                phone = phone,
                name = name,
                email = email,
            )
            removeOverlayView()
            stopSelf()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dpToPx(44), 1.0f)
        }

        buttonsRow.addView(quickSaveBtn)
        buttonsRow.addView(addLeadBtn)
        container.addView(buttonsRow)
    }

    // =========================================================================
    // FOCUS MANAGEMENT FOR SOFT KEYBOARD
    // =========================================================================
    private fun setupFocusListener(editText: EditText) {
        editText.setOnFocusChangeListener { _, hasFocus ->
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
    ) {
        val intent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("overlay_action", route)
            if (!leadId.isNullOrBlank()) putExtra("leadId", leadId)
            if (!phone.isNullOrBlank()) putExtra("phone", phone)
            if (!name.isNullOrBlank()) putExtra("name", name)
            if (!email.isNullOrBlank()) putExtra("email", email)
            if (!initialTab.isNullOrBlank()) putExtra("initialTab", initialTab)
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
    )

    private fun fetchLeadDetailsById(leadId: String): Pair<String, String>? {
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
                return Pair(email, status)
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
                            break
                        }
                    }
                }
            }
            conn.disconnect()
        } catch (e: Exception) {
            Log.w(TAG, "Lead list query failed: ${e.message}")
        }

        if (matchedId.isNullOrBlank()) return null

        // STEP 2 — fetch full lead details (GetLeadById) if email or status is blank
        if (email.isBlank() || status.isBlank()) {
            val details = fetchLeadDetailsById(matchedId)
            if (details != null) {
                if (email.isBlank()) email = details.first
                if (status.isBlank()) status = details.second
            }
        }

        return LeadResult(
            id = matchedId,
            name = matchedName,
            phone = matchedPhone.ifBlank { phoneNumber },
            email = email,
            status = status,
        )
    }

    private fun executeQuickSave(name: String, phone: String, email: String): Boolean {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val token = prefs.getString(PREF_ACCESS_TOKEN, "").orEmpty()
        val baseUrl = prefs.getString(PREF_API_URL, DEFAULT_API_URL).orEmpty().trimEnd('/')

        val urlString = "$baseUrl/Leads/QuickLead"
        var conn: HttpURLConnection? = null
        try {
            val url = URL(urlString)
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 6000
                readTimeout = 6000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                if (token.isNotBlank()) {
                    setRequestProperty("Authorization", "Bearer $token")
                }
            }

            val body = JSONObject().apply {
                put("studentName", name)
                put("studentMobile", phone)
                if (email.isNotBlank()) {
                    put("email", email)
                }
            }

            OutputStreamWriter(conn.outputStream, "UTF-8").use { writer ->
                writer.write(body.toString())
                writer.flush()
            }

            val code = conn.responseCode
            return code in 200..299
        } catch (e: Exception) {
            Log.e(TAG, "Quick save error: ${e.message}", e)
            return false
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

        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }

        return builder
            .setContentTitle("LeadNest")
            .setContentText("Call overlay active")
            .setSmallIcon(android.R.drawable.ic_menu_call)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .build()
    }

    private fun dpToPx(dp: Int): Int {
        return (dp * resources.displayMetrics.density).toInt()
    }

    override fun onDestroy() {
        isServiceRunning = false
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
