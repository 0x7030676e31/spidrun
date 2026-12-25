package com.spidrun.app.outside

import java.time.LocalDate
import java.time.LocalTime
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** What the phone shows of the app while it is closed. The web app writes it; see `web/src/lib/outside.ts`. */
data class Feed(
    /** "light", "dark" or "system". */
    val theme: String,
    val isNew: Boolean,
    val level: Level,
    val goal: Goal,
    /** Today and the days after it, as they are if nothing is typed. */
    val days: List<Day>,
    val reminders: Reminders,
    val shortcuts: List<Shortcut>,
) {
    fun on(date: LocalDate): Day? = days.firstOrNull { it.day == date }
}

data class Level(val level: Int, val left: Int, val share: Float)

data class Goal(val best: Int, val at: Int)

data class Day(
    val day: LocalDate,
    val streak: Int,
    val done: Boolean,
    val goal: Int,
    val freezes: Int,
    val heat: Heat,
    val marks: Map<LocalDate, Mark>,
    /** By what is measured, then by how many days. */
    val charts: Map<String, Map<Int, Chart>>,
)

enum class Mark { DONE, FROZEN, PLAYED }

/** The streak's colors: its accent, the outer flame from top to foot, and the core. */
data class Heat(val ink: Int, val outer: List<Int>, val core: Int)

data class Chart(val points: List<Double?>, val all: Double?, val from: LocalDate)

/** Null and false are off. */
data class Reminders(val daily: LocalTime?, val streak: Boolean)

data class Shortcut(val id: String, val name: String, val route: String)

private const val VERSION = 2

/** Null when it is broken or of a version this build doesn't know. */
fun parseFeed(json: String): Feed? =
    try {
        JSONObject(json).takeIf { it.getInt("version") == VERSION }?.let(::readFeed)
    } catch (_: JSONException) {
        null
    }

private fun readFeed(root: JSONObject): Feed {
    val level = root.getJSONObject("level")
    val goal = root.getJSONObject("goal")
    val reminders = root.getJSONObject("reminders")

    return Feed(
        theme = root.getString("theme"),
        isNew = root.getBoolean("isNew"),
        level = Level(level.getInt("level"), level.getInt("left"), level.getDouble("share").toFloat()),
        goal = Goal(goal.getInt("best"), goal.getInt("at")),
        days = root.getJSONArray("days").objects().map(::readDay),
        reminders = Reminders(
            daily = if (reminders.isNull("daily")) null else LocalTime.parse(reminders.getString("daily")),
            streak = reminders.getBoolean("streak"),
        ),
        shortcuts = root.getJSONArray("shortcuts").objects()
            .map { Shortcut(it.getString("id"), it.getString("name"), it.getString("route")) },
    )
}

private fun readDay(day: JSONObject): Day {
    val heat = day.getJSONObject("heat")
    val outer = heat.getJSONArray("outer")

    return Day(
        day = LocalDate.parse(day.getString("day")),
        streak = day.getInt("streak"),
        done = day.getBoolean("done"),
        goal = day.getInt("goal"),
        freezes = day.getInt("freezes"),
        heat = Heat(
            ink = colorOf(heat.getString("ink")),
            outer = List(outer.length()) { colorOf(outer.getString(it)) },
            core = colorOf(heat.getString("core")),
        ),
        marks = day.getJSONObject("marks").entries { marks, key -> Mark.valueOf(marks.getString(key).uppercase()) }
            .mapKeys { LocalDate.parse(it.key) },
        charts = day.getJSONObject("charts").entries { charts, metric ->
            charts.getJSONObject(metric).entries { spans, span -> readChart(spans.getJSONObject(span)) }
                .mapKeys { it.key.toInt() }
        },
    )
}

private fun readChart(chart: JSONObject): Chart {
    val points = chart.getJSONArray("points")

    return Chart(
        points = List(points.length()) { if (points.isNull(it)) null else points.getDouble(it) },
        all = if (chart.isNull("all")) null else chart.getDouble("all"),
        from = LocalDate.parse(chart.getString("from")),
    )
}

/** From "#rrggbb". */
private fun colorOf(hex: String): Int = 0xFF000000.toInt() or hex.drop(1).toInt(16)

private fun JSONArray.objects(): List<JSONObject> = List(length()) { getJSONObject(it) }

private fun <T> JSONObject.entries(read: (JSONObject, String) -> T): Map<String, T> =
    keys().asSequence().associateWith { read(this, it) }
