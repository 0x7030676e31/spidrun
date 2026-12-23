/** What the gem of a level looks like. */
export interface Gem {
    /** Its shape, from 0 to 10, a new one every hundred levels. */
    cut: number;
    /** From 0 to 9, a new one every ten. */
    color: number;
    /** From level 1000 on. */
    opal: boolean;
}

const LAST_CUT = 10;
/** After the last shape the best ones take turns. */
const FIRST_OPAL_CUT = 8;

export function gemFor(level: number): Gem {
    const hundreds = Math.floor(level / 100);
    const opal = hundreds >= LAST_CUT;

    return {
        cut: opal
            ? FIRST_OPAL_CUT + ((hundreds - FIRST_OPAL_CUT) % (LAST_CUT - FIRST_OPAL_CUT + 1))
            : hundreds,
        color: Math.floor((level % 100) / 10),
        opal,
    };
}
