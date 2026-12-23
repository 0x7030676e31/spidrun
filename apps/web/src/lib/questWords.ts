import { claimedChests, claimOf, ledgerOf, QUEST_PAY, type Quest } from "@spidrun/core";

import { count } from "./format";
import { chestCount, chestName } from "./rewardWords";

/** "25 decimals" or "Silver chest". */
export function payOf({ level }: Pick<Quest, "level">): string {
    const { coins, chest } = QUEST_PAY[level];

    return chest ? chestName(chest) : `${count(coins)} decimals`;
}

/** What several bring together: "50 decimals and 2 chests". */
export function payOfAll(quests: readonly Quest[]): string {
    const claims = quests.map(claimOf);
    const coins = claims.reduce((sum, claim) => sum + claim.coins, 0);
    const chests = claimedChests(ledgerOf(claims)).length;

    return [coins > 0 ? `${count(coins)} decimals` : "", chests > 0 ? chestCount(chests) : ""]
        .filter(Boolean)
        .join(" and ");
}
