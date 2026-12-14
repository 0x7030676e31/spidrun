package com.spidrun.app.widgets

import java.time.LocalDateTime
import org.junit.Assert.assertEquals
import org.junit.Test

class NextRedrawTest {
    private val hours = MoodHours(thinking = 14, sleepy = 20, oops = 22)

    private fun at(day: Int, hour: Int, minute: Int = 0) = LocalDateTime.of(2026, 12, day, hour, minute)

    @Test
    fun theMorningWaitsForThinking() {
        assertEquals(at(14, 14), nextRedraw(at(14, 10), 0, hours))
    }

    @Test
    fun theEveningWaitsForOops() {
        assertEquals(at(14, 22), nextRedraw(at(14, 21), 0, hours))
    }

    @Test
    fun lateAtNightWaitsForMidnight() {
        assertEquals(at(15, 0), nextRedraw(at(14, 22, 30), 0, hours))
    }

    @Test
    fun lateAtNightWaitsForALaterRollover() {
        assertEquals(at(15, 3), nextRedraw(at(14, 22, 30), 3, hours))
    }

    @Test
    fun afterMidnightWaitsForTheRolloverThatMorning() {
        assertEquals(at(14, 3), nextRedraw(at(14, 1), 3, hours))
    }

    @Test
    fun exactlyOnAMoodHourWaitsForTheNextOne() {
        assertEquals(at(14, 20), nextRedraw(at(14, 14), 0, hours))
    }

    @Test
    fun aRolloverChangeDatedTomorrowMovesThatNightsRedraw() {
        val rolloverOn = { date: java.time.LocalDate -> if (date.dayOfMonth >= 15) 3 else 0 }

        assertEquals(at(15, 3), nextRedraw(at(14, 22, 30), rolloverOn, hours))
    }
}
