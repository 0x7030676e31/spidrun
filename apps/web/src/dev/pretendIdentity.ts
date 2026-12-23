import { type Identity, type Person, SignInError, type SignInProblem } from "../sync/identity";
import { type PretendCloud, pretendCloud, type Shared } from "./pretendCloud";

export interface PretendIdentity extends Identity {
    /** What goes wrong when signing in, if anything. */
    problem: SignInProblem | null;
    /** Everything that was asked of it, in order. */
    asked: string[];
    clouds: PretendCloud[];
}

/** Signing in without an account anywhere. Each person has their own cloud. */
export function pretendIdentity(
    people: Map<string, Shared>,
    uid: string,
    delay = 0,
    providerId = uid,
): PretendIdentity {
    const answer = async (problem: SignInProblem | null): Promise<void> => {
        await new Promise((resolve) => setTimeout(resolve, delay));

        if (problem !== null) {
            throw new SignInError(problem);
        }
    };

    return {
        problem: null,
        asked: [],
        clouds: [],
        prepare: () => {},

        async signIn(provider): Promise<Person> {
            this.asked.push("sign in");
            await answer(this.problem);

            return { uid, name: "Player", provider, providerId };
        },

        async confirm() {
            this.asked.push("confirm");
            await answer(this.problem);
        },

        async signOut() {
            this.asked.push("sign out");
        },

        async remove() {
            this.asked.push("remove");
        },

        cloud(of) {
            const shared = people.get(of);

            if (!shared) {
                throw new Error(`no cloud for ${of}`);
            }

            const cloud = pretendCloud(shared);
            this.clouds.push(cloud);

            return cloud;
        },
    };
}
