package com.spidrun.app.widgets

import androidx.compose.ui.graphics.Color
import androidx.glance.unit.ColorProvider
import androidx.glance.color.ColorProvider as DayNightColorProvider

/** The app's colours for a widget: fixed when the app's theme is, else following the phone. */
class WidgetPalette(
    val surface: ColorProvider,
    /** Opaque, unlike `line`: tinted shapes lose a colour's alpha. Tracks and empty dots use it. */
    val surface2: ColorProvider,
    val text: ColorProvider,
    val text2: ColorProvider,
    val muted: ColorProvider,
    val line: ColorProvider,
    val gold: ColorProvider,
    val frozen: ColorProvider,
    val flame: ColorProvider,
    val go: ColorProvider,
    val ink: ColorProvider,
    val link: ColorProvider,
    val bg: ColorProvider,
)

fun widgetPalette(theme: String?, palette: String?): WidgetPalette {
    val dark = WidgetColors.forTheme(palette ?: "lime", true)
    val light = WidgetColors.forTheme(palette ?: "lime", false)

    fun pick(of: (Colors) -> Int): ColorProvider =
        when (theme) {
            "dark" -> ColorProvider(Color(of(dark)))
            "light" -> ColorProvider(Color(of(light)))
            else -> DayNightColorProvider(day = Color(of(light)), night = Color(of(dark)))
        }

    return WidgetPalette(
        surface = pick { it.surface },
        surface2 = pick { it.surface2 },
        text = pick { it.text },
        text2 = pick { it.text2 },
        muted = pick { it.muted },
        line = pick { it.line },
        gold = pick { it.gold },
        frozen = pick { it.tier20 },
        flame = pick { it.heat2 },
        go = pick { it.accent.go },
        ink = pick { it.accent.ink },
        link = pick { it.accent.link },
        bg = pick { it.bg },
    )
}
