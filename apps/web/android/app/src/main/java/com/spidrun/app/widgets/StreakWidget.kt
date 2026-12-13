package com.spidrun.app.widgets

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.LocalSize
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.provideContent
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
import androidx.glance.text.TextAlign
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.spidrun.app.R

private val SQUARE = DpSize(110.dp, 110.dp)
private val WIDE = DpSize(250.dp, 110.dp)
private val PEEK_SIZE = 112.dp
private val DOT_SIZE = 30.dp
private val WEEKDAYS = listOf("M", "T", "W", "T", "F", "S", "S")

class StreakWidget : GlanceAppWidget() {
    // Exact, as Rho and the status line are sized from the real width.
    override val sizeMode = SizeMode.Exact

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val current = currentEntry(context)

            if (current == null) {
                StaleContent(context, widgetPalette(null, null))
            } else {
                StreakContent(context, current, widgetPalette(current.snapshot.theme, current.snapshot.palette))
            }
        }
    }
}

class StreakWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = StreakWidget()
}

/** The colours of one state of the card: accent with ink once the day is done, else the surface. */
private class Look(val card: ColorProvider, val text: ColorProvider, val text2: ColorProvider, val flame: ColorProvider)

private fun lookFor(day: WidgetDay, p: WidgetPalette): Look =
    if (day.done) {
        Look(card = p.go, text = p.ink, text2 = p.ink, flame = p.ink)
    } else {
        val flame = when {
            day.frozenToday -> p.frozen
            day.streak.current == 0 -> p.muted
            else -> p.flame
        }

        Look(card = p.surface, text = p.text, text2 = p.text2, flame = flame)
    }

private fun statusLine(day: WidgetDay): String =
    when {
        day.done && day.newRecord -> "Streak record!"
        day.done -> "Done today"
        day.streak.current == 0 -> "Start a streak today"
        else -> "Not done yet"
    }

@Composable
private fun StreakContent(context: Context, current: Current, palette: WidgetPalette) {
    val size = LocalSize.current
    val day = current.day
    val look = lookFor(day, palette)
    val modifier = GlanceModifier
        .fillMaxSize()
        .card(look.card)
        .clickable(launchRoute(context, "/stats#calendar"))

    when {
        size.height < SQUARE.height -> Box(modifier.padding(horizontal = 12.dp), contentAlignment = Alignment.CenterStart) {
            Count(day, look, compact = true)
        }

        size.width < WIDE.width -> {
            // Rho takes under half the card, so the status line beside him never runs into him.
            val peek = minOf(PEEK_SIZE, size.width * 0.46f)

            Box(modifier) {
                Box(GlanceModifier.fillMaxSize(), contentAlignment = Alignment.BottomEnd) {
                    Image(
                        provider = ImageProvider(peekingRho(context, current.mood)),
                        contentDescription = null,
                        modifier = GlanceModifier.width(peek * 0.92f).height(peek * 0.86f),
                    )
                }
                Column(GlanceModifier.fillMaxSize().padding(WIDGET_PADDING)) {
                    Count(day, look, compact = false)
                    Spacer(GlanceModifier.defaultWeight())
                    Text(
                        statusLine(day),
                        style = TextStyle(color = look.text, fontSize = 14.sp, fontWeight = FontWeight.Bold),
                        maxLines = 3,
                        modifier = GlanceModifier.width(size.width - peek - WIDGET_PADDING),
                    )
                }
            }
        }

        // The week row says whether today is done, so there's no status line.
        else -> Column(modifier.padding(WIDGET_PADDING)) {
            Row(GlanceModifier.fillMaxWidth()) {
                Box(GlanceModifier.defaultWeight()) { Count(day, look, compact = false) }
                Image(
                    provider = ImageProvider(current.mood.drawable),
                    contentDescription = null,
                    modifier = GlanceModifier.size(84.dp),
                )
            }
            Spacer(GlanceModifier.defaultWeight())
            WeekRow(day, palette, look)
        }
    }
}

/** The flame and the count, with "day streak" under them, or beside them when `compact`. */
@Composable
private fun Count(day: WidgetDay, look: Look, compact: Boolean) {
    val label = TextStyle(color = look.text2, fontSize = 14.sp, fontWeight = FontWeight.Medium)

    @Composable
    fun FlameAndNumber() {
        Image(
            provider = ImageProvider(R.drawable.ic_flame),
            contentDescription = null,
            colorFilter = ColorFilter.tint(look.flame),
            modifier = GlanceModifier.size(if (compact) 24.dp else 32.dp),
        )
        Spacer(GlanceModifier.width(6.dp))
        Text(
            day.streak.current.toString(),
            style = TextStyle(color = look.text, fontSize = if (compact) 28.sp else 44.sp, fontWeight = FontWeight.Bold),
        )
    }

    if (compact) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            FlameAndNumber()
            Spacer(GlanceModifier.width(6.dp))
            Text("day streak", style = label, maxLines = 1)
        }
    } else {
        Column {
            Row(verticalAlignment = Alignment.CenterVertically) { FlameAndNumber() }
            Text("day streak", style = label)
        }
    }
}

@Composable
private fun WeekRow(day: WidgetDay, palette: WidgetPalette, look: Look) {
    Row(GlanceModifier.fillMaxWidth()) {
        day.week.forEachIndexed { index, cell ->
            Column(GlanceModifier.defaultWeight(), horizontalAlignment = Alignment.CenterHorizontally) {
                WeekDot(cell, day.done, palette)
                Spacer(GlanceModifier.height(4.dp))
                Text(
                    WEEKDAYS[index],
                    style = TextStyle(color = look.text2, fontSize = 12.sp, fontWeight = FontWeight.Medium, textAlign = TextAlign.Center),
                )
            }
        }
    }
}

/** One day of the week row: a 30 dp circle, filled with a check when done. */
@Composable
private fun WeekDot(cell: WidgetCell, cardDone: Boolean, p: WidgetPalette) {
    val base = GlanceModifier.size(DOT_SIZE)

    when {
        cell.state == "done" -> Box(base.dot(if (cardDone) p.ink else p.go), contentAlignment = Alignment.Center) {
            Image(
                provider = ImageProvider(R.drawable.ic_check),
                contentDescription = null,
                colorFilter = ColorFilter.tint(if (cardDone) p.go else p.ink),
                modifier = GlanceModifier.size(16.dp),
            )
        }

        cell.state == "frozen" -> Box(base.dot(p.frozen)) {}

        // Today, still to do: an orange ring around the flame.
        cell.today -> Box(base.dot(p.flame), contentAlignment = Alignment.Center) {
            Box(GlanceModifier.size(DOT_SIZE - 5.dp).dot(p.surface), contentAlignment = Alignment.Center) {
                Image(
                    provider = ImageProvider(R.drawable.ic_flame),
                    contentDescription = null,
                    colorFilter = ColorFilter.tint(p.flame),
                    modifier = GlanceModifier.size(14.dp),
                )
            }
        }

        cell.state == "future" -> Box(base.dot(p.surface2)) {}

        else -> Box(base.dot(if (cardDone) p.ink else p.surface2)) {}
    }
}
