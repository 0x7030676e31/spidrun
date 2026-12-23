import { stagesOf } from "../learning/progress";
import { type Session, type Step, stepOf } from "./session";

/** How far a lesson is, for the map above its digits. */
export interface LessonPlace {
    /** The stage being learned, from 1; 0 during the warm-up. */
    stage: number;
    stages: number;
    /** What will be asked after this, if the player goes on without a slip. Null at the end. */
    next: Step | null;
}

const isExtra = (step: Step): boolean => step.kind === "weakest" || step.kind === "again";

export function lessonPlace(session: Session): LessonPlace {
    const { steps, step, groups, lesson, stumbled } = session;
    const counted = steps.filter(({ kind }) => kind === "stage");
    // Stages learned in an earlier lesson aren't asked again, but the count goes on from them.
    const earlier = lesson && groups ? stagesOf(groups).length - counted.length : 0;
    const extra = stumbled ? steps.filter(isExtra).length : 0;
    const begun = steps
        .slice(0, step)
        .filter(({ kind }) => kind === "stage" || (stumbled && kind === "weakest"));
    const next = steps[step + 1];

    return {
        stage: stepOf(session).kind === "warmup" ? 0 : earlier + begun.length + 1,
        stages: earlier + counted.length + extra,
        next: next && (stumbled || !isExtra(next)) ? next : null,
    };
}
