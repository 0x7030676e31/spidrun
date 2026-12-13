package com.spidrun.app.widgets

import android.content.Context
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.updateAll

/** Every widget the app offers; each widget task adds its own. */
val WIDGETS: List<GlanceAppWidget> = listOf(StreakWidget(), TodayWidget(), LevelWidget(), CalendarWidget())

/** Their receivers, to find the placed widgets. */
val WIDGET_RECEIVERS: List<Class<*>> = listOf(
    StreakWidgetReceiver::class.java,
    TodayWidgetReceiver::class.java,
    LevelWidgetReceiver::class.java,
    CalendarWidgetReceiver::class.java,
)

suspend fun updateAllWidgets(context: Context) {
    WIDGETS.forEach { it.updateAll(context) }
}
