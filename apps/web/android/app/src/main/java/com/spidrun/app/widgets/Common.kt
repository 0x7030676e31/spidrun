package com.spidrun.app.widgets

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.action.Action
import androidx.glance.action.clickable
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.ColorFilter
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.spidrun.app.MainActivity
import com.spidrun.app.R
import java.time.LocalDateTime

/** The snapshot and its entry for the app's current day, or null when there is none to show. */
class Current(val snapshot: Snapshot, val day: WidgetDay, private val now: LocalDateTime) {
    val mood: Mood get() = moodFor(day, now.hour, snapshot.rolloverOn(now.toLocalDate()), snapshot.moodHours)
}

fun currentEntry(context: Context, now: LocalDateTime = LocalDateTime.now()): Current? {
    val snapshot = SnapshotStore.read(context) ?: return null
    val day = snapshot.entryFor(snapshot.dayKeyAt(now)) ?: return null

    return Current(snapshot, day, now)
}

val WIDGET_PADDING = 16.dp

/** A rounded card filled with `color`; a tinted shape, so the corners hold below Android 12 too. */
fun GlanceModifier.card(color: ColorProvider): GlanceModifier =
    background(ImageProvider(R.drawable.widget_card), colorFilter = ColorFilter.tint(color))

fun GlanceModifier.pill(color: ColorProvider): GlanceModifier =
    background(ImageProvider(R.drawable.widget_pill), colorFilter = ColorFilter.tint(color))

fun GlanceModifier.dot(color: ColorProvider): GlanceModifier =
    background(ImageProvider(R.drawable.widget_dot), colorFilter = ColorFilter.tint(color))

/** Opens the app at `route`. The route also goes in the data, so each widget's tap stays its own. */
fun launchRoute(context: Context, route: String): Action =
    actionStartActivity(
        Intent(context, MainActivity::class.java)
            .setData(Uri.parse("spidrun://widget$route"))
            .putExtra(ROUTE_EXTRA, route)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
    )

/** Rho cut off at the bottom and the end, so he peeks in from the card's corner. */
fun peekingRho(context: Context, mood: Mood): Bitmap {
    val full = BitmapFactory.decodeResource(context.resources, mood.drawable)

    return Bitmap.createBitmap(full, 0, 0, (full.width * 0.92).toInt(), (full.height * 0.86).toInt())
}

/** Shown when the app hasn't written today's entry: a week without opening it, or never. */
@Composable
fun StaleContent(context: Context, palette: WidgetPalette) {
    Row(
        modifier = GlanceModifier
            .fillMaxSize()
            .card(palette.surface)
            .padding(horizontal = 12.dp)
            .clickable(launchRoute(context, "/")),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Image(provider = ImageProvider(Mood.WAVING.drawable), contentDescription = null, modifier = GlanceModifier.size(40.dp))
        Spacer(GlanceModifier.width(8.dp))
        Text(
            "Open spidrun to update",
            style = TextStyle(color = palette.text, fontSize = 14.sp, fontWeight = FontWeight.Bold),
            maxLines = 2,
        )
    }
}
