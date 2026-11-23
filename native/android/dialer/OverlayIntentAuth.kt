package com.matisaar.campuspilotcrm.dialer

import android.content.Context
import android.content.Intent
import java.security.MessageDigest
import java.security.SecureRandom

/**
 * MainActivity must be exported (it is the launcher), so any installed app can start it with
 * arbitrary extras. Actions carried in `overlay_action` (e.g. RemoteCall, which places a call
 * immediately) must only be accepted from the app's own overlay service and notifications.
 *
 * Every intent the app builds for MainActivity is signed with a random secret kept in app-private
 * SharedPreferences; intents without the matching secret are ignored. The secret is persisted
 * (not per-process) so notification PendingIntents still work after the process was killed.
 */
object OverlayIntentAuth {
    const val EXTRA_AUTH = "overlay_auth"
    const val EXTRA_ACTION = "overlay_action"

    private const val PREFS_NAME = "campuspilot_intent_auth"
    private const val KEY_SECRET = "secret"

    @Volatile
    private var cachedSecret: String? = null

    private fun secret(context: Context): String {
        cachedSecret?.let { return it }
        synchronized(this) {
            cachedSecret?.let { return it }
            val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            var value = prefs.getString(KEY_SECRET, null)
            if (value.isNullOrEmpty()) {
                val bytes = ByteArray(32).also { SecureRandom().nextBytes(it) }
                value = bytes.joinToString("") { "%02x".format(it) }
                prefs.edit().putString(KEY_SECRET, value).commit()
            }
            cachedSecret = value
            return value
        }
    }

    /** Marks an intent built by this app as trusted. Call on every intent that sets overlay_action. */
    fun sign(context: Context, intent: Intent): Intent =
        intent.putExtra(EXTRA_AUTH, secret(context))

    /** True when the intent was signed by this app. */
    fun isTrusted(context: Context, intent: Intent?): Boolean {
        val provided = intent?.getStringExtra(EXTRA_AUTH) ?: return false
        return MessageDigest.isEqual(
            provided.toByteArray(Charsets.UTF_8),
            secret(context).toByteArray(Charsets.UTF_8),
        )
    }

    /** Removes the action and secret so a consumed intent is not handled again. */
    fun consume(intent: Intent) {
        intent.removeExtra(EXTRA_ACTION)
        intent.removeExtra(EXTRA_AUTH)
    }
}
