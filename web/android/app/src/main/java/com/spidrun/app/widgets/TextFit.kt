package com.spidrun.app.widgets

import android.content.Context
import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Measures widget text in the phone's own system font, the one the widget's text views draw with,
 * so a layout can tell what fits instead of guessing line heights that vary by phone.
 */
class TextFit(context: Context) {
    private val density = context.resources.displayMetrics.density
    private val fontScale = context.resources.configuration.fontScale

    /** `weight` as in CSS: 400 regular, 500 medium, 700 bold. */
    private fun paint(sp: Float, weight: Int): Paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = sp * density * fontScale
        typeface = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            Typeface.create(Typeface.DEFAULT, weight, false)
        } else if (weight >= 600) {
            Typeface.DEFAULT_BOLD
        } else {
            Typeface.DEFAULT
        }
    }

    /** The height of `lines` lines, with the padding a text view adds above the first and below the last. */
    fun height(sp: Float, weight: Int, lines: Int = 1): Dp {
        val m = paint(sp, weight).fontMetrics
        val px = (m.bottom - m.top) + (lines - 1) * (m.descent - m.ascent)

        return (px / density).dp
    }

    /** How many lines `text` wraps to in `width`, breaking between words. */
    fun lines(text: String, sp: Float, weight: Int, width: Dp): Int {
        val paint = paint(sp, weight)
        val room = width.value * density
        val space = paint.measureText(" ")
        var lines = 1
        var used = 0f

        for (word in text.split(" ")) {
            val w = paint.measureText(word)

            used = when {
                used == 0f -> w
                used + space + w <= room -> used + space + w
                else -> {
                    lines++
                    w
                }
            }
        }

        return lines
    }
}
