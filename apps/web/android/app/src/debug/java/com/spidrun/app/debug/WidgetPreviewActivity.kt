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
import com.spidrun.app.widgets.LevelWidgetReceiver
import com.spidrun.app.widgets.StreakWidgetReceiver
import com.spidrun.app.widgets.TodayWidgetReceiver
import com.spidrun.app.widgets.updateAllWidgets
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.launch

/**
 * Shows every widget at the sizes a launcher would give it. Needs
 * `adb shell appwidget grantbind --package com.spidrun.app` once.
 */
class WidgetPreviewActivity : Activity() {
    private lateinit var host: AppWidgetHost

    private val previews = listOf(
        StreakWidgetReceiver::class.java to SizeF(180f, 80f),
        StreakWidgetReceiver::class.java to SizeF(180f, 180f),
        StreakWidgetReceiver::class.java to SizeF(380f, 180f),
        TodayWidgetReceiver::class.java to SizeF(280f, 80f),
        LevelWidgetReceiver::class.java to SizeF(180f, 80f),
        LevelWidgetReceiver::class.java to SizeF(180f, 180f),
        CalendarWidgetReceiver::class.java to SizeF(280f, 290f),
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        host = AppWidgetHost(this, HOST_ID)
        host.deleteHost()

        val manager = AppWidgetManager.getInstance(this)
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(40f), dp(16f), dp(16f))
        }

        previews.forEach { (receiver, size) ->
            val id = host.allocateAppWidgetId()

            manager.bindAppWidgetIdIfAllowed(id, ComponentName(this, receiver))

            val view = host.createView(this, id, manager.getAppWidgetInfo(id))

            view.updateAppWidgetSize(Bundle(), listOf(size))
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
