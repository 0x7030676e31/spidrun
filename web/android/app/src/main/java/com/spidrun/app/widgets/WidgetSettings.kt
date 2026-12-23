package com.spidrun.app.widgets

import android.content.Context

data class HistorySettings(val measure: String, val range: Int) {
    val valid: Boolean get() = measure in MEASURE_NAMES && range in WidgetConstants.RANGES
}

/** Key-value storage, so the settings logic is testable without Android. */
interface SettingsStore {
    fun get(key: String): String?

    fun put(key: String, value: String)

    fun remove(key: String)
}

class PrefsStore(context: Context) : SettingsStore {
    private val prefs = context.getSharedPreferences("widget-settings", Context.MODE_PRIVATE)

    override fun get(key: String): String? = prefs.getString(key, null)

    override fun put(key: String, value: String) {
        prefs.edit().putString(key, value).apply()
    }

    override fun remove(key: String) {
        prefs.edit().remove(key).apply()
    }
}

// A pin the person cancels in the launcher leaves its slot behind; it goes stale after this.
private const val PENDING_LIFETIME_MS = 5 * 60 * 1000L
private const val PENDING = "pending"
// A configure screen that opens this soon after its widget claimed the slot closes at once.
private const val JUST_CLAIMED_MS = 60 * 1000L

/**
 * Each History widget's measure and range, by app widget id. A pin from the app parks its settings
 * in the pending slot, and the widget the launcher then places claims them.
 */
class WidgetSettings(private val store: SettingsStore, private val clock: () -> Long = System::currentTimeMillis) {
    constructor(context: Context) : this(PrefsStore(context))

    fun get(id: Int): HistorySettings? = store.get(key(id))?.let(::decode)

    fun put(id: Int, settings: HistorySettings) {
        store.put(key(id), encode(settings))
    }

    fun remove(id: Int) {
        store.remove(key(id))
        store.remove(claimedKey(id))
    }

    /** The widget's settings, or Best run · 30 days when it has none. */
    fun resolve(id: Int): HistorySettings =
        get(id) ?: HistorySettings(WidgetConstants.DEFAULT_MEASURE, WidgetConstants.DEFAULT_RANGE)

    fun setPending(settings: HistorySettings) {
        store.put(PENDING, "${clock()}|${encode(settings)}")
    }

    fun clearPending() {
        store.remove(PENDING)
    }

    /** Whether widget `id` took the pending slot within the last minute, whoever claimed it. */
    fun justClaimed(id: Int): Boolean {
        val at = store.get(claimedKey(id))?.toLongOrNull() ?: return false

        return clock() - at <= JUST_CLAIMED_MS
    }

    /** Gives a fresh pending slot to widget `id` and clears it; null when there is none. */
    fun claimPending(id: Int): HistorySettings? {
        val slot = store.get(PENDING) ?: return null
        val at = slot.substringBefore("|").toLongOrNull()
        val settings = decode(slot.substringAfter("|"))

        store.remove(PENDING)

        if (at == null || settings == null || clock() - at > PENDING_LIFETIME_MS) {
            return null
        }

        put(id, settings)
        store.put(claimedKey(id), clock().toString())
        return settings
    }

    private fun key(id: Int) = "history-$id"

    private fun claimedKey(id: Int) = "claimed-$id"

    // Stored as "measure:range".
    private fun encode(settings: HistorySettings) = "${settings.measure}:${settings.range}"

    private fun decode(value: String): HistorySettings? {
        val settings = HistorySettings(value.substringBefore(":"), value.substringAfter(":").toIntOrNull() ?: return null)

        return settings.takeIf { it.valid }
    }
}
