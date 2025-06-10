// src/gpu_regs.ts — home file, 1:1 decomp `src/gpu_regs.c` (GPU register access).
// Decycled from decomp-bridge.ts (spine-decycle, Phase G). The register buffer
// + the VBlank sync live on the runtime substrate (DecompRuntime); these functions
// are the public 1:1-named API that delegates via getRuntime().
import { getRuntime } from '../harness/runtime/decomp-globals';

/** 1:1 decomp `src/gpu_regs.c:66 SetGpuReg(regOffset, value)` — writes a GPU register. */
export function SetGpuReg(reg: number, value: number): void {
  getRuntime().SetGpuReg(reg, value);
}

/** 1:1 decomp `src/gpu_regs.c:131 GetGpuReg(regOffset)` — reads a GPU register. */
export function GetGpuReg(reg: number): number {
  return getRuntime().GetGpuReg(reg);
}
