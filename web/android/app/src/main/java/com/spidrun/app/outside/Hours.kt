package com.spidrun.app.outside

import java.time.LocalDateTime
import java.time.LocalTime

/** Rho's face for a day, by the name of its picture. The longer the day stays undone, the less he likes it. */
fun moodAt(day: Day, time: LocalTime): String =
    when {
        day.done -> "proud"
        day.streak == 0 -> "waving"
        time < AFTERNOON -> "happy"
        time < EVENING -> "thinking"
        time < LATE -> "worried"
        else -> "angry"
    }

private val AFTERNOON = LocalTime.of(14, 0)
private val EVENING = LocalTime.of(20, 0)

/** Two hours before the day ends. */
val LATE: LocalTime = LocalTime.of(22, 0)

/** When what widgets show changes next by itself: Rho's face or the day. */
fun nextChange(now: LocalDateTime): LocalDateTime =
    listOf(AFTERNOON, EVENING, LATE)
        .map { now.toLocalDate().atTime(it) }
        .firstOrNull { it.isAfter(now) }
        ?: now.toLocalDate().plusDays(1).atStartOfDay()
