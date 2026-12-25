package com.spidrun.app.outside

import android.annotation.SuppressLint
import android.content.Context
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.edit
import com.spidrun.app.R
import java.time.Duration
import java.time.LocalDateTime
import java.time.LocalTime

data class Reminder(val at: LocalTime, val title: String, val text: String)

/** Closer to each other than this, the two of a day become one. */
private val NEAR: Duration = Duration.ofMinutes(90)
/** One that comes later than this has missed its moment. */
private val TOO_LATE: Duration = Duration.ofMinutes(90)

private const val CHANNEL = "reminders"
private const val LAST = "last"
// Always the same, so a day's second one takes the place of its first.
private const val NOTE = 1

/** What a day still has to say if nothing more is typed on it, the earliest first. */
fun remindersOn(day: Day, wanted: Reminders): List<Reminder> {
    val enough = "A lesson or ${count(day.goal)} digits in Ranked"
    val isPlayed = day.day in day.marks
    val warns = wanted.streak && day.streak > 0 && !day.done
    val isNear = wanted.daily != null && Duration.between(wanted.daily, LATE).abs() <= NEAR
    val warning = when {
        !warns -> null
        day.freezes > 0 -> Reminder(LATE, "Your streak needs you", "$enough before midnight, or it takes a freeze.")
        else -> Reminder(LATE, "Your ${count(day.streak)}-day streak ends at midnight", "$enough keeps it.")
    }
    val daily = wanted.daily?.takeUnless { isPlayed || (warning != null && isNear) }?.let {
        if (day.streak > 0) {
            Reminder(it, "Keep your streak", "$enough makes it day ${count(day.streak + 1)}.")
        } else {
            Reminder(it, "Time for some pi", "$enough starts a streak.")
        }
    }

    // One of the two that would come close together, at the time the player picked.
    return listOfNotNull(daily, warning?.copy(at = wanted.daily.takeIf { isNear } ?: LATE)).sortedBy { it.at }
}

/** Nothing once the app has been left alone for as long as the feed goes. */
fun nextReminder(feed: Feed, now: LocalDateTime): LocalDateTime? =
    feed.days.flatMap { day -> remindersOn(day, feed.reminders).map { day.day.atTime(it.at) } }
        .filter { it.isAfter(now) }
        .minOrNull()

fun reminderDue(feed: Feed, now: LocalDateTime): Reminder? {
    val day = feed.on(now.toLocalDate()) ?: return null

    return remindersOn(day, feed.reminders).lastOrNull {
        val late = Duration.between(it.at, now.toLocalTime())
        !late.isNegative && late <= TOO_LATE
    }
}

/** Shows what is due, once, however often it is asked. */
@SuppressLint("MissingPermission")
fun remind(context: Context, now: LocalDateTime) {
    val notes = NotificationManagerCompat.from(context)
    val reminder = FeedStore(context).readFeed()?.let { reminderDue(it, now) }

    if (reminder == null || !notes.areNotificationsEnabled()) {
        return
    }

    val kept = context.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE)
    val moment = now.toLocalDate().atTime(reminder.at).toString()

    if (kept.getString(LAST, null) == moment) {
        return
    }

    kept.edit { putString(LAST, moment) }

    notes.createNotificationChannel(
        NotificationChannelCompat.Builder(CHANNEL, NotificationManagerCompat.IMPORTANCE_DEFAULT)
            .setName("Reminders")
            .setSound(null, null)
            .build(),
    )
    notes.notify(
        NOTE,
        NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_reminder)
            .setColor(GREEN)
            .setContentTitle(reminder.title)
            .setContentText(reminder.text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(reminder.text))
            .setContentIntent(openAt(context, "today"))
            .setAutoCancel(true)
            .build(),
    )
}

/** What it asked for is done. */
fun takeReminderBack(context: Context) = NotificationManagerCompat.from(context).cancel(NOTE)
