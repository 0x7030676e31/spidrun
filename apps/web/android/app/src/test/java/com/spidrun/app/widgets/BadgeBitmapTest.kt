package com.spidrun.app.widgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class BadgeBitmapTest {
    @Test
    fun switchesCutAtHundredsAndKeepsTheOpalEdge() {
        assertEquals(0, BadgeArt.cutAt(99))
        assertEquals(1, BadgeArt.cutAt(100))
        assertEquals(9, BadgeArt.cutAt(990))
        assertEquals(10, BadgeArt.cutAt(1000))
        assertEquals(10, BadgeArt.cutAt(1010))
        assertEquals(8, BadgeArt.cutAt(1100))
        assertNotEquals(BadgeArt.layersAt(800), BadgeArt.layersAt(1100))
    }

    @Test
    fun changesColorAtTensAndSizesTheEngravingForTheFace() {
        assertNotEquals(BadgeArt.layersAt(1000), BadgeArt.layersAt(1010))
        assertEquals(26f, badgeTextSize(21))
        assertEquals(16.25f, badgeTextSize(1000))
    }
}
