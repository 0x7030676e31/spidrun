package com.spidrun.app.outside

import android.Manifest
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.Base64
import android.util.SizeF
import android.widget.RemoteViews
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.io.ByteArrayOutputStream
import java.time.LocalDate
import java.time.LocalDateTime

private const val NOTES = "notes"
private const val CHOICE = "choice"

/** Everything the phone shows of the app outside of it: widgets, reminders and what holding the icon offers. */
@CapacitorPlugin(
    name = "Outside",
    permissions = [Permission(alias = NOTES, strings = [Manifest.permission.POST_NOTIFICATIONS])],
)
class OutsidePlugin : Plugin() {
    private var asked: String? = null

    override fun load() {
        asked = takeRoute(activity.intent)
    }

    override fun handleOnNewIntent(intent: Intent) {
        super.handleOnNewIntent(intent)
        takeRoute(intent)?.let { notifyListeners("route", JSObject().put("route", it), true) }
    }

    /** The place the app was opened at, until it was asked for once. */
    @PluginMethod
    fun askedRoute(call: PluginCall) {
        call.resolve(JSObject().put("route", asked))
        asked = null
    }

    @PluginMethod
    fun savePictures(call: PluginCall) {
        val pictures = call.getObject("pictures") ?: return call.reject("no pictures")
        val store = FeedStore(context)
        pictures.keys().forEach { store.writePicture(it, Base64.decode(pictures.getString(it), Base64.DEFAULT)) }
        redrawAll(context)
        call.resolve()
    }

    @PluginMethod
    fun saveFeed(call: PluginCall) {
        val json = call.getString("feed") ?: return call.reject("no feed")
        val feed = parseFeed(json) ?: return call.reject("the feed can't be read")
        FeedStore(context).writeFeed(json)

        if (feed.on(LocalDate.now())?.done == true) {
            takeReminderBack(context)
        }

        redrawAll(context)
        setShortcuts(context, feed.shortcuts)
        Clock.arm(context)
        call.resolve()
    }

    private fun choiceIn(call: PluginCall): Choice = Choice.read(call.getString(CHOICE)) ?: Choice.FIRST

    private fun widgetIn(call: PluginCall): Widget? =
        widgetNamed(call.getString("kind").orEmpty(), call.getString("size").orEmpty())

    private fun sizeIn(call: PluginCall) = SizeF(call.getFloat("width") ?: 0f, call.getFloat("height") ?: 0f)

    /** Draws a widget the way the home screen will have it, from any feed. */
    @PluginMethod
    fun drawWidget(call: PluginCall) {
        val widget = widgetIn(call) ?: return call.reject("no such widget")
        val feed = call.getString("feed")?.let(::parseFeed) ?: return call.reject("the feed can't be read")
        val look = if (call.getBoolean("dark") == true) Look.DARK else Look.LIGHT
        val size = sizeIn(call)
        val bytes = ByteArrayOutputStream()
        // An example is of a day of its own.
        val now = feed.days.first().day.atTime(LocalDateTime.now().toLocalTime())
        Painter(context, feed, now)
            .picture(widget.kind, size.width, size.height, look, choiceIn(call))
            .compress(Bitmap.CompressFormat.PNG, 100, bytes)
        call.resolve(JSObject().put("picture", Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)))
    }

    /** Opens Android's own window to place a widget. It isn't known what the player does there. */
    @PluginMethod
    fun addWidget(call: PluginCall) {
        val widget = widgetIn(call) ?: return call.reject("no such widget")
        val manager = AppWidgetManager.getInstance(context)

        if (!manager.isRequestPinAppWidgetSupported) {
            return call.resolve(JSObject().put("asked", false))
        }

        val choice = choiceIn(call)
        val placed = PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, PlacedReceiver::class.java).putExtra(CHOICE, choice.toString()),
            // The launcher adds the new widget's id to it.
            PendingIntent.FLAG_UPDATE_CURRENT or
                (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0),
        )
        val asked = manager.requestPinAppWidget(
            ComponentName(context, widget.javaClass),
            // Motorola's launcher shows an empty window for a preview that is drawn, for the one it looks up itself, and
            // for any widget that is hidden from its own list.
            Bundle().apply {
                putParcelable(
                    AppWidgetManager.EXTRA_APPWIDGET_PREVIEW,
                    RemoteViews(context.packageName, widget.preview),
                )
            },
            placed,
        )
        call.resolve(JSObject().put("asked", asked))
    }

    /** Whether Android lets the app remind. `ask` is still open to a question. */
    /** The hole for the camera in the upper edge of an upright screen, in dp. Empty without one. */
    @PluginMethod
    fun camera(call: PluginCall) {
        val found = JSObject()

        // Asked of the screen: the window doesn't know yet while the app starts.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val density = context.resources.displayMetrics.density

            ContextCompat.getDisplayOrDefault(activity).cutout
                ?.boundingRects
                ?.firstOrNull { it.top <= 0 && it.width() < it.height() * 3 }
                ?.let { found.put("left", it.left / density).put("right", it.right / density) }
        }

        call.resolve(found)
    }

    private fun permission(): String =
        when {
            NotificationManagerCompat.from(context).areNotificationsEnabled() -> "yes"
            Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU -> "no"
            getPermissionState(NOTES) == PermissionState.DENIED -> "no"
            else -> "ask"
        }

    @PluginMethod
    fun canRemind(call: PluginCall) = call.resolve(JSObject().put("can", permission()))

    @PluginMethod
    fun askToRemind(call: PluginCall) {
        if (permission() == "ask") {
            requestPermissionForAlias(NOTES, call, "answered")
        } else {
            canRemind(call)
        }
    }

    @PermissionCallback
    private fun answered(call: PluginCall) = canRemind(call)

    /** Android's own page, the only way back after a no. */
    @PluginMethod
    fun openReminderSettings(call: PluginCall) {
        activity.startActivity(
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName),
        )
        call.resolve()
    }
}

/** The launcher placed a widget the app had asked for. */
class PlacedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        val choice = Choice.read(intent.getStringExtra(CHOICE))

        if (id != AppWidgetManager.INVALID_APPWIDGET_ID && choice != null) {
            Choices(context).keep(id, choice)
            redrawAll(context)
        }

        Clock.arm(context)
    }
}
