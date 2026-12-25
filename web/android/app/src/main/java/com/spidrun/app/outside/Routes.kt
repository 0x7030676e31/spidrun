package com.spidrun.app.outside

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import com.spidrun.app.MainActivity
import com.spidrun.app.R

private const val ROUTE = "spidrun.route"

/** Opens the app at a place it knows; see `openRoute` in `web/src/lib/routes.ts`. */
private fun intentTo(context: Context, route: String): Intent =
    Intent(context, MainActivity::class.java)
        .setAction(Intent.ACTION_VIEW)
        // Android takes intents that only differ in their extras for the same one.
        .setData(Uri.fromParts("spidrun", route, null))
        .putExtra(ROUTE, route)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

fun openAt(context: Context, route: String): PendingIntent =
    PendingIntent.getActivity(
        context,
        0,
        intentTo(context, route),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

/** The place an intent asks for, only once. */
fun takeRoute(intent: Intent?): String? =
    intent?.getStringExtra(ROUTE)?.also {
        intent.removeExtra(ROUTE)
        intent.data = null
    }

/** What holding the app's icon offers. */
fun setShortcuts(context: Context, shortcuts: List<Shortcut>) {
    val icons = mapOf("run" to R.drawable.shortcut_run, "lesson" to R.drawable.shortcut_lesson)

    ShortcutManagerCompat.setDynamicShortcuts(
        context,
        shortcuts.mapIndexed { i, (id, name, route) ->
            ShortcutInfoCompat.Builder(context, id)
                .setShortLabel(name)
                .setRank(i)
                .setIcon(IconCompat.createWithResource(context, icons[id] ?: R.drawable.shortcut_review))
                .setIntent(intentTo(context, route))
                .build()
        },
    )
}
