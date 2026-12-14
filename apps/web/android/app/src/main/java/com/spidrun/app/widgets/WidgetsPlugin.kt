package com.spidrun.app.widgets

import android.content.Intent
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/** The intent extra a widget tap carries: the app route to open. */
const val ROUTE_EXTRA = "spidrun.route"

@CapacitorPlugin(name = "Widgets")
class WidgetsPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    // The route of the tap that started the app, until the web layer asks for it.
    private var launchRoute: String? = null

    override fun load() {
        launchRoute = activity.intent?.getStringExtra(ROUTE_EXTRA)
        activity.intent?.removeExtra(ROUTE_EXTRA)

        PlacedWidgets.listener = { kind -> notifyListeners("widgetPlaced", JSObject().put("kind", kind)) }
    }

    override fun handleOnDestroy() {
        PlacedWidgets.listener = null
        super.handleOnDestroy()
    }

    override fun handleOnNewIntent(intent: Intent) {
        super.handleOnNewIntent(intent)

        val route = intent.getStringExtra(ROUTE_EXTRA) ?: return
        intent.removeExtra(ROUTE_EXTRA)
        notifyListeners("openRoute", JSObject().put("route", route))
    }

    @PluginMethod
    fun save(call: PluginCall) {
        val json = call.getString("json") ?: return call.reject("json is required")

        SnapshotStore.write(context, json)
        scope.launch {
            updateAllWidgets(context)
            RedrawScheduler.arm(context)
        }
        call.resolve()
    }

    @PluginMethod
    fun consumeLaunchRoute(call: PluginCall) {
        val route = launchRoute
        launchRoute = null
        call.resolve(JSObject().put("route", route))
    }

    /** Asks the launcher to place a widget; resolves `{ supported }` before the person answers. */
    @PluginMethod
    fun requestPin(call: PluginCall) {
        val kind = call.getString("kind") ?: return call.reject("kind is required")
        val settings = HistorySettings(
            call.getString("measure") ?: WidgetConstants.DEFAULT_MEASURE,
            call.getInt("range") ?: WidgetConstants.DEFAULT_RANGE,
        )

        try {
            call.resolve(JSObject().put("supported", requestPinWidget(context, kind, settings)))
        } catch (e: IllegalArgumentException) {
            call.reject(e.message)
        }
    }
}
