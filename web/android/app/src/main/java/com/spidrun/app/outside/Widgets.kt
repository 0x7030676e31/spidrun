package com.spidrun.app.outside

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Path
import android.graphics.RectF
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Bundle
import android.util.SizeF
import android.widget.RemoteViews
import com.spidrun.app.R
import java.time.LocalDateTime
import kotlin.math.roundToInt
import kotlin.math.sqrt

enum class Kind { STREAK, LEVEL, GOAL, CALENDAR, PROGRESS }

/** Every widget is a picture, drawn for the size it has. The launcher lists one of each kind; the app can add them all. */
abstract class Widget(val kind: Kind, val size: String, val preview: Int) : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { redraw(context, manager, kind, it) }
        Clock.arm(context)
    }

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
        redraw(context, manager, kind, id)

    override fun onDeleted(context: Context, ids: IntArray) = Choices(context).forget(ids)
}

class StreakWide : Widget(Kind.STREAK, "wide", R.layout.widget_preview_streak_wide)
class StreakSquare : Widget(Kind.STREAK, "square", R.layout.widget_preview_streak_square)
class StreakSmall : Widget(Kind.STREAK, "small", R.layout.widget_preview_streak_small)
class LevelSquare : Widget(Kind.LEVEL, "square", R.layout.widget_preview_level_square)
class LevelSmall : Widget(Kind.LEVEL, "small", R.layout.widget_preview_level_small)
class GoalWide : Widget(Kind.GOAL, "wide", R.layout.widget_preview_goal_wide)
class GoalSquare : Widget(Kind.GOAL, "square", R.layout.widget_preview_goal_square)
class CalendarWide : Widget(Kind.CALENDAR, "wide", R.layout.widget_preview_calendar_wide)
class CalendarSquare : Widget(Kind.CALENDAR, "square", R.layout.widget_preview_calendar_square)
class ProgressWide : Widget(Kind.PROGRESS, "wide", R.layout.widget_preview_progress_wide)
class ProgressSquare : Widget(Kind.PROGRESS, "square", R.layout.widget_preview_progress_square)

private val WIDGETS = listOf(
    StreakWide(), StreakSquare(), StreakSmall(), LevelSquare(), LevelSmall(), GoalWide(), GoalSquare(),
    CalendarWide(), CalendarSquare(), ProgressWide(), ProgressSquare(),
)

fun widgetNamed(kind: String, size: String): Widget? =
    WIDGETS.firstOrNull { it.kind.name.equals(kind, ignoreCase = true) && it.size == size }

private fun placed(context: Context): List<Pair<Widget, IntArray>> {
    val manager = AppWidgetManager.getInstance(context)

    return WIDGETS.map { it to manager.getAppWidgetIds(ComponentName(context, it.javaClass)) }
        .filter { (_, ids) -> ids.isNotEmpty() }
}

fun hasWidgets(context: Context): Boolean = placed(context).isNotEmpty()

fun redrawAll(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    placed(context).forEach { (widget, ids) -> ids.forEach { redraw(context, manager, widget.kind, it) } }
}

fun redraw(context: Context, manager: AppWidgetManager, kind: Kind, id: Int) {
    val painter = Painter(context, FeedStore(context).readFeed(), LocalDateTime.now())
    manager.updateAppWidget(id, painter.views(kind, sizesOf(manager.getAppWidgetOptions(id)), Choices(context).of(id)))
}

/** The sizes the launcher can show it in, in dp, such as upright and on its side. */
private fun sizesOf(options: Bundle): List<SizeF> {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        @Suppress("DEPRECATION")
        val sizes = options.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES).orEmpty()

        if (sizes.isNotEmpty()) {
            return sizes.distinct()
        }
    }

    fun side(name: String, other: Int) = options.getInt(name).takeIf { it > 0 } ?: other
    val upright = SizeF(
        side(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 172).toFloat(),
        side(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 150).toFloat(),
    )
    val sideways = SizeF(
        side(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 172).toFloat(),
        side(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 150).toFloat(),
    )

    return listOf(upright, sideways).distinct()
}

