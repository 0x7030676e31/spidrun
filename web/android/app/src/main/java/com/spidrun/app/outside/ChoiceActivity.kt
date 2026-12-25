package com.spidrun.app.outside

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.util.TypedValue
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.LinearLayout
import android.widget.RadioButton
import android.widget.RadioGroup
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.content.res.ResourcesCompat
import com.spidrun.app.R

/** What a Progress widget shows, picked while it is added from the launcher or changed later. */
class ChoiceActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)

        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish()
            return
        }

        // Going back keeps the widget as it is.
        setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id))
        setContentView(form(Choices(this).of(id)) { choice ->
            Choices(this).keep(id, choice)
            redraw(this, AppWidgetManager.getInstance(this), Kind.PROGRESS, id)
            finish()
        })
    }

    private fun form(now: Choice, onPick: (Choice) -> Unit): ScrollView {
        val look = if (resources.getBoolean(R.bool.is_night)) Look.DARK else Look.LIGHT
        val (metrics, metric) = options("What to show", METRIC_NAMES.toList(), now.metric, look)
        val (spans, span) = options("How far back", SPANS.map { it to nameOfSpan(it) }, now.days, look)
        val done = Button(this).apply {
            text = "Done"
            isAllCaps = false
            stateListAnimator = null
            setTextColor(0xFFFFFFFF.toInt())
            letters(17f)
            background = GradientDrawable().apply {
                setColor(GREEN)
                cornerRadius = dp(16).toFloat()
            }
            setOnClickListener { onPick(Choice(metric(), span())) }
        }
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            fitsSystemWindows = true
            setPadding(dp(24), dp(24), dp(24), dp(24))
            addView(metrics)
            addView(spans)
            addView(done, LinearLayout.LayoutParams(MATCH_PARENT, dp(54)).apply { topMargin = dp(24) })
        }

        return ScrollView(this).apply {
            setBackgroundColor(look.ground)
            fitsSystemWindows = true
            addView(column, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        }
    }

    private fun <T> options(title: String, all: List<Pair<T, String>>, now: T, look: Look): Pair<LinearLayout, () -> T> {
        val group = RadioGroup(this)
        val tint = ColorStateList(
            arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
            intArrayOf(GREEN, look.dim),
        )

        all.forEachIndexed { i, (value, name) ->
            group.addView(
                RadioButton(this).apply {
                    id = i + 1
                    text = name
                    setTextColor(look.text)
                    letters(16f)
                    buttonTintList = tint
                    minHeight = dp(48)
                    setPadding(dp(8), 0, 0, 0)
                    isChecked = value == now
                },
                RadioGroup.LayoutParams(MATCH_PARENT, WRAP_CONTENT),
            )
        }

        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(
                TextView(this@ChoiceActivity).apply {
                    text = title
                    setTextColor(look.dim)
                    letters(15f)
                    setPadding(0, dp(16), 0, dp(4))
                },
            )
            addView(group)
        }

        return box to { all[group.checkedRadioButtonId - 1].first }
    }

    private fun TextView.letters(size: Float) {
        setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
        typeface = ResourcesCompat.getFont(context, R.font.nunito)
        fontVariationSettings = "'wght' ${Pen.BOLD}"
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
