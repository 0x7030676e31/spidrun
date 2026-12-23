package com.spidrun.app.widgets

import java.time.LocalDate
import java.time.LocalDateTime

/** The app's day for `now`, as core's dayKeyAt: before the calendar day's rollover hour, the day before. */
fun dayKeyAt(now: LocalDateTime, rolloverOn: (LocalDate) -> Int): String {
    val date = now.toLocalDate()

    return (if (now.hour < rolloverOn(date)) date.minusDays(1) else date).toString()
}

fun dayKeyAt(now: LocalDateTime, rollover: Int): String = dayKeyAt(now) { rollover }

/** The next calendar rollover, which may be later today if it is still before dawn. */
fun nextDayBoundary(now: LocalDateTime, rolloverOn: (LocalDate) -> Int): LocalDateTime {
    val today = now.toLocalDate()
    val todayBoundary = today.atTime(rolloverOn(today), 0)
    if (now.isBefore(todayBoundary)) return todayBoundary

    val tomorrow = today.plusDays(1)
    return tomorrow.atTime(rolloverOn(tomorrow), 0)
}
