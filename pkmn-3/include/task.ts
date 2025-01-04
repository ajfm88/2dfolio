/**
 * include/task.ts — 1:1 mirror of `include/task.h` (task system constants).
 * LEAF module (zero imports) → safe source of the constants, outside any ESM cycle
 * (unlike the god-module decomp-globals, where they would hit the TDZ when a cyclic
 * importer reads them at init).
 */
export const HEAD_SENTINEL = 0xFE;   // 1:1 task.h:4
export const TAIL_SENTINEL = 0xFF;   // 1:1 task.h:5
export const TASK_NONE = TAIL_SENTINEL; // 1:1 task.h:6 (#define TASK_NONE TAIL_SENTINEL)
export const NUM_TASKS = 16;         // 1:1 task.h:8
