package com.spidrun.app.widgets

import android.content.Context
import java.io.File

/** The last snapshot the app wrote, in the app's private files. */
object SnapshotStore {
    private const val FILE = "widget-snapshot.json"

    fun write(context: Context, json: String) {
        val target = File(context.filesDir, FILE)
        val temp = File(context.filesDir, "$FILE.tmp")

        // Write then rename, so a widget never reads half a file.
        temp.writeText(json)
        temp.renameTo(target)
    }

    fun read(context: Context): Snapshot? {
        val file = File(context.filesDir, FILE)

        return if (file.exists()) parseSnapshot(file.readText()) else null
    }
}
