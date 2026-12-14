package com.spidrun.app.widgets

import java.time.LocalDate
import java.time.LocalDateTime
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** What core's widgetSnapshot wrote; the shapes mirror packages/core/src/widgets/snapshot.ts. */
data class Snapshot(
    val writtenAt: String,
    val rollover: Int,
    val theme: String,
    val palette: String,
    val moodHours: MoodHours,
    val days: List<WidgetDay>,
    /** Measure → day key → value; null where the day has none. */
    val history: Map<String, Map<String, Double?>>,
    val level: Level,
    /** Calendar day → its rollover hour, from the day written on; `rollover` past them. */
    val rollovers: Map<String, Int> = emptyMap(),
) {
    fun entryFor(dayKey: String): WidgetDay? = days.firstOrNull { it.day == dayKey }

    fun rolloverOn(date: LocalDate): Int = rollovers[date.toString()] ?: rollover

    fun dayKeyAt(now: LocalDateTime): String = dayKeyAt(now, ::rolloverOn)
}

data class MoodHours(val thinking: Int, val sleepy: Int, val oops: Int)

data class Streak(val current: Int, val longest: Int, val freezes: Int)

data class WidgetCell(
    val day: String,
    val date: Int,
    /** done, frozen, played, empty or future. */
    val state: String,
    val today: Boolean,
    val newBest: Boolean,
    val joinLeft: Boolean,
    val joinRight: Boolean,
)

data class WidgetDay(
    val day: String,
    val streak: Streak,
    val frozenToday: Boolean,
    val done: Boolean,
    val bestToday: Int?,
    val target: Int,
    val newRecord: Boolean,
    val xpToday: Int,
    val month: String,
    val calendar: List<List<WidgetCell?>>,
    val week: List<WidgetCell>,
)

data class Badge(val tier: Int, val frame: String, val band: Int, val gems: Int, val rings: Int)

data class Level(val level: Int, val into: Int, val needed: Int, val badge: Badge)

private const val VERSION = 1

/** Null when the JSON is broken or from a version this build doesn't know. */
fun parseSnapshot(json: String): Snapshot? =
    try {
        val root = JSONObject(json)

        if (root.getInt("version") != VERSION) null else readSnapshot(root)
    } catch (_: JSONException) {
        null
    }

private fun readSnapshot(root: JSONObject): Snapshot {
    val hours = root.getJSONObject("moodHours")
    val history = root.getJSONObject("history")
    val level = root.getJSONObject("level")
    val badge = level.getJSONObject("badge")

    return Snapshot(
        writtenAt = root.getString("writtenAt"),
        rollover = root.getInt("rollover"),
        theme = root.getString("theme"),
        palette = root.getString("palette"),
        moodHours = MoodHours(hours.getInt("thinking"), hours.getInt("sleepy"), hours.getInt("oops")),
        days = root.getJSONArray("days").objects().map(::readDay),
        history = history.keys().asSequence().associateWith { measure ->
            val values = history.getJSONObject(measure)

            values.keys().asSequence().associateWith { day ->
                if (values.isNull(day)) null else values.getDouble(day)
            }
        },
        rollovers = root.optJSONObject("rollovers")?.let { o -> o.keys().asSequence().associateWith { o.getInt(it) } }.orEmpty(),
        level = Level(
            level = level.getInt("level"),
            into = level.getInt("into"),
            needed = level.getInt("needed"),
            badge = Badge(
                tier = badge.getInt("tier"),
                frame = badge.getString("frame"),
                band = badge.getInt("band"),
                gems = badge.getInt("gems"),
                rings = badge.getInt("rings"),
            ),
        ),
    )
}

private fun readDay(o: JSONObject): WidgetDay {
    val streak = o.getJSONObject("streak")
    val calendar = o.getJSONArray("calendar")

    return WidgetDay(
        day = o.getString("day"),
        streak = Streak(streak.getInt("current"), streak.getInt("longest"), streak.getInt("freezes")),
        frozenToday = o.getBoolean("frozenToday"),
        done = o.getBoolean("done"),
        bestToday = if (o.isNull("bestToday")) null else o.getInt("bestToday"),
        target = o.getInt("target"),
        newRecord = o.getBoolean("newRecord"),
        xpToday = o.getInt("xpToday"),
        month = o.getString("month"),
        calendar = (0 until calendar.length()).map { w ->
            val week = calendar.getJSONArray(w)

            (0 until week.length()).map { d -> if (week.isNull(d)) null else readCell(week.getJSONObject(d)) }
        },
        week = o.getJSONArray("week").objects().map(::readCell),
    )
}

private fun readCell(o: JSONObject) = WidgetCell(
    day = o.getString("day"),
    date = o.getInt("date"),
    state = o.getString("state"),
    today = o.getBoolean("today"),
    newBest = o.getBoolean("newBest"),
    joinLeft = o.getBoolean("joinLeft"),
    joinRight = o.getBoolean("joinRight"),
)

private fun JSONArray.objects(): List<JSONObject> = (0 until length()).map { getJSONObject(it) }
