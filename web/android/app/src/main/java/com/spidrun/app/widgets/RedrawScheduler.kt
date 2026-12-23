package com.spidrun.app.widgets

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.time.Duration
import java.time.LocalDate
import java.time.LocalDateTime
import java.util.concurrent.TimeUnit

/** As core's RHO_HOURS, for before the app has written a snapshot. */
private val DEFAULT_HOURS = MoodHours(
    thinking = WidgetConstants.RHO_THINKING_HOUR,
    worriedLead = WidgetConstants.RHO_WORRIED_LEAD,
    angryLead = WidgetConstants.RHO_ANGRY_LEAD,
)
private const val WORK_NAME = "widget-redraw"
// Lands just past the hour, so the day key and mood have already turned.
private const val LATE_SECONDS = 5L

/** The next moment a widget changes on its own: a mood hour or the app's day boundary. */
fun nextRedraw(now: LocalDateTime, rolloverOn: (LocalDate) -> Int, hours: MoodHours): LocalDateTime {
    val deadline = nextDayBoundary(now, rolloverOn)
    val warnings = warningTimes(deadline, hours)
    val thinking = now.toLocalDate().atTime(hours.thinking, 0)
    val candidates = listOf(deadline, thinking, warnings.worried, warnings.angry)

    return candidates.filter { it.isAfter(now) }.min()
}

fun nextRedraw(now: LocalDateTime, rollover: Int, hours: MoodHours): LocalDateTime = nextRedraw(now, { rollover }, hours)

object RedrawScheduler {
    /** Plans the next redraw, replacing any planned one; nothing when no widget is placed. */
    fun arm(context: Context, policy: ExistingWorkPolicy = ExistingWorkPolicy.REPLACE) {
        val work = WorkManager.getInstance(context)

        if (!hasWidgets(context)) {
            work.cancelUniqueWork(WORK_NAME)
            return
        }

        val snapshot = SnapshotStore.read(context)
        val now = LocalDateTime.now()
        val next = nextRedraw(now, { snapshot?.rolloverOn(it) ?: 0 }, snapshot?.moodHours ?: DEFAULT_HOURS)
        val delay = Duration.between(now, next).seconds + LATE_SECONDS
        val request = OneTimeWorkRequestBuilder<RedrawWorker>().setInitialDelay(delay, TimeUnit.SECONDS).build()

        work.enqueueUniqueWork(WORK_NAME, policy, request)
    }

    private fun hasWidgets(context: Context): Boolean {
        val manager = AppWidgetManager.getInstance(context)

        return WIDGET_RECEIVERS.any { manager.getAppWidgetIds(ComponentName(context, it)).isNotEmpty() }
    }
}

class RedrawWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        updateAllWidgets(applicationContext)
        // Appended, as replacing would cancel this very run.
        RedrawScheduler.arm(applicationContext, ExistingWorkPolicy.APPEND_OR_REPLACE)

        return Result.success()
    }
}
