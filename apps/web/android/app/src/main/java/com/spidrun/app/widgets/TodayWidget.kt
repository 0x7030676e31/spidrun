package com.spidrun.app.widgets

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.LocalSize
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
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
import com.spidrun.app.R

private val BAR_HEIGHT = 10.dp
// Narrower than this, the words go and the line reads "84 / 120".
private val WORDED = 200.dp

class TodayWidget : SpidrunWidget() {
    @Composable
    override fun Content(context: Context, appWidgetId: Int) {
        val current = currentEntry(context)

        if (current == null) {
            StaleContent(context, widgetPalette(null, null))
        } else {
            TodayContent(context, current.day, widgetPalette(current.snapshot.theme, current.snapshot.palette))
        }
    }
}

class TodayWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = TodayWidget()
}

@Composable
private fun TodayContent(context: Context, day: WidgetDay, p: WidgetPalette) {
    val best = day.bestToday
    val barWidth = LocalSize.current.width - WIDGET_PADDING * 2
    val filled = if (best == null || day.target <= 0) 0f else (best.toFloat() / day.target).coerceIn(0f, 1f)
    val strong = TextStyle(color = p.text, fontSize = 16.sp, fontWeight = FontWeight.Bold)

    Column(
        modifier = GlanceModifier
            .fillMaxSize()
            .card(p.surface)
            .padding(horizontal = WIDGET_PADDING)
            .clickable(launchRoute(context, "/")),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (LocalSize.current.width < WORDED) {
            Row(GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(best?.toString() ?: "–", style = strong)
                Text(" / ${day.target}", style = TextStyle(color = p.text2, fontSize = 14.sp))
                Spacer(GlanceModifier.defaultWeight())
                if (day.done) {
                    Image(
                        provider = ImageProvider(R.drawable.ic_check),
                        contentDescription = "Done",
                        colorFilter = ColorFilter.tint(p.link),
                        modifier = GlanceModifier.size(16.dp),
                    )
                }
            }
        } else Row(GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            if (best == null) {
                Text("No ranked run today", style = TextStyle(color = p.text2, fontSize = 15.sp, fontWeight = FontWeight.Medium))
            } else {
                Text("Best today ", style = TextStyle(color = p.text, fontSize = 15.sp, fontWeight = FontWeight.Medium))
                Text(best.toString(), style = strong)
            }
            Spacer(GlanceModifier.defaultWeight())
            if (day.done) {
                Image(
                    provider = ImageProvider(R.drawable.ic_check),
                    contentDescription = null,
                    colorFilter = ColorFilter.tint(p.link),
                    modifier = GlanceModifier.size(16.dp),
                )
                Spacer(GlanceModifier.width(4.dp))
                Text("Done", style = TextStyle(color = p.link, fontSize = 15.sp, fontWeight = FontWeight.Bold))
            } else {
                Text("Target ", style = TextStyle(color = p.text2, fontSize = 14.sp))
                Text(day.target.toString(), style = strong)
            }
        }
        Spacer(GlanceModifier.height(10.dp))
        Box(GlanceModifier.fillMaxWidth().height(BAR_HEIGHT).pill(p.surface2)) {
            if (filled > 0f) {
                Box(GlanceModifier.width(barWidth * filled).height(BAR_HEIGHT).pill(p.go)) {}
            }
        }
    }
}
