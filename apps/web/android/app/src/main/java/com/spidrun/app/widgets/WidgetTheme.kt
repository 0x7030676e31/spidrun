package com.spidrun.app.widgets

import androidx.compose.ui.graphics.Color
import androidx.glance.unit.ColorProvider
import androidx.glance.color.ColorProvider as DayNightColorProvider

/**
 * The app's colours for a widget: fixed when the app's theme is, else following the phone.
 * All of them are opaque: a tinted shape drops a colour's alpha, so see-through colours are blended here.
 */
class WidgetPalette(private val theme: String?, palette: String?) {
    private val dark = WidgetColors.forTheme(palette ?: "lime", true)
    private val light = WidgetColors.forTheme(palette ?: "lime", false)

    fun pick(of: (Colors) -> Int): ColorProvider =
        when (theme) {
            "dark" -> ColorProvider(Color(of(dark)))
            "light" -> ColorProvider(Color(of(light)))
            else -> DayNightColorProvider(day = Color(of(light)), night = Color(of(dark)))
        }

    /** `top` at `amount` over `under`, as CSS's color-mix. */
    fun mix(top: (Colors) -> Int, amount: Float, under: (Colors) -> Int): ColorProvider =
        pick { blend(top(it), amount, under(it)) }

    val bg = pick { it.bg }
    val surface = pick { it.surface }
    val surface2 = pick { it.surface2 }
    val text = pick { it.text }
    val text2 = pick { it.text2 }
    val muted = pick { it.muted }
    val gold = pick { it.gold }
    val frozen = pick { it.tier20 }
    val flame = pick { it.heat2 }
    val edge = pick { it.edge }
    val go = pick { it.accent.go }
    val ink = pick { it.accent.ink }
    val link = pick { it.accent.link }
}

fun widgetPalette(theme: String?, palette: String?) = WidgetPalette(theme, palette)

/** Mixes two ARGB colours channel by channel; the result is opaque. */
fun blend(top: Int, amount: Float, under: Int): Int {
    fun channel(shift: Int): Int {
        val a = (top shr shift) and 0xFF
        val b = (under shr shift) and 0xFF

        return Math.round(a * amount + b * (1 - amount)) shl shift
    }

    return (0xFF shl 24) or channel(16) or channel(8) or channel(0)
}
