package com.spidrun.app.widgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PendingSettingsTest {
    private class MemoryStore : SettingsStore {
        val values = mutableMapOf<String, String>()

        override fun get(key: String): String? = values[key]

        override fun put(key: String, value: String) {
            values[key] = value
        }

        override fun remove(key: String) {
            values.remove(key)
        }
    }

    private var now = 1_000_000L
    private val settings = WidgetSettings(MemoryStore()) { now }
    private val digits60 = HistorySettings("digits", 60)

    @Test
    fun aPinnedWidgetTakesThePendingSettingsAndClearsTheSlot() {
        settings.setPending(digits60)

        assertEquals(digits60, settings.claimPending(7))
        assertEquals(digits60, settings.get(7))
        assertNull(settings.claimPending(8))
    }

    @Test
    fun anIdWithSettingsIsNotConfiguredAgain() {
        settings.setPending(digits60)
        settings.claimPending(7)

        // The pin callback arrives after the configure screen already claimed the slot.
        assertNull(settings.claimPending(7))
        assertEquals(digits60, settings.get(7))
    }

    @Test
    fun aWidgetAddedFromTheLauncherGetsTheDefaultWhenTheConfigureScreenIsDismissed() {
        assertEquals(HistorySettings("best", 30), settings.resolve(9))
    }

    @Test
    fun aStalePendingSlotFromACancelledPinIsNotClaimed() {
        settings.setPending(digits60)
        now += 10 * 60 * 1000

        assertNull(settings.claimPending(7))
    }

    @Test
    fun aPinOfAnotherKindClearsALeftoverHistorySlot() {
        settings.setPending(digits60)
        settings.clearPending()

        assertNull(settings.claimPending(7))
    }

    @Test
    fun aWidgetClaimedMomentsAgoIsNotConfigured() {
        settings.setPending(digits60)
        settings.claimPending(7)

        // The configure screen opens after the pin callback already claimed the slot.
        assertTrue(settings.justClaimed(7))
        assertFalse(settings.justClaimed(8))

        now += 2 * 60 * 1000
        assertFalse(settings.justClaimed(7))
    }
}
