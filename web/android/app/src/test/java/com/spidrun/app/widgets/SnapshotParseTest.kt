package com.spidrun.app.widgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SnapshotParseTest {
    private fun cell(day: String) =
        """{"day":"$day","date":${day.takeLast(2).toInt()},"state":"done","today":false,"newBest":false,"joinLeft":false,"joinRight":false}"""

    private fun entry(day: String, done: Boolean) = """
        {"day":"$day","streak":{"current":13,"longest":13,"freezes":1},"frozenToday":false,"done":$done,
         "bestToday":${if (done) "142" else "null"},"target":120,"newRecord":false,"xpToday":0,"month":"2026-12",
         "calendar":[[null,${cell("2026-12-01")}]],"week":[${cell("2026-12-14")}]}
    """

    private val json = """
        {"version":1,"writtenAt":"2026-12-14T15:00:00.000Z","rollover":0,"theme":"system","palette":"lime",
         "moodHours":{"thinking":14,"sleepy":20,"oops":22},
         "days":[${(14..20).joinToString(",") { entry("2026-12-$it", it == 14) }}],
         "history":{"best":{"2026-12-13":120,"2026-12-14":null},"digits":{},"pace":{},"accuracy":{}},
         "level":{"level":14,"into":1240,"needed":2000,"badge":{"tier":1,"frame":"circle","band":1,"gems":0,"rings":0}}}
    """

    @Test
    fun readsSevenDays() {
        val snapshot = parseSnapshot(json)

        assertEquals(7, snapshot?.days?.size)
        assertEquals(false, snapshot?.entryFor("2026-12-15")?.done)
        assertEquals(142, snapshot?.entryFor("2026-12-14")?.bestToday)
        assertEquals(120.0, snapshot?.history?.get("best")?.get("2026-12-13"))
        assertNull(snapshot?.history?.get("best")?.get("2026-12-14"))
        assertNull(snapshot?.days?.first()?.calendar?.first()?.first())
    }

    @Test
    fun readsWarningLeadsFromExistingSnapshots() {
        assertEquals(MoodHours(thinking = 14, worriedLead = 4, angryLead = 2), parseSnapshot(json)?.moodHours)
    }

    @Test
    fun levelArtUsesTheLevelInBothSnapshotFormats() {
        val current = json.replace(Regex(""",\s*"badge":\{[^}]+}"""), "")
        val legacyLevel = parseSnapshot(json)?.level

        assertEquals(14, legacyLevel?.level)
        assertEquals(legacyLevel, parseSnapshot(current)?.level)
    }

    @Test
    fun hasNoEntryPastTheLastDay() {
        assertNull(parseSnapshot(json)?.entryFor("2026-12-21"))
    }

    @Test
    fun refusesAnUnknownVersionOrBrokenJson() {
        assertNull(parseSnapshot(json.replace("\"version\":1", "\"version\":2")))
        assertNull(parseSnapshot("{"))
    }
}
