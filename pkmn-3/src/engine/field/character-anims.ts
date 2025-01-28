/**
 * character-anims.ts — character direction type (down/up/left/right).
 *
 * NB: the NPC strip animation helpers (setIdleFrame/playSingleStep/…) were
 * removed (orphaned dead code after the mirror migration — object-event
 * animation goes through event_object_movement.ts). Only the `Facing` type
 * remains, consumed by tilemap-loader.ts.
 */

export type Facing = 'down' | 'up' | 'left' | 'right';
