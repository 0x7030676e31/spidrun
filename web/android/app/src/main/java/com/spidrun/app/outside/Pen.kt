package com.spidrun.app.outside

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import androidx.core.content.res.ResourcesCompat
import androidx.core.graphics.ColorUtils
import androidx.core.graphics.PathParser
import com.spidrun.app.R
import java.util.Locale

/** The ground of a widget and what is written on it. Widgets stay green whatever color the app has. */
enum class Look(val ground: Int, val text: Int, val dim: Int, val key: Int) {
    DARK(0xFF1B242A.toInt(), 0xFFEEF3F6.toInt(), 0xFF9AABB4.toInt(), 0xFF2C3A42.toInt()),
    LIGHT(0xFFFFFFFF.toInt(), 0xFF27343B.toInt(), 0xFF66767F.toInt(), 0xFFE6EBEE.toInt()),
}

const val GREEN = 0xFF58CC02.toInt()
const val ON_GREEN = 0xFF102400.toInt()
const val ICE = 0xFF5CC4FA.toInt()

private const val WHITE = 0xFFFFFFFF.toInt()
private const val COLD = 0xFF7D8F99.toInt()
private const val COLD_CORE = 0xFFB6C4CB.toInt()

private const val FLAME =
    "M13.2 1.5C13.5 5 15.7 6.8 17.5 8.9 19.3 11 20.6 12.9 20.6 15.3A8.6 8.6 0 0 1 3.4 15.3C3.4 12.3 4.6 10 6.2 8 7.2 9.6 8 10.3 9.2 10.5 8.8 6.8 10.3 3.7 13.2 1.5Z"
private const val FLAME_CORE =
    "M12.3 11.8C12.8 13.7 16.2 14.7 16.2 17.6A4.2 4.2 0 0 1 7.8 17.6C7.8 15.2 10.6 14.3 12.3 11.8Z"

fun mix(top: Int, amount: Float, under: Int): Int = ColorUtils.blendARGB(under, top, amount)

fun count(n: Int): String = String.format(Locale.US, "%,d", n)

enum class Side { LEFT, MIDDLE, RIGHT }

