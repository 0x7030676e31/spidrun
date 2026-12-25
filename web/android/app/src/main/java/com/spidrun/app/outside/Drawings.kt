package com.spidrun.app.outside

import com.spidrun.app.outside.Pen.Companion.HEAVY
import com.spidrun.app.outside.Pen.Companion.PAD
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.YearMonth
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt

/** What a widget has to draw, apart from the pen. */
class Scene(val feed: Feed, val day: Day, val now: LocalDateTime, val choice: Choice)

/** Which of the three ways to draw a widget its size allows. */
enum class Shape { LOW, SQUARE, WIDE }

/** The least a layout needs, in its own units. A smaller widget gets all of it smaller. */
fun roomFor(kind: Kind, shape: Shape): Pair<Float, Float> =
    when {
        shape == Shape.LOW -> (if (kind == Kind.GOAL) 300f else 168f) to 68f
        shape == Shape.SQUARE -> 172f to 150f
        kind == Kind.CALENDAR -> 330f to 236f
        else -> 330f to 150f
    }

private val MONTHS = listOf(
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
)
private val WEEKDAYS = "MTWTFSS".map(Char::toString)

fun monthOf(day: LocalDate): String = MONTHS[day.monthValue - 1]

fun shortDate(day: LocalDate): String = "${day.dayOfMonth} ${monthOf(day).take(3)}"

private fun days(n: Int): String = if (n == 1) "1 streak day" else "${count(n)} streak days"

/** Every streak day of the month up to `day`. */
private fun kept(day: Day): Int =
    day.marks.count { (date, mark) -> mark == Mark.DONE && YearMonth.from(date) == YearMonth.from(day.day) }

/** What a widget says to someone who can't see it. */
fun wordsOf(kind: Kind, scene: Scene): String {
    val (feed, day) = scene.feed to scene.day

    return when (kind) {
        Kind.STREAK -> "${count(day.streak)}-day streak. ${if (day.done) "Done today" else "Not done yet"}"
        Kind.LEVEL -> "Level ${count(feed.level.level)}, ${count(feed.level.left)} XP to go"
        Kind.GOAL -> "Best run: ${count(feed.goal.best)} digits, goal ${count(feed.goal.at)}"
        Kind.CALENDAR -> "${monthOf(day.day)}: ${days(kept(day))}"
        Kind.PROGRESS -> chartOf(scene, scene.choice.days).all
            ?.let { "${amountOf(scene.choice.metric, it)} ${captionOf(scene.choice.metric)}, ${nameOfSpan(scene.choice.days)}" }
            ?: "Your first run starts it"
    }
}

fun Pen.draw(kind: Kind, shape: Shape, scene: Scene) =
    when (kind) {
        Kind.STREAK -> drawStreak(shape, scene)
        Kind.LEVEL -> drawLevel(shape, scene.feed.level)
        Kind.GOAL -> drawGoal(shape, scene.feed.goal)
        Kind.CALENDAR -> if (shape == Shape.WIDE) drawMonth(scene.day) else drawDots(scene.day)
        Kind.PROGRESS -> drawProgress(shape, scene)
    }

/** Before the app was ever opened, or a week after it was. */
fun Pen.drawAsleep(shape: Shape, isKnown: Boolean) {
    val rho = if (isKnown) "sleepy" else "waving"
    val lines = if (isKnown) listOf("Open Spidrun", "to update") else listOf("Open Spidrun", "to start")

    if (shape == Shape.SQUARE) {
        val size = minOf(88f, height - 2 * PAD - 38)
        val top = (height - size - 38) / 2
        picture(rho, (width - size) / 2, top, size)
        lines.forEachIndexed { i, line -> text(line, width / 2, top + size + 4 + 17 * i, 14f, look.dim, side = Side.MIDDLE) }
    } else {
        val size = minOf(76f, height - 12)
        picture(rho, PAD - 4, (height - size) / 2, size)
        lines.forEachIndexed { i, line ->
            text(line, PAD + size + 6, height / 2 - 16 + 17 * i, 14f, look.dim, room = width - size - 2 * PAD - 6)
        }
    }
}

