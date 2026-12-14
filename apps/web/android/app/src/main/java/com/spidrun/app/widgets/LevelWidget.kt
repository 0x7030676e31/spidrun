package com.spidrun.app.widgets

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.LocalSize
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.text.FontFamily
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle

private val BADGE_SIZE = 76.dp
private val SMALL_BADGE_SIZE = 44.dp
private val BAR_HEIGHT = 10.dp
// Below this height the widget is 2×1: the badge and the bar.
private val TALL = 110.dp
private val GAP = 8.dp

class LevelWidget : SpidrunWidget() {
    @Composable
    override fun Content(context: Context, appWidgetId: Int) {
        val current = currentEntry(context)

        if (current == null) {
            StaleContent(context, widgetPalette(null, null))
        } else {
            LevelContent(context, current, widgetPalette(current.snapshot.theme, current.snapshot.palette))
        }
    }
}

class LevelWidgetReceiver : SpidrunWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = LevelWidget()
}

@Composable
private fun LevelContent(context: Context, current: Current, p: WidgetPalette) {
    val size = LocalSize.current
    val level = current.snapshot.level
    val card = GlanceModifier
        .fillMaxSize()
        .card(p.surface)
        .clickable(launchRoute(context, "/profile"))
    val modifier = card.padding(WIDGET_PADDING)

    if (size.height < TALL) {
        val barWidth = size.width - WIDGET_PADDING * 2 - SMALL_BADGE_SIZE - 12.dp

        // No vertical padding: the badge's edge needs the height.
        Row(card.padding(horizontal = WIDGET_PADDING), verticalAlignment = Alignment.CenterVertically) {
            BadgeImage(context, level, SMALL_BADGE_SIZE, p)
            Spacer(GlanceModifier.width(12.dp))
            XpBar(level, barWidth, p)
        }
        return
    }

    // The badge gives way on a narrow 2×2, so "+N" keeps its room beside it, and on a short one,
    // so the bar and the line under it keep theirs; the line goes first when even that is too tight.
    val xp = "+${current.day.xpToday}"
    val xpSize = if (xp.length <= 4) 24f else 20f
    val fit = TextFit(context)
    val line = fit.height(13f, 500)
    val beside = fit.height(xpSize, 700) + line
    val inner = size.height - WIDGET_PADDING * 2
    val showRemaining = inner - BAR_HEIGHT - GAP * 2 - line >= maxOf(SMALL_BADGE_SIZE, beside)
    val badgeRoom = inner - BAR_HEIGHT - GAP - if (showRemaining) GAP + line else 0.dp
    val badgeSize = minOf(BADGE_SIZE, size.width * 0.36f, badgeRoom)

    Column(modifier) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            BadgeImage(context, level, badgeSize, p)
            Spacer(GlanceModifier.width(12.dp))
            Column {
                Text(
                    xp,
                    style = TextStyle(color = p.link, fontSize = xpSize.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace),
                    maxLines = 1,
                )
                Text("XP today", style = TextStyle(color = p.text2, fontSize = 13.sp, fontWeight = FontWeight.Medium), maxLines = 1)
            }
        }
        Spacer(GlanceModifier.defaultWeight())
        XpBar(level, size.width - WIDGET_PADDING * 2, p)
        if (showRemaining) {
            Spacer(GlanceModifier.height(GAP))
            Text(
                "${level.needed - level.into} XP to level ${level.level + 1}",
                style = TextStyle(color = p.text2, fontSize = 13.sp, fontWeight = FontWeight.Medium),
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun XpBar(level: Level, width: Dp, p: WidgetPalette) {
    val filled = if (level.needed <= 0) 0f else (level.into.toFloat() / level.needed).coerceIn(0f, 1f)

    Box(GlanceModifier.fillMaxWidth().height(BAR_HEIGHT).pill(p.surface2)) {
        if (filled > 0f) {
            Box(GlanceModifier.width(width * filled).height(BAR_HEIGHT).pill(p.go)) {}
        }
    }
}

/** The badge as in the app, with the level number on it; the only place the level appears. */
@Composable
private fun BadgeImage(context: Context, level: Level, size: Dp, p: WidgetPalette) {
    val density = context.resources.displayMetrics.density
    val images = badgeImages(level.level, level.badge, Math.round(size.value * density))
    val full = GlanceModifier.size(size * images.scale)

    // The rings and the edge overhang the badge's own box; the negative margin Glance lacks is
    // made up by letting the images run into the card's padding.
    Box(GlanceModifier.size(size), contentAlignment = Alignment.Center) {
        Box(full) {
            Image(ImageProvider(images.edge), null, full, colorFilter = ColorFilter.tint(p.edge))
            Image(ImageProvider(images.band), null, full)
            Image(ImageProvider(images.face), null, full, colorFilter = ColorFilter.tint(p.surface))
            Image(ImageProvider(images.number), null, full, colorFilter = ColorFilter.tint(p.text))
            Image(ImageProvider(images.gems), null, full)
        }
    }
}
