package com.spidrun.app.widgets

import org.junit.Assert.assertEquals
import org.junit.Test

class FlameToneTest {
    private fun day(current: Int, done: Boolean = false, frozenToday: Boolean = false) = WidgetDay(
        day = "2026-12-14",
        streak = Streak(current, current, 1),
        frozenToday = frozenToday,
        done = done,
        bestToday = null,
        target = 120,
        newRecord = false,
        xpToday = 0,
        month = "2026-12",
        calendar = emptyList(),
        week = emptyList(),
    )

    @Test
    fun staysGreyUntilTodayIsDoneEvenWithAStreak() {
        assertEquals(FlameTone.MUTED, flameTone(day(current = 13)))
        assertEquals(FlameTone.MUTED, flameTone(day(current = 0)))
    }

    @Test
    fun lightsOnceTodayIsDone() {
        assertEquals(FlameTone.DONE, flameTone(day(current = 14, done = true)))
    }

    @Test
    fun showsAFreezeKeepingTheDay() {
        assertEquals(FlameTone.FROZEN, flameTone(day(current = 13, frozenToday = true)))
    }
}
