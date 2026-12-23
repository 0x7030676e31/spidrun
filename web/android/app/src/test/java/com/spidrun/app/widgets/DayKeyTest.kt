package com.spidrun.app.widgets

import java.time.LocalDateTime
import org.junit.Assert.assertEquals
import org.junit.Test

class DayKeyTest {
    @Test
    fun rolloverThreeAtHalfPastOneIsStillYesterday() {
        assertEquals("2026-12-13", dayKeyAt(LocalDateTime.of(2026, 12, 14, 1, 30), 3))
    }

    @Test
    fun rolloverZeroAtMidnightIsToday() {
        assertEquals("2026-12-14", dayKeyAt(LocalDateTime.of(2026, 12, 14, 0, 0), 0))
    }

    @Test
    fun rolloverThreeAtThreeIsToday() {
        assertEquals("2026-12-14", dayKeyAt(LocalDateTime.of(2026, 12, 14, 3, 0), 3))
    }

    @Test
    fun aRolloverChangeDatedTomorrowAppliesThatNight() {
        // 0 until the 15th, 3 from then: at 01:30 on the 15th it's still the 14th.
        val rolloverOn = { date: java.time.LocalDate -> if (date.dayOfMonth >= 15) 3 else 0 }

        assertEquals("2026-12-14", dayKeyAt(LocalDateTime.of(2026, 12, 15, 1, 30), rolloverOn))
    }
}
