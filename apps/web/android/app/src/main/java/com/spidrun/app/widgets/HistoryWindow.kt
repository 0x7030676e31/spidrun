package com.spidrun.app.widgets

import java.time.LocalDate
import java.util.Locale

/** The measures the History widget can show, by core's StatsMetric names. */
val MEASURE_NAMES: Map<String, String> = linkedMapOf(
    "best" to "Best run",
    "digits" to "Digits typed",
    "pace" to "Pace",
    "accuracy" to "Accuracy",
)

private val MONTHS = listOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

/**
 * The last `days` values ending at `today`, oldest first; null where a day has none. Cut at the
 * widget's own today, so the graph moves on after midnight even before the app writes again.
 */
fun historyWindow(history: Map<String, Double?>, today: String, days: Int): List<Double?> {
    val end = LocalDate.parse(today)

    return (days - 1 downTo 0).map { back -> history[end.minusDays(back.toLong()).toString()] }
}

/** Today's value with no date, else the latest value and its date ("12 Dec"); null with none. */
fun headerValue(window: List<Double?>, today: String): Pair<Double, String?>? {
    val last = window.lastOrNull()

    if (last != null) {
        return Pair(last, null)
    }

    val index = window.indexOfLast { it != null }

    if (index < 0) {
        return null
    }

    val back = (window.size - 1 - index).toLong()

    return Pair(window[index] ?: return null, formatDay(LocalDate.parse(today).minusDays(back)))
}

/** As the app's formatDay: "12 Dec". */
fun formatDay(day: LocalDate): String = "${day.dayOfMonth} ${MONTHS[day.monthValue - 1]}"

/** As the Stats screen formats each measure. */
fun formatMeasure(measure: String, value: Double): String =
    when (measure) {
        "pace" -> String.format(Locale.ROOT, "%.1f/s", value)
        "accuracy" -> "${Math.round(value)}%"
        else -> Math.round(value).toString()
    }
