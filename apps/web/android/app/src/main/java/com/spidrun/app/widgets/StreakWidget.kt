package com.spidrun.app.widgets

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.DpSize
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
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextAlign
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.spidrun.app.R

private val SQUARE = DpSize(110.dp, 110.dp)
private val WIDE = DpSize(250.dp, 110.dp)
private val PEEK_SIZE = 112.dp
private val LABELLED = 170.dp
private val DOT_SIZE = 30.dp
private val RHO_SIZE = 84.dp
private val MIN_RHO_SIZE = 44.dp
private val WEEKDAYS = listOf("M", "T", "W", "T", "F", "S", "S")

class StreakWidget : SpidrunWidget() {
    @Composable
    override fun Content(context: Context, appWidgetId: Int) {
        val current = currentEntry(context)

        if (current == null) {
            StaleContent(context, widgetPalette(null, null))
        } else {
            StreakContent(context, current, widgetPalette(current.snapshot.theme, current.snapshot.palette))
        }
    }
}

class StreakWidgetReceiver : SpidrunWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = StreakWidget()
}

/** The colours of one state of the card: always the surface, with the theme colour as the accent once the day is done. */
private class Look(val card: ColorProvider, val text: ColorProvider, val text2: ColorProvider, val flame: ColorProvider)

internal enum class FlameTone { DONE, FROZEN, MUTED }

/** The flame stays grey until today is done, like the app's top bar; a freeze keeping today shows as ice. */
internal fun flameTone(day: WidgetDay): FlameTone = when {
    day.done -> FlameTone.DONE
    day.frozenToday -> FlameTone.FROZEN
    else -> FlameTone.MUTED
}

private fun lookFor(day: WidgetDay, p: WidgetPalette): Look {
    val flame = when (flameTone(day)) {
        FlameTone.DONE -> p.go
        FlameTone.FROZEN -> p.frozen
        FlameTone.MUTED -> p.muted
    }

    return Look(card = p.surface, text = p.text, text2 = p.text2, flame = flame)
}

/** The flame and count over "day streak", as Count draws them when not compact. */
private fun countHeight(fit: TextFit): Dp = maxOf(32.dp, fit.height(44f, 700)) + fit.height(14f, 500)

/** The status under the count; `short` when it has a single line. */
private fun statusLine(day: WidgetDay, short: Boolean): String =
    when {
        day.done && day.newRecord -> if (short) "Record!" else "Streak record!"
        day.done -> if (short) "Done" else "Done today"
        day.streak.current == 0 -> if (short) "Start today" else "Start a streak today"
        else -> if (short) "Not done" else "Not done yet"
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
            // A narrow 2×1 keeps the flame and the count; "day streak" would only be cut off.
            Count(day, look, compact = true, label = size.width >= LABELLED)
        }

        size.width < WIDE.width -> {
            // Rho takes under half the card, so the status line beside him never runs into him.
            val peek = minOf(PEEK_SIZE, size.width * 0.46f)
            val fit = TextFit(context)
            val statusWidth = size.width - peek - WIDGET_PADDING
            val room = size.height - WIDGET_PADDING * 2 - countHeight(fit)
            // The full status if it fits, else the short one, else none: never a line cut in half.
            val status = listOf(statusLine(day, short = false), statusLine(day, short = true))
                .map { it to fit.lines(it, 14f, 700, statusWidth) }
                .firstOrNull { (_, lines) -> fit.height(14f, 700, lines) <= room }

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
                    if (status != null) {
                        Text(
                            status.first,
                            style = TextStyle(color = if (day.done) palette.link else look.text, fontSize = 14.sp, fontWeight = FontWeight.Bold),
                            maxLines = status.second,
                            modifier = GlanceModifier.width(statusWidth),
                        )
                    }
                }
            }
        }

        // The week row says whether today is done, so there's no status line. On a short card the
        // count sits on one line and Rho shrinks, so the week row keeps its room.
        else -> {
            val fit = TextFit(context)
            val letterHeight = 4.dp + fit.height(12f, 500)
            // The weekday letters go when even the one-line count would leave them no room.
            val letters = size.height - WIDGET_PADDING * 2 - DOT_SIZE - letterHeight >= fit.height(28f, 700)
            val above = size.height - WIDGET_PADDING * 2 - DOT_SIZE - if (letters) letterHeight else 0.dp
            val compact = above < countHeight(fit)
            val rho = minOf(RHO_SIZE, above)

            Column(modifier.padding(WIDGET_PADDING)) {
                Row(GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Box(GlanceModifier.defaultWeight()) { Count(day, look, compact = compact) }
                    if (rho >= MIN_RHO_SIZE) {
                        Image(
                            provider = ImageProvider(current.mood.drawable),
                            contentDescription = null,
                            modifier = GlanceModifier.size(rho),
                        )
                    }
                }
                Spacer(GlanceModifier.defaultWeight())
                WeekRow(day, palette, look, letters)
            }
        }
    }
}

/** The flame and the count, with "day streak" under them, or beside them when `compact`. */
@Composable
private fun Count(day: WidgetDay, look: Look, compact: Boolean, label: Boolean = true) {
    val labelStyle = TextStyle(color = look.text2, fontSize = 14.sp, fontWeight = FontWeight.Medium)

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
            if (label) {
                Spacer(GlanceModifier.width(6.dp))
                Text("day streak", style = labelStyle, maxLines = 1)
            }
        }
    } else {
        Column {
            Row(verticalAlignment = Alignment.CenterVertically) { FlameAndNumber() }
            Text("day streak", style = labelStyle)
        }
    }
}

@Composable
private fun WeekRow(day: WidgetDay, palette: WidgetPalette, look: Look, letters: Boolean) {
    Row(GlanceModifier.fillMaxWidth()) {
        day.week.forEachIndexed { index, cell ->
            Column(GlanceModifier.defaultWeight(), horizontalAlignment = Alignment.CenterHorizontally) {
                WeekDot(cell, palette)
                if (letters) {
                    Spacer(GlanceModifier.height(4.dp))
                    Text(
                        WEEKDAYS[index],
                        style = TextStyle(color = look.text2, fontSize = 12.sp, fontWeight = FontWeight.Medium, textAlign = TextAlign.Center),
                    )
                }
            }
        }
    }
}

/** One day of the week row: a 30 dp circle, filled with a check when done. */
@Composable
private fun WeekDot(cell: WidgetCell, p: WidgetPalette) {
    val base = GlanceModifier.size(DOT_SIZE)

    when {
        cell.state == "done" -> Box(base.dot(p.go), contentAlignment = Alignment.Center) {
            Image(
                provider = ImageProvider(R.drawable.ic_check),
                contentDescription = null,
                colorFilter = ColorFilter.tint(p.ink),
                modifier = GlanceModifier.size(16.dp),
            )
        }

        cell.state == "frozen" -> Box(base.dot(p.frozen)) {}

        // Today, still to do: a grey ring around a grey flame.
        cell.today -> Box(base.dot(p.muted), contentAlignment = Alignment.Center) {
            Box(GlanceModifier.size(DOT_SIZE - 5.dp).dot(p.surface), contentAlignment = Alignment.Center) {
                Image(
                    provider = ImageProvider(R.drawable.ic_flame),
                    contentDescription = null,
                    colorFilter = ColorFilter.tint(p.muted),
                    modifier = GlanceModifier.size(14.dp),
                )
            }
        }

        cell.state == "future" -> Box(base.dot(p.surface2)) {}

        else -> Box(base.dot(p.surface2)) {}
    }
}
