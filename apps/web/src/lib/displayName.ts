import type { AppUser } from "../state/AppState";

export function displayNameOf(user: AppUser | null): string {
    if (user === null || user.isAnonymous) {
        return "Guest";
    }

    const name = user.displayName?.trim() || user.email?.split("@")[0]?.trim();

    return name || "Player";
}
