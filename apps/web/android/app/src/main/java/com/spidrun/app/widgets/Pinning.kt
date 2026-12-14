package com.spidrun.app.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.widget.RemoteViews
import com.spidrun.app.R

private val PIN_RECEIVERS: Map<String, Class<*>> = mapOf(
    "streak" to StreakWidgetReceiver::class.java,
    "today" to TodayWidgetReceiver::class.java,
    "history" to HistoryWidgetReceiver::class.java,
    "calendar" to CalendarWidgetReceiver::class.java,
    "level" to LevelWidgetReceiver::class.java,
)

private val PREVIEW_LAYOUTS: Map<String, Int> = mapOf(
    "streak" to R.layout.widget_preview_streak,
    "today" to R.layout.widget_preview_today,
    "history" to R.layout.widget_preview_history,
    "calendar" to R.layout.widget_preview_calendar,
    "level" to R.layout.widget_preview_level,
)

/** Hears each widget the launcher placed for the app, by kind; set while the app's plugin is loaded. */
object PlacedWidgets {
    @Volatile
    var listener: ((String) -> Unit)? = null
}

/** The kind of the placed widget `id`, or null when it isn't one of the app's. */
fun widgetKindOf(context: Context, id: Int): String? {
    val provider = AppWidgetManager.getInstance(context).getAppWidgetInfo(id)?.provider ?: return null

    return PIN_RECEIVERS.entries.firstOrNull { ComponentName(context, it.value) == provider }?.key
}

/**
 * Asks the launcher to place a widget of `kind`; false when it can't pin. A History widget's
 * `settings` wait in the pending slot for the widget the launcher places.
 * Throws IllegalArgumentException for an unknown kind, measure or range.
 */
fun requestPinWidget(context: Context, kind: String, settings: HistorySettings): Boolean {
    val receiver = PIN_RECEIVERS[kind] ?: throw IllegalArgumentException("unknown widget kind")
    val manager = AppWidgetManager.getInstance(context)

    if (!manager.isRequestPinAppWidgetSupported) {
        return false
    }

    if (receiver == HistoryWidgetReceiver::class.java) {
        require(settings.valid) { "unknown measure or range" }
        WidgetSettings(context).setPending(settings)
    } else {
        // A History pin the person cancelled must not pass its settings to this widget.
        WidgetSettings(context).clearPending()
    }

    // Mutable, so the launcher can add the new widget's id.
    val callback = PendingIntent.getBroadcast(
        context,
        0,
        Intent(context, PinCallbackReceiver::class.java),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
    )

    // Some launchers draw an empty sheet from the provider's own preview; this one is handed over directly.
    val extras = Bundle().apply {
        putParcelable(
            AppWidgetManager.EXTRA_APPWIDGET_PREVIEW,
            RemoteViews(context.packageName, PREVIEW_LAYOUTS.getValue(kind)),
        )
    }

    return manager.requestPinAppWidget(ComponentName(context, receiver), extras, callback)
}
