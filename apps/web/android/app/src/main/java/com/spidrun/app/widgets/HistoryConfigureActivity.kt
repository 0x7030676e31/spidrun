package com.spidrun.app.widgets

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.LinearLayout
import android.widget.RadioButton
import android.widget.RadioGroup
import android.widget.ScrollView
import android.widget.TextView
import androidx.glance.appwidget.GlanceAppWidgetManager
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.launch

/** Picks a History widget's measure and range, when it's added from the launcher or reconfigured. */
class HistoryConfigureActivity : Activity() {
    private var widgetId = AppWidgetManager.INVALID_APPWIDGET_ID

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        widgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)

        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish()
            return
        }

        // Leaving without saving keeps the widget, with its settings or the default.
        setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId))

        val settings = WidgetSettings(this)

        // Pinned from the app: the app already asked, whether this screen or the pin callback claims.
        if (settings.claimPending(widgetId) != null || settings.justClaimed(widgetId)) {
            redrawAndFinish()
            return
        }

        setContentView(form(settings, settings.resolve(widgetId)))
    }

    private fun form(settings: WidgetSettings, current: HistorySettings): ScrollView {
        val snapshot = SnapshotStore.read(this)
        val night = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val dark = when (snapshot?.theme) {
            "dark" -> true
            "light" -> false
            else -> night
        }
        val colors = WidgetColors.forTheme(snapshot?.palette ?: "lime", dark)
        val tint = ColorStateList(
            arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
            intArrayOf(colors.accent.go, colors.muted),
        )

        fun title(text: String, size: Float) = TextView(this).apply {
            this.text = text
            setTextColor(colors.text)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
            typeface = Typeface.DEFAULT_BOLD
            setPadding(0, dp(20), 0, dp(8))
        }

        fun <T> choices(options: List<Pair<T, String>>, picked: T): Pair<RadioGroup, () -> T> {
            val group = RadioGroup(this)

            options.forEachIndexed { index, (value, label) ->
                group.addView(
                    RadioButton(this).apply {
                        id = index + 1
                        text = label
                        setTextColor(colors.text)
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                        buttonTintList = tint
                        minHeight = dp(48)
                        isChecked = value == picked
                    },
                )
            }

            return Pair(group) { options[group.checkedRadioButtonId - 1].first }
        }

        val (measures, measure) = choices(MEASURE_NAMES.toList(), current.measure)
        val (ranges, range) = choices(WidgetConstants.RANGES.map { it to "$it days" }, current.range)
        val save = Button(this).apply {
            text = "Save"
            isAllCaps = false
            setTextColor(colors.accent.ink)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            typeface = Typeface.DEFAULT_BOLD
            background = GradientDrawable().apply {
                setColor(colors.accent.go)
                cornerRadius = dp(14).toFloat()
            }
            setOnClickListener {
                settings.put(widgetId, HistorySettings(measure(), range()))
                redrawAndFinish()
            }
        }
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(24), dp(32), dp(24), dp(24))
            addView(title("History graph", 22f))
            addView(title("Measure", 15f))
            addView(measures)
            addView(title("Range", 15f))
            addView(ranges)
            addView(save, LinearLayout.LayoutParams(MATCH_PARENT, dp(52)).apply { topMargin = dp(24) })
        }

        return ScrollView(this).apply {
            setBackgroundColor(colors.bg)
            isFillViewport = true
            addView(column, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
            foregroundGravity = Gravity.TOP
        }
    }

    private fun redrawAndFinish() {
        MainScope().launch {
            redraw(this@HistoryConfigureActivity, HistoryWidget(), GlanceAppWidgetManager(this@HistoryConfigureActivity).getGlanceIdBy(widgetId))
            RedrawScheduler.arm(this@HistoryConfigureActivity)
            finish()
        }
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).toInt()
}
