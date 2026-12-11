import { defaultProfile, type Profile, sanitizeProfile } from "@spidrun/core";
import {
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

/** Merges into the stored doc. Nested maps such as layouts merge key by key. */
export async function saveProfile(db: Firestore, uid: string, patch: Partial<Profile>): Promise<void> {
    await setDoc(profileRef(db, uid), patch, { merge: true });
}
