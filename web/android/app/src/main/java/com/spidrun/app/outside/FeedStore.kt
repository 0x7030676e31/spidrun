package com.spidrun.app.outside

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import com.spidrun.app.R
import java.io.File

/** The last feed and the pictures that go with it, in the app's private files. */
class FeedStore(private val context: Context) {
    private val folder = File(context.filesDir, "outside").apply { mkdirs() }

    fun writeFeed(json: String) = write("feed.json", json.toByteArray())

    fun readFeed(): Feed? = File(folder, "feed.json").takeIf { it.exists() }?.let { parseFeed(it.readText()) }

    fun writePicture(name: String, png: ByteArray) = write("$name.png", png)

    /** Rho in what the player has on, the gem and so on. The app brings two of Rho for before it was ever opened. */
    fun picture(name: String): Bitmap? =
        BitmapFactory.decodeFile(File(folder, "$name.png").path) ?: when (name) {
            "sleepy" -> BitmapFactory.decodeResource(context.resources, R.drawable.rho_sleepy)
            "waving" -> BitmapFactory.decodeResource(context.resources, R.drawable.rho_waving)
            else -> null
        }

    /** Written next to it and then renamed, so nobody ever reads half a file. */
    private fun write(name: String, bytes: ByteArray) {
        val next = File(folder, "$name.next")
        next.writeBytes(bytes)
        next.renameTo(File(folder, name))
    }
}
