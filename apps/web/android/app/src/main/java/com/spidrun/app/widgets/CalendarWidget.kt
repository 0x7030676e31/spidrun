package com.spidrun.app.widgets

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.ImageProvider
import androidx.glance.LocalSize
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.RowScope
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.text.FontFamily
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextAlign
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.spidrun.app.R
import java.time.YearMonth
import java.time.format.TextStyle as DateTextStyle
import java.util.Locale

private val WEEKDAYS = listOf("M", "T", "W", "T", "F", "S", "S")
private val HEADER = 52.dp
private val ROW_GAP = 4.dp
private val MAX_CELL = 44.dp
private val DISC = 26.dp

class CalendarWidget : GlanceAppWidget() {
    override val sizeMode = SizeMode.Exact

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val current = currentEntry(context)

            if (current == null) {
                StaleContent(context, widgetPalette(null, null))
            } else {
                CalendarContent(context, current.day, widgetPalette(current.snapshot.theme, current.snapshot.palette))
            }
        }
    }
}

class CalendarWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = CalendarWidget()
}

@Composable
private fun CalendarContent(context: Context, day: WidgetDay, p: WidgetPalette) {
    val weeks = day.calendar.size.coerceAtLeast(1)
    val room = LocalSize.current.height - WIDGET_PADDING * 2 - HEADER
    val cell = minOf(MAX_CELL, room / weeks - ROW_GAP)
    val month = YearMonth.parse(day.month).month.getDisplayName(DateTextStyle.FULL, Locale.ENGLISH)

    Column(
        GlanceModifier
            .fillMaxSize()
            .card(p.surface)
            .padding(WIDGET_PADDING)
            .clickable(launchRoute(context, "/stats#calendar")),
    ) {
        Text(month, style = TextStyle(color = p.text, fontSize = 17.sp, fontWeight = FontWeight.Bold))
        Spacer(GlanceModifier.height(8.dp))
        Row(GlanceModifier.fillMaxWidth()) {
            WEEKDAYS.forEach {
                Text(
                    it,
                    style = TextStyle(color = p.text2, fontSize = 12.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center),
                    modifier = GlanceModifier.defaultWeight(),
                )
            }
        }
        // Its own Column: Glance keeps only the first 10 children of each.
        Column(GlanceModifier.fillMaxWidth().padding(top = 6.dp)) {
            day.calendar.forEach { week ->
                Row(GlanceModifier.fillMaxWidth().height(cell + ROW_GAP).padding(bottom = ROW_GAP)) {
                    week.forEach { date -> DayCell(date, cell, p) }
                }
            }
        }
    }
}

/** One day in the app's styles; a streak band runs across the days it joins. */
@Composable
private fun RowScope.DayCell(cell: WidgetCell?, height: Dp, p: WidgetPalette) {
    if (cell == null) {
        Box(GlanceModifier.defaultWeight().height(height)) {}
        return
    }

    val filled = cell.state == "done" || cell.state == "frozen"
    val fill = if (cell.state == "frozen") p.frozen else p.go
    val number: (Colors) -> Int = when (cell.state) {
        "done" -> { c -> c.accent.ink }
        "frozen" -> { c -> c.bg }
        "played" -> { c -> c.text }
        // Future days at 35% opacity, as in the app.
        "future" -> { c -> blend(c.text2, 0.35f, c.surface) }
        else -> { c -> c.text2 }
    }
    val under: (Colors) -> Int = when (cell.state) {
        "done" -> { c -> c.accent.go }
        "frozen" -> { c -> c.tier20 }
        else -> { c -> c.surface }
    }
    val shape = when {
        cell.joinLeft && cell.joinRight -> null
        cell.joinLeft -> R.drawable.widget_cell_end
        cell.joinRight -> R.drawable.widget_cell_start
        else -> R.drawable.widget_cell
    }
    val outer = GlanceModifier
        .defaultWeight()
        .height(height)
        .padding(start = if (cell.joinLeft) 0.dp else 2.dp, end = if (cell.joinRight) 0.dp else 2.dp)
    val body = GlanceModifier.fillMaxSize().let {
        when {
            filled && shape == null -> it.background(fill)
            filled && shape != null -> it.background(ImageProvider(shape), colorFilter = ColorFilter.tint(fill))
            cell.state == "played" -> it.background(ImageProvider(R.drawable.widget_cell_ring), colorFilter = ColorFilter.tint(p.go))
            else -> it
        }
    }

    Box(outer) {
        Box(body, contentAlignment = Alignment.Center) {
            DayNumber(cell, p.pick(number), if (cell.today) p.mix(number, 0.22f, under) else null)
        }
        if (cell.newBest) {
            Box(GlanceModifier.fillMaxSize().padding(top = 3.dp, end = 4.dp), contentAlignment = Alignment.TopEnd) {
                Box(GlanceModifier.size(6.dp).dot(p.gold)) {}
            }
        }
    }
}

/** Today marks the number with a soft disc in its own colour, so streak bands stay one shape. */
@Composable
private fun DayNumber(cell: WidgetCell, colour: ColorProvider, disc: ColorProvider?) {
    val style = TextStyle(
        color = colour,
        fontSize = 13.sp,
        fontWeight = FontWeight.Bold,
        fontFamily = FontFamily.Monospace,
        textAlign = TextAlign.Center,
    )

    if (disc == null) {
        Text(cell.date.toString(), style = style)
    } else {
        Box(GlanceModifier.size(DISC).dot(disc), contentAlignment = Alignment.Center) {
            Text(cell.date.toString(), style = style)
        }
    }
}
