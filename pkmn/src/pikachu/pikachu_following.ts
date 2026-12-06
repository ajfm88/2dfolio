// wPikachuOverworldStateFlags bit 1: DisablePikachuFollowingPlayer.
// Pewter Pokecenter and Bill's house can disable following. This transient flag
// is cleared by warp loads and CONTINUE's LoadMapData, which re-enables following.
let followingDisabled = false;

export function isPikachuFollowingDisabled(): boolean { return followingDisabled; }

export function disablePikachuFollowing(): void { followingDisabled = true; }

/** Called by every warp map load (NOT after a battle or blackout — F-1), by
 *  loadSavedGame (CONTINUE), and by startNewGame. Mirrors SchedulePikachuSpawnForAfterText
 *  which enablePikachuFollowingPlayer unless BIT_BATTLE_OVER_OR_BLACKOUT is set. */
export function enablePikachuFollowing(): void { followingDisabled = false; }
