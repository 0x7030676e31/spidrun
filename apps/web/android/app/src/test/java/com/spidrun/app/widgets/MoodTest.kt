package com.spidrun.app.widgets

import java.time.LocalDateTime
import org.junit.Assert.assertEquals
import org.junit.Test

class MoodTest {
    private val hours = MoodHours(thinking = 14, worriedLead = 4, angryLead = 2)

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

    private fun mood(
        hour: Int,
        minute: Int = 0,
        date: Int = 14,
        rollover: Int = 0,
        done: Boolean = false,
        newRecord: Boolean = false,
    ) = moodFor(day(done, newRecord), LocalDateTime.of(2026, 12, date, hour, minute), { rollover }, hours)

    @Test
    fun climbsThroughTheDayWhileNotDone() {
        assertEquals(Mood.WAVING, mood(13))
        assertEquals(Mood.THINKING, mood(14))
        assertEquals(Mood.THINKING, mood(19, 59))
        assertEquals(Mood.WORRIED, mood(20))
        assertEquals(Mood.WORRIED, mood(21, 59))
        assertEquals(Mood.ANGRY, mood(22))
    }

    @Test
    fun warningsFollowTheRolloverAcrossMidnight() {
        assertEquals(Mood.THINKING, mood(22, 59, rollover = 3))
        assertEquals(Mood.WORRIED, mood(23, rollover = 3))
        assertEquals(Mood.WORRIED, mood(0, 59, date = 15, rollover = 3))
        assertEquals(Mood.ANGRY, mood(1, date = 15, rollover = 3))
        assertEquals(Mood.WAVING, mood(3, date = 15, rollover = 3))
    }

    @Test
    fun isProudWhenDoneAndCheersARecord() {
        assertEquals(Mood.PROUD, mood(22, done = true))
        assertEquals(Mood.CHEER, mood(22, done = true, newRecord = true))
    }
}
