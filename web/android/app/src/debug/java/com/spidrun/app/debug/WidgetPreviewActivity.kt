package com.spidrun.app.debug

import android.app.Activity
import android.appwidget.AppWidgetHost
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.os.Bundle
import android.util.SizeF
import android.util.TypedValue
import android.widget.LinearLayout
import android.widget.ScrollView
import com.spidrun.app.widgets.CalendarWidgetReceiver
import com.spidrun.app.widgets.HistorySettings
import com.spidrun.app.widgets.HistoryWidgetReceiver
import com.spidrun.app.widgets.LevelWidgetReceiver
import com.spidrun.app.widgets.StreakWidgetReceiver
import com.spidrun.app.widgets.TodayWidgetReceiver
import com.spidrun.app.widgets.WidgetSettings
import com.spidrun.app.widgets.requestPinWidget
import com.spidrun.app.widgets.updateAllWidgets
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.launch

/**
 * Shows every widget at the sizes a launcher would give it. Needs
 * `adb shell appwidget grantbind --package com.spidrun.app` once.
 */
class WidgetPreviewActivity : Activity() {
    private lateinit var host: AppWidgetHost

    // Each widget once, at its default size: `--ez defaults true`, for the picker previews.
    private val defaults = listOf(
        StreakWidgetReceiver::class.java to SizeF(180f, 180f),
        TodayWidgetReceiver::class.java to SizeF(280f, 80f),
        LevelWidgetReceiver::class.java to SizeF(180f, 180f),
        HistoryWidgetReceiver::class.java to SizeF(380f, 180f),
        CalendarWidgetReceiver::class.java to SizeF(280f, 290f),
    )

    // Each widget at the smallest size a phone launcher gives it (the XML minimums only pick cell
    // counts; one row is 60 dp or more): `--ez smallest true`.
    private val smallest = listOf(
        StreakWidgetReceiver::class.java to SizeF(140f, 60f),
        TodayWidgetReceiver::class.java to SizeF(140f, 60f),
        LevelWidgetReceiver::class.java to SizeF(140f, 60f),
        HistoryWidgetReceiver::class.java to SizeF(220f, 130f),
        CalendarWidgetReceiver::class.java to SizeF(250f, 250f),
    )

    // A real phone's cells (moto g86, about 94 × 66 dp each): `--ez phone true`.
    private val phone = listOf(
        StreakWidgetReceiver::class.java to SizeF(181f, 66f),
        StreakWidgetReceiver::class.java to SizeF(181f, 133f),
        StreakWidgetReceiver::class.java to SizeF(375f, 133f),
        TodayWidgetReceiver::class.java to SizeF(181f, 66f),
        TodayWidgetReceiver::class.java to SizeF(375f, 66f),
        TodayWidgetReceiver::class.java to SizeF(281f, 133f),
        LevelWidgetReceiver::class.java to SizeF(181f, 66f),
        LevelWidgetReceiver::class.java to SizeF(181f, 133f),
        LevelWidgetReceiver::class.java to SizeF(281f, 133f),
        HistoryWidgetReceiver::class.java to SizeF(281f, 133f),
        HistoryWidgetReceiver::class.java to SizeF(375f, 133f),
        CalendarWidgetReceiver::class.java to SizeF(281f, 200f),
        CalendarWidgetReceiver::class.java to SizeF(375f, 270f),
    )

    private val all = listOf(
        StreakWidgetReceiver::class.java to SizeF(180f, 80f),
        StreakWidgetReceiver::class.java to SizeF(180f, 180f),
        StreakWidgetReceiver::class.java to SizeF(380f, 180f),
        TodayWidgetReceiver::class.java to SizeF(280f, 80f),
        LevelWidgetReceiver::class.java to SizeF(180f, 80f),
        LevelWidgetReceiver::class.java to SizeF(180f, 180f),
        CalendarWidgetReceiver::class.java to SizeF(280f, 290f),
        HistoryWidgetReceiver::class.java to SizeF(380f, 180f),
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // `--es pin history --es measure digits --ei range 60` asks the launcher to pin, as the app would.
        intent.getStringExtra("pin")?.let { kind ->
            requestPinWidget(this, kind, HistorySettings(intent.getStringExtra("measure") ?: "best", intent.getIntExtra("range", 30)))
            finish()
            return
        }

        host = AppWidgetHost(this, HOST_ID)
        host.deleteHost()

        val manager = AppWidgetManager.getInstance(this)
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(40f), dp(16f), dp(16f))
        }

        val previews = when {
            intent.getBooleanExtra("defaults", false) -> defaults
            intent.getBooleanExtra("smallest", false) -> smallest
            intent.getBooleanExtra("phone", false) -> phone
            else -> all
        }

        previews.forEach { (receiver, size) ->
            val id = host.allocateAppWidgetId()

            manager.bindAppWidgetIdIfAllowed(id, ComponentName(this, receiver))

            // `--es history pace:14` sets the History widget's measure and range.
            intent.getStringExtra("history")?.takeIf { receiver == HistoryWidgetReceiver::class.java }?.let {
                WidgetSettings(this).put(id, HistorySettings(it.substringBefore(":"), it.substringAfter(":").toInt()))
            }

            val view = host.createView(this, id, manager.getAppWidgetInfo(id))

            // The min and max keys too, as a launcher sends them; Glance falls back to them.
            val options = Bundle().apply {
                putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, size.width.toInt())
                putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, size.width.toInt())
                putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, size.height.toInt())
                putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, size.height.toInt())
            }

            view.updateAppWidgetSize(options, listOf(size))
            column.addView(view, LinearLayout.LayoutParams(dp(size.width), dp(size.height)).apply { bottomMargin = dp(12f) })
        }

        setContentView(ScrollView(this).apply { addView(column) })
        MainScope().launch { updateAllWidgets(this@WidgetPreviewActivity) }
    }

    override fun onStart() {
        super.onStart()
        host.startListening()
    }

    override fun onStop() {
        super.onStop()
        host.stopListening()
    }

    private fun dp(value: Float): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value, resources.displayMetrics).toInt()

    private companion object {
        const val HOST_ID = 7314
    }
}
