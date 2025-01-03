/**
 * include/strings.ts — 1:1 mirror (PARTIAL) of `decomp/include/strings.h`.
 *
 * STAGE 0 of the 1:1 TEXT workstream: it only declares the `gText_ExpandedPlaceholder_*`
 * (used by `GetExpandedPlaceholder`, string_util.ts) + the transitional bridge for encoding
 * (InitTextData/EncodePlayerName). The rest of strings.h (thousands of OW/menu strings)
 * = Stage 1. The re-exports preserve the ES live binding of the `export let`s (values
 * encoded after InitTextData are visible to the importers).
 */
export {
  gText_ExpandedPlaceholder_Empty,
  gText_ExpandedPlaceholder_Kun,
  gText_ExpandedPlaceholder_Chan,
  gText_ExpandedPlaceholder_Emerald,
  gText_ExpandedPlaceholder_Aqua,
  gText_ExpandedPlaceholder_Magma,
  gText_ExpandedPlaceholder_Archie,
  gText_ExpandedPlaceholder_Maxie,
  gText_ExpandedPlaceholder_Kyogre,
  gText_ExpandedPlaceholder_Groudon,
  gText_ExpandedPlaceholder_Brendan,
  gText_ExpandedPlaceholder_May,
  InitTextData,
  EncodePlayerName,
  IsTextDataInitialized,
} from '../src/strings';
