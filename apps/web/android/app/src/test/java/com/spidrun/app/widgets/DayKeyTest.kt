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
}
