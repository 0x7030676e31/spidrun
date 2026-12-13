package com.spidrun.app.widgets

import org.junit.Assert.assertEquals
import org.junit.Test

class BadgeBitmapTest {
    // As core's badgeFor gives them.
    private val level14 = Badge(tier = 1, frame = "circle", band = 1, gems = 0, rings = 0)
    private val level120 = Badge(tier = 12, frame = "shield", band = 2, gems = 0, rings = 0)

    @Test
    fun aTwoDigitLevelTakesItsBandAndTheLargeText() {
        val layers = badgeLayers(14, level14)

        assertEquals("circle", layers.frame)
        assertEquals(BadgeArt.BANDS[1], layers.colour)
        assertEquals(24f, layers.textSize)
    }

    @Test
    fun aThreeDigitLevelTakesTheSmallText() {
        assertEquals(18f, badgeLayers(120, level120).textSize)
    }

    @Test
    fun ringsAndGemsFollowTheBadge() {
        val layers = badgeLayers(350, Badge(tier = 35, frame = "star", band = 4, gems = 2, rings = 1))

        assertEquals(1, layers.rings)
        assertEquals(listOf(24, 32), layers.gemX)
    }
}