private fun Pen.streakCount(day: Day, x: Float, y: Float, size: Float, room: Float): Float {
    val flame = size * 0.92f
    flame(x, y + size * 0.02f, flame, day.heat.takeIf { day.done })
    val ink = if (day.done) mix(day.heat.ink, 0.88f, look.text) else look.text

    return flame + 6 + text(count(day.streak), x + flame + 6, y, size, ink, HEAVY, room = room - flame - 6)
}

private fun Pen.drawStreak(shape: Shape, scene: Scene) {
    val day = scene.day

    when (shape) {
        // Neither Rho nor the week is there to say it.
        Shape.LOW -> {
            val status = when {
                day.done -> "Done today"
                day.streak > 0 -> "Not done yet"
                else -> "Start a streak"
            }
            val top = (height - 49) / 2
            streakCount(day, PAD, top, 31f, width - 2 * PAD)
            text(status, PAD, top + 35, 14f, look.dim)
        }

        Shape.SQUARE -> {
            val rho = minOf(84f, height - PAD - 66)
            picture(moodAt(day, scene.now.toLocalTime()), width - rho - 10, height - rho - 8, rho)
            streakCount(day, PAD, PAD, 42f, width - 2 * PAD)
            text("day streak", PAD, PAD + 47, 14f, look.dim)
        }

        Shape.WIDE -> {
            val rho = minOf(92f, height - 66)
            picture(moodAt(day, scene.now.toLocalTime()), width - rho - 12, 4f, rho)
            val room = width - rho - 2 * PAD - 12
            streakCount(day, PAD, PAD, 42f, room)
            text("day streak", PAD, PAD + 47, 14f, look.dim, room = room)
            drawWeek(day)
        }
    }
}

private fun Pen.drawWeek(day: Day) {
    val monday = day.day.minusDays(day.day.dayOfWeek.value - 1L)
    val step = (width - 28) / 7
    val middle = height - 12 - 15 - 15

    for (i in 0..6) {
        val date = monday.plusDays(i.toLong())
        val x = 14 + step * (i + 0.5f)
        val isToday = date == day.day

        when {
            day.marks[date] == Mark.DONE -> {
                disc(x, middle, 15f, day.heat.ink)
                tick(x, middle, 15f, 0xFFFFFFFF.toInt())
            }
            day.marks[date] == Mark.FROZEN -> picture("freeze", x - 13, middle - 14, 26f, 28.6f)
            isToday -> ring(x, middle, 15f, 3f, day.heat.ink)
            else -> disc(x, middle, 15f, look.key)
        }

        text(WEEKDAYS[i], x, height - 24, 12f, if (isToday) look.text else look.dim, 900, Side.MIDDLE)
    }
}

private fun Pen.drawLevel(shape: Shape, level: Level) {
    /** The gem with its ring, which is as far round as the level is. */
    fun gem(x: Float, y: Float, radius: Float, thick: Float) {
        val size = (radius - thick) * 1.8f
        ring(x, y, radius, thick, look.key)

        if (level.share > 0) {
            arc(x, y, radius, thick, level.share.coerceIn(0.02f, 1f), GREEN)
        }

        picture("gem", x - size / 2, y - size / 2, size)
    }

    if (shape == Shape.LOW) {
        val radius = minOf(28f, height / 2 - 6)
        val x = 12 + 2 * radius + 11
        gem(12 + radius, height / 2, radius, 6f)
        text(count(level.left), x, height / 2 - 21, 24f, look.text, HEAVY, room = width - x - 12)
        text("XP to go", x, height / 2 + 6, 14f, look.dim, room = width - x - 12)
    } else {
        val radius = minOf(56f, (height - 12 - 9 - 17 - 13) / 2)
        gem(width / 2, 12 + radius, radius, 10f)
        text("${count(level.left)} XP to go", width / 2, height - 14 - 16, 15f, look.text, side = Side.MIDDLE)
    }
}

