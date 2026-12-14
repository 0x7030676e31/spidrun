package com.spidrun.app.widgets

import java.time.LocalDate
import java.time.LocalDateTime

/** The app's day for `now`, as core's dayKeyAt: before the calendar day's rollover hour, the day before. */
fun dayKeyAt(now: LocalDateTime, rolloverOn: (LocalDate) -> Int): String {
    val date = now.toLocalDate()

    return (if (now.hour < rolloverOn(date)) date.minusDays(1) else date).toString()
}

fun dayKeyAt(now: LocalDateTime, rollover: Int): String = dayKeyAt(now) { rollover }
