package com.spidrun.app.widgets

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Typeface
import androidx.core.graphics.PathParser

/** What Badge.tsx draws for a level: the frame, its band colour, rings, gems and the number's size. */
data class BadgeLayers(val frame: String, val colour: Int, val rings: Int, val textSize: Float, val gemX: List<Int>)

fun badgeLayers(level: Int, badge: Badge): BadgeLayers =
    BadgeLayers(
        frame = badge.frame,
        colour = BadgeArt.BANDS.getOrElse(badge.band) { BadgeArt.BANDS[0] },
        rings = badge.rings,
        textSize = if (level >= 100) 18f else 24f,
        gemX = BadgeArt.GEM_X.take(badge.gems),
    )

/**
 * The badge as stacked images, bottom first. The edge, inner face and number are white masks to tint
 * with the theme's colours, so a widget can follow the phone between light and dark; the band art and
 * gems keep their own colour. `scale` is the images' size over the badge's own 64-unit box.
 */
class BadgeImages(
    val edge: Bitmap,
    val band: Bitmap,
    val face: Bitmap,
    val number: Bitmap,
    val gems: Bitmap,
    val scale: Float,
)

// A widget has no room for the rings past the third; the app draws them all.
private const val MAX_RINGS = 3
private const val UNITS = 64f

fun badgeImages(level: Int, badge: Badge, badgePx: Int): BadgeImages {
    val layers = badgeLayers(level, badge)
    val rings = minOf(layers.rings, MAX_RINGS)
    // Room around the 64-unit box for the rings and the edge, which sits 3 units low.
    val margin = maxOf(3f, 3f * rings + 1f)
    val scale = (UNITS + 2 * margin) / UNITS
    val px = Math.round(badgePx * scale)
    val frame = PathParser.createPathFromPathData(BadgeArt.FRAMES[layers.frame] ?: BadgeArt.FRAMES.getValue("circle"))

    fun layer(draw: Canvas.(Paint) -> Unit): Bitmap {
        val bitmap = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }

        canvas.scale(px / (UNITS + 2 * margin), px / (UNITS + 2 * margin))
        canvas.translate(margin, margin)
        canvas.draw(paint)

        return bitmap
    }

    return BadgeImages(
        edge = layer { paint -> drawPath(Path(frame).apply { offset(0f, 3f) }, paint) },
        band = layer { paint ->
            paint.color = layers.colour
            drawPath(frame, paint)

            paint.style = Paint.Style.STROKE
            paint.strokeWidth = 1.5f
            for (i in 0 until rings) {
                drawCircle(32f, 32f, 32f + 3 * (i + 1), paint)
            }
        },
        face = layer { paint ->
            val inner = Path(frame)

            inner.transform(Matrix().apply { setScale(0.72f, 0.72f, 32f, 32f) })
            drawPath(inner, paint)
        },
        number = layer { paint ->
            paint.textSize = layers.textSize
            paint.textAlign = Paint.Align.CENTER
            paint.typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            drawText(level.toString(), 32f, 40f, paint)
        },
        gems = layer { paint ->
            paint.color = layers.colour
            for (x in layers.gemX) {
                drawPath(
                    Path().apply {
                        moveTo(x.toFloat(), 47f)
                        rLineTo(3f, 3f)
                        rLineTo(-3f, 3f)
                        rLineTo(-3f, -3f)
                        close()
                    },
                    paint,
                )
            }
        },
        scale = scale,
    )
}