/** Rho climbs to the flag, as far up as the best run is. */
private fun Pen.drawGoal(shape: Shape, goal: Goal) {
    val isThere = goal.best >= goal.at
    val share = (goal.best.toFloat() / goal.at).coerceIn(0f, 1f)
    val isLow = shape == Shape.LOW
    val of = if (isThere) "Goal reached!" else "of ${count(goal.at)} digits"
    val from = if (isLow) 116f else 0f
    val foot = height - (if (isLow) 5 else 12)
    val top = height - (if (isLow) 23 else 44)

    /** Rises slowly, then steeper, and is flat again where the flag stands. */
    fun hill(x: Float): Float {
        val way = ((x - from) / (width - 24 - from)).coerceIn(0f, 1f)

        return foot + (top - foot) * way * way * (3 - 2 * way)
    }

    val slope = generateSequence(from) { it + 2 }.takeWhile { it < width + 2 }.map { it to hill(it) }.toList()
    val rho = if (isLow) 42f else 58f
    val flag = if (isLow) 25f else 32f
    val pole = width - (if (isLow) 32 else 36)
    val start = from + rho * 0.5f + (if (isLow) 6 else 2)
    val x = start + (pole - rho * 0.56f - start) * share

    ground(slope, mix(GREEN, if (look == Look.LIGHT) 0.24f else 0.2f, look.ground))
    line(slope, 5f, mix(GREEN, if (look == Look.LIGHT) 0.45f else 0.38f, look.ground))
    line(if (isThere) slope else slope.filter { it.first <= x }, 5f, GREEN)
    picture("flag", pole - flag * 0.2f, hill(pole) - flag * 1.27f, flag, flag * 46 / 34)
    picture(if (isThere) "proud" else "happy", x - rho / 2, hill(x) - rho * 0.94f, rho)

    if (isLow) {
        text(count(goal.best), PAD, height / 2 - 21, 24f, look.text, HEAVY, room = 100f)
        text(of, PAD, height / 2 + 6, 14f, look.dim, room = 106f)
    } else {
        text(count(goal.best), PAD, 13f, 32f, look.text, HEAVY)
        text(of, PAD, 48f, 14f, look.dim)
    }
}

private class Page(day: Day) {
    val first: LocalDate = day.day.withDayOfMonth(1)
    val length: Int = first.lengthOfMonth()
    /** Empty places before the first. */
    val lead: Int = first.dayOfWeek.value - 1
    val rows: Int = ceil((lead + length) / 7f).toInt()
}

