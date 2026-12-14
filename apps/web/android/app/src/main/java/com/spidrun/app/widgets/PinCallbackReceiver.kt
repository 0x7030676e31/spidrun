package com.spidrun.app.widgets

import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.glance.appwidget.GlanceAppWidgetManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/** The launcher placed a widget the app asked to pin: the app hears of it, and a History widget takes the pending settings. */
class PinCallbackReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)

        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) {
            return
        }

        val kind = widgetKindOf(context, id) ?: return
        val history = kind == "history"

        PlacedWidgets.listener?.invoke(kind)

        val pending = goAsync()

        CoroutineScope(Dispatchers.Default).launch {
            try {
                // Only a History widget takes the slot; any other kind leaves it alone.
                if (history && WidgetSettings(context).claimPending(id) != null) {
                    redraw(context, HistoryWidget(), GlanceAppWidgetManager(context).getGlanceIdBy(id))
                }
                RedrawScheduler.arm(context)
            } finally {
                pending.finish()
            }
        }
    }
}
