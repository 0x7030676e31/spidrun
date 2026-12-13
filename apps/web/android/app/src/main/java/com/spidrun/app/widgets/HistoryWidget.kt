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
import androidx.glance.text.FontFamily
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import java.time.LocalDate
import java.time.LocalDateTime

private val HEADER = 26.dp
private val DATES = 20.dp
// Narrower than this, the header drops the range to keep the value whole.
private val WIDE_HEADER = 260.dp

class HistoryWidget : SpidrunWidget() {
    @Composable
    override fun Content(context: Context, appWidgetId: Int) {
        val settings = WidgetSettings(context).resolve(appWidgetId)
        val current = currentEntry(context)

        if (current == null) {
            StaleContent(context, widgetPalette(null, null))
        } else {
            HistoryContent(context, current.snapshot, settings, widgetPalette(current.snapshot.theme, current.snapshot.palette))
        }
    }
}

class HistoryWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = HistoryWidget()

    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        super.onDeleted(context, appWidgetIds)

        val settings = WidgetSettings(context)
        appWidgetIds.forEach(settings::remove)
    }
}

@Composable
private fun HistoryContent(context: Context, snapshot: Snapshot, settings: HistorySettings, p: WidgetPalette) {
    val size = LocalSize.current
    val today = dayKeyAt(LocalDateTime.now(), snapshot.rollover)
    val window = historyWindow(snapshot.history[settings.measure].orEmpty(), today, settings.range)
    val header = headerValue(window, today)
    val statsRange = WidgetConstants.STATS_RANGE_FOR[settings.range] ?: settings.range
    val route = "/stats?metric=${settings.measure}&range=$statsRange#history"
    val bars = settings.measure == "best" || settings.measure == "digits"
    val first = LocalDate.parse(today).minusDays(settings.range - 1L)

    Column(
        GlanceModifier
            .fillMaxSize()
            .card(p.surface)
            .padding(WIDGET_PADDING)
            .clickable(launchRoute(context, route)),
    ) {
        Row(GlanceModifier.fillMaxWidth().height(HEADER), verticalAlignment = Alignment.CenterVertically) {
            Text(MEASURE_NAMES[settings.measure] ?: "", style = TextStyle(color = p.text, fontSize = 15.sp, fontWeight = FontWeight.Bold), maxLines = 1)
            if (size.width >= WIDE_HEADER) {
                Text(" · ${settings.range} days", style = TextStyle(color = p.text2, fontSize = 14.sp), maxLines = 1)
            }
            Spacer(GlanceModifier.defaultWeight())
            if (header != null) {
                Text(
                    formatMeasure(settings.measure, header.first),
                    style = TextStyle(color = p.text, fontSize = 18.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace),
                    maxLines = 1,
                )
                Text(" ${header.second ?: "today"}", style = TextStyle(color = p.text2, fontSize = 13.sp), maxLines = 1)
            }
        }

        if (header == null) {
            Box(GlanceModifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("No runs yet", style = TextStyle(color = p.text2, fontSize = 14.sp, fontWeight = FontWeight.Medium))
            }
            return@Column
        }

        val width = size.width - WIDGET_PADDING * 2
        val height = size.height - WIDGET_PADDING * 2 - HEADER - DATES - 8.dp
        val density = context.resources.displayMetrics.density
        val widthPx = (width.value * density).toInt()
        val heightPx = (height.value * density).toInt()

        Spacer(GlanceModifier.height(8.dp))

        // A host can report no size yet; the chart waits for one.
        if (widthPx <= 0 || heightPx <= 0) {
            return@Column
        }

        val chart = chartImages(window, bars, widthPx, heightPx, density)

        Box(GlanceModifier.size(width, height)) {
            Image(ImageProvider(chart.grid), null, GlanceModifier.size(width, height), colorFilter = ColorFilter.tint(p.text))
            Image(ImageProvider(chart.data), null, GlanceModifier.size(width, height), colorFilter = ColorFilter.tint(p.link))
        }
        Row(GlanceModifier.fillMaxWidth().height(DATES), verticalAlignment = Alignment.Bottom) {
            val dates = TextStyle(color = p.text2, fontSize = 11.sp, fontFamily = FontFamily.Monospace)

            Text(formatDay(first), style = dates)
            Spacer(GlanceModifier.defaultWeight())
            Text(formatDay(LocalDate.parse(today)), style = dates)
        }
    }
}
