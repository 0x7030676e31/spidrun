package com.spidrun.app.widgets

import android.content.Context
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.updateAll

/** Every widget the app offers; each widget task adds its own. */
val WIDGETS: List<GlanceAppWidget> = listOf(StreakWidget(), TodayWidget(), LevelWidget(), CalendarWidget())

suspend fun updateAllWidgets(context: Context) {
    WIDGETS.forEach { it.updateAll(context) }
}
