package com.spidrun.app.widgets

import com.spidrun.app.R
import java.time.LocalDate
import java.time.LocalDateTime

enum class Mood(val drawable: Int) {
    WAVING(R.drawable.rho_waving),
    THINKING(R.drawable.rho_thinking),
    WORRIED(R.drawable.rho_worried),
    ANGRY(R.drawable.rho_angry),
    PROUD(R.drawable.rho_proud),
    CHEER(R.drawable.rho_cheer),
}

data class RhoWarnings(val worried: LocalDateTime, val angry: LocalDateTime)

fun warningTimes(deadline: LocalDateTime, hours: MoodHours): RhoWarnings =
    RhoWarnings(deadline.minusHours(hours.worriedLead.toLong()), deadline.minusHours(hours.angryLead.toLong()))

/** An unfinished day gets more urgent relative to its actual end, including after midnight. */
fun moodFor(day: WidgetDay, now: LocalDateTime, rolloverOn: (LocalDate) -> Int, hours: MoodHours): Mood {
    if (day.done) return if (day.newRecord) Mood.CHEER else Mood.PROUD

    val warnings = warningTimes(nextDayBoundary(now, rolloverOn), hours)

    return when {
        !now.isBefore(warnings.angry) -> Mood.ANGRY
        !now.isBefore(warnings.worried) -> Mood.WORRIED
        now.hour >= hours.thinking -> Mood.THINKING
        else -> Mood.WAVING
    }
}