private fun Pen.drawMonth(day: Day) {
    val page = Page(day)
    val months = text(monthOf(day.day), PAD, PAD, 18f, look.text, HEAVY)
    text(kept(day).let { if (it > 0) days(it) else "No streak days yet" }, width - PAD, PAD + 3, 14f, look.dim, side = Side.RIGHT, room = width - 2 * PAD - months - 12)
    val step = (width - 2 * PAD) / 7
    val top = PAD + 18 + 10 + 12 + 6
    val row = (height - top - 10) / page.rows
    val cell = minOf(29f, row - 2)

    fun x(column: Int) = PAD + step * (column + 0.5f)
    fun y(line: Int) = top + row * (line + 0.5f)
    fun mark(line: Int, column: Int): Mark? = day.marks[page.first.plusDays((line * 7 + column - page.lead).toLong())]

    WEEKDAYS.forEachIndexed { i, name -> text(name, x(i), PAD + 28, 12f, look.dim, 900, Side.MIDDLE) }

    val full = (0 until page.rows).filter { line -> (0..6).all { mark(line, it) == Mark.DONE } }.toSet()

    for (line in 0 until page.rows) {
        if (line in full) {
            box(PAD + 3, y(line) - cell / 2, step * 7 - 6, cell, cell / 2, GREEN)
            frame(PAD + 3, y(line) - cell / 2, step * 7 - 6, cell, 2f, 0xFFA4EE4C.toInt())
            continue
        }

        var from = -1

        for (column in 0..7) {
            val date = line * 7 + column - page.lead
            val isOn = column < 7 && date in 0 until page.length && mark(line, column).let { it == Mark.DONE || it == Mark.FROZEN }

            if (isOn && from < 0) {
                from = column
            } else if (!isOn && from >= 0) {
                box(PAD + step * from + 3, y(line) - cell / 2, step * (column - from) - 6, cell, cell / 2, mix(GREEN, 0.26f, look.ground))
                from = -1
            }
        }
    }

    for (i in 0 until page.length) {
        val (line, column) = (page.lead + i) / 7 to (page.lead + i) % 7
        val (x, y) = x(column) to y(line)
        val date = page.first.plusDays(i.toLong())
        val mark = day.marks[date]
        val isToday = date == day.day

        when {
            mark == Mark.FROZEN -> picture("freeze", x - cell * 0.46f, y - cell * 0.5f, cell * 0.92f, cell * 1.02f)
            mark == Mark.PLAYED -> ring(x, y, cell / 2, 3f, GREEN)
            isToday && mark == Mark.DONE -> disc(x, y, cell / 2, GREEN)
            isToday -> disc(x, y, cell / 2, look.key)
        }

        val ink = when {
            mark == Mark.FROZEN -> 0xFF06283C.toInt()
            line in full || (isToday && mark == Mark.DONE) -> ON_GREEN
            mark != null || isToday -> look.text
            date > day.day -> mix(look.dim, if (look == Look.LIGHT) 0.65f else 0.5f, look.ground)
            else -> look.dim
        }
        val size = minOf(14f, cell * 0.56f)
        text((i + 1).toString(), x, y - size / 2, size, ink, 900, Side.MIDDLE)
    }
}

private fun Pen.drawDots(day: Day) {
    val page = Page(day)
    val top = PAD + 28
    val step = (width - 2 * PAD) / 7
    val row = (height - top - PAD - 22) / page.rows
    val radius = minOf(6.5f, row / 2 - 1)
    text(monthOf(day.day), PAD, PAD, 18f, look.text, HEAVY)

    for (i in 0 until page.length) {
        val x = PAD + step * ((page.lead + i) % 7) + radius
        val y = top + row * ((page.lead + i) / 7 + 0.5f)
        val date = page.first.plusDays(i.toLong())

        when (day.marks[date]) {
            Mark.DONE -> disc(x, y, radius, GREEN)
            Mark.FROZEN -> disc(x, y, radius, ICE)
            Mark.PLAYED -> ring(x, y, radius, 2.5f, GREEN)
            null -> disc(x, y, radius, if (date > day.day) mix(look.key, 0.5f, look.ground) else look.key)
        }

        if (date == day.day && day.marks[date] != Mark.DONE) {
            ring(x, y, radius + 2, 2f, look.text)
        }
    }

    text(kept(day).let { if (it > 0) days(it) else "No streak days yet" }, PAD, height - PAD - 14, 14f, look.dim)
}

private fun chartOf(scene: Scene, span: Int): Chart = scene.day.charts.getValue(scene.choice.metric).getValue(span)

private fun amountOf(metric: String, value: Double): String =
    when (metric) {
        // Never rounded up to all of it.
        "accuracy" -> if (value >= 100) "100%" else String.format(Locale.US, "%.1f%%", floor(value * 10) / 10)
        "pace" -> String.format(Locale.US, "%.1f", value)
        else -> count(value.roundToInt())
    }

private fun captionOf(metric: String): String =
    when (metric) {
        "accuracy" -> "correct"
        "pace" -> "digits a second"
        "digits" -> "digits typed"
        else -> "furthest run"
    }

