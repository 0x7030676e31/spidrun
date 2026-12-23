package com.spidrun.app.widgets

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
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
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle

private val BADGE_SIZE = 76.dp
private val SMALL_BADGE_SIZE = 44.dp
private val BAR_HEIGHT = 10.dp
// Below this height the widget is 2×1: the badge and progress.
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
    val horizontalPadding = minOf(WIDGET_PADDING, size.width * 0.09f)
    val contentWidth = size.width - horizontalPadding * 2
    val modifier = card.padding(horizontal = horizontalPadding, vertical = WIDGET_PADDING)
    val fit = TextFit(context)

    if (size.height < TALL) {
        val badgeSize = minOf(SMALL_BADGE_SIZE, size.width * 0.32f, size.height)
        val barWidth = (contentWidth - badgeSize - GAP).coerceAtLeast(1.dp)

        Row(card.padding(horizontal = horizontalPadding), verticalAlignment = Alignment.CenterVertically) {
            BadgeImage(context, level, badgeSize)
            Spacer(GlanceModifier.width(GAP))
            XpBar(level, barWidth, p)
        }
        return
    }

    // The badge gives way on a short or narrow widget to keep the level and XP legible.
    val line = fit.height(13f, 500)
    val beside = fit.height(20f, 700) + line
    val inner = size.height - WIDGET_PADDING * 2
    val showRemaining = inner - BAR_HEIGHT - GAP * 2 - line >= maxOf(SMALL_BADGE_SIZE, beside)
    val badgeRoom = inner - BAR_HEIGHT - GAP - if (showRemaining) GAP + line else 0.dp
    val badgeSize = minOf(BADGE_SIZE, contentWidth * 0.41f, badgeRoom)
    val labelWidth = (contentWidth - badgeSize - GAP).coerceAtLeast(1.dp)

    Column(modifier) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            BadgeImage(context, level, badgeSize)
            Spacer(GlanceModifier.width(GAP))
            Column(GlanceModifier.width(labelWidth)) {
                Text(
                    "+${current.day.xpToday}",
                    style = TextStyle(color = p.link, fontSize = 20.sp, fontWeight = FontWeight.Bold),
                    maxLines = 1,
                )
                Text(
                    "XP today",
                    style = TextStyle(color = p.text2, fontSize = 13.sp, fontWeight = FontWeight.Medium),
                    maxLines = 1,
                )
            }
        }
        Spacer(GlanceModifier.defaultWeight())
        XpBar(level, contentWidth, p)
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

@Composable
private fun BadgeImage(context: Context, level: Level, size: Dp) {
    val density = context.resources.displayMetrics.density
    val badge = badgeBitmap(level.level, Math.round(size.value * density))

    Image(ImageProvider(badge), "Level ${level.level}", GlanceModifier.size(size))
}
