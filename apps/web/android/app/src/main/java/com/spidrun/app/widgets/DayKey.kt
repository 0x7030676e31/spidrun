package com.spidrun.app.widgets

import java.time.LocalDateTime

/** The app's day for `now`: the local date `rollover` hours earlier, as core's dayKeyFor. */
fun dayKeyAt(now: LocalDateTime, rollover: Int): String =
    now.minusHours(rollover.toLong()).toLocalDate().toString()