private fun Pen.drawProgress(shape: Shape, scene: Scene) {
    val choice = scene.choice
    val isWide = shape == Shape.WIDE
    // Thirty bars don't fit into a square.
    val chart = chartOf(scene, if (!isWide && choice.days == 30) 14 else choice.days)
    val all = chart.all

    if (all == null) {
        val rho = minOf(96f, height * 0.6f)
        val never = scene.feed.isNew
        text(METRIC_NAMES.getValue(choice.metric), PAD, PAD, 18f, look.text, HEAVY)
        picture(if (never) "waving" else "sleepy", width - rho + (if (isWide) -10 else 12), height - rho + (if (isWide) 0 else 14), rho)
        val lines = when {
            !never -> listOf("Nothing in", nameOfSpan(choice.days))
            isWide -> listOf("Your first run starts it")
            else -> listOf("Your first", "run starts it")
        }
        lines.forEachIndexed { i, line -> text(line, PAD, PAD + 26 + 17 * i, 14f, look.dim) }
        return
    }

    val many = chart.points.size
    val span = when {
        choice.days == YEAR && many > 50 -> nameOfSpan(YEAR)
        ChronoUnit.DAYS.between(chart.from, scene.day.day) >= many -> "$many weeks"
        else -> "$many days"
    }
    val number = amountOf(choice.metric, all)
    val top: Float
    val foot: Float

    if (isWide) {
        val wide = text(number, PAD, PAD, 24f, look.text, HEAVY, room = 150f)
        text(captionOf(choice.metric), PAD + wide + 6, PAD + 7, 14f, look.dim)
        text(span, width - PAD, PAD + 7, 14f, look.dim, side = Side.RIGHT)
        text(shortDate(chart.from), PAD, height - PAD - 11, 12f, look.dim)
        text("Today", width - PAD, height - PAD - 11, 12f, look.dim, side = Side.RIGHT)
        top = PAD + 34
        foot = height - PAD - 19
    } else {
        text(number, PAD, PAD, 30f, look.text, HEAVY)
        text(captionOf(choice.metric), PAD, PAD + 34, 14f, look.dim)
        text(span, PAD, height - PAD - 14, 14f, look.dim)
        top = PAD + 56
        foot = height - PAD - 21
    }

    when {
        choice.metric == "pace" || choice.metric == "accuracy" -> drawRates(chart, top, foot)
        // Neither do the weeks of a year.
        !isWide && many > 14 -> drawBars(joined(chart, 4, choice.metric), top, foot)
        else -> drawBars(chart.points, top, foot)
    }
}

/** `many` points as one: the furthest of their runs, or all of their digits. */
private fun joined(chart: Chart, many: Int, metric: String): List<Double?> =
    chart.points.chunked(many) { some ->
        val known = some.filterNotNull()
        if (metric == "digits" && known.isNotEmpty()) known.sum() else known.maxOrNull()
    }

private fun Pen.drawBars(points: List<Double?>, top: Float, foot: Float) {
    val most = points.filterNotNull().maxOrNull() ?: return
    val room = width - 2 * PAD
    val gap = minOf(3f, room / points.size * 0.32f)
    val step = (room + gap) / points.size
    val old = mix(GREEN, if (look == Look.LIGHT) 0.58f else 0.48f, look.ground)

    points.forEachIndexed { i, value ->
        if (value != null) {
            val tall = maxOf(3f, ((foot - top) * value / most).toFloat())
            val color = if (i == points.lastIndex) GREEN else old
            box(PAD + step * i, foot - tall, step - gap, tall, minOf(3.5f, (step - gap) / 2), color)
        }
    }
}

/** Rates move in a narrow band, so they are a line and don't begin at zero. */
private fun Pen.drawRates(chart: Chart, top: Float, foot: Float) {
    val known = chart.points.filterNotNull()
    val low = known.minOrNull() ?: return
    val band = (known.max() - low).takeIf { it > 0 }
    val step = (width - 2 * PAD) / chart.points.size
    val points = chart.points.mapIndexed { i, value ->
        value?.let {
            val share = if (band == null) 0.5 else (it - low) / band
            PAD + step * (i + 0.5f) to (foot - 6 - (foot - top - 12) * share).toFloat()
        }
    }
    line(points, 3.5f, GREEN)
    points.last { it != null }?.let { (x, y) ->
        disc(x, y, 8.5f, look.ground)
        disc(x, y, 5.5f, GREEN)
    }
}