fun shapeOf(kind: Kind, width: Float, height: Float): Shape =
    when {
        kind == Kind.LEVEL || kind == Kind.GOAL -> if (height < 100) Shape.LOW else Shape.SQUARE
        kind == Kind.STREAK && height < 100 -> Shape.LOW
        kind == Kind.CALENDAR && height < 170 -> Shape.SQUARE
        else -> if (width >= 250) Shape.WIDE else Shape.SQUARE
    }

/** Draws widgets of one feed at one moment. */
class Painter(private val context: Context, private val feed: Feed?, private val now: LocalDateTime) {
    private val day = feed?.on(now.toLocalDate())
    private val density = context.resources.displayMetrics.density

    fun picture(kind: Kind, width: Float, height: Float, look: Look, choice: Choice, shrink: Float = 1f): Bitmap {
        val shape = shapeOf(kind, width, height)
        val (across, down) = roomFor(kind, shape)
        val unit = minOf(width / across, height / down).coerceAtMost(1.25f)
        val scale = density * shrink
        val bitmap = Bitmap.createBitmap(
            (width * scale).roundToInt().coerceAtLeast(1),
            (height * scale).roundToInt().coerceAtLeast(1),
            Bitmap.Config.ARGB_8888,
        )
        val canvas = Canvas(bitmap)
        canvas.scale(unit * scale, unit * scale)
        val pen = Pen(context, canvas, width / unit, height / unit, look, FeedStore(context))
        val round = 26f / unit.coerceAtLeast(0.8f)
        val edge = RectF(0f, 0f, pen.width, pen.height)
        pen.box(0f, 0f, pen.width, pen.height, round, look.ground)
        canvas.clipPath(Path().apply { addRoundRect(edge, round, round, Path.Direction.CW) })

        if (feed == null || day == null) {
            pen.drawAsleep(shape, feed != null)
        } else {
            pen.draw(kind, shape, Scene(feed, day, now, choice))
        }

        return bitmap
    }

    fun views(kind: Kind, sizes: List<SizeF>, choice: Choice): RemoteViews {
        val looks = when (feed?.theme) {
            "light" -> listOf(Look.LIGHT)
            "dark" -> listOf(Look.DARK)
            // Before Android 12 a widget can't hold both, and it is drawn again when the phone changes.
            else -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Look.entries else listOf(phoneLook())
        }
        val shrink = shrinkFor(sizes.sumOf { (it.width * it.height).toDouble() } * looks.size)

        fun viewsAt(size: SizeF): RemoteViews {
            val views = RemoteViews(context.packageName, R.layout.widget)
            fun drawn(look: Look) = picture(kind, size.width, size.height, look, choice, shrink)

            if (looks.size > 1 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                views.setIcon(
                    R.id.widget_picture,
                    "setImageIcon",
                    Icon.createWithBitmap(drawn(Look.LIGHT)),
                    Icon.createWithBitmap(drawn(Look.DARK)),
                )
            } else {
                views.setImageViewBitmap(R.id.widget_picture, drawn(looks.first()))
            }

            views.setContentDescription(R.id.widget_picture, words(kind, choice))
            views.setOnClickPendingIntent(R.id.widget_picture, openAt(context, routeOf(kind, choice)))

            return views
        }

        return when {
            sizes.size == 1 -> viewsAt(sizes.first())
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> RemoteViews(sizes.associateWith(::viewsAt))
            else -> RemoteViews(viewsAt(sizes[1]), viewsAt(sizes[0]))
        }
    }

    private fun words(kind: Kind, choice: Choice): String =
        if (feed == null || day == null) "Open Spidrun" else wordsOf(kind, Scene(feed, day, now, choice))

    private fun phoneLook(): Look {
        val night = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK

        return if (night == Configuration.UI_MODE_NIGHT_YES) Look.DARK else Look.LIGHT
    }

    /** Android refuses a widget whose pictures are larger than one and a half screens together. */
    private fun shrinkFor(area: Double): Float {
        val screen = context.resources.displayMetrics.run { widthPixels.toDouble() * heightPixels }

        return minOf(1.0, sqrt(1.2 * screen / (area * density * density))).toFloat()
    }
}

private fun routeOf(kind: Kind, choice: Choice): String =
    when (kind) {
        Kind.STREAK -> "today"
        Kind.LEVEL -> "levels"
        Kind.GOAL -> "ranked"
        Kind.CALENDAR -> "stats"
        Kind.PROGRESS -> "stats:${choice.metric}:${choice.days}"
    }
