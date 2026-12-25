package com.spidrun.app.outside

import android.content.Context

/** In core's names, in the order the app has them. */
val METRIC_NAMES: Map<String, String> =
    linkedMapOf("distance" to "Distance", "digits" to "Digits", "pace" to "Pace", "accuracy" to "Accuracy")
val SPANS: List<Int> = listOf(7, 30, 90, YEAR)

const val YEAR = 365

fun nameOfSpan(days: Int): String = if (days == YEAR) "1 year" else "$days days"

/** What a Progress widget shows. */
data class Choice(val metric: String, val days: Int) {
    override fun toString(): String = "$metric:$days"

    companion object {
        val FIRST = Choice("distance", 30)

        fun read(text: String?): Choice? {
            val (metric, days) = text?.split(":")?.takeIf { it.size == 2 } ?: return null

            return Choice(metric, days.toIntOrNull() ?: 0).takeIf { it.metric in METRIC_NAMES && it.days in SPANS }
        }
    }
}

/** Each Progress widget on the home screen keeps its own. */
class Choices(context: Context) {
    private val kept = context.getSharedPreferences("widget-choices", Context.MODE_PRIVATE)

    fun of(id: Int): Choice = Choice.read(kept.getString(id.toString(), null)) ?: Choice.FIRST

    fun keep(id: Int, choice: Choice) = kept.edit().putString(id.toString(), choice.toString()).apply()

    fun forget(ids: IntArray) = kept.edit().apply { ids.forEach { remove(it.toString()) } }.apply()
}
