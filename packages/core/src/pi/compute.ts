export type PiFormula = "machin" | "stormer" | "chudnovsky";

const GUARD_DIGITS = 10;

/** Fixed-point arctan(1/x) scaled by `one`. */
function arctanInv(x: bigint, one: bigint): bigint {
    const xSquared = x * x;
    let power = one / x;
    let sum = power;
    let k = 1n;
    let sign = -1n;

    while (power !== 0n) {
        power /= xSquared;
        sum += (sign * power) / (2n * k + 1n);
        sign = -sign;
        k += 1n;
    }

    return sum;
}

function machin(one: bigint): bigint {
    return 16n * arctanInv(5n, one) - 4n * arctanInv(239n, one);
}

function stormer(one: bigint): bigint {
    return (
        4n *
        (44n * arctanInv(57n, one) +
            7n * arctanInv(239n, one) -
            12n * arctanInv(682n, one) +
            24n * arctanInv(12943n, one))
    );
}

/** Integer square root (floor) by Newton's method. */
function isqrt(n: bigint): bigint {
    if (n < 2n) {
        return n;
    }

    let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2) + 1);

    while (true) {
        const next = (x + n / x) >> 1n;

        if (next >= x) {
            return x;
        }

        x = next;
    }
}

const C3_OVER_24 = 640320n ** 3n / 24n;

interface Split {
    p: bigint;
    q: bigint;
    t: bigint;
}

function binarySplit(a: bigint, b: bigint): Split {
    if (b - a === 1n) {
        const p = (6n * a - 5n) * (2n * a - 1n) * (6n * a - 1n);
        const q = a * a * a * C3_OVER_24;
        const t = p * (13591409n + 545140134n * a);

        return { p, q, t: a % 2n === 1n ? -t : t };
    }

    const m = (a + b) / 2n;
    const left = binarySplit(a, m);
    const right = binarySplit(m, b);

    return {
        p: left.p * right.p,
        q: left.q * right.q,
        t: left.t * right.q + left.p * right.t,
    };
}

function chudnovsky(one: bigint, digits: number): bigint {
    const terms = BigInt(Math.floor(digits / 14) + 2);
    const { q, t } = binarySplit(1n, terms);
    const sqrtC = isqrt(10005n * one * one);

    return (426880n * sqrtC * q) / (13591409n * q + t);
}

/** Returns `n` digits of pi after the decimal point (the leading 3 is dropped). */
export function computePiDigits(n: number, formula: PiFormula): string {
    const one = 10n ** BigInt(n + GUARD_DIGITS);
    let scaled: bigint;

    switch (formula) {
        case "machin":
            scaled = machin(one);
            break;
        case "stormer":
            scaled = stormer(one);
            break;
        case "chudnovsky":
            scaled = chudnovsky(one, n + GUARD_DIGITS);
            break;
    }

    return scaled.toString().slice(1, n + 1);
}
