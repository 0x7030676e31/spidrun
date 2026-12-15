import { defaultProfile, type Profile, sanitizeProfile } from "@spidrun/core";
import {
    arrayUnion,
    doc,
    type Firestore,
    type FirestoreError,
    onSnapshot,
    setDoc,
    type Unsubscribe,
} from "firebase/firestore";

function profileRef(db: Firestore, uid: string) {
    return doc(db, "users", uid);
}

/** A missing profile doc delivers the defaults. */
export function subscribeProfile(
    db: Firestore,
    uid: string,
    onProfile: (p: Profile) => void,
    onError?: (error: FirestoreError) => void,
): Unsubscribe {
    return onSnapshot(
        profileRef(db, uid),
        (snapshot) => {
            onProfile(snapshot.exists() ? sanitizeProfile(snapshot.data()) : defaultProfile());
        },
        onError,
    );
}

/**
 * Merges into the stored doc. Nested maps such as layouts merge key by key.
 * Purchases and claims only ever grow, so they're unioned in: a device writing from a stale copy can't drop
 * what another device added.
 */
export async function saveProfile(db: Firestore, uid: string, patch: Partial<Profile>): Promise<void> {
    const { purchases, claims, masteryClaims, ...rest } = patch;

    await setDoc(
        profileRef(db, uid),
        {
            ...rest,
            ...(masteryClaims?.length ? { masteryClaims: arrayUnion(...masteryClaims) } : {}),
            ...(purchases === undefined ? {} : { purchases: arrayUnion(...purchases) }),
            ...(claims === undefined ? {} : { claims: arrayUnion(...claims) }),
        },
        { merge: true },
    );
}
