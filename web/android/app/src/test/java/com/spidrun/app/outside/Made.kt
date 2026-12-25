package com.spidrun.app.outside

import java.time.LocalDate
import java.time.LocalTime

val TODAY: LocalDate = LocalDate.of(2026, 12, 23)

fun day(
    date: LocalDate = TODAY,
    streak: Int = 4,
    done: Boolean = false,
    freezes: Int = 0,
    marks: Map<LocalDate, Mark> = emptyMap(),
) = Day(date, streak, done, 120, freezes, Heat(0, listOf(0), 0), marks, emptyMap())

fun feed(vararg days: Day, daily: String? = "18:30", streak: Boolean = true) = Feed(
    theme = "system",
    isNew = false,
    level = Level(3, 100, 0.5f),
    goal = Goal(80, 100),
    days = days.toList(),
    reminders = Reminders(daily?.let(LocalTime::parse), streak),
    shortcuts = emptyList(),
)
