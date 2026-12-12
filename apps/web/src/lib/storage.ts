/** Null where localStorage is missing or blocked, e.g. in Node or some private modes. */
function storage(): Storage | null {
    try {
        return typeof localStorage === "undefined" ? null : localStorage;
    } catch {
        return null;
    }
}

/** Null when the key is missing or storage is unavailable; non-string entries are dropped. */
export function readStringList(key: string): string[] | null {
    let raw: string | null | undefined;

    try {
        raw = storage()?.getItem(key);
    } catch {
        return null;
    }

    if (raw === null || raw === undefined) {
        return null;
    }

    try {
        const parsed: unknown = JSON.parse(raw);

        return Array.isArray(parsed) ? parsed.filter((r): r is string => typeof r === "string") : [];
    } catch {
        return [];
    }
}

export function writeStringList(key: string, list: string[]): void {
    try {
        storage()?.setItem(key, JSON.stringify(list));
    } catch (error) {
        console.warn(`could not write ${key}`, error);
    }
}

/** Null when the key is missing or storage is unavailable. */
export function readString(key: string): string | null {
    try {
        return storage()?.getItem(key) ?? null;
    } catch {
        return null;
    }
}

export function writeString(key: string, value: string): void {
    try {
        storage()?.setItem(key, value);
    } catch (error) {
        console.warn(`could not write ${key}`, error);
    }
}

export function removeKey(key: string): void {
    try {
        storage()?.removeItem(key);
    } catch (error) {
        console.warn(`could not remove ${key}`, error);
    }
}
