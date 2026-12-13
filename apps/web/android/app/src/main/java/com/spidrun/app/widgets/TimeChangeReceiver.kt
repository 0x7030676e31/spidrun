package com.spidrun.app.widgets

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/** Redraws and re-plans when the clock, date or time zone jumps, and after a restart or an update. */
class TimeChangeReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()

        CoroutineScope(Dispatchers.Default).launch {
            try {
                updateAllWidgets(context)
                RedrawScheduler.arm(context)
            } finally {
                pending.finish()
            }
        }
    }
}