/** Draws the parts widgets are made of. All sizes are in the widget's own units, `width` by `height` of them. */
class Pen(
    context: Context,
    private val canvas: Canvas,
    val width: Float,
    val height: Float,
    val look: Look,
    private val pictures: FeedStore,
) {
    private val font: Typeface? = ResourcesCompat.getFont(context, R.font.nunito)
    /** By weight, as a paint takes one only once for good. */
    private val letters = mutableMapOf<Int, Paint>()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

    private fun letters(size: Float, weight: Int): Paint =
        letters.getOrPut(weight) {
            Paint(Paint.ANTI_ALIAS_FLAG).apply {
                typeface = font
                // Otherwise widths are rounded to whole units, which the canvas then makes larger.
                isLinearText = true
                isSubpixelText = true
                fontVariationSettings = "'wght' $weight"
                fontFeatureSettings = "tnum"
                letterSpacing = if (weight >= HEAVY) -0.015f else 0f
            }
        }.apply { textSize = size }

    private fun widthOf(text: String, size: Float, weight: Int = BOLD): Float = letters(size, weight).measureText(text)

    /** One line whose top is at `y`, smaller until it fits into `room`. Returns how wide it became. */
    fun text(
        text: String,
        x: Float,
        y: Float,
        size: Float,
        color: Int,
        weight: Int = BOLD,
        side: Side = Side.LEFT,
        room: Float = width - 2 * PAD,
    ): Float {
        val fits = minOf(1f, room / widthOf(text, size, weight).coerceAtLeast(1f))
        val ink = letters(size * fits, weight)
        val wide = ink.measureText(text)
        ink.color = color
        // Capitals and digits are in the middle of their line.
        val baseline = y + size * 0.5f + size * fits * 0.355f
        val start = when (side) {
            Side.LEFT -> x
            Side.MIDDLE -> x - wide / 2
            Side.RIGHT -> x - wide
        }
        canvas.drawText(text, start, baseline, ink)

        return wide
    }

    private fun fill(color: Int): Paint =
        paint.apply {
            shader = null
            style = Paint.Style.FILL
            this.color = color
        }

    private fun stroke(color: Int, thick: Float): Paint =
        fill(color).apply {
            style = Paint.Style.STROKE
            strokeWidth = thick
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }

    fun box(x: Float, y: Float, w: Float, h: Float, round: Float, color: Int) =
        canvas.drawRoundRect(RectF(x, y, x + w, y + h), round, round, fill(color))

    fun frame(x: Float, y: Float, w: Float, h: Float, thick: Float, color: Int) {
        val half = thick / 2
        canvas.drawRoundRect(RectF(x + half, y + half, x + w - half, y + h - half), h / 2, h / 2, stroke(color, thick))
    }

    fun disc(x: Float, y: Float, radius: Float, color: Int) = canvas.drawCircle(x, y, radius, fill(color))

    /** Its outside is `radius` from the middle. */
    fun ring(x: Float, y: Float, radius: Float, thick: Float, color: Int) =
        canvas.drawCircle(x, y, radius - thick / 2, stroke(color, thick))

    /** The part of a ring that begins at the top and goes round to the right. */
    fun arc(x: Float, y: Float, radius: Float, thick: Float, share: Float, color: Int) {
        val r = radius - thick / 2
        canvas.drawArc(RectF(x - r, y - r, x + r, y + r), -90f, 360 * share, false, stroke(color, thick))
    }

    /** Everything under the line, down to the widget's edge. */
    fun ground(points: List<Pair<Float, Float>>, color: Int) {
        val path = Path().apply {
            moveTo(points.first().first, height)
            points.forEach { (x, y) -> lineTo(x, y) }
            lineTo(points.last().first, height)
            close()
        }
        canvas.drawPath(path, fill(color))
    }

    fun tick(x: Float, y: Float, size: Float, color: Int) {
        val path = Path().apply {
            moveTo(x - size * 0.36f, y + size * 0.02f)
            lineTo(x - size * 0.1f, y + size * 0.28f)
            lineTo(x + size * 0.38f, y - size * 0.24f)
        }
        canvas.drawPath(path, stroke(color, size * 0.2f))
    }

    fun line(points: List<Pair<Float, Float>?>, thick: Float, color: Int) {
        val path = Path()
        var isDrawing = false

        for (point in points) {
            when {
                point == null -> isDrawing = false
                isDrawing -> path.lineTo(point.first, point.second)
                else -> {
                    path.moveTo(point.first, point.second)
                    // So a day on its own is a dot.
                    path.lineTo(point.first + 0.01f, point.second)
                    isDrawing = true
                }
            }
        }

        canvas.drawPath(path, stroke(color, thick))
    }

    fun picture(name: String, x: Float, y: Float, w: Float, h: Float = w) {
        val picture: Bitmap = pictures.picture(name) ?: return
        canvas.drawBitmap(picture, null, RectF(x, y, x + w, y + h), fill(WHITE))
    }

    /** The app's bar, with the light along its top. */
    fun bar(x: Float, y: Float, w: Float, h: Float, share: Float) {
        box(x, y, w, h, h / 2, look.key)

        if (share > 0) {
            val full = maxOf(h, w * share.coerceAtMost(1f))
            box(x, y, full, h, h / 2, GREEN)

            if (full > 2.4f * h) {
                box(x + h * 0.6f, y + h * 0.24f, full - 1.2f * h, h * 0.24f, h * 0.12f, mix(WHITE, 0.32f, GREEN))
            }
        }
    }

    fun flame(x: Float, y: Float, size: Float, heat: Heat?) {
        val outer = heat?.outer ?: listOf(COLD)
        canvas.save()
        canvas.translate(x, y)
        canvas.scale(size / 24, size / 24)
        canvas.drawPath(PathParser.createPathFromPathData(FLAME), fill(outer.first()).apply {
            if (outer.size > 1) {
                shader = LinearGradient(0f, 2f, 0f, 23f, outer.toIntArray(), null, Shader.TileMode.CLAMP)
            }
        })
        canvas.drawPath(PathParser.createPathFromPathData(FLAME_CORE), fill(heat?.core ?: COLD_CORE))
        canvas.restore()
    }

    companion object {
        const val PAD = 16f
        const val BOLD = 800
        const val HEAVY = 1000
    }
}
