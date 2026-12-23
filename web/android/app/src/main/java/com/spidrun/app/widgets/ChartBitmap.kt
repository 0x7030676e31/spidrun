package com.spidrun.app.widgets

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import kotlin.math.floor
import kotlin.math.log10
import kotlin.math.pow

// As HistoryChart.tsx: bars take 8 of each 10 units, and a stretch of a line this short gets dots.
private const val BAR_SHARE = 0.8f
private const val SHORT_STRETCH = 3
private const val FADED = 140
// The line's half width, kept clear at the top and bottom so it isn't cut.
private const val LINE_DP = 2.5f
private const val DOT_DP = 3f

/**
 * The History chart as two alpha masks the size of the plot: the gridlines, to tint with the text
 * colour, and the data, to tint with the accent. Masks let the chart follow the phone's theme.
 */
class ChartImages(val grid: Bitmap, val data: Bitmap)

/** A round top for the axis: 1, 2 or 5 times a power of ten, at least the largest value. */
fun niceMax(max: Double): Double {
    if (max <= 0) {
        return 1.0
    }

    val power = 10.0.pow(floor(log10(max)))

    return listOf(1, 2, 5, 10).map { it * power }.firstOrNull { it >= max } ?: (10 * power)
}

fun chartImages(window: List<Double?>, bars: Boolean, widthPx: Int, heightPx: Int, density: Float): ChartImages {
    val grid = Bitmap.createBitmap(widthPx, heightPx, Bitmap.Config.ALPHA_8)
    val data = Bitmap.createBitmap(widthPx, heightPx, Bitmap.Config.ALPHA_8)
    val pad = if (bars) 0f else (LINE_DP + DOT_DP) * density
    val plot = heightPx - 2 * pad
    val top = niceMax(window.filterNotNull().maxOrNull() ?: 0.0)
    val column = widthPx.toFloat() / window.size

    fun y(value: Double) = pad + plot - (value / top * plot).toFloat()

    // Gridlines at half and full height, hairlines at the app's --line strength.
    Canvas(grid).apply {
        val paint = Paint().apply { alpha = 0x24 }
        val hairline = maxOf(1f, density * 0.75f)

        drawRect(0f, pad, widthPx.toFloat(), pad + hairline, paint)
        drawRect(0f, pad + plot / 2, widthPx.toFloat(), pad + plot / 2 + hairline, paint)
    }

    Canvas(data).apply {
        if (bars) {
            drawBars(window, column, ::y, heightPx.toFloat())
        } else {
            drawLine(window, column, ::y, density)
        }
    }

    return ChartImages(grid, data)
}

private fun Canvas.drawBars(window: List<Double?>, column: Float, y: (Double) -> Float, bottom: Float) {
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    val inset = column * (1 - BAR_SHARE) / 2

    window.forEachIndexed { index, value ->
        if (value == null || value <= 0) {
            return@forEachIndexed
        }

        // The newest bar, today's, at full strength; the rest faded, as in the app.
        paint.alpha = if (index == window.lastIndex) 255 else FADED
        drawRect(index * column + inset, y(value), (index + 1) * column - inset, bottom, paint)
    }
}

private fun Canvas.drawLine(window: List<Double?>, column: Float, y: (Double) -> Float, density: Float) {
    val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = LINE_DP * density
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    val path = Path()
    var stretch = mutableListOf<Int>()

    fun x(index: Int) = (index + 0.5f) * column

    // A short stretch can't show its days as a line, so its points get dots.
    fun endStretch() {
        if (stretch.size in 1..SHORT_STRETCH) {
            stretch.forEach { drawCircle(x(it), y(window[it] ?: 0.0), DOT_DP * density, fill) }
        }
        stretch = mutableListOf()
    }

    window.forEachIndexed { index, value ->
        if (value == null) {
            endStretch()
            return@forEachIndexed
        }

        if (stretch.isEmpty()) {
            path.moveTo(x(index), y(value))
        } else {
            path.lineTo(x(index), y(value))
        }
        stretch.add(index)
    }
    endStretch()
    drawPath(path, stroke)
}
