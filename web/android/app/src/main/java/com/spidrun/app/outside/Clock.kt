package com.spidrun.app.outside

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.time.LocalDateTime
import java.time.ZoneId

private const val REDRAW = "com.spidrun.app.REDRAW"
private const val REMIND = "com.spidrun.app.REMIND"
// Just past it, so the day has already turned.
private const val LATER = 5L

/** Wakes the app for what changes by itself while it is closed. Android may be up to an hour late. */
object Clock {
    /** Plans the next of each, in the place of what was planned. */
    fun arm(context: Context) {
        val now = LocalDateTime.now()
        val feed = FeedStore(context).readFeed()

        plan(context, REDRAW, if (hasWidgets(context)) nextChange(now) else null)
        plan(context, REMIND, feed?.let { nextReminder(it, now) })
    }

    private fun plan(context: Context, action: String, at: LocalDateTime?) {
        val alarms = context.getSystemService(AlarmManager::class.java)
        val then = PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, ClockReceiver::class.java).setAction(action),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        if (at == null) {
            alarms.cancel(then)
            return
        }

        val moment = at.plusSeconds(LATER).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()

        if (action == REMIND) {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, moment, then)
        } else {
            // Nobody sees a widget on a phone that sleeps.
            alarms.set(AlarmManager.RTC, moment, then)
        }
    }
}

/** Also after a restart, an update, or when the phone's time jumps, as those lose or shift what was planned. */
class ClockReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        // Whatever woke it: planning anew forgets a reminder that is due and that Android hasn't got to yet.
        remind(context, LocalDateTime.now())

        if (intent.action != REMIND) {
            redrawAll(context)
        }

        Clock.arm(context)
    }
}
