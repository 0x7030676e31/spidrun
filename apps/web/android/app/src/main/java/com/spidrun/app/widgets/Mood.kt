package com.spidrun.app.widgets

import com.spidrun.app.R

enum class Mood(val drawable: Int) {
    WAVING(R.drawable.rho_waving),
    THINKING(R.drawable.rho_thinking),
    SLEEPY(R.drawable.rho_sleepy),
    OOPS(R.drawable.rho_oops),
    PROUD(R.drawable.rho_proud),
    CHEER(R.drawable.rho_cheer),
}

/**
 * Rho's mood at `hour` (local, 0-23): proud once done, cheering a record; otherwise more worried as the
 * day runs out. Hours before the rollover still belong to yesterday, so they are the latest of all.
 */
fun moodFor(day: WidgetDay, hour: Int, rollover: Int, hours: MoodHours): Mood =
    when {
        day.done && day.newRecord -> Mood.CHEER
        day.done -> Mood.PROUD
        hour < rollover || hour >= hours.oops -> Mood.OOPS
        hour >= hours.sleepy -> Mood.SLEEPY
        hour >= hours.thinking -> Mood.THINKING
        else -> Mood.WAVING
    }
