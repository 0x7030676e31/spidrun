package com.spidrun.app.widgets

import android.appwidget.AppWidgetManager
import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.glance.GlanceId
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.state.updateAppWidgetState
import androidx.glance.currentState
import androidx.glance.state.PreferencesGlanceStateDefinition

// Counts redraws; a widget reads it so that a redraw recomposes a session that is still running.
private val DRAW = longPreferencesKey("draw")

/**
 * The base of every spidrun widget. Glance only recomposes a live session for state the content
 * reads, so the content reads the draw count and `redraw` bumps it. Sizes are exact, as the layouts
 * size Rho, bars and charts from the real size.
 */
abstract class SpidrunWidget : GlanceAppWidget() {
    override val stateDefinition = PreferencesGlanceStateDefinition
    override val sizeMode: SizeMode = SizeMode.Exact

    final override suspend fun provideGlance(context: Context, id: GlanceId) {
        val appWidgetId = GlanceAppWidgetManager(context).getAppWidgetId(id)

        provideContent {
            // Keyed, or Compose would skip Content: its arguments never change.
            key(currentState(DRAW)) {
                Content(context, appWidgetId)
            }
        }
    }

    @Composable
    abstract fun Content(context: Context, appWidgetId: Int)
}

/**
 * The base of every widget receiver. A widget added from the launcher's picker plans the redraws
 * itself, as the app may not open again before midnight.
 */
abstract class SpidrunWidgetReceiver : GlanceAppWidgetReceiver() {
    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        RedrawScheduler.arm(context)
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        super.onUpdate(context, appWidgetManager, appWidgetIds)
        RedrawScheduler.arm(context)
    }
}

/** Every widget the app offers. */
val WIDGETS: List<SpidrunWidget> = listOf(StreakWidget(), TodayWidget(), LevelWidget(), CalendarWidget(), HistoryWidget())

/** Their receivers, to find the placed widgets. */
val WIDGET_RECEIVERS: List<Class<*>> = listOf(
    StreakWidgetReceiver::class.java,
    TodayWidgetReceiver::class.java,
    LevelWidgetReceiver::class.java,
    CalendarWidgetReceiver::class.java,
    HistoryWidgetReceiver::class.java,
)

/** Redraws one placed widget, from the stored snapshot and settings. */
suspend fun redraw(context: Context, widget: SpidrunWidget, id: GlanceId) {
    updateAppWidgetState(context, id) { it[DRAW] = (it[DRAW] ?: 0L) + 1 }
    widget.update(context, id)
}

suspend fun updateAllWidgets(context: Context) {
    val manager = GlanceAppWidgetManager(context)

    WIDGETS.forEach { widget -> manager.getGlanceIds(widget.javaClass).forEach { redraw(context, widget, it) } }
}
