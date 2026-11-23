package com.matisaar.campuspilotcrm.dialer

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.telephony.PhoneStateListener
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat
import com.matisaar.campuspilotcrm.overlay.CampusPilotOverlayService
import java.util.concurrent.Executor
import java.util.concurrent.Executors

/**
 * Observes cellular/mobile phone call state without making
 * CampusPilotCRM the default dialer.
 *
 * This is intentionally independent from:
 * - CampusPilotInCallService
 * - Redux
 */
class PhoneStateObserver(
    private val context: Context,
) {

    enum class State {
        IDLE,
        RINGING,
        OFFHOOK,
    }

    data class Event(
        val state: State,
        val phoneNumber: String?,
    )

    private val telephonyManager =
        context.getSystemService(
            Context.TELEPHONY_SERVICE,
        ) as TelephonyManager

    private val executor: Executor =
        Executors.newSingleThreadExecutor()

    private var listener: ((Event) -> Unit)? =
        null

    private var registered =
        false

    private var telephonyCallback:
        TelephonyCallback? = null

    @Suppress("DEPRECATION")
    private var phoneStateListener:
        PhoneStateListener? = null

    fun start(
        callback: (Event) -> Unit,
    ): Boolean {

        if (registered) {
            return true
        }

        if (
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.READ_PHONE_STATE,
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            return false
        }

        listener = callback

        return try {

            if (
                android.os.Build.VERSION.SDK_INT >=
                android.os.Build.VERSION_CODES.S
            ) {

                val callbackImpl =
                    object :
                        TelephonyCallback(),
                        TelephonyCallback.CallStateListener {

                        override fun onCallStateChanged(
                            state: Int,
                        ) {
                            val resolvedNumber = when (state) {
                                TelephonyManager.CALL_STATE_RINGING -> {
                                    PhoneStateReceiver.getLastIncoming()
                                }
                                TelephonyManager.CALL_STATE_OFFHOOK -> {
                                    PhoneStateReceiver.getLastIncoming()
                                        ?: PhoneStateReceiver.getLastOutgoing()
                                        ?: CampusPilotOverlayService.getLastKnownNumber()
                                }
                                else -> null
                            }

                            emit(
                                state = state,
                                phoneNumber = resolvedNumber,
                            )
                        }
                    }

                telephonyCallback =
                    callbackImpl

                telephonyManager.registerTelephonyCallback(
                    executor,
                    callbackImpl,
                )

            } else {

                val legacyListener =
                    object :
                        PhoneStateListener() {

                        @Suppress("DEPRECATION")
                        override fun onCallStateChanged(
                            state: Int,
                            phoneNumber: String?,
                        ) {
                            val resolved = phoneNumber?.takeIf { it.isNotBlank() }
                                ?: if (state == TelephonyManager.CALL_STATE_RINGING) {
                                    PhoneStateReceiver.getLastIncoming()
                                } else {
                                    PhoneStateReceiver.getLastIncoming()
                                        ?: PhoneStateReceiver.getLastOutgoing()
                                        ?: CampusPilotOverlayService.getLastKnownNumber()
                                }

                            emit(
                                state = state,
                                phoneNumber = resolved,
                            )
                        }
                    }

                phoneStateListener =
                    legacyListener

                @Suppress("DEPRECATION")
                telephonyManager.listen(
                    legacyListener,
                    PhoneStateListener.LISTEN_CALL_STATE,
                )
            }

            registered = true

            true

        } catch (_: SecurityException) {

            listener = null

            false

        } catch (_: Exception) {

            listener = null

            false
        }
    }

    fun stop() {

        if (!registered) {
            return
        }

        try {

            if (
                android.os.Build.VERSION.SDK_INT >=
                android.os.Build.VERSION_CODES.S
            ) {

                telephonyCallback?.let {
                    telephonyManager
                        .unregisterTelephonyCallback(
                            it,
                        )
                }

            } else {

                phoneStateListener?.let {

                    @Suppress("DEPRECATION")
                    telephonyManager.listen(
                        it,
                        PhoneStateListener.LISTEN_NONE,
                    )
                }
            }

        } catch (_: Exception) {
            // Ignore cleanup failures.
        } finally {

            telephonyCallback = null

            phoneStateListener = null

            listener = null

            registered = false
        }
    }

    fun isStarted(): Boolean {
        return registered
    }

    private fun emit(
        state: Int,
        phoneNumber: String?,
    ) {

        val mappedState =
            when (state) {

                TelephonyManager.CALL_STATE_RINGING ->
                    State.RINGING

                TelephonyManager.CALL_STATE_OFFHOOK ->
                    State.OFFHOOK

                TelephonyManager.CALL_STATE_IDLE ->
                    State.IDLE

                else ->
                    return
            }

        listener?.invoke(
            Event(
                state = mappedState,
                phoneNumber = phoneNumber
                    ?.takeIf {
                        it.isNotBlank()
                    },
            ),
        )
    }
}
