package com.spidrun.app.outside

import java.time.LocalTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class FeedTest {
    private val json = """
        {"version":2,"theme":"dark","isNew":false,"level":{"level":7,"left":120,"share":0.25},"goal":{"best":80,"at":100},
         "days":[{"day":"2026-12-23","streak":4,"done":true,"goal":40,"freezes":1,
           "heat":{"ink":"#ff9600","outer":["#ff8a00"],"core":"#ffd43b"},
           "marks":{"2026-12-22":"frozen","2026-12-23":"done"},
           "charts":{"pace":{"7":{"points":[null,2.5],"all":2.5,"from":"2026-12-17"}}}}],
         "reminders":{"daily":"18:30","streak":true},"shortcuts":[{"id":"run","name":"Start a run","route":"run"}]}
    """

    @Test
    fun readsWhatTheWebAppWrites() {
        val feed = checkNotNull(parseFeed(json))
        val day = checkNotNull(feed.on(TODAY))

        assertEquals(Level(7, 120, 0.25f), feed.level)
        assertEquals(LocalTime.of(18, 30), feed.reminders.daily)
        assertEquals(0xFFFF9600.toInt(), day.heat.ink)
        assertEquals(mapOf(TODAY.minusDays(1) to Mark.FROZEN, TODAY to Mark.DONE), day.marks)
        assertEquals(listOf(null, 2.5), day.charts["pace"]?.get(7)?.points)
        assertNull(feed.on(TODAY.plusDays(1)))
    }

    @Test
    fun anotherVersionOrABrokenOneIsNone() {
        assertNull(parseFeed(json.replace("\"version\":2", "\"version\":1")))
        assertNull(parseFeed("{"))
        assertNull(parseFeed(json.replace("\"day\":\"2026-12-23\"", "\"day\":\"soon\"")))
        assertNull(parseFeed(json.replace("#ff9600", "orange")))
        assertNull(parseFeed(json.replace("frozen", "melted")))
    }

    @Test
    fun aChoiceItDoesNotKnowIsNone() {
        assertEquals(Choice("pace", 90), Choice.read("pace:90"))
        assertNull(Choice.read("pace:60"))
        assertNull(Choice.read("best:30"))
    }

    @Test
    fun theShapeFollowsTheSize() {
        assertEquals(Shape.LOW, shapeOf(Kind.STREAK, 181f, 66f))
        assertEquals(Shape.WIDE, shapeOf(Kind.STREAK, 375f, 133f))
        assertEquals(Shape.SQUARE, shapeOf(Kind.CALENDAR, 375f, 133f))
        assertEquals(Shape.SQUARE, shapeOf(Kind.GOAL, 375f, 133f))
    }
}
