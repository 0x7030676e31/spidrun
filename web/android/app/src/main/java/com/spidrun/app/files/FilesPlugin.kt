package com.spidrun.app.files

import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.io.IOException
import java.io.OutputStream
import kotlin.concurrent.thread

/** Pictures to share or keep, and files the player saves. Needs no permission. Its other side is phoneFiles.ts. */
@CapacitorPlugin(name = "Files")
class FilesPlugin : Plugin() {
    /** Puts a picture where the share menu can read it, in place of the one before. */
    @PluginMethod
    fun keep(call: PluginCall) = work(call) {
        val folder = File(context.cacheDir, "shared")
        folder.mkdirs()
        // Only a plain name, so it can't leave the folder.
        val file = File(folder, File(need(call, "name")).name)
        file.writeBytes(pictureOf(call))
        call.resolve(JSObject().put("uri", Uri.fromFile(file).toString()))
    }

    /** Into the gallery. Before Android 10 that needs a permission, so the player picks the place there. */
    @PluginMethod
    fun savePicture(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            ask(call, "image/png", "spidrun.png")
            return
        }

        work(call) {
            val about = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, "spidrun-${System.currentTimeMillis()}.png")
                put(MediaStore.MediaColumns.MIME_TYPE, "image/png")
                put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/spidrun")
            }
            val store = context.contentResolver
            val place = store.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, about)
                ?: throw IOException("the gallery took no picture")

            try {
                write(place) { it.write(pictureOf(call)) }
            } catch (e: IOException) {
                store.delete(place, null, null)
                throw e
            }

            call.resolve()
        }
    }

    @PluginMethod
    fun saveText(call: PluginCall) = ask(call, "application/json", call.getString("name") ?: "spidrun.json")

    private fun ask(call: PluginCall, type: String, name: String) {
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(type)
            .putExtra(Intent.EXTRA_TITLE, name)

        startActivityForResult(call, intent, "placed")
    }

    @ActivityCallback
    private fun placed(call: PluginCall?, result: ActivityResult) {
        val place = result.data?.data

        if (call == null) {
            return
        }

        if (result.resultCode != Activity.RESULT_OK || place == null) {
            call.reject("canceled")
            return
        }

        work(call) {
            write(place) { out ->
                out.write(call.getString("text")?.toByteArray() ?: pictureOf(call))
            }
            call.resolve()
        }
    }

    private fun write(place: Uri, fill: (OutputStream) -> Unit) {
        val out = context.contentResolver.openOutputStream(place, "wt") ?: throw IOException("nothing to write to")
        out.use(fill)
    }

    private fun need(call: PluginCall, key: String): String =
        call.getString(key) ?: throw IOException("$key is missing")

    private fun pictureOf(call: PluginCall): ByteArray = Base64.decode(need(call, "data"), Base64.DEFAULT)

    /** Off the main thread, with every trouble told to the web side. */
    private fun work(call: PluginCall, run: () -> Unit) {
        thread {
            try {
                run()
            } catch (e: Exception) {
                call.reject(e.message ?: "that didn't work")
            }
        }
    }
}
