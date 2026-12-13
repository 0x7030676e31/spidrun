package com.spidrun.app.widgets

import org.junit.Assert.assertEquals
import org.junit.Test

class MoodTest {
    private val hours = MoodHours(thinking = 14, sleepy = 20, oops = 22)

    private fun day(done: Boolean = false, newRecord: Boolean = false) = WidgetDay(
        day = "2026-12-14",
        streak = Streak(13, 13, 1),
        frozenToday = false,
        done = done,
        bestToday = null,
        target = 120,
        newRecord = newRecord,
        xpToday = 0,
        month = "2026-12",
        calendar = emptyList(),
        week = emptyList(),
    )

    private fun mood(hour: Int, done: Boolean = false, newRecord: Boolean = false, rollover: Int = 0) =
        moodFor(day(done, newRecord), hour, rollover, hours)

    @Test
    fun climbsThroughTheDayWhileNotDone() {
        assertEquals(Mood.WAVING, mood(13))
        assertEquals(Mood.THINKING, mood(14))
        assertEquals(Mood.THINKING, mood(19))
        assertEquals(Mood.SLEEPY, mood(20))
        assertEquals(Mood.OOPS, mood(22))
    }

    @Test
    fun afterMidnightBeforeTheRolloverIsStillLate() {
        assertEquals(Mood.OOPS, mood(1, rollover = 3))
        assertEquals(Mood.WAVING, mood(3, rollover = 3))
    }

    @Test
    fun isProudWhenDoneAndCheersARecord() {
        assertEquals(Mood.PROUD, mood(21, done = true))
        assertEquals(Mood.CHEER, mood(9, done = true, newRecord = true))
    }
}
