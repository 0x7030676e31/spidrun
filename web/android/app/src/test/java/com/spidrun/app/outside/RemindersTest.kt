package com.spidrun.app.outside

import java.time.LocalTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class RemindersTest {
    private val both = Reminders(LocalTime.of(18, 30), true)

    private fun times(day: Day, wanted: Reminders = both) = remindersOn(day, wanted).map { it.at.toString() }

    @Test
    fun aDayWithAStreakHasTheDailyOneAndTheWarning() {
        assertEquals(listOf("18:30", "22:00"), times(day()))
        assertEquals(listOf("18:30"), times(day(streak = 0)))
        assertEquals(emptyList<String>(), times(day(done = true, marks = mapOf(TODAY to Mark.DONE))))
    }

    @Test
    fun havingPlayedIsEnoughForTheDailyOneButNotForTheStreak() {
        assertEquals(listOf("22:00"), times(day(marks = mapOf(TODAY to Mark.PLAYED))))
    }

    @Test
    fun twoCloseToEachOtherBecomeOne() {
        val late = Reminders(LocalTime.of(21, 0), true)

        assertEquals(listOf("21:00"), times(day(), late))
        assertEquals("Your 4-day streak ends at midnight", remindersOn(day(), late).single().title)
        assertEquals("Time for some pi", remindersOn(day(streak = 0), late).single().title)
    }

    @Test
    fun aFreezeIsSaidAndNotTheEndOfTheStreak() {
        val warning = remindersOn(day(freezes = 1), Reminders(null, true)).single()

        assertEquals("Your streak needs you", warning.title)
        assertEquals("A lesson or 120 digits in Ranked before midnight, or it takes a freeze.", warning.text)
    }

    @Test
    fun theNextOneCanBeOnALaterDayAndThereIsNoneAfterTheLast() {
        val tomorrow = TODAY.plusDays(1)
        val made = feed(day(done = true, marks = mapOf(TODAY to Mark.DONE)), day(tomorrow))

        assertEquals(tomorrow.atTime(18, 30), nextReminder(made, TODAY.atTime(12, 0)))
        assertEquals(tomorrow.atTime(22, 0), nextReminder(made, tomorrow.atTime(18, 30)))
        assertNull(nextReminder(made, tomorrow.atTime(22, 0)))
    }

    @Test
    fun oneThatComesTooLateIsLeftOut() {
        assertEquals("Keep your streak", reminderDue(feed(day()), TODAY.atTime(18, 40))?.title)
        assertNull(reminderDue(feed(day()), TODAY.atTime(20, 30)))
        assertNull(reminderDue(feed(day()), TODAY.plusDays(3).atTime(18, 40)))
    }
}
