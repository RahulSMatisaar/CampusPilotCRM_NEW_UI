package com.matisaar.campuspilotcrm.dialer

import android.app.Activity
import android.view.View
import android.view.ViewTreeObserver
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.uimanager.PixelUtil
import java.lang.ref.WeakReference
import kotlin.math.abs

/**
 * Reports the real bottom system-bar overlap (in dp) between the Activity's content view
 * and the Android navigation bar / bottom cutout, dynamically handling 3-button, 2-button,
 * gesture navigation, and edge-to-edge vs non-edge-to-edge windows across all Android OEMs.
 */
class SystemInsetsModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext), LifecycleEventListener {

    companion object {
        private const val MODULE_NAME = "SystemInsetsModule"
        private const val EVENT_BOTTOM_INSET_CHANGED = "system-bottom-inset-changed"
    }

    private var observedDecorRef: WeakReference<View>? = null
    private var globalLayoutListener: ViewTreeObserver.OnGlobalLayoutListener? = null
    private var lastEmittedDp: Double? = null

    init {
        reactContext.addLifecycleEventListener(this)
    }

    override fun getName(): String = MODULE_NAME

    @ReactMethod
    fun addListener(eventName: String) {
        // Required by React Native NativeEventEmitter.
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required by React Native NativeEventEmitter.
    }

    @ReactMethod
    fun getBottomInsetDp(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve(0.0)
            return
        }

        UiThreadUtil.runOnUiThread {
            attachToActivity(activity)
            val measured = measureBottomOverlapDp(activity)
            if (measured != null) {
                emitIfChanged(measured)
                promise.resolve(measured)
                return@runOnUiThread
            }

            val decorView = activity.window?.decorView
            if (decorView == null) {
                promise.resolve(0.0)
                return@runOnUiThread
            }

            decorView.post {
                val dp = measureBottomOverlapDp(activity) ?: 0.0
                emitIfChanged(dp)
                promise.resolve(dp)
            }
        }
    }

    override fun onHostResume() {
        val activity = reactContext.currentActivity ?: return
        UiThreadUtil.runOnUiThread {
            attachToActivity(activity)
            activity.window?.decorView?.let { ViewCompat.requestApplyInsets(it) }
            measureBottomOverlapDp(activity)?.let { emitIfChanged(it) }
        }
    }

    override fun onHostPause() {
        UiThreadUtil.runOnUiThread {
            detachListener()
        }
    }

    override fun onHostDestroy() {
        UiThreadUtil.runOnUiThread {
            detachListener()
        }
    }

    override fun invalidate() {
        super.invalidate()
        reactContext.removeLifecycleEventListener(this)
        UiThreadUtil.runOnUiThread {
            detachListener()
        }
    }

    private fun attachToActivity(activity: Activity) {
        val decorView = activity.window?.decorView ?: return
        if (observedDecorRef?.get() === decorView && globalLayoutListener != null) {
            return
        }
        detachListener()

        val listener = ViewTreeObserver.OnGlobalLayoutListener {
            measureBottomOverlapDp(activity)?.let { emitIfChanged(it) }
        }
        decorView.viewTreeObserver.addOnGlobalLayoutListener(listener)
        observedDecorRef = WeakReference(decorView)
        globalLayoutListener = listener
    }

    private fun detachListener() {
        val decorView = observedDecorRef?.get()
        val listener = globalLayoutListener
        if (decorView != null && listener != null && decorView.viewTreeObserver.isAlive) {
            decorView.viewTreeObserver.removeOnGlobalLayoutListener(listener)
        }
        observedDecorRef = null
        globalLayoutListener = null
    }

    private fun emitIfChanged(dp: Double) {
        val prev = lastEmittedDp
        if (prev != null && abs(prev - dp) < 0.25) {
            return
        }
        lastEmittedDp = dp
        if (!reactContext.hasActiveReactInstance()) return
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(EVENT_BOTTOM_INSET_CHANGED, dp)
    }

    private fun measureBottomOverlapDp(activity: Activity): Double? {
        val decorView = activity.window?.decorView ?: return null
        val decorHeight = decorView.height
        if (decorHeight <= 0) return null

        val contentView = activity.findViewById<View>(android.R.id.content) ?: return null
        if (contentView.height <= 0) return null

        val rootInsets = ViewCompat.getRootWindowInsets(decorView) ?: return null
        val navVisible = rootInsets.isVisible(WindowInsetsCompat.Type.navigationBars())
        val navBarsBottom = if (navVisible) {
            rootInsets.getInsets(WindowInsetsCompat.Type.navigationBars()).bottom
        } else {
            0
        }
        val tappableBottom = if (navVisible) {
            rootInsets.getInsets(WindowInsetsCompat.Type.tappableElement()).bottom
        } else {
            0
        }
        val cutoutBottom = rootInsets.getInsets(WindowInsetsCompat.Type.displayCutout()).bottom
        val systemBottomPx = maxOf(navBarsBottom, tappableBottom, cutoutBottom)

        val loc = IntArray(2)
        contentView.getLocationInWindow(loc)
        val contentBottom = loc[1] + contentView.height

        // Only add inset for the portion of the system bar that actually overlaps contentView.
        val overlapPx = maxOf(0, (contentBottom + systemBottomPx) - decorHeight)
        return PixelUtil.toDIPFromPixel(overlapPx.toFloat()).toDouble()
    }
}
