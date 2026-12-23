package com.spidrun.app.widgets

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import androidx.core.graphics.PathParser

private const val UNITS = 64f

internal fun badgeTextSize(level: Int): Float =
    minOf(BadgeArt.TEXT_MAX, BadgeArt.TEXT_WIDTH / level.toString().length)

internal fun badgeBitmap(level: Int, badgePx: Int): Bitmap {
    val px = badgePx.coerceAtLeast(1)
    val bitmap = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    canvas.scale(px / UNITS, px / UNITS)

    for (layer in BadgeArt.layersAt(level)) {
        paint.color = layer.color
        canvas.drawPath(PathParser.createPathFromPathData(layer.path), paint)
    }

    paint.textSize = badgeTextSize(level)
    paint.textAlign = Paint.Align.CENTER
    paint.typeface = Typeface.create("sans-serif-black", Typeface.NORMAL)
    val text = level.toString()
    val baseline = 31f - (paint.ascent() + paint.descent()) / 2f
    paint.color = BadgeArt.LIP
    canvas.drawText(text, 32f, baseline + BadgeArt.TEXT_DEPTH, paint)
    paint.color = BadgeArt.INK
    canvas.drawText(text, 32f, baseline, paint)

    return bitmap
}
