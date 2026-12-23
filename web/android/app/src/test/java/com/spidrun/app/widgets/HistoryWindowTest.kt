package com.spidrun.app.widgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class HistoryWindowTest {
    // 60 days up to 13 Dec, valued by their day of the year so each is easy to tell apart.
    private val history: Map<String, Double?> = (0 until 60).associate { back ->
        val day = java.time.LocalDate.of(2026, 12, 13).minusDays(back.toLong())

        day.toString() to day.dayOfYear.toDouble()
    }

    @Test
    fun thirtyDaysEndToday() {
        val window = historyWindow(history, "2026-12-13", 30)

        assertEquals(30, window.size)
        assertEquals(347.0, window.last())
    }

    @Test
    fun afterMidnightWithTheAppClosedTheWindowShifts() {
        val window = historyWindow(history, "2026-12-14", 30)

        assertNull(window.last())
        // 15 Nov is day 319.
        assertEquals(319.0, window.first())
    }

    @Test
    fun theHeaderShowsTodaysValue() {
        assertEquals(Pair(142.0, null), headerValue(listOf(90.0, null, 142.0), "2026-12-13"))
    }

    @Test
    fun theHeaderFallsBackToTheLatestDayWithItsDate() {
        assertEquals(Pair(90.0, "12 Dec"), headerValue(listOf(80.0, 90.0, null), "2026-12-13"))
    }

    @Test
    fun theHeaderIsEmptyWithNoValues() {
        assertNull(headerValue(listOf(null, null), "2026-12-13"))
    }
}
