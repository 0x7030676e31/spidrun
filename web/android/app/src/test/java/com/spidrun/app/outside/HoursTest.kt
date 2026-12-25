package com.spidrun.app.outside

import java.time.LocalTime
import org.junit.Assert.assertEquals
import org.junit.Test

class HoursTest {
    private fun at(hour: Int, day: Day = day()) = moodAt(day, LocalTime.of(hour, 0))

    @Test
    fun rhoLikesAnUndoneDayLessAndLess() {
        assertEquals(listOf("happy", "thinking", "worried", "angry"), listOf(13, 14, 20, 22).map { at(it) })
    }

    @Test
    fun heIsProudOnceItIsDoneAndWavesWithoutAStreak() {
        assertEquals("proud", at(23, day(done = true)))
        assertEquals("waving", at(23, day(streak = 0)))
    }

    @Test
    fun theNextChangeIsAMoodOrTheNextDay() {
        assertEquals(TODAY.atTime(14, 0), nextChange(TODAY.atTime(9, 30)))
        assertEquals(TODAY.atTime(20, 0), nextChange(TODAY.atTime(14, 0)))
        assertEquals(TODAY.plusDays(1).atStartOfDay(), nextChange(TODAY.atTime(22, 1)))
    }
}
