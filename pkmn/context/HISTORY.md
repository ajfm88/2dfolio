# HISTORY — session archive

> ⚠ **This is not the live log.**
>
> Current state, the ordered work queue, open questions and recent sessions live in
> **`STATUS.md`** — read that first, and update it before you stop working.
> (DECISIONS #11, #19.)
>
> This file keeps older session entries once `STATUS.md`'s session log gets long,
> so the live log stays short enough that agents actually read it.
> Since 2026-10-16 it also keeps STATUS.md's archived sections (the full completed-slice table, old
> handoffs, resolved open questions) at the bottom; DECISIONS #61.

Newest first.

## Recent session archive

### 2026-12-15 - D2 checkpoint-04 done (Tower 5F–6F, the ghost Marowak)
- Grok PASS; its one low finding, a test that never turned Encounters OFF, is fixed and its mutation is caught (note 296 §20). Gates: ROM 9,845/9,845; no-ROM 9,205 / 640 skip, 429 files. Committed.
- The user's walkthrough (§21): everything worked; no code change (§22). Next: Claude closes D2 and plans D3.

### 2026-12-15 - D2 checkpoint-04 implemented and checked; review next
- Luna implemented it (note 296 §18). Claude's check undid a change that let Pikachu block older scripted pushes, removed a 2-frame delay before the purified zone's fade, and added 17 played scenes (end of §18).
- Gates: ROM 9,845/9,845; no-ROM 9,205 pass / 640 skip, 429 files. The checkpoint is uncommitted until the review passes.

### 2026-12-15 - D2 checkpoint-04 briefed (Claude)
- The brief: note 296 §17; prompts `notes/303` and `304`. Stale lines in PROJECT, PLAN, ARCHITECTURE, CONVENTIONS and STATUS corrected (test counts, file counts, D1/D2 state). Docs only; no suite run.
- Found while briefing: the purified zone needs a white script fade, and the 6F script a wild-battle command; neither exists yet. A temporary test (deleted) showed the Marowak battle already leaves the right result for RUN, the DOLL, the DOLL after a faint, and a loss. Next: Luna.

### 2026-12-15 - D2 checkpoint-03 done (Tower 3F–4F, the first ghosts)
- Grok PASS; its one low finding, an unpinned Master/Ultra Ball flash, has a test now (note 296 §15). Gates: ROM 9,785/9,785; no-ROM 9,149 / 636 skip, 428 files. Committed.
- Session ended here at the user's request. Next: Claude briefs checkpoint-04 (§16, with the POKé DOLL skip on 6F to keep).

### 2026-12-15 - D2 checkpoint-03 implemented and checked; review next
- Luna implemented it (note 296 §13). Claude's check found no bug in the game code; it fixed one wrong test and added 13 scenes (balls at ghosts, Gastly's own moves, sight).
- Gates: no-ROM 9,147 pass / 636 skip; ROM 9,783/9,783, 428 files. The checkpoint is uncommitted until the review passes.

### 2026-12-15 - D2 checkpoint-02 done; checkpoint-03 briefed (Claude)
- Grok PASS; its one low finding, a test that didn't pin Pikachu's follow command, is fixed and its mutation is caught (note 296 §11). Committed.
- Checkpoint-03's brief: note 296 §12; prompts `notes/301` and `302`. Found while briefing: throwing a ball at a Tower ghost crashes, because its dodge was never built (§12.4). FIGHT, RUN, the POKÉ DOLL and switching work.

### 2026-12-15 - D2 checkpoint-02 implemented and checked; review next
- Luna implemented it (note 296 §9). Claude's check fixed three visible faults in the rival's scene (end of §9), two of them in shared code that also corrects the S.S. Anne, Cerulean and Pewter scenes.
- Committed separately: two battle crashes older than D2 (no PP left; scared of a Tower ghost).
- Gates: no-ROM 9,101 pass / 630 skip; ROM 9,731/9,731. The checkpoint itself is uncommitted until the review passes.

### 2026-12-15 - D2 checkpoint-02 briefed (Claude)
- Brief: note 296 §8; prompts `notes/299` and `300`. Docs only: no code changed, no tests run.
- Found while briefing: a save made with Skip Intro has no `rivalStarter` (the user's has none), so the brief adds a fallback; the two scared faces were never extracted; Pikachu's clip 5 was never extracted either, so he is silent in the Fan Club (repaired in this checkpoint, §8.4).
- The user moved the browser check to after checkpoint-04, for the whole Tower at once.

### 2026-12-15 - D2 checkpoint-01 done (Lavender's five buildings, the Name Rater)
- Grok PASS, no findings (note 296 §5). Claude reran typecheck and the ROM suite on the final tree, closed out (§6) and committed.
- Session ended here at the user's request; context files brought up to date.
- Next: Claude briefs checkpoint-02 (note 296 §7). The player gate covers both.

### 2026-12-14 - D2 checkpoint-01 built (Luna) and checked (Claude)
- Claude fixed five things (note 296 §4): two wrong cries, a screen return 5 frames short, the naming icon, three text boxes, an unneeded map field. Cubone's house is not black. ROM 9,690/9,690; no-ROM 9,071 / 619 skip, 424 files.

### 2026-12-14 - D2 checkpoint-01 briefed (Claude)
- The user confirmed D2's roles (#204). Brief: note 296 §3; prompts `notes/297` and `298`. Docs only: no code changed, no tests run.
- Corrected in the plan: Mr. Fuji's Pokédex is visible now (only he has a toggle row), and the Name Rater's house plays `cities2`.
- Watch in the review: the Name Rater's screen return is shorter than the trade's, and the trade's frames must not change.
- Next: the user gives `notes/297` to Luna, then `notes/298` to Grok.

### 2026-12-14 - D1 complete
- The user's closing walkthrough passed (note 287 §21). DECISIONS #203; CLAUDE, PROJECT and PLAN updated. 18 of 36 milestones.
- Next: plan D2 (Pokémon Tower).

### 2026-12-14 - Player gate for D1 checkpoints 03 + 04 passed; closing walkthrough written
- The user: "all works as intended". In the dark the game had slowed to a crawl: screen read-backs on a GPU canvas. Fixed with `willReadFrequently` on two canvases, and the user confirmed it (note 287 §19). Headless timings cannot show this cost.
- The trainers' "!" is invisible in the dark: colour 3 on a colour-3 floor, as the registers give. Not a bug.
- Checkpoint-05's walkthrough list: note 287 §20.

### 2026-12-14 - D1 checkpoint-04 done (Rock Tunnel's darkness); joint player gate next
- Luna implemented (note 287 §16); Claude's check passed it (end of §16); Grok PASS (§17). Its one low finding, a saved `1` not pinned by a test, is fixed by a test (§18).
- Visible beyond the brief, and ASM-correct: Pikachu's emotion portrait now uses `PAL_PIKACHU_PORTRAIT` on every map.
- Title-exit darkness stays J2 (`notes/57`). A dark trainer battle was not automated; the player gate covers it.

### 2026-12-14 - Claude: D1 checkpoint-04 briefed
- Note 287 §15, prompts `notes/294`/`295`. Docs only: no code changed and no tests run.
- The user will play checkpoints 03 and 04 in one gate, after Grok's review of 04 (§15.9).
- Read from the ASM beyond §1.2: the OPTION screen is dark too, poison flashes bright in the dark, a field whiteout lights the cave for eight frames, and the Escape Rope's spin stays dark.

### 2026-12-14 - D1 checkpoint-03 done (the warp's fade to black); player gate next
- Luna implemented; Claude's check found no defect in the game code and took the new tests from 7 to 16 (note 287 §12).
- Grok FAILED it: the map appears one frame early. Not accepted: the cartridge is black for 10 frames without the load's own, and the port draws 10. A test now counts them; Grok's change gives 11 (§14). No code changed after the review.
- To J2 (`notes/57`): the blackout is the one that is a frame too long; a load that throws leaves a black screen.

### 2026-12-14 - Claude: D1 checkpoint-03 briefed
- Note 287 §11, prompts `notes/292`/`293`. Docs only: no code changed in the repo.
- The fade's shape was tried in a scratch copy: of 8,996 no-ROM tests, one broke for a real reason (a ship cabin test that reads the facing after the step out begins).
- Added to the scope from the ASM: the half second of ignored input after a door. Found on the way: battle transitions draw Red on foot when he is on the Bicycle, and Oak's escort has no door sound. Both are in the brief.

### 2026-12-14 - Claude: Lavender Town's music fixed
- The extractor stopped one wave short, so Lavender's channel 3 played on the previous song's wave. Extracted the sixth; Pokémon Tower gets it too. No engine change.
- Four tests added; three of them fail on the old data. Typecheck, build and both suites pass. No independent review.
- **User-verified the same day:** "we got the eerie feeling of the original. perfect replica".
- Left for J2: the song's highest notes alias in our synthesizer (`notes/57`).
- Next: brief D1 checkpoint-03. Nothing of it is written yet.

### 2026-12-13 - D1 checkpoint-02 done (Rock Tunnel, Lavender outdoors, the town map)
- Luna implemented; Claude's check found no defect and strengthened three tests (+3); Grok PASS with no findings (note 287 §8–§10).
- The town map and the Pokédex AREA page now read the ROM's tables for every map.
- The user's gate for 01 + 02 passed the same day. Open from it: Lavender's music sounds off, for 2026-12-14. Checkpoint-03 is not briefed yet.

### 2026-12-13 - D1 checkpoint-01 done (Routes 9–10, the Pokémon Center); checkpoint-02 briefed
- Luna implemented; Claude's check corrected the Center's place on the town map and added nine live tests; Grok PASS with one low (the Pokémaniac's meeting music had no test), closed (note 287 §4–§6).
- Found: the town map opens on Pallet Town for 51 older maps, and its first Up/Down is wrong. The user added the fix to checkpoint-02.
- Checkpoint-02 briefed in note 287 §7 from the ASM; the tunnel's route was checked by a flood fill over pret's blocks. Not yet played in a browser by the user: the gate is after 02.

### 2026-12-13 - Claude: D1 planned, checkpoint-01 briefed
- Note 287 (plan and brief), prompts `notes/288`/`289`, DECISIONS #202. Docs only: no code changed and no tests run.
- Routes 7–8 are left to D3. The warp's real fade to black, parked since October, becomes checkpoint-03 because the dark tunnel needs it.
- Checked against the maps' own blocks: Route 9's Cut tree is the only way in from Cerulean, and Rock Tunnel's reachable exits need no new warp rule.
- The phone check is the user's, planned for 2026-12-14.

### 2026-12-13 - Claude: C3 complete
- The user's closing walkthrough passed (note 268 §35, DECISIONS #201). Docs only.
- The user asked how to change the trainer's name in a save: `playerName`, plus each own Pokémon's `ot` bytes, which the starter-Pikachu check compares. A console snippet was tested on an in-memory copy of the backup.

### 2026-12-13 - C3 checkpoint-05 (doormat, trash cans, Lt. Surge) done
- Luna implemented; Claude's check corrected the sound after a lost battle with the door open, a warp bit and a comment, and added tests; Grok PASS with two lows, one now pinned by a test and one in `notes/57` (note 268 §32–§34).
- Bank `$08` sound ids now fall back to the battle sounds, as the cartridge's bank does. Five older tests had pinned silence there.
- Not yet played in a browser: the second lock, the open door and Surge. The closing walkthrough covers them.

### 2026-12-13 - Claude: C3 checkpoint-05 briefed
- Note 268 §31, prompts `notes/285`/`286`. Docs only: no code changed and no tests run.
- §30 was re-read against the ASM and the ROM. One correction: the Thunder Badge raises Defense, although Surge says SPEED. The port already does this.
- Two traps added: scripted steps must not warp on indoor mats, and the carried warp bit must stay with the maps that have it today.

### 2026-12-13 - Claude: phone touch controls moved clear of the browser's bar
- On the user's Galaxy Note 10+ (Samsung Internet) the bottom bar covered half the buttons. `game/index.html`: the touch layout uses `100dvh`, and the controls are centered under the canvas instead of at the bottom edge. Landscape and keyboard-only desktop are unchanged.
- Measured in muted Chromium at the phone's size: the old layout matched the user's screenshot; the new one clears the bar even if the browser overstates the height. Typecheck clean; CSS only, full suites not run. **The user's check on the phone is pending** (with note 273 §3's).

### 2026-12-12 - Claude: C3 checkpoints 03 + 04 pass the player gate; checkpoint-05 researched
- The user passed the gate (note 268 §29). Docs only since `a984d89`.
- Checkpoint-05's facts are in note 268 §30. The brief and its prompts are **not** written yet.
- The user's save was backed up from Chrome into `pkmn-save.txt` (VermilionGym, all three trainers beaten).

### 2026-12-12 - C3 checkpoint-04 (Vermilion Gym's map) done
- Luna implemented; Claude checked it against the ASM and added three tests (leaving by both doormats with real key presses; Lt. Surge inert); Nemotron PASS (note 268 §26–§28).
- Found an older bug: a bump into Pikachu on a doormat leaves the building, in every building tried. Fix planned for checkpoint-05 (`notes/57`).

### 2026-12-12 - Claude: C3 checkpoint-04 (Vermilion Gym's map) briefed
- Note 268 §25, prompts `notes/283`/`284`. Docs only.
- The Gym's own map data has Surge's door open; the map script closes it. After a battle near it, the cartridge shows it open and then closing, twice over. Kept.
- Leaner prompts from here: 8 workers, full suites once on the final code, 6 mutations each.

### 2026-12-12 - C3 checkpoint-03 (Dig, Teleport, Flash) done
- Luna implemented; Claude's check before the review found three defects the tests missed, and Luna repaired them; Nemotron PASS (note 268 §22–§24).
- The Escape Rope now lands facing down, rises and falls facing down at 2 frames a step, and stays white longer. Escape Rope and blackout arrivals roll Vermilion's first trash can.
- Full suites now run with `--maxWorkers=8`, about 45 s each instead of about 110 s at 2 workers.
- The battle renderer's 1 ms check takes more samples, because it missed by 0.06–0.14 ms on a busy PC. The limit is unchanged.

### 2026-12-12 - Claude: C3 checkpoint-03 (Dig, Teleport, Flash) briefed
- Note 268 §21, prompts `notes/281`/`282`. Docs only: no code changed and no tests run.
- No extraction is needed: all four texts are already extracted.
- Tracing the shared teleport animation found five differences in our Escape Rope, fixed in this checkpoint (§21.4). The visible ones: the player should land
  facing down, and should rise and fall facing down at 2 frames a step. Ours turns, takes 3, and keeps the old facing.
- Arriving by Escape Rope or blackout also skips `EnterMap`'s two map-loaded flags, so Vermilion's first trash can isn't rolled. Fixed here too, because checkpoint-05 reads it.

### 2026-12-11 - Claude: C3 checkpoints 01 + 02 pass the player gate
- The user played the field-move menu and Cut and reported it implemented correctly. Docs only; no code changed and no tests run.
- The phone test wasn't reported, so it stays open.

### 2026-12-11 - Claude: C3 checkpoint-02b reviewed, fixed and closed
- Grok ran out of usage, so a Sonnet subagent reviewed at the user's request: FAIL on two small defects, both from my brief. Characters and cut sprites changed one
  frame early (VBlank's OAM DMA precedes `PrepareOAMData`), and the old tree's strips were clipped 4 px low. I fixed both and closed the test gaps it found;
  the fixes were not re-reviewed (note 268 §18–§19).
- My gates on the final tree: typecheck and build pass, ROM 9,425/9,425, no-ROM 8,824 / 601, 413 files.

### 2026-12-11 - Claude: C3 checkpoint-02a closed, 02b briefed
- Grok's review failed on one frame: the block was swapped at P+c+1, and the ASM swaps at P+c. The error was in my brief. I made the one-line
  move and shifted the four assertions Grok named; Grok has not re-reviewed it, so 02b's review prompt covers it (note 268 §14–§15).
- My gates on the final tree: typecheck and build pass, ROM 9,409/9,409, no-ROM 8,808 / 601, 411 files.
- 02b's brief is §16, prompts `notes/279`/`280`. It corrects §10.8: the cut sprites are drawn behind the characters (OAM 36–39).

### 2026-12-11 - Claude: C3 checkpoint-02a checked before review; one repair
- Luna's 02a is in the working tree, uncommitted (note 268 §11; Luna's gates: ROM 9,392/9,392, no-ROM 8,791 pass / 601 skip). I ran no tests.
- Reading the diff against the ASM found one defect: CUT facing up reads the faced square's upper tile, so six of the twelve trees
  refuse from below. Repair brief §12, prompt `notes/278`; the review prompt `notes/277` now covers the repair too.

### 2026-12-11 - Claude: C3 checkpoint-02 split into 02a and 02b
- Luna stopped at the brief's split condition without changing any file. Adopted: 02a is the logic and timing, 02b the picture (note 268 §10.8).
- Both blockers are answered there: no retained picture is needed (the scene is still, and `uiTiles.cover` keeps coverage), and clearing the
  cut where `GameMap.load` assigns `mapData` is enough, because a missing map fails before that line.
- Docs only: no code changed and no tests run. Prompts `notes/276`/`277` now cover 02a.

### 2026-12-11 - Claude: C3 checkpoint-02 (Cut) briefed
- Note 268 §10, prompts `notes/276`/`277`. Docs only: no code changed and no tests run.
- Found while tracing the ASM:
  - The text box and the tree stay on screen until the animation starts, then go one third per frame. The sound comes after it.
  - On a Game Boy Color the tree halves flicker and the grass leaves don't: the grass code overwrites the palette bits.
  - Grass across a map edge can be cut (Pallet's north exit faces Route 1's). The plan's "per-load copy" missed that; §10.4 replaces it.

### 2026-12-11 - Claude: phone picture-loading slice closed and committed
- Grok's review passed with no findings (note 273 §5). ROM 9,341/9,341; no-ROM 8,742 / 599, 408 files (Grok's run).
- The cause on the user's real phone is still unconfirmed. `front/25.png` is also loaded elsewhere with no retry: look there first if the phone
  still fails.

### 2026-12-11 - Claude: C3 checkpoint-01 closed and committed; phone slice briefed
- Grok's re-review passed with no findings (note 268 §8). START → POKéMON now lists field moves, STATS, SWITCH, CANCEL; the party cursor sits beside the HP bar in every list.
- Gates (Grok's run): ROM 9,334/9,334; no-ROM 8,735 / 599; typecheck and build ok.
- The phone slice is note 273. Only the battle-picture decoder can produce the user's error. The root cause is still unconfirmed.

### 2026-12-11 - Claude: C3 checkpoint-01 failed review; repair briefed
- Grok's finding is real: the list's prompt returns at R+9, too early. Its R+15 rule wasn't the cartridge's picture either, so note 268 §6.1 gives the full frame table.
- **Found while checking:** the party cursor belongs on each entry's second line (`wTopMenuItemY` = 1). Ours is on the name's line in every party list, battle included. It predates C3; the repair fixes it.
- Luna's repair is in (§7). It redrew the submenu for six frames after a refusal; Claude fixed that line and its test (§7.1) and re-ran typecheck and the full ROM suite.
- The checkpoint stays uncommitted until the re-review passes.

### 2026-12-11 - Claude: phone startup error looked at; fix queued
- The user saw "The source image cannot be decoded" on a phone. Diagnosis and scope are in *Next up* row 1; the cause is likely, not confirmed. No code changed, no tests run.

### 2026-12-11 - Claude: C3 planned; checkpoint-01 briefed
- The user kept C2's roles (DECISIONS #200). Note 268 is the plan; §3 briefs checkpoint-01; prompts `notes/269` (Luna) and `270` (reviewer). Docs only: no code changed and no tests run.
- Found while planning:
  - The field submenu is STATS / SWITCH / CANCEL on the cartridge. Ours copied battle's SWITCH-first order. CANCEL leaves the party menu, and the cursor doesn't wrap.
  - Cut trees grow back on every map load, battles included. `GameMap` must swap blocks on a per-load copy.
  - All 12 trees on the extracted maps have a table swap (note 268 §1.2).
  - Dig, Teleport and Flash are already obtainable, so they became checkpoint-03.
- **Next:** the user relays `notes/269` to Luna.

### 2026-12-10 - Claude: C2 closed; C3 outlined
- The user played C2's closing walkthrough with the 04/05a/05b gate folded in: every check passed (note 251 §34). One unreproduced observation: on an earlier attempt the rival turned before his battle; the replay was correct (faces down from (36,8)). Logged, not a finding.
- C2 closed: DECISIONS #199, PLAN, PROJECT, CLAUDE.md (16 of 36 milestones).
- At the user's request, C3 got only an at-a-glance outline (`notes/267-c3-outline.md`); tomorrow's agent plans it in depth. Found while outlining: the port has no field-move menu yet (party sub-menu is upstream's fixed SWITCH/STATS/CANCEL), and VermilionGym is unextracted.

### 2026-12-10 - Claude: C2 checkpoint-05b closed for the day; gates deferred to the walkthrough
- The user deferred the 04/05a/05b player gate to C2's closing walkthrough at the start of the next session. A banner at the top of this file and queue row 0 ask for both (§33.1 + note 251 §2 item 6).

### 2026-12-10 - Claude: C2 checkpoint-05b closed out and committed
- Luna implemented 05b (§31); Grok FAILed it (§32): the band, window and smoke used Game Boy lines over the port's BG, which sits 4 px higher (notes/57 F-1). The ground jumped 4 px for the window's 122 frames.
- Claude fixed it (§33): all three are moved by `pixelOffsetY`. Also fixed: the departed renderer shows the wrapped BG columns 0–3 until the Dock is left. The erase tail bytes and the one-frame-early window are accepted (#198).
- Gates: no-ROM 8,690 / 596; ROM 9,286/9,286; build ok. The combined player gate is §33.1.

### Archived STATUS session entries (moved 2026-12-11)

### 2026-12-10 - Claude: C2 checkpoint-05b briefed
- Note 251 §30 covers the departure's drawing. BG map 1 is the screen copy with water rows by the auto transfer. Lines 80–127 scroll by d while columns 18–19 are redrawn at pointer + 18. The smoke uses sprites 4–7, and its 16 × n drift runs past OAM into `wTileMap` (Luna traces whether that can be seen). The window covers the screen through the erase; then IMAGEINDEX 0 (§29 finding 2).
- Prompts `notes/265` (Luna, max) and `notes/266` (Grok at high effort, as the user asked who should build it), both muted.

### 2026-12-10 - Claude: C2 checkpoint-05a closed out and committed
- Luna implemented 05a (§27); Grok PASSed it (§28). Claude closed the three lows (§29):
  - The Route 6 test now lets the connection settle, and it catches a connection setting `curMapLoaded2`.
  - The `IMAGEINDEX` write goes to 05b.
  - The drained-press check is equivalent in the port.
- Baseline: ROM 9,279/9,279; no-ROM 8,683 / 596 skip, 405 files. **Next: brief 05b.**

### Archived STATUS session entries (moved 2026-12-10)

### 2026-12-10 - Claude: C2 checkpoint-05 split; 05a briefed
- Checkpoint-04 committed (`ec87255`); the user deferred its player gate to one combined gate after 05b.
- Checkpoint-05 split (note 251 §26): 05a is `VermilionDock_Script`, the departure's flags, music, horns, input locks and exact frame count (~1,270 frames, screen held still), the warp decrement, the walk-out, Vermilion's left-ship path and the `curMapLoaded2` connection fix. 05b draws it. Prompts `notes/263` (Luna) and `notes/264` (Grok), both muted.

### 2026-12-10 - Claude: C2 checkpoint-04 closed out and committed (player gate deferred)
- Luna implemented checkpoint-04 (note 251 §23). Grok's review FAILed (§24). Claude fixed:
  - The rival used Pokémon Tower's party; `partyIndex` is now 0, which is trainer no. 1, Spearow 19.
  - Talking queued the NPC's turn until the box closed. Now `player.ts` turns the NPC at the talk, a deferred turn is served at `printText`, and the box close restores it. The Captain turns for "I feel much better" and faces up after.
  - The two missing 6-frame facing delays are in.
- Mutations are caught. Typecheck is clean; no-ROM 8,680 / 594 skip, ROM 9,274/9,274, build passes. Committed; the user deferred the player gate to a combined gate after one or two more checkpoints.

### 2026-12-10 - Claude: C2 checkpoint-04 briefed
- Read 2F's script and texts, the Captain's room, Cerulean's rival for comparison, `HandlePlayerBlackOut`, `MakeNPCFacePlayer`, `GiveItem` and the music banks. Brief: note 251 §22; prompts `notes/261`/`262` (both carry the mute rule).
- Found for the brief: 2F's loss reset leaves the rival shown in the doorway (Cerulean hides him); a RIVAL2 loss prints no win text; `BIT_NO_NPC_FACE_PLAYER` leaves the Captain's turn request pending; the rub text ends with no button wait; a full bag repeats the rub.
- Next: hand `notes/261` to Luna (max).

### 2026-12-10 - Claude: docs refresh; agent browsers muted
- The user's new standing rule: every browser an agent drives is muted (`--mute-audio`), and every prompt says so (*Slice notes*, `CONVENTIONS.md` → *Tooling traps*).
- STATUS trimmed under 40 KB (C2 checkpoint-01 and older session entries, and the stale A4 paragraph, moved verbatim to `HISTORY.md`). The Maps row now covers C1 and C2 01–03; generated-file counts refreshed (366 JSON, 550 PNG). PROJECT.md's priority, state and test lines, ARCHITECTURE's Stack row and CONVENTIONS' baseline now match 9,260/9,260. Docs only.

### 2026-12-09 - Claude: C2 checkpoints 02 and 03 player-verified and committed; end of day
- The user's combined browser gate passed for both (note 251 §21). The warp sound and Rage questions were cartridge behaviour, not defects. Checkpoint-03 committed.
- The user's save was backed up from Chrome's localStorage log (read-only copy, parsed in the scratchpad) into `pkmn-save.txt`: SSAnne2F, 2.83 h, 46 trainers beaten.
- Baseline: ROM 9,260/9,260; no-ROM 8,668 pass / 592 skip, 405 files. **Next session: brief C2 checkpoint-04** (note 251 §21's last paragraph).

### 2026-12-09 - Claude: C2 checkpoint-03 passed review
- Grok's second re-review PASSed (§19). Claude confirmed the tree was restored and closed both low findings (§20): a 1F cabin exit lands on `$4A` with the bit kept and a down bump re-enters (catches the landing ignoring the carried bit); the backlog wording.
- Next: the user's combined player gate for 02 and 03 (§9.6 + §13.6), then commit.

### 2026-12-09 - Claude: C2 checkpoint-03 second repair
- Grok's re-review FAILed §16 (§17): `IsPlayerStandingOnDoorTileOrWarpTile` clears the bit for a non-door warp tile, so 2F's `$39` stair lands on 3F with it clear and Luna's original behaviour was right. Claude had taken §15's mechanism without reading that routine.
- Second repair (§18): `OverworldState.warpStandingBit` carries the cartridge's bit between ship maps (door or extra-check source keeps it, other warp tile clears it, collision keeps it); other maps unchanged. Tests for 3F, the 1F/B1F stairs and a cabin door both ways; three mutations caught.
- Typecheck and build clean; no-ROM 8,667 pass / 592 skip; ROM 9,259/9,259, 405 files; `git diff --check` clean. The tree is uncommitted. Next: Grok with `notes/260`.

### 2026-12-09 - Claude: C2 checkpoint-03 repaired
- Luna implemented it (§14). Grok FAILed it (§15): arriving on 3F's (19,3) stair (instant tile `$37`) left `standingOnWarp` clear, so a bump right did not return to 2F.
- Claude confirmed it in the ASM, with a corrected mechanism (the bit set by `CheckWarpsNoCollision` survives the warp), and repaired it (§16). On the ship maps, arriving on any warp sets `standingOnWarp`; other tilesets go to J2. Added the arrival test and closed Grok's two low test gaps; the old rule fails the new test.
- Typecheck and build clean; no-ROM 8,665 pass / 592 skip; ROM 9,257/9,257, 405 files. The tree is uncommitted. Next: Grok's re-review with `notes/259`, then the combined player gate for 02 and 03.

### 2026-12-09 - Claude: C2 checkpoint-03 briefed
- Read 2F, its cabins (and `SSAnne2FRooms_2`), 3F and the Bow, `ExtraWarpCheck`'s 3F branch, the Bow's `$15` test, `DisplayTextIDInit`, `_DisplayPokedex` (it marks the species seen) and the six trainers. Wrote note 251 §13 as one checkpoint (the user gates 02 and 03 together) and prompts `notes/257`/`258`.
- Next: hand `notes/257` to Luna.

### 2026-12-09 - Claude: C2 checkpoint-02 committed (player gate pending)
- Luna implemented it (§10); Grok PASSed it (§11) with two low notes, both accepted without changes (§12). 67 extracted maps (the brief said 66). ROM 9,216/9,216; no-ROM 8,629 pass / 587 skip, 405 files.
- The user will check 02 and 03 in the browser together, so 02 is committed now with its gate pending.

### 2026-12-09 - Claude: C2 checkpoint-02 briefed
- Claude read the three maps' headers, objects, scripts and texts, 1F's cabin and B1F warps, the ten trainers' parties, sight ranges and flags, the toggles, the hidden Hyper Potion and the two cries. None of the ten trainers has special moves. Wrote note 251 §9 and prompts `notes/255`/`256` (Luna max, Grok medium).
- Next: hand `notes/255` to Luna.

_Older session entries are in `HISTORY.md` → *Recent session archive*._

Moved verbatim from STATUS.md's session log (C2 checkpoint-01 and older), plus the stale A4 paragraph from *Current phase*.

**A4 is complete (2026-11-29, DECISIONS #179).** The Route 2 kid runs the trade movie and return (player-verified 2026-11-28). Checkpoint-06 audited all ten rows, the three dialogue sets and the seven ROM callers with tests only (note 150). The six later trade NPCs are registered by C1, F1 and H2 when they extract their maps; `story/trade_callers.test.ts` fails until they do. The baseline is ROM 8,195/8,195; no-ROM 7,788 pass / 407 skip, 334 files; typecheck and build passed. **Next: plan B1 (Mt. Moon).**

### 2026-12-09 - Claude: C2 checkpoint-01 repaired, player-verified and committed

- Luna implemented checkpoint-01 (note 251 §4). Grok FAILed it (§5): SHIP/SHIP_PORT function 2 used `WarpTileIDPointers` instead of `WarpTileListPointers`' facing carpet lists, and the collision path skipped `ExtraWarpCheck`. On the cartridge, the four gangplank exits warp at the end of a held exit step, and a side bump there does nothing.
- Claude confirmed it in the ASM and repaired it (§6): the carpet table, the collision gate on SHIP/SHIP_PORT, and tests at the real exits, including a live Dock walk. It also closed Grok's low finding (the Dock is idle with `GOT_HM01` set) and corrected the overworld doc and backlog. Other tilesets' collision rule goes to J2. Two mutations were caught. ROM 9,179/9,179; no-ROM 8,599 pass / 580 skip, 404 files. The tree is uncommitted.
- Grok's re-review PASSed (§7): five mutations caught; ROM 9,179/9,179; no-ROM 8,599 / 580. Claude fixed its low note (the backlog's function-1/2 map list).
- The user's player gate passed. They reported no text at the Kitchen cans. The brief had read `SPRITE_FACING_DOWN` as a facing gate, but it is only the routine's argument. Claude removed the gate, regenerated the data and added tests from every side (§8). The user re-checked the cans in the browser: pass.
- ROM 9,181/9,181; no-ROM 8,601 pass / 580 skip, 404 files. Committed. Next: brief checkpoint-02 (note 251 §9; `notes/255`/`256`).

### 2026-12-09 - Claude: C2 planned; checkpoint-01 briefed
- The user set the roles: Luna (max) implements, Grok (medium) reviews (#197).
- Claude read every S.S. Anne and Vermilion Dock script, object, hidden-event and toggle file, and the engine's ship hooks (`ExtraWarpCheck`, the Bow's warp tile, the departure's smoke and split scroll). Wrote note 251: the outline (6 checkpoints) and checkpoint-01's brief (§3); prompts `notes/252`/`253`.
- Corrected: the previous entry's `index.html` edit was committed in `1681f30`, not left uncommitted.
- Next: hand `notes/252` to Luna.

### 2026-12-09 - Claude: tile animation and Pallet's south edge closed
- The user's player gates passed for the tile animation (note 245) and the Route 21 strip (note 249). Committed. CLAUDE.md's baseline and PNG count (550) refreshed.
- The user edited `game/index.html` (title, favicon, meta, a hard-coded `#touch-controls` block); reviewed, left uncommitted for the user.
- Next: plan C2; ask the user for the roles first.

### 2026-12-08 - Claude: tile animation briefed
- The user set the roles: Luna (max) implements, Grok (high) reviews (#195).
- Claude read `UpdateMovingBgTiles`, `LoadTilesetHeader`, the tileset headers and every `hTileAnimations` writer, and wrote note 245 (one checkpoint, defaults in §1.4) and prompts `notes/246`/`247`.
- Next: hand `notes/246` to Luna.
- Luna (max) implemented checkpoint-01 (note 245 §2): PASS; ROM 9,095/9,095; no-ROM 8,525 pass / 570 skip. The tree is uncommitted. Next: Grok (high) reviews with `notes/247`, then the player gate (§1.6).
- Grok FAIL (§3): the field evolution restore, item-use party menus, the START submenu, two test gaps. Claude fixed the evolution line; a Sonnet subagent (high, at the user's request) repaired the rest (§4): ROM 9,112/9,112; no-ROM 8,542 pass / 570 skip. Claude added finding 5's test and backlogged the CANCEL gap to J2 (§5). Next: Grok re-review with `notes/248`, then the player gate.
- Grok re-review PASS (§6); Claude closed its low test gap (§7). ROM 9,113/9,113; no-ROM 8,543 pass / 570 skip. Next: the user's player gate (§1.6), then commit.
- The user found the Fan Club chairman's "<PLAYER> received a ___!" printing a blank: `story/pokemon_fan_club.ts` printed `BikeVoucherText` without its `stringBuffer` binding (the voucher itself was given). Claude added the binding and a test assertion; an audit found no other field script missing one. Vermilion's music checked: `songs.asm` mapping, ID `$D0`/bank 2 and all 303 reachable commands match the ASM; no fix needed. The Fan Club fix commits separately after the tile gate.

### 2026-12-07 - Claude: C1 planned; autonomous roles trial
- The user set C1's bar (B2's) and new roles (#192): Claude plans, a Haiku subagent implements, a Sonnet subagent reviews, the user only does player gates.
- Claude read the C1 ASM and wrote note 231: the outline (7 checkpoints) and checkpoint-01's brief (§3); prompts `notes/232`/`233`.
- Haiku (max) implemented checkpoint-01 in ~57 min (§4, PASS, 7/8 mutations caught, the 8th equivalent); Sonnet (medium) reviewed in ~10 min (§5, PASS, 15/16 caught, same equivalent). Claude closed out (§6).
- The user's player gate passed ("all works well"). Committed. Next: checkpoint-02.
- Checkpoint-02: Haiku (xhigh) ~43 min, PASS (§8); Sonnet ~11 min, PASS (§9); Claude closed out (§10). The user's gate passed. Committed. Next: brief checkpoint-03 (Vermilion City, Pokécenter, Mart).
- Checkpoint-03: Haiku (max) ~85 min, PASS (§12); Sonnet PASS (§13; MAX_ETHER is Surf-only; connection-crossing `curMapLoaded2` bug → C2 backlog); Claude closed out (§14). The user's gate passed. Committed. The user scheduled water/flower tile animation right after C1. Next: checkpoint-04 (the three small houses).
- Checkpoint-04: Haiku (high) ~26 min, PASS (§16); Sonnet PASS (§17); Claude closed out (§18). The user's gate passed (2026-12-08). Committed. The user deleted the old root save backups and a fresh one was taken (`pkmn-save.txt`). Next session: brief checkpoint-05 (the Fan Club).

### 2026-12-08 - Claude: C1 checkpoint-05 briefed
- The user dropped the suspected lost Vermilion save (they had found the cause). For checkpoint-05 they set Luna (max) to implement and Grok (medium) to review (#193).
- Claude read `scripts/PokemonFanClub.asm`, its text and objects, and the printer entry. Brief: note 231 §19; prompts `notes/240`/`241`. Choosing a mon for the photo PRINT skips the printer session and ends at PrintText4, the text every printer-less cartridge reaches. The printer screen and its music are J2 (§19.5).
- Next: hand `notes/240` to Luna.
- Luna (max) PASS (§20); Grok (medium) PASS, four low findings (§21). Claude moved the re-entry `Random` into the Fan Club script, added `loadGBPal` before PrintText4, and pinned bit 7 and the music (§22). Gates green: ROM 9,035/9,035; no-ROM 8,469 / 566 skip, 396 files. The user's player gate passed. Committed. Next: brief checkpoint-06 (the Bicycle).
- Checkpoint-06 briefed (§23): `ItemUseBicycle`, the saved state, double pace, `red_bike.png`, map-load dismount, bike music, Pikachu hidden while riding, Cerulean's rival music, the blackout reset. Cycling Road, Surf and Fly are out. Prompts `notes/242`/`243`, Luna max / Grok medium. Next: hand `notes/242` to Luna.
- Luna implemented it (§24). Grok FAIL (§25): get-off and Escape Rope swapped to the walking sheet too early. Claude repaired all four findings (§26); gates green. Next: Grok re-review (`notes/244`), then the player gate.
- Grok re-review PASS (§27); its low Pikachu-timing finding is parked to J2 (§28). The user's gate passed ("it all checks out"). Committed. Next: the C1 closing walkthrough.
- The user's C1 closing walkthrough passed ("everything passes"). **C1 closed** (#194). Session ended. Next session: brief the overworld tile animation (water, flowers); ask the user for the roles first.

### Archived STATUS In-progress paragraphs (moved 2026-12-09)

**C1 (Vermilion) is complete** (2026-12-08, DECISIONS #194; note 231): all six checkpoints and the user's closing walkthrough passed. The C1 detail below is kept for reference.

C1 ran under DECISIONS #192/#193. The bar is B2's. The roles are a trial the user is happy with: Claude plans and briefs; a Haiku subagent implements, at max effort for complex checkpoints, extra high for somewhat complex ones and high for simple ones; a Sonnet subagent at medium effort reviews; Claude closes out and commits; the user only does the player gates. Prompts are kept in `notes/232`–`239`. Copy the last pair, `notes/238`/`239`, for each new checkpoint. If the auto-mode check refuses mutations on the real tree, the reviewer mutates a scratch copy of `game/`. Checkpoints 01–04 are complete and player-verified: Route 5 and its gate, the Underground Path, Route 6, Vermilion City with its Pokécenter and Mart, and the three small houses with the Old Rod. **Checkpoint-05 (the Fan Club) is briefed** (note 231 §19; prompts `notes/240`/`241`). For it the user switched the roles (#193): **Luna (max) implements, Grok (medium) reviews**. The photo PRINT's printer session is parked to J2 (§19.5). Luna implemented it (§20), Grok PASSed it (§21), and Claude closed Grok's four low findings (§22). The user's player gate passed and it is committed. **Checkpoint-06 (the Bicycle) is briefed** (§23; prompts `notes/242`/`243`; Luna max, Grok medium); it stays in C1 as one checkpoint. Luna implemented it (§24). Grok FAILed it on two early sprite reloads (§25). Claude repaired all four findings (§26). The tree is uncommitted. Grok's re-review PASSed (§27; its low finding is parked to J2, §28). The user's player gate passed and it is committed. **Next: the user's C1 closing walkthrough** (note 231 §2 item 7): Cerulean → Route 5 → Underground → Route 6 → Vermilion, every building, the Bike Voucher, the Bicycle. Then checkpoint-06 (the Bicycle) and the closing walkthrough. **After C1: overworld water and flower tile animation** (the user, 2026-12-07). The suspected lost Vermilion save was a false alarm; the user resolved it (2026-12-08).

**B2 (Cerulean) is complete** (2026-12-05, #187); the user's closing walkthrough passed. **The move animations (note 203) are complete** (#191; closing battles passed 2026-12-07): checkpoints 01a, 01b, 02 and 03 are complete and player-verified. 04a is complete (note 203 §27), and 182 of 202 animation IDs play under ON. 04b is complete too (§28–§31, Grok PASS), and so is 05 (§32–§35, Grok PASS): 199 of 202 IDs play under ON. 06 is complete too (§36–§42): the wavy screen. It FAILed its first review on Claude's brief, was repaired, and then passed. **All 202 IDs play under ON.** **The user's play-test of 04a, 04b, 05 and 06 passed (2026-12-07).** 06b (the SameBoy measurement) is complete too (§43–§51). The merged, lean checkpoint-07 (#190) is complete (§52–§55), and the user's closing battles passed. **Next: brief C1 (Vermilion).** When the user is away, reviews go to a Claude Haiku subagent (high effort) instead of Grok or Nemotron. Luna's browser smoke is always time-boxed to about 30 minutes, with no walking for random encounters. The B2 detail below is kept for reference.

**B2 (Cerulean): checkpoints 01–07c complete** (2026-12-04; note 182, DECISIONS #183): eight checkpoints, the same bar and roles as B1. Checkpoints 01 (Cerulean City, its Pokécenter and Mart), 02a (the Trashed House, the Badge House), 02b (the Bike Shop, Melanie's house), 03 (the rival and the Rocket thief), 04 (the Gym and Misty), 05 (Route 24 and Nugget Bridge) and 06 (Route 25 and Bill's house map) are player-verified. Checkpoint-07 is split into 07a (Pikachu's assets and emotions; complete, §36–§39), 07b (the live event; complete, player-verified, §40–§43) and 07c (the Eevee list; complete, player-verified, §44–§47). Only the closing walkthrough remains. The Trashed House door guard moves only for Bill's S.S. Ticket (checkpoint-07) or the Rocket. B1 closed after the user's walkthrough (#182; note 151 holds its full log).

### Archived STATUS session entries (moved 2026-12-09)

### 2026-12-07 - Claude: the move animations slice is closed

- The user's closing battles passed (note 203 §52.5): ON and OFF, both sides, status, stat, ball and item.
- Claude closed the slice: DECISIONS #191, the PLAN line, CLAUDE.md and STATUS.
- Next session: brief C1 (Vermilion).

### 2026-12-07 - Luna/Grok/Claude: move animations checkpoint-07 complete (closing battles pending)

- Luna added `battle_move_anim_sweep.test.ts`: all 202 IDs on both turns. It checks the end-state registers, palettes, transfer and holds, and has a cited exception table. She also audited every animation caller and the OFF path, and added a trade-movie OFF-option test (§53). No runtime fix was needed.
- Grok PASSed it (§54) with 9 mutations, all caught. Claude fixed both findings (§55): the sweep now pins the picture-VRAM replacements (Minimize, Acid Armor, Substitute, Transform, `$A8`), and `$78` is renamed Selfdestruct.
- Gates: ROM 8,856/8,856; no-ROM 8,314 pass / 542 skip, 384 files; typecheck and build clean.
- Next: the user's closing battles (§52.5).

### 2026-12-07 - Luna/Grok/Claude: move animations checkpoint-06b complete (SameBoy measurement)

- Luna built a pinned-SameBoy probe that runs the ROM's `AnimationWavyScreen`, and committed a fixture (§44). It confirmed the frame model; the per-line SCX is cycle timing and is parked to J2 (#189, §45).
- Grok FAILed the completion (§47): the scanout → frame mapping is equal ordinals, so the port's wave was one frame late. Luna repaired it (§48–§49): visible frames 7–133, with VBlank 134 missed during `SaveScreenTilesToBuffer2`. Grok PASSed it (§50); Claude fixed its stale-comment finding.
- Claude re-ran the gates: ROM 8,854/8,854; no-ROM 8,312 pass / 542 skip, 383 files; build clean; the fixture reproduces byte for byte.
- The user approved merging 07 and 08 into one lean checkpoint (#190), with an MVP-first priority: end to end within about a year.
- Claude briefed the merged checkpoint-07 (note 203 §52; prompts `notes/229` Luna, `notes/230` review).

### 2026-12-07 - Luna/Grok/Claude: move animations checkpoint-06 complete (player gate pending)

- Luna repaired `$D8` to §39 (§40): 143 frames, the pointer stepping by 2, a stand-in branch test and the `$FFBA` mirror.
- Grok re-reviewed (§41): PASS, no findings, 13 mutations all caught.
- Claude re-ran the gates: ROM 8,847/8,847; no-ROM 8,305 pass / 542 skip, 382 files; build clean. Claude closed out (§42) and committed.
- The §38 review ran overnight because every mutation ran the full suite. Prompts now run each mutation against its covering files only.
- **Next:** 06b (SameBoy measurement; Claude briefs it).
- **06b:** Luna's SameBoy measurement (§44) confirmed the frame model but not the per-line SCX: the VBlank handler's audio work leaves a flat top band, and the writes per line drift. Both are cycle timing; the user parked them to J2 (DECISIONS #189). Claude wrote the completion brief (§45; prompts `notes/225`/`226`). Luna's probe and fixture are uncommitted.
- 06b completion: Grok FAILed it (§47) on the mapping; the wave is one frame late. Claude agrees and briefed the repair (§48; prompts `notes/227`/`228`). The user approved merging 07 and 08 into one lean checkpoint (#190).
- **The user's play-test passed** (2026-12-07): the player gates for 04a (§23.6), 04b (§28.7), 05 (§32.6) and 06 (§36.7). The user asked whether a burn showing the poison-style animation is right: it is. `HandlePoisonBurnLeechSeed` plays `BURN_PSN_ANIM` for both (`core.asm:479-504`).
- Claude briefed 06b (note 203 §43; prompts `notes/223` Luna, `notes/224` review): inject the ROM's `AnimationWavyScreen` into pinned SameBoy (note 128's toolchain), record per-line SCX at mode-3 entry, and commit a fixture that a ROM-free test holds the port's ledger to.

### 2026-12-06/07 - Luna/Grok/Claude: move animations checkpoint-06 FAIL (repaired the next morning)

- Luna implemented `$D8` (note 203 §37) to Claude's §36 brief: the renderer's per-line BG SCX override, WavyScreenLineOffsets, and the routine; the gate is 202 of 202. Smoke not completed: there was no browser tool in her environment.
- Grok reviewed (§38): **FAIL**. High: the loop exits **twice** per frame, because the `rLY` check after H-blank's second write lands in the next line. So there are 128 scans (127 visible), the pointer steps by 2, and the routine is 143 frames, not 269. Low: the ON stand-in branch is unreached by any test. Note: `loadScreenTilesFromBuffer2` doesn't mirror `$FFBA`.
- Both were Claude's brief errors (§36.3.2, and the Psywave rings, which mode 0 already clears). Claude re-checked Grok's cycle count and agrees. §39 holds the corrected model and the repair brief; `notes/221` (Luna) and `notes/222` (Grok) are ready.
- **Nothing is committed.** Luna's code, her §37, Grok's §38, Claude's §39 and the prompts sit in the working tree.
- The user asked for **06b (the SameBoy measurement)** in the queue. It is row 1, after the repair.

### 2026-12-06 - Luna/Grok/Claude: move animations checkpoint-05 complete (player gate pending)

- Luna ported the five OAM object effects (note 203 §33): the spiral (110 frames), shoot balls (21), shoot many (109), leaves and petals (166 each). She extracted six ROM tables at their sym addresses; DeltaXs is 128 bytes, so Petal Dance's overrun bug reads the ROM's bytes. The gate is 199; 14 mutations were all caught. Her smoke was blocked by a policy on the Edge launch and is recorded as not completed.
- Grok reviewed: PASS (§34). Its one low finding: no test read the `$CD3D` alias (wSavedY = wFallingObjectsMovementData). Claude added a test that catches that mutation (§35).
- Claude re-ran the gates: ROM 8,836/8,836; no-ROM 8,295 pass / 541 skip, 381 files; setup unchanged.
- **Next:** Claude briefs checkpoint-06 (`$D8` wavy screen: Psychic, Night Shade, Psywave). The user play-tests 04a, 04b and 05.
- Claude briefed checkpoint-06 (note 203 §36; prompts `notes/219` Luna, `notes/220` review). The loop races the beam: by Claude's M-cycle count there are two rSCX writes per H-blank and one outer iteration per frame, so 255 iterations, 254 visible wavy frames and 269 frames in all. gen1recomp's 128 frames contradicts that, so the brief has Luna and the reviewer re-derive it. Quirks to keep: line 0 shows `hSCX` (2 after the intro); ClearScreen's blank lands in the hidden BG0; Psywave's sound-wave sprites stay on screen.

### 2026-12-06 - Luna/Grok/Claude: move animations checkpoint-04b complete (player gate pending)

- Luna ported the enemy HUD shake (`$E4`/`$E3`, `$A9`; note 203 §29). It is 67 frames, 4 of them held. She extracted both CGB attribute packets from the ROM and made the first battle-renderer change: the `$9B20` split transfer, per-map attributes, and SCX latched from `hSCX`. The gate is 183. She caught one weak test herself, with her own mutations.
- The user is home again, so Grok reviewed: PASS (§30). Its one test gap (the unaligned window path reading BG0's attributes) was closed by Claude's new test, which catches that mutation.
- Brief error: the "overrun" in §28.2.1 was wrong. The block has 18 source rows. Corrected in §31.
- Claude re-ran the gates: ROM 8,818/8,818; no-ROM 8,278 pass / 540 skip, 380 files; setup unchanged.
- **Next:** the user play-tests 04a and 04b; then Claude briefs checkpoint-05.
- Claude briefed checkpoint-05 (note 203 §32; prompts `notes/217` Luna, `notes/218` Grok): five OAM effects, with frame totals 110/21/109/166/166. Finding: Petal Dance's petals 9 and 10 skip the wrap test, so their X deltas run into the ROM bytes after FallingObjects_DeltaXs. A Gen 1 bug, kept; 128 bytes are extracted.

### 2026-12-06 - Luna/Haiku/Claude: move animations checkpoint-04a complete (player gate pending)

- Luna ported checkpoint-04a (note 203 §24): the three tile-ID lists extracted from the ROM, CallWithTurnFlipped, and 22 picture effects (§23.1 miscounted them as 24; the right total is 31). The gate is 182 IDs. She corrected Squish's tile shifts to the ASM. Her browser smoke stalled for over an hour on Route 1 waiting for an encounter, and was dropped.
- The user is away, so a Claude Haiku subagent reviewed (§25): FAIL on the tests, not the code. It found one undisclosed weakened assertion, 4 of 16 mutations missed, and thin ledgers. Luna fixed the tests only (§26).
- Claude re-ran the gates (§27): ROM 8,811/8,811; no-ROM 8,272 pass / 539 skip, 379 files; typecheck, build, diff-check; setup unchanged. Two of the previously missed mutations are now caught.
- **Next: Claude briefs 04b.** The user play-tests 04a (§23.6) when home.
- Claude briefed 04b (note 203 §28; prompts `notes/215` Luna, `notes/216` review). The enemy HUD shake is 67 frames. Its CGB attribute packet's BG1 half reads 192 bytes past its block, which is pinned as ROM bytes. The smoke test is time-boxed to 30 minutes.

### 2026-12-06 - Claude: move animations checkpoint-04a briefed

- Claude read the checkpoint-04 routines in `animations.asm` (993-1004, 1226-1552, 1647-1702, 1808-1957, 2020-2353, 2415-2468, 2654-2766) and computed the gate from the data.
- **Split (#188):** the enemy HUD shake (`$E4`/`$E3`) needs separate BG maps, the window copy, CGB attribute maps 13/11 and back-pic OAM, so it is checkpoint-04b. 04a has the other 24 effects plus CallWithTurnFlipped, and grows the gate from 155 to 182 (Tackle, Quick Attack, Seismic Toss, Dig, Splash, Substitute, Transform, …).
- **Two findings drove the brief:**
  - Acid Armor's `SlideDownMonTiles_7x5`/`7x3` are ROM bytes, so 04a extracts the three tile-ID lists. Only `battle_animations.json` changes.
  - The ball toss inlines HIDEPIC/SHOWPIC. They now go through PlayAnimation, and the ball tests stay unchanged.
- Note 203 §23 holds the brief; the prompts are `notes/213` (Luna) and `notes/214` (Grok). The cited moves were checked against their data rows.
- **Next:** the user sends 213 to Luna, then 214 to Grok. Claude then re-runs the gates and closes out.

### Archived STATUS queue rows: D2 (moved 2026-12-16)

| # | Slice | Notes |
|---|---|---|
| — | ~~Plan D2~~ | Done 2026-12-14: `notes/296-d2-plan.md`. Five checkpoints; the Name Rater moves up from E2. Roles confirmed (#204). |
| — | ~~Brief D2 checkpoint-01~~ | Done 2026-12-14: note 296 §3; prompts `notes/297`/`298`. |
| — | ~~D2 checkpoint-01: Lavender's five buildings~~ | Done 2026-12-15 (note 296 §3–§6). Grok PASS, no findings. ROM 9,690/9,690; no-ROM 9,071 / 619, 424 files. Player gate after checkpoint-04. |
| — | ~~Brief D2 checkpoint-02~~ | Done 2026-12-15: note 296 §8; prompts `notes/299`/`300`. |
| — | ~~D2 checkpoint-02: Tower 1F–2F, the rival, scared Pikachu~~ | Done 2026-12-15 (note 296 §8–§11). Grok PASS, one low finding fixed (a test). ROM 9,731/9,731; no-ROM 9,101 / 630, 427 files. |
| — | ~~Brief D2 checkpoint-03~~ | Done 2026-12-15: note 296 §12; prompts `notes/301`/`302`. |
| — | ~~D2 checkpoint-03: Tower 3F–4F, the Channelers, the first ghosts~~ | Done 2026-12-15 (note 296 §12–§15). Grok PASS, one low finding fixed (a test). ROM 9,785/9,785; no-ROM 9,149 / 636, 428 files. |
| — | ~~Brief D2 checkpoint-04~~ | Done 2026-12-15: note 296 §17; prompts `notes/303`/`304`. |
| — | ~~D2 checkpoint-04: Tower 5F–6F, the purified zone, the ghost Marowak~~ | Done 2026-12-15 (note 296 §17–§20). Grok PASS, one low finding fixed (a test). ROM 9,845/9,845; no-ROM 9,205 / 640, 429 files. |
| — | ~~D2 checkpoint-05: the walkthrough~~ | Played by the user 2026-12-15, everything worked (note 296 §22). |
| — | ~~Close D2~~ | Done 2026-12-16: DECISIONS #205. |

### Archived STATUS queue rows: C3 and D1 (moved 2026-12-16)

| # | Work | Scope |
| --- | --- | --- |
| — | ~~Outline C3~~ | Done 2026-12-10: `notes/267-c3-outline.md` (at-a-glance only, at the user's request). |
| — | ~~Plan C3 + brief checkpoint-01~~ | Done 2026-12-11: note 268 (5 checkpoints + walkthrough), #200; prompts `notes/269`/`270`. |
| — | ~~C3 checkpoint-01: the field-move menu~~ | Done 2026-12-11 (note 268 §3–§9): built, repaired, re-reviewed PASS. Player gate folded into 02's. |
| — | ~~Startup picture loading on phones~~ | Done 2026-12-11 (note 273): at most 8 pictures at once, three tries, the file named in the error. Grok PASS. **Phone gate passed, reported 2026-12-17** (note 273 §3), over local Wi-Fi, never a deployment. ROM 9,341/9,341; no-ROM 8,742 / 599, 408 files. |
| — | ~~Brief C3 checkpoint-02~~ | Done 2026-12-11: note 268 §10; prompts `notes/276`/`277`. |
| — | ~~C3 checkpoint-02a: Cut's logic~~ | Done 2026-12-11 (note 268 §10–§15): extraction, the block swap, growing back, the text, the frame program, the sound. Two defects repaired. ROM 9,409/9,409; no-ROM 8,808 / 601, 411 files. |
| — | ~~C3 checkpoint-02b: Cut's picture~~ | Done 2026-12-11 (note 268 §16–§19): the cut sprites, the thirds, hidden sprites. ROM 9,425/9,425; no-ROM 8,824 / 601, 413 files. |
| — | ~~Player gate: C3 checkpoints 01 + 02~~ | Passed 2026-12-11 (note 268 §20). |
| — | ~~Brief C3 checkpoint-03~~ | Done 2026-12-12: note 268 §21; prompts `notes/281`/`282`. |
| — | ~~C3 checkpoint-03: Dig, Teleport, Flash~~ | Done 2026-12-12 (note 268 §21–§24), with five corrections to the Escape Rope's animation. Nemotron PASS. ROM 9,476/9,476; no-ROM 8,875 / 601, 413 files. **Player gate pending** (§21.7), with checkpoint-04's. |
| — | ~~Brief C3 checkpoint-04~~ | Done 2026-12-12: note 268 §25; prompts `notes/283`/`284`. |
| — | ~~C3 checkpoint-04: Vermilion Gym's map~~ | Done 2026-12-12 (note 268 §25–§28): the map, three trainers, the Guide, statues, cans (trash only) and the door. Nemotron PASS. ROM 9,496/9,496; no-ROM 8,893 / 603, 414 files. |
| — | ~~Player gate: C3 checkpoints 03 + 04~~ | Passed 2026-12-12 (note 268 §29). |
| — | ~~Brief C3 checkpoint-05~~ | Done 2026-12-13: note 268 §31; prompts `notes/285`/`286`. |
| — | ~~C3 checkpoint-05: the doormat, the cans and door, Lt. Surge~~ | Done 2026-12-13 (note 268 §31–§34). Grok PASS. ROM 9,539/9,539; no-ROM 8,935 / 604, 417 files. |
| — | ~~C3 closing walkthrough~~ | Passed 2026-12-13 (note 268 §35). **C3 complete** (#201). |
| — | ~~Plan D1 + brief checkpoint-01~~ | Done 2026-12-13: note 287 (4 checkpoints + walkthrough), #202; prompts `notes/288`/`289`. |
| — | ~~D1 checkpoint-01: Routes 9–10, the Pokémon Center~~ | Done 2026-12-13 (note 287 §3–§6). Grok PASS. ROM 9,568/9,568; no-ROM 8,961 / 607, 418 files. Player gate passed with checkpoint-02's. |
| — | ~~D1 checkpoint-02: Rock Tunnel (lit), Lavender outdoors, the town map~~ | Done 2026-12-13 (note 287 §7–§10). Grok PASS, no findings. ROM 9,605/9,605; no-ROM 8,993 / 612, 419 files. |
| — | ~~Player gate: D1 checkpoints 01 + 02~~ | Passed 2026-12-13 (note 287 §10). |
| — | ~~Lavender Town's music~~ | Fixed 2026-12-14: its wave was never extracted (`notes/57`). User-verified the same day. ROM 9,609/9,609; no-ROM 8,996 / 613, 419 files. |
| — | ~~D1 checkpoint-04: the darkness~~ | Done 2026-12-14 (note 287 §15–§18). Grok PASS, one low finding fixed (a test). ROM 9,665/9,665; no-ROM 9,052 / 613, 422 files. |
| — | ~~Player gate: D1 checkpoints 03 + 04~~ | Passed 2026-12-14 (note 287 §19), with a speed fix for the dark screens. |
| — | ~~D1 closing walkthrough (checkpoint-05)~~ | Passed 2026-12-14 (note 287 §21). **D1 is complete** (DECISIONS #203). |

### Archived STATUS queue rows: C2 (moved 2026-12-14)

| # | Work | Scope |
| --- | --- | --- |
| — | ~~Plan C2 + brief checkpoint-01~~ | Done 2026-12-09: note 251 (6 checkpoints), #197 (Luna max / Grok medium); prompts `notes/252`/`253`. |
| — | ~~C2 checkpoint-01~~ | Done 2026-12-09 (note 251 §3–§8): the Dock, 1F and the Kitchen; player-verified. Luna §4; Grok FAIL §5; Claude's repair §6; Grok PASS §7; the trash-can facing fix §8. |
| — | ~~Brief C2 checkpoint-02~~ | Done 2026-12-09 (note 251 §9; prompts `notes/255`/`256`). |
| — | ~~C2 checkpoint-02~~ | Done 2026-12-09 (note 251 §9–§12): 1F's cabins, B1F and B1F's cabins; Luna §10, Grok PASS §11. **Player gate pending**, run together with checkpoint-03's. ROM 9,216/9,216; no-ROM 8,629 pass / 587 skip, 405 files. |
| — | ~~Brief C2 checkpoint-03~~ | Done 2026-12-09 (note 251 §13; prompts `notes/257`/`258`). |
| — | ~~C2 checkpoint-03~~ | Done 2026-12-09 (note 251 §13–§21): 2F (no rival), its cabins, 3F and the Bow; Luna §14; Grok FAIL §15 and §17; Claude's repairs §16 (withdrawn) and §18 (the carried warp bit); Grok PASS §19; player gate for 02 and 03 passed §21. ROM 9,260/9,260; no-ROM 8,668 pass / 592 skip, 405 files. |
| — | ~~Brief C2 checkpoint-04~~ | Done 2026-12-10 (note 251 §22; prompts `notes/261`/`262`). |
| — | ~~C2 checkpoint-04~~ | Committed 2026-12-10 (note 251 §23–§25). **Player gate deferred** by the user: run it together with checkpoint-05's (and 06's, if split) as one combined gate. |
| — | ~~Brief C2 checkpoint-05a~~ | Done 2026-12-10 (note 251 §26; prompts `notes/263`/`264`). 05 split: 05a = the departure's logic, walk-out, Vermilion path, `curMapLoaded2` fix; 05b = its drawing. |
| — | ~~C2 checkpoint-05a~~ | Committed 2026-12-10 (note 251 §27–§29; Grok PASS, three lows closed). |
| — | ~~Brief C2 checkpoint-05b~~ | Done 2026-12-10 (note 251 §30; prompts `notes/265`/`266`). |
| — | ~~C2 closing walkthrough + the 04/05a/05b player gate~~ | Passed 2026-12-10 (note 251 §34). **C2 complete** (#199). |

### Archived STATUS queue rows (moved 2026-12-09)

| # | Work | Scope |
| --- | --- | --- |
| — | ~~B1 checkpoint-07a3~~ | Done 2026-12-01 (note 151 §61–§64): field Ether/Elixers; player-verified. |
| — | ~~B1 checkpoint-07b1~~ | Done 2026-12-01 (note 151 §65.4–§68): `RefusingText` data. |
| — | ~~B1 checkpoint-07b2~~ | Done 2026-12-02 (note 151 §69–§72): the five evolution stones; player-verified. |
| — | ~~B1 checkpoint-07b3~~ | Done 2026-12-02 (note 151 §73–§76): Rare Candy; player-verified. |
| — | ~~B1 closing walkthrough~~ | Done 2026-12-02: the user's run passed; **B1 closed** (#182). |
| — | ~~Plan B2~~ | Done 2026-12-02: note 182 outline, #183 (bar and roles as B1). |
| — | ~~B2 checkpoint-01~~ | Done 2026-12-02 (note 182 §4–§7): Cerulean City, its Pokécenter and Mart; player-verified. |
| — | ~~B2 checkpoint-02a~~ | Done 2026-12-02 (note 182 §9–§13): the Trashed House and the Badge House; player-verified. |
| — | ~~Brief B2 checkpoint-02b~~ | Done 2026-12-02 (note 182 §14; prompts `notes/187`/`188`). |
| — | ~~B2 checkpoint-02b~~ | Done 2026-12-02 (note 182 §14–§18): the Bike Shop and Melanie's house; player-verified. |
| — | ~~Brief B2 checkpoint-03~~ | Done 2026-12-02 (note 182 §19; prompts `notes/189`/`190`). |
| — | ~~B2 checkpoint-03~~ | Done 2026-12-02 (note 182 §19–§23): the rival and the Rocket thief; player-verified. |
| — | ~~Brief B2 checkpoint-04~~ | Done 2026-12-03 (note 182 §24; prompts `notes/191`/`192`). |
| — | ~~B2 checkpoint-04~~ | Done 2026-12-03 (note 182 §24–§27): Cerulean Gym and Misty; player-verified. |
| — | ~~Brief B2 checkpoint-05~~ | Done 2026-12-03 (note 182 §28; prompts `notes/193`/`194`). |
| — | ~~B2 checkpoint-05~~ | Done 2026-12-03 (note 182 §28–§31): Route 24 and Nugget Bridge; player-verified. |
| — | ~~Brief B2 checkpoint-06~~ | Done 2026-12-04 (note 182 §32; prompts `notes/195`/`196`). |
| — | ~~B2 checkpoint-06~~ | Done 2026-12-04 (note 182 §32–§35): Route 25 and Bill's house map; player-verified. |
| — | ~~Brief B2 checkpoint-07~~ | Done 2026-12-04: split into 07a/07b/07c (note 182 §36, DECISIONS #185); 07a briefed (prompts `notes/197`/`198`). |
| — | ~~B2 checkpoint-07a~~ | Done 2026-12-04 (note 182 §36–§39): Pikachu's Bill's-house movement programs, emotions 23/27/31/32, clips 9/19/26, `switch`; Grok PASS 8/8 mutations. |
| — | ~~Brief B2 checkpoint-07b~~ | Done 2026-12-04 (note 182 §40; prompts `notes/199`/`200`). |
| — | ~~B2 checkpoint-07b~~ | Done 2026-12-04 (note 182 §40–§43): Bill's event and the S.S. Ticket; Nemotron PASS 11/11; player-verified after Claude's gate fix (Bill-Pokémon drawn on entry). |
| — | ~~Brief B2 checkpoint-07c~~ | Done 2026-12-04 (note 182 §44; prompts `notes/201`/`202`). |
| — | ~~B2 checkpoint-07c~~ | Done 2026-12-04 (note 182 §44–§47): Bill's Eevee list on his PC; opencode PASS 8/8 mutations; player-verified. |
| — | ~~B2 closing walkthrough~~ | Done 2026-12-05: the user's run passed; **B2 closed** (#187). |
| — | ~~Plan + brief move animations 01a~~ | Done 2026-12-05: note 203 approved with §6's defaults; 01a briefed (§7; prompts `notes/204`/`205`). |
| — | ~~Move animations checkpoint-01a~~ | Done 2026-12-05 (note 203 §7–§10): all 202 animation IDs and every table extracted; Luna, repaired once (§8.1); Grok PASS; Claude added 5 terminator witnesses. |
| — | ~~Brief move animations checkpoint-01b~~ | Done 2026-12-05 (note 203 §11; prompts `notes/207`/`208`). |
| — | ~~Move animations checkpoint-01b~~ | Done 2026-12-05 (note 203 §11–§14): `move_sounds.json` (166 raw rows), 43 Audio 2 battle SFX (incl. `peck`, which the brief missed), `MOVE_SFX_FILES`; Luna; Grok PASS (its one finding a false positive). |
| — | ~~Brief move animations checkpoint-02~~ | Done 2026-12-05 (note 203 §15; prompts `notes/209`/`210`). |
| — | ~~Move animations checkpoint-02~~ | Done 2026-12-05 (note 203 §15–§18): the interpreter core; 121 animation IDs play under ON; the `$F0` palette fix; Luna; Grok PASS 12/12 mutations; player-verified. |
| — | ~~Brief move animations checkpoint-03~~ | Done 2026-12-05 (note 203 §19; prompts `notes/211`/`212`). |
| — | ~~Move animations checkpoint-03~~ | Done 2026-12-05 (note 203 §19–§22): the four BG palettes, FlashScreenLong, ShakeScreen, water droplets; 155 IDs play under ON; Luna; Grok PASS; player-verified. |
| — | ~~Brief move animations checkpoint-04~~ | Done 2026-12-06: split into 04a/04b (#188); 04a briefed (note 203 §23; prompts `notes/213`/`214`). |
| — | ~~Move animations checkpoint-04a~~ | Done 2026-12-06 (note 203 §23–§27): 22 mon-picture effects (31 ported in all), CallWithTurnFlipped, the three tile-ID lists, ball HIDEPIC/SHOWPIC through PlayAnimation; 182 IDs play under ON; Luna; Haiku-subagent review FAIL on tests, then Luna's fixes (§26) and Claude's re-run passed. Player gate passed 2026-12-07. |
| — | ~~Brief move animations checkpoint-04b~~ | Done 2026-12-06 (note 203 §28; prompts `notes/215`/`216`). |
| — | ~~Move animations checkpoint-04b~~ | Done 2026-12-06 (note 203 §28–§31): the enemy HUD shake `$A9`; the `$9B20` transfer, per-map CGB attributes, SCX from `hSCX`; 183 IDs play under ON; Luna; Grok PASS (one test gap, which Claude closed). Player gate passed 2026-12-07. |
| — | ~~Brief move animations checkpoint-05~~ | Done 2026-12-06 (note 203 §32; prompts `notes/217`/`218`). |
| — | ~~Move animations checkpoint-05~~ | Done 2026-12-06 (note 203 §32–§35): the OAM object effects `$E2`/`$ED`/`$EC`/`$E7`/`$E6`; six ROM tables (DeltaXs 128 bytes, the Petal Dance overrun kept); 199 IDs play under ON; Luna; Grok PASS (one low test gap at `$CD3D`, which Claude closed). Player gate passed 2026-12-07. |
| — | ~~Brief move animations checkpoint-06~~ | Done 2026-12-06 (note 203 §36; prompts `notes/219`/`220`). |
| — | ~~Move animations checkpoint-06~~ | Done 2026-12-07 (note 203 §36–§42): the `$D8` wavy screen. 143 frames (127 visible scans; the pointer steps by 2); rows Psychic/Night Shade 191, Psywave 223; per-line BG SCX in the renderer; **202 of 202 IDs play under ON**. Luna; Grok FAIL on Claude's brief (§38), repaired (§40), Grok PASS (§41). Player gate passed 2026-12-07. |
| — | ~~Move animations checkpoint-06b~~ | Done 2026-12-07 (note 203 §43–§51): the pinned-SameBoy probe and fixture of the ROM's wavy screen. It confirmed the frame model and found the wave one frame late, now fixed (frames 7–133; VBlank 134 missed). The line-level SCX is parked to J2 (#189). Luna; Grok FAIL ×1 (§47), repaired (§49), Grok PASS (§50). |
| — | ~~Move animations checkpoint-07 + closing battles~~ | Done 2026-12-07 (note 203 §52–§55): the all-IDs sweep, caller audit and OFF check (Grok PASS); the user's closing battles passed. The slice is closed (#191). |
| — | ~~Plan C1 + brief checkpoint-01~~ | Done 2026-12-07: note 231 (7 checkpoints), #192 (B2's bar; Haiku subagent implements, Sonnet subagent reviews); prompts `notes/232`/`233`. |
| — | ~~C1 checkpoint-01~~ | Done 2026-12-07 (note 231 §3–§6): Route 5, Route5Gate, UndergroundPathRoute5; the Saffron guard, the RICKY trade; Haiku (max), Sonnet PASS; player-verified. ROM 8,892/8,892; no-ROM 8,345 pass / 547 skip, 387 files. |
| — | ~~C1 checkpoint-02~~ | Done 2026-12-07 (note 231 §7–§10): the Underground Path and Route 6, the Route 6 guard; Haiku (xhigh), Sonnet PASS; player-verified. ROM 8,932/8,932; no-ROM 8,379 pass / 553 skip, 390 files. |
| — | ~~Brief C1 checkpoint-03~~ | Done 2026-12-07 (note 231 §11; prompts `notes/236`/`237`). |
| — | ~~C1 checkpoint-03~~ | Done 2026-12-07 (note 231 §11–§14): Vermilion City, its Pokécenter and Mart; Haiku (max), Sonnet PASS; player-verified. ROM 8,980/8,980; no-ROM 8,424 pass / 556 skip, 391 files. |
| — | ~~Brief C1 checkpoint-04~~ | Done 2026-12-07 (note 231 §15; prompts `notes/238`/`239`). |
| — | ~~C1 checkpoint-04~~ | Done 2026-12-08 (note 231 §15–§18): the three small houses and the Old Rod gift; Haiku (high), Sonnet PASS; player-verified. ROM 9,008/9,008; no-ROM 8,448 pass / 560 skip, 393 files. |
| — | ~~Brief C1 checkpoint-05~~ | Done 2026-12-08 (note 231 §19; prompts `notes/240`/`241`); the printer session parked to J2 (§19.5). |
| — | ~~C1 checkpoint-05~~ | Done 2026-12-08 (note 231 §19–§22): the Pokémon Fan Club; player-verified. Luna (max) PASS (§20); Grok (medium) PASS with four low findings, all closed by Claude (§22). ROM 9,035/9,035; no-ROM 8,469 pass / 566 skip, 396 files. |
| — | ~~Brief C1 checkpoint-06~~ | Done 2026-12-08 (note 231 §23; prompts `notes/242`/`243`). |
| — | ~~C1 checkpoint-06~~ | Done 2026-12-08 (note 231 §23–§28): the Bicycle; player-verified. Grok's re-review PASSed (§27). Luna (max) §24; Grok FAIL §25; Claude's repair §26. ROM 9,077/9,077; no-ROM 8,510 pass / 567 skip, 397 files. |
| — | ~~C1 closing walkthrough~~ | Done 2026-12-08: the user's run passed; **C1 closed** (#194). |
| — | ~~Plan + brief tile animation~~ | Done 2026-12-08: note 245 (one checkpoint), #195 (Luna max / Grok high); prompts `notes/246`/`247`. |
| — | ~~Tile animation checkpoint-01~~ | Done 2026-12-09 (note 245): Luna §2; Grok FAIL §3; repaired §4–§5; Grok PASS §6; §7; player-verified. |
| — | ~~Pallet's south edge (Route 21 strip)~~ | Haiku subagent (max) implemented it (note 249 §2; Claude finished M6–M9 and the evidence). ROM 9,132/9,132; no-ROM 8,557 pass / 575 skip. Done 2026-12-09 (note 249, #196): Haiku (max) §2, Grok PASS §3; player-verified. ROM 9,132/9,132; no-ROM 8,557 pass / 575 skip, 403 files. |

### Archived STATUS session entries (moved 2026-12-06)

### 2026-12-05 - Luna/Grok/Claude/User: move animations checkpoint-03 complete; end of day

- Luna ported the four BG palettes (the SGB C byte on CGB), FlashScreenLong (SGB table, 2/1/1-frame delays, 48 frames), ShakeScreen (b = 8) and the water droplets (X carries over, 138 frames). The gate is 155 IDs (note 203 §20).
- Grok PASS, 12 mutations (§21). Its one "miss" was false: Claude re-ran it, and checkpoint-02 tests catch it. Luna correctly found that the brief's Thunderpunch example had no nested flash; 12 real IDs do (§22).
- Claude re-ran the gates: ROM 8,792/8,792; no-ROM 8,256 pass / 536 skip, 378 files; setup unchanged. The user's play-test passed.
- **Next: Claude briefs checkpoint-04** (mon-picture effects plus CallWithTurnFlipped; queue row 0).

### 2026-12-05 - Luna/Grok/Claude: move animations checkpoint-02 complete

- Luna ported the interpreter core (note 203 §16): special-effect dispatch with `$E1`/`$FE`, both move-sound points (Growl/Roar add to the cry's modifiers), tileset 1, every per-ID routine, and the CGB's SGB-branch palettes (`wAnimPalette` `$F0`, the trade movie's `$F0`). The gate is computed from the data: 121 IDs now animate.
- Grok PASS, 12/12 mutations (§17). Claude re-ran the gates: ROM 8,778/8,778; no-ROM 8,242 pass / 536 skip, 377 files; setup unchanged (§18).
- The user's play-test passed. Their question about Route 25's striped patch south of Bill's house: it is a dock tile, not grass, as on the cartridge.
- **Next: Claude briefs checkpoint-03** (screen and palette effects).
- Claude briefed checkpoint-03 (note 203 §19; prompts `notes/211`/`212`): seven effects, gate 155.

### 2026-12-05 - Luna/Grok/Claude: move animations checkpoint-01b complete

- Luna extracted MoveSoundTable (166 raw rows) and the 43 Audio 2 battle sounds the moves use, plus `MOVE_SFX_FILES` (note 203 §12). She found that the brief's list missed `SFX_Peck` and added it from the source.
- Grok PASS, 8 mutations (§13). Its one finding (the setup `SFX_NAMES` list unchecked) was false: Claude re-ran the mutation and `sfx_jingles.test.ts` catches it (§14).
- Gates: ROM 8,756/8,756; no-ROM 8,220 pass / 536 skip, 376 files; typecheck, build, diff-check; setup idempotent with 44 + 44 new generated files. Nothing changes in play.
- **Next: Claude briefs checkpoint-02** (the interpreter core, the `$F0` fix, a player gate).
- Claude briefed checkpoint-02 (note 203 §15; prompts `notes/209`/`210`). A census of the data puts 121 IDs in the gate set; CallWithTurnFlipped moves to 04 (only special effects call it).

### 2026-12-05 - Luna/Grok/Claude: move animations checkpoint-01a complete (`c1e7cd2`)

- Luna extracted the whole animation data (note 203 §8). Claude's pre-review caught 15 deleted old test witnesses (§8.1). Luna restored them (`notes/206`, §8.2), +23 net tests.
- Grok first returned a gate re-run instead of a review. On a follow-up it reviewed properly: PASS, 8 mutations (§9), with one low finding (an unwitnessed terminator guard). Claude added five terminator rows (§10).
- Gates: ROM 8,703/8,703; no-ROM 8,216 pass / 487 skip, 375 files; typecheck, build, diff-check; setup idempotent. Nothing changes in play.
- **Next: Claude briefs checkpoint-01b** (move sounds).

### 2026-12-05 - Claude: move-animation plan (note 203) while the user walks B2

- The user is playing B2's closing walkthrough. The result isn't in yet, and B2 stays open until it passes.
- The user settled the move animations' bar and roles first (#186): frame-exact; Luna (extra high) implements, Grok reviews.
- Claude traced `animations.asm` and the data and wrote note 203: 202 IDs, 39 special-effect commands, ~43 new battle SFX plus `MoveSoundTable`. There are 9–10 checkpoints, and IDs go live as their parts land (the gate set).
- **Finding:** on CGB, Yellow sets `wOnSGB` = 1, so `wAnimPalette` is `$F0`. The live poof, ball and trade OAM use `$E4`. Checkpoint-02 fixes it, with a player check.
- **The user's B2 closing walkthrough passed** ("all of the walkthrough passed"). Claude closed B2: PLAN (B2 ✅), DECISIONS #187, CLAUDE.md, PROJECT, STATUS. 14 of 36 milestones.
- The user approved note 203 with §6's defaults (the palette fix in 02; the SameBoy measurement in 06). Claude briefed checkpoint-01a (note 203 §7) and wrote the prompts `notes/204` (Luna) and `notes/205` (Grok).
- **Next:** the user sends 204 to Luna, then 205 to Grok; Claude then re-runs the gates and closes 01a out.

### 2026-12-04 - Sol/opencode/Claude/User: B2 checkpoint-07c complete; end of day

- Sol implemented Bill's Eevee list (BillsHousePokemonList): the LEFT_BILLS_HOUSE_AFTER_HELPING branch of `BILLS_HOUSE_PC` (`story/hidden_events.ts`), script commands `saveScreenBuffer2`/`restoreScreenBuffer2`/`displayPokedex`, and `main.ts`'s `field_pokedex`/`field_pokedex_return` states reusing `PokedexMenu.showData`. **Sol did not write §45** (reported in chat only); §47 records what changed instead.
- opencode reviewed with `notes/202`: PASS, 8/8 mutations (§46).
- Claude re-ran every gate: ROM 8,675/8,675; no-ROM 8,212 pass / 463 skip, 375 files; typecheck, build, `git diff --check` clean; setup changes nothing. Fixed style only: an unindented line, a duplicate `audio_flags` import, a trailing space in §46. Close-out §47.
- **The user passed the whole §44.5 player gate.** Checkpoint 07 (a/b/c) is done; every B2 checkpoint is complete.
- Save backups unchanged: `pkmn-save.txt`, `pkmn-save-2026-12-04-before-bill.txt`, `pkmn-save-2026-11-30.txt` (untracked user data, never touch or commit).
- **Next: the user's B2 closing walkthrough (note 182 §2 item 8).** No prompt needed. When it passes, Claude closes B2: PLAN (B2 ✅, 14/36), DECISIONS (a closing entry like #182), CLAUDE.md *Where things stand*, PROJECT, STATUS. Then Claude plans the attack move animations (#94, #184).

### 2026-12-04 - Sol/Grok/Nemotron/Claude/User: B2 checkpoints 07a and 07b complete; end of day

- Sol implemented Pikachu's Bill's-house assets and emotions (note 182 §37); Grok PASSED (§38), 8/8 mutations caught, and appended cleanly (insertions only).
- Claude re-ran the gates: ROM 8,645/8,645; no-ROM 8,183 pass / 462 skip, 372 files; setup idempotent (295 JSON, 544 PNGs, 1,142 files). Claude fixed a trailing blank line both missed and the static-export test title (§39), and updated the count lines.
- No player gate: nothing changes in normal play. The faces and cries are first seen at 07b's gate.
- Claude then briefed 07b (§40): `BillsHouse_Script` 0–9, the cell separator, the S.S. Ticket and guard swap, Bill 2 and `Route25ToggleBillsScript`. Engine pieces: the "?" emote, Pikachu's face from a map script, an unguarded Pikachu program call, the saved `BIT_PIKACHU_MAP_SCRIPT_ACTIVE` (it also gates the poison step, so the Pewter Pokécenter changes too) and a Route 25 load latch. Prompts `notes/199`/`200`.
- The user sent 199 to Sol (§41) and 200 to Nemotron, which reviewed in Grok's role: PASS, 11/11 mutations (§42). Claude re-ran the gates: ROM 8,664/8,664; no-ROM 8,201 pass / 463 skip, 374 files; setup idempotent (545 PNGs, 1,143 files); no whitespace errors. Close-out §43; count lines updated.
- **Player gate: Bill-Pokémon was invisible during Pikachu's entry sequence** (screens 2026-12-04). Script 0's two UpdateSprites used the font-loaded variant, which updates only Pikachu; Claude switched them to the plain UpdateSprites (`fontLoaded: false`, as `pewter_city.ts`) and added a live test without the rig's sprite refresh (fails on the old code). ROM 8,665/8,665; no-ROM 8,202 pass / 463 skip. The user then passed the whole §40.6 gate.
- Backlog note 57:522 (Bill's half) is resolved.
- The user's save was backed up again from Chrome's storage files (Route 25 (44,6) after Bill, 2.07 h). **Three untracked root save backups now, all user data, never touch or commit:** `pkmn-save.txt` (latest), `pkmn-save-2026-12-04-before-bill.txt` (Route 25 before Bill's event) and `pkmn-save-2026-11-30.txt` (Mt. Moon). Future prompts should name all three.
- Claude then briefed 07c (§44): the PC's Eevee list, reusing the catch's Pokédex page and the blackboard's menu loop; cartridge details pinned: the cursor returns on the viewed species, menu order is internal ID ($66–$69), and the species is marked SEEN after its page. Prompts `notes/201`/`202` (the review prompt is reviewer-neutral).
- The user then sent 201 to Sol and 202 to opencode (next entry).

### Archived STATUS session entries (moved 2026-12-04)

### 2026-12-04 - Sol/Grok/Claude/User: B2 checkpoint-06 complete

- Sol implemented Route 25 and Bill's house map (note 182 §33). Grok PASSED (§34), with all nine mutations caught.
- Grok's write replaced the whole working copy of note 182 with §34. Claude rebuilt it from `ab239e4`, Sol's §33 from the session and Grok's clean copy (§35). **Future review prompts must say: append with an editor tool, never a PowerShell string or a whole-file write.**
- The player gate passed (§32.7). ROM 8,629/8,629; no-ROM 8,170 pass / 459 skip, 370 files.
- The user's cleared browser save was restored from `pkmn-save.txt`; the backup is now refreshed from Chrome's storage on Route 25.
- Claude then split checkpoint-07 in three (§36, #185) and briefed 07a: six Pikachu movement programs, four emotions (Confused, Surprised, Confused2/3) with faces, cries and `CHECKBILLSHOUSE`, and the `switch` SFX. Prompts `notes/197`/`198`; the Grok prompt now says how to append safely.
- The user then sent 197 to Sol and 198 to Grok (next entry).

### 2026-12-04 - Claude: B2 checkpoint-06 briefed

- Briefed Route 25 and Bill's house map (note 182 §32; prompts `notes/195`/`196`).
- Found:
  - Route 25's `def_trainers` has no argument, so header 0 is object 1. The sights are 2,3,3,2,4,4,3,2,2. Its Jr. Trainer M shares Route 24's party row 2.
  - Bill's house text 4 (`DontLeave`) has no object and nothing displays it.
  - Bill's text 1 writes state 2 itself, on both answers, and closes with the outer wait.
  - `BillsHouse_CheckPikachuEmotion` only applies once following is disabled, so Pikachu needs nothing in 06.
- Boundary: 06 extracts all of Bill's house texts but makes only Bill-as-Pokémon's talk and the PC's monitor text live. Everything else (scripts 0–9, the toggle script, Pikachu, the S.S. Ticket) is 07.
- Fixed stale lines: STATUS (map list, file counts, the tests row, *In progress*), CLAUDE.md, PROJECT.md, ARCHITECTURE.md's extractor counts, and PLAN's B2 row. Moved the three oldest log entries (02a, 02b) to HISTORY to stay under 40 KB.
- **Next: the user sends 195 to Sol, then 196 to Grok.**

### 2026-12-03 - Sol/Grok/Claude/User: B2 checkpoint-05 complete; end of session

- Sol implemented Route 24 and Nugget Bridge (note 182 §29). Grok BLOCKED (§30): the `GOT_NUGGET` gate on the (10,15) trigger was right but untested (mutation g passed).
- Claude closed it (§31): a new `route24.test.ts` case pins the gate and that the trainers still engage. Mutation g now fails. The player gate passed. ROM 8,606/8,606; no-ROM 8,151 pass / 455 skip, 367 files.
- **Next session: brief checkpoint-06** (Route 25 and Bill's house map), queue row 0. Notes for it:
  - open Route 24's east edge (Route 24 → Route 25, offset 0; add `0x24: 'Route25'` to the map-id table);
  - `Route25ToggleBillsScript` hides the Nugget Bridge guy (`TOGGLE_NUGGET_BRIDGE_GUY`) and toggles Bill: that is checkpoint-07;
  - the next free note number is 195; note 182's next section is §32.

### 2026-12-03 - Claude: B2 checkpoint-05 briefed

- Briefed Route 24 and Nugget Bridge (note 182 §28; prompts `notes/193`/`194`).
- Found:
  - there are six header trainers, not five: the grass Jr. Trainer M at (5,20) has sight 4;
  - the Rocket gives the Nugget before the battle, so a loss keeps it and he never offers a rematch;
  - unlike Melanie, Damian never sets `wDoNotWait`, so his NO and repeat lines keep the outer wait;
  - Route 24's east edge stays a border until checkpoint-06.
- **Next: the user sends 193 to Sol, then 194 to Grok.**

### 2026-12-03 - Sol/Grok/Claude/User: B2 checkpoint-04 complete

- Sol implemented Cerulean Gym and Misty (note 182 §25). Grok PASSED (§26) with all eight mutations caught.
- Claude's close-out read found nothing to fix (§27). The player gate passed. ROM 8,584/8,584; no-ROM 8,132 pass / 452 skip, 365 files.
- The user placed the attack move animations right after B2 (#184).
- **Next: brief checkpoint-05** (Route 24 and Nugget Bridge), queue row 0.

### 2026-12-03 - Claude: B2 checkpoint-04 briefed

- Briefed Cerulean Gym and Misty (note 182 §24; prompts `notes/191`/`192`), with Pewter Gym as the precedent and a table of how the two differ (§24.3).
- Found:
  - the first reward text is the badge info (text 5), and TM11's text has no explanation and no wait;
  - nothing is toggled after the win, but both gym trainers are set beaten;
  - the meet music is `meetmaletrainer`, because `wGymLeaderNo` is still 0 when `EngageMapTrainer` runs;
  - the guide reads `BEAT_MISTY`, with no YES/NO;
  - the statues are at y 11;
  - obedience (cap 30) and "no Cascade stat boost" already hold in code, so they get tests only.
- **Next: the user sends 191 to Sol, then 192 to Grok.**

### 2026-12-02 - Sol/Grok/Claude/User: B2 checkpoint-03 complete; end of day

- Sol implemented the rival and the Rocket thief (note 182 §20). Grok PASSED (§21) with mutation d uncaught.
- Claude closed it (§22): both events' texts now read the event as they run (`expand`), so the order is pinned, and `PAD_CTRL_PAD` is now `'dpad'`. Bill's S.S. Ticket also swaps the door guards; this is noted for checkpoint-07.
- The player gate passed (§23). The Rocket correctly shows no "!". ROM 8,566/8,566; no-ROM 8,117 pass / 449 skip, 363 files.
- **Next session: brief checkpoint-04** (Cerulean Gym and Misty), queue row 0.

### 2026-12-02 - Claude: B2 checkpoint-03 briefed

- Briefed the Cerulean rival and the Rocket thief (note 182 §19; prompts `notes/189`/`190`).
- Found:
  - two inverted ASM labels: `.playerBelowRocketThief` is the (30,9) case, and `.playerOnRightSideOfBridge` is x 20 in both rival scripts. At x 21 the rival starts at x 21 (MAPX 25) and exits LEFT.
  - after the win, the rival's text prints the Bill line, because the event is set first.
  - the rival and Rocket texts were never extracted.
  - the Rocket must start his battle from his handler, with no `trainerClass` in the map data.
- **Next: the user sends 189 to Sol, then 190 to Grok.**

### 2026-12-02 - Sol/Grok/Claude/User: B2 checkpoint-02b complete

- Sol implemented the Bike Shop and Melanie's house (note 182 §15). Grok BLOCKED on four points (§16).
- Claude fixed them (§17). Talking now runs a registered handler for `text_far` + `text_asm` entries, so the three mons cry. This also fixes **Pewter's Nidoran, which had never cried**. Melanie's full-box close now waits for a button (the brief's §14.3 was wrong). The PC-only voucher and the normal delay after the menu are now pinned.
- At the player gate, the Bike Shop woman was silent: her `printText` entry never reached her handler. That dispatch is fixed and covered by a live test; no other map has the case.
- The player gate then passed (§18). ROM 8,543/8,543; no-ROM 8,096 pass / 447 skip, 361 files.
- **Next session: brief checkpoint-03** (the rival and the Rocket thief), queue row 0.

### 2026-12-02 - Claude: B2 checkpoint-02b briefed

- Briefed the Bike Shop and Melanie's house (note 182 §14; prompts `notes/187`/`188`).
- Found: the clerk never compares the price with money; Yellow resets `BIT_NO_TEXT_DELAY` before the menu (Red's instatext fix); all three Bike Shop texts are `text_asm`; there are **six** `PrintNewBikeText` tiles, not four (§8 was wrong); Melanie sets the no-outer-wait flag on every branch, and her box path adds a button wait.
- **Next: the user sends 187 to Sol, then 188 to Grok.**

### 2026-12-02 - Sol/Grok/Claude/User: B2 checkpoint-02a complete; end of day

- Sol implemented the Trashed House and the Badge House, with a `'special'` ListMenu kind (note 182 §10). Grok BLOCKED (§11): the PC-only guru test never reached the PC.
- Claude fixed it with a live save-seeded PC test, and mutation b now fails. Claude also replaced Sol's runtime `UnknownMap_62/230` shim by naming both houses in `maps.ts`; the brief had wrongly said the city already named them (§12).
- Backlogged the global edge stop in `GameMap.isWalkable` (note 57).
- The player gate passed, including the hidden Rare Candy (§13). ROM 8,526/8,526; no-ROM 8,082 pass / 444 skip, 359 files.
- **Next session: brief checkpoint-02b** (Bike Shop, Melanie), queue row 0.

### Archived STATUS session entries (moved 2026-12-03)

### 2026-12-02 - Sol/Grok/Claude/User: B2 checkpoint-01 complete

- Sol extracted and wired Cerulean City, its Pokécenter and Mart (note 182 §5). Grok PASSED (§6), seven of seven mutations caught.
- Claude fixed Grok's stale test title. The player gate passed (§7).
- Brief correction: the hidden Rare Candy at (15,8) is only reachable through the Badge House's north door, so it moves to checkpoint-02's gate.
- ROM 8,502/8,502; no-ROM 8,061 pass / 441 skip, 357 files.
- Split checkpoint-02 into 02a (Trashed House, Badge House) and 02b (Bike Shop, Melanie) (note 182 §8). Briefed 02a (§9; prompts `notes/185`/`186`).
- **Next: the user sends 185 to Sol, then 186 to Grok.**

### 2026-12-02 - Claude/User: B1 closed; B2 outlined; checkpoint-01 briefed

- The user played the B1 closing walkthrough with their real save; everything worked.
- Marked B1 ✅ in PLAN.md, CLAUDE.md (13 of 36), PROJECT.md; DECISIONS #182.
- Planned B2 with the user: same bar and roles as B1 (#183). Outline in `notes/182-b2-plan.md`: eight checkpoints; no new field item uses.
- Briefed B2 checkpoint-01 (note 182 §4; prompts `notes/183`/`184`). Found: naming CeruleanCity in `maps.ts` opens Route 4's east edge by itself; the Electrode/Cooltrainer texts read `hRandomAdd` without calling `Random`; Guard1 starts OFF, Guard2 ON.
- **Next: the user sends 183 to Sol, then 184 to Grok.**

### 2026-12-02 - Sol/Grok/Claude/User: B1 checkpoint-07b3 complete; end of day

- Sol implemented Rare Candy (`field_rare_candy.ts`, `field_medicine.ts`; note 151 §74). Grok BLOCKED (§75) on two points:
  - USEDITEM: the brief was wrong. `cp CALCIUM + 1` skips it for `$28`.
  - The level-up offer's background was unpinned.
- Claude fixed both and proved the mutations now fail (§76). It also corrected §73.1.
- The user passed every browser check. ROM 8,477/8,477; no-ROM 8,040 pass / 437 skip, 355 files.
- **All planned B1 checkpoints are done.** STATUS's *In progress* is condensed; the old paragraph is in HISTORY.
- **Next session: the B1 closing walkthrough** (queue row 0), then close B1 and plan B2.

### 2026-12-02 - Claude: B1 checkpoint-07b3 briefed

- Briefed Rare Candy (note 151 §73; prompts `notes/180`/`181`):
  - the vitamin opening, then level +1, the new level's minimum experience, CalcStats and the HP gain;
  - `RareCandyText` with its `get_item_1` quirk, then the LEVEL_UP stats box;
  - `LearnMoveFromLevelUp` without a clear, then LEVELUP happiness and the Pikachu respawn;
  - the evolution with B able to cancel, through 07b2's port, and the vitamins' return.
- **Next: the user sends 180 to Sol, then 181 to Grok, then the player gate. The user plans to wrap up after that; the next session takes the B1 closing walkthrough.**

### 2026-12-02 - Sol/Grok/Claude/User: B1 checkpoint-07b2 complete

- Sol implemented the five field evolution stones (`field_stone.ts`, `field_medicine.ts`, a `FieldEvolutionPort` in `main.ts`; note 151 §70). Grok passed it (§71), seven of seven mutations caught, and proved the PikachuCry28 index.
- Player gate: the move offer after evolving was drawn over the party screen. Claude fixed it with a cleared screen, plus a test (§72). Missing evolution music is the known stand-in gap (note 57, E2). The forget box's bottom border sits under the text box in the field, shared with TMs; logged in note 57.
- The user passed the rest. ROM 8,467/8,467; no-ROM 8,030 pass / 437 skip, 354 files.
- **Next: brief 07b3** (Rare Candy).

### 2026-12-01 - Sol/Grok/Claude: B1 checkpoint-07b1 complete; 07b2 briefed

- Sol extracted `RefusingText` (note 151 §66). Grok passed it (§67), four of four mutations caught.
- ROM 8,458/8,458; no-ROM 8,021 pass / 437 skip, 353 files.
- Briefed 07b2 (§69; prompts `notes/178`/`179`). Found that the stand-in evolution screen skips `LearnMoveFromLevelUp`; 07b2's field port adds it for stone evolutions.
- **Next: the user sends 178 to Sol, then 179 to Grok.**

### 2026-12-01 - Claude: B1 checkpoint-07b split; 07b1 briefed

- Traced `ItemUseEvoStone`, `.useRareCandy` and `TryEvolvingMon`. The port has every piece except `RefusingText`. Field evolution reuses A4's trade pattern around upstream's stand-in evolution screen, which stays a known departure owned elsewhere.
- Split 07b into 07b1 (data), 07b2 (the stones) and 07b3 (Rare Candy) (§65). Briefed 07b1 (§65.4; prompts `notes/176`/`177`).
- **Next: the user sends 176 to Sol, then 177 to Grok.**

### 2026-12-01 - Sol/Grok/Claude/User: B1 checkpoint-07a3 complete

- Sol implemented the field Ether, Max Ether, Elixer and Max Elixer (`field_pp.ts`, plus `field_medicine.ts`, reusing `battle_item_pp.ts` and the type-2 move menu; note 151 §62).
- Grok BLOCKED (§63): B-on-moves and the return tail weren't pinned. Claude added two tests; both mutations now fail (§64).
- The user passed every browser check. ROM 8,455/8,455; no-ROM 8,019 pass / 436 skip, 352 files.
- **Next: brief 07b** (Rare Candy and Moon Stone).

### Archived STATUS *In progress* paragraph, B1 checkpoints 01–07b2 (moved 2026-12-02)

**B1 checkpoint-01 is complete** (note 151): Sol implemented, Grok blocked on the silent Mt. Moon Cable Club receptionist, Sol repaired it, Grok re-reviewed PASS, and the user passed every browser check on 2026-11-29. **Checkpoint-02 is split** (note 151 §7, per CONVENTIONS' extraction/engine rule): **02a** (text programs) is complete: Sol implemented, Claude corrected the brief's binding mistake ($de05 reuses `caughtMonNick`), Grok passed. **02b** is complete: a Claude Sonnet subagent implemented it in Sol's place (Sol was out of usage), Grok passed it with six caught mutations, and the user passed the browser checks. **Checkpoint-03 (Mt. Moon 1F and B1F) is complete:** Sol implemented, Grok passed with five caught mutations, and the user passed the browser checks. B1F's exit section is reachable only through B2F, so its exit ladder was tested by debug warp. **Checkpoint-04 (Mt. Moon B2F map, Rockets and items) is complete:** Sol implemented, Grok passed with six mutations (one exposed a weak test, below), and the user passed the browser checks, using the debug No-Clip to pass the still-inert fossils. **Checkpoint-05 is briefed (2026-11-30) and split** (note 151 §25): **05a is complete** (data only; §26, §28–§29): a Claude Haiku subagent implemented it in Sol's place (16 text-program labels, 1,331 → 1,347; two Pikachu programs, `$33`/`$34` = hop up-left/up-right), and a Claude Sonnet subagent reviewed it in Grok's place: PASS, seven caught mutations. No browser gate. **05b is complete** (§30–§32): Haiku implemented, Sonnet reviewed (PASS; 6 of 7 mutations caught, the controller wiring of `noBattles` unpinned), and the user passed every browser check on 2026-11-30. The (13,8) trigger and the Super Nerd battle are live. The fossil area's `BIT_NO_BATTLES` (the `NO_BATTLES` saved flag, `overworld/no_battles.ts`) stops wild encounters once he is beaten. The blackout-pass hold-back and the trainer-battle gate are J2 (`notes/57-findings-backlog.md`). **05c is complete** (§33–§35): Haiku implemented, Sonnet reviewed (PASS; 7 of 8 mutations caught), and the user passed every browser check, including Pikachu stepping aside. Claude then pinned 05b's e1 with a wild-data rig walk. The brief's "no `UpdateSprites`" was wrong; Haiku caught it, because `HideObject` ends in `jp UpdateSprites`. **Checkpoint-05 is closed.** **06a is complete** (§36–§39): the theme, the end-battle text and the `$2a` party pin. Haiku implemented; Sonnet reviewed, PASS. The only SFX under the theme is text 13's `press_ab`, so Audio 4 stays deferred. Sonnet corrected my ruling: the simulated step off (3,5) cannot roll a wild encounter (`NewBattle`'s scripted-movement gate). **06b is complete** (§40–§43). Haiku implemented the live event, adding `restNpc` and a cartridge `gbFade` that whiteout now shares. Sonnet blocked on one test gap: the trigger was untested with a fossil taken. Claude added the test, which mutation (g) now fails. The user passed every browser check. **Checkpoint-06 is closed.** **07a is split** (note 151 §44): 07a1 data (vitamin texts, `VitaminStats`), 07a2 fossils + vitamins, 07a3 field Ether/Elixers. **07a1 is complete** (§45–§47): Sol extracted the two vitamin texts (programs 1,349 → 1,353) and the 38-byte `VitaminStats` table (`vitamin_stats.json`); Grok passed it, five of five mutations caught. **07a2 is complete** (§48–§51): `UnusableItem` for its 20 rows, and HP Up–Calcium with their return that skips `.done` (P+3/29/38). Sol implemented; Grok passed it; Claude pinned the two surviving mutations; the user passed every browser check. **Checkpoint-08 is inserted** (§52, DECISIONS #181): the ROM's item prices and key flags, at the user's request. **08a is complete** (§53–§56): `item_attributes.json`, with 83 prices and 31 key flags from the ROM. Sol implemented it; Grok passed it, six of six mutations caught. **08b is complete** (§57–§60): `items.ts` reads the ROM's prices and key flags, `ITEM_DEFS` is gone, the fossils are key items and Safari Ball is key. The debug list comes from the data, without the badges (user). Sol implemented it, Grok passed it (6/6 mutations), and the user passed every browser check. **07a3 is briefed** (§61): the field Ethers/Elixers, reusing the battle port. The §44.5 sprite question is closed: the Ethers return through the Potions' tail, which reloads the map sprites. **07a3 is complete** (§61–§64): Sol implemented it, reusing the battle port. Grok blocked on two weak flow tests, which Claude pinned (§64). The user passed every browser check. **07b is split** (§65): 07b1 `RefusingText` data, 07b2 the five evolution stones with a field evolution host (on A4's trade pattern; the evolution screen stays upstream's stand-in), 07b3 Rare Candy. **07b1 is complete** (§65.4–§68): `RefusingText` and its child, programs 1,353 → 1,355; Grok passed it with four of four mutations caught. **07b2 is briefed** (§69): all five stones, ABLE / NOT ABLE, Pikachu's refusal, and a field evolution port on the trade pattern with `LearnMoveFromLevelUp` and the map music. **07b2 is complete** (§69–§72): Sol implemented it, and Grok passed it with seven of seven mutations caught. At the player gate the user found the move offer drawn over the party screen; Claude fixed it (`ClearScreen` before `LearnMoveFromLevelUp`, §72). Missing evolution music is the known stand-in gap. The forget box's row-12 overlap went to the note 57 backlog. **07b3 is briefed** (§73): Rare Candy, reusing the vitamin path, CalcStats, the stats box, FieldLearnMove and 07b2's evolution port, with B able to cancel. It includes a required trace of `wCurItem` = `wCurPartySpecies` at `TryEvolvingMon`. Prompts `notes/180` (Sol) and `notes/181` (Grok). §27 sets the source facts and order for **05b** (the Super Nerd, the (13,8) pin, the no-battles tail) and **05c** (the fossil choice); their prompts are written after 05a is committed. Agent prompts are saved in `notes/` (152–155) so the user can send a path instead of pasting. Roles per DECISIONS #180. The user keeps a verified backup of their real save in the untracked root `pkmn-save.txt`; agents test on spare ports, never 5173.

### Archived STATUS session entry (moved 2026-12-02)

### 2026-12-01 - Claude: B1 checkpoint-07a3 briefed

- Traced the field path: the four items are in `UsableItems_PartyMenu`, so they return through the Potions' `.useItem_partyMenu` tail, which reloads the map sprites. That closes §44.5 and agrees with the user's two web checks. The Max Ether PP-Up bug is already in the battle port.
- Briefed 07a3 (§61; prompts `notes/174`/`175`). **Next: the user sends 174 to Sol, then 175 to Grok.**

### Archived STATUS session entry (moved 2026-12-02)

### 2026-12-01 - Sol/Grok/Claude/User: B1 checkpoint-08b complete; checkpoint-08 closed

- Sol made `items.ts` read `item_attributes.json` and deleted `ITEM_DEFS` and the debug `extras` (note 151 §58). Grok passed it (§59), six of six mutations caught.
- At the user's request, the debug add-item list drops the eight badges. The test pins the filter (§60).
- The user passed every browser check: fossils are key items, the Mart refuses them, HP Up sells for ¥4,900.
- ROM 8,445/8,445; no-ROM 8,009 pass / 436 skip, 351 files.
- **Next: brief 07a3** (field Ether/Elixers; §44.5, including the open START-menu sprite question).

### Archived STATUS session entry (moved 2026-12-02)

### 2026-12-01 - Sol/Grok/Claude: B1 checkpoint-08a complete; 08b briefed

- Sol extracted `ItemPrices` and `KeyItemFlags` into `item_attributes.json` (note 151 §54): 83 rows, 31 key items including Safari Ball and both fossils. Grok passed it (§55), six of six mutations caught. All 23 `ITEM_DEFS` rows match the ROM.
- The user's web check on Ether matched the trace: no lasting glitch. Only the sprites while START stays open are unconfirmed (§44.5).
- ROM 8,434/8,434; no-ROM 7,998 pass / 436 skip, 351 files. No browser gate.
- Briefed 08b (§57; prompts `notes/172`/`173`).
- **Next: the user sends 172 to Sol, then 173 to Grok; then the player gate (§57.6).**

### Archived STATUS session entry (moved 2026-12-01)

### 2026-12-01 - Sol/Grok/Claude/User: B1 checkpoint-07a2 complete; 08a briefed

- Sol implemented 07a2 (note 151 §49), and Grok passed it (§50): the return ages P+3/29/38 were re-derived independently, and 6 of 8 mutations were caught. Claude pinned the two survivors: the vitamin's own no-effect program, and the item count checked after the prompt (§51).
- At the user's request, the debug panel lists the vitamins, Rare Candy, Moon Stone, the fossils and the Ethers/Elixers (a debug-only `extras` list in `debug.ts`). The user passed every browser check.
- ROM 8,430/8,430; no-ROM 7,996 pass / 434 skip, 350 files.
- Planned checkpoint-08 (§52, DECISIONS #181): `ITEM_DEFS` lacks 13 B1 items, so the fossils are tossable and HP Up sells for ¥0. Its 23 existing rows already match the ROM. 08a extracts `ItemPrices`/`KeyItemFlags`, and 08b reads them and retires the debug `extras` list. 08a is briefed (§53; prompts `notes/170`/`171`).
- **Next: the user sends 170 to Sol, then 171 to Grok; then commit 08a and brief 08b.**

### Archived STATUS session entry, 2026-12-01 (B1 checkpoint-07a2 brief; moved 2026-12-01)

### 2026-12-01 - Claude: B1 checkpoint-07a2 briefed

- Wrote the 07a2 brief (note 151 §48) and prompts `notes/168` (Sol) and `notes/169` (Grok). It covers `UnusableItem` and the five vitamins. Rare Candy, the PP items and PP Up stay gaps.
- Findings: a vitamin's success and no-effect returns skip `.done`. My expected ages are P+3 / P+29 / P+38, against medicine's 8 / 34 / 43; Sol must derive them. The happiness call uses the cartridge's starter test (`isFieldStatusStarter`). Field medicine still uses the species-only `isStarterPikachu` stand-in, and is left alone here.
- **Next: the user sends 168 to Sol, then 169 to Grok; then the player gate (§48.5).**

### Archived STATUS session entry, 2026-12-01 (B1 checkpoint-07a1; moved 2026-12-01)

### 2026-12-01 - Sol/Grok/Claude: B1 checkpoint-07a1 complete

- Sol implemented 07a1 (note 151 §46): the four vitamin text programs and `vitamin_stats.json` (38 bytes, including Calcium's two-byte over-read `21 c5`). The brief's 277 JSON count was stale; the real count went from 278 to 279. Claude corrected the review prompt.
- Grok passed it (§47): five of five mutations caught, setup clean. Non-blocking notes: the ROM test stops at the second `text_ram`, and the byte-35 guard fixture doesn't isolate that one condition (the exact-bytes test pins it).
- ROM 8,410/8,410; no-ROM 7,976 pass / 434 skip, 349 files. No browser gate.
- **Next: brief 07a2** (fossils and vitamins; §44.3–§44.4).

### Archived STATUS session entry, 2026-12-01 (B1 checkpoint-07a split; moved 2026-12-01)

### 2026-12-01 - Claude: B1 checkpoint-07a split; 07a1 briefed

- Deleted three stray intro-debug Python files from the repo root, at the user's request (the committed harness is `notes/136-…/run-mutations.py`).
- Read `UnusableItem`, `ItemUseVitamin`/`ItemUseMedicine`, `ItemUsePPRestore`, `StartMenu_Item`'s use paths and `MoveSelectionMenu`. The vitamin texts and `VitaminStats` aren't extracted, and Ether needs a field move menu, so 07a split into 07a1 (data), 07a2 (fossils + vitamins) and 07a3 (field PP items) (note 151 §44).
- Findings: a vitamin's success and no-effect paths skip `.done` (no palette command or `ReloadMapData`), so their return timing differs from medicine's. Ether isn't in `UsableItems_PartyMenu`, so it returns through `ItemMenuLoop` without `RestoreScreenTilesAndReloadTilePatterns`. 07a3 must trace whether that leaves visible tile damage. Field PP Up went to the backlog.
- Wrote the 07a1 brief (§45) and prompts `notes/166` (Sol) and `notes/167` (Grok). No code changed.
- **Next: the user sends 166 to Sol, then 167 to Grok; then commit 07a1.**

### Archived STATUS session entry, 2026-11-30 (B1 checkpoint-06b; moved 2026-12-01)

### 2026-11-30 - Claude/Haiku/Sonnet/User: B1 checkpoint-06b complete; end of day

- Claude briefed 06b (note 151 §40; prompts `notes/164`/`165`). Haiku (extra-high effort) implemented the live Jessie & James event: the trigger, the walks, the `$2a` battle, the win and loss paths, and the cartridge GB fade.
- Sonnet (medium) blocked on a test gap: no test of the trigger with a fossil taken. Claude added it, and mutation (g) now fails it. The (3,5) blackout hold-back went to the J2 backlog.
- The user cleared 5173 for the review, then passed every browser check.
- ROM 8,405/8,405; no-ROM 7,973 pass / 432 skip, 348 files.
- Today closed checkpoints 05a, 05b, 05c, 06a and 06b. `pkmn-save.txt` was refreshed at end of day from Chrome's storage (read-only): Mt. Moon B2F at (3,6), 99 min, ¥6,708, with the Super Nerd and Jessie & James beaten and the Helix Fossil taken (2,823 bytes, SHA-256 `26e33c28…`). Older entries (2026-11-29) were archived to `HISTORY.md`.
- **Next session: brief 07a.**

### Archived STATUS session entries, 2026-11-30 (B1 checkpoints 05c and 06a; moved 2026-12-01)

### 2026-11-30 - Claude/Haiku/Sonnet: B1 checkpoint-06a complete

- Claude briefed 06a (note 151 §36; prompts `notes/162`/`163`). Haiku (extra-high effort) extracted the `meetjessiejames` theme (missing only from both `MUSIC_TRACKS` lists) and the end-battle text, and pinned texts 12–14 and the `$2a` party.
- Haiku stopped on the SFX item and corrected the brief: A/B stay live, and `ManualTextScroll` plays `press_ab`. Claude ruled option (i), no Audio 4 extraction, and updated the backlog.
- Sonnet (medium; resumed after a usage-limit cut) passed it with 5 of 6 mutations caught. It corrected two points: text 14's beep runs under the map music, and the simulated step can't roll an encounter. Both are recorded in §39 for 06b.
- ROM 8,380/8,380; no-ROM 7,948 pass / 432 skip, 345 files. No browser gate.
- **Next: brief 06b.**

### 2026-11-30 - Claude/Haiku/Sonnet/User: B1 checkpoint-05c complete; checkpoint-05 closed

- Claude wrote prompts `notes/160`/`161`. Haiku (extra-high effort) implemented 05c and caught a brief error: `HideObject` ends in `jp UpdateSprites`. Sonnet (medium) reviewed it, PASS, 7 of 8 mutations caught. Sonnet also found a cartridge hole: Helix taken from (13,5) leaves the nerd waiting at script 4. It confirmed the Pikachu hop lands out of his path, and that e1 had survived only because the rig never loads wild data.
- The user passed every browser check from their own save, Pikachu's step-aside included.
- Claude added `mt_moon_fossil_area_walk.test.ts`, which pins e1 (that mutation now fails it). Finding: the first tile stepped into from outside the area can still roll an encounter, as on the cartridge.
- ROM 8,366/8,366; no-ROM 7,940 pass / 426 skip, 344 files.
- The user's save was restored from `pkmn-save.txt`. It was the same save already in the browser; there was no newer copy in Chrome's storage. Later the user's new B2F save (Gyarados, Dragonair) was backed up into `pkmn-save.txt` with a matching SHA-256.
- **Next: brief 06a.**

### Archived STATUS session entry, 2026-11-30 (B1 checkpoint-05b; moved 2026-12-01)

### 2026-11-30 - Claude/Haiku/Sonnet/User: B1 checkpoint-05b complete

- Claude wrote prompts `notes/158`/`159`. A Claude Haiku subagent (extra-high effort) implemented 05b in Sol's place; a Claude Sonnet subagent (medium) reviewed it in Grok's place, PASS. Delivered:
  - the (13,8) pin first;
  - `MtMoonB2F_Script`'s tail for every index;
  - the trigger and talk handler with the inverted label ported by behaviour;
  - script 3's win and loss reset;
  - the saved `NO_BATTLES` flag gating wild encounters, with the Escape Rope clear.
- Review: 6 of 7 mutations caught; e1 (the controller wiring) survived. Setup was refused for Haiku; Sonnet ran it clean.
- Ruling (Claude, backed by Sonnet): keep the blackout-pass hold-back. On the cartridge, that path marks him beaten without a fight on the next visit; reproduce it at J2 (backlog).
- The user passed every browser check. ROM 8,329/8,329; no-ROM 7,903 pass / 426 skip, 341 files.
- **Next: write 05c's prompts (§27.3) as `notes/160`/`161`.**

### Archived STATUS session entries, 2026-11-30 (B1 checkpoint-05 brief and 05a; moved 2026-12-01)

### 2026-11-30 - Claude/Haiku/Sonnet: B1 checkpoint-05a complete

- At the user's request, a Claude Haiku subagent (extra-high effort) implemented 05a in Sol's place and a Claude Sonnet subagent (medium) reviewed it in Grok's place. Added 8 roots + 8 far children to `text_program_symbols.ts` and the two avoidance programs to `PIKACHU_MOVEMENT_PROGRAMS`; new `rom/__tests__/mt_moon_fossil_text_assets.test.ts`. Sonnet: PASS, seven mutations all caught, setup idempotent, every earlier program unchanged. ROM 8,311/8,311; no-ROM 7,885 pass / 426 skip, 339 files. **Next: write 05b's prompts (note 151 §27.2) as `notes/158`/`159`.**

### 2026-11-30 - Claude: B1 checkpoint-05 briefed and split

- Read the B2F ASM through and split checkpoint-05 into 05a (data), 05b (Super Nerd) and 05c (fossil choice), per the extraction/engine rule (note 151 §25). Wrote 05a's brief (§26: eight text programs at `12:60ae`–`12:611b` and two Pikachu programs at `12:5dca`/`12:5dd8`) and the source facts for 05b/05c (§27). Findings: the `CheckEitherEventSet …, 1` variant is a no-op (all three events are in byte `$AF`); the Super Nerd text's labels are inverted like `.got_helix_fossil`; `BIT_NO_BATTLES` is tested only in `NewBattle`. Prompts saved as `notes/156` (Sol) and `notes/157` (Grok). No code changed. **Next: the user sends 156 to Sol, then 157 to Grok; then commit 05a.**

### Archived STATUS session entries, 2026-11-29 (A4 checkpoint-06 to B1 checkpoint-04; moved 2026-11-30)

### 2026-11-29 - Claude/Sol/Grok/User: B1 checkpoint-04 complete; end of day

- Sol extracted and wired Mt. Moon B2F: the three Rockets (sight 4), HP Up, TM01, the hidden Moon Stone and Ether, and the four B1F ladders. Its map script (`overworld/mt_moon_b2f.ts`) ports the fossil-gated trainer check, with the Super Nerd, Jessie & James and `BIT_NO_BATTLES` hooks inert. Grok passed it; the (13,8) fall-through mutation survived, so that test must be pinned before 05 relies on it. The user passed every browser check, using No-Clip past the inert fossils. ROM 8,302/8,302; no-ROM 7,882 pass / 420 skip, 338 files. Today closed A4 and B1 checkpoints 01, 02a, 02b, 03 and 04. **Next session: brief checkpoint-05** (note 151 §24 lists the constraints), save Sol's prompt in `notes/`, then Sol implements and Grok reviews.

### 2026-11-29 - Claude/Sol/Grok/User: B1 checkpoint-03 complete

- Sol extracted and wired Mt. Moon 1F and B1F: 7 trainers (Hiker sight 2, the rest 3), 6 balls (TM12), the Zubat sign, the ladders, both `LAST_MAP` exits to Route 4, Dungeon3/CAVE and the dungeon transition. B1F's B2F ladders fail gracefully. Grok passed with five caught mutations. The user passed the browser checks; B1F's exit ladder was checked through the debug warp because its section is only reachable through B2F. ROM 8,280/8,280; no-ROM 7,861 pass / 419 skip, 338 files. Prompts now live in `notes/` (152, 153). Next: brief checkpoint-04.

### 2026-11-29 - Claude/Sonnet/Grok/User: B1 checkpoint-02b complete

- Sol was out of usage, so a Claude Sonnet subagent implemented 02b: the field `givePokemon` entry point (party add with `AskName`, box send with front insertion and the box string, box-full refusal) and the live Magikarp salesman (¥500 charged only on carry). Grok passed with six caught mutations; the field `AskName` screen restore is unmodelled, and the user's browser check of the screen after naming passed. ROM 8,254/8,254; no-ROM 7,838 pass / 416 skip, 337 files; no generated data changed. Next: checkpoint-03.

### 2026-11-29 - Claude/Sol/Grok: B1 checkpoint-02a complete

- Sol extracted 15 text programs: the salesman's four roots and children, `GotMonText`, `SentToBoxText`, `BoxIsFullText` and `AddedPartyMonDummyText`. The brief wrongly asked for a new binding on `$de05`. Sol's first pass added a per-program override to fit it; Claude corrected the brief and Sol reverted to the existing `caughtMonNick` binding, leaving the extractor unchanged. Grok passed with four caught mutations. Only the two `text_programs.json` copies changed (1,243 → 1,258 programs). ROM 8,223/8,223; no-ROM 7,807 pass / 416 skip, 336 files. No browser gate. Next: 02b.

### 2026-11-29 - Claude/Sol/Grok/User: B1 checkpoint-01 complete

- Sol extracted and wired Route 4 and the Mt. Moon Pokécenter (two maps, Route 3 ↔ Route 4, the Lass, TM04, hidden Great Ball, centre NPCs, Route 4 escape/whiteout row). Grok blocked on the silent Cable Club receptionist (empty extracted dialogue); Sol repaired it with a three-centre interaction test that fails without the fix; Grok re-reviewed PASS. ROM 8,217/8,217; no-ROM 7,806 pass / 411 skip, 335 files; typecheck and build pass. The user passed every browser check. The user's save was found deleted from 5173 (cause unknown); their old backup was restored, and `pkmn-save.txt` now holds a checksum-verified copy of their current save. Next: checkpoint-02.

### 2026-11-29 - Claude: B1 planned; checkpoint-01 briefed

- Researched Route 4, the Mt. Moon Pokécenter and Mt. Moon 1F/B1F/B2F in pret and against the current engine. Before going deeper, the user settled the bar, scope and roles (DECISIONS #180). Note 151 has the map inventory, what already exists versus what's missing (`GivePokemon`, the Jessie & James theme, Audio 4's SFX table, Route 3's north connection, the Route 4 escape row, the field item gaps), nine ordered checkpoints and checkpoint-01's full brief. No code changed. Next: Sol implements checkpoint-01; Grok reviews.

### 2026-11-29 - Claude/Sol/Grok: A4 checkpoint-06 complete; A4 closed

- Claude planned checkpoint-06 as tests and notes only (note 150). None of the six remaining trade maps is extracted, so no handler is registered for them. Sol added 11 cases: a ROM census of all seven callers' pointers and handler bytes, dialogue sets 2/3 through the real host, all ten transactions, a trade-evolution table pin, movies for all seven used rows, flag save/Continue, and a future-map tripwire. Sol also added the C1/F1/H2 registration lines to note 57. Grok independently re-derived the source and ROM facts and passed; all five mutations failed as expected. ROM 8,195/8,195; no-ROM 7,788 pass / 407 skip, 334 files; typecheck and build passed; no production or generated file changed. No browser gate (nothing visible changed). A4 is complete (12/36). Next: plan B1.

### Archived STATUS session entries through A4 checkpoint-05d, 2026-11-25 to 2026-11-28 (moved 2026-11-30)

### 2026-11-28 - User/Sol: A4 checkpoint-05d player check passed

- The user tested the live Route 2 trade and reported that it all works fine. Checkpoint-05d is closed at `5efdb9d` after Terra's independent PASS and the full code gates recorded below. Checkpoint-06 planning is next; no checkpoint-06 work has begun. Note 149 holds the close-out. Preserve the four untracked root files; never push.

### 2026-11-28 - Sol/Luna/Terra: A4 checkpoint-05d code reviewed, player gate pending

- Luna wired the Route 2 kid to the real trade movie/return and reached a successful MILES trade in isolated Chrome. Terra's first independent review found seven screen/timing blockers; Sol repaired them, and Terra's final review passed 81/81 focused tests and typecheck. Final ROM 8,184/8,184, no-ROM 7,778 pass / 406 skip, build and diff check pass; generated assets unchanged. The user's final browser check of MILES, restored field, repeat and save/Continue remains before 05d closes. Note 149 has the details. No checkpoint-06 work started; preserve the four untracked root files; never push.

### 2026-11-28 - Sol: A4 checkpoint-05d handoff corrected

- 05c3 (`d85d9a2`) and 05c4 (`67a35b4`) are committed after Luna's implementation and Terra's independent PASS reviews. The 05c4 baseline is ROM 8,180/8,180, no-ROM 7,774 pass / 406 skip, typecheck/build and two identical generated manifests. No live trade is registered. Start 05d from note 144's live-gate outline and the 05c3/05c4 contracts in notes 147–148; source-plan the actual host before implementation. Checkpoint-06 follows 05d. Preserve the four pre-existing root scratch/save files. Never push.

### 2026-11-28 - Sol/Terra/Luna: A4 checkpoint-05c2 reviewed

- Sol briefed the standalone trade movie surface in note 146. Terra added the committed-asset loader, two BG maps, CPU map, pure raster, source layouts, icon/circle/bulge OBJ and 05c1 animation binding. Luna found four source blockers: pre-bind scroll loss, HELIX's adjacent fossil tiles, initial OAM offsets and transfer during CopyVideoData. Terra repaired all; Luna independently rereviewed PASS, focused 16/16 and typecheck. Final ROM 8,167/8,167 and no-ROM 7,761 pass / 406 skip passed across 329 files; build and diff check passed. Generated assets unchanged; movie timeline and Route 2 remain inactive. Next: source-plan 05c3. No push.

### 2026-11-27 - Sol/Terra/Luna: A4 checkpoint-05c1 reviewed

- Sol briefed the three trade-ball special effects in note 145. Terra implemented `$aa` mon-tile clear, `$ab` shadow-OAM jump/cleanup/sound and `$ac` jump/scroll/three SWAP cues/ClearScreen behind a trade-only host port. Luna found the source's extra `AnimationCleanOAM` frame; Terra repaired it and Luna rereviewed PASS. Focused 48/48, typecheck/build and diff check passed after repair. Before that isolated frame repair, full ROM 8,157/8,157 and no-ROM 7,751 pass / 406 skip passed across 328 files; generated files unchanged. Route 2 remains inactive. Next: source-plan 05c2. Preserve the user's existing PLAN/STATUS edits and root files; no push.

### 2026-11-27 - Sol/Terra: A4 checkpoint-05c handoff split

- Reviewed 05b is committed as `5d54d9e` (05a: `98669ac`). Terra inspected the full 05c movie brief, found it too broad for one pass, and stopped without editing or running gates. Sol split 05c into four ordered implementation/review parts in note 144. Next: 05c1's three trade-ball special effects; no agent is active, no 05c production code exists, and Route 2 is unregistered. The 05b full baseline is ROM 8,148/8,148; no-ROM 7,745 pass / 403 skip, typecheck and build passed. Preserve the user's pre-existing PLAN/STATUS edits and four untracked root files. No push.

### 2026-11-27 - Sol/Terra/Luna: A4 checkpoint-05b reviewed

- Sol split the source's trade-ball animation table into a data-only part and briefed it in note 144. Terra extracted four animation IDs, their reachable data and tileset 2's 64-tile alias; two setups were hash-identical across 1,092 files, changing only both animation JSON mirrors. Luna found three invalid pointer aliases accepted by a masked guard; Terra changed it to raw CPU-address validation and added mutation tests. Luna independently verified the fix and passed. Full ROM 8,148/8,148, no-ROM 7,745 pass / 403 skip, typecheck and build passed before the guard repair; focused ROM 35/35, typecheck and diff check passed on the repaired version. Next: 05c internal movie/return seam; live Route 2 remains inactive. Preserve the user's pre-existing PLAN/STATUS edits and root files.

### 2026-11-27 - Sol/Terra/Luna: A4 checkpoint-05a reviewed

- Sol briefed 05a in note 144. Terra extracted four PNGs, two tilemaps, twelve text programs and the trade-machine SFX; two setups were hash-identical. Luna independently checked source/ROM, all 1,092 generated hashes and bank routing and passed. Terra removed one harmless duplicate list entry after review. ROM 8,147/8,147, no-ROM 7,745 pass / 402 skip, typecheck and build passed. The later source audit split out 05b's trade-ball animation table. Preserve the user's pre-existing PLAN/STATUS edits and root files.

### 2026-11-27 - Sol/Terra/Luna: A4 checkpoint-04 reviewed

- Sol wrote the source-backed brief in note 144. Terra implemented the dialogue/party-choice host and explicit animation/evolution continuation, leaving Route 2 inactive until checkpoint-05. Luna blocked on incomplete acceptance tests; Terra repaired only tests; Luna rereviewed and passed. Focused 131/131 on rereview; full ROM 8,139/8,139, no-ROM 7,745 pass / 394 skip, typecheck and build passed on the same production code. No generated file changed. Next: source-plan checkpoint-05's animation, restoration and live player gate. Preserve the user's pre-existing PLAN/STATUS edits and root files.

### 2026-11-26 - Sol: A4 checkpoint-04 planning handoff refreshed

- Reconciled PROJECT, ARCHITECTURE, PLAN, CONVENTIONS, STATUS and the root entry point with checkpoint-03's reviewed result and 8,130/8,130 ROM baseline. Updated note 57's completed A4 Random callers. The next agent should read note 144 and pret, then write checkpoint-04's source-backed brief before implementation. No new engine work or tests in this documentation session.

### 2026-11-26 - Sol/Luna/Terra: A4 checkpoint-03 complete

- Luna implemented the unwired two-phase trade transaction from the source-backed brief. It preserves completion-bit and Random timing, party append, raw OT bytes and RICKY's forced evolution boundary. Terra independently reviewed against pret and reported PASS. ROM 8,130/8,130, no-ROM 7,736 pass / 394 skip, typecheck and build passed; all 1,084 generated files unchanged. Next: plan checkpoint-04's dialogue and party-menu host.

### 2026-11-26 - Sol/Terra/Luna: A4 checkpoint-02 complete

- Terra extracted all ten indexed trade rows and added the cartridge's two-draw player ID to new games, saves and current ownership paths. Luna found debug-owned OT IDs and a missing real New Game save/Continue test; Terra repaired both. Luna's final independent review passed. ROM 8,121/8,121, no-ROM 7,727 pass / 394 skip, typecheck and build passed. Two generated trade mirrors were added; all 1,082 prior generated files stayed unchanged. No trade interaction is wired. Next: source-plan checkpoint-03.

### 2026-11-26 - Sol/Terra/Luna: A4 checkpoint-01 complete

- Sol split A4 into six checkpoints (note 144). Terra extracted 17 trade dialogue roots and 17 far children with the two name bindings. Only the two generated text-program mirrors changed; all 1,080 other generated files stayed byte-identical. ROM 8,113/8,113, no-ROM 7,720 pass / 393 skip, typecheck and build passed. Luna independently checked the source, ROM, generated hashes and handler boundary and reported PASS. No runtime trade is wired yet. Next: source-plan checkpoint-02.

### 2026-11-26 - User/Sol: A3 checkpoint-06 browser gate passed

- The user confirmed all combined browser checks pass: walking-poison blackout, Repel and Escape Rope. Luna's final independent review passed; implementation commit `f4a3fb8`. A3 is complete. A4 checkpoint-01 is next; no A4 implementation started here.

### 2026-11-26 - Sol/Terra/Luna: A3 checkpoint-06 code and review passed

- Terra implemented the source-backed blackout reconciliation; Luna found and reviewed successive repairs, then passed the final reveal-frame input handoff. ROM 8,111/8,111; no-ROM 7,719 passed / 392 skipped; typecheck and build passed. The combined live-map player gate remains before A3 closes. See note 143.

### 2026-11-25 - User/Sol: A3 checkpoint-05 Escape Rope browser check passed

- Terra completed the item gate, destination and teleport audio; Sol integrated the warp and animation; Luna independently reviewed the finished implementation and passed after source-timing repairs. Full ROM 8,088/8,088, no-ROM 7,696 pass / 392 skip, typecheck and build passed. The player noticed the twisty teleport sound after landing and confirmed it did stop. Sol matched `PlayDefaultMusic`'s wait for the remaining SFX (focused 26/26, typecheck and build passed). The player retested and said it works perfectly. Checkpoint-05 is complete at `c7254c0` + `9d1059d`. Do not plan checkpoint-06 until requested. Note 143 has the detail. The user's unrelated `context/PLAN.md` edit and root files remain untouched.

### 2026-11-25 - User/Sol: A3 checkpoint-04 browser check passed

- The user played with Repel, found substantially fewer wild encounters with some still occurring, and confirmed the “REPEL's effect wore off” message. This matches the cartridge's strict lower-level gate and expiry path. Bag consumption was covered by focused tests and independent review. Checkpoint-04 is complete; stop for the user's next checkpoint decision. The user's `context/PLAN.md` edit and root files remain untouched.

### 2026-11-25 - Sol/Terra/Luna: A3 checkpoint-04 reviewed; browser check pending

- Sol wrote the source-backed Repel brief in note 143. Terra extracted the expiry text, implemented the field item and encounter path, and stopped editing. Luna then independently reviewed source, diff and focused tests and reported PASS with no blockers. ROM 8,049/8,049; no-ROM 7,658 pass / 391 skip; typecheck and build passed; only two generated text mirrors changed. The user's visible Repel/expiry check is next. The user's `context/PLAN.md` edit and untracked root files remain untouched.

### 2026-11-25 - Claude/Grok/Sonnet: A3 checkpoint-03 complete

- Grok implemented live walking poison from note 143's revision. Claude found two blockers and Grok repaired them; a Sonnet reviewer then passed it. During the 5179 play-test the user heard a wrong poison sound. Claude fixed channel 1's sweep in `synthesizer.ts` (`pulse_sweep.test.ts`; `sfx_engine.ts`/`sound_channel.ts`/`low_health_alarm.ts` now write NR10 and trigger). The user confirmed it matches the cartridge. ROM 8,041/8,041; no-ROM 7,650 pass / 391 skip, 319 files; build `index-Dz4opVZI.js`. Next: brief A3 checkpoint-04 (Repel). The user's `context/PLAN.md` edit and root files remain untouched.

### 2026-11-25 - Claude: A3 checkpoint-03 plan revised; Grok implements

- Claude re-checked the brief against the ASM and appended a plan revision to note 143. The corrections: PSNFNT's mood is `min(mood, $62)` (`.decreased`), not the ±1 drift; per-mon order needs a lazy iterator, because a faint text comes before the next mon's damage; the palette inversion is BG/window only and lasts about 5 inverted frames; blackout jumps straight to `HandleBlackOut`, with a reset shared with the battle loss but no `endTrainerBattle`. Roles for this checkpoint (user): Grok implements, Claude reviews (optionally with a separate Haiku reviewer), and the user play-tests. No code changed. Next: Grok implements note 143 → *checkpoint-03 plan revision*, then Claude reviews.

### 2026-11-25 - Sol: A3 checkpoint-03 handoff prepared

- After the checkpoint-02 stop, Sol traced `poison.asm`, the step host, field text/audio, Pikachu identity and happiness, and the blackout loader. Note 143 now briefs checkpoint-03 end to end, including source order, edge cases, verification and the two-agent review protocol. No game code or generated assets changed. The user's `context/PLAN.md` edit and untracked root files remain untouched. Next agent: claim checkpoint-03, implement only that brief, review independently, then let the user decide whether to continue A3.

### 2026-11-25 - Sol/Terra/Luna: A3 checkpoint-02 assets reviewed

- Terra extracted the field faint and blackout text roots and poisoned SFX in both data paths, with no live wiring. Luna independently checked the ROM text pointer, both SFX banks, the generated manifest and test inventory corrections, and reported PASS. Typecheck, focused 216/216, no-ROM 7,620 pass / 391 skip, and ROM 8,011/8,011 passed across 317 files; repeated setup kept 1,070 prior assets unchanged. Next is checkpoint-03 live poison. The user's `context/PLAN.md` edit and untracked root files remain untouched.

### 2026-11-25 - Sol/Terra/Luna: A3 checkpoint-01 reviewed

- Sol planned A3 in note 143. Terra implemented the source-backed walking-poison damage and faint result helper without live wiring; Luna independently compared it with the plan and `poison.asm` and reported PASS. Focused 21/21, typecheck, no-ROM 7,620 pass / 389 skip, and ROM 8,009/8,009 passed (316 files, two workers). Next is checkpoint-02, with live text, sound, Pikachu PSNFNT and whiteout. The user's `context/PLAN.md` edit and untracked root files remain untouched.

### 2026-11-25 - User/Codex: A2 complete after TM42 browser test

- The user tested the Viridian City fisherman's TM42 gift and reported that it works. Oak's Aide's HM05 and the checkpoint-04 teaching flow were already player-verified. All five A2 checkpoints are implemented, independently reviewed where required, and visibly verified; A2 is complete (10/36 milestones). The user explicitly requested that A3 not start. The pre-existing `context/PLAN.md` edit and untracked root files remain preserved.

### 2026-11-25 - User/Codex: A2 Oak's Aide browser test passed

- The user tested Oak's Aide's HM05 gift in the browser and reported that it works. All five A2 implementation checkpoints are done. The Viridian City fisherman's TM42 gift remains the final visible check before closing A2 (note 142). The pre-existing `context/PLAN.md` edit and untracked root files remain untouched.

### 2026-11-25 - Codex/Luna: A2 checkpoint-05 reviewed; player gift test pending

- Codex planned and implemented Route2Gate Oak's Aide HM05 and Viridian City fisherman TM42 with the cartridge's text, count/event branches, item sounds and full-bag retries. A separate Sol implementer stopped without edits; Codex completed the work before Luna began. Luna independently checked the 9/10 boundary, text operand addresses, gift flags, generated data and tests, and reported PASS with no blockers (note 142).
- Typecheck, build, focused tests, full no-ROM 7,615 pass / 389 skip and ROM 8,004/8,004 passed across 315 files. Repeat setup and the generated manifest confirm only the two text-program mirrors changed; 1,070 other generated assets are unchanged. The user's visible gift play-test is next. The pre-existing `context/PLAN.md` edit and untracked root files remain untouched.

### 2026-11-25 - User/Codex: A2 checkpoint-04 browser test passed

- The user tested the machine teaching flow in the browser and reported that it works. Checkpoint-04 is closed after Terra's implementation and Luna's independent PASS (`c397d2e`, note 142). A2 remains open; next, brief Oak's Aide and remaining machine gifts. The user's `context/PLAN.md` edit and root files remain untouched.

### 2026-11-25 - Codex/Terra/Luna: A2 checkpoint-04c reviewed; play-test pending

- Integrated the real bag/party/shared LearnMove action, success-only TM consumption and starter happiness, and source-backed denied audio. The new sound has two generated mirrors; the manifest confirms all 1,070 prior generated files unchanged. Typecheck, focused 149/149, no-ROM 7,609 pass / 389 skip, ROM 7,998/7,998, build, repeat setup and diff check passed. Details and a TM34/HM05 player path are in note 142.
- Terra formally completed before Luna began. Luna independently checked the source and real bag paths, reran typecheck, focused (148 pass / 1 skip), both full suites, build and generated manifest, and passed with no blockers. The visible player play-test remains pending before checkpoint-04 closes. The user's `context/PLAN.md` edit and root files remain untouched.

### Archived STATUS section: Completed detail (moved 2026-11-30)

Battle audit checkpoint-10b closed 2026-11-24: the 10a RNG stream's affected ledgers were re-recorded,
the nine-failure census reconciled, both full suites passed and Luna independently reviewed the changes (note 141).
Battle audit checkpoint-11 closed 2026-11-24: the move/effect census and note 57 reconciliation found no ordinary path to the two glitch tails. Terra added one loaded-record regression; Luna independently reviewed it and passed. The bounded audit is complete; unreachable glitches stay at J2 (note 141, DECISIONS #176).
A2 checkpoint-01 closed 2026-11-24 (`6e8780d`): the machine move and price tables are extracted into committed JSON with a static mirror; Terra's implementation and Luna's post-completion review passed. A2 remains open (note 142).
A2 checkpoint-02 closed 2026-11-24: all 55 machine IDs now have names, table prices and HM key-item behavior in the bag, Mart and PC. Full ROM 7,962/7,962; no-ROM 7,576 pass / 386 skip; typecheck and build pass. The user reported all browser play-test checks passed (note 142).
A2 checkpoint-03 reviewed 2026-11-24: seven TM/HM compatibility bytes for each of 151 species are committed separately from `pokemon.json`, with a pure `CanLearnTM` lookup. Terra finished before Luna's independent PASS. Full ROM 7,964/7,964; no-ROM 7,577 pass / 387 skip; typecheck, generated manifest and build pass. No visible behavior changed (note 142).
A2 checkpoint-04 closed 2026-11-25: the bag teaches TM/HM moves through shared LearnMove, with retry/cancel, TM consumption, HM retention and Pikachu happiness. Full ROM 7,998/7,998; no-ROM 7,609 pass / 389 skip; typecheck, build and generated manifest pass. The user reported the browser teaching flow works (note 142).
A2 checkpoint-05 closed 2026-11-25: Oak's Aide gives HM05 at 10 distinct owned species, and the Viridian City fisherman gives TM42. Both gifts retry after a full bag and have saved events. Luna independently passed the source and diff review. Full ROM 8,004/8,004; no-ROM 7,615 pass / 389 skip; typecheck, build and generated manifest pass. The user confirmed both gifts in the browser. A2 is complete (note 142).
A3 checkpoint-05 closed 2026-11-25: Escape Rope's bag gate, last-center outdoor warp, four teleport SFX and source-timed animation are live. Terra implemented the item and audio; Sol integrated the host and corrected timing after Luna's independent review; Luna passed the final implementation. ROM 8,088/8,088; no-ROM 7,696 pass / 392 skip; typecheck and build passed. The player confirmed the updated sound-tail behavior works perfectly. Commits `c7254c0`, `9d1059d`; note 143. A3 subsequently closed after checkpoint-06.

### Archived STATUS section: Recent handoffs (historical) (moved 2026-11-30)

#### Recent handoffs (historical)

**A3 checkpoint-04 complete (2026-11-25).** Sol planned; Terra (medium) implemented and finished before Luna (high) independently reviewed. Luna reported PASS with no blockers. Repel item use, counter, level gate and expiry text are live; Terra's full suites and build passed. The user observed much fewer encounters, with some still occurring, and confirmed the “REPEL's effect wore off” message. The bag consumption path passed focused tests and independent review. The brief and evidence are in note 143. Stop for the user's next checkpoint decision. Preserve the user's `context/PLAN.md` edit and untracked root files.

**A3 checkpoint-03 complete (2026-11-25).** Live walking poison: Grok implemented Claude's plan revision; Claude's review found two blockers (PrintText box/Delay3, starter follower hide), Grok repaired them, and a Sonnet reviewer independently passed with two mutations caught. The player test found the poison sound wrong; Claude moved channel 1's NR10 sweep into the synthesizer (128 Hz, shadow, overflow cut-off, triggers on every CH1 note). That also changes the other 15 sweep SFX and dropped 180 fake `freq0` lines from two battle ledgers. The user confirmed poison is now exactly like the cartridge. Note 143 has the result, review and repair.

**A3 checkpoint-02 complete (2026-11-25).** The field faint/blackout text roots and `SFX_POISONED` are committed as generated data. Terra implemented, Luna independently reviewed against pret and the ROM and passed. The generated manifest shows four changed/new assets and 1,070 unchanged; typecheck, focused 216/216, full no-ROM 7,620 pass / 391 skip and full ROM 8,011/8,011 passed across 317 files. Live poison remains checkpoint-03. The player's `context/PLAN.md` edit and untracked root files stay untouched.

**Checkpoint-03 handoff prepared, not implemented.** `notes/143-a3-plan.md` now has the source order, existing host paths, identity/happiness and palette/audio details, acceptance cases, test gates and the Sol → implementer → separate Luna review protocol. The key correction is that walking happiness precedes poison damage in `poison.asm`, although the first A3 roadmap sentence had said otherwise. Live poison, Repel and Escape Rope remain absent. The next agent can claim checkpoint-03 without re-planning it.

**A3 checkpoint-01 complete (2026-11-25).** `notes/143-a3-plan.md` splits field effects into poison, Repel, Escape Rope and whiteout checkpoints. Terra added the unwired walking-poison helper and tests; Luna independently reviewed against the ASM and passed. Typecheck, focused tests, full no-ROM 7,620 pass / 389 skip and full ROM 8,009/8,009 passed across 316 files. The next step is checkpoint-02 source data; A3 is not complete.

**A2 complete 2026-11-25:** The Route 2 Aide's HM05 and Viridian City
fisherman's TM42 are wired with full-bag retries and source text. Luna's
post-completion independent review passed, and the player confirmed both
gifts. No A3 work has begun. A3, A4 and B1 remain separate milestones
(note 142, DECISIONS #177).

**Battle-mechanics audit (#70) complete.** Plan, routine inventory and bounded evidence:
`notes/141-battle-mechanics-audit-plan.md` (DECISIONS #176). Checkpoints 01–09 are reviewed:
checkpoint-01 damage/hit/Counter (`17651c7`), checkpoint-02 turn/status/residual (`08b014d`),
checkpoint-03 effect dispatch/status family (`3a2d4ae`), checkpoint-04 stat effect
handlers (`e39878f`), checkpoint-05 turn effect handlers (`2734993`), checkpoint-06
HP/copy handlers (`8f8461a`), checkpoint-07 stat arithmetic/names/loaders
(`238272a`), checkpoint-08 trainer AI (`2be1c48`), checkpoint-09a items/catch
(`36b2efe`), and checkpoint-09b faint/EXP/end (`5baa462`). Their checked paths matched the ASM;
each added cross-module regression coverage and no production behavior changed.
**Checkpoint-10 is closed.** Checkpoint-10a (`1d27f50`) added battle VBlank
`Random` with a single frame owner, attached HRAM transfer and shared modeled
carry. Checkpoint-10b reconciled the nine deterministic suite failures from
that stream; Luna independently reviewed its ledger and test changes and passed
them. Note 141 records the ASM checks, carry approximation, session-frame order
limit, census and ledger comparison. Checkpoint-11's source-derived move census
and Luna's independent review close the audit; unreachable glitch behavior
remains parked at J2 under #176.
- **Full green baseline after 11:** ROM 7,957/7,957; no-ROM 7,572 pass / 385 skip,
  307 files; both full suites used `--maxWorkers=2`. Production code and bundle are unchanged
  since the cries baseline `index-Bh1w6Q55.js`, 708,471 bytes; build was not rerun here.
- **Untracked on purpose:** the root `*.py` files and `pkmn-save.txt` (the user's). `*.sav` is gitignored
  (`da83ab1`).

The opening's timing work is parked until after the main game (DECISIONS #171). Its handoff (notes 134–139, the
preview page, timing limits) moved to `HISTORY.md` → *Archived STATUS sections (moved 2026-11-23)*.

### 2026-11-25 - User/Sol/Terra/Luna: A3 checkpoint-05 Escape Rope closed

- Terra completed teleport SFX extraction, item eligibility and bag use, and the last-center destination helper. Sol integrated the source-timed warp and animation. Luna independently reviewed the completed diff, caught frame-timing errors, and passed the corrections. Full ROM 8,088/8,088; no-ROM 7,696 pass / 392 skip across 321 files; typecheck and build passed. Only four new SFX JSON files and their static mirrors were generated. Implementation commit `c7254c0`.
- The player heard the teleport tail after visible landing and confirmed it stopped. Sol then matched the cartridge's `PlayDefaultMusic` sound wait before returning control and map music; focused 26/26, typecheck and build passed (`9d1059d`). The player retested and said it works perfectly. Checkpoint-05 is complete; checkpoint-06 was not planned. Note 143 is the detailed record.

### Archived STATUS session entries through A2 checkpoint-04b (moved 2026-11-25)

### 2026-11-24 - Codex/Terra/Luna: A2 checkpoint-04b field adapter reviewed

- Terra built an unwired field frame adapter for the existing shared `learnMove` program, using a temporary encoded party record and success-only live move/PP writeback. Luna started after Terra's final completion, independently challenged empty slot, full set, HM deletion, abandon/retry and retained frame ownership, and passed with no blockers (note 142).
- Typecheck, focused 278/278, no-ROM 7,595 pass / 388 skip, ROM 7,983/7,983 across 312 files, build and diff check passed. No generated files changed. The adapter remains unwired. Next: final bag integration and user-visible teaching flow, briefed in note 142. The user's `context/PLAN.md` edit and root files remain untouched.

### 2026-11-24 - Codex/Terra/Luna: A2 checkpoint-04b party text reviewed

- The `TMHM_PARTY_MENU` field path needs a separate party prompt omitted from 04a. Terra extracted `PartyMenuUseTMText` and its far target from source-backed ROM addresses, then finished. Luna independently checked pret, ROM bytes and the extracted prompt and passed. Only `text_programs.json` and its static mirror changed; the other 1,068 generated files remain identical.
- Typecheck, focused ROM 23/23, full ROM 7,977/7,977 and no-ROM 7,589 pass / 388 skip, build and repeat extraction passed. The bag action remains unwired. Codex briefed a smaller field LearnMove adapter step in note 142; full teaching integration follows. The user's `context/PLAN.md` edit and root files remain untouched.

### 2026-11-24 - Codex/Terra/Luna: A2 checkpoint-04a reviewed

- Codex split the broad machine teaching checkpoint after Terra's source analysis identified the missing field LearnMove host. Terra then extracted five machine text roots and five far targets, and added the cartridge's USEDTMHM happiness event. Luna began only after Terra's final completion, independently checked the ROM symbols/text operands and ASM happiness behavior, and passed (note 142). No partial bag teaching flow is exposed.
- Typecheck, focused tests, no-ROM 7,589 pass / 388 skip, ROM 7,977/7,977 across 311 files, build and repeat extraction passed. Exactly two generated text mirrors changed; 1,068 prior files remained unchanged. Bundle 709,529 bytes. Next: 04b complete bag/party/LearnMove action, then player play-test. The user's `context/PLAN.md` edit and root files remain untouched.

### 2026-11-24 - Codex/Terra/Luna: A2 checkpoint-03 reviewed

- Codex specified a separate 152-entry compatibility table from each species' seven base-stat bytes and a pure move-ID lookup matching `CanLearnTM` (note 142). Terra implemented both extraction paths and the lookup, then formally finished before Luna began. Luna checked pret and the owned ROM, independently challenged Bulbasaur's TM50/HM01/HM05 bits through the helper and passed with no blockers.
- Typecheck, focused tests, full ROM 7,964/7,964 and no-ROM 7,577 pass / 387 skip across 309 files, build, repeat extraction and manifest passed. The manifest shows two new generated files and 1,068 prior files unchanged, including `pokemon.json`; main bundle stays 709,420 bytes. This data-only checkpoint needs no play-test. Checkpoint-02's visible menu play-test remains pending; next session can brief checkpoint-04. The user's `context/PLAN.md` edit and root files remain untouched.

### 2026-11-24 - Codex/Terra/Luna: A2 checkpoint-02 reviewed, play-test pending

- Codex briefed the runtime machine item/menu slice in note 142. Terra used the committed machine table for 55 canonical names, 50 TM prices and HM key-item behavior; bag, Mart and PC paths now share the classification. No machine teaching was added. Terra finished before Luna started. Luna challenged HM05 PC deposit and TM34 Mart sale against pret and passed with no blockers.
- Typecheck, focused 93/93, full ROM 7,962/7,962 and no-ROM 7,576 pass / 386 skip across 308 files, build and diff check passed. Main bundle 709,420 bytes (+949). No generated-data churn. The user's `context/PLAN.md` edit and root files remain untouched. Visible TM34/HM05 menu play-test is still needed before checkpoint closure; note 142 gives the reproduction path. Next after that: brief checkpoint-03 compatibility data.

### 2026-11-24 - Codex/Terra/Luna: A2 checkpoint-01 reviewed

- Codex resolved the order A2 → A3 → A4 → B1 (#177) and briefed one data-only checkpoint in note 142. Terra extracted the 55 TM/HM move IDs and 50 packed TM prices into `machine_data.json` and its mirror (`6e8780d`). A manifest checker verified two new generated files and all 1,066 prior files unchanged, including after repeat setup. No runtime item or teaching code changed.
- Terra formally finished before Luna began. Luna checked the source and owned ROM, independently challenged the table boundary and nybble order, and passed the review. Typecheck, focused ROM 12/12 and both full suites passed: ROM 7,959/7,959; no-ROM 7,573 pass / 386 skip across 308 files, two workers. Next: brief A2 checkpoint-02. The user's `context/PLAN.md` edit and root files remain untouched.

### 2026-11-24 - Codex/Terra/Luna: battle-mechanics audit checkpoint-11 reviewed

- Codex briefed the closure in note 141; Terra reconciled note 57 and added a live loaded-record census. The 165 shipped moves have no `$48-$4B` effect; ordinary selection has no proven path to move ID 0 or 166+. The two glitch tails stay at J2 under #176. No production or generated data changed. Luna challenged the Mirror Move zero-ID path, independently checked the census and reviewed PASS.
- Typecheck and focused tests passed. Full ROM 7,957/7,957; no-ROM 7,572 pass / 385 skip across 307 files, both with `--maxWorkers=2`. Next: plan the A2/A3/A4/B1 sequence. The pre-existing `context/PLAN.md` edit and user's root files remain untouched.
- At the user's direction, Luna reviewed committed checkpoint `23814b1` again after Terra formally finished. She passed the source/diff review and independently reran typecheck and both full suites at the same counts (note 141, post-completion review).

### 2026-11-24 - Sol/Terra/Luna: battle-mechanics audit checkpoint-10b reviewed

- Sol wrote the implementation brief in note 141. Terra ran a nine-failure no-ROM census, re-recorded Route 1's per-frame RNG snapshot and repaired six affected test files without changing production code. The new ledger leaves frame hashes, text, audio and outcome unchanged; aside from RNG bytes, one damage byte changes at frame 472. Luna independently checked the ASM, snapshot and diff, reran 170/170 affected tests, and passed the review.
- Typecheck and focused tests passed. Full ROM 7,956/7,956; no-ROM 7,571 pass / 385 skip across 307 files, both with `--maxWorkers=2`. Next: checkpoint-11 closure and glitch triage. The pre-existing `context/PLAN.md` edit and user's root files remain untouched.

### 2026-11-24 - Sol/Terra/Luna: battle-mechanics audit checkpoint-10a reviewed

- Sol scoped 10a frame/RNG ownership and 10b ledger/full-suite closure. Terra wired attached battle VBlank `Random` through the page-lifetime owner (`1d27f50`) and added focused timing/carry tests. Luna caught a constant-carry host callback; Terra corrected it and Luna re-reviewed PASS. Source and focused evidence are in note 141.
- Typecheck, host/RNG 31/31 and session variants 16/16 passed. Existing `battle_session.test.ts` has two known failures (Route 1 wild-win snapshot; Misty X Defend item count) from the changed RNG stream. Full suites were intentionally deferred to 10b. Last green counts remain checkpoint-09b's 7,952 ROM / 7,567 pass + 385 skip no-ROM, 306 files. Next agent: run a full failure census, update each affected RNG ledger from the new source-derived stream, review, run both full suites and replace the baseline. Preserve the pre-existing `context/PLAN.md` edit and user-owned untracked root files.

### 2026-11-24 - Sol/Terra/Luna: battle-mechanics audit checkpoint-09 reviewed

- Sol split the broad row into 09a items/catch and 09b faint/EXP/end. Terra checked each against pret and added a trainer ball item-flow witness (`36b2efe`) and a trainer knockout → EXP.ALL → end witness (`5baa462`). Luna independently reviewed both and passed them. No production discrepancy was proved on the checked paths; note 141 records the coverage and limits.
- Typecheck and focused tests passed. Full ROM 7,952/7,952; no-ROM 7,567 pass / 385 skip across 306 files, both with two workers. Next: checkpoint-10 battle VBlank `Random` and ledger re-recording. The pre-existing `context/PLAN.md` edit and user-owned untracked root files remain untouched.

### 2026-11-24 - Sol/Terra/Luna: battle-mechanics audit checkpoint-08 reviewed

- Sol briefed trainer AI; Terra checked move scoring and class actions against pret and added a Lorelei selection-to-item witness (`2be1c48`). Luna independently reviewed and passed it. No production discrepancy was proved; note 141 records the checked paths, retired backlog claim and limits.
- Typecheck and focused tests passed. Full ROM 7,950/7,950; no-ROM 7,565 pass / 385 skip across 306 files, both with two workers. Next: checkpoint-09 items, catch, faint, EXP and end; split its broad scope before implementation if needed. The pre-existing `context/PLAN.md` edit and user-owned untracked root files remain untouched.

### 2026-11-24 - Sol/Terra/Luna: battle-mechanics audit checkpoint-07 reviewed

- Sol briefed stat arithmetic, names and loaders; Terra audited them against pret and added a trained Rhydon >255 Attack witness (`238272a`). Luna independently reviewed and passed it. No production discrepancy was proved; note 141 records the checked paths, stale backlog claims and limits.
- Typecheck and focused tests passed. Full ROM 7,949/7,949; no-ROM 7,564 pass / 385 skip across 306 files, both with two workers. Next: checkpoint-08 trainer AI. The pre-existing `context/PLAN.md` edit and user-owned untracked root files remain untouched.

### 2026-11-24 - Sol/Terra/Luna: battle-mechanics audit checkpoint-06 reviewed

- Sol briefed all nine HP/copy effect handlers; Terra checked them against pret and added a two-sided Disable dispatch-to-status witness (`8f8461a`). Luna independently reviewed and passed it after the exact RNG draw assertion was added. No production discrepancy was proved; note 141 records the checked paths and limits.
- Typecheck and focused tests passed. Full ROM 7,948/7,948; no-ROM 7,563 pass / 385 skip across 305 files, both with two workers. Next: checkpoint-07 stat arithmetic, names and loaders. The pre-existing `context/PLAN.md` edit and user-owned untracked root files remain untouched.

### 2026-11-24 - Sol/Terra/Luna: battle-mechanics audit checkpoint-05 reviewed

- Sol briefed all eleven turn effect handlers; Terra checked them against pret and added a two-sided Bide initializer-to-release witness (`2734993`). Luna independently reviewed and passed it. No production discrepancy was proved; note 141 records the checked paths and limits.
- Typecheck and focused tests passed. Full ROM 7,946/7,946; no-ROM 7,561 pass / 385 skip across 305 files, both with two workers. Next: checkpoint-06 HP and copy effects. The user-owned untracked root files remain untouched.

### 2026-11-24 - Sol/Terra/Luna: battle-mechanics audit checkpoint-04 reviewed

- Sol briefed stat effects; Terra compared the live handlers with pret and added a both-side Haze execution witness (`e39878f`). Luna independently reviewed and passed it after a pointer-table wording correction. No production discrepancy was proved; note 141 records the checked paths and limits.
- Typecheck and focused tests passed. Full ROM 7,944/7,944; no-ROM 7,559 pass / 385 skip, 304 files, both with two workers. Next: checkpoint-05 turn effect handlers. The user-owned untracked root files remain untouched.

### 2026-11-24 - Codex: battle-mechanics audit checkpoints 01-03 reviewed; handoff updated

- Sol implemented checkpoint-01 damage/hit/Counter immunity witnesses (`17651c7`), checkpoint-02 the live sleep/Leech Seed/enemy/poison turn (`08b014d`), and checkpoint-03 live Leech Seed dispatcher/status gates (`3a2d4ae`). Separate agents independently reviewed each and passed. No production code changed.
- Note 141 is the routine inventory, scope and next checkpoints. Next: checkpoint-04 stat effect handlers. Battle VBlank `Random` and ledger re-recording remain checkpoint-10. The unreachable glitch tails remain a checkpoint-11/J2 triage.
- Typecheck passed. Full ROM suite 7,942/7,942; no-ROM 7,557 pass / 385 skip across 304 files, both with two workers. The test-only audit did not rebuild the cries bundle. The user requested the context update after checkpoint-03.

### Archived STATUS session entries from 2026-11-23 (moved 2026-11-24)

### 2026-11-23 - Claude: Pokémon cries closed (note 140 §8.35)

- The user play-tested checkpoint-05 in Bill's PC and reported that it all works. The cries slice is closed after
  five checkpoints. §8.34's stale-row finding was fixed in `e4e7821`.
- The queue moves to the battle-mechanics audit (#70). Its planning pass comes first.

### 2026-11-23 - Grok: cries checkpoint-05 review (note 140 §8.34)

- PASS. Deposit, withdraw and release match the ASM order, including the silent YES and the starter's clip 40 refusal. The five Bill's PC starter sites compare species, OT id 0 and five name bytes. Clips 28/35/40 are in the boot preload. Six spot mutations each failed a test and were restored.
- Gates match §8.33: typecheck passed; `index-Bh1w6Q55.js`, 708,471 bytes; no-ROM 7,544 passed / 385 skipped; ROM 7,929/7,929. Both suites covered 304 files.
- The setup rows and the SFX row still say 259 JSON and that clips 28/35/40 remain open. Next is the user's play-test.

### 2026-11-23 - Codex: cries checkpoint-05 starter PCM complete (note 140 §8.33)

- Extracted clips 28/35/40 to `data/` and `static/` (259 to 262 JSON in each), preloaded them with
  clip 17 and wired Bill's PC deposit, withdraw and release through the shared cue. Frozen frames:
  94/94/78. No stored snapshot moved. Review is §8.34; then user play-test.
- Typecheck and build passed (`index-Bh1w6Q55.js`, 708,471 bytes). No ROM: 7,544 passed,
  385 skipped; ROM: 7,929/7,929. Both suites covered 304 files.

### 2026-11-23 - Codex: Bill's PC regular cries and starter ownership (note 140 §8.32)

- Wired the three ordinary cries and their waits, removed the stub, and applied the full starter check at the
  Bill's PC branches. Two traded-Pikachu cases exercise the real audio engine and preserve happiness.
- Typecheck and build passed (`index-RPQ4pVo7.js`, 708,310 bytes). No ROM: 7,538 passed, 376 skipped.
  ROM: 7,914/7,914. Both suites covered 304 files.
- Starter PCM extraction and playback remain open. No generated data or snapshots changed.

### 2026-11-23 - Claude: checked `82ebd9f`; ruled on the Bill's PC starter check (note 140 §8.31)

- `82ebd9f` lands tests and docs only. Playback, clip extraction and stub removal are still open. No review until
  they're in.
- §8.28's starter-predicate finding is a real bug: Bill's PC uses species-only checks. The five Bill's PC sites
  get the full species + OT id + OT name check. Other callers are backlogged for the Pikachu audit.

### 2026-11-23 - Codex: cries checkpoint-05 release ruling and independent checks (note 140 §8.29–§8.30)

- Recorded Claude's ruling verbatim, restored the three Pokédex assertions, and added a Bill's PC test for
  silent YES and the existing sound-completion check. Updated the cries architecture, test list and backlog.
- Typecheck and build passed (`index-C6Qzfxzr.js`, 707,847 bytes). No ROM: 7,536 passed, 376 skipped.
  ROM: 7,912/7,912. Both runs covered 304 files.
- Next is §8.31 review of these changes. Bill's PC playback and clip extraction remain open.

### 2026-11-23 - Codex: paused cries checkpoint-05 on the Bill's PC release sound (note 140 §8.28)

- The generic PC leaves menu-button silence set through Release → YES. The post-removal wait checks the current
  sound before the cry. §8.28 records the ASM trace, the species-only starter stand-ins, and clip timing.
- Typecheck, build and both suites confirmed the baseline. Bill's PC implementation and setup remain pending.
  Next is review of the trace in §8.29.

### 2026-11-23 - Claude: cries checkpoint-04 closed; checkpoint-05 briefed; context handoff (note 140 §8.26–§8.27)

- Grok's review of checkpoint-04 (`bc2cd27`) is PASS (§8.25). The user play-tested it and reported no problems.
- §8.26: the starter checks use OT id 0 until A4 adds the player ID (added to the backlog's A4 line); three
  Pokédex assertions go back in with checkpoint-05.
- §8.27 briefs checkpoint-05. It corrects §2.5: releasing the starter plays clip 40, so the checkpoint adds
  clips 28, 35 and 40.
- STATUS moved its pre-11-23 session log and the parked opening handoff to `HISTORY.md` (113 KB → under 40 KB).
- CLAUDE.md's test baseline is now `6c1d414`'s.

- 2026-11-23 — Grok reviewed cries checkpoint-04. PASS. Note 140 §8.25. Gates match §8.24. Six spot mutations each failed a test and were restored. The field starter test compares the OT id with 0. Next is the §8.17 play-test. Checkpoint-05 stays unstarted.

- 2026-11-23 — Codex implemented cries checkpoint-04. Oak, the four map mons, status and the Pokédex use the shared cry path; starter status uses clip 17, which freezes 42 frames. Both suites pass. Note 140 §8.24 records timing and gates. Checkpoint-04 awaits review (§8.25).

- 2026-11-23 — Codex paused cries checkpoint-04 before implementation. The first status-screen poll uses the last foreground sample as its edge baseline, so B pressed during setup and held through playback can turn the page. Note 140 §8.22 records the clip sample and edge trace.

- 2026-11-23 — Codex paused cries checkpoint-04 before implementation. The status screen can accept a button first pressed during the cry and still held at the first poll. Note 140 §8.20 records the ASM trace for review.

### 2026-11-23 - Claude: ruled on cries §8.22 (note 140 §8.23)

- §8.22 is right: the status screen's edge baseline is the last foreground joypad read, which can come before the whole setup, and the text runner's `cry` op still needs §8.17 ruling 2's wait. Both are fixes to the brief's wording; the rule (no joypad read until the first page-1 poll) is unchanged. Implementers now stop only for behaviour the brief got wrong. Checkpoint-04 may resume; implementation §8.24, review §8.25.

### 2026-11-23 - Claude: ruled on cries §8.20 (note 140 §8.21)

- §8.20 is right: a button pressed during the status screen's cry and still held at the first poll turns the page; a tap released during the cry is lost. §8.17 ruling 4 is amended. Checkpoint-04 may resume; implementation §8.22, review §8.23.

### 2026-11-23 - Claude: ruled on cries §8.18 (note 140 §8.19)

- §8.18 is right: the Pokédex side menu's five items sit on rows 8, 10, 12, 14 and 16, and the cursor clamps at DATA and QUIT with no wrap. §8.17 ruling 6 and its tests are amended. Checkpoint-04 may resume; implementation §8.20, review §8.21.

- 2026-11-23 — Codex paused cries checkpoint-04 before implementation. The Pokédex side-menu labels and cursor use tile rows 8, 10, 12, 14 and 16, and the cursor stops at either end. Note 140 §8.18 records the ASM trace for review.

### 2026-11-23 - Claude: cries checkpoint-03 closed; checkpoint-04 briefed (note 140 §8.16–§8.17)

- The user play-tested checkpoint-03 on the dev server: all four battle sites PASS (§8.16).
- Checkpoint-04's brief (§8.17) covers the field sites: the text `cry` op, Nidoran/Spearow/Chansey, the status screen with clip 17, the Pokédex data page, and the side menu on the ASM's five rows. PRNT does nothing until J2, as in the VC build. Battle-hosted screens use the session's voice port.
- `*.sav` was added to `.gitignore` (`da83ab1`); `game/pokeyellow.sav` is an emulator save from tracing.

- 2026-11-23 — Grok reviewed cries checkpoint-03 (`254f12e`). PASS. Note 140 §8.15. Four gates match: typecheck passed; build `index-Cp3Lg0Ba.js` 705,829 bytes; no-ROM 7,525 passed / 373 skipped, 304 files; ROM 7,898/7,898. Six spot mutations each failed a test and were restored. Next is the user's battle play-test. Checkpoint-04 stays unstarted.

- 2026-11-23 — Codex implemented cries checkpoint-03. The battle waits at all four voice sites, with one in-call PCM ID clear before the resumed VBlank. All four gates passed, with ROM 7,898/7,898 and no-ROM 7,525 passed / 373 skipped across 304 files. Checkpoint-03 awaits review (note 140 §8.14).

### 2026-11-23 - Claude: ruled on cries §8.12 (note 140 §8.13)

- The implementer's stop was right: one ID clear, inside `startPikachuClip`, before the extra yield. Amended §8.11
  ruling 3 and its test. Docs only.

- 2026-11-23 — Codex paused cries checkpoint-03 before implementation. The PCM facade already clears the battle ids through the shared SFX engine. A second clear after the pending VBlank would erase a possible alarm write. The trace in note 140 §8.12 awaits review.

### 2026-11-23 - Claude: cries checkpoint-02 closed; checkpoint-03 briefed (note 140 §8.10–§8.11)

- The user's listening test passed. Checkpoint-03 (the four battle sites, the starter's clips 4/11/37, the alarm
  restored after the wait) is briefed in §8.11. Docs only.

- 2026-11-23 — Grok reviewed cries checkpoint-02 (`62deec3`). PASS. Note 140 §8.9. Four gates match: typecheck passed; build `index-Cy5imu0j.js` 705,731 bytes; no-ROM 7,517 passed / 373 skipped, 304 files; ROM 7,890/7,890. Six spot mutations each failed `cries.test.ts` and were restored. CryData compiled into the bundle is recorded for the user. Next is the listening test. Checkpoint-03 stays unstarted.

- 2026-11-23 — Codex implemented cries checkpoint-02. The console wait follows the last of CHAN5, 6 and 8. All four gates passed, with ROM 7,890/7,890 and no-ROM 7,517 passed / 373 skipped across 304 files. Checkpoint-02 awaits review (note 140 §8.8).

### 2026-11-23 - Claude: ruled on cries §8.6 (note 140 §8.7)

- The implementer's stop was right; the plan was wrong about the cry's length. Corrected §2.3 and checkpoint-02's
  tests; checkpoint-02 resumes and records as §8.8. Docs only.

- 2026-11-23 — Codex traced checkpoint-02 and paused before implementation. Kangaskhan's CHAN8 return follows CHAN5 by seven updates, which extends `WaitForSoundToFinish`. Note 140 §8.6 records the wait, noise pitch and bank traces for review.

- 2026-11-23 — Grok re-reviewed the cries checkpoint-01 test repair (`7a70d9b`). PASS. Note 140 §8.5. The game change is the bank-comparison test. Four gates match. Dropping one expected index, plus §8.4's three mutations, each failed that assertion for bank $08 and the test file was restored. Checkpoint-02 is next.

- 2026-11-23 — Codex repaired the cries checkpoint-01 bank comparison. All three mutations failed at the exact byte-index assertion and were restored. Note 140 §8.4 records verification. Re-review is next.

- 2026-11-23: Codex reviewed cries checkpoint-01; note 140 ?8.2 records FAIL because a widened bank-comparison mask survived the requested mutation. All four gates passed; implementation was not changed.

### 2026-11-23 - Grok: cries checkpoint-01, the data (note 140)

- Extracted `cries.json` (190 rows) and `audio/sfx/cry00.json`–`cry25.json` from bank $02. Nothing plays them.
- Banks $08, $1f and $20 match. Only cry0d channel 5's `sound_loop` address differs. Six channels fall through into the next label's `sound_ret`.
- ROM 7,882/7,882. No-ROM 7,509 pass / 373 skip, 303 files. Bundle unchanged. Data JSON 219 → 258 in `data/` and in `static/`.
- Commit `a66dd93`. Stopped for review. Next is Nemotron or Luna on note 140 §6, then checkpoint-02. Do not start it here.

### 2026-11-23 - Claude: the user answered note 140 §7 (#174)

- Yes to the bar, Pikachu's clips and the Pokédex CRY item. Cries go first; the simple opening waits for the main game.
- Dropped the old-commit comparisons from `battle_end_data` and `battle_item_data`. Typecheck clean; ROM 7,877/7,877,
  no-ROM 7,509/368. Next: Grok implements cries checkpoint-01; Nemotron or Luna reviews (user changed roles).

### 2026-11-23 - Claude: fresh git baseline; Pokémon cries planned (note 140)

- The root `.git` was missing. `git init` + baseline `16b9ae4` from the current tree (8,924 files; ROM, `refs/`,
  `pkmn-sprites/`, `dist/` excluded; the three root `*.py` scratch scripts and `pkmn-save.txt` left untracked). The
  working copy had 2,219 CRLF files; rewritten to LF from the index. The lost notes' references were removed at the user's request.
- Gates on the baseline: typecheck clean; ROM 7,875/7,877. Two tests `git show` lost commits (see *Setup → Tests*).
- Planned cries in `notes/140-pokemon-cries-plan.md`: data, engine + `PlayCry`, battle, field, Bill's PC. Sol
  starts checkpoint-01 once the user answers §7 (bar/size, Pikachu clips, Pokédex CRY item, order vs simple opening).



### 2026-11-22 - Codex: 2c3b1b-ii frozen (note 139)

- Matched the 12 ledger entry histories through the first loop and pinned Claude's three carry-forwards. All
  13 mutations were killed by assertions. Typecheck and build passed, with no-ROM 7,497/368 and ROM 7,865/7,865
  across 301 files and a byte-identical bundle. Source was restored. Claude checks the freeze before application.

### 2026-11-22 - Codex: applied 2c3b1b-i (note 139)

- Applied the frozen patch after `4a866bf4`. All 13 artifact hashes matched, the generated fixture matched, and all
  14 mutation results matched byte-for-byte. The four gates passed at no-ROM 7,485/368 and ROM 7,853/7,853 across
  301 files. The bundle was byte-identical. The 2c3b1b-ii replay follows this commit.

### 2026-11-22 - Claude: verified the 2c3b1b-i freeze and merged Grok's 2c3b1a PASS

- Cherry-picked Grok's `e23fa649` (review files only) as `e427f7ef`.
- 1b-i: the patch applied cleanly and all 13 hashes matched. The entry fixture regenerated byte for byte (`33739f45…`). Typecheck and build passed, no-ROM 7,485/368, ROM 7,853/7,853 (301 files), and the bundle was byte-identical. The census was 14/14 with identical results.
- Claude's faults: shifting the runner's RMW read dot was killed. Shifting the IntroCpu-side read point survived, because the dot is computed separately in the runner. This is carry-forward (1) above. The tree was restored for Sol.

### 2026-11-22 - Codex: 2c3b1b-i frozen (note 139)

- Native replay verified the music pointer, VDMA, base-palette, predef and object-count bytes and offsets. The VBlank
  transfer and audio-owner regressions passed. The compact fixture regenerated byte-for-byte and 14/14 mutations
  were killed by assertions.
- Final gates passed at no-ROM 7,485/368 and ROM 7,853/7,853 across 301 files, with an identical bundle. Froze
  `02-spike.diff` and restored source byte-for-byte. Claude checks the freeze. The applied baseline remains 2c3b1a.

### 2026-11-22 - Codex: 2c3b1b-i correctness stop (note 139)

- The VBlank transfer spike passed all 12 focused cases. The real `PlayMusic` stream failed the runner's defined-byte
  guard at `wChannelCommandPointers.1.lo`. Cross-checked the six native pointer bytes. Restored the spike and stopped
  before the census, full gates or freeze. The 2c3b1a baseline still applies.

### 2026-11-22 - Claude: checked the 2c3b1a apply (`d9290c1c`)

- The game diff is identical to the freeze and the four hashes match. Claude reran typecheck, no-ROM 7,454/368 and ROM 7,822/7,822. Next: Sol freezes 2c3b1b.

### 2026-11-22 - Codex: applied 2c3b1a (note 139)

- Applied the frozen patch after `c914e250`. All artifact hashes matched, three ledger tests passed, and 13/13 mutations
  were killed with byte-identical results. Typecheck, build, no-ROM 7,454/368 and ROM 7,822/7,822 passed across 300
  files. The bundle was byte-identical. Stopped for Claude's check of the apply.

### 2026-11-22 - Claude: verified the 2c3b1a freeze (`0b0e5487`)

- The patch applied cleanly and all four artifact hashes matched. A fresh observer build regenerated `entry-ledger.json` byte for byte (`a922cbf8…`), and the three ledger tests passed.
- Typecheck, build, no-ROM 7,454/368 and ROM 7,822/7,822 all passed. The bundle `index-CkYsZcLD.js` was byte-identical. The census reran 13/13 with `mutation-results.json` identical.
- Claude's own fault swapped the Jumptable/OAMData pointer words, an equal-cost change. It failed the entry replay with four value-vs-native lines. The source was restored and the tree left clean for Sol to apply.

### 2026-11-22 - Codex: 2c3b1a frozen (note 139)

- Recorded the approved 2c3b1a/2c3b1b split. The 12-history IRQ ledger and entry capture regenerated to the same
  101,456 bytes. The pointer-byte replay and `cp $90` assertion passed. 13/13 mutations were killed by assertions.
- Spike gates passed: no-ROM 7,454/368, ROM 7,822/7,822, 300 files, bundle unchanged. Restored the source byte-for-byte.
  Claude checks the freeze before application. The live baseline remains 2c3a.

### 2026-11-22 - Codex: approved 2c3b split and 2c3b1 size check (note 139)

- Recorded the approved names and the pointer and IRQ ledger rulings. Found the missing timed background-transfer
  portion update and the audio-owner publication seam. Stopped at the size limit and recorded a narrower first
  package. The 2c3a baseline still applies.

### 2026-11-22 - Codex: 2c3b scope assessment (note 139)

- Traced the pinned ASM and reviewed the timing owner and observer seams. The entry pointer marks already require
  runner composition work. Proposed splitting entry, object loop, and LCD transitions with full replay. Stopped per
  the size rule before changing source or generating evidence. The 2c3a gate baseline still applies.

### 2026-11-22 - Claude: verified Grok's 2c3a review (`7f8b239c`)

- The review commit touches only notes and context. All five 2c3a artifact hashes still match, and the fixture is `70c11eee…`.
- Claude reran typecheck, no-ROM 7,453/368 and ROM 7,821/7,821. Claude also reproduced Grok's scene-0 hSCX/hSCY swap, which fails `scene0` with the same two write-address lines, then restored the file to `10d2ff35…`.
- 2c3a is closed. Next: Claude plans 2c3b (note 138 §11).

### 2026-11-22 - Grok: opening 2c3a review PASS (note 138)

- Reviewed `eec4aaf6` against §7–§10 and the pinned ASM. Fixture regenerates to `70c11eee…`. The five 2c2 costs match SM83; the opcode sweep found no other immediate-ALU or 16-bit INC/DEC miss.
- Reproduced typecheck, build, no-ROM 7,453/368 and ROM 7,821/7,821. Bundle `index-CkYsZcLD.js` unchanged. A scene-0 hSCX/hSCY reorder failed the write check and was restored. The movie module stays unused. Claude plans 2c3b.

### 2026-11-22 - Codex: opening 2c3a implemented (note 138)

- Applied the frozen patch on `b6ad1d72`. All five LF artifacts matched their hashes before and after mutations.
- Typecheck and build passed. ROM 7,821/7,821 and no-ROM 7,453 pass / 368 skip across 300 files. Bundle SHA256 matched and 17/17 mutations were killed. Ready for §10 review.

### 2026-11-22 - Codex: permanent preview pacing regression (note 137)

- Added one test for the 3 fps Start/Replay deadlines. The `due(now)` mutation failed at Start as expected and the restored focused suite passed 13/13.
- Typecheck and build passed. ROM 7,800/7,800 and no-ROM 7,432 pass / 368 skip across 299 files. The bundle matched the previous SHA256. Logs are under `notes/137-foreground-preview-pacing/`.

### 2026-11-22 - Claude: 2c3a spiked and frozen (note 138)

- The user approved the split (O-60 → #169). Added a deep transcript mode to the observer and cut 15 native windows
  of PlayIntroScene into `__fixtures__/intro_movie_timing_reference.json`, which regenerates byte for byte.
- Spiked `menus/intro_movie_timing.ts` (unused) and a replay test that feeds every window the cartridge's own read
  values. All windows match character for character, including scene 2's ~74,000-dot palette wait after LCD enable.
- The replay exposed five one-cycle-short costs in reviewed 2c2 (`add n`, `inc hl` ×3, `and %10`), fixed with native
  proof (#169). A sweep of all three timing modules found no others.
- Gates on `129cad3c` plus the patch: typecheck and build clean, bundle unchanged; no-ROM 7,452/368, ROM 7,820, 300
  files; 17/17 mutations killed by assertions. Froze `01-spike.diff` and the artifact hashes, restored the source
  (the tree is clean, and the patch applies). Sol's brief is in note 138 §9, and the review brief in §10.

_Older session entries are in `HISTORY.md`, Recent session archive._


### 2026-11-22 - Claude: Sol's pacing brief; note 138 started

- Briefed the permanent Start/Replay pacing regression for Sol at the end of note 137 (`129cad3c`). Test-only.
- Started note 138 (2c3). No 2c3 spec existed: #165 and note 132 define its scope in one line each. Built
  `movie-call-sameboy.c` from note 133's observer (same pinned core) and ran 12 histories. The 2c2 totals reproduced,
  the movie's own self costs are tabled, and a LCD re-enable / DI palette-wait finding is recorded. O-60 asks for the split.
  No game code changed. No gates were needed, because nothing in `game/` changed.

### 2026-11-21 - Codex: end-of-day opening handoff

- Recorded Nemotron's note 137 PASS (`c018e7ce`). Verified the nonzero Start/Replay probe, 7,799 ROM passes,
  7,431 no-ROM passes with 368 skips, and the 694,681-byte build.
- Preserved review and audit evidence on master (`f17df0a0`). Archived the old STATUS handoff and session
  entries. Tomorrow begins with the permanent pacing regression.

### 2026-11-21 — Codex: note 136 closeout and next implementation brief

- Nemotron PASS in `d342f8a8`. Added the DMA fault-path read witness, confirmed it catches the original mutation,
  and restored the runner. ROM 7787/7787 and no-ROM 7419 pass / 368 skip. Bundle unchanged.
- Note 137 is ready for Sonnet. It covers the development preview host and its integration checks.

### 2026-11-22 — Nemotron: note 136 review PASS

- Lifecycle, cleanup, VBlank predictor selector, readiness witness, predictor isolation all verified per plan 136
- 4 plan mutations KILLED; independent event-order swap SURVIVED (no test asserts on trace event ordering)
- Typecheck clean; build byte-identical; ROM 7786/7786; no-ROM 7418 pass/368 skip; 298 files
- DMA regressions (note 135) intact; program/cutscene test-only
- Updated STATUS, committed locally. No push.

### 2026-11-21 — Codex: foreground program and audit preparation

- Wrote note 136's implementation contract and the audit preparation boundary. Runner, cutscene, and DMA baseline
  tests passed 111/111. The combined unit 4 audit follows unit 3 integration.

### 2026-11-21 — Codex: 07b review integrated

- Picked Sonnet's review `9cd699ce` onto master as `75c4d05a`. The 07b play-test and review both passed. The
  integrated text-delay witness is included in the full ROM 7769/7769 and no-ROM 7401 pass / 368 skip runs.
  The bundle matches the note 135 baseline. Both 07b and 08b are closed.

### 2026-11-21 — Codex: checkpoint-08b review PASS

- Reviewed `2a115c2f` in its historical worktree. Reproduced the trace, patch, historical gates and all mutation
  results, and killed an additional OBJ-palette mutation. Current related tests 70/70. See note 119 §10.
- Note 135 PASSED in `fa2dd0f7`. The remaining historical review is 07b, assigned to Claude Sonnet.

### 2026-11-22 — Nemotron: checkpoint-135 review PASS

- Reproduced exact-dot OAM DMA completion regression: DMA effect 69,564, completion 70,206, scan 70,221, instruction ends 70,224; scan sees new OAM
- STAT at 70,485 with object vs 70,474 blank (11-dot difference); lookahead 285/274 dots; HALT ends 70,488 (blank 70,476)
- Safe completion at scan-12 (70,209) accepted; scan-11 (70,210) and scan dot (70,221) throw; runner no latch precedes fault
- Completion inside store instruction: latch before store effect; store starts next DMA in same step
- GDMA spanning completion: one latch, one step; LCD off latches on absolute clock, line-1 object adds 11 dots
- Lookahead/fork: pending DMA carried, lookahead 285/274; repeated lookahead leaves live state untouched
- VisibleOam option ignored (compat); runner reads clock's OAM directly
- Typecheck clean; build `index-11CGaehg.js` 694660 bytes SHA256 `24e822d619fca5da5003e6025c1c9290d8f1411c6879b075371310f309bb1562` (unchanged)
- ROM 7768/7768; no-ROM 7400 pass / 368 skip across 297 files
- 5 mutations KILLED: defer by 4 dots (5), drop pending from fork (2), margin 12->11 (2), snapshot at completion (9), independent defer (2)
- Limitations kept: no new hardware claims for scan-overlapping DMA, individual bytes, or power transitions near a scan

### 2026-11-22 — Nemotron: checkpoint-134-2 review PASS

- 55 focused tests pass; stage entries after 0/2/5 completed iterations, natural exit after 6, skip before wait suppresses transition
- Lifecycle verified: save IE, VBlank enable, tile copy request, init zeroes counters, seed prev input, poll->skip check->stage->wait
- Skip logic: press in wait k skips at poll k+1 (k=0..4); press in wait 5 too late; press after sample seen one later; held-on-entry no skip
- Cleanup: IE restored exactly once; release copy/audio; `finish` event; further step leaves trace untouched
- Equal-cost witness: poll-then-filler reads old input (dot 65,660), filler-then-poll reads new press (after RETI + 8); both 24 dots
- VBlank sample offset: first sample 520 dots after service end (includes tile copy loop), subsequent samples consistent
- DMA: snapshot captures shadow X=12 at start 65,706; shadow X=16 at 65,714 stays shadow-only; raster at 66,366 shows x=4 (not 8)
- Chunking: one-step, run(n), runUntil produce identical events/state/raster
- Typecheck clean; build `index-11CGaehg.js` 694660 bytes SHA256 `24e822d619fca5da5003e6025c1c9290d8f1411c6879b075371310f309bb1562` (unchanged)
- ROM 7759/7759; no-ROM 7391 pass / 368 skip across 296 files
- 5 plan mutations KILLED (2,7,2,4,25); 1 equivalent mutant replaced
- Independent mutation (total-preserving swap of shadowOam.1/shadowOam.0 write order, preserves 4 cycles/iteration) caught by event-order assertion `expect(originalOrder).toBe(false)` in ad-hoc test
- Runner and production code unchanged; fixture is test-only (no imports)

### 2026-11-22 — Nemotron: checkpoint-134-1 review PASS

- Reproduced 16 native vector witnesses (CPU probe `run-cpu-control-research.py` PASS); DelayFrame retry/wake/STAT, IF RMW both sides, IE restore dispatch, EI delay slot, GDMA+2audio+EI timeline, VBlank effects, OAM DMA boundary vs completion, LCD off/on, pause/resume equivalence
- Typecheck clean; build `index-11CGaehg.js` 694660 bytes SHA256 `24e822d619fca5da5003e6025c1c9290d8f1411c6879b075371310f309bb1562` (unchanged)
- ROM 7704/7704; no-ROM 7336 pass / 368 skip, 295 files
- 14 plan mutations KILLED (2,15,39,1,5,2,2,3,1,1,1,1,5,1); independent mutation (read effect at instruction end vs trailing dots, preserves 12 cycles) caught by new test assertion `reads[0].dot < insns[0].end`
- DMA latch witness: synthetic case completion 70,206 (VBlank end) vs boundary 70,218 (line 0 scan) — exact model accepts, boundary model rejects
- Updated STATUS, committed locally. Next: Claude plans 134 checkpoint 2 (synthetic cutscene). No push.

### 2026-11-21 — Codex: foreground timing planning

- Recorded today's and tomorrow's planner and implementer assignments. Wrote note 134's contracts for a foreground
  runner and original integration fixture. The local synthetic CPU-control probe passed. The original 2c3 remains open.

### 2026-11-21 — Nemotron: checkpoint-12b2c2-2c2 review PASS

- Reproduced 85-history SameBoy sweep: `PASS 85 histories`, callee classes [165, 296, 730, 1386], PlayMusic 6284 dots every history
- Verified HALT retry/woke, LY/STAT at 4 trailing dots, both 2052-dot GDMA stalls with zero IRQ, IF preserves STAT, EI delay slot is RET
- PlayMusic publishes setup-sfx-cleared before music-channel; helper streams have no runtime callers
- Typecheck clean; build `index-11CGaehg.js` 694660 bytes SHA256 `24e822d619fca5da5003e6025c1c9290d8f1411c6879b075371310f309bb1562`
- ROM 7657/7657; no-ROM 7289 pass / 368 skip, 294 files
- 10 plan mutations KILLED (2,1,1,1,1,2,1,1,1,3); independent mutation (DelayFrame read/'and a' swap, 4-cycle preserved) caught by assertion
- Updated STATUS, committed locally. 2c3 planning next. No push.

### 2026-11-21 — Grok: checkpoint-12b2c2-2c2 implementation

- Added unused `intro_helper_timing.ts`. ROM 7657/7657 and no-ROM 7289 pass / 368 skip, 294 files. Bundle unchanged.
- PlayMusic's 641 cycles and the three hJoy7=0 joypad paths matched the cartridge traces element for element. Ten
  mutations were killed by assertions. Next is Nemotron's review (note 133 §5). No push.

### 2026-11-21 — Codex: checkpoint-12b2c2-2c2 planning

- Wrote note 133's helper contracts and implementation and review gates. The pinned SameBoy observer passed 85 histories,
  including both GDMA stalls, the LY/STAT sample point and the EI slots. Next is Grok implementation and Nemotron review (#167).

### 2026-11-20 — Claude (Opus 5.5): checked Grok's 2c1 review; day closeout

- Grok's `5d6919c0` changes only notes/context (no `game/` file); STATUS, CLAUDE.md, ARCHITECTURE, CONVENTIONS and
  DECISIONS (#166) now say reviewed. Recorded the review's call-site correction and a 2c2 planning handoff in
  *In progress*. Tomorrow: a fresh session plans 2c2 only. No push, no remote.

### 2026-11-20 — Grok: checkpoint-12b2c2-2c1 review PASS

- Reviewed Sol `0c09aa0f` against note 132 and pret. No production edits.
- `verify-2c1.py applied`, typecheck, build, ROM 7634/7634, and no-ROM 7266/368 matched. Bundle `index-11CGaehg.js`, 694660 bytes, SHA256 `24e822d6…1562`.
- Fresh 43/43 kills at the planned counts. An independent MultiplyAdd exit `jr z` (3 counted as 4) failed 61 and was restored.
- Report: `notes/132-opening-checkpoint-12b2c2-2c1-review/report.md`. Next is Claude planning 12b2c2-2c2 only. No push.

### 2026-11-20 — Sol: checkpoint-12b2c2-2c1 implementation

- Applied the frozen patch and verified the hashes. ROM 7634/7634 and no-ROM 7266 pass / 368 skip across 293 files.
- The new bundle matched the planned hash. All 43 mutations were killed at the planned counts, and the restored sources passed 85/85.
- Saved the report and raw logs. Next is Grok’s independent review under note 132 §5.

### 2026-11-20 — Claude (Opus 5.5): checkpoint-12b2c2-2c1 planning

- After Grok's 2b PASS (`48e4904f`). Read PlayIntroScene's setup: it also reaches LoadBGMapAttributes (DI, LY/STAT
  waits, two manual audio updates), so 2c splits into 2c1/2c2/2c3 (#165). Planned 2c1 only.
- New cartridge observer (note132 dir): every Audio1_UpdateMusic instruction from Init to PlayMusic, no input plus an
  A press at every serviced frame 316–392. Six exact callee traces; sound 194 reaches setup at indices 4–76; PlayMusic
  clears it mid-note. Found that c1's predictor does not see SFX (its guard reads music CHAN4).
- Spiked `audio/intro_setup_audio_timing.ts` + `SfxEngine.observeChannel` + 85 tests: all 78 histories reproduce
  instruction by instruction. First census had five survivors, all census/test flaws (two half-cut comment targets,
  two guards masked by later ones, one exception-not-assertion); fixed and rerun from an empty cache: 43/43. Gates ROM
  7634/7634, no-ROM 7266/368, 293 files; bundle changes to `index-11CGaehg.js` (694660). Froze `132-spike.diff` +
  manifest, restored the source (bundle back to `index-DSqCF7ZE.js`).
- Committed plan/tools/research/DECISIONS (#165)/STATUS only. Next: Sol applies 2c1. No push.

### 2026-11-20 — Grok: checkpoint-12b2c2-2b review PASS

- Reviewed Sol `ff3ae327` against note 131 and the cartridge. No production edits.
- `verify-2b.py applied`, typecheck, build, ROM 7549/7549, and no-ROM 7181/368 all matched. Bundle unchanged.
- Fresh 35/35 mutation kills at the planned counts. An independent row-carry mutation (`inc h` omitted) failed 9 and was restored.
- Report: `notes/131-opening-checkpoint-12b2c2-2b-review/report.md`. Next is Claude planning 12b2c2-2c only. No push.

### 2026-11-20 — Sol: checkpoint-12b2c2-2b implementation

- Applied the frozen patch and verified all hashes. ROM 7549/7549 and no-ROM 7181 pass / 368 skip across 292 files.
- The bundle matched byte for byte. All 35 mutations were killed at the planned counts, and the restored source passed 22/22.
- Saved the report and raw logs. Next is Grok’s independent review under note 131 §5.

### 2026-11-20 — Claude (Opus 5.5): checkpoint-12b2c2-2b planning

- After Grok's 2a PASS (`2b968cf4`). Traced home/vblank.asm, vcopy, play_time, random, joypad, fade_audio,
  bankswitch, sprite_oam, oam_dma, low_health_alarm, printer and lcdc. New cartridge observer (note131 dir): seven
  input histories, 2279 VBlank + 313,250 LCDC services in the movie window; branch domain recorded (§2.3).
- Spiked `menus/intro_handler_timing.ts` + 22 tests: every routine-entry and store dot of every service reproduced.
  Caught my own `ld l,a` omission in TransferBgRows (ROM bytes) and an observer artefact inside the audio callee;
  the first header named the 2a CPU class and tripped 2a's guard (reworded). Gates ROM 7549/7549, no-ROM 7181/368,
  292 files, bundle unchanged; 35/35 mutations killed. Froze `131-spike.diff` + manifest, restored source.
- Committed plan/tools/research/DECISIONS (#164)/STATUS only. Next: Sol applies 2b. No push.

### 2026-11-20 — Grok: checkpoint-12b2c2-2a review PASS

- Reviewed Sol `7bc680b3` against note 130 and the pinned SameBoy/pret sources. No production edits.
- `verify-2a.py applied`, typecheck, build, ROM 7527/7527, and no-ROM 7159/368 all matched. Bundle unchanged.
- Fresh 29/29 mutation kills at the planned counts. An independent 8-dot HALT retry failed 6 and was restored.
- Report: `notes/130-opening-checkpoint-12b2c2-2a-review/report.md`. Next is Claude planning 12b2c2-2b only. No push.

### 2026-11-20 — Sol: checkpoint-12b2c2-2a implementation

- Applied the frozen patch and verified all three hashes. ROM 7527/7527, no-ROM 7159 pass / 368 skip, 291 files.
- Bundle hash matched and 29/29 mutants were killed at the planned counts. Restored tests passed 113/113.
- Saved the report and raw logs. Next is Grok's independent review under note 130 §5.

### 2026-11-20 — Claude (Opus 5.5): checkpoint-12b2c2-2a planning

- User assigns Sol (implements) and Grok (reviews). Split unit2 into 2a/2b/2c (#163). Traced PlayIntroScene's IE/IF/
  STAT, DelayFrame, the vectors and handlers, DI/EI sites, and the Timer/Serial/Joypad inactivity proof.
- New pinned-SameBoy probe (note130 dir): 98 rows / 615 dispatches; measured dispatch 20 (24 leaving HALT), vector at
  +14, HALT retry `(h,h+4]` and wake grid, EI/RETI/DI, IF store `end−3`. Spiked `menus/intro_cpu.ts` + 113 tests;
  gates ROM 7527/7527, no-ROM 7159/368, 291 files, bundle unchanged; 29/29 mutations killed (3 first-pass survivors
  fixed: two witness tests, one equivalent guard removed). Froze `130-spike.diff` + manifest, restored source
  (`verify-2a.py` PASS both ways). Rebuilt `game/dist` after removing it by mistake (ignored; bundle hash unchanged).
- Committed plan/tools/research/DECISIONS/STATUS only; no game source in this commit. Next: Sol applies 2a. No push.

### 2026-11-19 (end-of-day context closeout) — Codex

- User returns Grok PASS `64afc3ce` on Sonnet `d09c218f`; unit1 is closed. Reconciled all seven context files
  and relevant subsystem contracts with reviewed baseline, actual roles/commits, source/dispatch corrections
  and restart steps. No production edits, new tests or repeated full gates; checked saved evidence/hashes.
  Tomorrow starts fresh-agent unit2 planning only. Units2–4, parent12b2c2/12b2c, O-59 and07b/08b remain open.
  No push/remote. User ends today's work here; no unit2 research/planning/implementation was started.

### 2026-11-19 (checkpoint-12b2c2-1 review PASS) — Grok

- Reviewed `d09c218f` against note 129 §2 and note 128. No production caller; c1 clock and bundle unchanged.
  Rebuilt SameBoy research matches the fixture. Gates ROM 7414/7414, no-ROM 7046/368, 290 files. Fresh 48/48
  assertion kills (byte-copied runner, new cache); independent both-bits clear failed 1 test and was restored.
- Corrections for unit 2: Scene 0 does not write LCDC `$E3`; the ≥200-dot STAT/VBlank claim is not true for
  supported states. `takeInterrupt` does not model dispatch. Report: `notes/129-opening-checkpoint-12b2c2-1-review/report.md`.
  Unit 1 closed. No play-test. Next is unit 2 planning only. Parent, O-59, and 07b/08b stay open. Not pushed.

### 2026-11-19 (checkpoint-12b2c2-1 review handoff) — Codex

- Returned implementation `d09c218f` is present and clean. Rebuilt/reproduced `verify-unit1.py`: native capture,
  copied fixture, nine-file manifest, 1080 protected inputs and original23 artifacts PASS. Saved Nemotron prompt
  with fresh-cache mutations/separate logs, source/reference/spec audit, independent fault and explicit limited
  coverage. Flagged the scene0/LCDC attribution for source audit; window/OAM reachability and CPU-control/
  dispatch are still future dependencies. No full gate/mutation rerun or independent review claimed here.
  Queue stays Nemotron review, then unit2 planning. No game edits or push; stop for today's handoff.

### 2026-11-19 (checkpoint-12b2c2-1 implementation) — Claude (Sonnet 5.5)

- Built `lcd-cpu-probe.c` on the pinned SameBoy core (real HRAM stores via `GB_run`, one-dot observation) and derived the CPU-store/LCD-start/STAT/LY
  policy (report §2). New unused `menus/intro_display_clock.ts` + 344 tests + byte-copy fixture; c1 clock and every protected input untouched.
  A repeated-`$08` model error and window+object interaction were found by the reference and fixed/refused, not papered over.
- A mutation census hung on an unbounded test loop; found, fixed, runner made bounded/resumable (TIMEOUT is not a kill). Final census 48/48 killed.
- Gates: typecheck, build, ROM 7414/7414, no-ROM 7046/368, 290 files, bundle unchanged. One c1 census test (comment text) caught and fixed.
  Nemotron review queued; unit 2 not started. No play-test (unused seam). Not pushed.

### 2026-11-19 (checkpoint-12b2c2 approved split) — Codex

- The implementer reports no code changes and PASS pre-edit research checks; the user approves four units.
  Note129/#161 supersedes note128's all-in-one scheduling/prompt: unit1 alignment/seam, unit2 branch budgets,
  unit3 visible integration, unit4 expanded trace/mutation audit. Tests/gates/review accompany every code unit;
  unit4 is not the first validation. Next is unit1 only. Game baseline and original 23 artifacts unchanged;
  parent closure, user play-test, O-59 and 07b/08b remain outstanding. Docs only, local commit, no push.

### 2026-11-19 (checkpoint-12b2c2 plan) — Codex

- Note 128/#160: source-driven specification and Grok prompt for full visible scenes 0–5/real-exit integration.
  Explicitly no production spike/frozen patch or new game-test totals. Existing c1 native checks reproduce;
  1634 game inputs unchanged. Independent pinned SameBoy: 320 exact static display matches; four cartridge
  histories with objects392/392/18/162 and audio482/482/84/242 reproduce. Early star skip retains SFX194 until
  PlayMusic clears it; specification requires setup coverage and CPU-write/startup/ownership proof. Queue:
  Grok implementation, then Nemotron spec/code review, then user's play-test. O-59/07b/08b persist. No push.

### 2026-11-19 (checkpoint-12b2c1 review PASS) — Nemotron

- Verified Grok's implementation `417da8d7` against frozen spec `notes/127-opening-checkpoint-12b2c-plan.md`
  and `engine_1.asm` / `yellowintro.asm` / `home/audio.asm` / `home/vblank.asm` / `home/lcdc.asm`.
  Spike verification passes; native music oracle reproduces 1309 updates (165–6627) and 16 vibrato branches;
  clock oracle reproduces 6 histories / 1748 calls / 475 slices with canonical trace unchanged.
  Full gates pass (typecheck/build/ROM 7070/7070 / no-ROM 6702/368 / bundle SHA256 `8aacb584...`).
  Frozen A1–A7/C1–C9 detected at exact counts (25/25/3/2/2/12/6 and 2/10/1/2/1/1/1/7/1).
  Independent mutation: removed downward vibrato clipping cost in waiting path (preserving upward) —
  detected 9 failures in new tests (8 direct branch witnesses + 1 aggregate), distinct from A3 (upward),
  restores source. No production caller, no generated/snapshot/bundle change.
  **PASS** — 12b2c1 closed; queues 12b2c2 planning. Parent 12b2c stays open. O-59 general coverage and
  07b/08b reviews remain open.

### 2026-11-19 (checkpoint-12b2c1 review handoff) — Codex

- User returns Grok's report for `417da8d7`. Frozen spike hashes pass; game diff contains exactly six new
  patch paths plus the two permitted subsystem architecture docs. Saved note 127's `reviewer-prompt.md` for
  Nemotron to audit specification/ASM/code, reproduce native/full gates/faults, and preserve raw independent
  mutation evidence in §10. No tests rerun or independent review claimed here. Queue stays Nemotron review,
  then c2 planning; parent checkpoint remains open. Older planning log archived verbatim.

### 2026-11-19 (opening checkpoint-12b2c1 implemented) — Grok

- Applied note 127's frozen six-path patch on `4da47f73`. Native music oracle: 1309 updates, cost 165–6627.
  Clock oracle: 6 histories / 1748 calls / 475 slices. Gates: ROM 7070/7070; no-ROM 6702/368, 289 files; bundle
  unchanged. A1–A7 25/25/3/2/2/12/6 and C1–C9 2/10/1/2/1/1/1/7/1, restored. No caller, no generated or snapshot
  change, no play-test. Nemotron reviews (note 127 §7). 12b2c2 stays unplanned. Parent 12b2c stays open.
  Broader O-59 coverage and the 07b/08b reviews stay open.

### 2026-11-19 (opening checkpoint-12b2c1 planning) — Codex

- User chooses option 1: include audio timing now and use it in the movie clock; Grok implements, Nemotron
  reviews. #159/note 127 split c1 verified components and c2 visible wiring. Native 1309 updates + 16 branches;
  six histories / 1748 object calls / 475 slices. Spike 7070, no-ROM 6702/368, 289 files; 16 faults detected;
  247 focused cases pass after patch round-trip. All game source restored; live baseline stays 7025.
  Next: Grok applies note 127 §6; return his report for Nemotron's prompt. No caller/play-test/review claimed.
  Broader O-59 coverage remains before 15; 07b/08b reviews remain owed. Older session entries archived verbatim.

### 2026-11-19 (checkpoint-12b2c clock research; scope choice pending) — Codex

- User assigns Codex planning, Grok implementation, Nemotron review. Note 127 records native clock research:
  movie VBlank costs vary 966–7428 machine cycles, audio 165–6627, disabled-effect STAT consistently 27.
  Asked whether O-59's audio cost model enters now or the next unit is a clock component with caller-supplied
  handler work. User asked about the keyboard shortcut; explained they can type either answer. Choice still
  pending. No runtime source changes, spike, frozen brief, tests or completed checkpoint. Baseline unchanged.

### 2026-11-19 (checkpoint-12b2b closure handoff) — Codex

- User returns Nemotron PASS 43b56cb6. Confirmed frozen spike hashes and logged gate totals; reconciled
  stale review-pending context, corrected restart references, and recorded the returned report in note 126 §9.
  Independent mutation detection (56 failures) is reported by Nemotron; no separate raw mutation log was
  committed. No tests rerun or new independent review claimed. 12b2b closed; next 12b2c planning, not started.
  O-59 and separate 07b/08b reviews remain open. Archived older session entries verbatim.

### 2026-11-19 (opening checkpoint-12b2b review PASS) — Nemotron

- Verified Grok's implementation `5e820579` against frozen spec `notes/126-opening-checkpoint-12b2b-plan.md`
  and `animated_objects.asm` / `intro_yellow.asm`. Spike verification passes; native oracle reproduces 37
  streams / 5946600 instructions / 433080 stores / 2719 returns; seven boundary histories match; full gates
  pass (typecheck/build/ROM 7025/7025 / no-ROM 6657/368 / bundle SHA256 `8aacb584...`). Frozen I1–I9 detected
  at exact counts (41/37/57/4/1/34/34/4/3). Independent mutation: removed Y store marker in OAM entry loop
  (preserving instruction cost) — detected 56 failures in new tests, distinct from I3 (all stores), restores
  source. No production caller, no generated/snapshot/bundle change. **PASS** — 12b2b closed; queues 12b2c
  planning. O-59 and 07b/08b reviews remain open.

### 2026-11-19 (checkpoint-12b2b review handoff) — Codex

- User returns Grok's implementation report for `5e820579`. Read the commit/report; frozen spike verification
  passes and the old test diff is census/comment only. Saved `notes/126-opening-checkpoint-12b2b/reviewer-prompt.md`
  for Nemotron to independently check specification, ASM, code, native oracles, full gates and a new mutation.
  No independent review or test rerun claimed here. Queue remains Nemotron's review, then 12b2c planning.

### 2026-11-19 (opening checkpoint-12b2b planning) — Codex

- User assigns planning to Codex, Grok implementation, then Nemotron review after Grok reports. Note 126 freezes
  instruction-boundary timing (#158); the visible movie remains 12b2c. Native 5946600 instructions/433080 stores;
  seven entry/input histories. Spike 7025; no-ROM 6657/368, 287 files; nine faults detected. Patch round-trip and
  202 focused cases passed; source restored, live baseline remains 6965. No play-test or independent review claimed.
  Next: Grok applies note 126 §5; return his report for Nemotron's prompt. O-59 and 07b/08b reviews stay open.

### 2026-11-19 (opening checkpoint-12b2b implemented) — Grok

- Applied note 126's frozen four-path patch on `a79cb7dd`. Native instruction oracle: 37 streams / 5946600
  instructions / 433080 stores / 2719 returns. Seven boundary histories match. Gates: ROM 7025/7025; no-ROM
  6657/368, 287 files; bundle unchanged. I1–I9 match 41/37/57/4/1/34/34/4/3 and were restored. No caller, no
  generated or snapshot change, no play-test. Nemotron reviews (note 126 §6). 12b2c stays unplanned. O-59 and
  the 07b/08b reviews stay open.

### 2026-11-19 (context and codebase orientation) — Codex

- Read the entry point, live handoff, project/architecture/workflow context, roadmap and latest decisions;
  inspected engine dispatch, runtime data/configuration, and opening-movie foundations. User requested reading only:
  no checkpoint claimed, implementation changed or tests run. 12b2b planning remains unstarted; O-59 and the
  separate 07b/08b reviews remain open. Recorded test counts remain the prior reviewed baseline.

### 2026-11-18 (end-of-day context handoff) — Codex

- User confirms Nemotron's 12b2a PASS (`63e85c8e`, implementation `f7bd3f4c`) and stops for today. All context
  summaries reconciled; previous logs archived verbatim. Baseline 6965; no-ROM 6597/368, 286 files; bundle unchanged.
  Next session: plan 12b2b; no brief/code exists yet. No play-test for 12b2a. O-59 and 07b/08b reviews stay open.
  Documentation-only closeout: no new implementation, test run or independent review claimed.

### 2026-11-18 (opening checkpoint-12b2a implemented) — Grok

- Applied note 125's frozen patch on `42b2d337`. The native timing oracle matched §4. Gates match §4
  (ROM 6965/6965, no-ROM 6597 / 368, unchanged `index-DSqCF7ZE.js`). D1–D10 match the frozen counts. No generated
  file or snapshot changed. Nemotron reviews. 12b2b was not started. O-59 stays open. No play-test.

### 2026-11-18 (opening checkpoint-12b2a review passed) — Nemotron

- Re-ran verify-files.py spike (PASS), native timing oracle (PASS 37 streams / 433080 stores / 2719 returns;
  36 old traces + 111-store kick prefix match), run-gates.py --prefix review- (all gates match §4:
  typecheck/build exit 0, ROM 6965/6965, no-ROM 6597/368, bundle name/size/hash exact), run-mutations.py
  --prefix review- (D1–D10 at frozen counts 43/2/8/4/36/10/14/2/2/4). Added independent mutation REVIEW-XFLIP
  (omit X-flip branch cost in frame store loop): detected 2 AssertionError failures in
  intro_object_timing.test.ts, restored. Non-equivalent to D2 (Y-flip) — targets X-flip specifically.
  No runtime caller, no generated/snapshot/bundle changes, bundle identical to 12b1. PASS. 12b2a closes;
  queue → 12b2b planning.

### 2026-11-18 (opening checkpoint-12b2a planned) — Codex

- Note 125, #157 splits timing lookahead from visible composition. Native 37 streams / 433080 stores / 2719
  returns match, retaining old traces and movie-prefix check. Spike gates 6965; no-ROM 6597/368; D1–D10 detected.
  Source restored, patch round-trip verified, assets/snapshots/bundle unchanged. Grok implements; Nemotron reviews.
  No game caller or play-test; queue after review is 12b2b planning. O-59 and 07b/08b obligations unchanged.


### 2026-11-18 (opening checkpoint-12a review passed) — Nemotron

- Re-ran verify-files.py spike (PASS), native counted-audio oracle (PASS 1/5/8/255/256/5 calls for
  1/5/8/255/0/261; BC/HL preserved, six-wrapper=6), run-gates.py --prefix review- (all gates match §4:
  typecheck/build exit 0, ROM 6876/6876, no-ROM 6508/368, bundle name/size/hash exact), run-mutations.py
  --prefix review- (B1–B10 at frozen counts 1/10/7/7/3/1/3/1/1/1). Added independent mutation REVIEW-CMASK
  (omit byte mask on count, so 261 executes 261 passes): detected 1 AssertionError in counted_music.test.ts,
  restored. Non-equivalent to B2 (extra pass) — this targets the zero-byte decrement behavior. No runtime
  imports, no generated/snapshot changes, bundle identical to 12a implementation. PASS. 12a closes; queue →
  12b planning.

### 2026-11-18 (opening checkpoint-12a planned) — Codex

- Split 12 (#155, note 123): 12a counted audio and unused assets; 12b visible movie with interrupted OAM writes.
  Native trace and reversed X/Y comment preserved. Spike gates passed (6876; 6508 / 368), B1–B10 detected;
  patch round-trip verified, source restored. Grok implements §5, Nemotron reviews §6; no 12a play-test.
  Live baseline stays at 11. Oldest session entries archived verbatim to HISTORY to keep STATUS below 40 KB.

### 2026-11-18 (opening checkpoint-11 implemented) — Grok

- Applied note 122's frozen patch on `eabe989e`. The native oracle matched the fixture. Gates match §4
  (ROM 6857/6857, no-ROM 6489 / 368, unchanged `index-CF9sQgdB.js`). A1–A12 match the frozen counts. No generated
  file or snapshot changed. Review is unassigned. 07b and 08b reviews remain owed. No play-test.

### 2026-11-18 (opening checkpoint-11 review passed) — Nemotron

- Re-ran verify-files.py spike (PASS), native oracle (PASS 36 traces, 1280 sine calls),
  run-gates.py --prefix review- (all gates match §4: typecheck/build exit 0, ROM 6857/6857, no-ROM 6489/368,
  bundle name/size/hash exact), run-mutations.py --prefix review- (A1–A12 at frozen counts 38/3/2/3/5/9/8/2/39/6/1/5).
  Added independent mutation REVIEW-YFLIP (omit Y-flip +8 correction in frame decode): detected 2 AssertionError
  failures, restored. Non-equivalent to A1–A12 (A8 tests X-flip +8; this targets Y-flip). No witness test needed.
  No runtime imports, no generated/snapshot changes, bundle identical to checkpoint-10. PASS.
  Checkpoint-11 closes; queue → checkpoint-12 planning.

### 2026-11-18 (opening checkpoint-11 planned) — Codex

- Note 122: pure object engine, native-cartridge oracle, frozen three-file patch and Grok's brief. Spike gates
  passed (6857; 6489 / 368), A1–A12 detected; all 980 generated files and 24 snapshots unchanged. Patch round-trip,
  oracle replay and 53 cases passed; source restored. Live baseline stays at 10. Grok implements next; 07b/08b owed.
  Archived the oldest checkpoint-09 and checkpoint-10 planning entries verbatim to HISTORY (STATUS <40 KB).

### 2026-11-18 (opening checkpoint-10 implemented) — Grok

- Applied note 121's frozen patch on `e5370ac9`. Setup wrote 219 JSON, 536 PNGs and 6 tilemaps. Gates match §4
  (ROM 6804/6804, no-ROM 6436 / 368, unchanged `index-CF9sQgdB.js`). D1–D8 match the frozen counts. Eight new
  generated files; 972 prior files unchanged. Review is unassigned. 07b and 08b reviews remain owed. No play-test.

### 2026-11-18 (opening checkpoint-10 review passed) — Nemotron

- Re-ran verify-files.py spike (PASS), check-generated.py (PASS 8 new, 972 unchanged), setup (no generated diff),
  run-gates.py --prefix review- (all gates match §4: typecheck/build exit 0, ROM 6804/6804, no-ROM 6436/368,
  bundle name/size/hash exact), run-mutations.py --prefix review- (D1–D8 at frozen counts). Added independent
  mutation REVIEW-CLOUD-SWAP (swap two cloud frames in graphics extractor): detected 1 AssertionError, restored.
  No snapshot changes, no runtime imports/preloads, no generated-file drift. Implementation matches frozen patch
  and ASM; data only, no play-test. PASS. Checkpoint-10 closes; queue → checkpoint-11 planning.

### 2026-11-18 (opening checkpoint-10 planned) — Codex

- Note 121: movie data, frozen patch, exact gates and D1–D8; eight generated additions, all 972 old files unchanged.
  Sequential spike gates passed (6804; 6436 / 368); patch re-application/setup matched hashes; source restored.
  Grok implements §5 next; live baseline unchanged; 07b/08b reviews owed. Planning commit contains docs/artifacts only.

### 2026-11-18 (opening checkpoint-09 closed) — Claude

- Recorded the user's play-test pass after Grok's PASS (`043314e5`): note 120 §11, DECISIONS #152 dated, CLAUDE.md,
  PROJECT.md and the queue. Part 2 is complete; Claude plans 10 (the movie's data) next. 08b and 07b reviews owed.

### 2026-11-18 (opening checkpoint-09 review passed) — Grok

- PASS on `4a316c7a` (note 120 §10). The fourteen-file diff matches `01-spike.diff`. Review gates match §6.2
  (ROM 6756/6756, no-ROM 6393 / 363, `index-CF9sQgdB.js`). W1–W18 match §6.3. `star-frames.mjs` at 1,200, 15,000,
  and presses 330/365/400 matches `star-ticks.txt`. The second flash at 9 frames failed 23 of 116 and was
  restored. Queue: the user's play-test. The 09 planning session entry moved verbatim to HISTORY (STATUS was 40,040 bytes). 08b and 07b reviews still owed. Checkpoint 10 was not started.


### 2026-11-18 (opening checkpoint-09 implemented; review next) - Codex

- Applied note 120's frozen fourteen-file patch after base/artifact hashes and ASM checks. Gates match section 6.2
  (ROM 6756/6756, no-ROM 6393 / 363, exact bundle); W1-W18 match section 6.3. Source reverified byte for byte.
  Section 9 and impl- logs record the results. Next: Grok reviews 09, then the user's play-test. 08b/07b reviews owed.

### Archived from STATUS's *Current phase* (2026-11-18, Claude)

**A5 closed** 2026-11-07 (note 87 §27). **V3 closed** 2026-11-08 (note 88 §48). **V4 closed** 2026-11-10 (note89 §21), after all four code reviews and the user's Route 3 and cave play-tests. V5a–V5e are complete and user-verified (note 95 §24). V5f checkpoint-01 is user-verified (note 96 §12, #124). Checkpoint-02 is user-verified (note 97 §11). Checkpoint-03a is closed and user-verified (note 98 §11, #126). Checkpoints 03b and 03c are user-verified (notes 99 §11, 100 §11); **V5f closed 2026-11-15**. V5g1 checkpoint-01 is reviewed (note 101 §9). The battle-prompt checkpoint is user-verified (note 102 §11). V5g1 checkpoint-02 is user-verified (note 103 §11). Checkpoint-03 is user-verified (note 104 §11); V5g1 is complete. V5g2 is user-verified (note 105 §11). V5g3 checkpoint-01 is user-verified (note 106 §11). Checkpoint-02 is reviewed and closed (note 107 §9). Checkpoint-03 is user-verified (note 108 §11). Checkpoint-04, the last, is planned (note 109). Earlier detail is in `HISTORY.md`.

### 2026-11-18 (opening checkpoint-09 planned and briefed) — Claude

- Note 120 (DECISIONS #152): traced the rest of `PlayShootingStar` and `AnimateShootingStar`; measured them on the
  cartridge's code (`star-frames.mjs`: rJOYP, per-frame OAM and palettes, twelve runs); spiked, froze `01-spike.diff`
  (14 files), re-applied and re-ran: ROM 6756/6756, no-ROM 6393 / 363, 280 files, W1–W18 all killed; the port's frames
  digest equals the cartridge's in all seven runs. Browser check muted on 5187. Patch reversed; the tree is at base.
  The user checked 08b on the dev server (note 119 §11). Codex implements 09 next.

### 2026-11-18 (opening checkpoint-08b implemented; review next) — Codex

- Applied note 119's frozen patch after base/artifact hashes and ASM checks. Gates match §6.2 (ROM 6738/6738,
  no-ROM 6378 / 360, 280 files, exact bundle); V1–V14 match §6.3. Source reverified; §9 and impl- logs record it.
  No generated-file or snapshot changes. Next: Grok reviews 08b; the user's play-test follows. 07b review still owed.

### 2026-11-18 (opening checkpoint-08b planned and briefed) — Claude

- Note 119 (DECISIONS #151): traced `PlayShootingStar` to its second `ClearScreen`; measured it on the cartridge's code
  (`copyright-frames.mjs`: STAT and VDMA added to 08a's clock); spiked, froze `01-spike.diff` (10 files, 2 new),
  re-applied and re-ran: ROM 6738/6738, no-ROM 6378 / 360, 280 files, V1–V14 all killed. Browser check muted on 5186.
  Patch reversed; the tree is at base. Codex implements next.

### 2026-11-18 (opening checkpoint-08a closed; 08b planning is next) — Claude

- Recorded the user's 08a play-test (note 118 §11, DECISIONS #150) after Grok's PASS (`af16806e`). Context files
  set for handoff: the queue's top is 08b planning (Claude); 07b's review (Grok) is still owed. No code changed.

### 2026-11-18 (opening checkpoint-08a reviewed PASS; the user's play-test is next) — Grok

- PASS on Codex's `09ef6e8f` (note 118 §10). The six-file diff matches `01-spike.diff`. Gates and U1-U11 match §6.2
  and §6.3. `boot-frames.mjs` matches both JSON records, including `--tail`; two other start offsets keep 51 frames
  and PlayIntro 3,002 cycles after the last. `StopAllSounds` at Init's first step failed 3 of 39 and was restored.
  No play-test was run. 08b was not started. 07b's review is still owed.

### 2026-11-18 (opening checkpoint-08a implemented; review next) - Codex

- Applied the frozen patch (six files, two new), verified source/artifact hashes, ran all gates and U1-U11.
  All match note 118 sections 6.2-6.3 (6731 ROM; 6374 / 357 no-ROM; expected bundle); mutations restored. Required
  docs and section 9 report complete. No generated-file or snapshot change. Next: Grok review, then user's play-test.

### 2026-11-17 (07b play-tested; opening checkpoint-08a planned and briefed) — Claude

- Recorded 07b's play-test (note 117 §11; review owed). Measured the boot path on the cartridge's code (note 118 §2.2),
  split 08 (DECISIONS #150), spiked 08a (6 files, two new; U1–U11), froze it, restored the source. Muted browser check
  passed. Next: Grok reviews 07b; Codex implements 08a.

### 2026-11-17 (opening checkpoint-07b implemented; review next) - Codex

- Applied the frozen patch (11 files, two new), verified source/artifact hashes, ran the four gates and T1-T17.
  All match note 117 sections 6.2-6.3 (6727 ROM; 6370 / 357 no-ROM; expected bundle); mutations restored. Report in
  section 9 and required docs updated. No generated-file or snapshot change. Next: Grok review, then user's play-test.

### 2026-11-17 (opening checkpoint-07b planned and briefed) — Claude

- 07a recorded closed. Spiked the dialogue on the real tree (11 files, two new; T1–T17), froze
  `notes/117-opening-checkpoint-07b/`, restored the source. The Chrome extension was not connected, so no browser
  check; main's real-tick cases cover NO and YES. DECISIONS #149. Next: Codex implements 07b.

### 2026-11-17 (opening checkpoint-07a reviewed PASS; 07b planning is next) — Grok

- PASS on Codex's `665ec681` (note 116 §10). The three-file source diff matches `01-spike.diff`; the generated diff is
  the two `text_programs.json` files. Gates and D1-D3 match §6.2 and §6.3. `clear-sram-frames.mjs` matched the frozen
  JSON. One letter in the child's text failed 6 of 78 and was restored. Finding for 07b: held A or B is one frame a
  letter. No play-test. 07b was not started.

### 2026-11-17 (opening checkpoint-07a implemented; review next) - Codex

- Applied the frozen patch, ran setup, verified source/artifact hashes and exactly two generated files. Gates match
  note 116 section 6.2 (6717 ROM; 6360 / 357 no-ROM; unchanged bundle); D1-D3 match 6/4/6 failures of 78 and are restored.
  Report in note 116 section 9; required docs updated after the user's authorization. Next: Grok review, no play-test.

### 2026-11-17 (opening checkpoint-07a planned and briefed) — Claude

- Traced all of `DoClearSaveDialogue` (note 116 §2); its text was never extracted, so 07 splits (DECISIONS #148). 07a
  spiked (3 files, D1–D3), frozen, source and data restored. Measured YES's `ClearAllSRAMBanks`: `Init` 12 or 13
  frames after the menu closes. Next: Codex implements 07a.

### 2026-11-17 (opening checkpoint-06 closed; checkpoint-07 is next) — Claude

- The user's play-test passed (note 115 §11, DECISIONS #147 closed). Codex's §9 recorded from its `impl-` logs; the
  step-6 docs (CLAUDE.md, ARCHITECTURE, CONVENTIONS, PROJECT, menus ARCHITECTURE) brought to 6716 / 6359. Next: plan 07.

### 2026-11-17 (opening checkpoint-06 reviewed; the user's play-test is next) — Grok

- PASS on Codex's `db49b805` (note 115 §10). The game diff matches `01-spike.diff`; gates and R1–R23 match §6.2 and
  §6.3. `validate-sm83.mjs` passed all 9 checks and `handler-bound.mjs` matched `handler-bound.json`. Dropping the
  exit's ClearScreen delay failed 4 of 34 and was restored; no witness. Queue is the user's play-test. Checkpoint-07
  was not started.

### 2026-11-17 (opening checkpoint-06 planned and briefed) — Claude

- Traced the title's loop, exit, idle reset and the main menu's B; spiked them on the real tree (8 files, R1–R23),
  froze `notes/115-opening-checkpoint-06/`, restored the source. Measured the VBlank handler before each clip by
  running the cartridge's own code in a development-time SM83 interpreter (§2.5): exact on the boot path, a
  one-frame departure at 6.3 % / 0.03 % of song positions elsewhere (O-59). DECISIONS #147. Next: Codex implements.

### 2026-11-17 (opening checkpoint-05 reviewed; the user's play-test is next) — Grok

- PASS on Codex's `c8de03ec` (note 114 §10). The game diff matches `01-spike.diff`; gates and Q1–Q20 match §6.2
  and §6.3. An independent mutation (copyright row at column 3) failed 2 of 48 and was restored; no witness.
  §2.3's 4 dark frames and §2.4's 46 frozen frames agree with the ASM. Queue is the user's play-test. Checkpoint-06
  was not started.

### 2026-11-17 (opening checkpoint-05 implemented; review next) — Codex

- Applied note 114's frozen patch; base/artifact/source hashes pass, including source restoration after Q1-Q20.
  Typecheck/build pass; ROM 6706/6706; no-ROM 6349 / 357, 277 files. Bundle name/size/hash and every mutation
  match the plan exactly (`impl-` logs, section 9). No generated or snapshot changes; no browser opened.
  Next: Grok's review (section 8), then the user's play-test. Checkpoint-06 not started.

### 2026-11-17 (opening checkpoint-05 planned and frozen) — Claude

- Traced `title.asm`/`title_yellow.asm` frame by frame; new opening screen model and scanout; the build, the bounce,
  the two Audio 3 sounds, clip 1 and the blink. Found: the logo is 115 tiles (the PNG's padded 128 striped the
  background); the LCD-off span is 4 dark frames; clip 1's handler bound ≈ 2,830 cycles, so 46 frozen frames.
  Spike frozen in note 114 (gates, Q1–Q20 twice, browser check on port 5181); source restored. Next: Codex (§7).

### 2026-11-17 (opening checkpoint-04 closed; checkpoint-05 is next) — Claude

- Grok's PASS (`9a59c1ea`, on Codex's `3af5eb0d`) recorded; the user heard `_playPikachuClip(1)` and `(11)` on
  127.0.0.1:5173 (note 113 §11). The user hears a little crackle; part is the 1-bit format, part is likely the
  synthesizer's nearest-sample resampling (backlog, audio fidelity). `refs/` refreshed (gen1recomp +39, engine +6,
  pret unchanged). The user keeps the frozen-patch workflow. Next: plan checkpoint-05 (*In progress*).

### 2026-11-17 (opening checkpoint-04 reviewed; listening test next) — Grok

- Independent review of `3af5eb0d` passed (note 113 §10). Spike matches; gates and P1–P22 match §6.2 and §6.3.
  `samplePcm` reading after it advances failed 8 of 53, AssertionError only, and was restored. No witness.
  §2.3 agreed. §2.4 stays open: the di-to-ei window is 632 cycles longer than the table, and the handler is
  uncounted (backlog). Queue is the user's listening test. Checkpoint-05 not started. Nothing pushed.

### 2026-11-17 (opening checkpoint-04 implemented; review next) — Codex

- Applied note 113's frozen twelve-file patch (six new); base/artifact and applied-source hashes passed.
  Typecheck/build passed; ROM 6669/6669; no-ROM 6317 / 352, 273 files; bundle `index-DLR1tJU_.js`,
  679,031 bytes, SHA256 matches §6.2. P1–P22 match §6.3 exactly, AssertionError only; source restored.
  No generated-file/snapshot change, setup run, game caller or preload. Report/logs: note 113 §9.
  Next: Grok reviews §8, then the user listens. No review/listening test claimed; checkpoint-05 not started.

### 2026-11-17 (opening checkpoint-04 briefed and spiked) — Claude

- Traced `PlayPikachuSoundClip` end to end (note 113 §2): the writes, the 45-cycle rate (now run from pret's source in
  a test), and the freeze: a clip that spans N VBlanks loses N − 1 and has the N-th serviced at `ei`, so the port
  freezes N − 1 ticks (46 for clip 1) and yields once. Spiked twelve files (six new, 33 new cases, one moved),
  froze `notes/113-opening-checkpoint-04/` (patch, hashes, gates, 22 mutations, prompts), restored the source.
  Gates with the patch: 6669/6669; 6317 / 352, 273 files; bundle `index-DLR1tJU_.js`. Open: the clip's start
  offset within its frame (§2.4, backlog). #144. Next: Codex implements.

### 2026-11-16 (handoff: checkpoint-03 closed; checkpoint-04 is next) — Claude

- Grok's PASS for opening checkpoint-03 (`5806d717`, on Codex's `11a3e325`) recorded; the tree is clean at that commit. Checkpoints 01–03 (Part 1's three data checkpoints) are done: 3 sounds, 6 images, 4 clips. Baseline ROM 6636/6636; no-ROM 6284 / 352, 269 files; bundle `index-DsyXtWek.js` 677,382 bytes, unchanged since V5. Nothing is in progress. Next is checkpoint-04 (the PCM player): see *In progress* → restart list for the planner's reading list and process. Roadmap: note 110 §4 (fifteen checkpoints; order and scope settled by DECISIONS #141). Then Pokémon cries, the battle-mechanics audit, A2–A4, Phase B.

### 2026-11-16 (opening checkpoint-03 reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `11a3e325` per note 112 §6. Six source files match the refrozen spike; the game diff excluding the audio architecture doc equals `01-spike.diff`. Eight new JSON files match the ROM length words and played bytes. Setup left `data/` and `static/` unchanged. Both sample paths in `PlayPikachuPCM` count to 45 machine cycles. Gates re-run: typecheck clean; bundle `index-DsyXtWek.js`, 677,382 bytes, SHA256 `7511905f...`; ROM 6636/6636; no-ROM 6284 pass / 352 skip, 269 files. C1–C8 each exit 1, only AssertionError, at 14, 9, 5, 9, 2, 9, 5, 2. **Independent mutation** (sample bits stored least significant first) killed by 9 of 30; source restored. No witness. No play-test. Queue is Claude's checkpoint-04 plan. Note 112 §9.

### 2026-11-16 (opening checkpoint-03 implemented) — Codex

- Applied the corrected frozen patch and extracted four clips and their mirrors. Gates matched note 112 §4: ROM 6636, no-ROM 6284 / 352, unchanged bundle; C1–C8 failed 14/9/5/9/2/9/5/2 as expected. Grok reviews next; no play-test. Note 112 §8.

### 2026-11-16 (opening checkpoint-03 briefed and spiked) — Claude

- Recorded Grok's PASS for checkpoint-02. Traced and spiked checkpoint-03 (note 112): the four clips this slice plays as hex in one JSON file each, a new extractor and test file, patch `5d4b8227…`. pret's WAVs reproduce the ROM bytes exactly. With the patch ROM 6636/6636, no-ROM 6284 / 352, 269 files, bundle unchanged; C1–C8 fail 14/9/5/9/2/9/5/2, AssertionError only. Source restored; `verify-files.py base` passes. Read the sample rate from `PlayPikachuPCM` (45 machine cycles a sample) for checkpoint-04. DECISIONS #143. Next: Codex, then Grok.
- **Codex's stop, resolved the same day:** note 112 §2 said `tools/pcm.c` sets a bit at "`$80` or more"; the tool says `> 0x80`. The WAVs hold only `$00` and `$FF`, so no data changes. The test's comparison and comment are corrected and the patch is refrozen (`2e3fabd3…`); gates and C1–C8 re-run with the same results (note 112 §4.4). Codex restarts at §5 step 1.

### 2026-11-16 (opening checkpoint-02 reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `1676155c` per note 111 §6. Four source files match the spike; the game diff excluding the renderer architecture doc equals `01-spike.diff`. Six new PNGs match pret on their real tiles. Setup left `data/` and `static/` unchanged. Gates re-run: typecheck clean; bundle `index-DsyXtWek.js`, 677,382 bytes, SHA256 `7511905f...`; ROM 6616/6616; no-ROM 6278 pass / 338 skip, 268 files. P1–P7 each exit 1, only AssertionError, at 3, 3, 2, 2, 3, 1, 1. **Independent mutation** (PRESENTS read as 12 tiles) killed by 2 of 181; source restored. No witness. No play-test. Queue is Claude's checkpoint-03 plan. Note 111 §9.

### 2026-11-16 (opening checkpoint-02 implemented) — Codex

- Applied the frozen patch and extracted six PNGs. Gates matched note 111 §4: ROM 6616, no-ROM 6278 / 338, unchanged bundle; P1–P7 failed 3/3/2/2/3/1/1 as expected. Grok reviews next; no play-test. Note 111 §8.

### 2026-11-16 (O-58 answered; opening checkpoint-02 briefed and spiked) — Claude

- Recorded the user's seven answers (DECISIONS #141) and Grok's PASS for checkpoint-01. Traced and spiked checkpoint-02 (note 111): six PNGs by pret's names, four source and test files, patch `41794cc4…`. With the patch ROM 6616/6616, no-ROM 6278 / 338, bundle unchanged; P1–P7 fail 3/3/2/2/3/1/1, AssertionError only. Source restored; `verify-files.py base` passes. Note 110's roadmap gains checkpoint 15; PLAN moves cries out of J2. DECISIONS #142. Next: Codex, then Grok.

### 2026-11-16 (opening checkpoint-01 reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `a7eb4c05` per note 110 §11. Seven source files match the spike; the game diff excluding the audio architecture doc equals `01-spike.diff`. Six new JSON files; setup left `data/` and `static/` unchanged. Gates re-run: typecheck clean; bundle `index-DsyXtWek.js`, 677,382 bytes, SHA256 `7511905f...`; ROM 6607/6607; no-ROM 6278 pass / 329 skip, 268 files. O1–O6 each exit 1, only AssertionError, at 5, 7, 2, 1, 4, 1. **Independent mutation** (`intro_crash` param 50 → 51 in both copies) killed by 2 of 207; files restored. No witness. No play-test. Queue is Claude's checkpoint-02 plan. Note 110 §14.

### 2026-11-16 (opening checkpoint-01 implemented) — Codex

- Applied frozen patch and extracted three Audio 3 sounds and mirrors. Gates matched note 110 §9: ROM 6607, no-ROM 6278 / 329, unchanged bundle; O1–O6 failed 5/7/2/1/4/1 as expected. Review by Grok next; no play-test. Note 110 §13.

### 2026-11-16 (the opening planned; checkpoint-01 briefed and spiked) — Claude

- Read the cartridge's whole opening (`init.asm`, `intro.asm`, `splash.asm`, `intro_yellow.asm`, `animated_objects.asm`, `title.asm`, `title_yellow.asm`, the PCM routines) and today's `title_screen.ts`. Wrote `notes/110-opening-plan.md`: findings, design direction, a fourteen-checkpoint roadmap in four parts, O-58. **Checkpoint-01** (three Audio 3 sounds, data only) is spiked: patch `2885476d…`, six generated files by manifest; with the patch ROM 6607/6607, no-ROM 6278 / 329, bundle unchanged; O1–O6 fail 5/7/2/1/4/1, AssertionError only. Source restored; `verify-files.py base` passes. DECISIONS #140. Docs and the note directory only; no game file changed. Next: an implementer runs note 110 §10; the user answers O-58.

### 2026-11-15 (V5 closed; Phase V done) — Claude

- Grok's V5g3 checkpoint-04 review passed (`4ef50f3`); no play-test by design. Recorded note 109 §10 and DECISIONS #139: V5g3, V5g and **V5 complete, 9 of 36 milestones, Phase V done**. Updated `CLAUDE.md`, `PROJECT.md`, `PLAN.md` and STATUS (header, phase, *Completed*, *In progress*, queue). Docs only. Next: plan the opening and title screen (#69); ask about moving Pokémon cries earlier.

### 2026-11-15 (V5g3 checkpoint-04 reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `92bba368` per note 109 §6. Two source files match the spike; the game diff excluding the audio architecture doc equals `01-spike.diff`. Field `playSFX` falls back to `textSoundId`. Gates re-run: typecheck clean; bundle `index-DsyXtWek.js`, 677,382 bytes, SHA256 `7511905f...`; ROM 6590/6590; no-ROM 6274 pass / 316 skip, 268 files. S1–S2 each exit 1, only AssertionError, exact counts, 35 cases. **Independent mutation** (the fallback only in bank `$08`) killed by 2 cases; source restored. No witness. No play-test. Queue is Claude's V5 close-out. Note 109 §9.

### 2026-11-15 (V5g3 checkpoint-04 implemented; awaiting Grok review) — Codex

- Applied note 109's frozen two-file patch on `c55eb1aa`; base/artifact/applied hashes and exact diff pass; ASM/textbox trace agrees. Typecheck/build pass; `index-DsyXtWek.js`, 677,382 bytes, SHA256 `7511905f...`; ROM 6590/6590 (21.00s), no-ROM 6274 / 316 skipped (21.71s), 268 files. S1–S2 each exit 1 with only AssertionError, exactly 2 and 1 failures of 35; source restored and re-verified before docs. Two new cases, none moved. No preload/data/snapshot change; no setup or play-test. Report: note 109 §8. Next: Grok review, then Claude's V5 close-out.

### 2026-11-15 (V5g3 checkpoint-03 closed; checkpoint-04 traced, spiked and briefed) — Claude

- The user's ledge and Town Map play-test passed; note 108 §11. The user's "checkpoint 5" is checkpoint-04, V5g3's last. Spike (2 files): `playSFX` falls back to `textSoundId`; two facade cases (fetch awaited; waits bounded, since battle drums hold CHAN8). Gates on the applied patch: typecheck clean; `index-DsyXtWek.js`, 677,382 bytes; ROM 6590/6590; no-ROM 6274 / 316 skipped, 268 files; S1–S2 killed. Source restored; live baseline unchanged. DECISIONS #138. Next: Codex implements, Grok reviews; then Claude closes V5.

### 2026-11-15 (V5g3 checkpoint-03 reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `e3bf2b8b` per note 108 §6. Nine source files match the spike, including the new Town Map test; the game diff excluding the two architecture docs equals `01-spike.diff`. The bank probe matches. `armedHop` is cleared each pass and set only when the step is a hop. Gates re-run: typecheck clean; bundle `index-Cwr5Htww.js`, 677,375 bytes, SHA256 `f2323fd0...`; ROM 6588/6588; no-ROM 6272 pass / 316 skip, 268 files. R1–R9 each exit 1, only AssertionError, exact counts, 199 cases. **Independent mutation** (`tink` id `$8D`) killed by 6 cases; source restored. No witness. Queue advanced to the user's play-test (note 108 §7). Checkpoint-04 not started.

### 2026-11-15 (V5g3 checkpoint-03 implemented; awaiting Grok review) — Codex

- Applied note 108's nine-file patch with `--intent-to-add` on `f1be2a42`; new Town Map test included, hashes/exact diff pass; cited ASM and table probe agree. Typecheck/build pass; `index-Cwr5Htww.js`, 677,375 bytes, SHA256 `f2323fd0...`; ROM 6588/6588 (22.60s), no-ROM 6272 / 316 skipped (21.37s), 268 files. R1–R9 each exit 1 with only AssertionError and exact counts (1/1/1/1/3/6/3/1/2 of 199); restored and re-verified before docs. Four moved, seven new. No timing, data or snapshot changes; no setup. Report: note 108 §9. Next: Grok review, then user's play-test; checkpoint-04 not started.

### 2026-11-15 (V5g3 checkpoint-02 closed; checkpoint-03 traced, spiked and briefed) — Claude

- Checkpoint-02 closed on Grok's review (no play-test). Traced `HandleLedges` inside `CollisionCheckOnLand` and `DisplayTownMap`'s input; probed `$A2`/`$8C` in the four banks. Spike (9 files, `town_map.test.ts` new): ids and rows, preloads, the hop's `SFX_LEDGE` on `walk.armedHop`, the Town Map's `SFX_TINK` and input order. 4 moved, 7 new. Gates on the applied patch: typecheck clean; `index-Cwr5Htww.js`, 677,375 bytes; ROM 6588/6588; no-ROM 6272 / 316 skipped, 268 files; R1–R9 killed with the ROM. Source restored; live baseline unchanged. DECISIONS #137. Next: Codex implements, Grok reviews.

### 2026-11-15 (V5g3 checkpoint-02 reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `6040f41f` per note 107 §6. Five source files match the spike; the `game/src` and `game/scripts` diff excluding the audio architecture doc equals `01-spike.diff`. Symbols and both ledge bodies agree. Setup again wrote 211 JSON and changed nothing under `data/` or `static/`. Gates: typecheck clean; bundle unchanged `index-CGp3YZwn.js`, 677,198 bytes; ROM 6581/6581; no-ROM 6265 pass / 316 skip, 267 files. Q1–Q6 each exit 1, only AssertionError, exact counts. **Independent mutation** (`ledge` added to the preload) killed by 2 cases; source restored. No witness. No play-test. Queue is checkpoint-03 planning (note 107 §7). Note 107 §9.

### 2026-11-15 (V5g3 checkpoint-02 implemented; awaiting Grok review) — Codex

- Applied note 107's frozen five-file patch on `6fc2f37a`; hashes and exact diff pass. Setup writes only `ledge.json` and its mirror; `PASS 2 generated files` before and after mutations. Typecheck/build pass; bundle unchanged `index-CGp3YZwn.js`, 677,198 bytes, SHA256 `f9e5447a...`. ROM 6581/6581 (21.49s); no-ROM 6265 / 316 skipped (20.81s), 267 files. Q1–Q6 each exit 1 with only AssertionError, failing exactly 5/5/2/1/4/1; files restored and re-verified before docs. Two moved, six new; prior generated files and snapshots unchanged. Report: note 107 §8. Next: Grok review; no play-test.

### 2026-11-15 (V5g3 checkpoint-01 closed; checkpoint-02 traced, spiked and briefed) — Claude

- The user's door-sound play-test passed; note 106 §11. Traced `SFX_Ledge_1` (header, symbols, `ledge_1.asm` against `ledge_3.asm`); both setup lists already named `ledge`. Spike: one `SFX_HEADERS` row plus tests (5 files); setup writes 2 files (`PASS 2 generated files`). 2 moved, 6 new. Gates on the applied patch: typecheck clean; bundle unchanged `index-CGp3YZwn.js`; ROM 6581/6581; no-ROM 6265 / 316 skipped, 267 files; Q1–Q6 killed with the ROM. Source and data restored; live baseline unchanged. DECISIONS #136. Next: Codex implements, Grok reviews; no play-test.

### 2026-11-15 (V5g3 checkpoint-01 reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `5657e8d` per note 106 §7. Six source files match the spike, including both new files; the game diff excluding the overworld architecture doc equals `01-spike.diff`. The warp probe matches `door-sound-probe.txt`. Hand check: Red's house stairs are `$0C` and Diglett's Cave's ladder is `$0A`, both `go_outside`. Gates re-run: typecheck clean; bundle `index-CGp3YZwn.js`, 677,198 bytes, SHA256 `f9e5447a...`; ROM 6575/6575; no-ROM 6263 pass / 312 skip, 267 files. H1–H5 each exit 1, only AssertionError, exact counts, 109 cases. **Independent mutation** (the tile one step to the right) killed by 1 case; source restored. No witness. Queue advanced to the user's play-test (note 106 §8). Checkpoint-02 not started.

### 2026-11-15 (V5g3 checkpoint-01 implemented; awaiting Grok review) — Codex

- Applied note 106's six-file patch with `--intent-to-add` on `90944d40` (source base `a6a2d28e`); both new files/hashes/exact diff pass; ASM agrees. Probe matches before apply and after using baseline main text for the removed historical set: 83 warps, 19 doors, 18 differences (§9). Typecheck/build pass; `index-CGp3YZwn.js`, 677,198 bytes, SHA256 `f9e5447a...`; ROM 6575/6575 (19.05s), no-ROM 6263 / 312 skipped (19.60s), 267 files. H1–H5 each exit 1, only AssertionError, exact counts (109 cases); source restored and re-verified before docs. Two moved, six new; map.ts, data and snapshots unchanged; no setup. Next: Grok review, then user play-test; 02–04 not started.

### 2026-11-15 (V5g2 closed; V5g3 inventoried, split, checkpoint-01 spiked and briefed) — Claude

- The user's V5g2 play-test passed; note 105 §11. Inventoried every field `PlaySound` against the port (note 106 §1): four gaps reachable today, split 01–04; `SFX_SWAP` → J2; caught-mon closed. Probed every warp's tile (83 warps, 19 doors, 18 wrong today). Spike (6 files, 2 new): `mapChangeSound`, main's warp case, `OUTDOOR_MAPS` removed, the `mainTest` seam, two source tests moved to `map.ts`'s set. Gates on the applied patch: typecheck clean; `index-CGp3YZwn.js`, 677,198 bytes; ROM 6575/6575; no-ROM 6263 / 312 skipped, 267 files; H1–H5 killed. Source restored; live baseline unchanged. DECISIONS #135. Next: Codex implements, Grok reviews.

### 2026-11-15 (V5g2 reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `42a7750` per note 105 §7. Six source files match the spike, including new `sfx_priority.ts`; the game diff excluding the audio architecture doc equals `01-spike.diff`. Cited ASM agrees. Gates re-run: typecheck clean; bundle `index-BOY400QZ.js`, 677,420 bytes, SHA256 `e2cb3779...`; ROM 6569/6569; no-ROM 6257 pass / 312 skip, 266 files. G1–G9 each exit 1, only AssertionError, exact counts, 74 cases. **Independent mutation** (CHAN8 refuses id `$14`) killed by 1 case; source restored. No witness. Queue advanced to the user's play-test (note 105 §8). V5g3 not started.

### 2026-11-15 (V5g2 implemented; awaiting Grok review) — Codex

- Applied note 105's six-file patch with `--intent-to-add` on `2b78736` (source base `c409623`); new `sfx_priority.ts` and five existing hashes/exact diff pass; cited ASM agrees. Typecheck/build pass; `index-BOY400QZ.js`, 677,420 bytes, SHA256 `e2cb3779...`; ROM 6569/6569 (20.19s), no-ROM 6257 / 312 skipped (20.36s), 266 files. G1–G9 each exit 1, only AssertionError, exact expected counts (74 cases); source restored and re-verified before docs. Three moved, eight new; player, battle owner/alarm, callers, data and snapshots unchanged. No setup. Report: note 105 §9. Next: Grok review, then user play-test; V5g3 not started.

### 2026-11-15 (V5g1 closed; V5g2 traced, spiked and briefed) — Claude

- The user's checkpoint-03 play-test passed; note 104 §11; **V5g1 complete**. Answered the stats-screen cry question (J2, #45; offered earlier, not placed). Traced `Audio1_PlaySound`'s walk, `InitSFXVariables`, `CollisionCheckOnLand`; found the battle's half done in A5c3. Spike (6 files, `sfx_priority.ts` new): the shared rule, the field's activity-gated id record and walk, `installSfx`, `isSfxPlaying(name)` by channel. 3 moved, 8 new. Gates on the applied patch: typecheck clean; `index-BOY400QZ.js`, 677,420 bytes; ROM 6569/6569; no-ROM 6257 / 312 skipped, 266 files; G1–G9 killed. Source restored; `--intent-to-add` re-apply byte-identical; live baseline unchanged. DECISIONS #134. Next: Codex implements, Grok reviews.

### 2026-11-15 (V5g1 checkpoint-03 reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `2196e9f` per note 104 §7. Twelve source files match the spike; the game diff excluding the two architecture docs equals `01-spike.diff`. The text-id probe matches `text-ids-probe.txt` and `SFX_FILES`. Gates re-run: typecheck clean; bundle `index-BWjX7qZV.js`, 676,977 bytes, SHA256 `857c5ffd...`; ROM 6561/6561; no-ROM 6249 pass / 312 skip, 266 files. D1–D8 match §5.4, including D2's snapshot Error; no snapshot written. **Independent mutation** (`caught_mon` always reads bank `$08`) killed by 1 case; source restored. No witness. Queue advanced to the user's play-test (note 104 §8). V5g2 not started.

### 2026-11-15 (V5g1 checkpoint-03 implemented; awaiting Grok review) — Codex

- Applied note 104's twelve-file patch on `965f776f` (source base `eaaf534a`); hashes/exact diff pass; ASM/probe agree. Typecheck/build pass; `index-BWjX7qZV.js`, 676,977 bytes, SHA256 `857c5ffd...`; ROM 6561/6561 (20.04s), no-ROM 6249 / 312 skipped (26.87s), 266 files. D1–D8 with ROM fail exactly 1,5,6,1,3,3,1,8 of 176 cases; only D2 has Error beside AssertionError. Source restored and re-verified; no snapshot change. Two retired, three moved, three new; no preload/data/extraction change or setup. Report: note 104 §9. Next: Grok review, then short user play-test; V5g1 remains open.

### 2026-11-15 (V5g1 checkpoint-02 play-tested and closed; checkpoint-03 traced, spiked and briefed) — Claude

- The user's SAVE play-test passed; note 103 §11. Traced `TextCommand_SOUND` / `TextCommandSounds` and probed `$98`, `$9a` in the four banks (note 104 §2): `$98` has a file only in `$08`. Spike (12 files): `TEXT_SOUND_IDS` + `textSoundId`, one `SFX_FILES` row, the battle text owner on the table; `resolveTextSound`, `textSoundPort`, `BATTLE_TEXT_SOUND_IDS` retired; a `textSoundFile` test helper for four mocks. 2 retired, 3 moved, 3 new. Gates on the applied patch: typecheck clean; `index-BWjX7qZV.js`, 676,977 bytes; ROM 6561/6561; no-ROM 6249 / 312 skipped, 266 files; D1–D8 killed with the ROM (D2 also trips the Route 1 snapshot, reported as `Error`; no `.snap` written). Source restored; live baseline unchanged. DECISIONS #133. Next: Codex Sol implements, Grok reviews.

### 2026-11-15 (V5g1 checkpoint-02 reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `ccee136` per note 103 §7. Nine source files match the spike; the game diff excluding the audio architecture doc equals `01-spike.diff`. The ROM probe matches `field-table-probe.txt` and `SFX_FILES`. Gates re-run: typecheck clean; bundle `index-CEHrt2N6.js`, 677,054 bytes, SHA256 `50ef1012...`; ROM 6560/6560; no-ROM 6248 pass / 312 skip, 266 files. C1–C11 each exit 1, only AssertionError, exact counts, 198 cases. **Independent mutation** (`save_3` dropped from the preload) killed by 3 cases; source restored. No witness. Queue advanced to the user's SAVE play-test (note 103 §8). Checkpoint-03 not started.

### 2026-11-15 (V5g1 checkpoint-02 implemented; awaiting Grok review) — Codex

- Applied note 103's nine-file patch on `338c80c` (source base `c0235f3`); hashes/exact diff pass; cited ASM and recorded ROM probe agree. Typecheck/build pass; `index-CEHrt2N6.js`, 677,054 bytes, SHA256 `50ef1012...`; ROM 6560/6560 (19.01s), no-ROM 6248 / 312 skipped (19.57s), 266 files. C1–C11 with ROM each exit 1, only AssertionError, exact expected counts (198 cases); source restored and re-verified before docs. Four cases moved, eight new. No battle/data/snapshot change or setup. Report: note 103 §9. Next: Grok review, then user play-test; checkpoint-03 not started.

### 2026-11-15 (battle prompt play-tested and closed; V5g1 checkpoint-02 traced, spiked and briefed) — Claude

- Ran the dev server; the user's play-test passed ("itdoes work", the two-line prompt after "Use next POKéMON?"); note 102 §11. Traced `DetermineAudioFunction` (Audio 4 default) and probed every `SFX_IDS` id in the four banks against the committed files (note 103 §2). Spike (9 files): `SFX_FILES`, `sfxNameForSound(id, bank)`, warn-once for an unmapped pair, the `_3` preloads. 4 cases moved, 8 new. Gates on the patch: typecheck clean; `index-CEHrt2N6.js`, 677,054 bytes; ROM 6560/6560; no-ROM 6248 / 312 skipped, 266 files; C1–C11 killed with the ROM. Source restored, re-applied byte-identical, restored; live baseline unchanged. DECISIONS #132. Next: Codex implements, Grok reviews.

### 2026-11-15 (Battle-prompt checkpoint reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `6f64d23` per note 102 §7. Nine source files match the spike hashes; the game diff excluding the three architecture docs equals `01-spike.diff`. Cited ASM agrees: menu type 0 and 2, no extra frames for the second line. Gates re-run: typecheck clean; bundle `index-ClbqleTz.js`, 675,952 bytes, SHA256 `c4203d8e...`; ROM 6552/6552; no-ROM 6241 pass / 311 skip, 266 files. B1–B13 each exit 1, only AssertionError, exact counts. **Independent mutation** (GoBack prints with letter delay) killed by 4 cases; source restored. No witness. Queue advanced to the user's play-test (note 102 §8). V5g1 checkpoint-02 not started. Two oldest session entries moved verbatim to HISTORY.

### 2026-11-15 (Battle-prompt checkpoint implemented; awaiting Grok review) — Codex

- Applied note 102's nine-file patch on `fbc1abf` (source base `d102526`); hashes/exact diff pass; cited ASM and symbols agree. Typecheck/build pass; `index-ClbqleTz.js`, 675,952 bytes, SHA256 `c4203d8e...`; ROM 6552/6552 (21.39s), no-ROM 6241 / 311 skipped (20.30s), 266 files. B1–B13 each exit 1, only AssertionError, exact expected counts; source restored and re-verified before docs. One case moved, five new; timing/data/audio/snapshots unchanged, no setup. Report: note 102 §9. Next: Grok review, then user play-test. V5g1 checkpoint-02 not started.

### 2026-11-15 (battle chooser's prompt traced, spiked and briefed) — Claude

- Traced `.printMessage`'s `PartyMenuMessagePointers[wPartyMenuTypeOrMessageID]`, the three battle hosts (`core.asm:1126, 1427, 2419, 2438`) and the no-delay second line. Spike (9 files): `PartyMenu` takes the menu type at `openBattleChoice` / `goBackToChoice`; `chooseParty` reads `$D07C`; PKMN writes 0 via a new `A` binding; `show()` resets. 1 case moved, 5 new. Gates on the patch: typecheck clean; `index-ClbqleTz.js`, 675,952 bytes; ROM 6552/6552; no-ROM 6241 / 311 skipped, 266 files; B1–B13 killed, AssertionError only. Source restored, patch re-applied byte-identical and restored again; live baseline unchanged. Note 102, DECISIONS #131. Next: Codex implements, Grok reviews. Two oldest session entries moved verbatim to HISTORY.

### 2026-11-15 (V5g1 checkpoint-01 reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `9f02464` per note 101 §6. Seven source files match the spike; the `game/src` and `game/scripts` diff excluding the audio architecture doc equals `01-spike.diff`. Symbols and the three `_3.asm` bodies agree. Setup again wrote 210 JSON and changed nothing under `data/` or `static/`. Gates: typecheck clean; bundle unchanged `index-CG0XzLJc.js`, 675,542 bytes; ROM 6547/6547; no-ROM 6236 pass / 311 skip, 266 files. P1–P9 each exit 1, only AssertionError, exact counts. **Independent mutation** (the two PC header addresses swapped) killed by 9 cases; source restored. No witness. No play-test. Queue is the battle-prompt plan (#130), then checkpoint-02. Note 101 §9.

### 2026-11-15 (V5g1 checkpoint-01 implemented; awaiting review) — Codex

- Applied note 101's seven-file patch on `8fb560e`; hashes/exact diff pass; cited ASM and symbols agree. Setup twice: 210 JSON, six new files matching manifest; prior generated files unchanged. Typecheck/build pass; unchanged `index-CG0XzLJc.js`, 675,542 bytes, SHA256 `bb561cac...`; ROM 6547/6547 (18.49s), no-ROM 6236 / 311 skipped (18.79s), 266 files. P1–P9 with ROM each exit 1, only AssertionError, exact expected counts; all source/data restored and verified before docs. Report: note 101 §8. Next: checkpoint-01 review; no play-test, nothing plays the copies yet. Lookup remains checkpoint-02.

### 2026-11-15 (V5f closed; V5g1 traced, split and checkpoint-01 spiked and briefed) — Claude

- The user reported the play-tests ("Both passed": 03b and 03c); recorded in notes 99 §11 and 100 §11; V5f closed, docs only. Traced the SFX lookup (note 101 §2) and probed the ROM: of the extracted sounds only `save`, `turn_on_pc`, `enter_pc` differ in bank `$1f`. Split V5g1 into 01 data, 02 lookup, 03 battle text sound. Spike 01: 7 files plus setup's 6 generated files; 2 cases moved, 21 new. Gates on the patch: typecheck clean; bundle unchanged; ROM 6547/6547; no-ROM 6236 / 311 skipped, 266 files; P1–P9 killed (P6 survived first: the setup script's name list was unpinned; a witness now kills it). Source and data restored; live baseline 6526 / 6228 + 298. DECISIONS #129. Next: checkpoint-01's implementer. Three oldest session entries moved verbatim to HISTORY.

### 2026-11-15 (V5f checkpoint-03c reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `df7df53` per note 100 §7. Nine source files match the spike hashes; the game diff excluding the two architecture docs equals `01-spike.diff`. Cited ASM agrees for START's party, Bill's PC and battle PKMN. Gates re-run: typecheck clean; bundle `index-CG0XzLJc.js`, 675,542 bytes, SHA256 `bb561cac...`; ROM 6526/6526; no-ROM 6228 pass / 298 skip, 266 files. N1–N14 each exit 1, only AssertionError, exact counts. **Independent mutation** (a second `SET_PAL_STATUS_SCREEN` at setup age 19) killed by 7 cases; source restored. No witness. Queue advanced to the user's play-test (note 100 §8). 03b's play-test is still unrecorded. Note 100 §10. V5g not started.

### 2026-11-15 (V5f checkpoint-03c implemented; awaiting review) — Codex

- Applied note 100's nine-file patch on `15189dc9` (source base `42c45e7`); hashes and exact game diff pass; cited ASM agrees. Typecheck/build pass; `index-CG0XzLJc.js`, 675,542 bytes, SHA256 `bb561cac...`; ROM 6526/6526 (22.38s), no-ROM 6228 / 298 skipped (22.73s), 266 files. N1–N14 each exit 1 with only AssertionError and exact expected counts; source restored and re-verified before docs. 43 cases retimed, four new; snapshots/generated files unchanged, no setup. Report: note 100 §9. Next: checkpoint-03c review (the user names the reviewer), then play-test. Neither 03b nor 03c has a recorded play-test; V5f remains open.

### 2026-11-15 (V5f checkpoint-03c traced, spiked and briefed) — Claude

- The user pasted Grok's 03b PASS and asked for 03c; no 03b play-test was reported, so none is recorded. Traced `StatusScreen` against the port (note 100 §2): only `SET_PAL_STATUS_SCREEN`'s two held frames are missing, in three hosts. Spike: 9 files; owner option on the session, `setPalStatusScreen`, `advanceBattleStatusFrame`; read 27 → 29; 43 cases retimed, 4 new, no snapshot change. Gates on the patch: typecheck clean; `index-CG0XzLJc.js`, 675,542 bytes; ROM 6526/6526; no-ROM 6228 / 298 skipped, 266 files; N1–N14 killed. Source restored; live baseline still 6522 / 6224 + 298. DECISIONS #128. Next: Codex implements §6. Three oldest session entries moved verbatim to HISTORY.

### 2026-11-15 (V5f checkpoint-03b reviewed: passed, one independent mutation) — Grok

- Reviewed Codex's `215b638` per note 99 §7. Five source files match the spike hashes; the game diff excluding the two architecture docs equals `01-spike.diff`. Cited ASM agrees for PKMN, faint replacement and SHIFT. Gates re-run: typecheck clean; bundle `index-BSeRWHbH.js`, 675,001 bytes, SHA256 `64a82291...`; ROM 6522/6522; no-ROM 6224 pass / 298 skip, 266 files. M1–M11 each exit 1, only AssertionError, exact counts. **Independent mutation** (a second `SET_PAL_PARTY_MENU` at redraw age 9) killed by 10 cases; source restored. No witness. Queue advanced to the user's play-test (note 99 §8). Note 99 §10. 03c not started.

### 2026-11-15 (V5f checkpoint-03b implemented; awaiting Grok review) — Codex

- Applied note 99's five-file patch on `c22282e`; base/artifact/applied hashes and exact diff passed; cited ASM agrees. Typecheck/build pass; `index-BSeRWHbH.js`, 675,001 bytes, SHA256 `64a82291...`; ROM 6522/6522 (25.80s), no-ROM 6224 / 298 skipped (22.04s), 266 files. M1–M11 each exit 1 with only AssertionError and exact expected counts; source restored and re-verified before docs. Seven cases retimed, six new; no snapshots/generated changes or setup. Report: note 99 §9. Next: Grok reviews §7, then user play-test. 03c untouched; not reviewed or play-tested.

### 2026-11-15 (V5f checkpoint-03b traced, spiked and briefed) — Claude

- Read the context, notes 96–98 and the party/battle hosts. Traced every cartridge caller of GoBack/Redraw (note 99 §1): the port has one un-held redraw path, `PartyMenu.goBackToChoice`, used by PKMN, faint replacement and SHIFT. Spike: 5 files, `partyPaletteDue` at redraw age 4, read 16 → 18; 7 cases retimed, 6 new, no snapshot change. Gates on the patch: typecheck clean; `index-BSeRWHbH.js`, 675,001 bytes; ROM 6522/6522; no-ROM 6224 / 298 skipped, 266 files; M1–M11 killed (one equivalent mutant documented). Source restored; live baseline still 6516 / 6218 + 298. Two findings to note 57: the field party's un-modelled submenu returns (J2), and the battle chooser's wrong prompt program (user to place). DECISIONS #127. Next: Codex implements §6, Grok reviews §7. Three oldest session entries moved verbatim to HISTORY.

### 2026-11-14 (V5f checkpoint-03a play-test passed; closed) — Codex

- User: "i playtested and everything looks good". Verified `5ec2187`/`80e1384`, all 14 spike hashes and the review evidence. Recorded note 98 §11 and refreshed current handoff/baseline labels. ROM 6516/6516, no-ROM 6218 / 298 skipped, 266 files; bundle unchanged. Docs only, no test rerun or code/generated change. Next: plan 03b (GoBack/shared redraw); 03c and V5g remain later. Oldest session entries archived verbatim to HISTORY.

### 2026-11-14 (V5f checkpoint-03a reviewed: passed, one independent witness) — Nemotron

- Reviewed Grok's `5ec2187` per note 98 §7. Fourteen source files match spike hashes; diff matches `01-spike.diff`; cited ASM agrees. Snapshot audit: nine timing-only insertions (2 held frames each, timestamps shift). Gates re-run: typecheck clean; bundle `index-DtHxBGmW.js`, 674,983 bytes, SHA256 `4f892ff6...`; ROM 6516/6516; no-ROM 6218 pass / 298 skip, 266 files. L1–L15 each exit 1, only AssertionError, exact counts per §5; source restored. **Independent mutation** (re-arm holdVBlank after palette) killed by 12 cases (6 main, 1 field medicine, 5 party_menu_opening); not equivalent to L1–L15. Queue advanced to user play-test. Note 98 §10. 03b/03c not started.

### 2026-11-14 (V5f checkpoint-03a implemented; awaiting Nemotron review) — Grok

- Applied note 98's patch on planning commit `e7802dd` (parent `7b88c1b`). Fourteen source hashes match the spike. `git diff -- game` is byte-identical under `core.abbrev=8`; no git config change. Cited ASM agrees. Snapshot audit: nine timing-only insertions. Gates: typecheck clean; bundle `index-DtHxBGmW.js`, 674,983 bytes, SHA256 `4f892ff62f41255905f7ce332e57a016407a3f033107d4198748d2626993b30f`; ROM 6516/6516 in 20.72s; no-ROM 6218 pass / 298 skip, 266 files, in 20.60s. L1–L15 each exit 1, only AssertionError, counts 12, 11, 31, 24, 9, 9, 7, 21, 3, 3, 7, 3, 4, 9, 4; source restored. No setup. Report: note 98 §9. Next: Nemotron reviews §7. 03b/03c have not started. Not play-tested.

### 2026-11-14 (V5f checkpoint-02 closed; checkpoint-03a planned, spiked and briefed) — Codex

- User play-test passed; verified checkpoint-02 source/review and logged note 97 §11 (review arithmetic clarified: 24 bag + 3 main = 27 failures). Split 03 into full opening (03a), redraw (03b), status (03c). Note 98: 14-file spike; 12 new cases; nine audited timing-only snapshots. Final gates: ROM 6516/6516; no-ROM 6218 / 298 skipped, 266 files; typecheck/build pass; L1–L15 killed. Medicine mutation L10 was caught by three existing whole-item snapshots; three direct boundary witnesses now kill it in the target too. All 14 source files restored exactly. Live baseline stays 6504 / 6206 + 298 skip. Grok implements, Nemotron reviews, then user play-test. 03b/03c untouched. Oldest session entries moved verbatim to HISTORY to keep STATUS under 40 KB.

### 2026-11-14 (V5f checkpoint-02 reviewed: passed, one independent witness) — Nemotron

- Reviewed Grok's `956a602` per note 97 §7. Three source files match spike hashes; diff matches `01-spike.diff`; cited ASM agrees. Gates re-run: typecheck clean; bundle `index-bUcug1zc.js`, 674,479 bytes, SHA256 `27cc1947...`; ROM 6504/6504; no-ROM 6206 pass / 298 skip, 266 files. K1–K12 each exit 1, only AssertionError, exact counts per §5; source restored. **Independent mutation** (holdVBlank every frame) killed by 27 new bag cases + 3 main cases; not equivalent to K1–K12. Queue advanced to user play-test. Note 97 §10. Checkpoint-03 not started.

### 2026-11-14 (V5f checkpoint-02 implemented; awaiting Nemotron review) — Grok

- Applied note 97's patch on `f4d77b0` (parent `e7f3ab2`). Three source hashes match the spike. Cited ASM agrees. Gates: typecheck clean; bundle `index-bUcug1zc.js`, 674,479 bytes; ROM 6504/6504; no-ROM 6206 pass / 298 skip, 266 files. K1–K12 each exit 1 with only AssertionError and the expected counts; source restored. No setup. Report: note 97 §9. Next: Nemotron reviews §7. Checkpoint-03 has not started. Not play-tested.

### 2026-11-14 (V5f checkpoint-02 planned, spiked and briefed) — Codex

- Traced ItemMenuLoop against pret: 2 held + Delay3 before list construction; initial entry and medicine bypass it. Three-file spike, two existing cases moved, 27 new. Typecheck/build pass; ROM 6504/6504, no-ROM 6206 pass / 298 skip, 266 files; K1–K12 killed. Patch reapplication byte-identical; source restored exactly, no generated changes. Note 97 carries hashes, logs, scripts, gates, stops and both prompts. Live baseline unchanged. User assignment: Grok implements, Nemotron reviews, then user play-test (#125). Checkpoint-03 untouched.

### 2026-11-14 (codebase and context orientation after V5f checkpoint-01) — Codex

- Read the entry instructions, live handoff, project goals, architecture, conventions, roadmap, latest decisions and note 96; inspected the source structure and principal runtime, battle, menu, text, renderer, save and extraction paths. Orientation only: no slice claimed, no game code or generated data changed, and no tests run. V5f checkpoint-01 remains user-verified; checkpoint-02 planning remains next. Recorded test baseline unchanged.

### 2026-11-14 (V5f checkpoint-01 play-test: passed) — Grok

- The user: "playtest passes". Checkpoint-01 is closed (note 96 §12). No code or data changed. Baseline stays ROM 6477/6477, no-ROM 6179 pass / 298 skip, 266 files. V5f stays open. Next: plan checkpoint-02, the bag's `ItemMenuLoop` palette command. Checkpoint-03 has not started.

### 2026-11-14 (V5f checkpoint-01 reviewed: passed, one witness) — Grok

- Reviewed `6b1259f` per note 96 §8. Source hunks match the spike; 14 of 15 hashes match; no generated change. Gates re-run. R-text was equivalent. R-play (play time pauses on a held frame) survived the no-ROM suite, so `main.test.ts` gained one case; that mutant now fails. J1–J17 counts unchanged. New baseline ROM 6477/6477, no-ROM 6179 / 298 skipped, 266 files; bundle unchanged. Note 96 §11. Next: the user's short play-test (§9).

### 2026-11-14 (V5f checkpoint-01 implemented; awaiting review) — Codex

- Applied note 96’s exact spike; diff bytes and all 15 hashes match; cited ASM agrees. Gates each once: typecheck/build pass, expected bundle/size/SHA256, ROM 6476/6476; no-ROM 6178 pass / 298 skip, 266 files. J1–J17 each exit 1 with only AssertionError and expected counts; all hashes restored. No setup/generated changes; documentation limited to §7.3. Report §10. Next: Grok reviews (§8), then the user’s short play-test (§9).
### 2026-11-14 (V5e closed; V5f traced, split and checkpoint-01 spiked and briefed) — Claude

- The user's V5e checkpoint-02 play-test passed; V5e is closed (note 95 §24). Then V5f: traced every cartridge palette-command caller against the port (note 96 §2). Found that the bag's `ItemMenuLoop` lacks its whole command (5 frames, not only the hold), and filed two out-of-scope sites in note 57 (map connections → warp timing; the Pikachu box's close → J2). Split into three checkpoints (#124). Spiked 01: `core/vblank_hold.ts` and five returns. 15 files; 17 existing cases in 6 files moved (each named in §5.1), 3 new. With it: typecheck clean, ROM 6476/6476, no-ROM 6178 / 298 skipped, 266 files, bundle `index-DU0lyO8m.js` 674,317 bytes; J1–J17 each AssertionError. Patch, hashes, runner and logs in `notes/96-v5f-checkpoint-01/`; source restored (tree at 6473). Next: Codex implements §7, Grok reviews §8.

### 2026-11-14 (CLAUDE.md prompt audit applied, docs only) — Claude

- After Grok's review commit, applied the prompt audit's four edits to root `CLAUDE.md`. Stale facts: browser-decoded sprites, DECISIONS "#1–#43", "295 ROM tests skip", "Phase V rebuilds" the 30 maps. *Where things stand* is now one milestone-level paragraph, with the 6473 / 6175 baseline and a pointer here; slice state lives only in STATUS from now on (its own rule and CONVENTIONS step 5). Later briefs edit only the baseline numbers there. No code or test change. The user's checkpoint-02 play-test (note 95 §21) is still next.

### 2026-11-14 (V5e checkpoint-02 reviewed: passed, one witness) — Grok

- Reviewed `160a0b5` per note 95 §20. Source hunks match the spike; production hashes match; no generated change. Gates re-run. R-lookup died. R-empty (an empty version-1 nickname becomes `MonsterNames`) survived the no-ROM suite, so `save_records.test.ts` gained one case; that mutant now fails. K1–K23 counts unchanged. New baseline ROM 6473/6473, no-ROM 6175 / 298 skipped, 265 files; bundle unchanged. Note 95 §23. Next: the user's play-test (§21).

### 2026-11-14 (V5e checkpoint-02 implemented; awaiting review) — Codex

- Applied note 95’s exact spike, verified diff bytes and all 27 hashes, and checked the cited ASM. Gates each ran once: typecheck/build pass; ROM 6472/6472; no-ROM 6174 pass / 298 skip, 265 files; expected bundle and SHA256. K1–K23 each exit 1, only AssertionError, expected counts; all hashes restored. No setup or generated changes. Only §19.3 documentation updated; report §22. Next: Grok reviews (§20), then the user’s play-test (§21).

### 2026-11-14 (V5e checkpoint-02 traced, spiked and briefed) — Claude

- The user: "please plan the next slice. GPT Sol 6.1 will implement and Grok will check its work." Traced the nickname surface against `add_mon.asm`, `naming_screen.asm` `AskName`, `evos_moves.asm` (`RenameEvolvedMon`, the four evolution texts). Re-checked the version-2 claim: `pkmn-save.txt` is version 1; it loads as `PIKACHU` and re-saves as `MonsterNames`' bytes, so version 2 needs no migration (§15.4). Spike: 11 source files (one deleted), 16 test files and `vitest.config.ts`; 16 existing cases in 8 files adjusted (each named in §17.1), 36 new. With it: typecheck clean, ROM 6472/6472, no-ROM 6174 / 298 skipped, bundle `index-CaBBnox3.js` 674,085 bytes; K1–K23 each AssertionError. Patch, hashes, runner and logs in `notes/95-v5e-checkpoint-02/`; source restored (tree at 6436). Found: Oak's gift skips `AskName` (note 57). DECISIONS #123. Next: Sol implements §19.

### 2026-11-14 (codebase and context orientation) — Codex

- Read the entry instructions, live handoff, project goals, architecture, conventions, roadmap, latest naming decision and note 95; reviewed the source structure and principal runtime, battle, rendering, text and save interfaces. Reading only: no work slice claimed, no game code or generated data changed, and no tests run. V5e checkpoint-02 remains next for planning; the recorded test baseline is unchanged.


### 2026-11-13 (V5e checkpoint-01 play-test passed; end of day) — Claude

- The user: "playtest was perfect". V5e checkpoint-01 is closed (note 95 §13). No code or data changed; baseline remains ROM 6436/6436, no-ROM 6138 pass / 298 skip, 265 files. Context files updated for tomorrow: STATUS (restart list, queue, header), CLAUDE.md, PROJECT, PLAN, note 95 §13. The dev server was started for the play-test and is not meant to persist; restart it with `npx vite --host 127.0.0.1 --port 5173 --strictPort` from `game/`. Next: plan V5e checkpoint-02 (nicknames). Nothing of it has started.

### 2026-11-13 (V5e checkpoint-01 reviewed: passed, one test group added) — Claude

- Reviewed Sol's `9686b19`: the source equals the spike (twelve hashes), the documentation edits stay within note 95 §7. Gates re-run: typecheck clean, bundle `index-DiCo7Dyn.js` unchanged, ROM 6433/6433, no-ROM 6135 / 298 skipped; H1–H10 each AssertionError. Reviewer mutations on the Pokédex's name reads: the data page and the AREA title survived the suite (a planning gap: only MEW's data page was checked), so `pokedex.test.ts` gained a 3-case group (29, 32, 122); both mutants now fail. The sprite-cache key is an equivalent mutant. New baseline ROM 6436/6436, no-ROM 6138 / 298 skipped, 265 files; bundle unchanged. Note 95 §12. Next: the user's play-test (§10); checkpoint-02 is not planned yet.

### 2026-11-13 (V5e checkpoint-01 implemented; awaiting review) — Codex

- Applied note 95's spike; twelve hashes match and the cited ASM agrees. Typecheck and build pass; bundle `index-DiCo7Dyn.js`, 674,395 bytes, expected SHA256. ROM 6433/6433; no-ROM 6135 pass / 298 skip, 265 files. H1–H10 each exit 1 with only AssertionError; sources restored. No setup or generated-data changes. Report: note 95 §11. Next: Claude reviews, then the user's play-test (§10; back up `p151-s` first).

### 2026-11-13 (V5e traced; checkpoint-01 spiked and briefed) — Claude

- Traced every place a species name or a nickname is printed outside battle (note 95 §2). Only three species differ from the cartridge: `NIDORAN♀`, `NIDORAN♂`, `MR.MIME`. Design (DECISIONS #122): `pokemon.json` and `species.name` stay as the key; `speciesDisplayName` reads `MonsterNames`. Two checkpoints: 01 species names (the Pokédex, status page 2, Oak's gift; one shared copy of the table), 02 nicknames (the default, printing as stored, #86's mappings retired, the evolution rename, version-1 saves). Spiked 01: five source files, one new test file, six existing test files adjusted (16 cases, each named in §5.1), 9 new cases. With the patch: typecheck clean, ROM 6433/6433, no-ROM 6135 / 298 skipped, 265 files, bundle `index-DiCo7Dyn.js` 674,395 bytes (+33); the Pokédex trace hash unchanged; H1–H10 each AssertionError. Patch, runner, logs and an unverified draft of the whole design in `notes/95-v5e-checkpoint-01/`; the source is restored (the tree is at 6424). Next: the user names the implementer for note 95 §6–§9; a short play-test follows the review (§10).

### 2026-11-13 (V5d checkpoint-01 reviewed: passed; V5d closed) — Claude

- Reviewed Sol's `fc338e8`: the source equals the spike (five hashes), the documentation edits stay within note 94 §6, no generated change. Gates re-run: typecheck clean, bundle `index-N69WNBoL.js` unchanged, ROM 6424/6424, no-ROM 6126 / 298 skipped, 264 files; G1–G11 each AssertionError. Reviewer mutations R1 (a row's two tiles swapped) and R2 (the pair check below passability) were both killed, so no test was added. V5d has nothing visible and closes without a play-test (#121). Note 94 §12. Next: plan V5e (species display names with a save migration; note 90 §3 item 12, #86, #44; search note 57 first). V5e has not started.

*Older entries (V5d checkpoint-01's implementation and before) → `HISTORY.md` → *Recent session archive*.*
### 2026-11-13 (V5d checkpoint-01 implemented; awaiting review) — Codex

- Applied note 94's spike; five source hashes match and the cited ASM agrees. Typecheck and build pass; bundle `index-N69WNBoL.js`, 674,362 bytes, expected SHA256. ROM 6424/6424; no-ROM 6126 pass / 298 skip, 264 files. G1–G11 each exit 1 with only AssertionError; source restored. No setup or generated-data changes. Report: note 94 §11. Next: Claude reviews; no play-test.

### 2026-11-13 (V5d traced, spiked and briefed for Sol) — Claude

- Traced both V5d items. The two "!" bubbles are already on `EmotionBubble` since A5b5b (pinned by three test files); only stale lines remain. The seven FOREST land rows all pair with `$2E`, which Viridian Forest doesn't contain, so none can fire today. `CheckForTilePairCollisions` has a pointer slip that scans on to 00:0b84; run over the ROM for 25 tilesets × 65,536 pairs it always answers as the symmetric table. Spiked one checkpoint: `overworld/tile_pair_collision.ts` (eleven rows), one call in `player.ts`, one comment, a new 36-case test file (3 ROM-gated). With the patch: typecheck clean, ROM 6424/6424, no-ROM 6126 / 298 skipped, 264 files, bundle `index-N69WNBoL.js` 674,362 bytes (+179); no existing case changed; G1–G11 each AssertionError (G11 survived the first run and got a placement case). Patch, runner and logs in `notes/94-v5d-checkpoint-01/`; the source is restored (the tree is at 6388). Rulings in DECISIONS #121; two F2 findings in note 57. Five older entries moved to HISTORY. Next: Sol implements note 94 §5–§8; no play-test follows.

### 2026-11-13 (codebase and context orientation) — Codex

- Read the project instructions, live handoff, architecture, conventions and V5 overview; inspected the runtime entry point and repository layout. No slice started and no game code changed. V5d planning remains next, under the workflow above. Tests were not run for this reading-only session.

### 2026-11-13 (V5c checkpoint-06 play-test passed; V5c closed)

- The user reports: "all playtests pass" for note 93 §26.9. Checkpoint-06 and V5c are closed (note 93 §29). No code or generated data changed; review baseline remains ROM 6388/6388, no-ROM 6093 pass / 295 skip, 263 files. Next session: plan V5d from note 90 §3 items 10–11 and the cited ASM/backlog. V5d has not started.

### 2026-11-13 (V5c checkpoint-06 review)

- Diff against `b6c3892` matches the spike; ten hashes and the cited ASM agree. Setup leaves the tree unchanged; generated checker passes for exactly 12 files. Typecheck and build pass; bundle unchanged at `index-CdZh1-Oi.js` (674,183 bytes, SHA256 `104fee86...1ea03`). E1–E8 each exit 1 with only AssertionError and their files are restored. Review mutation R1 (last duplicate row wins) survived the no-ROM suite; one witness now kills it with AssertionError. Final ROM 6388/6388; no-ROM 6093 pass / 295 skip, 263 files. Review: note 93 §28. Next: user play-test (§26.9); back up `p151-s` first. No V5d work.

### 2026-11-13 (V5c checkpoint-06: hidden events, Red's facing, three text keys — Grok)

- Applied note 93 §26 on `b6c3892`. Ten source hashes match §26.4. The cited ASM agrees with §26.1–§26.2; the spike was not adjusted. Setup twice regenerated 12 files; the checker prints `PASS 12`. Typecheck clean. Bundle `index-CdZh1-Oi.js`, 674,183 bytes, SHA256 `104fee8643384fb6e2b8f5d23441d058af9a3db358d849859cf725e6a001ea03`. ROM 6387/6387; no-ROM 6092 passed / 295 skipped, 263 files. E1–E8 each exited 1 with only AssertionError; sources restored. Report: note 93 §27. Next: Claude reviews, then the user's play-test (§26.9; copy `p151-s` first). V5d has not started.

### 2026-11-13 (checkpoint-05 play-test passed; checkpoint-06 traced, spiked and briefed) — Claude

- The user: "it passes". Checkpoint-05 is closed (note 93 §25). Traced checkpoint-06: the cartridge matches a hidden event by coordinates only, and four routines test the facing themselves; `StartNewGame` faces Red up; three text keys have had no reader since A5f. Spiked it in six source files, three moved tests and one new file (10 cases). Setup regenerates 12 files. With the patch: typecheck clean, ROM 6387/6387, no-ROM 6092 / 295 skipped, 263 files, bundle `index-CdZh1-Oi.js` 674,183 bytes (+5); the only existing failures were the four cases the patch updates; E1–E8 each AssertionError; the checker prints `PASS 12`. Patch, manifest, checker, runner and logs in `notes/93-v5c-checkpoint-06/`; the source and data are restored (the tree is still at 6377). Rulings in DECISIONS #120; two findings in note 57. The one visible change besides Red's facing: Blue's House bookcases read from the side. Next: the user names the implementer for note 93 §26.5.

### 2026-11-13 (V5c checkpoint-05 reviewed: passed, one test added) — Claude

- Reviewed Grok's `b19fd8a`: the source equals the spike (five hashes), the documentation edits stay within §22.5, no generated change. Gates re-run: typecheck clean, bundle `index-CMT7vtcZ.js` unchanged, ROM 6376/6376, no-ROM 6081 / 295 skipped. Reviewer mutation R1 (Pallet's script on every map) survived the whole no-ROM suite. That was a planning gap, so `main_daisy.test.ts` gained a case: passes in Blue's House and on Route 1 with the Town Map swap nothing. R1 now fails with AssertionError. New baseline ROM 6377/6377, no-ROM 6082 / 295 skipped, 262 files; bundle unchanged. Note 93 §24. Next: the user's play-test (§22.8). Checkpoint-06 has not started.

### 2026-11-13 (V5c checkpoint-05: walking Daisy — Grok)

- Applied note 93 §22 on `ee1bc8b`. Five source hashes match §22.3. The cited ASM agrees with §22.1; the spike was not adjusted. No `data/` or `static/` change. Typecheck clean. Bundle `index-CMT7vtcZ.js`, 674,178 bytes, SHA256 `d88b21505a8a1953d9fccc083522876993d20bc9e3141aa30aca0eebb0bc9388`. ROM 6376/6376; no-ROM 6081 passed / 295 skipped, 262 files. D1–D16 each exited 1 with only AssertionError; sources restored. Report: note 93 §23. Next: Claude reviews, then the user's play-test (§22.8; copy `p151-s` first). Checkpoint-06 has not started.

### 2026-11-13 (V5c checkpoint-05 traced, spiked and briefed for Grok) — Claude

- Traced `BluesHouse_Script` (it dispatches with `xor a`, so the entry event is set on every pass in the house) and `PalletTownDaisyScript` (the swap happens in Pallet, with two `UpdateSprites`). Spiked it in three source files: `palletTownScript`, the two resting scripts ahead of the door guard in `runMapScript`, and a load rule giving old saves that hold the Town Map `ENTERED_BLUES_HOUSE`. Two new test files, 8 pure cases and 7 through the real main. With the patch: typecheck clean, ROM 6376/6376, no-ROM 6081 / 295 skipped, 262 files, bundle `index-CMT7vtcZ.js` 674,178 bytes (+481); no existing test changed; D1–D16 each AssertionError. Patch, runner and logs in `notes/93-v5c-checkpoint-05/`; the source is restored (the tree is still at 6361). Rulings in DECISIONS #119; two findings logged in note 57 (→ J2). Next: Grok implements note 93 §22.4–§22.7.

### 2026-11-13 (checkpoint-04 play-test passed; stopping for now) — Codex

- The user reports checkpoint-04's §20 play-test "all works perfectly" after the code review (`4c10769`). Pallet, Viridian, Route 1, the Pokécenter, Oak's Lab, Blue's House, Route 22, CONTINUE and debug warps are accepted as the checkpoint checklist. Checkpoint-04 is closed. No code or test change in this handoff; baseline remains ROM 6361/6361, no-ROM 6066 / 295 skipped, 260 files, bundle `index-VLxETiOv.js`. Next when the user resumes: trace and brief checkpoint-05. The user is stopping here.

### 2026-11-13 (V5c checkpoint-04 reviewed: passed with checker repair) — Codex

- Reviewed Grok's `51952c1` against §19 and pret. The generated checker compared against HEAD and failed after commit; changed it to compare with checkpoint base `090fff1`. It now prints `PASS 12`; a one-byte data mutation is caught, then the data was restored. Typecheck clean, bundle unchanged, ROM 6361/6361, no-ROM 6066 / 295 skipped, 260 files. Reviewer movement-byte mutation R1 caught by `map_object_ids.test.ts` with AssertionError; extractor restored. Note 93 §21. Next: the user's visible play-test (§20); checkpoint-05 not started.

### 2026-11-13 (V5c checkpoint-04: ROM order and facing - Grok)

- Implemented note 93 §19 on `090fff1`. Map NPCs follow `object_event` order and take facing from the movement bytes. OAK2, walking Daisy and both Route 22 rivals are present and start hidden. Setup changed 12 generated files; the checker prints `PASS 12`. ROM 6361/6361; no-ROM 6066 / 295; 260 files. Bundle unchanged. Report: note 93 §20. Next: review, then the user's play-test (§20; copy `p151-s` first). Checkpoint-05 has not started.

### 2026-11-12 (03b play-test passed; checkpoint-04 briefed for Grok) — Codex

- The user reports §16.4 works perfectly: CONTINUE, save/reload and New Game through the Lab. Checkpoint-03 is closed. Traced checkpoint-04's ROM object encoding, the extractor's index filter and metadata overrides, and the live toggle reader. Wrote the implementation and verification brief in note 93 §19. No source or generated data changed. Next: Grok implements checkpoint-04, reports §20 and commits locally; review and visible play-test follow.

### 2026-11-12 (V5c checkpoint-03b reviewed: PASSED WITH ONE TEST ADDED - Grok)

- Reviewed `f440b40` against note 93 §16. The source reverse-applies the spike. Gates match the brief (ROM 6357/6357, no-ROM 6062 / 295, bundle `index-VLxETiOv.js`). S1–S18 each AssertionError. Dropping the rival placement's `!npc.hidden` guard survived the whole no-ROM suite, so `oaks_lab.test.ts` now pins that a hidden rival stays put. New baseline ROM 6358/6358, no-ROM 6063 / 295, 260 files; bundle unchanged. Note 93 §18. Next: the user's CONTINUE check (§16.4: copy `p151-s` first). Checkpoint-04 has not started.

### 2026-11-12 (V5c checkpoint-03b implemented; awaiting review) — Codex / GPT-6 Sol

- Applied note 93 §16.3's spike: the live game now loads and uses toggle flags, saves 32 bytes and migrates older saves, and story commands write global toggle indexes. Typecheck passed; build matched `index-VLxETiOv.js`, 673,697 bytes and expected SHA256. ROM 6357/6357; no-ROM 6062 pass / 295 skip, 260 files. S1–S18 each exited 1 with AssertionError and restored the patched sources. No generated files changed. Report: note 93 §17. Next: Claude reviews 03b, then the user's CONTINUE check (§16.4).

### 2026-11-12 (V5c checkpoint-03b traced, spiked and briefed for Codex) — Claude

- Traced every `hideObject` / `showObject` caller, the save path and the story rules, and wrote the switch as one spike (note 93 §16): startup load, commands by toggle index, `toggleableObjectFlags` in the save with `hiddenObjects` migrated, New Game's initialisation, the five deciding events carrying their toggles inside `setFlag`, `story_state.ts` reduced to `IsObjectHidden` plus the rival's one placement rule. With the patch: typecheck clean, bundle `index-VLxETiOv.js` 673,697 bytes (+2,222), ROM 6357/6357, no-ROM 6062 / 295 skipped, 260 files; S1–S18 each AssertionError. Two new test files drive the real story flows command by command and the real main (init fetch, New Game, CONTINUE, a pre-03b save, bad bytes, ViridianMartScript2). Patch and runner in `notes/93-v5c-checkpoint-03b/`; the source is restored (the tree is still at 6348). The user's CONTINUE check on their real save is §16.4. Next: Codex implements note 93 §16.3.

### 2026-11-12 (V5c checkpoint-03a reviewed: passed) — Claude

- Reviewed Sol's `dba6fdb`: both source files equal the spike, nothing imports the module, no generated change. Gates re-run (typecheck clean, bundle unchanged, ROM 6348/6348, no-ROM 6053 / 295 skipped, 258 files). Reviewer mutations R1 (saved keys applied before the rules) and R2 (Oak 1 ignores `OAK_ASKED_TO_CHOOSE_MON`) each caught with AssertionError. Note 93 §15. Next: 03b's trace, spike and brief when the user asks.

### 2026-11-12 (V5c checkpoint-03a implemented; awaiting review) — Codex / GPT-6 Sol

- Applied note 93 §12.6's exact two-file spike; both hashes match §12.5. The pure toggle model remains unused. Typecheck and build passed; bundle unchanged (671,475 bytes, expected SHA256). ROM 6348/6348; no-ROM 6053 pass / 295 skip, 258 files. P1–P13 each exited 1 with only AssertionError; module hash restored. No generated files changed. Report: note 93 §14. Next: Claude reviews 03a, then briefs 03b.

### 2026-11-12 (V5c checkpoint-03 traced and split; 03a spiked and briefed for Sol) — Claude

- Traced the cartridge's toggle routines, every script site on today's maps and the port's `hiddenObjects` and `story_state.ts` rules. The `(map, npcId)` call shape can't stay (Brock's reward hides objects on two other maps), so toggles are named by index. Split 03 (#117): **03a** a pure unused module, **03b** the switch. Spiked 03a: `overworld/toggleable_objects.ts` and 11 no-ROM cases, including the migration against the live rules for all 128 event combinations. With the patch: typecheck clean, bundle unchanged, ROM 6348/6348, no-ROM 6053 / 295 skipped, 258 files; P1–P13 each AssertionError. Patch and runner in `notes/93-v5c-checkpoint-03a/`; the source is restored (the tree is still at 6337). Two findings logged in note 57 (the Route 22 rival's `ShowObject` → I1; the cutscenes' Show/Hide points → J2). Archived nine older entries to HISTORY. Next: Sol implements note 93 §12.6.

### 2026-11-11 (end of day: context handoff) — Claude

- The user stopped for the day. Rewrote STATUS → *In progress* as the restart list (V5c checkpoint-03 next, untraced), and refreshed CLAUDE.md, PROJECT and PLAN's V5 row. Docs only; baseline unchanged: ROM 6337/6337, no-ROM 6042 / 295 skipped, 257 files; bundle `index-_kTTYOPq.js`.

### 2026-11-11 (V5c checkpoint-02 reviewed: passed) — Claude

- Reviewed Codex's `066f2d7`: source equals the spike, all 54 committed generated files match the manifest, no runtime reader. Setup twice clean; gates re-run (bundle unchanged, ROM 6337/6337, no-ROM 6042 / 295 skipped, 257 files). Reviewer mutation R1 (two Route 3 objectIds swapped in the data) caught with AssertionError. Note 93 §11. Next: checkpoint-03, the toggle model.

### 2026-11-11 (V5c checkpoint-02 implemented; awaiting review) — Codex

- Applied note93 §9's exact four-file spike, checked the original ROM object index and 1-based sprite-slot contract against pret, and made step 3's docs. Setup twice; checker prints `PASS 54 generated files`. All generated changes are only objectId lines for 102 NPCs; prior fields/order unchanged. Ordered gates once each: typecheck/build pass, unchanged bundle, ROM 6337/6337 and no-ROM 6042/295, 257 files. O1–O3 fail with AssertionError as briefed; maps.ts and Oak's Lab JSON hashes unchanged afterwards. No runtime reader or visible change. Report: note93 §10. Next: Claude reviews, then checkpoint-03's trace/brief; no checkpoint-03 work started.

### 2026-11-11 (V5c checkpoint-02 traced, spiked and briefed for Codex) — Claude

- Spiked `objectId` (the 1-based `object_event` place) on every map NPC, plus a type-only `NpcData` field. Setup changes 54 generated files, one line per NPC; nothing reads the field. Three new no-ROM cases check every NPC against pret's lists, pin the reordered maps and show 19 of today's 23 toggle rows finding their NPC (the other 4 are the dropped objects). Gates with the patch: typecheck clean, bundle unchanged, ROM 6337/6337, no-ROM 6042 / 295 skipped, 257 files; O1–O3 each AssertionError. Patch, hash manifest and checker (round-tripped) in `notes/93-v5c-checkpoint-02/`; the source is restored. The user named Codex (#116).

### 2026-11-11 (V5c checkpoint-01 reviewed: accepted, one test added) — Claude

- Reviewed Codex's `7ad7cac`: source equals the spike, both JSON files at the expected hash, no runtime reader. Setup twice clean; gates re-run (bundle unchanged, ROM 6333/6333, no-ROM 6039 / 294). Reviewer mutation R1 (no map-ownership check on a pointer) survived. That was a planning gap, so I added a ROM-only witness case; R1 now fails with AssertionError. New baseline ROM 6334/6334, no-ROM 6039 / 295 skipped, 256 files. Note 93 §8. Next: checkpoint-02's trace and brief.

### 2026-11-11 (V5c checkpoint-01 implemented; awaiting review) — Codex

- Applied note93's exact six-file spike and checked the extractor/test against pret's toggle table, constants, object numbers and symbol offsets. Setup twice: only two new JSON files, both expected SHA256; all 942 prior generated hashes unchanged, all 944 identical between runs. Made §6.3's docs. Ordered gates once each: typecheck/build pass, unchanged bundle, ROM 6333/6333 and no-ROM 6039/294, 256 files. N1–N6 fail with AssertionError in the expected cases; extractor SHA256 unchanged afterwards. No runtime reader or visible change. Report: note93 §7. Next: Claude reviews, then checkpoint-02's trace/brief; V5c remains open.

### 2026-11-11 (V5c planned; checkpoint-01 traced, spiked and briefed) — Claude

- Audited every map's NPCs against pret's object events: Route 1's youngsters and the Pokécenter gentleman lack their walk axes, five STAY NONE objects carry a fixed facing, Oak's Lab and Viridian City have the wrong slot order, and OAK2, walking Daisy and the Route 22 rivals are dropped. The root cause is that there are no toggleable objects in the port. Wrote note 93's six-checkpoint plan. Spiked checkpoint-01, extracting `ToggleableObjectStates` (239 rows) and `ToggleableObjectMapPointers`, unused: typecheck clean, ROM 6333/6333, no-ROM 6039 / 294 skipped, 256 files, bundle unchanged, setup idempotent, N1–N6 each AssertionError. Captured as `notes/93-v5c-checkpoint-01/01-spike.diff`; the source is restored (the tree is still at 6329). Next: the user names the implementer for note 93 §6.

### 2026-11-11 (V5b play-test passed; V5b closed) — Claude

- The user play-tested note 92 §5.6: "just tested, all pass". Recorded as note 92 §9; V5b is done. Next: V5c planning (note 93). No code or tests changed.

### 2026-11-11 (V5b checkpoint-01 reviewed: passed) — Claude

- Reviewed Codex's `275e1ad`: game code identical to the spike, every §5.2 doc edit present. Re-ran the gates: typecheck clean, bundle `index-_kTTYOPq.js` (671,475 bytes, matching SHA256), ROM 6329/6329, no-ROM 6037 / 292 skipped, 255 files. Reviewer mutations R1 (evolution queue skips the return) and R2 (FadePal7 BGP `$80`) each fail with AssertionError; `main.ts` restored. Note 92 §8. Next: the user's play-test (§5.6).

### 2026-11-11 (V5b checkpoint-01 implemented; awaiting review) — Codex

- Applied note92's exact six-file spike; verified 10 white frames, three 8-frame palette steps and D+10/34/36 against the cited ASM/frame model. Made §5.2's doc edits and logged both deferred timing/input items. Ordered gates once each: typecheck/build pass; bundle `index-_kTTYOPq.js`, 671,475 bytes, expected SHA256; ROM 6329/6329 and no-ROM 6037/292, 255 files. M1–M8 fail with AssertionError in the expected cases; `main.ts` SHA256 unchanged afterwards. No generated-data changes or setup. Report: note92 §7. Next: Claude reviews, then the user play-tests (§5.6); V5b remains open and V5c is not started.

### 2026-11-11 (V5b traced, spiked and briefed for Codex) — Claude

- Traced `.battleOccurred` → `EnterMap` → `MapEntryAfterBattle` and the port's return. Spiked a blocking `battle_return` state in `main.ts`: 10 white frames from the session's last tick, FadePal7/6/5 for 8 frames each drawn by one BGP pass over the composed scene (exact for these registers), the map song at D+10, `UpdateSprites` at D+34, first pass D+36; scripts resume on that pass. Nine existing cases needed only to wait out the return. With the patch: typecheck clean, ROM 6329/6329, no-ROM 6037 / 292 skipped, 255 files, bundle `index-_kTTYOPq.js`; M1–M8 each fail with AssertionError. Captured as `notes/92-v5b-checkpoint-01/01-spike.diff` (round-tripped) and the source restored, so the tree is still at the 6323 baseline. The user named Codex (#114). Next: Codex implements note 92 §5; Claude reviews; the user play-tests.

### 2026-11-11 (V5a reviewed: passed) — Claude

- Reviewed Codex's `6156b70`: test file identical to the spike, all §4.2 doc edits present and nothing else touched. Re-ran the gates: typecheck clean, bundle `index-BfVzYOru.js` unchanged, ROM 6323/6323, no-ROM 6031 / 292 skipped, 254 files. Reviewer mutations: R1 (no miss on zero damage) caught by the new file; R2 (AI keeps the last row) survives the new file but is caught by the existing `battle_ai_moves.test.ts`. Note 91 §6. V5a is done; next is V5b's trace, spike and brief (note 92).

### 2026-11-11 (V5a checkpoint-01 implemented; awaiting review) — Codex

- Applied note91's exact spike (six tests), checked all cases against pret's type constants, matchups and battle routines, and corrected the specified docs. Ordered gates once each: typecheck/build pass; bundle name, 670,982-byte size and SHA256 unchanged; ROM 6323/6323 and no-ROM 6031/292, 254 files. M1–M5 fail with AssertionError in exactly the expected cases, logs saved, source restored byte-for-byte. No production or generated-data changes, setup or play-test. Report: note91 §5. Next: Claude reviews and adds a mutation; V5a is not closed and V5b is not started.

### 2026-11-11 (V5 split approved; V5a checkpoint-01 briefed) — Claude

- The user answered O-54–O-56 ("yes to 0-54 as ordered, yes to 0-55 and all 3 for 0-56"); recorded as DECISIONS #110–#112 and in PLAN's V5 row. Traced and spiked V5a: one new test file through the real wild, trainer and party loaders plus the AI lookup and Ground vs Fire/Rock. With it in place: typecheck clean, ROM 6323/6323, no-ROM 6031 / 292 skipped, 254 files; five mutations each fail with AssertionError. Captured as `notes/91-v5a-checkpoint-01/01-spike.diff` and the source restored, so the committed tree is still at the 6317 baseline. Brief: `notes/91-v5a-plan.md` §4. Next: the user names an implementer; Claude reviews; then V5b's trace and brief.

### 2026-11-11 (V5 planned; questions for the user) — Claude

- Read the context files and note 57, then sized each V5 item against the code. Wrote `notes/90-v5-plan.md`: 20 items, seven sub-slices, a proposed order, three proposed moves out of V5. Main finding: the PSYCHIC bug is not in the live engine (numeric type bytes since A5c3f); checked with a throwaway test of `adjustDamageForMoveType`, deleted afterwards. No game code, data or test changed; the full suite was not run (baseline still ROM 6317/6317, no-ROM 6025/292). Next: the user's answers to O-54–O-57, then V5a checkpoint-01's trace, spike and brief (note 91).

### 2026-11-11 (context and codebase orientation) — Codex

- Read the entry-point rules, live handoff, project/roadmap, architecture and relevant conventions/decisions; sampled subsystem docs and traced startup, overworld passes, battle sessions, saves, extraction and test setup. V4 is closed after both user play-tests; V5 planning from PLAN and note57 is next, with no brief or checkpoint order yet. No game changes, server start or tests; the recorded baseline remains ROM 6317/6317 and no-ROM 6025/292. V5 was not started.

### 2026-11-10 (V4 closed after cave play-test; end of day) — Codex

- After the seven cave checks, the user reported "ok, tested the cae it all works :)". Route 3 had already passed. Recorded checkpoint-02 acceptance and V4 closure in note89 §21, advancing to 8/36 milestones. Tomorrow's next work is V5 planning from note57; checkpoint order remains undecided. User ended work for today; dev server stopped. Documentation update; no tests run. Baseline remains ROM 6317/6317 and no-ROM 6025/292.

### 2026-11-10 (Route 3 user play-test passed) — Codex

- User reported "all checks pass" for the five Route 3 checks: trainer sight, direct talk/post-battle dialogue, grass encounters, ledges/Pikachu/control, and boundaries/Pewter connection. Recorded in note89 §20 and refreshed the live handoff. Cave portion of §8.7 still pending; V4 remains open. Dev server running on 127.0.0.1:5173 (HTTP 200). Documentation update; no tests run.

### 2026-11-10 (V4 checkpoint-04 repair re-reviewed, passed) — Codex

- Accepted `ba535da` after source/ASM audit and reproduced ordered gates: 942 generated hashes unchanged, bundle identical, ROM 6317/6317, no-ROM 6025/292. All five independent probes pass; thirteen mutations and independent R1/R2 fail with AssertionError and restore bytes. No runtime change required. Note89 §19. Next is the pending cave/Route3 play-test (§8.7); V4 stays open.

### 2026-11-10 (V4 checkpoint-04 repaired, awaiting re-review) — Sonnet

- Fixed Codex's two findings (note89 §17/§18). The idle interrupted hop now lands on pass 16: `preparePass` finishes the jump at `_HandleMidJump`'s `cp $10` and, with the walk counter zero, arms the landing for that same pass (the uninterrupted hop still lands on 17, a step from pass 11 on 19). `restOfPass` ends the preparation in a `finally`, so START suppressed by trainer sight no longer costs the next pass its jump tick. Three permanent regression cases added, three idle-trace expectations moved to pass 16; the reviewer's probes now pass. Setup twice: 942 files unchanged. Typecheck, build (`index-BfVzYOru.js`, 670,982 bytes), ROM 6317/6317, no-ROM 6025 / 292 skipped, marker all pass. M1–M9 (thirteen mutations) each fail with AssertionError and restore. Next: Codex re-reviews. Cave/Route 3 play-test pending; V4 open.

### 2026-11-10 (V4 checkpoint-04 reviewed, two fixes required) — Codex

- Reviewed `bc35a08`. Reproduced all ordered gates, 942 generated hashes, bundle, ROM 6314/6314 and no-ROM 6022/292, all eleven mutations and independent vector mutation R1. Four independent assertions expose two gaps: idle landing is one pass late (the original brief was wrong), and suppressed START skips the following jump tick. Note89 §17 and its probes give Sonnet the repair. Runtime restored; checkpoint-04 awaits repair and review. Checkpoint-02 play-test still pending.

### 2026-11-10 (V4 checkpoint-04 implemented, awaiting review) — Sonnet

- Implemented note89 §15: `PlayerWalk` now has the jump clock (`preparePass`, ticked before RunMapScript), the ledge's simulated presses (cursor, zero entry vs exhaustion), a landing that needs a zero walk counter, and the land-collision skip while the flag lives. A nonadjacent trainer's walk-up zeroes the pending press (`startTrainerWalkUp(…, player)`); the adjacent branch does not. `readJoypad(masked)` runs on every zero-counter pass; the busy-trainer guard and tripwire (a) are gone; warps, CONTINUE and a new game call `cancelMovement()`. 17 new no-ROM cases (`hop_trainer_interruption.test.ts`), two `hop_map_script` cases swapped. Setup twice: 942 files unchanged. Gates once each: typecheck pass, bundle `index-rQMlCRd8.js` 670,861 bytes, ROM 6314/6314 (253 files), no-ROM 6022 / 292 skipped (240 / 13), marker pass. Eleven mutations (M1–M7) each fail with AssertionError and restore. Source-backed adjustments in §16.3. Next: Codex reviews the commit. Checkpoint-02's cave and Route 3 play-test still pending; V4 stays open.

### 2026-11-10 (V4 checkpoint-04 planned for Sonnet) — Codex

- Traced the two trainer branches, zero input and exhaustion, jump and landing timing, and raw START history. Note89 §15 gives Sonnet the brief and review gates. Baseline targeted tests: 124 passed, 2 skipped. Next: Sonnet implements, Codex reviews. Checkpoint-02 play-test pending.

### 2026-11-10 (context and codebase orientation) — Codex

- Read the live V4 handoff and project references, and traced startup, overworld passes, battle sessions, scripts, saves, extraction and test setup. The checkpoint-02 cave and Route 3 play-test in note 89 §8.7 is still pending. This read-through made no game changes and ran no tests.

### 2026-11-09 (end-of-day context handoff) — Codex

- User ended the session and requested context updates. Refreshed PROJECT's stale V3 summary to the live V4 state and recorded restart instructions. Checkpoints 01–03 passed code review; checkpoint-02 cave/Route3 play-test remains incomplete, with only the silent-cry observation confirmed. Cries remain an existing deferred audio feature, not an implemented fix. Dev server stopped. No checkpoint-04 work or V4 closure. No new code/tests in this docs-only wrap-up; current baseline remains ROM 6299/6299 and no-ROM 6007/292.

### 2026-11-09 (user play-test observation: silent opponent send-outs) — Codex

- Read-only ASM/code check confirms the user's missing opponent cries: live voice.cry is a no-op, as already deferred in note57 to J2. Trainer send-out has silent growth then PlayCry in ASM; it does not use the player's ball-poof animation/sound. Logged the live confirmation and exact source owners in note57. No game change or tests needed for this source check; dev server remains running and the user's checkpoint-02 play-test is still in progress, with no acceptance inferred.

### 2026-11-09 (V4 checkpoint-03 reviewed: passed; checkpoint-02 play-test handed over) — Codex

- Reviewed `d6bc442`: exact spike bytes and independent source/geometry audit. Setup twice unchanged (942 hashes), ordered gates reproduce bundle and ROM 6299/6299 / no-ROM 6007/292; V1–V5 and independent R1/R2 caught and restored. No code/test change needed. Note89 §13 accepts checkpoint-03; checkpoint-04 not started. At the user's request, started Vite at 127.0.0.1:5173 and handed over §8.7 for checkpoint-02; no play-test result inferred. Archived oldest four log entries verbatim to HISTORY.

### 2026-11-09 (V4 checkpoint-03 implemented, awaiting review) — Grok

- Applied `03-spike.diff` on clean `1497811`. Setup twice: all 942 generated files unchanged. Gates once each: typecheck pass, bundle `index-CoPfOLj1.js` 669,049 bytes, ROM 6299/6299 (252 files), no-ROM 6007 passed / 292 skipped (239 / 13 files), marker pass. V1–V5 each an AssertionError and restored. The busy-trainer guard and Route3 proof stay. Report is note 89 §12. Next: independent review. Checkpoint-04 was not started. Checkpoint-02's user play-test is still pending.

### 2026-11-09 (V4 checkpoint-03 planned for Grok) — Codex

- At the user's explicit follow-up, traced and spiked the next boundary foundation after checkpoint-02's clean review. Split interruption aftermath into checkpoint-04 (#108). Six source/test files, seven no-ROM cases; setup twice with all 942 hashes unchanged. Ordered gates: ROM 6299/6299, no-ROM 6007/292, bundle index-CoPfOLj1.js (669,049 bytes); V1–V5 caught, clean roundtrip and source restored. Ordinary trigger geometry has no new midpoint candidates; Viridian's Gym square is an already-checked source. Brief: note89 §11. Next: Grok implements only that foundation. Checkpoint-02 user play-test remains pending.

### 2026-11-09 (V4 checkpoint-02 reviewed: passed, assertions strengthened) — Codex

- Reviewed `a34a3fe`: exact spike bytes, source audit and original gates reproduced. R1/R3 initially survived; pinned border-reload palette order and added a tileset-scope case. Final ordered gates: unchanged bundle, all 942 generated hashes unchanged, ROM 6292/6292, no-ROM 6000/292; V1–V9 and R1–R3 caught and restored. No production change. Note89 §10; user's §8.7 play-test is pending. User explicitly requests checkpoint-03 planning next if review is clean. Archived the oldest four log entries verbatim to HISTORY to keep STATUS short.

### 2026-11-09 (V4 checkpoint-02 implemented, awaiting review) — Grok

- Applied `02-spike.diff` on clean `3577666`. Setup twice: all 942 generated files unchanged. Gates once each: typecheck pass, bundle `index-Bb9iGKew.js` 668,859 bytes, ROM 6291/6291 (251 files), no-ROM 5999 passed / 292 skipped (238 / 13 files), marker pass. V1–V9 each an AssertionError and restored. Report is note 89 §9. Next: independent review, then the user's §8.7 play-test. Checkpoint-03 was not started.

### 2026-11-09 (V4 checkpoint-02 planned for Grok) — Codex

- Traced and spiked cave runtime (note89 §8): seven source/test files, 23 no-ROM cases, no generated changes. Fixed in the spike the missing CAVERN land pairs, gambler's flattened fallback and failed-load palette/font leak; Forest/water pair omissions are backlogged in note57. Setup twice: all 942 hashes unchanged. Sequential gates: ROM 6291/6291, no-ROM 5999/292, bundle index-Bb9iGKew.js (668,859 bytes); V1–V9 caught, clean roundtrip and source restored. Next: Grok implements §8; independent review and user play-test follow. No checkpoint-03 work.

### 2026-11-09 (V4 checkpoint-01 reviewed: passed) — Codex

- Reviewed Grok's `bef9884`: exact spike bytes, direct ASM/ROM audit, setup twice with all 942 hashes reproduced. Sequential gates pass: unchanged bundle, ROM 6268/6268, no-ROM 5976/292. V1–V5 and independent R1/R2 each fail with AssertionError and restore; final manifest passes. No game changes needed. Note89 §7 accepts checkpoint-01; next is checkpoint-02 planning, not implementation. Oldest four STATUS session entries archived verbatim to HISTORY to keep the handoff short.

### 2026-11-09 (V4 checkpoint-01 implemented, awaiting review) — Grok

- Applied `01-spike.diff` on clean `4f85be8`. Setup twice: 942 generated files identical to the spike. Gates once each: typecheck pass, bundle `index-DtAwi9SA.js` unchanged, ROM 6268/6268 (250 files), no-ROM 5976 passed / 292 skipped (237 / 13 files). V1–V5 each an AssertionError and restored. Manifest passed before and after. Report is note 89 §6. Next: independent review. Checkpoint-02 was not started.

### 2026-11-09 (V4 checkpoint-01 planned for Grok) — Codex

- Traced the two remaining cave maps, symbols, ladders and Route11 LAST_MAP override; scoped V4 into extraction, runtime acceptance and hop-midpoint checkpoints (note89). Spiked checkpoint-01, verified regeneration/gates/mutations and restored game source/data. Exact implementation brief and evidence are in note89 §4–§5. Next: Grok applies checkpoint-01, verifies and commits; independent review follows. V4 stays open and Route3's play-test reminder remains for checkpoint-02.

### 2026-11-09 (context and codebase orientation) — Codex

- Read the entry-point rules, current handoff, project context and subsystem references; traced startup, the tick loop, overworld dispatch, battle-session wiring, scripts, extraction and test setup. No implementation slice claimed and no game code changed; tests were not run for this read-through. Next remains planning V4, including the Route 3 play-test reminder above.

### 2026-11-08 (V3 closed) — Claude (Opus)

- The user's §45.8 play-test: "it all passes" (note 88 §48). Checkpoint-05 and V3 are closed, 7 of 36 milestones. Checkpoint-04 had no separate play-test report (§44). Next: plan V4.

### 2026-11-08 (V3 checkpoint-05 reviewed: passed) — Claude (Opus)

- Grok's `c7e89ef` equals the spike byte for byte. Setup twice and every gate reproduced: bundle `index-DtAwi9SA.js`, ROM 6260/6260, no-ROM 5970/290. All 11 reviewer mutations were AssertionErrors on the first run. Two handoff-doc slips fixed. One older timing difference backlogged for V5 (the battle return doesn't block). Note 88 §47. Next: the user's §45.8 play-test (§48).

### 2026-11-08 (V3 checkpoint-05 implemented, awaiting review) — Grok

- Applied `05-spike.diff` on clean `953194d`. Manifest `PASS 18 source + 2 generated files + patch` before and after V1–V20. Setup twice: 938 generated files identical; only `text_programs.json` changed. Gates once each: typecheck pass, bundle `index-DtAwi9SA.js` 668,387 bytes, marker pass, ROM 6260/6260 (249 files), no-ROM 5970 passed / 290 skipped (236 / 13 files). V1–V20 each an AssertionError and restored. Report is note 88 §46. Next: the review (§47), then the user's full V3 play-test (§48). No later slice was started.

### 2026-11-08 (V3 checkpoint-05 planned for Grok) — Claude (Opus)

- Traced and spiked Brock's win from clean `99d1b91`: the reward as a map-script command list, the talk-again branches, a nested DisplayTextID for the full-bag retry, TM34's ¥2000 price, OLD_AMBER as a key item (a 02b miss), 18 source and 2 generated files. Spike: bundle `index-DtAwi9SA.js`, ROM 6260/6260, no-ROM 5970/290, V1–V20 each an AssertionError, clean roundtrip. The (36,16) scan has no ROM answer and stays a throw (unreachable). Briefed in §45; the patch is not applied. The user's §41.8 play-test isn't recorded (§44).


### 2026-11-08 (V3 checkpoint-04 reviewed: passed, tests strengthened) — Codex

- Grok's `122cbf7` equals the spike; setup twice and the ordered gates reproduce all expected bytes/counts. Independent ROM/ASM audit confirms the north border and ledge proof. Four of six new mutations initially survived: actual battle party, follower placement, destination NPC roster, and sight dispatch at the hop source were unpinned. Added one no-ROM case and assertions; all six now fail with AssertionError and restore. Final gates pass: unchanged bundle, ROM 6246/6246 (249 files), no-ROM 5957/289. §43 has all evidence. No production changes. Next: the user's §41.8 play-test (§44); checkpoint-05 was not started.

### 2026-11-08 (V3 checkpoint-04 implemented, awaiting Codex's review) — Grok

- Applied `04-spike.diff` on clean `30fcd4a`. Manifest `PASS 18 source + 10 generated files + patch` before and after V1–V12. Setup twice: 938 generated files identical; 204 JSON, 527 PNGs, 3 tilemaps. Gates once each: typecheck pass, bundle `index-6P8tD69v.js` 666,543 bytes, marker pass, ROM 6245/6245 (249 files), no-ROM 5956 passed / 289 skipped (236 / 13 files). V1–V12 each an AssertionError and restored. Report is note 88 §42. Next: Codex's review (§43), then the user's play-test (§44). Checkpoint-05 was not started.

### 2026-11-08 (V3 checkpoint-04 planned for Grok) — Codex

- Traced and spiked Route3 from clean `6222954`: 18 source / 10 generated files, 52 text programs, 17 no-ROM cases plus one ROM map comparison. Final gates sequential: bundle `index-6P8tD69v.js` 666,543 bytes, ROM 6245/6245 (249 files), no-ROM 5956/289. V1–V12 each an AssertionError; clean patch/setup roundtrip reproduces all hashes. Game source/data restored. §41 settles the north edge (native tree border until Route4) and pre-Brock access (debug warp; both crossings tested); the outdoor-trainer tripwire is narrowed with an exhaustive ledge/source-sight proof. Grok implements (§42), Codex reviews (§43), then the user play-tests (§44). No checkpoint-05 work.

### 2026-11-08 (V3 checkpoint-03b closed) — Claude (Opus)

- The user's §36.8 play-test: "all works perfectly" (note 88 §39). Checkpoint-03, the Gym, is done. The user asked Codex to plan 04: Claude's partial trace and the method are in §40, with no source changed.


### 2026-11-08 (V3 checkpoint-03b reviewed: passed, assertions added) — Claude (Opus)

- Codex's `1a42eb8` equals the spike byte for byte, and every gate reproduced. R1, R2 and R6 survived (the display's box and outer wait, `StopAllMusic`): the code was right, so three assertions were added, and all six reviewer mutations now fail. ROM 6227/6227, no-ROM 5939/288, bundle unchanged. Note 88 §38. Next: the user's §36.8 play-test.

### 2026-11-08 (V3 checkpoint-03b implemented, awaiting Claude's review) — Codex

- Applied the Brock spike on clean `7e7e5de`; patch hash, six audit rows and manifest match. Setup twice, all 936 generated files identical. Gates once each, fully sequential, default workers: typecheck/marker pass; expected bundle `index-TKTuDyGT.js`, 666,444 bytes and SHA256; ROM 6227/6227 (248 files); no-ROM 5939 passed / 288 skipped (235 / 13 files). V1–V10 each failed with AssertionError and were restored; final manifest passes. Hashes, audit, setup, gates and every witness are in note 88 §37 and committed `impl-` logs. Handoff docs/baselines updated. Next: Claude's review (§38), then the user's play-test (§39). No badge/TM yet, as briefed; checkpoint-04 was not started.

### 2026-11-08 (V3 checkpoint-03a closed; 03b briefed for Codex) — Claude (Opus)

- The user's §32.8 play-test: "all is good" (note 88 §35). Traced and spiked 03b: Brock's talk and battle as gym leader 1, the post-battle script reset, 5 text rows, 6 new cases. No badge or `BEAT_BROCK` yet. Spike: bundle `index-TKTuDyGT.js`, ROM 6227/6227, no-ROM 5939/288, V1–V10 each an AssertionError. Briefed in §36; the patch is not applied.

### 2026-11-08 (V3 checkpoint-03a reviewed: passed, two tests added) — Claude (Opus)

- Codex stopped at a gate-order slip of its own (§33). `030d071` equals the spike byte for byte. The review ran the full ordered sequence: bundle `index-DB0JGlo2.js`, ROM 6220/6220, no-ROM 5932/288, V1–V8 each an AssertionError, and finished the deferred handoff docs. Reviewer mutations R5 and R6 found two test gaps (the game's import of the guide, the Jr. Trainer's battle): tests added, ROM 6221/6221, no-ROM 5933/288. Note 88 §34. Next: the user's §32.8 play-test.


*(Moved verbatim from STATUS.md on 2026-11-08, V3 checkpoint-03b review, DECISIONS #61.)*

### 2026-11-08 (V3 checkpoint-03a applied; verification stopped) — Codex

- Started clean at `63320f4`; patch hash, all five source audit rows, setup twice (936 files identical), and manifest match. Typecheck/build passed; bundle name, size and SHA256 match. Codex mistakenly started the marker check before the build process finished: ENOENT on dist/assets. The ROM suite also started prematurely and later passed 6220/6220 (248 files). Stopped without retries, no-ROM or V1–V8; normal handoff and baseline updates deferred. Evidence in note 88 §33 and `impl-` logs. Not ready for Claude's review. Checkpoint-03b was not started.

### 2026-11-08 (V3 checkpoint-02c closed) — Claude (Opus)

- The user's §28.8 play-test: "all checks pass" (note 88 §31). Checkpoint-02, the Museum, is done. Traced and spiked 03a: the gym guide, the statues and the Jr. Trainer, 22 text rows, 15 new cases. Spike: bundle `index-DB0JGlo2.js`, ROM 6220/6220, no-ROM 5932/288, 248 files, V1–V8 each an AssertionError. Briefed in §32; the patch is not applied.

### 2026-11-08 (V3 checkpoint-02c reviewed: passed, one test added) — Claude (Opus)

- Codex's `a25ec11` equals the spike byte for byte, and every gate reproduced. Reviewer mutations found the pop-up's drawing untested (R3–R6 survived): the code was right, so a render case and two assertions were added, and all six now fail. ROM 6205/6205, no-ROM 5917/288, the bundle unchanged. Note 88 §30. Next: the user's §28.8 play-test.

### 2026-11-08 (V3 checkpoint-02c implemented, awaiting Claude's review) — Codex

- Applied the fossil pop-up spike on clean `3dd1f1f`; six audit rows agree. Setup twice, identical; manifest passes before and after V1–V12, each an AssertionError and restored. Gates once each, sequential, default workers: typecheck/marker pass, bundle `index-CFgwpK1I.js` 665,301 bytes with the expected SHA256, ROM 6204/6204 (247 files), no-ROM 5916 passed / 288 skipped (234 / 13 files). Full evidence, hashes and all witnesses in note 88 §29 and committed `impl-` logs. Handoff docs and baselines updated. Next: Claude's review (§30), then the user's fossil play-test (§31). Checkpoint-03 was not started.

### 2026-11-08 (V3 checkpoint-02b closed) — Claude (Opus)

- The user's §24.8 play-test: "all checks tested and passed" (note 88 §27). Traced and spiked 02c, the fossil pop-ups: `DisplayMonFrontSpriteInBox`, two new pictures (527 PNGs), 11 new cases. Spike: bundle `index-CFgwpK1I.js`, ROM 6204/6204, no-ROM 5916/288, 247 files, V1–V12 each an AssertionError. Briefed in §28 for Codex or Grok; the patch is not applied.

### 2026-11-08 (V3 checkpoint-02b reviewed: passed) — Claude (Opus)

- Grok's `b32bf25` equals the spike byte for byte. Re-ran the ASM audit, setup twice and every gate: bundle `index-Bq8X1tp7.js`, ROM 6193/6193, no-ROM 5907/286. The seven parent text pointers check out against the ROM. Reviewer mutations R1–R3 were each an AssertionError. Note 88 §26. Next: the user's §24.8 play-test.

### 2026-11-08 (V3 checkpoint-02b implemented, awaiting Claude's review) — Grok 4.7

- Applied `notes/88-v3-checkpoint-02b/02b-spike.diff` (6 source files; manifest `PASS 6 source + 2 generated files + patch`). Audit (5 rows) matches `Museum1FPrintScientist2Text`, `HideObject` and the fifth Museum 1F object, `Museum2FHikerText` (`cp 101`, equal is text 3), the per-pass starter bit, and the 14 symbol addresses. Setup twice from `game/`; both runs identical; only `text_programs.json` (mirrored), SHA256 `662d70aa…00d2`. Gates (from `game/`, sequential, default workers): typecheck pass; build `index-Bq8X1tp7.js` 663,122 bytes SHA256 `2feafa70…4b79`; marker pass; ROM 6193/6193 (246 files); no-ROM 5907 pass / 286 skip (233 / 13). V1–V7 each failed as AssertionError and restored (`impl-`). §25 in note 88. Docs: CLAUDE.md, CONVENTIONS.md, ARCHITECTURE.md *Stack*, story ARCHITECTURE.md. Commit locally. Next: Claude's review (§26), then the user's §24.8 play-test (§27). 02c was not started.

### 2026-11-08 (02a closed; V3 checkpoint-02b briefed for Grok) — Claude (Opus)

- The user's re-play: "everything goes well" (§23). Spiked 02b: the Old Amber scientist and the hiker, 14 text rows, 10 new cases. Spike: bundle `index-Bq8X1tp7.js`, ROM 6193/6193, no-ROM 5907/286, V1–V7 caught. Note 88 §24. Stopped the dev server at the user's request.

### 2026-11-08 (V3 checkpoint-02a fix reviewed: passed) — Claude (Opus)

- Grok's `4161579`: code byte-identical to the spike, U1–U2 match, §21 and every handoff item present. R1 (`drawScreenTile` without its clear) caught. Gates: ROM 6183/6183, no-ROM 5897/286, bundle `index-0MnhvVCI.js`. Note 88 §22. Next: the user's §16.8 re-play.

### 2026-11-08 (V3 checkpoint-02a fix implemented, awaiting Claude's review) — Grok 4.7

- Applied `notes/88-v3-checkpoint-02a-fix/fix-spike.diff` (3 source files; manifest `PASS 3 source + patch`). Audit: `MONEY_BOX_TEMPLATE` is box (11,0)–(19,2) with "MONEY" at (13,0), columns 13–17; 12 and 18 stay border. Gates (from `game/`, sequential, default workers): typecheck pass; build `index-0MnhvVCI.js` 662,569 bytes SHA256 `fb1f25e9…9bf4`; marker pass; ROM 6183/6183 (246 files); no-ROM 5897 pass / 286 skip (233 / 13). U1–U2 each failed as AssertionError and restored (`impl-`). §21 in note 88. Docs: CLAUDE.md, CONVENTIONS.md, ARCHITECTURE.md *Stack*. Commit locally. Next: Claude's review (§22), then the user's §16.8 re-play (§23). 02b was not started.

### 2026-11-08 (02a play-test: a defect; fix briefed for Grok) — Claude (Opus)

- The user's screenshot: the border runs through "MONEY". `renderScriptMenu` drew labels with transparent glyphs (§19). Spiked the fix on `drawScreenTile`: 1 new pixel case, one mock line; bundle `index-0MnhvVCI.js`, ROM 6183/6183, no-ROM 5897/286, U1–U2 caught. Note 88 §20.

### 2026-11-08 (stale docs corrected; dev server up for the 02a play-test) — Claude (Opus)

- Docs only, at the user's request: 02a's state in STATUS, the baseline in CONVENTIONS, V3's row in PLAN, PROJECT's core flow, ARCHITECTURE's map count. The user named Grok for 02b. Next: the user's §16.8 play-test, recorded as §19, then Claude spikes and briefs 02b as §20.

*(Moved verbatim from STATUS.md on 2026-11-08, V3 checkpoint-02c review, DECISIONS #61.)*

*(Moved verbatim from STATUS.md on 2026-11-08, V3 checkpoint-03b implementation, DECISIONS #61.)*

### 2026-11-07 (V3 checkpoint-02a reviewed: passed; end of day) — Claude (Opus)

- Grok's `736675c`: code and data byte-identical to the spike, T1–T6 match, §17 and every handoff item present (no doc fixes). R1 (no NOOP after the purchase) caught by five cases. Gates: ROM 6182/6182, no-ROM 5896/286, bundle `index-BDiKPiKT.js`. Note 88 §18. End of day: the restart list is in *In progress*.


### 2026-11-07 (V3 checkpoint-02a implemented, awaiting Claude's review) — Grok 4.7

- Applied `notes/88-v3-checkpoint-02a/02a-spike.diff` (9 source files; manifest `PASS 9 source + 2 generated files + patch`). Source audit (4 rows) matches `Museum1F.asm`, `Museum1F_2.asm`, `DisplayMoneyBox` and `HasEnoughMoney`. Setup twice from `game/`; both runs identical; only `text_programs.json` (mirrored). Gates (from `game/`, sequential, default workers): typecheck pass; build `index-BDiKPiKT.js` 662,542 bytes SHA256 `7e40c593…a201`; marker pass; ROM 6182/6182 (246 files); no-ROM 5896 pass / 286 skip (233 / 13). T1–T6 each failed as AssertionError and restored (`impl-`). §17 in note 88. Docs: CLAUDE.md, CONVENTIONS.md, ARCHITECTURE.md *Stack*, story ARCHITECTURE.md. Commit locally. Next: Claude's review (§18), then the user's play-test (§16.8).

### 2026-11-07 (V3 checkpoint-02a briefed for Grok) — Claude (Opus)

- Spiked the ticket: `story/museum_1f.ts` (map script + scientist, every branch), three script commands (`moneyBox` via the Mart's layout, `ifEnoughMoney`, `subtractMoney`), the box cleared at close, 18 text rows, 12 new cases. Spike: bundle `index-BDiKPiKT.js`, ROM 6182/6182, no-ROM 5896/286, T1–T6 caught. The user: Grok implements. Note 88 §16.

### 2026-11-07 (V3 checkpoint-01 closed; checkpoint-02 planned) — Claude (Opus)

- The user's re-play: the Old Amber display seemed silent; Claude drove the game: it talks from below and from its right, the scientist blocks it from the left. The user: "all works" (§14). Stopped the leftover dev server (PID 5024). Traced checkpoint-02 and split it: 02a ticket, 02b amber + hiker, 02c fossil pop-ups (§15). No code changed.

### 2026-11-07 (V3 checkpoint-01 fix reviewed: passed) — Claude (Opus)

- Codex's `b559689`: byte-identical to the fix spike. No §12 (recorded from the paste) and no test-suite entry (added). R1 (drop `printText` from the guard) caught by the three cases. Gates: ROM 6170/6170, no-ROM 5884/286. Note 88 §13. Next: the user's §7.8 re-play.

### 2026-11-07 (V3 checkpoint-01 fix implemented, awaiting Claude's review) — Codex

- Applied `notes/88-v3-checkpoint-01-fix/fix-spike.diff` (2 source files; manifest `PASS 2 source + patch`). Source audit: `scripts/Museum1F.asm:43-67` and `scripts/Museum1F_2.asm:137-202` rows 2, 4, 5 are `text_asm; farcall PrintText; jp TextScriptEnd`. Gates (from `game/`, sequential, default workers): typecheck pass; build `index-Dsf0YB15.js` 660,773 bytes SHA256 `f8aeac02...e42b`; marker pass; ROM 6170/6170 (245 files); no-ROM 5884 pass / 286 skip (232 / 13). Hand witness: restore controller → three `AssertionError: expected null to match object`; manifest passes. Updated CLAUDE.md, CONVENTIONS.md, ARCHITECTURE.md *Stack*. STATUS updated. Commit locally.

### 2026-11-07 (V3 checkpoint-01 play-test: defect; fix briefed) — Claude (Opus)

- The user's screenshot: Museum 1F's back room silent. Two of the three should have talked (§10): `handleInteraction` returns nothing for an NPC without an extracted string, and the three `farcall` bodies have none (Claude's brief tested the table, not the talk path). Spiked the fix (7 lines + 3 cases; ROM 6170/6170, no-ROM 5884/286, bundle `index-Dsf0YB15.js`); the user chose the implementer route. Note 88 §11.

*(Moved verbatim from STATUS.md on 2026-11-05 to keep it under ~40 KB, DECISIONS #61.)*

*(Moved verbatim from STATUS.md on 2026-11-06, screen-model merge checkpoint-01, DECISIONS #61.)*

*(Moved verbatim from STATUS.md on 2026-11-06, A5f checkpoint-02, DECISIONS #61.)*

*(Moved verbatim from STATUS.md on 2026-11-07, O-53, DECISIONS #61.)*

*(Moved verbatim from STATUS.md on 2026-11-08, V3 checkpoint-02b brief, DECISIONS #61.)*

### 2026-11-07 (V3 checkpoint-01 reviewed: passed) — Claude (Opus)

- Codex's `aaa9abc`: code byte-identical to the spike, generated data matches the manifest, W1–W6 match. No §8: recorded from the pasted report. Doc fixes: ARCHITECTURE *Stack* (6173 → 6167), STATUS *Setup*'s setup row. R1 (Museum 1F's doors to Viridian) caught. Gates: ROM 6167/6167, no-ROM 5881/286, bundle `index-D-LGHgHY.js`. Note 88 §9.

### 2026-11-07 (V3 checkpoint-01 implemented, awaiting Claude's review) — Codex

- Applied `notes/88-v3-checkpoint-01/01-spike.diff` (22 source + 1 new fixture + 14 test files; manifest `PASS 22 source + 12 generated files + patch`). Source audit (4 rows): Museum/Gym object lists match ASM object order; music `cities1`/`cities1`/`gym` from `songs.asm:55-57`; Museum1F no-auto-box store and 3 `printText` calls from farcalled bodies; 25 text programs each match pret's symbol addresses. Setup ran twice from `game/`; both runs produced identical 12 generated files (3 map JSONs, `text_programs.json`, `map_sprite_sets.json`, `battle_transitions.json`, each mirrored). Gates (from `game/`, sequential, default workers): typecheck pass; build `index-D-LGHgHY.js` 660,743 bytes SHA256 `09822499...496f`; marker pass; ROM 6167/6167 (245 files); no-ROM 5881 pass / 286 skip (232 passed / 13 skipped). W1–W6 mutations each failed as AssertionError and restored. Updated ARCHITECTURE.md (storage model, test counts), CLAUDE.md (map count 24→27, baseline 6167/6167), CONVENTIONS.md (test suite + baselines), STATUS.md. Commit locally.

### 2026-11-07 (V3 checkpoint-01 briefed) — Claude (Opus)

- Spiked the three maps: extractor rows, 25 text programs from pret's symbols, music/palette/auto-box/debug warps, Brock and the Jr. Trainer filtered until 03. 19 failing cases in 13 files, each a planned change (counts, censuses, named deferrals, a shared fixture for the frozen text baselines). Spike: bundle `index-D-LGHgHY.js`, ROM 6167/6167, no-ROM 5881/286, W1–W6 caught. Note 88 §7.

### 2026-11-07 (O-53 answered: Route 3 before Brock) — Claude (Opus)

- The user: "let's go with A". DECISIONS #106; note 88's table gains checkpoint-04 (Route 3 and the east connection), Brock's win becomes 05. Next: brief V3 checkpoint-01.

### 2026-11-07 (V3 planned) — Claude (Opus)

- Deleted the untracked `pokeyellow.sym` (the user's OK; a UTF-16 copy of pret's symbol file from Codex's session). Traced V3 against `PewterGym.asm`, `Museum1F(_2).asm`, `Museum2F.asm` and the backlog: note 88, four checkpoints. Museum uses the extracted Gate tileset. V2b's `BEAT_BROCK` tripwire makes the east edge a user decision: O-53. No code changed.

### 2026-11-07 (A5f play-tested: A5f and A5 closed) — Claude (Opus)

- The user ran note 87 §24.8's full A5f play-test: "done, all pass". Recorded as §27; closed A5f and A5 in STATUS, PLAN, PROJECT and CLAUDE.md. No code changed. Next: plan V3.

### 2026-11-07 (A5f checkpoint-05 reviewed: passed) — Claude (Opus)

- Codex's `f700d96`: code byte-identical to the spike, Z1–Z3 match, §25 and logs present. Doc fixes: the `catch_demo` state line, the `catch_demo.test.ts` suite entry, the census row, two file-table rows. R2 caught; R1 (evolution font) survives: a pre-existing evolution-screen test gap, logged in note 57. Gates: ROM 6160/6160, no-ROM 5878/282, bundle `index-DdDyee21.js`. Note 87 §26. Next: the full A5f play-test (§24.8).

### 2026-11-07 (A5f checkpoint-05 implemented, awaiting Claude's review) — Codex

- Applied `notes/87-a5f-checkpoint-05/05-spike.diff` (16 entries incl. 3 deleted files; manifest `PASS 16 files + patch`). Source audit (4 rows): no remaining imports of deleted files; `battle_ui.ts` survivors have live callers (evolution/Pokédex); `battleTextPages` no production caller (row 61 → `text_printer.test.ts`); `battle_menu.test.ts` inlines ASM frame constants (core.asm `.doSimulatedMenuInput` `ld c, 20`, list_menu.asm `DisplayListMenuID` 10 frozen + `Delay3`, `DisplayListMenuIDLoop` 20 on first entry when `wBattleType ≠ 0`). Gates (from `game/`, sequential, default workers): typecheck pass; build `index-DdDyee21.js` 660,489 bytes SHA256 `4d2b80aa...3465a`; marker pass; ROM 6160/6160 (245 files); no-ROM 5878 pass / 282 skip (232 passed / 13 skipped). Z1–Z3 mutations each failed as AssertionError and restored. Updated battle ARCHITECTURE.md (Catch demo, A5e census, file table), context/ARCHITECTURE.md (battle module, catch_demo state), CONVENTIONS.md (test suite + baselines), CLAUDE.md (baseline). STATUS updated. Commit locally.

### 2026-11-07 (A5f checkpoint-04 play-tested; checkpoint-05 briefed) — Claude (Opus)

- The user's §20.8 play-test: "all passes" (note 87 §23). Traced and spiked checkpoint-05: three files deleted, the `catch_demo` state, `battle_ui.ts` cut to what evolution and the Pokédex use, `battleTextPages` retired with its last caller (08b manifest row 61 → the text printer's para witness), the old music case replaced on the session path. Spike: bundle `index-DdDyee21.js`, ROM 6160/6160, no-ROM 5878/282, Z1–Z3 caught. Note 87 §24, backlog entry for three now-unread text keys.

### 2026-11-07 (A5f checkpoint-04 reviewed: passed) — Claude (Opus)

- Codex's `9013024`: code byte-identical to the spike, witnesses match. No §21 and uncommitted witness logs: §21 recorded from the pasted report, logs committed. Doc fixes: a split table row in `context/ARCHITECTURE.md`, four stale battle ARCHITECTURE rows. R1 (default `wBattleType` 1) caught by 10 cases. Gates: ROM 6173/6173, no-ROM 5891/282, bundle `index-CNkqeDax.js`. Note 87 §22. Next: the user's play-test (§20.8).

### 2026-11-07 (A5f checkpoint-04 implemented, awaiting Claude's review) — Codex

- Applied `notes/87-a5f-checkpoint-04/04-spike.diff` (7 files, manifest `PASS 7 files + patch`). Source audit (4 rows) verified against pret ASM: PalletTown/ViridianCity scripts set `wBattleType`; core.asm types 3/4 skip `AnyPartyAlive`; battle_menu.ts/battle_item_ball.ts have the simulated input, one-ball list, and demo branches; LoadEnemyMonData sets seen flag, end_of_battle.asm skips evolution/mood for `wBattleResult ≠ 0`. Gates (from `game/`, sequential, default workers): typecheck pass; build `index-CNkqeDax.js` 669,177 bytes SHA256 `81bc7f4f...9fb6`; marker pass; ROM 6173/6173 (246 files); no-ROM 5891 pass / 282 skip (233 passed / 13 skipped). Y1–Y4 mutations each failed as AssertionError and restored. Updated battle ARCHITECTURE.md (Catch demo section, A5e census), context/ARCHITECTURE.md (battle module row, catch_demo state), CONVENTIONS.md (test suite + baselines), CLAUDE.md (baseline). STATUS updated. Commit locally.

### 2026-11-07 (A5f checkpoint-03 play-tested; checkpoint-04 briefed) — Claude (Opus)

- Ran the dev server for the user's §16.8 play-test; the user reported it done with no failure (note 87 §19). Traced and spiked checkpoint-04: the engine already has every demo branch, so the bridge gains `wBattleType`, `LiveBattleEncounter` a demo kind, and `main`'s `catchDemo` starts a real session. One planned test change (four rows in one file), four new cases. Spike: bundle `index-CNkqeDax.js`, ROM 6173/6173, no-ROM 5891/282, Y1–Y4 caught. Note 87 §20, `04-spike.diff`, the manifest and runner.

### 2026-11-06 (A5f checkpoint-03 reviewed: passed; end of day) — Claude (Opus)

- Codex's `ccf0119` (the user gave 03 to Codex): byte-identical to the spike, witnesses match, archive verbatim. R1 (a wrong tink ID) caught. Gates: ROM 6169/6169, no-ROM 5887/282, bundle `index-acc-zS92.js`. Fixed one census row (the catch's poof is live). Note 87 §18. End of day: next is the user's catch play-test (§16.8), then plan checkpoint-04.

### 2026-11-06 (A5f checkpoint-03 implemented, awaiting Claude's review) - Codex

- Applied the exact five-file patch at `4c51968`; manifest PASS, four-row source audit agrees. Only section 16.4's planned test changes; no snapshots or generated data changed.
- Ordered gates once, default workers: typecheck/build/marker pass; ROM 6169/6169 (245 files), no-ROM 5887 pass / 282 skip. Bundle `index-acc-zS92.js`, 671,418 bytes, SHA256 `cc506c53...31b4`. X1-X3 each caught by an AssertionError and restored. Report: note 87 section 17. Claude reviews next; user play-test follows. Checkpoint-04 not started.

### 2026-11-06 (A5f checkpoint-03 briefed for Grok) — Claude (Opus)

- Spiked the live binding (one sub-animation host with the ball sounds; two sounds preloaded). Seven planned test changes in three files, each matching checkpoint-02's ledgers; `wNumShakes` now ends 0; live sound order pinned. ROM 6169/6169, no-ROM 5887/282, bundle `index-acc-zS92.js`, X1–X3 caught. Note 87 §16.

### 2026-11-06 (A5f checkpoint-02 reviewed: accepted) — Claude (Opus)

- Grok's `ca7239b`: byte-identical to the spike, witnesses match, archive verbatim. R1 (GROWL's table ID) caught by the source-table test. Gates: ROM 6169/6169, no-ROM 5887/282, bundle `index-hN_k_3SH.js`. Note 87 §15. Next: brief checkpoint-03.

### 2026-11-06 (A5f checkpoint-02 implemented, awaiting Claude's review) — Grok 4.7

- Applied `02-spike.diff` on `f7cdd24`. Manifest PASS, two files. The five-row audit agrees (note 87 §14). No existing test, snapshot, session or data change.
- Gates once, default workers: typecheck, build, 09c marker, ROM 6169/6169 (245 files), no-ROM 5887 pass / 282 skip (232 passed / 13 skipped). Bundle `index-hN_k_3SH.js`, 671,318 bytes, SHA256 `5c1cc152c3209ea10dfb655a4f0c8a2985df253c5b2cfa24f342aefcc90f0439`. W1–W10 each an AssertionError and restored. Checkpoint-03 not started.
- Archived 2 oldest session entries verbatim to HISTORY.md (DECISIONS #61).

### 2026-11-06 (A5f checkpoint-02 briefed for Grok) — Claude (Opus)

- Spiked the toss and shake special effects (unused; `BLOCKBALL_ANIM` has none, by the table): ROM 6169/6169, no-ROM 5887/282, bundle `index-hN_k_3SH.js`, 15 new cases, no existing test change. W1–W10 caught as assertions (W5 and the block case revised after two first tries were caught only by thrown errors). Note 87 §13, `02-spike.diff`, manifest, runner.

### 2026-11-06 (A5f checkpoint-01 reviewed: accepted) — Claude (Opus)

- Grok's `52310a9`: code byte-identical to the spike, manifest PASS 15, witnesses match, docs per §9. R1 (a corrupted `tink.json` frequency) caught by the source-encoding test. Gates: bundle unchanged, ROM 6154/6154, no-ROM 5872/282. Note 87 §12. Next: brief checkpoint-02.

*(Moved verbatim from STATUS.md on 2026-11-07, A5f checkpoint-05 review, DECISIONS #61.)*

### 2026-11-06 (A5f checkpoint-01 implemented, awaiting Claude's review) — Grok 4.7

- Applied `01-spike.diff` on `8e3ee56`. Manifest PASS, 15 files. Setup twice, byte-identical: six generated files only. The four-row audit agrees (note 87 §11). No engine code, preload or snapshot change.
- Gates once, default workers: typecheck, build, 09c marker, ROM 6154/6154 (244 files), no-ROM 5872 pass / 282 skip (231 passed / 13 skipped). Bundle unchanged, `index-BOisyFSK.js`, 670,274 bytes, SHA256 `886fa0103aa8f102924494435d35de6c8dda4c1af71a24d3d0079e076b6d2742`. M1–M5 each an AssertionError and restored. Checkpoint-02 not started.

### 2026-11-06 (A5f planned; checkpoint-01 briefed for Grok) — Claude (Opus)

- Traced what A5f still needs: `ItemUseBall` and the toss sequence are live; the ball's OAM sub-animations ($C1–$C6) and their special effects are zero-frame, and the demos still use the old renderer. Ball animations play whatever the option says (`MoveAnimation` → `TossBallAnimation` first). Spiked checkpoint-01 (data): setup twice identical, bundle unchanged, ROM 6154/6154, no-ROM 5872/282, M1–M5 caught (two filter bugs fixed in the runner). Wrote note 87, `01-spike.diff`, the manifest and runner; DECISIONS #105; a backlog entry (`wGrassRate`).

### 2026-11-06 (screen-model merge play-tested: done) — Claude (Opus)

- The user ran note 86 §11.7's five checks and reported "all passes". Recorded as §14; closed the merge in STATUS, PROJECT, CLAUDE.md, DECISIONS #104 and note 57. No code changed. Next: plan A5f.

### 2026-11-06 (screen-model merge checkpoint-02 reviewed: passed) — Claude (Opus)

- Grok's `869b3ee` equals the spike byte for byte; manifest PASS; witness counts and restores match the planner's. R1 (`cells` returning the shown copy) caught by 12 cases. Gates: bundle `index-BOisyFSK.js`, ROM 6149/6149, no-ROM 5872/277. Note 86 §13. Next: the user's play-test (§11.7).

*(Moved verbatim from STATUS.md on 2026-11-07, A5f checkpoint-05 brief, DECISIONS #61.)*

### 2026-11-06 (screen-model merge checkpoint-02 implemented, awaiting Claude's review) — Grok 4.7

- Applied `02-spike.diff` on `70424ae`. Manifest PASS, three files. The four-row audit agrees (note 86 §12). No test, snapshot, renderer or data change.
- Gates once, default workers: typecheck, build, 09c marker, ROM 6149/6149 (244 files), no-ROM 5872 pass / 277 skip (231 passed / 13 skipped). Bundle `index-BOisyFSK.js`, 670,274 bytes, SHA256 `886fa0103aa8f102924494435d35de6c8dda4c1af71a24d3d0079e076b6d2742`. W1–W12 failure counts match §11.5; each is an AssertionError and was restored. A5f not started.

*(Moved verbatim from STATUS.md on 2026-11-07, A5f checkpoint-04 review, DECISIONS #61.)*

### 2026-11-06 (screen-model merge checkpoint-02 briefed for Grok) — Claude (Opus)

- Fresh spike at `a87637b` (byte-identical to the 01-time preview): typecheck clean, bundle `index-BOisyFSK.js`, ROM 6149/6149, no-ROM 5872/277, no test changed. W1–W12 each caught by existing tests (the first runner missed W1 by omitting `battle_effects.test.ts`; a full run failed 37). Wrote note 86 §11, `02-spike.diff`, the manifest and runner.

### 2026-11-06 (screen-model merge checkpoint-01 reviewed: accepted) — Claude (Opus)

- Grok's `0eca04e`: manifest PASS, only the test imports the core, report and witnesses agree, the STATUS archive is verbatim. R1 (shown aliasing wTileMap) caught by 8 cases. Gates: bundle unchanged, ROM 6149/6149, no-ROM 5872/277. Note 86 §10. Next: brief checkpoint-02.

*(Moved verbatim from STATUS.md on 2026-11-07, A5f checkpoint-04 brief, DECISIONS #61.)*

### 2026-11-06 (screen-model merge checkpoint-01 implemented, awaiting Claude's review) — Grok 4.7

- Applied `01-spike.diff` on `1bc787f`. Manifest PASS. The four-row audit agrees (note 86 §9). Nothing imports `screen_model.ts`.
- Gates once, default workers: typecheck, build, 09c marker, ROM 6149/6149 (244 files), no-ROM 5872 pass / 277 skip (231 passed / 13 skipped). Bundle `index-CW6CErI9.js`, 670,718 bytes, SHA256 `0f66990479c1be52952236a1345155e1ce2d93ff28601ec8ba9c5dee582d2bca`, unchanged. M1–M8 each failed as an AssertionError and were restored (`grok-mutation-M*.log`). Checkpoint-02 not started.

### 2026-11-06 (screen-model merge planned; checkpoint-01 briefed for Grok) — Claude (Opus)

- The user chose a shared core (renderers unchanged). Traced the three models: the tile map's thirds, the copy queue and the message-box capture match line for line. Spiked both checkpoints: 01 alone keeps the bundle byte-identical, ROM 6149/6149, no-ROM 5872/277, M1–M8 caught; 01+02 also pass with no existing test changed (bundle `index-BOisyFSK.js`). Wrote note 86, `01-spike.diff`, the manifest, the mutation runner and the 02 preview; DECISIONS #104 amended.

### 2026-11-06 (O-52 answered: screen-model merge before A5f) — Claude (Opus)

- The user: "we can do that before A5f". Recorded as DECISIONS #104; queued the merge as row 1, ahead of A5f. Next: plan it.

### 2026-11-06 (A5e checkpoint-09 play-tested: A5e closed) — Claude (Opus)

- The user ran note 85 §7's nine checks and reported "all passes". Recorded as §12; closed checkpoint-09 and A5e in STATUS, PLAN, PROJECT, CLAUDE.md, note 75 and the battle ARCHITECTURE. No code changed. Next: plan A5f. Open: O-52 (the screen-model merge's place).

### 2026-11-06 (A5e checkpoint-09 reviewed: passed) — Claude (Opus)

- Codex's `ad64da2` equals the spike byte for byte; manifest PASS, docs per §5–§6. Fixed 10 more not-live comment lines (the brief's sweep gap; seven were Codex's findings) and two ARCHITECTURE lines, comment-only against `ad64da2`. Gates: ROM 6131/6131, no-ROM 5854/277, bundle unchanged. R1 (an extractor key rename) caught by the checker. Note 85 §11. Next: the user's full A5e play-test (§7).

### 2026-11-06 (A5e checkpoint-09 implemented, awaiting Claude's review) - Codex

- Applied the exact 69-file comment patch at `85455ce`; manifest PASS, all nine audit classes agree. Carry census and note75 handoff updated. Ordered gates once: checker/typecheck/build/marker pass; ROM 6131/6131, no-ROM 5854/277; bundle unchanged. W1-W4 caught and restored byte-for-byte; evidence and report in note85 section 10.
- No executable code, tests, data or snapshots changed. Claude reviews next; the full A5e play-test remains pending. A5e stays open; A5f not started.

### 2026-11-06 (A5e checkpoint-09 planned and briefed for Codex) — Claude (Opus)

- Traced 09: every production battle file is reached from `main.ts`; no intro code is left to retire; composition is already pinned. Spiked the comment census (89 lines, 69 files) and reverted: checker PASS, bundle `index-CW6CErI9.js` byte-identical, ROM 6131/6131, no-ROM 5854/277. Four mutations witnessed (W3 shows a comment-only change can still fail a source-reading test). Wrote note 85, `09-spike.diff`, the manifest and both checkers; DECISIONS #103.

### 2026-11-06 (A5e checkpoint-08c play-tested: closed) — Claude (Opus)

- The user ran note84 §7 on 127.0.0.1:5173 and reported "all checks pass". Recorded as note84 §10; closed 08c in STATUS, PROJECT, PLAN, CONVENTIONS, both ARCHITECTURE files and CLAUDE.md. No code changed, no gates re-run. Next: plan checkpoint-09 for Codex.

### 2026-11-05 (A5e checkpoint-08c code review passed) - Codex

- Reviewed Grok's `478f45f`: seven hashes exact, source audit agrees, twelve witness records match; no blocking findings. Ordered gates re-run: ROM 6131/6131, no-ROM 5854/277, bundle unchanged. Reviewer mutation R1 (wrong Transform back-picture species source) caught and restored.
- Note84 section 9 records the review. No source/test changes. User play-test (section 7) pending; 08c stays open. Updated all seven context files for the end-of-day stop; archived three oldest session entries under #61.

### 2026-11-05 (A5e checkpoint-08c implemented) — Grok 4.7

- Applied `08c-spike.diff` at `2fef447`. Seven product files; hashes match the manifest. The twelve-item ASM audit agrees (note 84 §8). Twelve mutations (`grok-mutation-W*.log`) each failed as an AssertionError and were restored. No snapshot, data, or static edits.
- Gates once, default workers, from `game/`: typecheck, build, 09c marker, ROM 6131/6131, no-ROM 5854 pass / 277 skip, 243 files. Bundle `index-CW6CErI9.js`, 670,718 bytes, SHA256 `0f66990479c1be52952236a1345155e1ce2d93ff28601ec8ba9c5dee582d2bca`. Awaiting Codex review. No play-test.

### 2026-11-05 (A5e checkpoint-08c spiked and briefed for Grok) - Codex

- Prepared note84 and a seven-file spike: live picture ports, session-local assets, existing crash shake, debug party/enemy move setup. ROM 6131/6131, no-ROM 5854/277, 243 files; 12 assertion-based mutations caught. No existing snapshot changes.
- Captured patch/hashes/logs, restored all game source and rebuilt the baseline bundle. Grok implements, Codex reviews (#102); user play-test afterwards. Checked-in baseline remains 6114/6114. Archived the oldest three session entries under #61.

### 2026-11-05 (codebase and context study) — Codex

- Read the project rules, live handoff, architecture, roadmap, conventions, recent decisions and note 83; traced runtime initialization, ticks, battle sessions/host, picture variants, text, extraction and saves.
- Study only; no implementation slice claimed and no tests run. The recorded baseline remains ROM 6114/6114, no-ROM 5837/277. Next remains Claude's checkpoint-08c spike and brief.

### 2026-11-05 (A5e checkpoint-08b reviewed) — Claude (Opus)

- Reviewed Grok's `3a85e44`: scope, hashes, audit and mutation logs match §8. Re-ran the gates: ROM 6114/6114, no-ROM 5837/277, bundle unchanged. Reviewer mutations R1 (wrong copy side, caught as TypeErrors) and R2 (BG transfer left off) were caught. Accepted in note 83 §10; archived old STATUS entries.

### 2026-11-05 (A5e checkpoint-08b implemented) — Grok 4.7

- Applied `08b-spike.diff`. `battle_pic_variants.ts` and 21 no-ROM tests are new; `battle_init.ts` only exports `placePicture`. The eleven-item ASM audit agrees (note 83 §9). Ten mutations each failed as specified and were restored. Every failure is an AssertionError.
- Gates once, default workers: typecheck, build, 09c marker, ROM 6114/6114, no-ROM 5837 pass / 277 skip, 242 files. Bundle unchanged, `index-ZrEHQMBj.js`, 664,949 bytes, SHA256 `88c6c91aaab26c07264dc9016d0daa1a8583f8fa02483f7f3a5798738ca7f08b`. Report is note 83 §9. Unused, so no play-test. Awaiting Claude's review.

### 2026-11-05 (A5e checkpoint-08b spiked and briefed) — Claude (Opus)

- Spiked `battle_pic_variants.ts` (250 lines) and 21 tests, then reverted. There was no `BattleScreen` or renderer change and no existing test moved, so no split. `ChangeMonPic`'s `.done` runs SET_PAL_BATTLE; the port's MissingNo throw is pre-existing. ROM 6114/6114, no-ROM 5837/277, bundle unchanged. 10 mutations, AssertionErrors only. Wrote note83 §8 and `08b-spike.diff`.

### 2026-11-05 (A5e checkpoint-08a reviewed: accepted) — Claude (Opus)

- Reviewed Grok's `ca3551b`: hashes exact, audit agrees, setup leaves no diff. Gates re-run: ROM 6093/6093, no-ROM 5816/277, bundle `index-ZrEHQMBj.js`. Reviewer mutation R1 (rows reversed) caught. Wrote note83 §7. Next: spike and brief 08b.

### 2026-11-05 (A5e checkpoint-08a implemented) — Grok 4.7

- Applied the code hunks of `08a-spike.diff` and ran setup twice. Only `battle_animations.json` and its static mirror changed; the second run matched the first. The four-item ASM audit agrees (note 83 §6). Six mutations each failed as specified and were restored. M5 and M6 also surface the extractor `Error`.
- Gates once, default workers: typecheck, build, 09c marker, ROM 6093/6093, no-ROM 5816 pass / 277 skip, 241 files. Bundle `index-ZrEHQMBj.js`, 664,949 bytes, SHA256 `88c6c91aaab26c07264dc9016d0daa1a8583f8fa02483f7f3a5798738ca7f08b`. Report is note 83 §6. Data only, so no play-test. Awaiting Claude's review.

### 2026-11-05 (A5e checkpoint-08 planned; 08a briefed) — Claude (Opus)

- Inventoried every placeholder cue against the ASM (note83 §1.1). The user kept #94's boundary for the ON path (#101). `updateSprites` is the cartridge's battle no-op; the crash shake is already ported.
- Split 08 into 08a/b/c. Spiked 08a (MinimizedMonSprite read from AnimationMinimizeMon's operands): setup twice, one JSON. ROM 6093/6093, no-ROM 5816/277, bundle `index-ZrEHQMBj.js`; 6 mutations. Reverted; wrote note83 and `08a-spike.diff`.

### 2026-11-05 (A5e checkpoint-07 play-tested: closed) — Claude (Opus)

- The user passed all six note82 §5 checks ("all checked, all working well"); the poof and its sound are confirmed. Wrote note82 §9 and closed 07 here, in note75, CLAUDE.md and the docs. Next: plan checkpoint-08.

### 2026-11-05 (debug panel: DV inputs) — Claude (Opus)

- The user asked for it during 07's play-test. `debug.ts` only: **Add** and **Replace** take Atk/Def/Spd/Spc DVs (0–15; the HP DV is derived), passed to `createPokemon`. Typecheck clean; no-ROM 5816/273; ROM 6089/6089. The bundle moves to `index-BVX0wFAN.js`, 664,949 bytes (debug code only; note82's `KIV9XXwR` was 07's own gate). Answered: a level-6 Mew at DVs 0 is 28 HP, 17 in every other stat.

### 2026-11-05 (A5e checkpoint-07 reviewed: accepted) — Claude (Opus)

- Reviewed Grok's `2bd65e6`: hashes exact, audit agrees, logs witness-only. Re-ran the gates: ROM 6089/6089, no-ROM 5816/273, bundle `index-KIV9XXwR.js` 664,311. Reviewer mutation R1 (OFF also runs ShareMoveAnimations) caught. Wrote note82 §8. Next: the user's play-test (note82 §5).

### 2026-11-05 (A5e checkpoint-07 implemented) — Grok 4.7

- Applied `notes/82-a5e-checkpoint-07/07-spike.diff`. The six hashes matched. The six-item ASM audit agrees (note 82 §7). Eight mutations each failed as specified and were restored; Q1's Route 1 session failure is the one snapshot mismatch.
- Gates once, default workers: typecheck, build, 09c marker, ROM 6089/6089, no-ROM 5816 pass / 273 skip, 241 files. Bundle `index-KIV9XXwR.js`, 664,311 bytes, SHA256 `7f35ecdda3d7b509bc4642557393030b7716b7ea05f79ff89ae55d6e1d34e421`. Report is note 82 §7. Awaiting Claude's review and the user's play-test (note 82 §5).

### 2026-11-05 (A5e checkpoint-07 planned) — Claude (Opus)

- Traced `MoveAnimation`'s ON branch and `ShareMoveAnimations`, plus all three `SendOutMon` callers. Each calls `ClearSprites` first, so no ball OAM shows beside the poof (port probe: 63/63 empty). The stale `wAnimationType` gives a silent shake after a faint replacement. The enemy-side poof is A5f's, correcting note81 §10.2.
- Spiked and reverted: 6 files, 3 planned fallouts, 5 new tests. ROM 6089/6089, no-ROM 5816/273, bundle `index-KIV9XXwR.js` 664,311. 8 mutations. Live, ON reaches the menu 10 frames after OFF. Wrote note82 and `07-spike.diff`, plus DECISIONS #100. No game code committed.

### 2026-11-05 (A5e checkpoint-06b reviewed: accepted) — Claude (Opus)

- Reviewed Grok's `d33fb4a`: hashes exact, audit agrees, logs witness-only. Re-ran the gates: ROM 6084/6084, no-ROM 5811/273, bundle unchanged. Reviewer mutation R2 (palette reset hoisted out of the tile loop) caught by 4 synthetic cases; the real player-side poof never reaches X ≥ 88, so 07 should pin the enemy side. Wrote note81 §10. Checkpoint-06 closed. Next: plan 07.

### 2026-11-05 (A5e checkpoint-06b implemented) — Grok 4.7

- Applied note 81's spike (two new files, hashes matched) and audited it against pret. Ten mutations each failed with an AssertionError and were restored. No data change.
- Gates once, default workers: typecheck, build, 09c marker, ROM 6084/6084, no-ROM 5811 pass / 273 skip, 241 files. Bundle `index-JN4Ut5jo.js`, 659,202 bytes, unchanged. Report is note 81 §9. Nothing visible, so no play-test. Awaiting Claude's review. Next is checkpoint-07's plan.

### 2026-11-05 (A5e checkpoint-06b spiked and briefed) — Claude (Opus)

- Spiked the player (`battle_subanimation.ts`, 202 lines, plus 27 tests), then reverted. The one first-run failure (a published atlas that later changed) is fixed with copy-on-write. Gates: ROM 6084/6084, no-ROM 5811/273, bundle unchanged, no existing test touched. 10 mutation witnesses, all plain AssertionErrors.
- New trace facts: `hROMBankTemp` = `hBaseTileID`; the 1-entry reverse do-while loops 256 times. Wrote note81 §8 and `06b-spike.diff`. No game code committed.

### 2026-11-05 (A5e checkpoint-06a reviewed: accepted) — Claude (Opus)

- `6dc7d5a`: scope and all 5 hashes match. Re-ran the gates: ROM 6057/6057, no-ROM 5784/273, bundle unchanged, marker check passes. Reviewer mutation R1 (file offset instead of CPU address) caught. No findings; 06a is closed. Next: 06b's spike and brief.

### 2026-11-05 (A5e checkpoint-06a implemented) — Grok 4.7

- Applied note 81's spike (three files, hashes matched), audited it against pret, and ran setup twice. Only `battle_animations.json` and its mirror changed. Five mutations each failed with an AssertionError and were restored.
- Gates once, default workers: typecheck, build, 09c marker, ROM 6057/6057, no-ROM 5784 pass / 273 skip, 240 files. Bundle `index-JN4Ut5jo.js`, 659,202 bytes, unchanged. Report is note 81 §6. Nothing visible, so no play-test. Awaiting Claude's review. Next is 06b's brief.

### 2026-11-05 (A5e checkpoint-06 planned: split; 06a briefed) — Claude (Opus)

- Traced `PlayAnimation` → `LoadSubanimation` → `PlaySubanimation` → `DrawFrameBlock`, `LoadMoveAnimationTiles` and the poof's sound. The player stores two ROM addresses in WRAM that 05's data lacks, so 06 splits into 06a (data) and 06b (the player) (#99). Also found the animation WRAM aliases (`D07C`, `D08A`, `D09E`).
- Spiked 06a, then reverted: ROM 6057/6057, no-ROM 5784/273, bundle unchanged, 5 mutation witnesses (05's surviving C2–C4 now caught). Wrote note81 (06a brief, 06b outline) and `06a-spike.diff`. No game code changed.

### 2026-11-05 (A5e checkpoint-05 reviewed: accepted) — Claude (Opus)

- `eb9bd6e`: scope and all 13 hashes match the brief. Re-ran the gates: ROM 6054/6054, no-ROM 5784/270, bundle unchanged, marker check passes.
- Four reviewer mutations: C1 (dropped sort) caught; C2–C4 (empty sub-animation, pointer range, 40-tile cap) survive. Those are non-blocking guard gaps; three test cases carry into the next brief (note 80 §6). Checkpoint-05 is closed. Next: plan 06.

### 2026-11-05 (A5e checkpoint-05 implemented) — Grok 4.7

- Applied note 80's spike (nine files, hashes matched), audited it against pret, and ran setup twice. Only the four new JSON files appeared. Six mutations each failed with an AssertionError and were restored.
- Gates once, default workers: typecheck, build, 09c marker, ROM 6054/6054, no-ROM 5784 pass / 270 skip, 240 files. Bundle `index-JN4Ut5jo.js`, 659,202 bytes, unchanged. Report is note 80 §5. Nothing visible, so no play-test. Awaiting Claude's review. Next is checkpoint-06's plan.

### 2026-11-05 (docs refreshed; A5e checkpoint-05 planned) — Claude (Opus)

- Fixed the stale A5e lines in both ARCHITECTURE docs, CONVENTIONS and PROJECT (`5923672`).
- Traced the poof (`SendOutMon` → `BallPoofAnim` → `Subanim_0BallPoofEnemy`, HFLIP + 40 px on the player's side; `DoPoofSpecialEffects` → `SFX_BALL_POOF` $93). Spiked the extractor and tests, then reverted: 3 first-run failures (2 census pins, 1 spike-test bug), final ROM 6054/6054 and no-ROM 5784/270, bundle byte-identical, 6 mutation witnesses.
- Wrote note80 (trace, brief, `spike.diff`), DECISIONS #98, and a backlog entry (the gyms' wrong-bank poof). No game code changed. Next: Grok implements note80 §4.

### 2026-11-04 (A5e checkpoint-04b reviewed: accepted) — Claude (Opus)

- Re-ran all gates at 090e05b: ROM6038/6038, no-ROM5781/257, bundle `index-JN4Ut5jo.js` 659,202 bytes, markers PASS.
- Two probes (3 dark frames; no `$FF` registers) both caught. Three non-blocking findings (note79 §10). User play-test passed the same night: checkpoint-04 closed. Next: plan checkpoint-05.

### 2026-11-04 (A5e checkpoint-04b implemented) - Codex

- Applied only §8.14's session register assignment and specified comment; no tests or snapshots changed. Finished note79 §9 and completion docs, including §8.13/§8.14 departures.
- All five ordered gates passed once from game/, default workers: typecheck/build/markers; ROM6038/6038, no-ROM5781/257, 239 files. Bundle `index-JN4Ut5jo.js`, 659,202 bytes (SHA256 in §9.7). 04b implemented, awaiting Claude's review and the user's play-test. Local commit only.

### 2026-11-04 (A5e checkpoint-04b resume; stopped at ROM gate) - Codex

- Applied §8.13's exact copy fix and corrected §9 encoding. Typecheck, build and bundle-marker check passed once from game/; bundle index-BlAefkm4.js, 659,151 bytes (hash in note79 §9.6).
- ROM gate: 6037 pass / 1 fail, 239 files. New production-session test sees 38 white frames, expected 3. Stopped under §8.8 without rerun or no-ROM gate. Completion status deferred.

### 2026-11-04 (A5e checkpoint-04b takeover; stopped) ? Codex

- Confirmed only 11 init snapshot failures; preserved inherited implementation. Applied ?8.12 audit rules; fresh init/start/Route1/pixel audits passed, then updated their snapshots (11/16/1/1). All seven mutations produced assertion witnesses and were restored.
- Typecheck failed TS2769 in inherited presentation code; stopped per explicit user instruction. Remaining gates and completion status deferred. Note79 ?9 records ownership, both previous stops/rulings, current stop and hashes.

### 2026-11-04 (A5e checkpoint-04b briefed; O-51 answered) — Claude (Opus)

- O-51: Pan Docs + SameBoy's hardware-measured LCD code: white while off and for the first frame after LCD-on. Counted Yellow's LCD-off work at ≈ 33,000 M-cycles ≈ 1.88 frames → two `'dark'` ticks, three white presented frames, no sound updates (DECISIONS #97).
- Spike on 04a (reverted; the patch is kept outside the repo; isolated worktrees): 36 failures in 6 files, all classified. Route 1 under a DIV control: result, texts, frames and writes identical shifted +78; no-music audio identical shifted +76 (`compare-route1.py`). Opening-frame pixels: 101 party-ball pixels from the slide's OBP0 `$E4`. Misty passes under the control.
- Wrote note 79 §8 (the 04b brief) and #97. No game code changed. Next: an implementer runs 04b.

### 2026-11-04 (codebase orientation) — Codex

- Read the project guidance, current status and engine/battle architecture. No implementation or tests; 04b remains unstarted.

### 2026-11-04 (A5e checkpoint-04a reviewed and accepted) — Claude (Opus)

- Reviewed `2bb547d`: the diff is exactly note 79 §4; unbound `BattleHost.step()` unchanged; capture and timing off the bundle. Re-ran every gate: identical bundle hash, ROM 6033/6033, no-ROM 5776/257.
- Three extra probes: anchor 153 passes all behavior (confirms 146–153 equivalence), anchor 145 fails 8, a non-copying capture fails 4. Two non-blocking test findings go into 04b's brief (note 79 §7). CLAUDE.md baseline updated. Accepted.

### 2026-11-04 (A5e checkpoint-04a implemented; accepted, see above) — Grok 4.7

- Implemented note 79 §4 only. Serviced boundaries anchor at LY 146. `disableLCD` yields that deferred VBlank as one serviced frame. `BattleHost.bindRaster` seals before VBlank; `IntroRasterCapture` stays off the bundle. No production caller. 04b not started.
- Nine mutations, each a plain AssertionError, restored byte-for-byte (`notes/79-a5e-checkpoint-04a/codex-mutation-*.log`). One type narrowing in the new live test (`Frame` vs `boundary`'s serviced/held), then the ordered gates once: typecheck, build, 09c marker, ROM 6033/6033, no-ROM 5776 pass / 257 skip, 239 files. Bundle `index-pI5Lpy08.js`, 655,527 bytes. Report is note 79 §6.
- Nothing visible changes, so no play-test. Local commit, never pushed. Next: Claude reviews.

### 2026-11-04 (A5e checkpoint-04 planned) — Claude (Opus)

- User moved planning to Claude, implementation to Codex (#95). Traced core.asm/lcd.asm/vblank.asm/oam_dma.asm: post-VBlank
  CPU resumes at LY146+, and DisableLCD's masked VBlank is deferred (serviced), not dropped, which corrects 03b (#96).
- Two throwaway spikes, both reverted: the live switch breaks 34 tests in 4 files (04b, §5.2); the timing correction
  changes exactly 7 of 03b's 21 cases. Wrote note79: trace, 04a brief (14 new tests, 9 mutations), 04b outline.
- Backlog: other DisableLCD ports, O-51. No game code changed. Next: Codex implements 04a.

### 2026-11-04 (O-50 answered) — Claude (Opus)

- Studied the context and code. The user chose a separate slice for attack move animations → DECISIONS #94; added an
  unscheduled queue row and refreshed the O-50 mentions. Docs only, no tests run. Next is unchanged: Codex plans04.
- The user then chose a **full** pret `move_anim` interpreter for that slice: #94 amended, PROJECT's non-goal removed.

### 2026-11-03 (R-SYNC complete after the authorized historical-reader shims) — Codex

- Confirmed ref/baseline; applied141 replacements in50 files and regenerated only two one-key JSON changes. Stopped correctly on four historical-reader failures; resumed with exactly note78 §6.1's four shims. Fixed the stop-entry encoding; frozen history/pin unchanged.
- All resumed gates pass first run/default workers: old-name count8 in the four shims, typecheck, ROM6019/6019, no-ROM5762/257, build. Both mutation witnesses fail as required and restore byte-for-byte. Bundle655,183 bytes; full hash/report in note78 §7.
- Row0 removed; one local slice commit, never pushed. Next is checkpoint-04 planning, still unstarted/unbriefed; O-50 remains open. Logs in `%TEMP%/pkmn-rsync-*.log`; no later checkpoint work.

### 2026-11-03 (refs pulled; pret rename sync planned) — Claude (Opus)

Ran `./pull-refs.sh` at the user's request: pokeyellow +45 (pret named every symbol), gen1recomp +480, engine +21. Full ROM
suite after the pull: **6015/6019**, with 4 `text_programs.test.ts` failures on the renamed `PartyMenuText_12cc`. Scoped every old pret
name our files cite (63 symbols: 141 uses in `game/`, more in notes) and wrote `notes/78-pret-rename-plan.md` as Codex's
executable brief, queued as row 0. No code changed. Checkpoint-04's brief moves to note 79.

### 2026-11-03 (day wrap: all context refreshed; stopped after03b) — Codex

- Updated all seven project context files, root entry point and battle/render docs. Consolidated today's checkpoints, roles, commits, current baseline and04 restart list; archived older STATUS entries and the stale PROJECT state verbatim to HISTORY.
- Final checked state remains note77 §9: ROM6019/6019, no-ROM5762/257, unchanged655166-byte bundle/hash.02/03a/03b accepted; no active implementation,04 unstarted/unbriefed, O-50 open. No runtime/test/data changes or additional test run in this documentation-only wrap.
- User ended the day. Next session: Codex plans04, then Sonnet implements its reviewed brief. Local docs commit, never pushed.

### 2026-11-03 (A5e checkpoint-03b checked and accepted) — Codex

- Independently reviewed both Sonnet commits (`6dc2536`+`3c201d9`) against the source, spec and retained patch. No correctness/scope findings or code fixes. Documented the two-commit process deviation; no runtime import or old test/data/snapshot changes.
- All18 prescribed mutants and an independent omitted hSCY reset fail plain assertions and restore byte-for-byte. Ordered gates pass first time/default workers: typecheck/build/marker, ROM6019/6019, no-ROM5762/257; bundle/hash unchanged. Evidence note77 §9 and `review-*`.
- Accepted only the unused Program/phase contract. Next:04 needs its own real-driver/phase/capture/audio/text trace, spike and brief; not started. O-50 open. Baselines refreshed; oldest entries archived verbatim. Review committed locally, never pushed.

### 2026-11-03 (A5e checkpoint-03b implemented; awaiting Codex review) — Claude Sonnet

- Applied note77's `spike.diff` (SHA256 `4c660457…24cb3`); the three source hashes match. Audited the Program against `core.asm:9–132` (LCD-off staging, 72 iterations from B=$70/C=$90 with split writes at LY64/96, 21 shadow head X −2, hSCX after, tail, HideSprites Y-only) and the §3 timing contract.
- Eighteen mutations each caught by an AssertionError; both sources restored byte-for-byte. Ordered gates pass first time, default workers: typecheck, build, 09c marker, ROM 6019/6019 (238 files), no-ROM 5762 pass/257 skip. Bundle `index-D4Ol9Anq.js` 655,166 bytes, hash unchanged. Logs `notes/77-a5e-checkpoint-03b/sonnet-*`.
- No departures. Two local commits (code+logs, then docs), never pushed. Checkpoint-04 and live wiring not started. O-50 open.

### 2026-11-03 (A5e checkpoint-03b spiked and briefed) — Codex

- Note77 briefs the complete unused silhouette Program and phase-aware raster/capture contract. The LCD wait is zero/one boundary by entry LY; the final raster freezes its upper96 rows before the window opens. Real session/phase/audio/text integration remains04; no live timing approval is inferred from the fixture model.
- Spike:21 cases,18 plain mutation witnesses with byte-for-byte restoration. Ordered gates pass first time/default workers: typecheck/build/marker, ROM6019/6019, no-ROM5762/257; bundle/hash unchanged. Captured patch/logs, removed game files and checked applicability. No implementation landed; baseline remains5998.
- Next: Sonnet implements only note77 and stops for Codex review.04 unbriefed; O-50 open. Oldest entries archived verbatim to HISTORY to keep the live log short. Planning committed locally, never pushed.

### 2026-11-03 (A5e checkpoint-03a checked and accepted) — Codex

- Reviewed `67e14ee` independently against the source, spec and retained spike: no correctness/scope findings; no game changes needed. No live caller enables the field; existing tests/snapshots/data unchanged.
- All seven prescribed mutants and an independent early body-end mutation fail plain assertions and restore byte-for-byte. Ordered gates pass first time/default workers: typecheck/build/marker, ROM5998/5998, no-ROM5741/257; bundle655166 bytes/hash exactly as briefed. Evidence note76 §7 and `review-*`.
- Refreshed checked baseline references, including CLAUDE (no pending user edit), and archived oldest STATUS entries verbatim. Next:03b needs its own trace/spike/brief; not started. O-50 remains open. Local review commit, never pushed.

### 2026-11-03 — day summary and accepted stop point

The user ended the day after Codex accepted A5e checkpoint-03b. No active implementation;04 is unstarted and
unbriefed. Codex plans/spikes/reviews; Claude Sonnet implements after a concrete checkpoint brief (DECISIONS #93).

| Checkpoint | Delivered | Implementation | Independent review | Baseline after it |
|---|---|---|---|---|
|01| Source inventory and bounded trace, note75 | Planning only,517bac0 |02 brief/source audit|5984 ROM /5727 no-ROM +257 skip |
|02| Unused LCD-off HUD/BG0 helper;6 cases |115b59d|6c9a822, note75 §8;7 total mutation witnesses|5990 ROM /5733 no-ROM +257 skip |
|03a| Default-null lower scroll override;8 pixel cases |67e14ee|7f5ddb4, note76 §7;8 mutation witnesses|5998 ROM /5741 no-ROM +257 skip |
|03b| Unused Program/raster contract;21 cases |6dc2536 code/logs +3c201d9 docs|8861a58, note77 §9;19 mutation witnesses|6019 ROM /5762 no-ROM +257 skip |

All three implementation checkpoints matched their retained spikes. No code fixes were needed in the reviews.
All prescribed mutants plus an independent mutation per checkpoint failed plain assertions and restored source
byte-for-byte. Both full suites and ordered typecheck/build/marker gates passed first time at default workers.
Latest review:238 files, ROM6019/6019 (12.62s), no-ROM5762 pass/257 skip (11.81s).
Bundle index-D4Ol9Anq.js,655166 bytes, SHA25652090ba0af1f07a29ba29d37e790498df4715e928b4d5705f498480442fab55c.
Only03a changed the bundle (+72 bytes);02 and03b are unused.35 cases added; no old tests/snapshots/data/assets,
maps, dependencies or game mechanics changed. No new visible intro/user play-test was claimed.
The03b code/logs and docs landed in two commits due to Sonnet's script error; both were reviewed together.

Next: trace/spike/brief04's live driver/entry phase, partial-raster observer, masked-LCD versus palette-held audio,
real text and frame-driven DIV/ledgers.03b is an accepted unused phase contract, not measured cartridge ISR timing;
the unchanged BattleHost does not supply its callbacks. No04 spike or executable brief exists yet.
O-50 remains open before attack/animation-data routing; keep the current OFF path. Intro planning is independent.
Catch/demo retirement is A5f; screen-model unification stays after A5e; battle VBlank Random remains backlogged.
All seven context files and entry/battle/render docs were refreshed in a docs-only wrap; no additional test run.

### 2026-11-03 (A5e checkpoint-03a implemented; awaiting Codex review) — Claude Sonnet

- Applied note76's `spike.diff` (SHA256 `f42ea423…c72bcf`); the three source hashes match the brief. Audited the selection contract: null split keeps `scx`; y<64 `scx`; 64–95 `scxSplit`; y≥96 `scxAfterSplit ?? scx`; zero stays real.
- Seven mutations each caught by an AssertionError; both source files restored byte-for-byte. Ordered gates pass first time, default workers: typecheck, build, 09c marker, ROM 5998/5998 (237 files), no-ROM 5741 pass/257 skip. Bundle `index-D4Ol9Anq.js` 655,166 bytes, SHA256 `52090ba0…fab55c`, as briefed. Logs `notes/76-a5e-checkpoint-03a/sonnet-*`.
- No departures. Local commit, never pushed. 03b and live wiring not started. O-50 open.

### 2026-11-03 (A5e checkpoint-03a planned and spiked) — Codex

- Split03 into03a/03b (#92): source has distinct top/body/lower scroll values; renderer lacks the third. Note76 briefs only03a's default-null support and eight pixel cases. Full Program/LCD synchronization remain03b; live wiring remains04.
- Spike: seven mutations fail plain assertions; typecheck/build/09c marker clean; ROM5998/5998 and no-ROM5741/257 first full runs/default workers; old snapshots/data/tests unchanged. Bundle655166 bytes (+72), exact hash pinned. Retained patch/logs, restored game files and baseline build; no implementation landed.
- Next: Sonnet implements note76 and stops for Codex review.03b and O-50 remain open. Oldest STATUS entries archived verbatim to HISTORY to keep the live handoff short. Local planning commit, never pushed.

### 2026-11-03 (A5e checkpoint-02 checked and accepted) — Codex

- Independently reviewed `115b59d` against the spec, retained patch and ASM; no correctness/scope findings. No game changes needed. Helper remains unused; data/snapshots unchanged.
- All six prescribed mutations and an additional offscreen-column mutation fail plain assertions and restore byte-for-byte. Ordered gates pass first time/default workers: typecheck/build/marker, ROM5990/5990, no-ROM5733/257; bundle/hash unchanged. Evidence: note75 §8 and `review-*` logs.
- Next: checkpoint-03 needs its own Codex trace/spike/brief; not started here. O-50 remains open. Checked baseline references refreshed; oldest entries archived verbatim to HISTORY. Review committed locally, never pushed.

### 2026-11-03 (A5e checkpoint-02 implemented; awaiting Codex review) — Claude Sonnet

- Applied `spike.diff` from root, audited against `core.asm:9-48` (LCD-off HUD load, 32-cell clear, 20x18 copy with 12-cell skip): hashes match note75 §6. Helper is unimported; no other source, data or snapshot change.
- Six mutations each caught by an AssertionError, source restored byte-for-byte (SHA256 `7b9a0935…756539d` before/after). Ordered gates pass first time at default workers: typecheck, build, 09c marker, ROM 5990/5990, no-ROM 5733 pass/257 skip. Bundle `index-Czquhkm9.js`, 655,094 bytes, SHA256 `f00f0b4c…7fa7b2c`, unchanged. Logs: `notes/75-a5e-checkpoint-02/sonnet-*`.
- No departures. Local commit, never pushed. Stop: Codex reviews; checkpoint-03 not started. O-50 still open.

### 2026-11-03 (A5e planned; checkpoint-02 spiked and briefed) — Codex

- Wrote note75: audited current presentation bodies against the ASM, bounded checkpoint-01 trace, later checkpoint sequence and exact checkpoint-02 brief. User changed implementer from Grok to Claude Sonnet; Codex reviews.
- Spiked the unused LCD-off BG0/HUD helper: six tests, six plain mutation witnesses, typecheck/build/marker clean, ROM5990/5990 and no-ROM5733/257 first full runs/default workers; bundle unchanged. Retained patch/logs, removed game files and checked patch applies. No implementation landed; production baseline unchanged.
- Next: Sonnet implements only note75 §5, commits locally and stops for Codex review. O-50 remains open for later animation routing.

### 2026-11-03 (codebase and context orientation) — Codex

- Read the entry-point rules, live handoff, project/roadmap, architecture, working conventions and recent decisions; traced runtime dispatch, battle sessions/ownership, overworld passes, text timing, save records and extraction/test setup.
- Orientation only: no implementation slice claimed, no game code changed, no tests run. The recorded 5984/5984 ROM baseline remains unverified this session.
- Next remains unchanged: Claude plans A5e and spikes its first checkpoint; Codex implements after the brief. A5e's move-animation scope still needs the user's decision during planning.

### 2026-11-02 (session wrap: context files updated for a fresh start) — Claude

- The user ended the day ("let's leave the start of A5e for tomorrow"). Refreshed the context for a new agent:
  - STATUS: the phase, the Completed rows (A5c3e, A5c3f, timing, RNG), *What the game has today*, a clean
    *In progress* with an A5e start list, and the queue.
  - Archived: A5c3f's detail, O-42–O-45 and the 2026-11-01 session entries, to HISTORY.
  - `game/src/battle/ARCHITECTURE.md`: removed the deleted old-engine rows from *Key Files*, refreshed the 11d
    line counts, and replaced upstream's intro-phase sections with *What A5e inherits*.
  - CLAUDE.md's *Where things stand*; PLAN.md's A5 row.
- No code changed. Next: Claude plans A5e (STATUS → *In progress* has the start list).

### 2026-11-02 (overworld RNG slice checked) — Claude

- Checked note 74 (§9, `82450d6`): the code equals the spike, and all gates were rerun first time.
- My own mutation (walking-happiness carry 1) survived the whole suite, a gap in my brief. I moved that carry into `updatePikachuWalking` (the `UpdatePikachuHappinessAndMood` port) and pinned it in `step_end.test.ts`, proved failing under the mutation. ROM 5984/5984, no-ROM 5727/257, bundle 655,094 bytes.
- Next: A5e (note 65): Claude plans it.

### 2026-11-02 (overworld RNG slice implemented; awaiting Claude) — Codex

- Applied/audited the spike verbatim: 26 files, 72 hunks, all cited carries agree. Nine cases added, authorized DV retitle, none deleted; 26 pins converted. Seven mutations fail plain assertions and restore byte for byte. Report note 74 §8.
- Ordered gates pass first time/default workers: typecheck/build/09c marker, ROM 5983/5983, no-ROM 5726/257. Bundle `index-BGNIygdZ.js`, 655,100 bytes (+617), exactly the spike. No ledger, snapshot, frame, screen or audio expectation changes; no production Math.random remains.
- One local commit, never pushed. Stop for Claude's check. A5e not started; battle VBlank and future Random callers stay backlogged.


### 2026-11-02 (overworld RNG slice spiked and briefed) — Claude

- O-49 → #91 (the user: "yes let's do that small slice that u recommend").
- Read the ASM: `Random`'s ADC/SBC, VBlank's per-frame call (`home/vblank.asm:43`) with `TrackPlayTime`'s carry, and each overworld site's incoming carry (all 0 except Pikachu's glance, which is 1). The encounter reads both bytes without calling `Random`. The gift's DVs come from two calls.
- Spike: ROM 5983/5983, no-ROM 5726/257, bundle +617, no snapshot change, 7 mutations plain. The diff is `notes/74-overworld-random/spike.diff`.
- Found: the battle engine doesn't model VBlank's `Random` either. Modelling it would re-record every ledger, so it's backlogged for the battle-mechanics audit (note 57).
- Next: Codex implements note 74; Claude checks; then A5e.

### 2026-11-02 (timing-tests slice checked) — Claude

- Checked note 73 (§7, `0c50bb7`): the code equals the spike line for line, and the gates were rerun once each at default workers (ROM 5974/5974, no-ROM 5717/257, bundle unchanged). My own mutation (a `describe` with `{ timeout }`) was caught plainly.
- Opened O-49 (the overworld's `Math.random()`). Next: A5e, unless the user puts the RNG slice first.

### 2026-11-02 (timing-tests slice implemented; awaiting Claude) — Codex

- Applied and audited the supplied spike verbatim across 12 files; 27 overrides removed, one guard case added, no case deleted or renamed. Three mutations fail plain assertions and restore byte for byte. Report note 73 §4.
- Ordered gates pass first time at default workers: typecheck/build/09c marker, ROM 5974/5974, no-ROM 5717/257. Bundle unchanged `index-BUs62D6u.js`, 654,483 bytes. Both simultaneous ROM suites pass 5974/5974; slowest cases 5331.0844 / 5112.6093 ms. No re-runs, ledger/snapshot/behavior changes or runtime edits.
- One local commit, never pushed. §11.16's re-run-alone fallback retired. Stop for Claude's check; A5e not started.


### 2026-11-02 (timing-tests slice spiked and briefed) — Claude

- The cause, measured: vitest 4 fails a sync case that finishes past 5 s, and load slows cases up to 8× (Pewter: 1.0 s alone, 8.0 s and failed in a full run at `edfbbf9`). The 1 ms render case times one sample, and one sample can pass 1 ms even on an idle machine (max 1.1–1.4 ms alone, 2.3 ms loaded; min stays at 0.15–0.20 ms).
- Spike: one 30 s config timeout, 27 overrides removed, best-of-10 render, a guard case. Results: ROM 5974/5974, no-ROM 5717/257, 3 more ROM and 2 more no-ROM runs clean, two concurrent ROM suites clean (slowest 5.5 s), bundle unchanged, 3 mutations plain. The diff is `notes/73-timing-tests/spike.diff`.
- Next: Codex implements note 73; Claude checks; then A5e.

### 2026-11-02 (11f checked; A5c3f closed) — Claude

- Checked 11f (§11.98, `69593af`): the diff matches §11.96/§11.97, and typecheck, build (654,483 bytes), the marker check, ROM 5973/5973 and no-ROM 5716/257 were rerun. My own mutation (padding the OT with `@`) failed the pin with a plain assertion and was restored clean.
- **A5c3f complete.** Next: the timing-tests slice (O-46, #90), then A5e.


### 2026-11-02 (A5c3f checkpoint-11f resumed and implemented; awaiting Claude) — Codex

- Resumed under §11.97, preserving the retained implementation. Added the authorized plain padding case; mutation 2 now fails it. Mutations 3–4 caught; earlier mutation 1 stands. Every mutant restored byte for byte; fixture blocks and all `.snap` files unchanged.
- Ordered gates pass: typecheck/build/09c marker, ROM 5973/5973, no-ROM 5716/257, default workers, no timing fallback. Bundle `index-BUs62D6u.js`, 654,483 bytes (−93). Exactly two cases added across 11f, none deleted; report §10.33.4 and retained logs.
- One local commit, never pushed. Stop for Claude's check; A5c3f remains open until that check. The timing-tests slice is not started.

### 2026-11-02 (11f stop ruled) — Claude

- Ruled on §10.33 (§11.97): the stop was right and the brief was wrong (the ledgers are snapshots). Authorized one plain pin of the fixture's $00 padding; gates 5973 / 5716/257. Left uncommitted so Codex's single 11f commit carries it.
- Next: Codex resumes 11f from §11.97; Claude checks, closing A5c3f.

### 2026-11-02 (A5c3f checkpoint-11f stopped at mutation 2) — Codex

- Implemented §11.96 provisionally in the main checkout; report §10.33. Fixture bodies moved byte for byte. Typecheck clean, targeted 116/116 pass.
- Mutation 1 fails a plain assertion. Mutation 2 fails only snapshots: 16 in battle_start, 72 across the full ROM suite; no plain assertion witness. Source restored byte for byte, no `.snap` changed. Stopped for Claude's ruling on the brief's plain-assertion requirement.
- No test workaround, mutations 3–4, final ordered gates, commit or push. Uncommitted implementation/report/logs retained. Next: Claude rules, then Codex resumes the same checkout.


### 2026-11-02 (11f spiked and briefed) — Claude

- Spiked 11f in a link-free worktree (`C:s11f`) and briefed it (§11.96). Spike results:
  - ROM 5971/5971 and no-ROM 5714/257;
  - bundle 654,576 → 654,483 bytes;
  - mutations 1–3 caught.
- The fixture writers move to `src/test/party_slot_fixture.ts`; `mirrorPartyProgress` stays exported there (amends §10.9).
- The safety check blocked deleting `C:s11f`, so the user removes it (then `git worktree prune`).
- **Next: Codex runs 11f from note 72 §11.96**; Claude's check then closes A5c3f.

### 2026-11-02 (11e checked) — Claude

- Checked 11e (§11.95): the diff matches §11.94, and typecheck, ROM 5971/5971, no-ROM 5714/257 and the build were rerun. My own mutation (a medicine palette with no frames) was caught.
- Next: Claude spikes 11f (rows 7–11) in a worktree with no folder links, then briefs it.

### 2026-11-02 (A5c3f checkpoint-11e implemented; awaiting Claude) — Codex

- Implemented §11.94; report §10.32. Removed ten retired-code cases, added one palette pin. All four mutations fail plain assertions and restore byte for byte.
- Ordered gates pass: typecheck/build/09c marker, ROM 5971/5971, no-ROM 5714/257; no timing fallback. Bundle `index-wSZiEe-1.js`, 654,576 bytes (−1,642). No ledger, snapshot, frame, screen or audio expectation changes.
- One local commit, never pushed. Stop for Claude's check; 11f not started. Claude checks 11e, then spikes and briefs 11f.


### 2026-11-02 (O-46 answered; 11e spiked and briefed) — Claude

- O-46 → #90: the timing tests get their own slice after A5c3f, and Codex implements 11e.
- Spiked 11e on a throwaway worktree and briefed it (§11.94). Spike results:
  - ROM 5970/5970 and no-ROM 5713/257, with 10 cases retired;
  - no ledger, snapshot or frame change;
  - bundle 656,218 → 654,576 bytes;
  - mutations 1, 3 and 4 caught.
- **Incident:** removing the worktree followed my junctions and deleted `game/node_modules`, `refs/engine` and
  `refs/dmg`, and broke `refs/gen1recomp`. Restored with `npm ci` and re-clones at the pinned commits. The real tree
  re-verified: typecheck clean, the same `index-BWcH8Scp.js`, ROM 5980/5980. The trap is now in CONVENTIONS → *Tooling
  traps*.
- **Next: Codex runs 11e from note 72 §11.94.** Then Claude checks it, spikes 11f and briefs it.

### 2026-11-02 (context and codebase orientation) — Codex

- Read the entry-point instructions, live handoff, project/roadmap, architecture, working conventions and recent decisions; reviewed the runtime, battle integration, overworld, text, save and extraction/test setup.
- Reading only: no implementation slice claimed, no game code changed, no tests run. The recorded checkpoint-11d baseline remains unverified this session.
- Next remains unchanged: Claude spikes checkpoint-11e on a throwaway worktree, then briefs it (note 72 §11.93); checkpoint-11f follows its check.


### 2026-11-01 (session wrap: context files updated) — Claude

- Today: 10c–10f checked (finding 3 fixed and confirmed in Chrome), the play-test passed, checkpoint 11 planned and split, 11a–11d checked (the old engine retired), 11e/11f inventoried.
- Updated the context files; moved the old *In progress* text and pre-2026-11-01 session entries to `HISTORY.md` (#61).
- **Next session (Claude): spike 11e on a throwaway worktree, then brief it (§11.93).**

### 2026-11-01 (11e/11f inventoried) — Claude

- Re-inventoried checkpoint 11's carries against the code (§11.93): 11 open. Split into 11e (production: alarm cells, the medicine casts, the `LoadMonData_` rename, `TrainerMoveSelection`, `bindPlayerSwitch`, the old party-menu mode) and 11f (test infrastructure: the party-slot fixtures, `decodeNick`, the `wSpriteFlipped` alias). #89 amended.
- Next: spike 11e on a throwaway worktree, then brief it.

### 2026-11-01 (11d checked) — Claude

- Checked 11d (§11.92): the record fixes, the printer census, typecheck and no-ROM (5723/257); my resurrection mutation was caught. Fixed `battle/ARCHITECTURE.md`' stale pic bullet.
- Next: the 11e inventory and brief.

### 2026-11-01 (A5c3f checkpoint-11d implemented; awaiting Claude) — Grok

Finished under §11.91. Deleted `trainer_flow.ts`' `trainerPicName(classKey)` and `TRAINER_SPRITE_OVERRIDES`; row 149 now points at the 47-pic ROM census; keep counts are 3 and 6. The CHIEF mapping carry is closed. Gates: typecheck and build clean, bundle `index-BWcH8Scp.js` 656,218 bytes (−45), marker pass, ROM 5980/5980, no-ROM 5723/257. Four mutations caught and restored. Details §10.31.7. One local commit, never pushed. Stop for Claude's check. 11e not started.

### 2026-11-01 (11d's trainerPicName stop ruled) — Claude

- Ruled Grok's stop (§11.91): `trainer_flow.ts`' `trainerPicName(classKey)` is dead (my §11.89 confused it with `battle_trainer_party.ts`' function); it goes with its CHIEF override table, row 149 maps to `battle_assets_data.test.ts`' 47-class pic test, and the carry closes.
- Next: Grok finishes 11d.

### 2026-11-01 (A5c3f checkpoint-11d stopped; trainerPicName required caller) — Grok

Removed the five §11.89 census rows from the snapshot and nothing else. `end_retirement` is 2 pass / 1 fail: the snapshot matches, and the required-caller loop fails only on `trainerPicName` (line 142). `battleTextPages` still passes via `catch_demo.ts`. The names in §11.89 are `battle_trainer_party.ts`'s `trainerPicName(state)`, which this census does not import. Did not drop the check, add a caller, or run mutations or gates. Details §10.31.6. Worktree kept, uncommitted; no 11e.

### 2026-11-01 (11d handed to Grok) — Claude

- Codex ran out of quota after its 11d census stop. Checked its retained worktree: the shrink is done, typecheck clean, only the census fails, on §11.89's five rows.
- Wrote the fresh-implementer handoff (§11.90). Next: Grok finishes 11d from the worktree.

### 2026-11-01 (11d's census stop ruled) — Claude

- Ruled Codex's stop (§11.89): a census row goes iff the source text it records is deleted (owner recorded). Final form, replacing §11.83/§11.84's census clauses.
- Next: Codex finishes 11d.

### 2026-11-01 (A5c3f checkpoint-11d resumed; deleted-caller census stop) — Codex

Applied §11.88: RIVAL_STARTER stays exported, row65 replaced by the additive real-printer census, all5 Forest trainers complete with glyphs inside the text interior. Shrink and23+10 old-case deletions retained; records pass their two case-table checks with3/7 keeps. Census fails on five rows naming surviving trainerPicName/battleTextPages, whose callers/imports were deleted; §11.84 forbids dropping surviving-symbol rows. Left those expectations intact. Details/logs §10.31.3–10.31.5. No gates/mutations, new bundle or commit; worktree kept for Claude, no11e.

### 2026-11-01 (11d's keep-case stop ruled) — Claude

- Ruled Codex's stop (§11.88): `RIVAL_STARTER` is live and stays exported; row 65's dead paging helpers go, and the case is replaced by a new-engine end-text census over every map trainer.
- Next: Codex resumes 11d.

### 2026-11-01 (A5c3f checkpoint-11d stopped; keep-case/export conflicts) — Codex

Preflight audited all11 keep cases. Two trainer cases conflict with §11.87: line65 calls endBattleTextPages and reads BATTLE_TEXT_WIDTH (both deleted); line161 asserts RIVAL_STARTER (un-exported). Hit the explicit keep-case stop before any production/test edit. Details §10.31; dependency inventory in notes/72-a5c3f-checkpoint-11d/keep-case-audit.json. No gates or mutations run, no new bundle, no commit or push. Worktree kept for Claude's ruling; no11e.

### 2026-11-01 (11c checked; 11d briefed) — Claude

- Checked 11c (§11.86): pure deletion, typecheck and no-ROM (5756/257) rerun; my resurrection mutation was caught.
- Spiked 11d in a throwaway worktree (deleted) and briefed it (§11.87); the carries move to 11e (#89 amended).
- Next: the implementer runs 11d.

### 2026-11-01 (A5c3f checkpoint-11c implemented; awaiting Claude) — Codex

Finished under §11.85: vitest -u ran only battle_start.test.ts (23/23); retained whole-file audit proves510 removed lines are exactly17 volatile subtrees,0 added, plus15 previously approved source-census removals. All four mutations remain caught/restored; final ordered gates pass: typecheck/build/09c marker, ROM6013/6013, no-ROM5756/257 skip, no timing fallback. Bundle index-u6KvhOqD.js656,263 bytes (−437). Old engine and manifested cases retired; records pass; forceLearnMove retained for11d. Details/audit/logs §10.30.10–10.30.11. One local commit, never pushed; stop for Claude's check, no11d.

### 2026-11-01 (11c's snapshot stop ruled) — Claude

- Verified Codex's third stop myself: 16 `battle_start.test.ts` snapshots lose only 17 `volatiles` subtrees (510 lines removed, 0 added). Ruled §11.85: such removals are accepted with a zero-added-line audit.
- Next: Codex finishes 11c.

### 2026-11-01 (A5c3f checkpoint-11c resumed; game-behavior snapshot stop) — Codex

Applied §11.84: removed the accepted barrel pin row, added the data volatile-only case to the volatile record group (112 total engine rows), removed the stray blank line, and listed all20 removed census rows in §10.30.7. Four mutations caught by plain assertions and restored byte-for-byte. Ordered typecheck/build/marker pass; bundle index-u6KvhOqD.js656,263 bytes (−437). ROM5997 pass/16 fail (6013 total): only battle_start snapshots,17 identical legacy volatile objects removed. No behavior snapshots changed; stopped under §11.82/11.84. No-ROM unrun; no commit or push; worktree kept for Claude. Details §10.30.6–10.30.9 and logs.

### 2026-11-01 (11c's barrel stop ruled) — Claude

- Ruled Codex's second stop (§11.84): census rows are removed when they name something §11.82 deletes, wherever they sit (replacing §11.83's file-keyed limit, my error). The `data.test.ts` volatiles case gets a manifest row.
- Next: Codex resumes 11c.

### 2026-11-01 (A5c3f checkpoint-11c resumed; surviving-barrel census stop) — Codex

Applied §11.83's end-retirement ruling and retained the remaining deletion/record implementation. Typecheck clean; initial targeted checks22/22 passed after removing the old attemptCatch barrel expectation. Census audit found that removal violates the surviving-file hard limit: `battle/index.ts` survives. Restored that expected row; a5c3e pin now fails3/4 solely on `battle/index.ts exports attemptCatch delete`. Details/log in §10.30.3–10.30.5; four mutations and build/marker/full suites unrun. Worktree kept, unstaged and uncommitted; wait for Claude's specific ruling. `forceLearnMove` remains declared for11d.

### 2026-11-01 (11c's end-retirement stop ruled) — Claude

- Ruled Codex's stop (§11.83): source censuses drop the deleted files' rows only; `forceLearnMove`'s required caller goes, and it joins 11d's trim list. My brief's error: the spike had shown this test failing.
- Next: Codex resumes 11c from the retained worktree.

### 2026-11-01 (A5c3f checkpoint-11c stopped; awaiting Claude's ruling) — Codex

Minimal reproduction: unchanged `end_retirement.test.ts` passes3/3 before deletion, then fails its importer snapshot after deleting only `battle/battle.ts` (15 deleted call/import entries). §11.82 leaves this manifest unchanged and forbids snapshot changes; stopped without fixing it. Its subsequent required `calls forceLearnMove` also loses its sole caller. Details/logs in note72 §10.30. Only Battle's deletion retained; remaining retirement work, mutations and ordered gates unperformed. No commit or push; keep worktree for Claude's ruling.

### 2026-11-01 (11b checked; 11c briefed) — Claude

- Checked 11b (§11.81): read all 13 `delete` rows; typecheck and no-ROM (6047/257) rerun; my mutation was caught. The four unreachable carries went to note 57.
- Briefed 11c (§11.82), pre-ruled from §11.78's spike. Next: the implementer runs 11c.

### 2026-11-01 (A5c3f checkpoint-11b implemented; awaiting Claude) — Codex

Added six static inventories in `engine_retirement.test.ts`: 111 old calls (55/39/6/7/3/1), each checked against untouched source and unique enabled new-engine witnesses. No reachable gaps; five unreachable rows carried in note72 §10.29. Three applicable mutations failed plain assertions and were restored byte-for-byte; conditional gap mutation not applicable. Ordered gates pass: typecheck/build/09c marker, ROM6304/6304, no-ROM6047/257 skip, no timing fallback. Bundle unchanged index-CFP-HvGY.js656,700 bytes; no production, old-test, chart or frame changes. One local commit, never pushed; stop for Claude's check, no11c/11d.

### 2026-11-01 (11a checked; 11b briefed) — Claude

- Checked 11a (§11.79) against `TryRunningFromBattle`; typecheck and no-ROM (6035/257) rerun; my mutation was caught.
- Briefed 11b (§11.80). Next: the implementer runs 11b.

### 2026-11-01 (A5c3f checkpoint-11a implemented; awaiting Claude) — Codex

State-backed RUN uses shared HRAM multiply/divide and one BattleRandom only on compare; hEnemySpeed stays local (no existing cell). Manifest verified11 original line/title pairs before deletion, then checks absence/enabled replacements. Direct importers adapted only; assertions retained.15 new odds/session cases +2 manifest cases replace11 old cases. Five mutations restored byte-for-byte; Math.random proof tightened and all mutations/gates rerun. Final gates typecheck/build/marker, ROM6292/6292, no-ROM6035/257 skip, no timing fallback or old/frame/snapshot fallout. Bundle index-CFP-HvGY.js656,700 bytes. Note72 §10.28. One local commit, never pushed; stop for Claude's check, no11b.

### 2026-11-01 (checkpoint-11 planned; 11a briefed) — Claude

- Spiked the retirement in a throwaway worktree (deleted): the deletion's fallout is small and expected.
- Found a live bug: RUN rolls `Math.random()`, while the cartridge calls `BattleRandom`. No test reached the compare.
- Split 11 into 11a–11d (#89) and briefed 11a (§11.78.4). The overworld's `Math.random` uses went to note 57.
- Next: the implementer runs 11a.

### 2026-11-01 (play-test round 2 passed) — Claude

- Ran the dev server on 5173. The user resumed the play-test after 10c–10f: "everything works well".
- Next: checkpoint-11, the retirement of the old battle engine. Claude spikes and briefs it.

### 2026-11-01 (10f checked; play-test fixes complete) — Claude

- Checked 10f (§11.76): diff vs `StatusScreen2`, Pay Day's total at `$CCE5` unaffected, typecheck and no-ROM (6029/257); my mutation was caught.
- 10c–10f close the play-test's findings. Next: the user resumes the play-test, then 11.

### 2026-11-01 (A5c3f checkpoint-10f implemented; awaiting Claude) — Codex

Optional page2Name runs only at page2 draw; session's existing factory supplies internal species → GetMonName → decoded buffer. Six real-main/raster cases cover both Nidorans, WRAM/tail/timing, nickname, field START and whole-battle control. Four plain mutation failures, byte-identical restores. Only CD6D–CD74/D11D differ in the control; first at drawframe141; both657 captured frames and money3042 (pending Pay Day42), no residual/old snapshot change. Ordered gates pass: typecheck/build/09c marker, ROM6286/6286, no-ROM6029/257 skip; no timing fallback. Bundle index-Bk9IHslD.js656,801 bytes. Note72 §10.27; one local commit, never pushed. Stop for Claude's check.

### 2026-11-01 (10e checked; 10f briefed) — Claude

- Checked 10e (§11.74): diff vs `FormatMovesString`, sym addresses, a stripped-snapshot audit (zero residual), typecheck and no-ROM (6023/257); my mutation was caught. The move menu now shows in Chrome.
- Briefed 10f (§11.75). Next: the implementer runs 10f, then the user resumes the play-test.

### 2026-11-01 (A5c3f checkpoint-10e implemented; awaiting Claude) — Codex

Resumed under §11.73; inventory carries retained (STATS10f, dexV5). Shared GetName/WRAM formatter now serves FIGHT and LearnMove; session/rig getMove names read the existing packed MoveNames. Four new no-ROM cases pass; all4 mutations fail plain assertions and restore byte-for-byte. Audited52 snapshot changes: permitted WRAM only; frames, rolls, audio, screens and outcomes identical. Ordered gates pass: typecheck/build,09c marker check, ROM6280/6280, no-ROM6023/257 skip; no timing fallback. Bundle index-DjTcq8Jh.js656,584 bytes. Detail and per-snapshot list: note72 §10.26. One local checkpoint commit, never pushed; stop for Claude's check, no10f.

### 2026-11-01 (10e inventory stop ruled) — Claude

- Ruled Codex's inventory stop (§11.73): the catch Pokédex page's upstream names carry to V5; battle STATS page 2's species name becomes 10f (#86), briefed after 10e's check.
- General rule: an upstream display name that renders is a carry; a constant key or a throw is a stop. Next: Codex resumes 10e.

### 2026-11-01 (A5c3f checkpoint-10e inventory stop) — Codex

Read §11.72 and the required ASM/ports, then inventoried the session/hosts/ledger rig before code. Found two reachable upstream-name paths: battle STATS page2 uses `mon.species.name.toUpperCase()`; catch Pokédex uses names loaded from pokemon.json. Route22 has both Nidorans, whose upstream labels differ from MonsterNames. §11.72.1 explicitly requires stopping for a reachable inventory finding. Full inventory and ruling needed in note72 §10.26. No code/test edits, tests/gates or commit; worktree retained, never pushed. Await Claude's ruling before implementation.

### 2026-11-01 (finding 3 diagnosed; 10e briefed) — Claude

- Reproduced finding 3 in Chrome on a throwaway port with the user's backup save (storage cleared, server stopped).
- Cause: the session's `getMove` gives the constant as the name; `battleGlyphTile` throws on `_` every frame, so the canvas freezes. The rig had the same shortcut.
- Briefed 10e (§11.72.1). Next: the implementer runs 10e, then the user resumes the play-test.

### 2026-11-01 (A5c3f 10d checked) — Claude

- Checked 10d (§11.71): the ASM's shared OBP0 palette, the four reloads, typecheck and no-ROM (6019/257) rerun; my warp-path mutation was caught.
- Next: finding 3 (§11.65), investigated today.

### 2026-11-01 (A5c3f checkpoint-10d implemented; awaiting Claude) — Codex

Confirmed the shared overworld OBP0 palette from ASM before code; added only the four follower reloads, including the already tinted shadow. Four real-main raster cases cover connection, warp, CONTINUE and NEW GAME. Connection mutation fails the plain grey/green pixel assertion; source restored byte-for-byte. Ordered gates pass: typecheck, build (index-Dl3O9buu.js656,316 bytes), unchanged09c marker check, ROM6276/6276, no-ROM6019/257 skip; no timing fallback. Evidence: note72 §10.25. One local checkpoint commit, never pushed. Stop for Claude's check; no finding3/10e work.

### 2026-11-01 (context and codebase study) — Codex

Read the entry rules, current handoff and queue, project/architecture/conventions, roadmap and relevant decisions; reviewed subsystem references and the live main/session/render, map-transition, save, extraction and test wiring. Read note72 §11.64–65 and the latest 10c handoff. No implementation slice claimed or game code changed; no tests run for this study-only session. Next remains checkpoint-10d (§11.64), then finding 3's real-browser investigation (§11.65); 10c is checked (§11.70).

### 2026-11-01 (A5c3f 10c ruled and checked) — Claude

- Ruled Codex's four 10c stops:
  - §11.66: the ball toss's hide/show joins 10c, and its OAM steps stay A5f cues;
  - §11.67: ledger shifts come from the frame-driven DIV, proved by a zero-wait control;
  - §11.68: a test whose purpose is a single roll may pin its random source;
  - §11.69: Misty's pin, with exact per-mon counts.
- Checked 10c (§11.70) against the ASM and reran typecheck and no-ROM. My own mutation was caught.
- Next: 10d (Pikachu's palette, §11.64), then finding 3's browser investigation (§11.65).

### 2026-10-31 (A5c3f checkpoint-10c complete, awaiting check) — Codex

Completed §11.69's pinned Misty proof, including two per-mon FF writes and exact item/stat text order. Added12 real-main/session/raster cases; all12 mutations fail plain assertions, restored byte-for-byte. Final ordered gates pass: typecheck; build index-DCWF4j_j.js656,232 bytes; ROM6272/6272; no-ROM6015/257 skip, no timing fallback. Note72 §10.24.6 records counts, prior controls, mutation evidence, bundle and scope. Local checkpoint commit; never pushed. Stop for Claude's check; 10d unstarted.

### 2026-10-31 (A5c3f checkpoint-10c, derived pin stop) — Codex

Read §11.68; derived and tested only DIV40, giving the first eligible Misty roll30. Existing item/stat text assertions pass, but the exact trainer hand-off assertion fails4 vs2: the AI allowance resets per enemy mon. Restored the entire failed pin, changed no assertions and tried no further sources. Note72 §10.24.5 records the derivation, run and per-mon ASM reset. Docs-only local checkpoint commit; remaining tests/mutations/gates pending. Stop for Claude's ruling; never pushed, no10d.

### 2026-10-31 (A5c3f checkpoint-10c resumed, Misty purpose stop) — Codex

Applied §11.67's Route1 value/snapshot update;18/18 pass and first Tackle still123 frames. Broader preflight finds Misty wins without the AI item, breaking the exact hand-off test's stated purpose. All-waits-zero control restores that file16/16 and Route1's old plain assertions; only accepted Route1 hashes/FF8B differ. Controls restored, Misty unchanged. Note72 §10.24.4 records both runs. Local checkpoint commit, no push; new tests/mutations/gates pending, stop for Claude's ruling, no10d.

### 2026-10-31 (A5c3f checkpoint-10c resumed, ledger stop) — Codex

Applied §11.66's expanded scope as partial Programs behind the session's five cues; the existing faint-thud owner works. Typecheck passes. Unchanged session test fails final HP/PP and runs695 frames versus the committed1067, rather than delay-only1079. Exact counts and RNG inference in note72 §10.24.3; temporary diagnostics restored, assertions/snapshots unchanged. New proof, ten mutations and remaining gates pending. One local checkpoint commit, explicitly incomplete; stop for Claude's ruling, never pushed, 10d unstarted.

### 2026-10-31 (A5c3f checkpoint-10c, inventory stop) — Codex

Read the brief and all listed ASM before code. Inventoried the session's other deferred cues; `tossBall` is reachable on today's maps and its ASM hides/shows the enemy BG pic, triggering the explicit scope stop. Note 72 §10.24 records the call chain, A5e carries and verification limits. Documentation-only local checkpoint commit; no implementation, gates or mutations, no push. Stop for Claude's ruling; do not start 10d.

### 2026-10-30 (play-test round 1 wrapped; findings 2–3) — Claude

- Ran the dev server for the user's play-test. The user stopped for the day after three findings.
- Finding 1 (no back pic) → 10c, briefed.
- Finding 2 (Pikachu's palette in Pewter) → 10d, briefed.
- Finding 3 (no FIGHT menu in the browser):
  - the spike shows the session and the rig are correct;
  - it's open, and Claude investigates it in the real browser first next session (§11.65).
- Spikes deleted, dev server stopped.
- The user's pre-10b save backup `pkmn-save.txt` (version 1) is committed at the repo root, at the user's request. Use it to test version-1 loading.

### 2026-10-30 (play-test finding 1; 10c briefed) — Claude

- The user's play-test found no back pic.
- Reproduced it with a throwaway spike (deleted). The cause is the session's no-op send-out cues, which the cartridge implements as tilemap writes.
- Briefed 10c (§11.63).

### 2026-10-30 (A5c3f 10b checked) — Claude

- Ruled 10b's old-test stop (§11.61).
- Checked 10b (§11.62.1) and reran typecheck and no-ROM.
- Wrote the user's play-test checklist (§11.62.2).
- Next: the play-test.

### 2026-10-30 (A5c3f checkpoint-10b complete, pending check) - Codex

Applied section11.61's two exact old-test changes. Added ten real-data save/main-menu proofs and caught all11 mutations, with source restored afterward. Gates pass in order: typecheck; build `index-Ccytk04i.js`,654,297 bytes; unchanged bundle markers; ROM6260/6260 (232 files); no-ROM6003 pass /257 skip (219 files pass,13 skip). Main's three version1 mocks remain unchanged. Architecture/STATUS and note72 section10.23.5 record version2, version1 migration, owner lifetimes, proof, allowed old-test edits and scope audit. One local commit `A5c3f checkpoint-10b: the save`, never pushed. Stop for Claude's check; the user's play-test checklist comes afterward.


### 2026-10-30 (A5c3f checkpoint-10b, old-test scope stop) - Codex

Implemented the partial v2 save/v1 migration and two live owners under section 11.60.3; applied only the allowed saved-JSON/getter test adaptations. Typecheck clean. Focused tests pass132, fail2: the separate legacy fresh-array EXP reset assertion and save's two retired initExperience census entries, both outside the old-test list. Main's three v1 load mocks are unchanged and pass. Details and exact requested scope in note72 section 10.23. Worktree retained, no new proof/mutations/final gates, commit or push; play-test unstarted.


### 2026-10-30 (A5c3f 10b briefed) — Claude

- Briefed 10b (§11.60) on §11.55.4's pre-rulings.
- `loadGame` keeps returning raw `SaveData` (versions 1 and 2), so main's version-1 mocks remain.
- Decoding moves into `restoreParty` / `restoreBoxes`.
- Next: the implementer runs 10b.

### 2026-10-30 (A5c3f 10a checked) — Claude

- Ruled 10a's three stops (§11.56–§11.58: old-test allowances, mutation 6 equivalent, `stat_experience.test.ts`).
- Checked 10a (§11.59): recomputed the withdrawal stats by hand, and reran typecheck and no-ROM.
- Next: the 10b brief.

### 2026-10-30 (A5c3f checkpoint-10a complete, pending check) - Codex

Applied section 11.58's fixture and single b=1 evolution expectation; all other stat-experience cases, including the save/EXP reset, stay unchanged. Final gates pass in order: typecheck; build `index-JxBhHJZc.js`, 653,398 bytes; unchanged bundle script; ROM 6250/6250 (230 files); no-ROM 5993 pass / 257 skip (217 files pass, 13 skip). Nine required mutations caught; deposit overwrite mutation accepted as equivalent. Architecture/STATUS and note72 section 10.22.9 record the complete proof and old-test allowances. One local commit `A5c3f checkpoint-10a: the mon paths`, never pushed. Stop for Claude's check; 10b unstarted.


### 2026-10-30 (A5c3f checkpoint-10a, section 11.57 gate stop) - Codex

Applied the story-PC loads; retained the accepted equivalent deposit mutant and nine required catches. Gates: typecheck/build/bundle script pass; bundle `index-JxBhHJZc.js` 653,398 bytes. ROM passes 6244 tests but stat_experience.test.ts fails collection with missing window, reproduced alone. Its old b=0 evolution expectation also needs scope. Left file untouched and documented exact requested changes in note72 section 10.22.8. Architecture/STATUS updated. No no-ROM gate, commit or push; retain worktree for the ruling and final gate rerun.


### 2026-10-30 (A5c3f checkpoint-10a, section 11.56 continuation) - Codex

Applied the listed old-test allowances, added 12 passing real-data proofs, and caught nine mutations. Typecheck clean. New narrow stop: story-PC also needs table-loading setup beyond its callback-only allowance; deposit mutation 6 is semantically identical at the required live boundary and survives. No further old-test edits or fake fixtures. Full findings and artifacts in note 72 sections 10.22.5-7. Worktree retained, no final gates/bundle claim, commit or push. Await Claude's ruling, then finish 10a.


### 2026-10-30 (A5c3f checkpoint-10a, old-test scope stop) - Codex

Implemented partial mon paths under section 11.55.3 and the three allowed old-test adaptations. Typecheck fails only in two additional PcStorage fixture files outside the list; focused diagnostics expose the remaining catch-order, retirement snapshot and loader-fixture scope. The allowed main/live tests pass 94/94. No production boxed maxHp reader; no protected data/session/save-format changes. Details and exact requested rulings: note 72 section 10.22. No new proof/mutations/final gates, commit or push; retain worktree for continuation.


### 2026-10-30 (A5c3f 10a briefed) — Claude

- Read the live save, PC and evolution paths against `_MoveMon`, `StatusScreen`, `Evolution_PartyMonLoop`, `SendNewMonToBox` and `MainMenu`.
- Found:
  - every reload and every withdrawal resets EXP and drops stat EXP from the stats;
  - box mons lose their sleep counter;
  - evolution ignores stat EXP and clamps HP.
- Split 10 into 10a and 10b (DECISIONS #88) and briefed 10a (§11.55.3). 10b is pre-ruled in §11.55.4.
- Next: the implementer runs 10a.

### 2026-10-30 (A5c3f 09c checked) — Claude

- Checked 09c (note 72 §11.54). All items are as briefed. One accepted reading: the debug catch rate is the actual-rate cell.
- Fixed §11.53's own error: `stat_mod_text.ts` never used `STAT_NAME_LENGTH`. Removed the import and its `void` keep-alive.
- Re-checked: typecheck is clean, setup leaves the data unchanged, ROM passes 6238/6238, and the bundle is byte-identical.
- Next: the checkpoint-10 brief (the save).

### 2026-10-30 (A5c3f checkpoint-09c complete, pending check) - Codex

Completed the section 11.53 constant move, real-main Potion/Ether region hashes, live-owner snapshot regression, byte-view/full-WRAM and DOM-panel proof. No PartyMenu, item bodies or session frame changes. All 11 mutations caught. Gates pass in order: typecheck; build `index-BFFnK4IM.js`, 653,446 bytes; bundle markers; ROM 6238/6238; no-ROM 5981 pass / 257 skip. Setup reproduces 920 files byte-for-byte. STATUS/architecture and note 72 section 10.21.4 record the result, source scope and carries. One local commit `A5c3f checkpoint-09c: partyItem and the debug overlay`, never pushed. Stop for Claude's check; no checkpoint 10 work.


### 2026-10-30 (A5c3f checkpoint-09c, extractor stop) - Codex

Implemented partial snapshot/composition/debug changes and the required source/bundle checks. The source guard exposes the unapproved stat-text extractor constant edge through `battle_effects_stats.ts`; stopped per the brief without changing that edge. Typecheck clean, eight byte-view tests pass, isolated guard fails plainly. Worktree retained; no final gates, bundle claim, commit or push. Full handoff: note 72 section 10.21. Await Claude's ruling before completing 09c.


### 2026-10-30 (A5c3f 09c briefed) — Claude

Spiked `partyItem` with a throwaway copy of the Potion/Ether harness (deleted).
- After the opening's blank, the battle screen holds only the item text box, the HP number and Ether's move list. The party list is the blank part.
- So 09b's plain render was missing the prompt and the messages.
- Briefed 09c (note 72 §11.52):
  - the composition: the party list, then the non-blank shown cells, all white when `bgp = 0`;
  - a byte-backed debug view;
  - the text-extractor source rule and `check-bundle.mjs`;
  - the snapshot copy as item 0.
- Next: the implementer runs 09c.

### 2026-10-30 (A5c3f 09b checked) — Claude

Checked checkpoint-09b (note 72 §11.51), after four rulings during it (§11.47–§11.50: the counted party, the sleeping-Pikachu gates, the browser-safe type chart and old tests, `battle_ai_moves.test.ts`).
- Typecheck and build clean; bundle `index-BcFy-L-E.js` with no `node:` imports; ROM 6221/6221; no-ROM 5964/257.
- Three extra mutations on `main.ts`, all caught.
- One low finding for 09c: the world snapshot aliases the live party and box arrays.
- Next: Claude briefs 09c.

### 2026-10-30 (A5c3f checkpoint-09b complete, pending check) - Codex

Applied section 11.50's AI test import/loop update with every assertion unchanged. All gates pass in order: typecheck; build `index-BcFy-L-E.js`, 650,975 bytes; ROM 6221/6221 (225 files); no-ROM 5964 pass / 257 skip (212 files pass, 13 skip). No timing fallback. All 18 mutation variants caught across the checkpoint. STATUS and battle architecture updated; one local commit `A5c3f checkpoint-09b: the switch`, never pushed. Full proof, prior stops and carries: note 72 section 10.20.7. Stop for Claude's check; no 09c work.


### 2026-10-30 (A5c3f checkpoint-09b, §11.49 continuation) — Codex

Implemented the authorised chart and old-test repairs; both new mutations caught. Additional old AI test reader blocks typecheck under the strict edit list. Details and proof in note 72 §10.20.6. Awaiting that narrow scope ruling before final ordered gates and the single local checkpoint commit. No push.


### 2026-10-30 (A5c3f 09b briefed) — Claude

Read `main.ts`' entry, tick, input gate, finish and render paths, `BattleHost`, the session's surface, the audio facade and the main-level tests (note 72 §11.46).
- Pre-ruled:
  - `start()` on the transition's done tick, one `tick` per `gameTick`, no `syncJoypadRead` in `battle`;
  - `OptionMenu` owns the text speed;
  - a scaled present plus the other foregrounds' own renders;
  - the boot loaders and the three victory tunes preloaded;
  - the finish through 09a's plan, and the old duplicated logic deleted;
  - Oak's Lab labels from `OaksLab.asm`;
  - the guard inverted, with type-only imports skipped.
- Old main-level test edits are listed one by one, and their frame, music and fade expectations stay.
- Next: the implementer runs 09b.

### 2026-10-30 (A5c3f 09a checked) — Claude

Checked checkpoint-09a (note 72 §11.45). The data commit and the adapter both match the brief.
- Typecheck clean; bundle `index-BAeUVEwA.js`; ROM 6206/6206; no-ROM 5949/257.
- Four extra mutations, all caught. Accepted Codex's computed live `maxHp` for a boxed catch.
- Next: Claude briefs 09b.

### 2026-10-30 (A5c3f 09 split; 09a briefed) — Claude

Read `main.ts`' battle paths, the session's surface, the bridge and the live owners, plus `end_of_battle.asm`, `evos_moves.asm`, `home/trainers.asm` and the `trainer` macro (note 72 §11.44).
- 09 splits three ways (DECISIONS #87): 09a the live adapter, 09b the switch, 09c `partyItem` and the debug overlay.
- Findings:
  - evolution after battle is flag-bit plus level only, with no HP check (fainted-but-levelled mons evolve) and no item entries;
  - the end-battle labels must come from the trainer headers' pointers via `text_program_symbols.ts` (a data commit);
  - the party updates in place by slot, and the box appends its one new mon (the front insert stays 10's);
  - every other value is absolute.
- Next: the implementer runs 09a.

### 2026-10-30 (A5c3f 08g checked) — Claude

Checked checkpoint-08g (note 72 §11.43). Earlier the same day: ruled on Codex's audit stop (§11.42, `f2355bd`).
- The code is the spike's. Typecheck clean; bundle `index-BAeUVEwA.js` unchanged; ROM 6181/6181; no-ROM 5928/253.
- The audit reran clean: 26 entries, no unknown leaves, the one §11.42 drop. The move-animation ledger's matching no-op token is accepted.
- Two extra mutations: the HTTP check was caught; a case-insensitive nickname match survived. Carried to 09 as a test.
- Next: Claude briefs 09.

### 2026-10-30 (A5c3f 08g spike; 08g briefed) — Claude

Spiked the species names on d484d36 (reverted; diff in `notes/72-a5c3f-checkpoint-08g/claude-spike.diff`).
- All 190 `MonsterNames` entries round-trip as strings; only the Nidorans and Mr. Mime differ from upstream beyond case.
- Setup adds exactly two files; the bundle stays `index-BAeUVEwA.js`.
- Fallout: 26 snapshots (enemy names only) and 3 counts; no fixture reaches the player-side forward map.

Findings and brief: note 72 **§11.41** (the lookup key stays `pokemon.json`'s, because the Nidorans would collide; a
snapshot audit with a control; ten mutations). New **O-48** for 09. Docs only. **Next: Codex runs 08g** (the user named
Codex).

### 2026-10-30 (A5c3f 08f check; checkpoint 08 complete) — Claude

Checked c195f22 against §11.39.3: pass (note 72 **§11.40**).
- Gates re-run in order: typecheck clean; build `index-BAeUVEwA.js` unchanged; ROM 6173/6173; no-ROM 5923 / 250 skip; no timeouts.
- Codex's Route 1 timeout is load: the case takes about 730 ms alone on both 08f's and 08e's session code.
- Five mutations of Claude's own: three caught.
  - **c6/c6b escaped:** the stand-in loops' per-frame joypad reads have no pin.
  - That goes into 09's item 0.

Docs only. The user then answered O-47: fix it in 08g (DECISIONS #85). **Next session: Claude spikes and briefs 08g.**

### 2026-10-30 (A5c3f checkpoint-08f catch; ready for check) — Codex

Item0 first: naming re-show counter pin. Composed all three catch homes and both stand-in
adapters/loader in the unused session; exact11-byte overlay, flags, NR50 and abort cleanup.
All15 mutations fail plain assertions. Gates: typecheck/build clean; ROM6171 + Route1/Pewter
timeouts pass18/18 and1/1 alone; no-ROM5922 /250 skip + Route1 timeout passes18/18 alone
(§11.16). Bundle `index-BAeUVEwA.js` unchanged; no live edits. Note72 §10.17. One local
commit, never pushed. Stop for Claude's check; no09 work. O-47 remains open.

### 2026-10-29 (A5c3f 08f spike; 08f briefed) — Claude

Spiked the catch on e40d112 (reverted; diff in `notes/72-a5c3f-checkpoint-08f/claude-spike.diff`).
- The ball's three homes run through A5c3e's ports, plus two adapters around 08e's stand-ins:
  - a new species gets the dex page, then YES and a typed name, then the party;
  - NO keeps the species name, and an owned species skips the page;
  - a full party goes to the box.
- The nickname's 11 bytes keep `wStringBuffer`'s leftover cells, as the cartridge does.
- The bundle is unchanged.

Findings (note 72 **§11.39.2**):
- the stand-ins get their own once-only loader, so the session loader and five old test files stay untouched;
- the dex's `owned` comes from the battle's bytes;
- `abort()` must restore NR50 and the fade flag;
- **O-47:** the species names are upstream's title case, not the cartridge's capitals.

Brief **§11.39.3**. Docs only. **Next: Codex runs checkpoint-08f; the user answers O-47.**

### 2026-10-29 (A5c3f 08e check) — Claude

Checked cb76a0e against §11.37.3: pass (note 72 **§11.38**).
- Gates re-run in order: typecheck clean; build `index-BAeUVEwA.js`; ROM 6160/6160; no-ROM 5910 / 250 skip. Neither §11.16 timing case occurred.
- Six mutations of Claude's own: two caught, four escaped.
  - Accepted: n2 (equivalent), n3 (cosmetic), n4 (not observable).
  - **n1:** the icon's frame counter is not reset on a re-show. The ASM zeroes `wAnimCounter` on every open. This goes into 08f's item 0.

Docs only. **Next: Claude spikes and briefs 08f (the catch).**

### 2026-10-29 (A5c3f checkpoint-08e stand-in screens; ready for check) — Codex

Closed item0 first; pinned player/rival/Pokédex on the old modules, then added nickname and
single-species data entries. The complete new screen test files remain unchanged;23 new cases,
all15 mutations caught plainly. Ordered gates: typecheck/build clean; ROM6159 + known Pewter
timeout passes1/1 alone; no-ROM5909 /250 skip + known renderer timing failure passes6/6 alone
(§11.16). Bundle `index-BAeUVEwA.js`; import walk proves only naming_screen/pokedex changed
in production. Results and evidence: note72 §10.16. One local commit, never pushed. Stop for
Claude's check; no08f work.

### 2026-10-29 (A5c3f 08e spike; 08e briefed) — Claude

Spiked the stand-in screens on 5d27017 (reverted; diff in `notes/72-a5c3f-checkpoint-08e/claude-spike.diff`).
- A trace of today's player, rival and Pokédex modes, recorded before the edits, is **byte-identical** after both edits.
- The nickname mode works:
  - an empty name submits `''`;
  - the header matches the ASM;
  - the limit is 10 letters;
  - the cartridge's 11 `wStringBuffer` bytes are kept.
- `showData` works with the caller's `owned`. Every naming-grid character encodes and round-trips.

Findings (note 72 **§11.37.2**):
- neither module had a test, so item 1 pins today's modes first;
- the data page must take `owned` from the battle, not `pokedex_state`;
- the live naming screen's departures go to J2, including a **new** one: it switches to lowercase after the first letter, which the ASM never does;
- the battle-side ASM around both calls is 08f's.

Brief **§11.37.3**. Docs only. **Next: Codex runs checkpoint-08e.**

### 2026-10-29 (A5c3f 08d check) — Claude

Checked 9345b85 against §11.35.3: pass (note 72 **§11.36**).
- Gates re-run in order: typecheck clean; build `index-CTDQDkp0.js`; ROM 6137/6137; no-ROM 5887 / 250 skip (no Pewter timeout this run).
- Six mutations of Claude's own: four caught; two escaped.
  - **m1:** `abort` not detaching the random state. Claude's `attach` probe kills it.
  - **m4:** a `bag` write through the Proxy is allowed. Nothing writes the bag, so the guard has no test.
  - Both go into 08e's item 0.

Docs only. **Next: Claude spikes and briefs 08e (the stand-in screens).**

### 2026-10-29 (A5c3f checkpoint-08d menus; ready for check) — Codex

Closed item0's two gaps first, then composed the shared PartyMenu/text host, fresh bag Proxy, scoped item bodies,
abort and four foregrounds.16 new no-ROM cases; all10 brief mutations +2 item0 mutations fail plain assertions.
Ordered gates: typecheck/build clean; ROM6137/6137; no-ROM5886 /250 skip + known Pewter timeout, file alone1/1
under §11.16, thresholds unchanged. Bundle index-CTDQDkp0.js (405396 bytes; SHA256 in note72 **§10.15**);
only PartyMenu's seam changes production. Only old-test edits are the two flute census updates; no snapshots.
One local commit, never pushed. **Stopped for Claude's check; no08e work.**

### 2026-10-29 (A5c3f 08d spike; 08d briefed) — Claude

Spiked the menus on 08c's tree (reverted; diff kept in `notes/72-a5c3f-checkpoint-08d/claude-spike.diff`). Seven real-input paths
work: Potion, Ether, the PKMN switch, STATS, `AlreadyOutText`, the forced send-out with a second session after it, and `abort()`.
Findings (note 72 **§11.35.2**):
- Registering the item bodies at create breaks 20 old cases, so they register per `useItem` call;
- the bag from bytes goes through a context `Proxy`;
- the foreground comes from the party menu's opening and the buffer loads, not the frame kind;
- the flute stream joins two census lists;
- `loadEnemyPicVariant` is A5e's;
- the sleeping gate reads live follow state.

Brief **§11.35.3**. Docs only. **Next: Codex runs checkpoint-08d.**

### 2026-10-29 (A5c3f checkpoint-08c checked) — Claude

Checked Codex's 08c (585d20e) against §11.32–§11.33. The code matches, and the manifest diff is exactly the one row. Gates re-run
one after another: typecheck and build clean, `index-BcAMTGMe.js` unchanged, ROM **6121/6121**, no-ROM **5871 / 250 skip**.
Six mutations: four caught (past-`@` write, the ROM table row, `wStatusFlags3` overwrite, frozen adapter); two escaped
(the 11-byte `nameBuffer` decode; the `items` hand-off counter). Both are test gaps, carried as 08d's item 0 (note 72 **§11.34**).
Docs only. **Next: Claude spikes 08d (the menus), then briefs it.**

### 2026-10-29 (A5c3f checkpoint-08c continued2; gates pass) — Codex

Applied exactly §11.33's one CALLERS row in sorted position; no other test or implementation changes.
Ordered default-worker gates: typecheck/build clean, ROM **6121/6121**, no-ROM **5871 pass /250 skip**;
both full runs pass first try, no timing retries or threshold changes. Bundle index-BcAMTGMe.js and SHA256
unchanged. Earlier mutation proofs stand. Results/evidence note72 **§10.14.9**. One local commit,
never pushed. **Stopped for Claude's check; no08d work.**

### 2026-10-29 (A5c3f 08c retirement-manifest ruling) — Claude

Codex's 08c stop (note 72 §10.14.7) was right: the world-keyed adapter imports `TrainerMoveSelection`, and the A5c3e
importer census pins every importer. Re-ran it alone with the ROM: the only difference is that one row. Ruled (note 72
**§11.33**): add the one `CALLERS` row, no other manifest change and no hiding the import. The full-run timeout re-runs
alone under §11.16. Read the retained source; it matches §11.32. Docs only. **Next: Codex applies §11.33, re-runs the
four gates in order, commits "trainers (continued 2)"; then Claude checks 08c.**

### 2026-10-29 (A5c3f checkpoint-08c continued; retirement-manifest STOP) — Codex

Retained the world-keyed adapter, live TrainerAI environment, bit-gated end text and47-row SaveTrainerName port
under §11.32. Only permitted old-case edit: real Misty X Defend;10 new no-ROM cases +1 ROM case.8/8 required
mutations and08a's carryfalse stub fail plain assertions. Typecheck/build pass; bundle unchanged index-BcAMTGMe.js.
ROM gate6119 pass /2 fail: old a5c3e_retirement importer census rejects the new TrainerMoveSelection import;
untouched session timeout passes18/18 alone. No-ROM gate not run after STOP. No snapshots or other old tests edited.
Evidence/proposed one-row exception in note72 **§10.14.5–8**. One local commit, never pushed. **08c incomplete;
stopped for Claude's check/ruling; no08d work.**

### 2026-10-29 (A5c3f 08c pre-flight spike; advance rulings) — Claude

Spiked 08c end to end before Codex resumes (note 72 **§11.32**; reverted, tree clean): Bug Catcher SET and SHIFT wins, the
lab rival's loss and win, Misty's X Defend and Juggler's switch through the live AI environment. The full no-ROM suite failed
only §11.31's case; bundle unchanged. Found and pre-ruled:
- the brief's SHIFT case needs a two-mon player party and pays 3070, not 3100;
- the forced call before `start()` can't run, so §11.31's case becomes a real Misty battle;
- `SaveTrainerName`'s own table (ROM `$27E19`), copied through the `@`;
- `lose` is unreachable in battle (`core.asm:825–826`), so it is pinned as a pure function;
- new tests go in a new file.

Docs only. **Next: Codex runs 08c (continued) under §11.30.3 as amended by §11.32; then Claude checks it and briefs 08d.**

### 2026-10-29 (codebase and context orientation) — Codex

Reviewed the entry-point rules, live handoff, project goals, roadmap, conventions, architecture and recent decisions;
traced the runtime entry point, extraction/test setup and unused battle session/state/host/world boundary, and read
the subsystem architecture summaries. Study only: no implementation checkpoint claimed, no game/test changes or
verification gates run. Latest resume point remains note 72 **§11.30.3 item 1 under §11.31** (08c trainers); the queue's
"awaiting old-test ruling" wording predates that accepted ruling. 08d and live wiring remain later work.

### 2026-10-28 (end of day: 08c ruling; STATUS archived) — Claude

Ruled on 08c's stop (note 72 **§11.31**): the stop was right. 08a's bound-trainer case pinned the `'08b'` environment
throwing, which 08c replaces. That one case becomes a live trainer-path assertion that still kills 08a's mutation 18
and 08c's mutation 2; no other old-test edit is allowed. Moved the session entries from before "07c briefed" verbatim
to `HISTORY.md` → *Recent session archive* (STATUS was 82 KB, now about 42 KB); refreshed *Current phase*. Docs only.
**Day's state:** 07c, 08a and 08b are checked; 08c is in progress. Codex is near its usage limit. **Next session:
Codex (or the implementer the user names) resumes 08c at §11.30.3 item 1 under §11.31; then Claude checks 08c and briefs
08d** (the carries are in §11.30.3).

### 2026-10-28 (A5c3f checkpoint-08c; old-test exception stop) — Codex

Read §11.30.3 and the trainer owners/ASM. Its live AI environment conflicts with08a's unchanged
bound-trainer test requiring an08b throw (battle_session.test.ts:192); the Rules only allow a
message rename. A temporary real environment typechecks but fails that plain assertion, while
the original passes. Source restored byte-for-byte; no game/test/fixture/snapshot changes.
Reproducible candidate, logs and proposed single-case exception are in note72 **§10.14** and
`notes/72-a5c3f-checkpoint-08c/`. Restored-baseline gates pass in order: ROM **6110/6110**,
no-ROM **5861 /249 skip**, bundle unchanged **index-BcAMTGMe.js**. One local commit, never
pushed. **08c incomplete; stopped for Claude's check/ruling. No08d work.**

### 2026-10-28 (A5c3f menu spike; final 08 split; 08c briefed) — Claude

Spiked the menu paths through the session (note 72 **§11.30.1**; reverted): the switch, a Potion (once the bag list is
filled) and STATS all work. Found: the battle's bag list is an object mirror the session never fills (it must come from
the bag bytes at each opening); `PartyMenu` and the status screen draw straight to the canvas renderer, so the session
must report what owns the screen. Final split: 08c trainers, 08d the menus (bundle changes for `PartyMenu`'s text host),
08e the stand-ins, 08f the catch. Brief §11.30.3. Docs only. **Next: the implementer the user names runs 08c.**

### 2026-10-28 (A5c3f checkpoint-08b checked) — Claude

Checked 08b (note 72 **§11.29**): passes. The cycle table matches pret line by line; the old-clock control reproduces the
hang and the counted clock ends it; species load through `fetch` with the trainer-party tests unedited; tile animations
come from each map's tileset. Gates re-run: ROM **6110/6110**, no-ROM **5861 / 249**, bundle `index-BcAMTGMe.js`. My 6
mutations all caught plainly. **Next: Claude spikes the menu paths, then briefs 08c.**

### 2026-10-28 (A5c3f checkpoint-08b; core fixes ready for check) — Codex

Started with item0; all five escaped/snapshot-only mutations fail plain assertions before the
core changes. Replaced wall-clock DIV with the cited408/448-T-cycle model and retained HRAM.
Bounded the real old-clock battle inside randomizeDamage, and proved the cycle-clock battle
finishes. Species tables now preload through fetch/the main cache without node imports or a
state/address-map cycle; old trainer tests are unedited. All24 maps use the25-row tileset table;
unknown names throw. Warm/cold loader census44/47 JSON fetches, each once. Audited the sole
allowed win snapshot: old-clock control reproduces the old golden; new rolls cause a miss and
extra turn (HP44/PP33, same EXP8024/money3000/win).12/12 mutations fail plain assertions.
Final ordered gates pass: ROM **6110/6110**, no-ROM **5861 /249 skip**; bundle unchanged
**index-BcAMTGMe.js**,405392 bytes. Results note72 **§10.13** and reproducible audit/mutation
evidence. One local commit, never pushed. **Stopped for Claude's check; no08c work.**

### 2026-10-28 (A5c3f 08b spike; split revised; 08b briefed) — Claude

Spiked trainer battles through the session (note 72 **§11.28.1**; reverted). Found: the real-time DIV can hang a battle
(`randomizeDamage`'s retry loop with DIV frozen inside one tick); the trainer adapter must come from the world; the item
registry is page-global; `PrintEndBattleText` needs a world input; `PartyMenu`'s private text boxes bypass
`BattleAudio`. Revised the split: 08b core fixes (a cycle-counted DIV, §11.28.3, replacing "real time"; the species
provider through `fetch`; tileset animations; 08a's test gaps), 08c trainers and menus (findings pre-ruled), 08d
stand-ins, 08e the catch. Brief §11.28.4. Docs only. **Next: the implementer the user names runs 08b.**

### 2026-10-28 (A5c3f checkpoint-08a checked) — Claude

Checked 08a (note 72 **§11.27**): passes. The live changes are only the approved `TextBox` port and the tree-shaken
accessor; the session follows the brief's order; the map bytes match `tileset_headers.asm` for all 24 maps. Gates re-run:
ROM **6099/6099**, no-ROM **5850 / 249**, bundle `index-BcAMTGMe.js`. My 9 mutations: 3 plain, 2 snapshot-only, 4 escaped
(B in scroll waits, the MID text speed, the host sound wait, the Forest's tile animation) → **08b item 0**; the map-name
keyed tile animation → 08b item 2. **Next: Claude spikes a trainer battle, then briefs 08b.**

### 2026-10-28 (A5c3f checkpoint-08a continued3; core ready for check) — Codex

Bound the real TrainerAI with throwing08b dependencies under §11.26; restored blackout and
removed the stop-probe. Full wild ledgers pin AI call counts, zero frames/carryfalse and no08b
handoffs. Session finish decodes blackout carry from the existing faint-loop exit. Completed
the first-load census (19 fetches/358 decodes, each once), real-session text sound/wait/bank
proofs, clock/animation controls and18/18 plain-assertion mutation proofs. No snapshots changed.
Ordered gates pass: ROM **6099/6099**, no-ROM **5850 /249 skip**; bundle remains
**index-BcAMTGMe.js**,405392 bytes. Results note72 §10.12.11–14 and reproducible mutation evidence.
One local commit, never pushed. **Stopped for Claude's check.**08b item1 remains the browser-safe
species loader; no08b work or live wiring.

### 2026-10-28 (A5c3f checkpoint-08a wild TrainerAI ruling) — Claude

The stop was right: `MainInBattleLoop` calls `TrainerAI` on every enemy turn, and the ASM returns at once in a wild
battle. My brief's throwing stub blocked every wild enemy move. Ruled (note 72 **§11.26**): bind the real `trainerAI`
with an environment that throws `'08b'`; ledgers assert the port is called, returns carry false in zero frames, and its
environment is never touched. Bundle `index-BcAMTGMe.js` (the §11.24 seam) accepted. Carry to **08b item 1**:
`battle_trainer_party.ts` imports `node:fs`, so the species provider must load through `fetch`. **Next: Codex resumes
08a.**

### 2026-10-28 (A5c3f checkpoint-08a continued2; partial core, wild-AI stop) — Codex

Optional TextBox sound owner, private battle box, checked bank08 IDs, audio teardown and partial
session loader/random/lifecycle/host.13 new cases pin win (Tackle123), RUN, HRAM, clock, sound/
teardown and unchanged default facade. Required blackout reaches08b: every enemy turn calls
TrainerAI, whose ASM wild guard returns carryfalse; the brief requires an unconditional08b throw.
Evidence/proposed wild-only guard ruling in note72 **§10.12.7–10**. Retained stop-probe expects
the throw; successful blackout and17 mutation runs remain pending. Ordered gates pass:
typecheck/build; ROM **6095/6095**, no-ROM **5846 /249 skip**; new approved TextBox-only bundle
**index-BcAMTGMe.js**,405392 bytes. One local commit, never pushed. **08a incomplete; stopped
for Claude's check/ruling. No08b work.**

### 2026-10-28 (A5c3f checkpoint-08a sound-ID ruling) — Claude

The stop was right; §11.24 wrongly named the field table `SFX_IDS`. Ruled (note 72 **§11.25**): a session-owned
bank-`$08` text-sound table reusing `battle_items.ts`'s checked IDs (`caught_mon` `$9A`, `dex_page_added` `$98`,
`get_item1` `$86` with `level_up`'s data); `audio/sound_ids.ts` untouched; `get_item2` / `get_key_item` are field-only,
so they are excluded and an unknown name throws. **Next: Codex resumes 08a at item 1.**

### 2026-10-28 (A5c3f checkpoint-08a continued; sound-ID census stop) — Codex

Resumed item1 under§11.24. The committed sound-op census finds caught_mon (ItemUseBallText05,
Audio2$9A) and dex_page_added (ItemUseBallText06,$98) absent from required SFX_IDS. §11.24 item5
explicitly requires stopping. level_up is a remapped asset; original get_item1 already hasID$86.
Evidence, complete census and proposed mapping ruling in note72 **§10.12.5–6**. No code/test edits;
item0/accessor unchanged. Ordered retained-tree gates pass: typecheck/build; ROM **6082/6082**,
no-ROM **5833 /249 skip**; still `index-DCGYEZm7.js` (sound port not yet implemented).
One local commit, never pushed. **08a incomplete; stopped for Claude's check/ruling. No08b work.**

### 2026-10-28 (A5c3f checkpoint-08a stop checked; text-sound ruling) — Claude

Item 0 and the accessor pass (note 72 **§11.24**). The stop was right: the battle's `TextBox` plays and waits on the
global audio facade, which writes no channel IDs, so `BattleAudio`'s gate silences every text sound in a session.
Ruled: an optional sound port on `TextDisplayHost` (default unchanged), passed only to the battle's own `TextBox` and
bound to the session's `BattleAudio`. The bundle changes in 08a for that seam alone, with live behaviour proved
unchanged. Advance rulings for other facade callers and unplayable text sounds. **Next: Codex resumes 08a at item 1.**

### 2026-10-28 (A5c3f checkpoint-08a item0/accessor; text/audio stop) — Codex

Item0's stale frozen-row test passes and fails plainly under07c mutationg (statusSLP and43px
instead of null/12px). Added the live audio-engine/bank accessor and exported the existing SFX
loader; bundle unchanged. Stopped at an uncovered owner boundary: BattleHost's TextBox hard-codes
global audio; facade startSfx bypasses BattleAudio's IDs and its channel gate discards those notes.
Real-engine probe fails for the facade's downstream path, passes through BattleAudio.play.
Evidence/proposed optional text-audio seam in note72 **§10.12**. No session module or teardown
implemented; remaining08a scope listed there. Ordered retained-tree gates: typecheck/build clean,
ROM **6082/6082**, no-ROM **5833 /249 skip**, `index-DCGYEZm7.js` unchanged. One local commit,
never pushed. **08a incomplete; stopped for Claude's check/ruling. No08b work.**

### 2026-10-28 (A5c3f checkpoint-08 planned; 08a briefed) — Claude

Planned 08 (note 72 **§11.23**), split into 08a (the session's core, wild battles), 08b (trainers, the bag, the party
menus), 08c (the catch's stand-in screens: live modules, the bundle changes on purpose) and 08d (the catch's
hand-offs). Found: `BattleAudio` installs permanent hooks on whatever `SfxEngine` it gets (no teardown), so 08a adds
`dispose()`; the stand-in screens can't be built without editing live classes. 08a brief §11.23.3, with 07c's escape
as item 0. Docs only. **Next: Codex runs 08a** (named by the user).

### 2026-10-28 (A5c3f checkpoint-07c checked) — Claude

Checked 07c (note 72 **§11.22**): passes. The codec module's imports, the refresh, every writer, the menus, the species byte
and the binder match the brief. Codex's mirror-only snapshot audit and control proof accepted; my spot check agrees
(`battle_whole` event counts equal except `mirror`, 91 → 98). Gates re-run: ROM **6081/6081**, no-ROM **5832 / 249**,
bundle unchanged. My 8 mutations: 7 caught plainly; g (the medicine env's `frozen` rows built without a refresh) escaped
and is real → **08's item 0**. **Next: Claude plans and briefs 08, the production session.**

### 2026-10-28 (A5c3f checkpoint-07c implemented; awaiting Claude) — Codex

Unused low-level party codec and in-place changed-field refresh; byte-first writers and all menu
openings use it. State-aware party binder and raw internal species selection replace SWITCH's repair.
21 new no-ROM cases; Route1's cached EXP8024 equals the complete decoded record. All14 mutations
fail plain assertions. Audited26 mirror-only snapshot changes (269 decoded-field checks; seven new
mirror events), old-writer control26/26, then file-only golden update. Pre-ruled fixture edits only.
Ordered default-worker gates: typecheck/build clean; ROM **6081/6081**, no-ROM **5832 /249 skip**;
unchanged `index-DCGYEZm7.js`. Results/artifacts/carries in note72 **§10.11**. One local commit,
never pushed. **Stopped for Claude's check. No08 work.**

### 2026-10-28 (A5c3f checkpoint-07c briefed) — Claude

Studied the code and context, then planned 07c (note 72 **§11.21**). Most of §10.1.5's "readers" are narrow mirror writes;
only the three party menus and the status screen consume objects, and two party writers (`checkDefrost`, the flute) never
mirror. So the bytes are authoritative, the mirror is refreshed whole (07a's codec, in place, changed fields only) after
each existing write and whenever a menu opens. Also found: the A5c2 party menu stores the dex number in
`wCurPartySpecies` / `wBattleMonSpecies2` (the cartridge stores the internal index). A reverted spike measured the fallout:
an import-order hazard (`D = {...A}`; the codec must move to a low-level module) and 31 expected old-test failures, all
pre-ruled in the brief. Brief §11.21.3. No code committed; tree clean after the spike. **Next: the implementer the user
names runs 07c.** The user named Codex.

### 2026-10-28 (A5c3f checkpoint-07b checked; handoff written) — Claude

Checked 07b (note 72 **§11.20.1**): the world encoder, outcome decoder, box variant and option packers match §10.1.5 and
§11.18–19, addresses check, nothing live touched; my 8 mutations all caught, Codex's 14 all plain. Gates ROM **6060/6060**,
no-ROM **5811 / 249**, bundle unchanged. Wrote the **handoff (§11.20.2)**: Claude briefs 07c (the party refresh) next, then
08–10 and the play-test; lessons on rulings and slice size; O-46 (timing tests) opened. No code changed. The user paused
the project here.

### 2026-10-28 (A5c3f checkpoint-07b continued2; implemented, awaiting Claude) — Codex

Unused BattleWorld/input encoder and post-EndOfBattle outcome decoder, exact options, two event inputs,
current-box33-byte codec and capacity20 bag guard. No event flags returned;08 preserves the live Set and
retains the raw modifier.29 new no-ROM cases include real04b Route1 EXP/seen/owned/money, Bug Catcher prize,
real ball/happiness/Pay Day paths. All14 mutations fail plain assertions; old tests/snapshots untouched.
Owner/address table, object losses and08/10/11/backlog carries in note72 **§10.10.6–8**. Ordered default-worker
gates pass: typecheck/build clean, ROM **6060/6060**, no-ROM **5811 pass /249 skip**; bundle unchanged.
One local commit, never pushed. **Stopped for Claude's check. No07c work.**

### 2026-10-28 (A5c3f checkpoint-07b event-flag ruling) — Claude

The stop (note 72 §10.10.4) was right: the live flag set mixes event bits, badges and status bits (`USED_POKECENTER` is
`$D72D` bit 2). An audit of battle paths shows the battle reads two event bits (`$2F`, `$550`) and writes none. Ruled
(**§11.19**): encode only those two by an explicit table; the outcome carries no event flags; 08 leaves the live set alone;
the full string→cell mapping is 10's. No code changed.

### 2026-10-28 (A5c3f checkpoint-07b continued; saved flag-array stop) — Codex

Resumed item1 under §11.18. The whole saved `eventFlags` string Set includes USED_POKECENTER, which
ASM stores at `wStatusFlags4` D72D bit2, outside `wEventFlags` D746. Encoding every string into the event
array conflicts with ASM; dropping it violates the whole-array round-trip. Stopped; no workaround or code
changes. Source evidence and proposed representation ruling in note72 **§10.10.4–5**. Modifier requirements
remain accepted/pending. Ordered default-worker retained gates pass: typecheck/build clean, ROM **6031/6031**,
no-ROM **5782 pass /249 skip**, bundle unchanged. One local docs commit, never pushed.
**07b incomplete; Claude rules on flags. No07c work.**

### 2026-10-28 (A5c3f checkpoint-07b item 0 checked; emotion modifier ruled) — Claude

Item 0 passes (note 72 **§11.18**). The stop was right: `wPikachuEmotionModifier` (`$D49B`) is saved cartridge data
written by items, by learning Thunder and by poison, and the live game has no field for it. Ruled: a raw byte in the world
and the outcome, 0 today, kept across battles by 08 and saved by 10. Backlog and 11 carries recorded. No code changed.

### 2026-10-28 (A5c3f checkpoint-07b item0; Pikachu modifier owner stop) — Codex

Added two new no-ROM assertions pinning dual-type type2 and all four originalStats words; Claude's f/h
mutations each fail plainly, restored afterward. Owner audit confirms D49B is `wPikachuEmotionModifier`,
but no live owner exists; the exposed displayed emotion is `wExpressionNumber` D447. No default is specified
for this required census input. Stopped under §11.17.3 item4; evidence/proposed ruling in note72 **§10.10**.
No bridge APIs, live/production source, old tests or snapshots changed. Ordered default-worker gates pass:
typecheck/build clean, ROM **6031/6031**, no-ROM **5782 pass /249 skip**; bundle unchanged.
One local commit, never pushed. **07b incomplete; Claude checks item0 and rules on the owner. No07c work.**

### 2026-10-28 (A5c3f checkpoint-07a checked; 07b briefed) — Claude

Checked 07a (note 72 **§11.17.1**): the codec matches `party_struct`, the PP arithmetic and status bits are right, the
decoder is strict, the lazy names were proved failing first, and the 24-snapshot audit is convincing (with the old decoder's
semantics, all 78 cases pass against the old goldens). My 10 mutations: 7 caught, 1 equivalent, 2 escaped (dual-type
`type2`, `originalStats`), which are 07b's item 0. Re-split the rest of 07 into **07b, inputs and outputs (brief §11.17.3)**,
and 07c, the party refresh. No code changed.

### 2026-10-28 (A5c3f checkpoint-07a continued4; implemented, awaiting Claude) — Codex

Restored accepted drafts/seeds; audited every changed snapshot leaf, proved old-decoder control green,
then updated only init6/start16/move_anim1/pictures1 snapshots. Fresh lazy-name test fails eager, passes lazy.
Added unused raw66-byte codec, live adapters, strict decoder and10 no-ROM cases; all13 mutations fail plain
assertions. Object losses and07b/11 handoffs documented in note72 **§10.9.12–15**. Old assertions/thresholds
unchanged. Ordered gates pass at default workers: typecheck/build clean, ROM **6029/6029**, no-ROM
**5780 pass /249 skip**; bundle unchanged. One local commit, never pushed.
**Stopped for Claude's check. No07b work.**

### 2026-10-28 (A5c3f checkpoint-07a timing ruling) — Claude

Read §10.9.10: the permitted seeds cleared all 104 name-buffer failures with no assertion edits (accepted). The stop
was a 1.10 ms wall-clock result in the untouched `battle_screen_render.test.ts` timing case, which is machine load. Ruled
(**§11.16**): a timing failure in an untouched file is re-run alone; it continues if that passes, and stops if not.
Thresholds are never edited. 07a resumes at the snapshot audit. No code changed.

### 2026-10-28 (A5c3f checkpoint-07a continued 3; renderer timing stop) — Codex

Restored the drafts and seeded only permitted name buffers; all104 old decoder failures cleared, including
the three original expected-error assertions. Full ROM run: **5994 pass /25 fail** =24 snapshot mismatches
plus the untouched renderer's **1.1013ms <1ms** performance assertion. Stopped under §11.15 item3;
no snapshot update, codec completion or mutations. Every seed and the pending audit counts are logged in
note72 **§10.9.10–11**. Provisional files preserved under `.git/checkpoint07a-continued3-stop/`, then removed.
Ordered retained-tree gates pass at default workers: typecheck/build clean, bundle unchanged,
ROM **6019/6019**, no-ROM **5770 pass /249 skip**. One local commit, never pushed.
**07a incomplete; Claude checks the timing stop. No07b work.**

### 2026-10-28 (A5c3f checkpoint-07a general fixture ruling; Sol named) — Claude

Codex's full-suite audit (note 72 §10.9.8) found 104 old-fixture failures, all strict-decoder throws on name buffers
that synthetic fixtures never wrote, plus two more name-derived snapshot files. Replaced the case-by-case rulings with
one general rule (**§11.15**): fixtures may seed terminated names where the failure is a name-buffer decoder throw and
nothing else changes, and name-derived snapshots may be updated after audit. Anything else is a stop. The user named
GPT Sol to finish 07a. No code changed.

### 2026-10-28 (A5c3f checkpoint-07a continued 2; full-suite audit stop) — Codex

Re-applied the saved decoder migration, lazy names and permitted host fixture seed. The required full old-suite
audit failed: **5891 pass /128 fail** (104 non-snapshot failures, including three plain assertion failures;
24 snapshot mismatches, two outside init/start). Census and traces: note72 **§10.9.8–9**. Stopped as required;
no `vitest -u`, no fixture exceptions extended, no codec mutations attempted. Provisional changes removed;
original drafts and audit evidence preserved locally under `.git/`. No gameplay or snapshot changes retained.
Ordered retained-tree gates all passed at default workers: typecheck/build clean, bundle unchanged,
ROM **6019/6019**, no-ROM **5770 pass /249 skip**. One local commit, never pushed.
**07a remains incomplete; Claude must rule on the additional fixtures and two snapshot files. No07b work.**

### 2026-10-27 (A5c3f checkpoint-07a snapshot ruling; paused for the night) — Claude

Codex stopped again (note 72 §10.9.5): the strict decoder turns 22 old snapshots' `Wild R??????` into `Wild Rattata`.
Ruled (**§11.14**): those snapshots recorded the old decoder's bug, so they may be updated after an audit showing the
diff is only the name letters, their cells and downstream hashes. Codex's removed drafts are kept locally under
`.git/checkpoint07a-continued-stop/`. Paused at the user's request; 07a resumes from those drafts. No code changed.

### 2026-10-27 (A5c3f checkpoint-07a continued; snapshot stop) — Codex

Resumed under §11.13. Strict charmap migration plus lazy HUD names and the single authorized fixture seed exposed
22 old snapshot mismatches: the existing goldens contain `R??????`, while the correct decoder prints `Rattata`.
Stopped under the explicit no-snapshot-change rule; no snapshot update or fallback. All provisional code/fixture
edits removed; checked item0 retained. Evidence and pending work in note72 **§10.9.5–7**. Retained-tree gates:
typecheck/build clean, bundle unchanged; ROM6019/6019 at4 workers after only the default Pewter timeout;
no-ROM5770 pass /249 skip at default workers. No snapshots or old tests changed.
One local commit, never pushed. **07a remains incomplete; Claude rules on the snapshot boundary. No07b work.**

### 2026-10-27 (A5c3f checkpoint-07a item 0 checked; NULL ruled) — Claude

Checked Codex's 07a item 0 (note 72 **§11.13**): passes. The stop was right: `$00` is `<NULL>`, and printed it shows
the debug `TextIDErrorText`, not an empty name. Ruling: a strict decoder (throws on `$00`, unreachable in play); `hudContext`
reads names lazily; one narrow exception seeds `@` in one old `battle_host.test.ts` fixture's two name buffers; the codec
keeps raw name bytes. Codex's PP table accepted. 07a resumes from item 1. No code changed.

### 2026-10-27 (A5c3f checkpoint-07a item0; NULL/name stop) — Codex

Item0 verified: flipped player-back sprite-owner assertion catches Claude's b; one canonical flip constant, INIT alias
carried to11. Codec migration then hit the ASM NULL/debug-text vs unchanged zero-filled-name fixture conflict:
20 targeted failures. All provisional codec/decoder/call-site edits removed; no old snapshot/test edits beyond item0.
Trace and PP audit (165 moves, no ambiguity) in note72 **§10.9**. Retained-result gates: typecheck/build clean;
default runs hit only Pewter5000ms timeouts,4-worker reruns ROM **6019/6019**, no-ROM **5770 /249 skip**; bundle unchanged.
One local commit; never pushed. **07a incomplete: Claude rules on NULL next. No07b work.**

### 2026-10-27 (A5c3f checkpoint-06 checked; 07 split; 07a briefed) — Claude

Checked Codex's 06 (note 72 **§11.12.1**): front/back boxes, the flip (nibble reversal + merge SWAP), both sprite-owner
copies and the trainer rows match the ASM. My 10 mutations: 8 caught plainly, 1 equivalent (alpha), 1 escaped (sprite
owner flip), which is 07a's item 0 with the duplicate `wSpriteFlipped` constant. My default-worker ROM run passed
**6019/6019**; the `pewter_tripwire.test.ts` timeout Codex hit is machine load (raised with the user). Split 07 into
**07a, the party codec + charmap decoder (brief §11.12.3)**, and 07b, the census. No code changed.

### 2026-10-27 (A5c3f checkpoint-06 implemented; awaiting Claude) — Codex

Unused pure picture boxes, shared RGBA decode, trainer metadata and independent sprite owner;16 new no-ROM tests.
All12 mutations fail plainly; item0 j fails both base-tile assertions. Real04 pixels asserted before the new snapshot.
Old snapshots/rig unchanged; no extraction or trainer_flow edit. Its CHIEF mapping is a checkpoint11 carry (§10.8).
Ordered gates: typecheck/build clean; full ROM **6019/6019**, no-ROM **5770 /249 skip**, with4 workers after two
default-worker Pewter5000ms load timeouts. Bundle unchanged. One local commit; never pushed.
**Next: Claude checks checkpoint-06. Checkpoint-07 not started.**

### 2026-10-27 (A5c3f checkpoint-05 checked; 06 briefed) — Claude

Checked Codex's 05 (note 72 **§11.11.1**): the OFF-path `MoveAnimation`, the shakes, the blink and the sound bands
match the ASM; the new WRAM addresses check against pokered's symbols with Yellow's one-byte shift. Frame totals
re-added (Tackle 108 / 123; type-5 neutral 53 including the final sound wait). My 16 extra mutations: 15 caught
plainly, 1 escaped (`hBaseTileID` unwritten), which is 06's item 0. Wrote the **checkpoint-06 brief (§11.11.2)**:
front and back 7x7 boxes, `wSpriteFlipped`, trainer pics, the sprite-tile owner, one decode path. No code changed.

### 2026-10-27 (A5c3f checkpoint-05 implemented; awaiting Claude) — Codex

Unused OFF-path move animation: palettes/waits, all six applying types, hit sounds, byte cleanup and WY VBlank hold.
Item0's b/g/h/j/n all fail plainly;14/14 new animation mutations also fail plain assertions. Added18 new cases/ledgers
and three item0 cases; old rig and all old snapshots unchanged. Real Route1 Tackle spans123 frames. Note72 **§10.7**.
Ordered gates green: typecheck/build, ROM **6003/6003**, no-ROM **5754 /249 skip**; bundle unchanged.
One local commit; never pushed. **Next: Claude checks checkpoint-05. Checkpoint-06 not started.**

### 2026-10-27 (A5c3f checkpoint-04b checked; 05 briefed) — Claude

Checked Codex's 04b (note 72 **§11.10.1**): `StartBattle`, the Safari loop and `initBattleCommon` match the ASM line
for line; the binder alias fix and the type-only census fix are accepted. My 14 mutations: 7 caught plainly, 2 only by
snapshot (b, j), 2 escaped but can't happen (a, c), 3 escaped and real (g: fainted lead species; h: missed ball with no
bait or anger; n: stale `wCurSpecies`). Those five are 05's item 0. Wrote the **checkpoint-05 brief (§11.10.2)**, the
OFF-path move animation, after re-checking §10.1.9 against the ASM (vertical-shake WY sequence and VBlank restore
added). No code changed.

### 2026-10-27 (A5c3f checkpoint-04b continued; awaiting Claude) — Codex

Implemented the unused StartBattle/Safari loop and composed post-transition → EndOfBattle → restores entry,
under the E000 modelling boundary ruling. New20 tests/16 ledgers; all16 mutations fail plain assertions (17 runs).
Real Bait/Rock histories prove the ASM-defined badge-alias fix in the unused binder. Old tests/rig/snapshots
unchanged except the import guard. Note72 **§10.6** records source, correction, mutation table and gate retries.
Final ordered gates: typecheck/build clean; ROM **5982/5982**; no-ROM **5733 / 249 skip**; bundle unchanged.
One local commit; no push. **Next: Claude checks checkpoint-04b. No checkpoint05 work.**

### 2026-10-27 (A5c3f checkpoint-04b item 0 checked; scan ruled) — Claude

Checked Codex's item 0 (note 72 **§11.9**): it passes; my mutations C/F/L/S/V each fail a plain assertion. The scan
stop was right, and the trace is correct: in a wild battle `wEnemyMon1HP` is `wWaterMons`, which Route 1 never writes.
Ruling: the stored byte has seven readers, all link-only, and the engine throws on link. So the port walks exactly
and stops before `$E000`, a named modelling boundary; Route 1 stores `$2F`. Four tests and two mutations were added to
the brief. 04b continues from item 1. No code changed; gates unchanged from Codex's run.

### 2026-10-27 (A5c3f checkpoint-04b item 0; enemy-scan stop) — Codex

Item 0 complete: own empty-program key, named daycare selector, plain picture/HUD/OAM assertions and the two
new cases. Claude's C/F/L/S/V all fail plain assertions; snapshot changes are only22 program-key replacements.
Then hit §11.8's required stop: Route 1 has43 zero pairs in WRAM, next `$E008`; no StartBattle code or workaround.
Trace and source-only Safari carry check in note72 **§10.5**. Gates in order: typecheck/build clean, ROM **5962/5962**,
no-ROM **5713 / 249 skip**; bundle unchanged. One local commit; no push. **04b incomplete; Claude reviews the scan next.**

### 2026-10-27 (A5c3f checkpoint-04 checked; 04b briefed) — Claude

Checked Codex's checkpoint-04 (note 72 **§11.7**): it passes the ASM. Every constant was re-checked against pret's
symbols. Codex's two trace corrections (`$77` is never stored; the back pic is two 49-tile copies) and its daycare-byte
fix in the unused loader are accepted. Found: the empty print should use `_InitBattleCommon.emptyString` (correction
12 was wrong). Claude's 22 mutations: 19 caught, 2 escaped (stale `wTrainerClass`, `wSpriteFlipped`), 1 equivalent; 3
snapshot-only. All go into 04b's item 0. Gates green: ROM **5960/5960**, no-ROM **5711 / 249**, bundle unchanged. Wrote
the **04b brief (§11.8)**: `StartBattle` with the Safari loop, `EndOfBattle`, the restores, one composed entry. One
local commit; no push.

### 2026-10-27 (A5c3f checkpoint-04 implemented; awaiting Claude) — Codex

Unused pre-transition setup, persistent RNG and the post-transition battle start through the instruction before
StartBattle; opening text, party balls and interim slide tail on the real frame/text/audio owners (note 72 §10.4).
19 new tests, 11 ledgers; all 12 requested mutations caught/restored. Fixed one ASM-proved unused-loader omission
(daycare selector), with a failing-then-passing new test. Gates in order: typecheck/build clean, ROM **5960/5960**,
no-ROM **5711 / 249 skip**; bundle `index-DCGYEZm7.js` unchanged. Existing name-codec and presentation hand-offs
remain recorded in §10.4.3. One local commit; no push. **Next: Claude checks checkpoint-04. 04b not started.**

### 2026-10-27 (orientation; Codex named for checkpoint-04) — Claude

Read the context files and the code checkpoint-04 composes. Gates re-run: typecheck clean, ROM **5941/5941**. The user
named Codex for checkpoint-04 (DECISIONS #84); the brief (note 72 §11.6) is unchanged. Stale baselines noticed in
PROJECT.md, ARCHITECTURE.md *Stack* and CONVENTIONS.md *Verification*; STATUS.md is ~49 KB, due an archive move.
Docs only; one local commit; no push.

### 2026-10-27 (codebase and context study) — Codex

Read the entry-point rules, current handoff and recent sessions, project goals, roadmap, architecture, conventions,
decision summaries and latest decisions; surveyed the eight subsystem docs and traced the runtime entry, extraction,
save, text, overworld and unused battle-host/import-guard code. Read note 72's checkpoint-03 check and checkpoint-04
brief. No implementation checkpoint claimed or started. Current handoff remains A5c3f checkpoint-03 checked,
checkpoint-04 briefed for Grok, with Claude checking. No gameplay changes or tests run; baseline numbers above are
the prior verified results. Study logged and committed locally; no push.

### 2026-10-27 (A5c3f checkpoint-03 checked; 04 briefed) — Claude

Checked checkpoint-03 (note 72 **§11.5**). The 44 red tests were Claude's brief's fault: the byte-exact `getMonName`
changed byte maps the brief hadn't authorized editing. Claude updated the hand-written expectations, re-snapshotted
five files and audited every changed line (only `$50` name pads, `wAnimationID` `$C7`→`$C1`, toss 199→193). It
restored a snapshot that `vitest -u` had emptied, and added a rule against that. Gates green: ROM **5941/5941**,
no-ROM **5692 / 249**, bundle unchanged. Wrote the checkpoint-04 brief (§11.6). One local commit; no push.

### 2026-10-27 (A5c3f checkpoint-03: the trainer's party) — Grok

Unused `battle_trainer_party.ts`: names (13-byte rival spill and packed class names), pic via `ROCKET.picOverride` and a
WeakMap, base-money BCD, `ReadTrainer` with the enemy `_AddPartyMon` bytes, special-move ids without PP, and the
`AddBCD` money loop. Enemy nicknames are not written (`add_mon.asm` skips naming). `getMonName` copies 10 bytes and an
`@` at +10. `TOSS_ANIM` is `$C1`. The module stays off the production graph. New tests pass (22 party, including the
47-class ROM walk, plus the toss pin). Bundle still `index-DCGYEZm7.js`. ROM **5897 pass / 44 fail** (5941); no-ROM
**5648 pass / 44 fail / 249 skip**. The 44 old failures are listed in note 72 §10.3.5 and were not edited. No gameplay
claim. Stop for Claude's check. Do not start checkpoint-04. One local commit; no push.

### 2026-10-27 (end of day) — Claude

Closed for the night. A5c3e is complete; A5c3f is planned (note 72), with checkpoints 01–02 checked, O-45 answered
(#83), and Grok implementing. **Grok is mid-checkpoint-03** (the trainer's party, brief §11.4): its uncommitted files
(`battle_trainer_party.ts` and its test, the toss-id fix in `battle_item_ball.ts`, the rig, the guard,
`battle_loaders.ts`, the items snapshot) were left untouched. **Next session:** Grok commits 03 → Claude checks it
(§11.5), then writes the 04 brief. Baseline ROM 5918/5918, no-ROM 5670 / 248; bundle `index-DCGYEZm7.js`. Committed
STATUS.md only; no push.

### 2026-10-26 (A5c3f checkpoint-02 checked; 03 briefed) — Claude

Checked checkpoint-02 (note 72 **§11.3**). The three failing tests came from Claude's brief: a top-level
`jessieJames` key in a map of classes. Claude moved it into `ROCKET.picOverride`, regenerated, and pinned it.
Gates green: ROM **5918/5918**, no-ROM **5670 / 248**, bundle unchanged. Wrote the checkpoint-03 brief (§11.4).
One local commit; no push.

### 2026-10-26 (A5c3f checkpoint-02 data) — Grok

Extracted the four bank-`$08` sounds, `ghost.png`, trainer pics (CHIEF → `scientist.png`; Jessie & James as
`jessieJames`), and folded `stat_mod_text` into `extractRom()`. Setup: 195 JSON; static 525 PNG + 3 tilemaps +
195 JSON. Bundle stayed `index-DCGYEZm7.js` (405.27 kB / 124.99 kB gzip). Typecheck and build clean. ROM
**5915 pass / 3 fail** (5918); no-ROM **5668 pass / 2 fail / 248 skip**. The failures are `extraction.test.ts`,
`data.test.ts` and `battle_ai_moves.test.ts`, left unedited (note 72 §10.2.5). **O-45 is still open.**
**Next: Claude checks checkpoint-02.** One local commit; no push.

### 2026-10-26 (A5c3f checkpoint-01 checked; 02 briefed) — Claude

Checked Grok's trace (note 72 **§11.1**). Re-verified the two-`BattleRandom` wild DVs, the shared gym byte `$D05B`,
`TOSS_ANIM` `$C1` (A5c3e's ball code stores `$C7`, a missed bug, fixed in 03) and the Marowak fall-through. The
existing `baseMoney` is exact. The random state lands in 04. Wrote the checkpoint-02 brief (§11.2): four sounds,
`ghost.png`, trainer pics in `trainers.json`, and the `stat_mod_text` fold. O-45 is still open. One local commit;
no push.

### 2026-10-26 (A5c3f checkpoint-01 traced) — Grok

Traced the switch-over. No code, no tests, no build. Results are note 72 **§10.1**. Eighteen corrections to §1–§4:
wild DVs are two `BattleRandom` draws and they happen before A5d's transition; `wLoneAttackNo` is `wGymLeaderNo`;
`TOSS_ANIM` is `$C1` while `battle_item_ball.ts` stores `$C7`; the four sounds and `ghost.png` are the missing
assets. All 16 brief items are answered. Ten questions for Claude are in §10.1.17. **O-45 is not answered.**
Baseline unchanged (ROM 5908/5908, no-ROM 5670 / 238, bundle `index-DCGYEZm7.js`). **Next: Claude checks
checkpoint-01.** One local commit; no push.

### 2026-10-26 (A5c3f planned) — Claude

Planned the switch-over in **`notes/72-a5c3f-plan.md`**. Traced `init_battle.asm`, `StartBattle`,
`PrintBeginningBattleText`, `ReadTrainer` and the OFF path of `MoveAnimation`, plus `main.ts`'s battle start and end.
Nine findings: the object ↔ byte adapters are lossy; production randomness would repeat; the pictures need 7×7
placement; four sounds are unextracted; the naming screen has no nickname mode; the save must store stats, but only
after the switch. Twelve checkpoints; the checkpoint-01 brief is §6. **O-45** (four questions) is open. One local
commit; no push.

### 2026-10-26 (A5c3e checkpoint-10b checked; A5c3e closed) — Claude

Codex ran out of usage before committing; Claude normalized ARCHITECTURE.md's line endings, logged and committed its
10b work, then checked it (note 71 **§11.38**). T6/T7 re-derived from the ASM, including the Counter regression (stale
TACKLE record doubles stale Ember damage) and its control. 6 of Claude's 7 planted bugs fail; the 7th (TrainerAI
carry-in) is invisible to the rig by design and caught by the unit suite. Gates green: ROM **5908/5908**, no-ROM
**5670 / 238**, bundle unchanged. **A5c3e is complete**; updated CLAUDE.md, PLAN and PROJECT. Open for A5c3f: keep or
remove `TrainerMoveSelection`. **Next: Claude writes the A5c3f brief.** One local commit; no push.

### 2026-10-26 (A5c3e checkpoint-10b implemented) — Codex

Resumed 10b at §11.36.2 under §11.37 (note 71 **§10.19**). Real-only rig options (`trainerTrace`, class, `wAICount`,
enemy moves/species/status, header types), `battle_whole_trainer_ai.test.ts` T1–T7 (14 cases), and
`a5c3e_retirement.test.ts` (8 + 10 old cases, the six stale math titles, the caller census). 21/21 mutations caught; no
production fix. ROM **5908/5908**, no-ROM **5670 / 238**; bundle unchanged. ARCHITECTURE and CONVENTIONS updated. Ran
out of usage before this entry and the commit; Claude wrote both from Codex's on-disk work. One local commit; no push.

### 2026-10-26 (A5c3e checkpoint-10b T2 stop checked) — Claude

Codex's stop was correct (note 71 **§11.37**): `PlaySoundWaitForCurrent` waits only for the previous sound. Corrected
T2's wording in §11.36.3 (the heal sound starts before the text, no post-wait) and added mutation 8b (a post-wait
must fail). No code changed; baseline unchanged (ROM 5890/5890, no-ROM 5652 / 238). **Next: Codex resumes 10b at
§11.36.2.** One local commit; no push.

### 2026-10-26 (A5c3e checkpoint-10b T2 sound-order stop) — Codex

Re-checked the facts table against ASM; T2's sound-completion requirement conflicts with
`home/delay.asm:8–12` and the checked helper. Proposal/evidence in **note 71 §10.18**; no code changed,
0/20 mutations attempted. Ordered gates green: ROM5890/5890, no-ROM5652/238 skip; bundle unchanged.
**Awaiting Claude's T2 correction; 10b incomplete, A5c3e open.** One local commit; no push.

### 2026-10-26 (A5c3e checkpoint-10 checked; 10b briefed) — Claude

Checked checkpoint-10 (note 71 **§11.35**): the opt-in rig, H1–H12 (18 cases) and the POKé BALL decoder fix are all
accepted. Re-derived H1 `$63` and the H2/H4 box-level bytes from the ASM. 7 of Claude's 8 planted bugs fail; the 8th is
equivalent (the ball sets the owned flag first). Gates green: ROM **5890/5890**, no-ROM **5652 / 238**, bundle
unchanged. Wrote the **10b brief (§11.36)**: T1–T7 (RIVAL2 Potion, BROCK Full Heal, JUGGLER switch with the `$FF`
reload, MISTY X Defend, a thrash gate, LORELEI's Dewgong scoring, and the Counter regression with its control), the
retirement manifests and census, 20 mutations, and the closing docs. **Next: Codex runs 10b.** One local commit;
no push.

### 2026-10-26 (A5c3e checkpoint-10 resumed; awaiting check) — Codex

Opt-in real rig,18 player-item histories/snapshots; all17 mutations caught. One permitted unused ball-name
decoder fix, with a focused test; old whole-battle files unchanged. Results **note 71 §10.17**.
Gates in order: typecheck/build clean, ROM5890/5890, no-ROM5652/238 skip; bundle unchanged.
**Stopped for Claude's check;10b unstarted.** One local commit; no push.

### 2026-10-26 (A5c3e checkpoint-10 item-0 stop checked) — Claude

Checked Codex's stop (note 71 **§11.34**). The brief missed that a nonzero status byte reaches `ReadMove`,
whose records need `loadBattleMoveData`; granted the setup exception and applied it to `battle_math.test.ts`
and `battle_math_fixes.test.ts`. All four restored fixtures pass with their original assertions; the type-2
pin is accepted. Typecheck/build clean, bundle `index-DCGYEZm7.js` unchanged; ROM **5871/5871**, no-ROM
**5633 / 238 skip**. **Next: Codex resumes checkpoint-10 at §11.33.3.** One local commit; no push.

### 2026-10-26 (A5c3e checkpoint-10 item 0; setup stop) — Codex

Applied the four permitted PAR fixture edits and the second-type-only AI pin. All four restored fixtures
throw before their assertions because the two math suites never call `loadBattleMoveData`; stopped under
§11.33.2, with the concrete loader proposal in **note 71 §10.16**. New AI pin passes and catches the escaped
mutation (1 failure). Typecheck/build clean; bundle unchanged. ROM 5866 pass / 5 fail (four setup errors plus
one unrelated timeout); no-ROM 5629 pass / 4 fail / 238 skip. Timeout passes isolated and in no-ROM.
Rig, whole-battle files/snapshots and production untouched. **Next: Claude settles the loader exception;
resume 10 afterwards. Checkpoint-10b not started.** One local commit; no push.

### 2026-10-26 (A5c3e checkpoint-10 briefed; split 10 / 10b) — Claude

Wrote the checkpoint-10 brief (note 71 **§11.33**). **10 is split**: 10 = item 0 (the `[1]` fixtures get
`wBattleMonStatus` PAR and their pre-`a3c92d6` assertions back; a type-2-only `AIGetTypeEffectiveness` test), the
ledger rig's opt-in `real` ports (every item body and `trainerAIBuilder`, tagged `Random`/`BattleRandom` draws with
the right carry), and twelve player-item whole-battle histories in a new `battle_whole_items.test.ts`; the A5c3d
ledgers and snapshot stay byte-identical. 10b (previewed §11.33.9) = trainer-AI histories, the Counter regression, the
retirement manifests, closing A5c3e. Tests only; bundle must stay `index-DCGYEZm7.js`. **Next: Codex runs
checkpoint-10.** Docs only.

### 2026-10-26 (codebase and context orientation) — Codex

Read the entry-point rules, live handoff, project/architecture/conventions/roadmap and relevant decisions;
reviewed subsystem documentation, runtime initialization, extraction, save transport and the unused battle
state/host/loop, import guard and ledger rig. No implementation slice claimed and no gameplay changes.
Tests/build not re-run; the checked checkpoint-09 baseline above remains the recorded baseline.
**Next remains: Claude writes note 71 §11.33, the checkpoint-10 brief, then the implementer runs it.**

### 2026-10-26 (end of day: A5c3e checkpoints 07b–09 checked) — Claude

Stopping for the day. Grok implemented 07b, 08 and 09 (with a fix round each for 07b and 08); Claude briefed and checked
each (note 71 §11.23–§11.32). Bugs found and fixed: the caught mon's party mirror built its own species (07b fix). Test
gaps closed: the box DVs and AskName's clear (07b fix); every AI routine's own threshold, fraction and item (08 fix).
Claude's own errors, recorded: §11.22's write-back "gap" was an equivalent mutation; §11.23's menu box; §11.27's
equality-clamp mutation; §11.31 item 9 allowing only the class byte. Context files refreshed (CLAUDE.md, CONVENTIONS,
PROJECT, PLAN baselines); 2026-10-25's session entries moved to `HISTORY.md`.

**Next session: Claude writes the checkpoint-10 brief (note 71 §11.33), then the implementer runs it.** It closes A5c3e.
For the planner, read in order:
- note 71 §5 (row 10), §3 and §10.1.13 (the pins), §10.1.14 (visible switch-over differences), §10.1.19 (the
  retirement census: `catch.test.ts` 8, `trainer_ai.test.ts` 10, and the rest);
- **item 0** from §11.32: set `wBattleMonStatus` PAR (`$40`) in the three old `[1]` fixtures so their original assertions
  hold, and pin an `AIGetTypeEffectiveness` match on the player's **second** type only;
- §11.31's closing note: the composed regression (the AI's leftover `ReadMove` record, then an AI item, then the
  player's Counter);
- §10.15's six stale old assertions (`[2]`, `[3]`, `[4]`, fifty 1s) go into the retirement manifest;
- the rig: `game/src/test/battle_ledger_rig.ts` (its `trainerAI` hand-off and `selectEnemyMove` spy are the two fakes 10
  replaces), and the builders: `ballHomes` (07b), `trainerAIBuilder` (08), `registerBallBattleItemBody` and the other
  body registrations (04–07).

### 2026-10-26 (A5c3e checkpoint-09 checked; 09 complete) — Claude

**Passes the ASM** (note 71 **§11.32**), `a3c92d6`. Grok's deviation (throw on a list starting with 0) and the
`TYPE_CHART` export are accepted. Six of the 9 changed old assertions are accepted. Three `[1]` cases lost their point
because my brief allowed only the class byte; 10's item 0 sets `wBattleMonStatus` so their original assertions hold.
My 11 mutations: 10 caught; the gap is a type-2-only chart match (also item 0). Gates in order: typecheck clean;
build `index-DCGYEZm7.js`, unchanged; ROM **5870/5870**; no-ROM **5632 / 238**. **Next: Claude writes the
checkpoint-10 brief.**

### 2026-10-26 (A5c3e checkpoint-09 implemented; awaiting check) — Grok

The move-choice modifications are in unused `battle_ai_moves.ts` (note 71 **§10.15**). `battle_math.ts` delegates and no longer reads `aiModifiers` or imports `trainer_ai.ts`. Nine old assertions changed where the ASM disagrees with the upstream bodies; whole-battle ledgers did not. Gates: typecheck clean; build `index-DCGYEZm7.js` unchanged; ROM **5870/5870**; no-ROM **5632 pass / 238 skip**. One local commit. **Stopped for Claude's check; checkpoint-10 not started.**

### 2026-10-26 (A5c3e checkpoint-09 briefed) — Claude

Wrote the checkpoint-09 brief (note 71 **§11.31**) after re-reading `trainer_ai.asm:1–272`, `move_choices.asm` and
`AIGetTypeEffectiveness`. Settled: the port reads `wTrainerClass` (not the caller's `aiModifiers`), with a ROM test
tying the table to `trainers.json`; `battle_math.ts` delegates and drops its `trainer_ai.ts` import; old tests may only
gain a `wTrainerClass` (stop past 12 cases). Pins: the `$10` default bug, first-row lookup, the Dewgong draw, mod 2's
byte ranges, the leftover `ReadMove` record. **Next: Grok runs checkpoint-09.** Docs only.

### 2026-10-26 (A5c3e checkpoint-08 fix checked; 08 complete) — Claude

**Passes, clean** (note 71 **§11.30**), `5dce42a`. The 48-row table uses hand-written values. My 7 mutations: all
caught, including the 4 that escaped §11.28. Gates in order: typecheck clean; build `index-DCGYEZm7.js`, unchanged; ROM
**5848/5848**; no-ROM **5611 / 237**. **Next: Claude writes the checkpoint-09 brief** (the move-choice modifications).

### 2026-10-26 (A5c3e checkpoint-08 fix implemented; awaiting check) — Grok

Tests only. One 48-row table through `trainerAI` pins each routine's roll, HP fraction and item or switch from §10.1.10, written out by hand (note 71 **§10.14**). All ten mutations are caught. Gates: typecheck clean; build `index-DCGYEZm7.js` unchanged; ROM **5848/5848**; no-ROM **5611 pass / 237 skip**. One local commit. **Stopped for Claude's check; checkpoint-09 not started.**

### 2026-10-26 (A5c3e checkpoint-08 checked; fix briefed) — Claude

**Passes the ASM, with one test gap** (note 71 **§11.28**), `a2912c8`. No bug. Both of Grok's stops are accepted: the
equality-clamp mutation is equivalent (my brief's error), and the link return is reachable only by a direct call.
My 16 mutations: 12 caught. The 4 that escaped are each routine's own details (Blaine's and Rival3's divisors,
Lorelei's threshold, Koga's item). Gates in order: typecheck clean; build `index-DCGYEZm7.js`, unchanged; ROM
**5800/5800**; no-ROM **5563 / 237**. **Next: Grok runs the 08 fix** (brief §11.29), a table-driven test over all 19
routines.

### 2026-10-26 (A5c3e checkpoint-08 implemented; awaiting check) — Grok

The trainer AI's items and switching are in unused `battle_trainer_ai.ts` (note 71 **§10.13**). Potions, Full Restore, Full Heal, the X items and the switch go through the real bar, stat effect, printer and `enemySendOut`. One link return is unreachable: `enemySendOut` still throws on a link battle, so that branch is a proposal in §10.13. Gates: typecheck clean; build `index-DCGYEZm7.js` unchanged; ROM **5800/5800**; no-ROM **5563 pass / 237 skip**. One local commit. **Stopped for Claude's check; checkpoint-09 not started.**

### 2026-10-26 (A5c3e checkpoint-08 briefed) — Claude

Wrote the checkpoint-08 brief (note 71 **§11.27**) after re-reading `trainer_ai.asm:290–751` and its caller. Pinned for
Grok: rgbds's `percent` values (64 / 32 / 128 / 20, strict), Cooltrainer F's dead gate, Agatha's missing fallback, the
potion's carry-only high byte and borrow-only clamp, the switch's 4-byte copy putting the party position in the roster's
box-level byte, no decrement on a switch, and a ROM test reading the pointer table through `TrainerAI`'s own `ld hl`.
**Next: Grok runs checkpoint-08.** Docs only.

### 2026-10-26 (A5c3e checkpoint-07b fix checked; 07b complete) — Claude

**Passes, clean** (note 71 **§11.26**), `4c7d6ac`. The mirror takes the live species; box DVs and the clear's edges are
pinned; no cast. My 5 mutations: all caught. Gates in order: typecheck clean; build `index-DCGYEZm7.js`, unchanged; ROM
**5765/5765**; no-ROM **5529 / 236**. **Next: Claude writes the checkpoint-08 brief** (the trainer AI's items and switching).

### 2026-10-26 (A5c3e checkpoint-07b fix implemented; awaiting check) — Grok

The party mirror now uses `getSpeciesById`. Box DVs and the 11×4 clear's edges are pinned. `ballHomes` yields through a wrapper; the `as unknown as` cast is gone. All five mutations in §11.25 are caught (note 71 **§10.12**). Gates: typecheck clean; build `index-DCGYEZm7.js` unchanged; ROM **5765/5765**; no-ROM **5529 pass / 236 skip**. One local commit. **Stopped for Claude's check; checkpoint-08 not started.**

### 2026-10-26 (A5c3e checkpoint-07b checked; fix briefed) — Claude

**Passes the ASM, with one bug and two test gaps** (note 71 **§11.24**), `7dbfb86`. The party mirror builds its own
species object with the **nickname as its name** and an empty learnset and evolution list. After A5c3f a named catch
would save under the wrong species and never evolve. Gaps: the box DVs and the cleared area's edges. Grok was right
about the HP write-back (redundant on the cartridge too, so my §11.22 "gap" was an equivalent mutation) and about the
NO path's menu box. My 13 mutations: 10 caught. Gates in order: typecheck clean; build `index-DCGYEZm7.js`, unchanged;
ROM **5764/5764**; no-ROM **5528 / 236**. **Next: Grok runs the 07b fix** (brief §11.25).

### 2026-10-26 (A5c3e checkpoint-07b implemented; awaiting check) — Grok

Added unused `battle_add_mon.ts`: `_AddPartyMon`'s wild player branch, `AskName` and `SendNewMonToBox`,
wired through `ballHomes`. Item 0 pins the reload's HP and status. The write-back removal fails no test:
the ball sets `TRANSFORMED` first, so the loader does not reset HP (note 71 **§10.11**). The line stays.
26 new tests. Gates: typecheck clean; build `index-DCGYEZm7.js` unchanged; ROM **5764/5764**; no-ROM
**5528 pass / 236 skip**. One local commit. **Stopped for Claude's check; checkpoint-08 not started.**

### 2026-10-26 (A5c3e checkpoint-07b briefed) — Claude

Wrote the 07b brief (note 71 **§11.23**) after re-reading pret's `_AddPartyMon`, `AddPartyMon_WriteMovePP`, `AskName`
and `SendNewMonToBox`. Item 0 is §11.22's HP write-back pin. The brief settles three things: the box is bytes only in
07b, with the `pcBoxes` sync going to A5c3f; the naming screen is the one new hand-off; and exporting `writeMonMoves`
is the only edit to an existing source file. It also pins three things in the ASM: `wMoveData` sharing a cell with
`wNameBuffer`, AskName reading but never writing `wTwoOptionMenuID`, and the NO path not restoring the screen.
**Grok implements 07b** (the user's choice today). Docs only.

*Older entries (2026-10-25 and before) → `HISTORY.md` → *Recent session archive*.*

### 2026-10-25 (end of day: A5c3e checkpoints 04b–07 checked) — Claude

Stopping for the day. Today Codex implemented 04b (resumed), 05, 05b, 06, 06b and 07, and Claude checked each one
(note 71 §11.11–§11.22). Bugs found and fixed: the medicine happiness event (05 → 05b) and two WRAM deviations in the
PP items (06 → 06b, one of them Claude's brief error). Settled: the live field mood bug stays with the Pikachu audit / J2
(§11.15). Medicine was split into 05 / 05b, the party menu's side effects became 06b, and the bundle is
`index-DCGYEZm7.js`. Context files refreshed (CLAUDE.md, PROJECT, PLAN, CONVENTIONS baselines). **Next session: Claude
writes the 07b brief (§11.23)** with the HP write-back pin as item 0, **then Codex runs 07b.**

### 2026-10-25 (A5c3e checkpoint-07 checked) — Claude

**Passes, with one test gap** (note 71 **§11.22**), `1078984`; no bug. Re-read `ItemUseBall` and the trainer throw
against pret step by step. EVENT_MET_BILL `$550` is confirmed from the ROM's own `CheckEvent` bytes (my constant count
was off by one; Codex was right). My 10 mutations: 9 caught. The gap: dropping the HP write-back after the reload fails
no test, because every full-body capture starts at full HP. Gates in order: typecheck clean; build `index-DCGYEZm7.js`,
unchanged; ROM **5738/5738**; no-ROM **5502 / 236**. **Next: Claude writes the 07b brief.**

### 2026-10-25 (A5c3e checkpoint-07 implemented; awaiting check) — Codex

Added the unused ball body: real Random/HRAM formula, printer/audio, palette, enemy reload,
dex flags and removal; recorded home/page hand-offs for07b. All14 worked rows,51 new cases,
ten ledgers and all listed mutations caught (12 runs, including both trainer variants).
Gen1 Ditto/Missingno./Safari-ghost bugs preserved. Ordered gates clean: typecheck/build,
**5738/5738 ROM**, **5502 pass /236 skip no-ROM**. Bundle `index-DCGYEZm7.js` byte-identical.
Results in note71 **§10.10**. One local commit; no live/schema/refs changes or push.
**Stopped for Claude's check; 07b unstarted.**

### 2026-10-25 (A5c3e checkpoint-06b checked; checkpoint-07 briefed) — Claude

**Passes, clean** (note 71 **§11.20**), `34a63d6`. The row loop reuses A5c3d's `LoadMonData_` port in both draws.
The selection now reads `wPartySpecies` as the ASM does, and PP no longer restores `wCurItem`. My 3 mutations: all
caught. Gates in order: typecheck clean; build `index-DCGYEZm7.js`, unchanged; ROM **5687/5687**; no-ROM **5451 / 236**.
I re-read `ItemUseBall` for the 07 brief: nothing between the toss and the removal writes `wWhichPokemon`, so the ball
leaves the right bag slot (pinned). **Next: Codex runs checkpoint-07, the throw** (brief §11.21).

### 2026-10-25 (A5c3e checkpoint-06b implemented; awaiting check) — Codex

Reused the unused LoadMonData port in both use-item draws; pinned row/selection/cancel aliases,
LoadedMon/header bytes, following starter and one-mon parties. Removed PP's two wrong restores.
14 new cases; all five requested mutations caught. Only five PP snapshots changed, solely
WhichPokemon and CurItem/CurPartySpecies; every frame total is unchanged (note71 **§10.9**).
Ordered gates clean: typecheck/build, **5687/5687 ROM**, **5451 pass /236 skip no-ROM**.
Bundle `index-DCGYEZm7.js` unchanged. One local commit; no live/schema/refs changes, no push.
**Stopped for Claude's check; 07 unstarted.**

### 2026-10-25 (A5c3e checkpoint-06 checked; checkpoint-06b briefed) — Claude

**Passes with two WRAM deviations** (note 71 **§11.18**), `1a8c8c4`. The PP logic matches pret, and all 7 of my
mutations are caught. (1) My §11.17 told Codex to restore `wCurItem` before removal. It's the same cell as
`wCurPartySpecies`, so the cartridge leaves the chosen species there, and removal doesn't read it. (2) `RedrawPartyMenu`
runs `LoadMonData` for each row (`wWhichPokemon`, `wCurPartySpecies`, `wMonHeader`, `wLoadedMon`), so a cancel leaves
count − 1. Neither is visible; both are fixed in **06b**. Gates in order: typecheck clean; build `index-DCGYEZm7.js`,
unchanged; ROM **5673/5673**; no-ROM **5437 / 236**. **Next: Codex runs checkpoint-06b** (brief §11.19).

### 2026-10-25 (A5c3e checkpoint-06 implemented; awaiting check) — Codex

Exported the shared use-item party session and dropped dead HP operands; all425 medicine cases/ledgers unchanged.
Added unused PP bodies with the real type2 move menu, party-source max PP, Max Ether bug, audio and palette tails.
33 new cases, five ledgers, all ten mutations caught. Gates in order clean: typecheck/build, **5673/5673 ROM**,
**5437 pass /236 skip no-ROM**; bundle unchanged. Results in note71 **§10.8**. One local commit; no live-file,
schema, refs, push or remote changes. **Stopped for Claude's check; checkpoint-07 not started.**

### 2026-10-25 (A5c3e checkpoint-05b checked; checkpoint-06 briefed) — Claude

**Passes, clean** (note 71 **§11.16**), `c73f749`; medicine is complete. The environment composes the real owners,
and in battle `SET_PAL_DEFAULT` is SET_PAL_BATTLE. The HP path's 0-frame sound pre-wait is the cartridge's (the alarm
reset clears CH5's id). My 7 mutations: 6 caught, 1 equivalent. Gates in order: typecheck clean; build
`index-DCGYEZm7.js`, unchanged; ROM **5640/5640**; no-ROM **5404 / 236**. The private-member casts go to A5c3f's
carry list. **Next: Codex runs checkpoint-06, the PP items** (brief §11.17).

### 2026-10-25 (A5c3e checkpoint-05b resumed; awaiting check) — Codex

Applied the amended happiness-only parity and40 ASM mood pins; added the unused real medicine environment.
First read24, clear/redraw14, type2 HP bar, SET_PAL_BATTLE return; six ledgers, all seven mutations caught.
Gates in order clean: typecheck/build, **5640/5640 ROM**, **5404 pass /236 skip no-ROM**; bundle unchanged.
Results/totals in note71 **§10.7.1**. One local commit; no live-file, schema, refs, push or remote changes.
**Stopped for Claude's check; checkpoint-06 not started.**

### 2026-10-25 (A5c3e checkpoint-05b mood stop settled) — Claude

The stop was right (note 71 **§11.15**), `a9a4c99`. Item 0 passes. The live `pikachu_happiness.ts` nudges mood one
step toward its target, where `ModifyPikachuHappiness` writes the target. That bug is already deferred to the Pikachu
state audit / J2 (note 57's A6b entry), so a USEDITEM-only live patch is declined. 05b's parity compares happiness, not
mood, and battle mood gets its own ASM pins. My §11.13 claim that the field port was right was wrong, and is recorded.
Docs only. **Next: Codex resumes 05b.**

### 2026-10-25 (A5c3e checkpoint-05b item0 fix; live-field parity stop) — Codex

Corrected medicine to named USEDITEM2, six event-byte snapshots and the chosen-slot test; added Potion/Full Restore
mood$83 pins (event1 mutation caught). Extended starter parity exposes live field mood$81 versus ASM/battle$83.
Stopped under §11.14(5); proposal in note71 **§10.7**, no presentation env begun. Gates in order: typecheck/build clean,
ROM **5347 pass /240 fail**; no-ROM **5111 pass /240 fail /236 skip** (all failures new mood parity). Bundle unchanged.
One local handoff commit; no live-file, refs, push or remote changes. **Next: Claude's decision;05b incomplete,06 unstarted.**

### 2026-10-25 (A5c3e checkpoint-05 checked; checkpoint-05b briefed) — Claude

**Passes with one bug** (note 71 **§11.13**), `0ad2c5e`. Medicine calls `modifyPikachuHappiness(state, 1)`, which is
LEVELUP: `PIKAHAPPY_*` starts at 1, so USEDITEM is 2. The happiness change is the same, but the mood target isn't (`$8A`
for `$83`), and the tests pin the wrong id. The live field port is right. 05b fixes it first, as item 0, and pins the
mood and the parity. Everything else matches pret; Codex's count fix (16 medicines, not 17) is right. My 10 mutations: 9
caught, plus the fix itself. Gates in order: typecheck clean; build `index-DCGYEZm7.js`, unchanged; ROM **5585/5585**;
no-ROM **5349 / 236**. **Next: Codex runs checkpoint-05b** (brief §11.14).

### 2026-10-25 (A5c3e checkpoint-05 implemented; awaiting check) — Codex

Added unused medicine byte effects with the six presentation ports faked; real bag/audio/happiness/alarm/printer/waits.
370 new cases incl.312 field-parity combinations, nine ledgers; all ten requested mutations caught. Gates in order
clean: typecheck/build, **5585/5585 ROM**, **5349 pass /236 skip no-ROM**; bundle **index-DCGYEZm7.js** unchanged.
Results/census clarification in note71 **§10.6**. Only old-test edit is the unused-module list. One local commit;
no push, remote or refs edits. **Stopped for Claude's check; checkpoint-05b not started.**

### 2026-10-25 (A5c3e checkpoint-04b checked; checkpoint-05 briefed) — Claude

**Passes, clean** (note 71 **§11.11**), `29e3b1b`. I re-read the flute's battle branch, `WakeUpEntireParty` and
`Music_PokeFluteInBattle` against pret; the post-flute vibrato difference is the cartridge's (`Audio1_ApplyMusicAffects`
skips effects under an SFX). My 7 mutations: all caught. Gates in order: typecheck clean; build **`index-DCGYEZm7.js`**
(the new baseline); ROM **5215/5215**; no-ROM **4979 / 236**. Medicine split into **05** (byte effects, presentation as
ports) and **05b** (the real party menu, HP bar, redraw, palette and frame counts). **Next: Codex runs checkpoint-05**
(brief §11.12).

### 2026-10-25 (A5c3e checkpoint-04b resumed; awaiting check) — Codex

Implemented the unused battle flute adapter/body and the sole authorized live pending-stream method; item0 unchanged.
Real playback ends5/6/7 on257, preserves wave notes and battle-music tempo/note timing. All seven mutations caught;
33 new tests. Gates in order clean: typecheck/build, **5215/5215 ROM**, **4979 pass /236 skip no-ROM**.
New bundle **index-DCGYEZm7.js**,405270 bytes /124987 gzip, method-only delta+239/+92 (note71 **§10.5.4**).
One local commit; no push, remote or refs edits. **Stopped for Claude's check; checkpoint-05 not started.**

### 2026-10-24 (end of day: A5c3e checkpoints 01–04 checked; 04b half done) — Claude

Stopping for the day. Today: A5c3e was planned (note 71, #82) and STATUS archived. Checkpoints 01, 02, 03 and 04 were
implemented by Codex and checked, and 04b's item 0 is done with its API stop settled. Context files are refreshed
(CLAUDE.md, PROJECT, PLAN, CONVENTIONS baselines). **Next session: resume 04b** with the prompt in §11.10 (Codex, or a
Sonnet agent while Codex is out of credits); then 05.

### 2026-10-24 (A5c3e checkpoint-04b stop settled) — Claude

Item 0 passes (note 71 **§11.10**). Codex's one-method `SfxEngine` proposal is accepted as an explicit bundle exception
(+239 / +89 gzip bytes). It's additive and has one caller, which a guard test will pin. I checked that CH5's `tempo` through
`SoundChannel` resets only the SFX fractions and never the music's tempo, as Audio 2 does. Docs only. **Next: resume
04b.** The user may hand checkpoints to a Sonnet agent while Codex is out of credits.

### 2026-10-24 (A5c3e checkpoint-04b item0 done; audio API stop) — Codex

Unified Random_ into `random(state, carryIn)` and removed the Bait/Rock copy; added the two animationType cases and
one carry/overflow test. Existing cases/ledgers unchanged; both mutations caught. Public-API probe still gives
CH5=33, CH6/7=257 with exact flute commands. Stopped as instructed before adapter/body or live audio edits; proposed
one pending-stream method in note71 **§10.5**, measured virtual bundle cost **+239 bytes /+89 gzip**. Gates in order
pass: typecheck/build, **5182/5182 ROM**, **4947 pass /235 skip no-ROM**; actual bundle unchanged. One local checkpoint
commit; no push/refs edits. **Next: Claude's API/bundle decision;04b remains incomplete.**

### 2026-10-24 (A5c3e checkpoint-04 checked) — Claude

**Passes** (note 71 **§11.8**), `6fd39d4`. I re-read X Accuracy, Guard Spec, Dire Hit, `ItemUseXStat`, the Poké Doll and
Bait / Rock against pret, and accepted Codex's checkpoint-03 name-decoder fix. A5c3f checks that the extractor import
adds only the charmap to the bundle. One reuse finding: Bait / Rock's private Random copies `battleRandom`'s core, so 04b
makes a single `random(state, carryIn)`. My 7 mutations: 6 caught, 1 gap (`wAnimationType`'s reset), which goes to
04b item 0. Gates in order: typecheck clean; build unchanged; ROM **5179/5179**; no-ROM **4944 / 235**. **Next: Codex
runs checkpoint-04b** (brief §11.9).

### 2026-10-24 (A5c3e checkpoint-04 implemented; awaiting check) — Codex

Closed the three checkpoint-03 test gaps first (additions only), then added unused registered short item bodies:
X Accuracy, Guard Spec, Dire Hit, four X stats, Poké Doll, Bait/Rock. Reused real stat/happiness owners;27 new cases
and15 printer/body ledgers. Fixed the common tail's move-alphabet decoder bug exposed by GUARD SPEC./POKé DOLL,
reusing the existing general byte decoder via a one-word export. All11 requested mutations caught. Gates sequentially
clean: typecheck/build, **5179/5179 ROM**, **4944 pass /235 skip no-ROM**; bundle unchanged. Results note71 **§10.4**.
One local checkpoint commit; no push, refs edits or live wiring. **Stopped for Claude;04b not started.**

### 2026-10-24 (A5c3e checkpoint-03 checked) — Claude

**Passes** (note 71 **§11.6**), `c538cad`. I re-read the dispatcher, every refusal's battle guard,
`RemoveItemFromInventory_`, `_GetTileAndCoordsInFrontOfPlayer` and `PlaySoundWaitForCurrent` against pret. All four sound
ids work out from their header addresses. My 8 mutations: 5 caught; 3 test gaps, none a bug (the saved-scroll reset byte,
an invalid Card Key facing, and the binding's HM ids). Checkpoint-04 closes them first. Gates in order: typecheck clean;
build `index-DbYKMUqM.js`; ROM **5149/5149**; no-ROM **4914 / 235**. **Next: Codex runs checkpoint-04** (brief §11.7).

### 2026-10-24 (A5c3e checkpoint-03 implemented; awaiting check) — Codex

Added unused item dispatcher/state modules: all83 ROM pointers match §10.1.16; complete battle refusals, raw bag
removal and shared result/text/sound tails, empty body registry and unused A5c2 binding.120 new non-ROM cases +2 ROM
cases; all six requested mutations caught. Real printer/audio and UseBagItem refusal exercised. Only old-test change:
two names in the unused-module guard. Gates sequentially clean: typecheck, build, **5149/5149 ROM**, **4914 pass /235
skip no-ROM**; bundle `index-DbYKMUqM.js` unchanged. Results note71 **§10.3**. One local checkpoint commit; no push or
refs edits. **Stopped for Claude's check; checkpoint-04 not started.**

### 2026-10-24 (A5c3e checkpoint-02 checked) — Claude

**Passes** (note 71 **§11.4**), `5432faf`. I accepted Codex's two proposed old-test exceptions and applied them myself:
- `battle_text_data`'s counts go 995/362 → 999/366;
- `battle_end_data`'s `cd2c5a2` golden also leaves out the four new keys.

The A5c3d checkpoint-03 precedent covers both. My §11.1 error is recorded: `ItemUseBall.emptyString` was already
extracted. The flute streams are source-exact against pret (CH5 falls into CH6). My 3 mutations: 2 caught, 1 equivalent
(`isSfx` is inert before `execute_music`). Gates in order: typecheck clean; build `index-DbYKMUqM.js` unchanged; ROM
**5027/5027**; no-ROM **4794 / 233**. **Next: Codex runs checkpoint-03, the dispatcher** (brief §11.5).

### 2026-10-24 (A5c3e checkpoint-02 resumed; data written, test exceptions pending) — Codex

Implemented two Audio2 SFX, the flute's exact streams via one additive pointer helper, two missing text roots/FAR
children, and deletion of bogus flute music. The requested empty root already existed; corrected the trace and retained
it. No engine/decoder/schema changes. All15 new ROM tests pass; setup twice byte-identical across909 files; bundle SHA256
unchanged. Gates in order: typecheck/build clean; ROM5024 pass /3 fail; no-ROM4793 pass /1 fail /233 skip. Failures are old
text census/golden comparisons outside the permitted two old-test edits; left unchanged and proposed exact exceptions
in **note71 §10.2.4**. One local commit, never pushed. **Stop for Claude's check;02 not passed,03 not started.**

### 2026-10-24 (A5c3e checkpoint-02 schema stop settled) — Claude

The stop (`abc322f`) was the right call. **The `bootstrap` field is declined** (note 71 **§11.3**): the facts are the five
instructions of `Music_PokeFluteInBattle` (I confirmed the ROM's bytes at `08:59CF`). So 04b ports them as constants, and a
02 ROM test pins the bytes. The flute's streams go in the existing `{channels}` shape at `sfx/pokeflute_in_battle.json`,
through one additive pointer helper beside `extractSfxAt`. The unused-SFX census exception gains that name. Docs only.
**Next: Codex resumes checkpoint-02.**

### 2026-10-24 (A5c3e checkpoint-02 schema stop; data implementation pending) — Codex

Read the checked trace and brief; confirmed that extractor MusicData and playback SfxData contain only channels,
so cannot represent the requested flute bootstrap facts. **Stopped under the user's explicit condition and
note 71 §11.2(2)**; proposed one `bootstrap` field on a specialized extractor type in **§10.2**, for Claude's decision.
No extractor, engine, test, roster or generated-data changes; no setup runs or new-data validation yet. The four
baseline gates ran in order: typecheck/build clean (`index-DbYKMUqM.js`), ROM5012/5012, no-ROM4794 pass /218 skip.
One local documentation handoff commit with the requested checkpoint subject; never pushed. **Next: schema decision,
then resume checkpoint-02; checkpoint-03 has not started.**

### 2026-10-24 (A5c3e checkpoint-01 checked) — Claude

**Passes** (note 71 **§11.1**), `c10bcc8`. Docs only, so gates not re-run (baseline 5012/5012, no-ROM 4794 / 218). All
eleven corrections accepted after re-reading pret: the Lorelei/Dewgong `BattleRandom` in `AIGetTypeEffectiveness`, the
catch's conditional Rand2 (the five worked examples re-done by hand), the old man's captured byte, no drinks in the field
port, the failed X item skipping the badge re-apply, Agatha's switch with no heal fallback. One addition: medicine's
`call z, RunDefaultPaletteCommand` always runs (`GBPalWhiteOut`'s `xor a` survives the CGB helpers' `push af` / `pop af`).
Answers: the flute's playback adapter is its own checkpoint-04b; checkpoint-02 gets a narrow two-assertion census exception
and deletes the garbage `pokefluteinbattle`; medicine parity covers the field's supported items only; every proposed
regression is accepted. **Next: Codex runs checkpoint-02** (brief §11.2).

### 2026-10-24 (A5c3e checkpoint-01 trace; awaiting check) — Codex

Verified note 71 §1–§3 against pinned pret ASM/symbols and compared oldamber/gen1recomp; results in **note 71 §10.1**.
Traced all83 item entries, all47 trainer AI rows, medicine/catch/storage/naming/PP/flute, timing, text bindings,
WRAM aliases, RNG and the8/10 retirement lists. Eleven corrections/clarifications and four questions for Claude.
Read-only ROM/audio probes confirm identical heal streams and a real flute CHAN5 gap (raw33 versus required257
updates); no code, tests or generated data changed. Implementation gates not rerun; baseline remains5012/5012 ROM,
4794 pass /218 skip no-ROM. One local checkpoint commit; never pushed. **Next: Claude checks checkpoint-01;
checkpoint-02 has not started.**

### 2026-10-24 (A5c3e planned; STATUS.md archived) — Claude

Studied the codebase and context, then planned A5c3e: **`notes/71-a5c3e-plan.md`**. O-44 answered "yes to all"
→ **DECISIONS #82** (the AI's move-choice modifications ported here, amending #77; the Pokédex page and naming screen are
hand-off ports; Safari Bait and Rock included; Codex implements). Twelve findings, among them: catching reaches the
Pokédex, party, box and naming screen; all 83 bag routines need a battle answer (the Card Key and Surfboard have no
battle guard); battle medicine is the field flow plus the active copy (curing a status copies the party stats over the
battle stats; Full Restore's heal keeps them); the in-battle flute is code; `SendNewMonToBox` inserts at the front, where
`main.ts` appends. Eleven checkpoints; the checkpoint-01 brief is §6. Docs only, game code unchanged, gates not re-run
(baseline 5012/5012, no-ROM 4794 / 218). Before planning, STATUS.md (59 KB) was archived to 27 KB (`2322f5d`). **Next:
Codex runs A5c3e checkpoint-01.**

### 2026-10-24 (A5c3d checkpoint-08b finished and checked; A5c3d complete) — Claude

Codex implemented checkpoint-08b and ran out of credits while re-running the gates after its last snapshot fix. Claude ran the four gates in order (typecheck clean; build `index-DbYKMUqM.js`, hash unchanged; ROM **5012/5012**, 179 files; no-ROM **4794 pass / 218 skip**) and committed the work as Codex left it (`71da70a`). **Check passes, clean** (note 70 **§9.30**). The rig composes the real owners, and each spy delegates to the original. The 26 ledgers pair snapshots with independent assertions; the Pay Day result gate matches pret (catch → result 2 loses the money; Teleport keeps result 0). The 26/17 manifests are AST-checked. My 10 mutations: 8 caught by the new suites, and the 2 Pikachu-only ones are caught by the existing unit suites, so there is no gap. **A5c3d ✅ complete** (thirteen checkpoints). **Next: plan A5c3e** (Claude, note 71; items in battle), then Codex's checkpoint-01 trace.

### 2026-10-23 (codebase and context orientation) — Codex

Read the project guidance, live handoff, architecture, conventions, roadmap and decision index/recent decisions;
reviewed the subsystem architecture docs and traced startup/timing, overworld dispatch, saves, extraction,
the live legacy battle and the unused generator host/state/loop/import guard. Reviewed note 70 §9.28 and the
backlog's switch-over carries. **Next remains A5c3d checkpoint-08b**, whole-battle ledgers and executable
26/17 retirement manifests; no implementation started. Game code unchanged; tests/build not rerun for this
study-only session. The recorded baseline remains 4983/4983 ROM, 4765 pass / 218 skip no-ROM.

### 2026-10-23 (A5c3d checkpoint-08 checked; end of day) — Claude

**Passes, clean** (note 70 **§9.28**), `6325495`. Gates re-run in order: typecheck clean, build `index-DbYKMUqM.js` (hash unchanged), ROM **4983/4983**, no-ROM **4765 pass / 218 skip**. The checkpoint-07 blackout `Delay3` fix is right, and all five item 0 mutations are caught. Re-read `EndOfBattle` against pret (including the 24-byte `wBattleStatusData` span counted from `wram.asm`) and the flat `battleLoop` against `MainInBattleLoop`'s tail jumps: they match. My 23 mutations: all caught. Today's checks: checkpoints 06, 06b, 07 and 08 (one implementation bug found at 07 and fixed at 08). **Next session: checkpoint-08b** (Codex; the whole-battle ledgers and the retirement manifests for `experience.test.ts` 26 and `trainer_flow.test.ts` 17, no item 0), then Claude's check; that completes A5c3d.

### 2026-10-23 (A5c3d checkpoint-08 implemented; awaiting Claude's check) — Codex

Using §9.2 item7's approved08/08b split. Added the missing blackout ClearScreen Delay3 after a failing
regression, plus all four review-gap regressions; all five matching mutations caught. Added unused
EndOfBattle (Pay Day, evolution hand-off, post-evolution mood, exact resets/owners, wait/white/warp) and
flat battleLoop dispatch. Source result histories and separate caller EndOfBattle call remain intact.
Guard lists all16 A5c3d modules. Packed-money writer alias reuses the unused faint codec; no shared
live implementation, old behavioral assertion, generated asset or fixture move.
42 new cases; five Item0 and21 additional mutations caught/restored. Focused397/397. First gate attempt
hit the old alarm census's reset/set suffix false positive; aliased the same imported reset function,
leaving that test unchanged. All four gates rerun in order pass: typecheck/build clean; ROM **4983/4983**;
no-ROM **4765 pass /218 skip**. Bundle `index-DbYKMUqM.js`, SHA256
`09fe6aec76bdce03dfe23c474f46129345690920052ce62ed40aaedcfcf9fc23` unchanged. Details/logs: note70 §9.27.
One local commit; never pushed. **Stop for Claude's checkpoint-08 check.** Remaining08b: composed
whole-battle ledgers and executable26/17 retirement manifests; both unstarted. A5c3d is not complete.

### 2026-10-23 (A5c3d checkpoint-07 checked) — Claude

**Passes, with one fix required** (note 70 **§9.26**), `52ce35a`. Gates re-run in order: typecheck clean, build `index-DbYKMUqM.js` (hash unchanged), ROM **4941/4941**, no-ROM **4723 pass / 218 skip**. Item 0's cursor gap is closed. Re-read the faint handlers, `FaintEnemyPokemon`, `RemoveFaintedPlayerMon`, `TrainerBattleVictory`, `PlayBattleVictoryMusic`, `HandlePlayerBlackOut` and `EnemyRan` against pret: all match except one bug. The blackout's `ClearScreen` drops its `Delay3` (`home/copy2.asm:226–239`), so three frames are lost; the module is unused. My 30 mutations: 23 caught, one my error, one equivalent, the fix, and four real test gaps (`FaintEnemyPokemon`'s empty string, `wBoostExpByExpAll` cleared before the first pass, no player HUD at HP 0, `DoUseNextMonDialogue`'s empty string/Buffer1 in the trainer double faint). All go to checkpoint-08 item 0. Next: checkpoint-08 (Codex).

### 2026-10-23 (A5c3d checkpoint-07 implemented; awaiting Claude's check) — Codex

Closed the Item0 cursor gap; its two-row mutation fails and LearnMove is unchanged. Added unused
`battle_faint.ts`: both faint handlers, enemy/player removal, EXP.ALL, victory music, trainer victory
with packed BCD money, Rival1/Lab and ordinary blackout, EnemyRan. Source double-faint order/Bide-byte
quirks remain intact. Alarm/IDs/modifiers/waits/music use their authoritative owners. The independent
Audio1 trace checks fall9 and thud pulse17/noise31 after the bridge. The approved retained trainer
end-text map hand-off and voice/animation cues remain explicit. No shared live file or data/fixture move.
51 new cases; Item0 plus25 additional mutations caught/restored. Focused checks263/263. Ordered gates
pass without retries: typecheck/build clean; ROM **4941/4941**; no-ROM **4723 pass /218 skip**. Bundle
`index-DbYKMUqM.js`, SHA256 `09fe6aec76bdce03dfe23c474f46129345690920052ce62ed40aaedcfcf9fc23`
unchanged. Details/logs: note70 §9.25. One local commit; never pushed. **Stop for Claude's checkpoint-07
check; checkpoint-08 unstarted.**

### 2026-10-23 (A5c3d checkpoint-06b checked) — Claude

**Passes** (note 70 **§9.24**), `bae4080`. Gates re-run in order: typecheck clean, build `index-DbYKMUqM.js` (hash unchanged; the live `move_selection_menu.ts` edit is type-only), ROM **4890/4890**, no-ROM **4672 pass / 218 skip**. Item 0's three gaps are closed. Re-read `LearnMove`, `DontAbandonLearning`, `AbandonLearning`, `TryingToLearn` and `OneTwoAndText` against pret: they match. My 24 mutations: 20 caught, three equivalent, one real test gap carried to checkpoint-07 item 0 (the forget menu's redrawn cursor must step one row). Next: checkpoint-07 (Codex; faint, victory, blackout).

### 2026-10-23 (A5c3d checkpoint-06b implemented; awaiting Claude's check) — Codex

Closed the three Item0 gaps with matching mutation checks; no EXP bug or implementation edit. Added
unused shared `learn_move.ts`: empty/replacement slots, menus, all five HM refusals, abandonment retries,
raw record/PP writes and field/reserve/transformed active copies. OneTwoAndText yields the checked swap
inside its retained print/cursor, then continues through Poof/Forgot. `bindLearnMove` fills the EXP seam.
Existing unused formatter gets a type-only host narrowing; the move-data cache exposes its raw record.
No shared live file, generated asset or fixture move. 33 new cases; three Item0 and22 LearnMove mutations
caught/restored. Initial HM probe exposed test coupling; fixtures now pin source IDs independently.
Focused checks255/255. Ordered gates pass without retries: typecheck/build clean; ROM **4890/4890**;
no-ROM **4672 pass /218 skip**. Bundle `index-DbYKMUqM.js`, SHA256
`09fe6aec76bdce03dfe23c474f46129345690920052ce62ed40aaedcfcf9fc23` unchanged. Details/logs: note70 §9.23.
One local commit; never pushed. **Stop for Claude's checkpoint-06b check; checkpoint-07 unstarted.**

### 2026-10-23 (A5c3d checkpoint-06 checked) — Claude

**Passes** (note 70 **§9.22**), `a1a6a9b`. Gates re-run in order: typecheck clean, build `index-DbYKMUqM.js` (hash unchanged), ROM **4857/4857**, no-ROM **4639 pass / 218 skip**. Item 0's three gaps are closed. Re-read `GainExperience`, `DivideExpDataByNumMonsGainingExp`, `BoostExp`, `LoadMonData_`, `LearnMoveFromLevelUp`, `PrintStatsBox`, `WaitForTextScrollButtonPress` and `HandleDownArrowBlinkTiming` against pret: they match. My 34 mutations: 30 caught, one equivalent (trainer boost as `wIsInBattle == 2`), three real test gaps carried to checkpoint-06b item 0 (the composed level-up's stats-box kind, LEVELUP vs USEDITEM mood `$8a`, the blink's count2 reset to 6). Next: checkpoint-06b (Codex; the shared LearnMove flow).

### 2026-10-23 (A5c3d checkpoint-06 implemented; awaiting Claude's check) — Codex

Closed the three Item0 gaps with matching mutation checks; no enemy bug or implementation edit. Added
unused `battle_experience.ts`: EXP division/boost/eligibility/caps, final-level calculation and active/
reserve updates, happiness, retained Gained/Grew text, stats box, scroll wait and first level-up move
selection. The existing unused header loader carries growthRate; missing data rejects. LearnMove remains
a yielding B-result port for06b. No shared live file, generated asset or fixture move.
61 new cases; three Item0 and24 EXP mutations caught/restored. An initial b0 mutation survivor prompted
the independent saturated-stat-EXP case. Focused checks162 pass /one ROM-gated skip. Ordered gates pass
without retries: typecheck/build clean; ROM **4857/4857**; no-ROM **4639 pass /218 skip**. Bundle
`index-DbYKMUqM.js`, SHA256 `09fe6aec76bdce03dfe23c474f46129345690920052ce62ed40aaedcfcf9fc23`
unchanged. Details/logs: note70 §9.21. One local commit; never pushed. **Stop for Claude's checkpoint-06
check; 06b unstarted.**

### 2026-10-23 (A5c3d checkpoint-05b checked) — Claude

**Passes** (note 70 **§9.20**), `9cfdc7a`. Gates re-run in order: typecheck clean, build `index-DbYKMUqM.js` (hash unchanged), ROM **4796/4796**, no-ROM **4578 pass / 218 skip**. Re-read `ReplaceFaintedEnemyMon`, `GetBattleHealthBarColor`, `EnemySendOut(FirstMon)` with SHIFT, and `DrawEnemyPokeballs` against pret: they match, including `SetupPokeballs`' 256-pass zero count. My 18 mutations: 15 caught, 3 real test gaps (11-column HUD clear, YES/NO at (0, 7), SHIFT white-out) → **checkpoint-06 item 0**. **Next: Codex runs checkpoint-06** (EXP and level-up). Docs only. Local commit only.

### 2026-10-23 (A5c3d checkpoint-05b implemented; awaiting Claude's check) — Codex

Closed all four Item0 test gaps, each failing its matching mutation; no player bug exposed. Added unused
enemy send-out/FirstMon, replacement and SHIFT over the checked owners, including real Pokéball sprite
copies, source slides/front copy, retained party retries and enemy-before-player switch ordering. Existing
player helper bodies unchanged; exported aliases for composition. No shared live file or fixture moves.
31 new cases, four Item0 and17 enemy mutations caught/restored. Focused owner/import checks75/75.
Ordered gates pass without retries: typecheck/build clean; ROM **4796/4796**; no-ROM **4578 pass /218 skip**.
Bundle `index-DbYKMUqM.js`, SHA256 `09fe6aec76bdce03dfe23c474f46129345690920052ce62ed40aaedcfcf9fc23`
unchanged. Details/logs: note70 §9.19. One local commit; never pushed. **Stop for Claude's checkpoint-05b
check; checkpoint-06 unstarted.**

### 2026-10-23 (A5c3d checkpoint-05 checked) — Claude

**Passes** (note 70 **§9.18**), `4ad163c`. Gates re-run in order: typecheck clean, build `index-DbYKMUqM.js` (hash unchanged), ROM **4765/4765**, no-ROM **4547 pass / 218 skip**. Re-read the send-out and retreat texts, `SendOutMon`, the asleep scan, the retreat tiles, `DoUseNextMonDialogue`, `ChooseNextMon` and `SwitchPlayerMon` against pret: they match. My 16 mutations: 12 caught, 4 real test gaps (move-list index clear, `SLP_MASK`, OBP0, Minimize clear) → **checkpoint-05b item 0**. Backlog: A5c2's menu passes a dex ID to the switch port (A5c3f). **Next: Codex runs checkpoint-05b.** Docs only. Local commit only.

### 2026-10-23 (A5c3d checkpoint-05 implemented; awaiting Claude's check) — Codex

Added unused `battle_send_out.ts`: player send/retreat messages and raw prefix math, real retreat tiles,
send-out, use-next dialogue, choose-only replacement, switching and the A5c2 switch-port binding. Reuses
04/04b/04c owners; preserves dead-first-slot run speed, failed-run force/B/A+B/retry behavior, participation
flags,14-frame back copies,4+3 retreat holds, and Pikachu's retained whichPokemon. The new binding converts
the old object menu's dex species ID to the raw party byte; existing checked menu/loader bodies unchanged.
**43 new cases,14/14 mutations caught/restored**; details and approved cue/UI carry-overs in note70 §9.17.
Ordered gates: typecheck/build clean, ROM **4765/4765**, no-ROM **4547 pass /218 skip**. Bundle
`index-DbYKMUqM.js` and SHA256 `09fe6aec76bdce03dfe23c474f46129345690920052ce62ed40aaedcfcf9fc23` unchanged.
No shared live file, generated asset, old behavioral assertion or fixture move. One local commit; never
pushed. **Stop for Claude's checkpoint-05 check; enemy-side checkpoint-05b unstarted.**

### 2026-10-23 (A5c3d checkpoint-04c checked) — Claude

**Passes** (note 70 **§9.16**), `1cd67d1`. Gates re-run in order: typecheck clean, build `index-DbYKMUqM.js` (SHA256 matches §9.15; new baseline), ROM **4722/4722**, no-ROM **4504 pass / 218 skip**. My three 04b survivors are now caught. The text-runner change is additive: without the option the old path is unchanged. The money bindings match the extractor and `_MoneyForWinningText`. My mutations: 3 caught, 1 equivalent (mine). **Next: Codex runs checkpoint-05** (player-side send-out and switching). Docs only. Local commit only.

### 2026-10-23 (A5c3d checkpoint-04c implemented; awaiting Claude's check) — Codex

Item0: three tests pin same-ID restart, CHAN5-only alarm holding and music output restoration; each fails on
its matching mutation. Audio implementation unchanged. Added optional per-print yielding text_asm
continuations, forwarded through FAR/redirects and TextBox without restarting PrintText; synchronous
handlers retain their behavior. Added numeric amountMoneyWon/totalPayDayMoney types. Fourteen new text
cases include committed OneTwoAndText + real swap waits + Poof on the retained cursor, per-print isolation,
the single Delay3 entry and both money programs. Five further runner mutations caught/restored.
Ordered gates: typecheck/build clean; ROM **4722/4722**; no-ROM **4504 pass /218 skip**. Bundle
`index-DbYKMUqM.js`, SHA256 `09fe6aec76bdce03dfe23c474f46129345690920052ce62ed40aaedcfcf9fc23`.
Details/logs: note70 §9.15. One local commit; never pushed. **Stop for Claude's check; checkpoint-05 unstarted.**

### 2026-10-23 (A5c3d checkpoint-04b checked) — Claude

**Passes** (note 70 **§9.14**), over `f45ae4a`, `42740d0` and `90a26f1`. Gates re-run in order: typecheck clean, build `index-CSNAcAv6.js` (SHA256 matches §9.13; new baseline), ROM **4705/4705**, no-ROM **4487 pass / 218 skip**. Every new shared-audio hook is installed only by the unused bridge. Re-read `Audio2_PlaySound`, `IsCry` / `IsBattleSFX`, the alarm branch, the mute and `OneTwoAndText` against pret: they match. Codex's `.asm_9643` correction holds (dead code); my earlier flag on it was wrong. My 11 mutations: 8 caught, 3 real test gaps (same-ID restart, CHAN5-only alarm branch, music re-enabling output after the mute) → **checkpoint-04c item 0**. **Next: Codex runs checkpoint-04c.** Docs only. Local commit only.

### 2026-10-23 (checkpoint-04b remaining corrections implemented; awaiting review) — Codex

Implemented note70 §9.12 corrections: alarm retains CHAN5 output/ID/pointer at its next-command boundary;
real MusicEngine drum priority and clip/PlaySound ID clears share occupancy; swap retains both Audio1 banks
through its yielding wait/play/wait while music is paused; cry/battle predicates include the source $EA end;
fractional zero counters wrap through $FF. Source correction in §9.13: modifier-writing tail970–982 is
unreferenced after a ret, so no automatic write was invented. Bridge29 tests; focused79/79; six mutations
caught/restored. Ordered gates: typecheck/build clean, ROM **4705/4705**, no-ROM **4487 pass /218 skip**.
Bundle `index-CSNAcAv6.js`, SHA256 `f6b665cfe0439addd14d165a7ac6c07258de2c90156eb675e325a9cfb3d0d66e`.
Evidence/logs in note70 §9.13. Local correction commit; never pushed. **Stop for 04b review; 04c unstarted.**

### 2026-10-23 (04b corrections reviewed: remaining changes requested) — Codex

Reviewed `42740d0`; fixes to thud/fall timing, zero-ID activity, noise boundary and bank-relative text naming hold. **Not ready to close:** note70 §9.12 records remaining alarm/drum owner integration, swap restoring its bank before playback, incorrect upper battle-range limit/missing cry predicate, and fractional zero-counter wrap. Real-rig probes reproduce failures (`%TEMP%/pkmn-04b-review-42740d0.ts`). Focused suite **57/57** and typecheck pass; no full-suite/build rerun or implementation edits. Next: implementer completes04b corrections and ordered gates;04c remains unstarted. Oldest three session entries archived verbatim to HISTORY under #61 to keep STATUS short. Docs-only local commit.

### 2026-10-23 (A5c3d checkpoint-04b review corrections; awaiting Claude) — Codex

Addressed all five note70 §9.10 findings: dynamic bank/ID-based battle classification and fractional timing;
authoritative CHAN5 ID activity; correct CHAN8 `$14` boundary/equality; bank-relative text-sound plus swap adapter
with real text-runner coverage; and integrated clip ID clears after its three frames/PCM cue. 04c remains
unstarted. Local fix-up commit pending; never push.

### 2026-10-23 (independent checkpoint-04b review: changes requested) — Codex

Reviewed `f45ae4a` against pret and the approved scope. **Not ready to close; five findings in note70 §9.10:** unconditional battle tempo/frequency incorrectly modifies thud and loses fractional timing; alarm ID changes do not control interpreter activity/waits and active-alarm completion; wrong noise priority boundary/equality; missing bank-relative text-sound dispatch; post-PCM clear helper not connected to the unused cue. Focused existing/new tests pass **28/28**, but independent real-rig probes reproduce failures (`%TEMP%/pkmn-04b-review.ts`). No game/test edits, no full-gate rerun or mutation experiments. Next: implementer fixes04b, then checkpoint review;04c remains unstarted. Docs-only local commit.

### 2026-10-23 (A5c3d checkpoint-04b implemented; awaiting Claude's check) — Codex

Added the unused battle-audio bridge plus an opt-in shared SFX-engine adapter. Audio 2 bank state, SFX IDs,
waits and music suppression use the same channel state; CHAN5 is the existing low-health-alarm owner. The
bridge distinguishes CPU ID clearing from `sound_ret` / hardware mute, supplies the battle pulse tempo and
frequency modifiers, and retains the deferred four clip ID clears. The exact `faint_thud` reverse-header
priority regression is pinned: CHAN8 clears before CHAN5 rejects, so no new IDs/pointers install. Four new
no-ROM cases; import guard includes it. Typecheck/build clean; ROM **4680/4680**; no-ROM **4462 pass / 218 skip**.
Bundle `index-BOoA_OGs.js`, SHA256 `8f4ecdcb2c765b62fe4ae8017d3ced1ea4f4ace1a6f62b3f7187b8ce0d5016ac`.
One local commit pending; never push. **Stop for Claude's check; checkpoint-04c not started.**

### 2026-10-23 (codebase and pending plan review) — Codex

Reviewed the project handoff, note 70's plan and approved amendments, the battle host/import guard, audio engines/request/alarm owners and text runner; cross-checked the pending audio bridge against local pret. No implementation started; **next remains checkpoint-04b**, followed by 04c. Note 70 §9.2 supersedes the opening summary and §5's original bundle restriction: opt-in shared audio/text changes may record new hashes, with existing behavior/tests preserved. DECISIONS #81 keeps the four notes-backed test fixtures in place.

**04b review recommendation:** explicitly test Audio2_PlaySound's reverse-header priority traversal, early return and partial clearing. `audio/engine_2.asm:39-85` checks headers from last to first and calls InitSFXVariables on accepted channels before checking the next; rejection returns before `.playSoundCommon` installs new pointers/IDs. For faint_thud (CHAN5/8), an accepted CHAN8 can therefore be cleared before CHAN5 rejects the request. Independent per-channel acceptance would be wrong. Bind alarm, SFX IDs, waits and music suppression to the same owner; retain the distinction between ID clears and sound_ret/hardware mute already required by §9.1.4. This is a review recommendation, not an implementation or checkpoint approval.

**Verification:** typecheck/build pass; bundle `index-DmUTdeN6.js` and SHA256 `7c870757a5ed77e1b2b151bffdc62048325bd393cdc4c19e8b6af5254507923d` unchanged. Initial ROM suite: 4675 pass, one 5000ms timeout in `pewter_tripwire.test.ts`; full ROM retry: **4676/4676**. No-ROM: **4458 pass /218 skip**. No test/configuration edits. Logs in `%TEMP%/pkmn-review-20261023-{rom,rom-retry,no-rom}.log`. Review recorded locally; game code and plan unchanged.

### 2026-10-22 (end of day: context brought current) — Claude

Development stops for today. **Today:** A5c3c finished (checkpoints 05, 06, 06b, 07, 07b; Codex and Grok); A5c3d planned (note 70, #80) and checkpoints **01–04 checked** (Codex): the trace, stat experience (the one deliberate bundle change, now `index-DmUTdeN6.js`), the three battle SFX and two end-battle text programs, and the shared plumbing. **DECISIONS #81:** the running game never reads `notes/`; tests may, and the four fixture readers stay. Baseline **4676/4676**, no-ROM **4458 pass / 218 skip**. Brought PROJECT.md and ARCHITECTURE.md's baselines current; moved this file's five oldest entries to HISTORY (#61). **Next session: Codex runs A5c3d checkpoint-04b** (the battle audio bridge; prompt at the end of Claude's checkpoint-04 check, with no fixture move), then Claude checks it. Local commits only; never pushed.

### 2026-10-22 (DECISIONS #81: the game never reads `notes/`; tests may) — Claude

The user asked whether `notes/` serves the game. It doesn't: nothing in the build reads it. Four tests read fixtures from it (the A5c1 paper-model traces in `notes/66-a5c1-cp1/`, and note 70 §9.1.7's address table). The user decided they stay: "we wont do those 4 files". Recorded as **DECISIONS #81** and in CONVENTIONS → *The test suite*, with a caveat: `battle_end_helpers.test.ts` parses note 70's markdown. Checkpoint-04b's brief is unchanged (no fixture move). Docs only. Local commit only.

### 2026-10-22 (A5c3d checkpoint-04 checked) — Claude

**Passes** (note 70 **§9.8**). Gates re-run: build `index-DmUTdeN6.js` unchanged, ROM **4676/4676**, no-ROM **4458 pass / 218 skip**. Re-read the slides, the trainer-pic scroll, `ModifyPikachuHappiness`, the starter scan and the mood clamp against pret: they match. My mutations: six caught, two equivalent. The 17 earlier ledger cases each drop by exactly 4 frames, as allowed. A5c3f must replace the private-field cast in `loadHudTilePatterns` (backlog). Docs only. **Next: Codex runs checkpoint-04b** (the battle audio bridge). Local commit only.

### 2026-10-22 (A5c3d checkpoint-04 implemented; awaiting Claude's check) — Codex

Six unused modules: alias/cell view, flags/alive/faint check, tile two-option menu, copies/slides/HUD-only free function, Pikachu gates/happiness/mood and voice cues. **46 new cases; 21/21 mutations caught/restored.** Two authorized unused HUD callers now use 2 frames; 16 earlier cases +1 composed Poke Doll snapshot change by exactly 4 frames (listed in note70 **§9.7** and the commit). Earlier trace's enemy Bide clear corrected to **CD05..CD06**.

Gates in order: typecheck clean; build **index-DmUTdeN6.js** and SHA256 unchanged; ROM **4676/4676**; no-ROM **4458 pass / 218 skip**. No production wiring or generated changes. Clip's four SFX-ID clears wait for 04b's audio bridge; 04b/04c not started. One local commit `A5c3d checkpoint-04: shared plumbing`; never pushed. **Stop for Claude's check.**

### 2026-10-22 (A5c3d checkpoint-03 checked) — Claude

**Passes** (note 70 **§9.6**). Re-ran setup on the committed tree with no diff, then the gates in order: typecheck clean, build `index-DmUTdeN6.js` unchanged, ROM **4630/4630**, no-ROM **4412 pass / 218 skip**. Compared `faint_thud` and the header addresses with pret myself; `_TrainerNameText` reads `wNameBuffer`. Earlier-test edits are census counts only. Docs only. **Next: Codex runs checkpoint-04** (shared plumbing). Local commit only.

### 2026-10-22 (A5c3d checkpoint-03 implemented; awaiting Claude's check) — Codex

Data-only extraction of Audio2 `level_up`, `faint_fall`, `faint_thud` plus `TrainerEndBattleText` / `_TrainerNameText`; no new op or checkpoint-03b needed. ROM/source/symbol checks add 9 cases. Setup twice: **905/905 files identical**, exactly 6 new SFX/mirror files +2 text JSON changes; 897 prior files unchanged. Eight mutations caught/restored, one additional music-mode probe equivalent on these payloads. Details: note 70 **§9.5**.

Final gates in order: typecheck clean; build unchanged **index-DmUTdeN6.js** (SHA256 unchanged); ROM **4630/4630**; no-ROM **4412 pass / 218 skip**. No runtime callers, engine/runner or preload changes. One local commit, `A5c3d checkpoint-03: battle SFX and end-battle text data`; never pushed. **Stop for Claude's check; checkpoint-04 not started.**

### 2026-10-22 (A5c3d checkpoint-02 checked) — Claude

**Passes** (note 70 **§9.4**). Re-ran the gates in order: typecheck clean, build `index-DmUTdeN6.js` (SHA256 matches §9.3), ROM **4621/4621**, no-ROM **4412 pass / 209 skip**. Re-read `CalcStat`'s root loop and `CalcLevelFromExperience` against pret: they match. Nine of my ten mutations were caught; the tenth (root capped at 254) is equivalent. Carry to checkpoint-06: the battle's header loader must supply `growthRate`. New bundle baseline `index-DmUTdeN6.js`. Docs only. **Next: Codex runs checkpoint-03** (the three SFX and the two end-battle text keys, data only). Local commit only.

### 2026-10-22 (A5c3d checkpoint-02 implemented; awaiting Claude's check) — Codex

Stat-exp tuple/default/copy transport is live; both load-time EXP resets remain unchanged and party stats are not newly persisted. Added unused OT/EXP/stat-exp byte adapter + mirror, shared b0/b1 CalcStat/CalcStats and raw six-row growth/level routines. **35 new cases**, earlier assertions/snapshots unchanged; **12/12 mutations caught/restored**. Details: note 70 **§9.3**.

Gates in order: typecheck clean; build `index-DmUTdeN6.js` (SHA256 `7c870757…4507923d`); ROM **4621/4621**; no-ROM **4412 pass / 209 skip**. One local commit, `A5c3d checkpoint-02: stat experience`; never pushed. **Stop for Claude's check; checkpoint-03 not started.**

### 2026-10-22 (A5c3d checkpoint-01 checked) — Claude

**Passes** (note 70 **§9.2**). Re-read Codex's plan-changing corrections against pret and they hold: an ordinary run leaves `wBattleResult` = 2 (my §2.6 said 1; the skip-Pay-Day conclusion stands); `LoadHudTilePatterns` is two copies, the six-wait body is `LoadHudAndHpBarAndStatusTilePatterns`; `LoadMonBackPic` costs 14 frames; Pikachu's clips wait three frames before the PCM. Answers: checkpoint-04 fixes A5c2's unused HUD tails now (new free function; `battle_screen.ts` is in the production graph); **04b** adds the battle audio bridge and **04c** the yielding `text_asm` continuation, each allowed a recorded hash if it touches shared live files; checkpoint-02 adds `deserializeBoxed` to its files and keeps the live EXP reset; link throws at the first branch; `TrainerEndBattleText` / `_TrainerNameText` are extracted in checkpoint-03. Backlog +4 lines (note 57). Docs only. **Next: Codex runs checkpoint-02.** Local commit only.

### 2026-10-22 (A5c3d checkpoint-01 traced; awaiting Claude's check) — Codex

Completed note 70 §6 items 1–13 in **§9.1**, against pret `e89ead15` and symbols `573535d` (sym copy in the temporary scratchpad). Corrections are explicit: ordinary run result **2**, HUD-only reload **2 frames**, back-pic copies **14**, PCM's **3-frame prefix**, and the alarm/CHAN5, yielding text-asm and missing end-text-prefix seams. Includes ordered routine/exit ledgers, 149-address alias census, 42 text keys, stat-exp/storage audit, audio-rig measurements, cross-port disagreements and all **26 + 17** retirement mappings. Seven numbered questions for Claude. **Docs only** (note 70 + STATUS); no code/test/data/snapshot changes, no build or test gates run. One local commit; never pushed. **Next: Claude checks checkpoint-01; checkpoint-02 not started.**

### 2026-10-22 (A5c3d planned) — Claude

The user answered O-42 ("yes" to the recommendation) and named **Codex** for A5c3d (**DECISIONS #80**). The plan is **`notes/70-a5c3d-plan.md`**: the routine map (§1), eleven findings (§2), 23 behaviours to pin (§3), eight checkpoints (§5), and the checkpoint-01 brief (§6). Main findings:
- the faint handlers `jp MainInBattleLoop`, so checkpoint-08 adds a loop driver over A5c3b's exits;
- **checkpoint-02 (stat experience) is the one live change, with no behaviour change**: five stat-exp words on `BattlePokemon`, the save and the box (old saves = zeros). Storing the party's stats and rewiring withdrawal / evolution waits for A5c3f, because today's battle writes burn, paralysis, Transform and badge changes into the party objects;
- the level-up text sound is bank-relative (`get_item1` plays `SFX_LEVEL_UP` in battle); `level_up`, `faint_fall` and `faint_thud` are extracted in checkpoint-03, data only;
- running away or catching skips Pay Day, evolution and the mood floor (`wBattleResult` 1 / 2).

Cries and Pikachu's clips stay cues (#45, #69). Backlog gained five lines (note 57). STATUS's six oldest entries moved to HISTORY. Docs only. **Next:** Codex runs A5c3d checkpoint-01 (trace, no code), then Claude checks it. Local commit only.

### 2026-10-22 (session closed; next: Claude plans A5c3d) — Claude

**The user ended the session here. The next Claude session plans A5c3d** (no implementer is named yet; the user names one per checkpoint). Docs brought current: CLAUDE.md, PROJECT, PLAN, ARCHITECTURE, CONVENTIONS and `game/src/battle/ARCHITECTURE.md` all show A5c3c ✅ and the **4586/4586** baseline (no-ROM **4378 / 208 skip**). One correction: the `PrintStatText` overrun entry (backlog, note 69 §10.18) first said `StatModTextStrings` is followed by code. It is followed by `StatModifierRatios`, 26 bytes with no `$50`, and then code.

**For the A5c3d planner:**
- **Scope:** note 68 §2, the A5c3d row (`core.asm` 263–288, 708–1374, 1764–1874; `experience.asm`, `learn_move.asm`, `end_of_battle.asm`, `common_text.asm`; 5 checkpoints estimated). It covers:
  - the faint routines with `SlideDownFaintedMonPic`;
  - the trainer's next mon with SHIFT, and `TrainerBattleVictory` (V1c's steps rehosted);
  - EXP, level-up with `PrintStatsBox`, and learning moves;
  - the player's faint, `ChooseNextMon` and the blackout;
  - `SwitchPlayerMon`, `RetreatMon` and `SendOutMon`, with their animations as ports;
  - `EnemyRan`;
  - `EndOfBattle`: Pay Day, the evolution hand-off, Pikachu's mood and the resets;
  - Pikachu happiness wherever the ASM changes it.
- **Carry-ins:**
  - note 68 §8 items 1–2 (`InitBattleVariables` and `EndOfBattle` resets; the port bodies);
  - note 68 §10.1's text table: `PlayerMon1Text` / `PlayerMon2Text` and Go / DoIt / Getm / EnemysWeak / Enough / OK / Good / ComeBack (`common_text.asm:127–269`);
  - note 69 §3.5 (Pay Day's money on `$CD6D`, collected by `EndOfBattle`);
  - note 69 §10.10 item 1 (Explode zeroes the user's HP; "the faint belongs to A5c3d").
- **The pattern to copy:** note 69 §6–§7. Checkpoint-01 is a no-code trace with numbered questions for Claude. Then come implementation checkpoints into unused modules, added to `a5c3_unused.test.ts`. Each one has ledgers on both sides, real-printer snapshots, brief mutations plus Claude's own, the four gates in order, and one local commit. A5c3f does the switch-over.
- **Write the plan as `notes/70-a5c3d-<kind>.md`.** Add a STATUS entry and a DECISIONS entry if a choice needs the user. Commit locally. Never push.

### 2026-10-22 (A5c3c checkpoint-07b checked; A5c3c complete) — Claude

Grok's checkpoint-07b **passes** (**note 69 §10.20**), and **A5c3c is complete**: ten checkpoints, all checked. Commit `4bb7feb` adds the manifest and four `retire-L` cases, with zero removed lines in earlier tests and no snapshot changes. I audited every non-`prior` `correct`/`invented` link: each linked test, down to the `it.each` row that carries the rule, pins its row's corrected rule. The four new cases match their ASM lines. My gates, one after another: typecheck clean; build `index-Dn4MlLpw.js`; ROM **4586/4586**; no-ROM **4378 pass / 208 skip**. My own 7 mutations were all caught. Grok's green L780 mutation is the hand-checked case §10.19 named. **Next:** plan A5c3d (faint, EXP and level-up, learning moves, the trainer's next mon, victory, the player's faint) in a new note. Docs only. Local commit only.

### 2026-10-22 (A5c3c checkpoint-07b implemented; awaiting Claude's check) — Grok

New `effects_retirement.test.ts`: 139 rows. 135 link an existing plain `it` / `it.each` title; 4 new cases (L674, L789, L1045, L1184). No family handler changed. `effects.ts`, `effects.test.ts` and `a5c3_unused.test.ts` are untouched. Earlier tests only gained those cases; no snapshot changed. Nine mutations failed a test and were restored. Sharing L780 with the L789 case stayed green; that check is by hand (note 69 §9.17). No §9.6 rule was wrong.

Gates, once, in order: typecheck clean; build stayed `index-Dn4MlLpw.js` (`43dd8163…`); ROM **4586/4586**, 167 files; no-ROM **4378 pass / 208 skip**, 160 files pass / 7 skip. One local commit; stop for Claude's check. **A5c3d not started.**

### 2026-10-22 (A5c3c checkpoint-07 checked) — Claude

Grok's checkpoint-07 **passes** (**note 69 §10.18**). Commit `1fc2ad0` adds the registry and the composed suite, and earlier tests changed only by the two authorized one-liners. My gates, one after another: typecheck clean; build `index-Dn4MlLpw.js`; ROM **4578/4578**; no-ROM **4370 pass / 208 skip** (the 06b timeout is fixed). My own 10 mutations were all caught. Grok's three surprises check out against the ASM (OHKO dispatches once; the cleared OHKO byte; `$4A`/`$4B`). For `$4A`/`$4B`, the cartridge prints code bytes past `EVADE`; logged in the backlog for the J2 audit (unreachable, since no move has `$48–$4B`). **Next:** checkpoint-07b, the 139-row retirement manifest (brief **§10.19**); the user names the implementer. Docs only. Local commit only.

### 2026-10-22 (A5c3c checkpoint-07 implemented; awaiting Claude's check) — Grok

New unused `battle_effects_registry.ts`: the four factories composed, HP last, still off the production graph. `battle_effects_composed.test.ts` runs all 86 effect IDs through execute on both sides and pins the §4 bugs. 123 tests, 172 snapshots. No family handler changed. `$4A` prints after writing stat-mod index 6; `$4B` throws `stat name index outside table` after writing index 7. All 12 required mutations were caught and restored. The unused-module walk stays green if the new name is removed; the composed source pin is what fails. Results: **note 69 §9.16**.

Gates: typecheck failed once (TS2344, a test annotation), then clean; build stayed `index-Dn4MlLpw.js` (`43dd8163…`); ROM **4578/4578**; no-ROM **4370 pass / 208 skip**. No production wiring. One local commit; stop for Claude's check. **checkpoint-07b not started.**

*Older entries (A5c3c checkpoint-06b and before) → `HISTORY.md` → *Recent session archive*.*

### 2026-10-22 (A5c3c checkpoint-06b checked) — Claude

Grok's checkpoint-06b **passes** (**note 69 §10.16**). Grok's commit is `7754aac`; the scope is clean, and earlier tests changed only by the two §10.15 names. All five handlers match the ASM line by line. My gates, one after another: typecheck clean; build `index-Dn4MlLpw.js`; ROM **4455/4455**; no-ROM **1 failed / 4246 / 208 skip**, twice. The failure is `battle_effects.test.ts`'s BG1-window renderer test timing out at 5 s. It passes alone in 1.2 s and fails the same way with the HP file excluded, so it is load-dependent and not caused by 06b, the same as checkpoint-03's `text_programs` timeout. It gets a 30 s timeout as checkpoint-07 item 0. My own 12 mutations were all caught. The four factories now cover all 34 effect labels.

**Split:** checkpoint-07 is the composition (registry, every ID through its execute stage, the §4 bug pins; brief **§10.17**). Checkpoint-07b is the 139-row retirement manifest (87 rows need new ASM-backed cases). **Next:** checkpoint-07; the user names the implementer. Docs only. Local commit only.

### 2026-10-22 (A5c3c checkpoint-06b implemented; awaiting Claude's check) — Grok

Added Transform, Conversion, Mimic, Disable and Splash to the unused HP-effect factory. `getMonName` is now
exported; that is the only earlier source edit. 58 new tests and 52 new snapshots. The previous 102 snapshots
are unchanged. All 22 required mutations were caught and restored. Results: **note 69 §9.15**.
Gates: typecheck failed once on an unused import, then clean; build stayed `index-Dn4MlLpw.js`
(`43dd8163…`); ROM **4455/4455**; no-ROM **4247 pass / 208 skip**. No production wiring or data changes.
One local commit; stop for Claude's check. **checkpoint-07 not started.**

### 2026-10-22 (checkpoint-06b handed to Grok) — Claude

The user moved checkpoint-06b from Codex to Grok (**DECISIONS #79**). I re-read §10.14 against `transform.asm`, `conversion.asm`, `effects.asm:1259–1423`, `GetMonName`, `wram.asm` and the sym file, and it's right. **Note 69 §10.15** adds what a fresh implementer needs:
- the four env members, and the two authorized earlier-test edits;
- sym-confirmed addresses and the battle-struct offsets;
- the 8-byte stat-mod copy, padding included;
- Mimic's INVULNERABLE checks being dead code after a real hit test;
- `wCurrentMenuItem` left at the menu's value;
- Disable's RNG ledger order;
- six extra mutations.

New backlog entry for A5c3f: `getMonName` isn't byte-exact against `GetMonName`. Docs only, no code. **Next:** Grok implements checkpoint-06b, then Claude checks it. Local commit only.

### 2026-10-22 (end of day: docs brought current) — Claude

Docs updated for the end of the session: CLAUDE.md (baseline **4397/4397**, no-ROM **4189 / 208 skip**; A5c3c at checkpoint-06b), PROJECT, CONVENTIONS (baseline plus an A5c3c test-suite paragraph), ARCHITECTURE (165 files, 186 JSON), `game/src/battle/ARCHITECTURE.md` (an A5c3c section and six new Key Files rows). STATUS entries for checkpoints 01–03 moved to HISTORY. No code changed.

**Where A5c3c stands:** checkpoints 01, 02, 03, 04, 04b, 05 and 06 are done and checked (note 69 §10.1–§10.13). **Next: checkpoint-06b** (Transform, Conversion, Mimic, Disable, Splash; brief in note 69 §10.14; Codex), then checkpoint-07 (composition and the 139-row retirement manifest), then A5c3d. The paste-ready Codex prompt for 06b is the one given at the checkpoint-06 check; it only restates §10.14.

### 2026-10-22 (A5c3c checkpoint-06 checked) — Claude

**Checkpoint-06 passes** (note 69 §10.13). Re-read against `drain_hp.asm`, `recoil.asm`, `heal.asm` and `substitute.asm`: Drain's in-place halving and party sync, Recoil's missing sync, Heal's carry bug and Rest's order, and Substitute's always-first wait, scratch write and 0-HP success all match. Checkpoint-05's escape-boundary gap is closed.
- **Gates**, one after another: typecheck clean; build `index-Dn4MlLpw.js` (unchanged); ROM **4397/4397**; no-ROM **4189 pass / 208 skip**.
- **16 mutations of my own**, distinct from Codex's 16: 13 caught; the 3 survivors are equivalent or unreachable (two `≥`/`>` caps at exactly max, and a 16-bit wrap that needs max HP > 32767).

**Next:** checkpoint-06b (§10.14; Codex): Transform, Conversion, Mimic, Disable, Splash. Local commit only.

### 2026-10-22 (A5c3c checkpoint-06 implemented; awaiting Claude's check) - Codex

Added the unused HP-effect factory: Drain/Dream Eater, Recoil, Heal/Rest and Substitute.
Item 0 added four escape rejection-boundary cases first; its missing-`+1` mutation now fails.
The new 107 tests/102 snapshots pin both sides, full memory writes, real HP bars/HUDs, party-sync
asymmetry, Heal carry/Rest order and Substitute's wait/scratch/zero-HP behavior. All 15 HP mutations
plus the boundary mutation caught/restored. Results: **note 69 §9.14**.
Gates once in order, all first-pass: typecheck/build clean; unchanged `index-Dn4MlLpw.js`
(`43dd8163…`); ROM **4397/4397**, no-ROM **4189 pass / 208 skip**. No production wiring or data
changes. Earlier-test edits only the guard and four new cases. Two oldest entries archived verbatim
to HISTORY. One local commit; stop for Claude's check. **checkpoint-06b not started.**

### 2026-10-22 (A5c3c checkpoint-05 checked) — Claude

**Checkpoint-05 passes** (note 69 §10.11). Re-read against `effects.asm:186–202, 800–1005, 1034–1159, 1222–1257`, `pay_day.asm`, `one_hit_ko.asm` and `bcd.asm`: all eleven handlers match, including Pay Day's 8-bit doubling and byte-level AddBCD, the Bide/`NumHits` overlap, and Charge's Dig fallback.
- **Gates**, one after another: typecheck clean; build `index-Dn4MlLpw.js` (unchanged); ROM **4286/4286**; no-ROM **4078 pass / 208 skip**.
- **20 mutations of my own**, distinct from Codex's 16: 18 caught; one of mine was a no-op. **One real gap:** no test hits the wild-escape rejection boundary (a draw of `user + target` is accepted). Checkpoint-06 item 0 adds it.

**Next:** checkpoint-06 (§10.12; Codex): Drain / Dream Eater, Recoil, Heal / Rest, Substitute. Local commit only.

### 2026-10-22 (A5c3c checkpoint-05 implemented; awaiting Claude's check) - Codex

Unused turn-effect factory: eleven handlers, live Charge text suffix/fallback, bytewise Pay Day BCD,
full byte maps and ordered RNG/refresh/wait ledgers. **183 new tests / 26 real-printer snapshots**;
**17/17 behavioral mutations caught/restored**, plus one equivalent mask-removal trial (section9.13).
Gates once, in order, all pass first run: typecheck/build clean; ROM **4286/4286**, no-ROM **4078 pass /
208 skip**, 164 files. Bundle **index-Dn4MlLpw.js**, SHA256 unchanged. Earlier tests changed only in
the guard; no production/data/refs changes. Two oldest session entries archived verbatim to HISTORY
to keep STATUS short. One local commit; stop for Claude's check. **checkpoint-06 not started.**

### 2026-10-21 (A5c3c checkpoint-04b checked) — Claude

**Checkpoint-04b passes** (note 69 §10.9). Re-read against `haze.asm`, `mist.asm`, `focus_energy.asm` and `reflect_light_screen.asm`: Haze's resets, copy, target-only cure, Disable cells and volatile masks, and the three setters all match. The stat family is done.
- **Gates**, one after another (I reran typecheck myself; Codex's first one had failed): typecheck clean; build `index-Dn4MlLpw.js` (unchanged); ROM **4103/4103**; no-ROM **3895 pass / 208 skip**.
- **14 mutations of my own**, distinct from Codex's 16: all caught and restored.
- The one earlier-test edit (the factory key list) was authorized mid-checkpoint.

**Next:** checkpoint-05 (§10.10; Codex): Explode, Pay Day, Bide, Thrash, Switch / Teleport, multi-hit, OHKO, Charge, Trapping, Hyper Beam, Rage. Local commit only.

### 2026-10-21 (A5c3c checkpoint-04b implemented; awaiting Claude's check) - Codex

Haze, Mist, Focus Energy and the screens extend the unused stat factory. **107 new tests**, full Haze
WRAM maps, 16 real-printer snapshots, **16/16 mutations caught/restored**; note 69 section 9.12.
User authorized exactly one earlier assertion edit: factory expected keys2 ->6; title/other assertions
unchanged. Gates once in order: initial typecheck found a nullable lookup in the new test, corrected;
build's TypeScript recheck clean; ROM **4103/4103**, no-ROM **3895 pass / 208 skip**, 163 files. Bundle
**index-Dn4MlLpw.js**, SHA256 unchanged. No production wiring/data/refs changes. One local commit;
stop for Claude's check. **checkpoint-05 not started.**

### 2026-10-21 (A5c3c checkpoint-04 checked) — Claude

**Checkpoint-04 passes** (note 69 §10.7). Re-read against `effects.asm:387–798`, `core.asm:5084–5125` and the stat-name table: the extraction (48 raw bytes, EVADE's ratio overrun included), both stat routines, Minimize and Rage all match.
- **Gates**, one after another: typecheck clean; build `index-Dn4MlLpw.js` (unchanged); ROM **3996/3996**; no-ROM **3788 pass / 208 skip**.
- **16 mutations of my own**, distinct from Codex's 13: 15 caught; the 16th (`+2` threshold `$12` → `$11`) is equivalent, since ids `$10`/`$11` never reach stat-up. All restored.
- **A5c3f carry-over:** the new extractor runs only from `extract_dev_data.ts`; fold it into `extractRom()` at the switch-over.

**Next:** checkpoint-04b (§10.8; Codex): Haze, Mist, Focus Energy, Reflect / Light Screen. Local commit only.

### 2026-10-21 (A5c3c checkpoint-04 implemented; awaiting Claude's check) - Codex

Raw StatModTextStrings extractor first: ROM-confirmed 0f:7655, all ten-byte copies including EVADE's
ratio overrun; setup twice, all 899 generated files byte-identical. New unused stat-up/down factory,
live Rose/Fell suffixes, Minimize ports and real Rage composition: **185 new stat tests + 2 extraction
tests**, 20 real-printer snapshots. **13/13 required mutations caught/restored**. Gates once in order:
typecheck/build clean; ROM **3996/3996**, no-ROM **3788 pass / 208 skip**, 162 files. Bundle
**index-Dn4MlLpw.js**, SHA256 unchanged. Note 69 section 9.11 has the ledgers/results. Earlier tests
changed only in the guard; no production wiring or refs changes. One local commit; stop for Claude.
**checkpoint-04b not started.**

### 2026-10-21 (A5c3c checkpoint-03 checked) — Claude

**Checkpoint-03 passes** (note 69 §10.5). Re-read against `effects.asm:26–381, 1007–1032, 1165–1219`, `paralyze.asm`, `leech_seed.asm` and the constants; every handler matches, including confusion's incoming-A failure test and the player-only freeze recharge clear.
- **Gates**, one after another: typecheck clean; build `index-Dn4MlLpw.js` (unchanged); ROM **3809/3809**; no-ROM **3602 pass / 207 skip**.
- **14 mutations of my own**, distinct from Codex's 11: all caught and restored.
- Restored the original `mainInBattleLoop` doc sentence that item 0 had overwritten (comment only).
- **The stat family is split:** checkpoint-04 is stat up / down with a new extractor for the stat names (`StatModTextStrings`), Minimize and Rage's direct call; 04b is Haze, Mist, Focus Energy, Reflect / Light Screen. Nine checkpoints now.

**Next:** checkpoint-04 (§10.6; Codex). Local commit only.

### 2026-10-21 (A5c3c checkpoint-03 implemented; awaiting Claude's check) - Codex

Item 0 first: four entry Programs bind/validate their screen, with 13 new tests including the passed-screen
BG0 refresh; macro-comparison test timeout 30 s. New unused status-effect factory with **219 tests**,
including 38 real-printer ledgers and both-side branch/RNG/frame pins. **11/11 required mutations caught
and restored**; note 69 section 9.10 records results. Focused import guard caught an error-class dependency
in BattleScreen; moved validation into an unused helper before the gates. Gates once, sequentially:
typecheck/build clean; ROM **3809/3809**, no-ROM **3602 pass / 207 skip**, 160 files. Bundle
**index-Dn4MlLpw.js**, SHA256 unchanged. Earlier tests changed only for the authorized timeout/guard;
no production wiring or refs/data/static changes. One local commit; stop for Claude's check.
**checkpoint-04 not started.**

### 2026-10-21 (A5c3c checkpoint-02 checked) — Claude

Checkpoint-02 passes (note 69 §10.3):
- the 86-entry table, ROM-tested;
- the `b = 1` wrapper;
- the helpers' flags and guards;
- the 12-frame refresh, step for step against `Func_78e98`, with BG0 never shown;
- the penalty split;
- the six cells;
- the frame-count edits (12 × the animations played).

**Gates**, one after another: build `index-Dn4MlLpw.js` (unchanged); ROM **3577/3577**; no-ROM **3370 / 207 skip**.

**Mutations:** 8/8 of mine caught.

**Two items fold into checkpoint-03's item 0:**
- entry Programs bind their screen (the lazy screen could hide a wiring mistake at A5c3f);
- the named flake gets a 30 s timeout.

**Next:** checkpoint-03 (§10.4), the status ailments. Local commit only.

### 2026-10-21 (A5c3c checkpoint-02 implemented; awaiting Claude's check) - Codex

Unused dispatch/helpers, the 12-frame BattleScreen refresh with hidden BG0 and restored BG1, six cells/Pay Day
alias, and exported individual penalties. Note 69 section 9.9 records all 105 snapshot ledgers and explicit
old -> new frame assertions, plus **10/10 mutations caught/restored**. Build **index-Dn4MlLpw.js** and SHA256
unchanged. Final ROM **3577/3577**, no-ROM **3370 pass / 207 skip**, 158 files. Initial typecheck found a new-test
ES2020 Array.at mistake; corrected. First ROM run found one missed authorized HUD frame count plus a named
text_programs source-comparison timeout; both passed focused diagnosis and ROM retry. No refs/data/static
or production wiring changes. One local commit only; stopped for Claude. **checkpoint-03 not started.**

### 2026-10-21 (A5c3c checkpoint-01 checked) — Claude

Checkpoint-01 passes (note 69 §10.1). Codex's trace is accurate and corrects my plan in five places, all confirmed in
the ASM:
- the refresh is 12 frames;
- every dispatch returns `b = 1` through `JumpMoveEffect`;
- Heal's carry-fed compare;
- Transform's player-side check;
- Substitute's scratch write.

One slip fixed (the `$51` row). The checkpoint changed docs only, so no gates.

**Answers:**
- The refresh lives on `BattleScreen` with a BG0/BG1 destination. In battle the window (BG1) is what shows, so the
  BG0 blank must never reach the screen.
- 06 / 06b split approved.
- The 139-row manifest approved.
- The all-zero loops throw before drawing.

**Next:** checkpoint-02 (§10.2). Local commit only.

### 2026-10-21 (A5c3c checkpoint-01 — trace awaiting Claude's check) — Codex

Traced effects.asm and all 14 move_effects files into **note 69 §9**, answering §7 items 1–7.
Verified all 86 pointers/six dispatch arrays, 51 text wrappers, and the **139** legacy-test retirement rows.
Corrections include the **12-frame** refresh (plus core-only 3-frame prefix), wrapper returns, carry-sensitive
Heal, Transform's broken target check, and simulator disagreements. No code/tests or refs changed; gates not
re-run (documentation only). One local commit; stopped for Claude's check. **checkpoint-02 not started.**

### 2026-10-21 (A5c3c planned; stale docs fixed) — Claude

Planned A5c3c, the move effects, in **`notes/69-a5c3c-effects.md`**. The user named **Codex** (DECISIONS #78).
- §1: the dispatch, all 86 ids ($01–$56) → handler, file and line (seven `NULL` ids throw).
- §3, six findings:
  - Yellow's `Func_78e98` adds frames after every battle animation (checkpoint-02 ports them);
  - the Stadium flag `$D498` changes the sleep and freeze rolls;
  - Transform and Substitute read `wOptions`;
  - the effects need the penalty routines one at a time;
  - Pay Day writes the aliased `$CD6D`;
  - six WRAM cells are missing.
- §4: 15 cartridge behaviors the tests must pin.
- §6: seven checkpoints. 01 is the trace, 02 the dispatch and helpers, 03 the ailments, 04 the stats, 05 the
  multi-turn effects, 06 HP and copying, 07 the composed port and the retirement map.
- §7: the checkpoint-01 brief, which supersedes note 68 §11.35.

**Docs fixed:**
- the test counts in STATUS, PROJECT, CONVENTIONS and ARCHITECTURE;
- ARCHITECTURE's data/static file counts and SFX count;
- PROJECT's stale A5c3a pointer;
- `game/src/battle/ARCHITECTURE.md`'s *Key Files* (current LOC, every A5c3 module);
- the session entries from A5c3b checkpoint-06 fix and earlier, moved to HISTORY.

No code changed; gates not re-run (docs only). **Next:** Codex runs A5c3c checkpoint-01; Claude checks it. Local
commit only.

### 2026-10-21 (session closed) — Claude

The user stopped for the day; the next session starts with a fresh agent. Context files are up to date:
- STATUS;
- CLAUDE.md *Where things stand*;
- PROJECT *State*;
- PLAN's A5 row;
- CONVENTIONS (the checkpoint-07 entry marked checked).

**Resume with A5c3c checkpoint-01**, a trace of the move effects with **no code**, into a new
`notes/69-a5c3c-effects.md`:
- The brief is note 68 §11.35.
- The paste-ready prompt for Codex is in the last Claude turn; rebuild it from §11.35 if lost.
- Then Claude checks the trace and writes the checkpoint-02 brief.

**How this session ran:** Codex and Grok implemented; Claude did each check, re-running the gates and its own
mutations, and wrote each next brief. The pattern was brief → implement → check → (fix checkpoint if needed) →
next brief.

**Baselines:**
- typecheck clean;
- bundle `index-Dn4MlLpw.js` (`43dd8163…`), unchanged since A5c3a;
- ROM **3514/3514**, no-ROM **3308 pass / 206 skip**.

**Carry-overs:**
- A5c3f must make `BattleState`'s `wLowHealthAlarm` / `wLowHealthAlarmDisabled` delegate to the audio module, or
  remove them.
- `a5c3_unused.test.ts` must list every new unused module.
- The ROM-suite flake (note 69 §10.3), `text_programs.test.ts`'s macro test timing out at vitest's 5 s under load, is fixed: checkpoint-03 gave it a 30 s timeout.

Local commits only.

### 2026-10-20 (A5c3b checkpoint-07 checked; A5c3b complete) — Claude

Checkpoint-07 passes (note 68 §11.34), so **A5c3b is complete**: the whole turn, from `MainInBattleLoop` down, is
ported and unused.
- **What I checked:**
  - the entry checks;
  - every selection gate and flag mask in ASM order;
  - the link block (the Metronome-only bug kept);
  - Quick Attack / Counter priority, the BE speed compare and the tie with its clock inversion;
  - both action orders with every faint / escape / AI exit;
  - `CheckNumAttacksLeft` once per turn.
- **Gates**, one after another: build `index-Dn4MlLpw.js` (unchanged); ROM 3514/3514; no-ROM 3308 / 206 skip.
- **Mutations:** 9/9 of mine caught.
- **Next:** A5c3c (the move effects). Checkpoint-01 is a trace with no code, written into a new note 69 (§11.35).

Local commit only.


### 2026-10-20 (A5c3b checkpoint-07 — awaiting Claude's closing check) — Codex

Unused `battle_turn.ts` composes MainInBattleLoop, with explicit exit labels and TrainerAI/link-switch ports.
90 whole-turn tests / ledgers use packed/wild loaders, real menus/text/HUD/execution/residuals and the audio rig;
105/105 mutations caught/restored. First typecheck found a missing flag return in the new tracing wrapper;
fixed and restarted the sequential gates from `game/`: typecheck/build clean, ROM **3514/3514** first run
(no one-off failure), no-ROM **3308 pass / 206 skip**, 157 files. Bundle `index-Dn4MlLpw.js`, SHA256 unchanged.
Only earlier-test edit adds the module to the graph guard; no production wiring. Results and later-slice API /
A5c3f import ownership in note 68 §10.19. One local commit, never pushed. Stopped; Claude's check closes A5c3b.

### 2026-10-20 (A5c3b checkpoint-06 fix checked; checkpoint-06 complete) — Claude

The fix passes (note 68 §11.32).
- **What I checked:**
  - the player reload before the charge test;
  - the shims removed, with the bodies identical to the deleted files;
  - one import-graph test from `main.ts` in place of the three name guards.
- **Correction:** my §11.30 item 2 was a false finding. The old name path already wrote all four bytes; the new
  code is equivalent.
- **Gates**, one after another: build `index-Dn4MlLpw.js` (unchanged); ROM 3424/3424; no-ROM 3218 / 206 skip.
- **Mutations:** 3/3 of mine caught.
- **Checkpoint-06 is complete.**
- **Next:** the checkpoint-07 brief (§11.33), `MainInBattleLoop`, which closes A5c3b.

Local commit only.

### 2026-10-20 (A5c3b checkpoint-06 fix — awaiting Claude's check) — Codex

Implemented §11.31; results and §10.18 corrections in note 68 §10.18a. Player reload before the charge
test; enemy GetName list index/type/bank inputs and NamedObjectIndex output asserted. Original numeric/hit/apply
bodies restored, shims deleted; three guards replaced by one main-rooted import-graph test for all 13 ports.
20/20 mutations caught/restored. Gates once sequentially from checked `game/`: typecheck/build clean,
ROM **3424/3424** (first run, no one-off failure), no-ROM **3218 pass / 206 skip**, 156 files.
Bundle `index-Dn4MlLpw.js`, SHA256 `43dd8163…` unchanged. Earlier tests passed unedited except the three
authorized guards; no production wiring. One local commit, never pushed. Stop for Claude; checkpoint-07 not started.

### 2026-10-20 (A5c3b checkpoint-06 checked: two items and a cleanup) — Claude

Checkpoint-06 is right apart from two small items (note 68 §11.30).
- **What's right:**
  - the `{ b, exit }` contract;
  - the full flow on both sides;
  - the level swaps;
  - all six effect tables;
  - `HandleExplodingAnimation`'s bug kept;
  - Rage, ghost, Mirror Move / Metronome;
  - the new WRAM cells.
- **Item 1, my brief's error, flagged by Codex:** the player calls `GetCurrentMove` before the charge test; only
  the enemy skips it.
- **Item 2:** the enemy's charge release must also write `GetName`'s inputs (`wNameListIndex` / `wNameListType` /
  `wPredefBank`).
- **Cleanup ruling:** remove the three re-export shims. Replace the three source-name guards with one import-graph
  test from `main.ts`.
- **Gates**, one after another: build `index-Dn4MlLpw.js` (unchanged); ROM 3426/3426; no-ROM 3220 / 206 skip.
- **Mutations:** 12/12 of mine caught.
- **Next:** the checkpoint-06 fix (§11.31), then checkpoint-07.

Local commit only.

### 2026-10-20 (A5c3b checkpoint-06 — awaiting Claude's check) — Codex

Unused execution Programs and helpers compose the earlier checkpoints; note 68 §10.18. 260 new no-ROM
tests, 226 call/frame ledgers, 224/224 mutations caught/restored. Earlier numeric/hit/application bodies
moved byte-identically behind their stable exports so their guard tests stay unedited. Every existing test
passed. New fixture tuple typing corrected, then sequential gates passed: typecheck/build clean, ROM
**3426/3426** (first run, no flake), no-ROM **3220 pass / 206 skip**. Bundle `index-Dn4MlLpw.js`, SHA256
`43dd8163165da59ada90b520deffda517d47d062a79698d97e1f5cd429da79f1`, unchanged. **Claude: confirm the player
charging reload discrepancy recorded in §10.18; implementation follows §11.29 as directed.** Local commit
only. Stop for Claude's check; checkpoint-07 not started. A5c3f alarm carry-over unchanged.

### 2026-10-20 (A5c3b checkpoint-05b checked) — Claude

Checkpoint-05b passes (note 68 §11.28).
- **What I checked:**
  - `MoveHitTest` / `CalcHitChance` (including `CheckTargetSubstitute`'s A overwrite and the returned flags);
  - Counter;
  - `ApplyAttack*` / `ApplyDamage*` (LE HP-bar byte order, overkill, Psywave asymmetry and freeze);
  - `AttackSubstitute`;
  - the failure / crit / effectiveness texts;
  - the new WRAM addresses;
  - `battle_arithmetic.ts` moved out unchanged.
- **Gates**, one after another: build `index-Dn4MlLpw.js` (unchanged); ROM 3166/3166 (no flake); no-ROM 2960 / 206
  skip.
- **Mutations:** 14/14 of mine caught.
- **Next:** the checkpoint-06 brief (§11.29), `ExecutePlayerMove` / `ExecuteEnemyMove`:
  - the `{ b, exit }` return contract;
  - the level swaps on every branch;
  - `HandleExplodingAnimation`'s enemy-side status bug;
  - `HandleBuildingRage`, the ghost text and the effect arrays.

Local commit only.

### 2026-10-20 (A5c3b checkpoint-05b — awaiting Claude's check) — Codex

Unused `battle_hit.ts` / `battle_apply.ts`: hit/chance, Counter, fixed damage/Psywave, HP application,
Substitute and failure/crit/effectiveness texts, per §11.27. Results in note 68 §10.17. Shared unchanged
Multiply/Divide; reused RNG, HP/HUD Programs and text runner. 240 new no-ROM tests, 164/164 mutations
caught/restored. Every existing test passed unedited. Gates once sequentially from checked `game/`:
typecheck/build clean, ROM **3166/3166** on first run (no flake), no-ROM **2960 pass / 206 skip**.
Bundle `index-Dn4MlLpw.js`, SHA256 `43dd8163165da59ada90b520deffda517d47d062a79698d97e1f5cd429da79f1`,
unchanged. No game imports of the new modules. Local commit only. **Stop for Claude's check;
checkpoint-06 not started.** A5c3f alarm carry-over unchanged.

### 2026-10-20 (A5c3b checkpoint-05 fix checked; checkpoint-05 complete) — Claude

The fix passes (note 68 §11.26).
- **What I checked:** the circular rotate through `battleRandom`; `drawBattleRandom` and `loadMonHeader` removed;
  `battle_loaders.ts` changed only by `export`; every new crit case by hand.
- **Gates**, one after another: build `index-Dn4MlLpw.js` (unchanged); no-ROM 2720 / 206 skip. The first ROM run
  had one failure that I didn't capture; three re-runs gave 2926/2926. It looks like a flake; name it if it
  recurs.
- **Mutations:** 5/5 of mine caught.
- **Checkpoint-05 is complete.**
- **Next:** the checkpoint-05b brief (§11.27): `MoveHitTest` / `CalcHitChance`, Counter, `ApplyAttack` /
  `ApplyDamage`, `AttackSubstitute`, and the failure / crit / effectiveness texts.

Local commit only.

### 2026-10-20 (A5c3b checkpoint-05 fix — awaiting Claude's check) — Codex

Fixed the circular crit rotate per note 68 §11.25; results in §10.16a. Reused `battleRandom` and exported
`getMonHeader`, removed both copies, rewrote the crit cases and added wrap/borrow coverage. Four RNG tests
removed, two crit tests added: 34 tests in the damage file. All four requested mutations failed and were
restored. Every test outside that file passed unedited. Gates once, sequentially from checked `game/`:
typecheck/build clean; ROM **2926/2926**; no-ROM **2720 pass / 206 skip**. Bundle `index-Dn4MlLpw.js` unchanged,
SHA256 `43dd8163165da59ada90b520deffda517d47d062a79698d97e1f5cd429da79f1`. No production import of the damage
module. Local commit only. **Stop for Claude's check; checkpoint-05b not started.** A5c3f alarm carry-over unchanged.

### 2026-10-20 (A5c3b checkpoint-05 checked: one defect) — Claude

Checkpoint-05 does not pass yet (note 68 §11.24).
- **What's right:**
  - `GetDamageVars*`, `GetEnemyMonStat`, `CalculateDamage` (freeze, caps, shared add), the multiply/divide over the
    HRAM union, `AdjustDamageForMoveType` and `RandomizeDamage` all match the ASM;
  - a deleted probe of mine fuzzed 65,000 cases against the integer formulas.
- **The defect:** `CriticalHitTest`'s `rlc a` is a circular rotate, not a rotate through carry (pkmn/engine
  `rotl(…, 3)` agrees). The port and four tests pin the carry version, so speed 36 wrongly doesn't crit on draw 2.
- **Gates**, one after another: build `index-Dn4MlLpw.js` (unchanged); ROM 2928/2928; no-ROM 2722 / 206 skip.
- **Mutations:** 8/9 of mine caught; the ninth is the correct rotate, which fails exactly the four wrong tests.
- **Next:** the checkpoint-05 fix (§11.25, Grok): circular rotate via `battleRandom`, delete `drawBattleRandom`,
  rewrite the crit tests, reuse an exported `getMonHeader`. Then checkpoint-05b.

Local commit only.

### 2026-10-20 (A5c3b checkpoint-05 — awaiting check) — Grok

Damage numbers from the ASM, in unused `battle_damage_asm.ts` (note 68 §10.16, DECISIONS #77). 36 tests. Defense 0 yields `serviced` and never returns. 65/65 mutations caught and restored. Gates once from `game/`: typecheck/build clean, bundle `index-Dn4MlLpw.js` unchanged (`43dd8163…`), ROM **2928/2928**, no-ROM **2722 pass / 206 skip**. Nothing in the game imports the module. `damage.ts` and the checkpoint-04 adapter are unchanged. Stopped for Claude's check. Checkpoint-05b not started. **A5c3f carry-over** unchanged: `BattleState`'s two alarm cells delegate to the audio module or are removed. Local commit only.

### 2026-10-20 (A5c3b checkpoint-04 checked; A5c3b1 complete) — Claude

Checkpoint-04 passes (note 68 §11.22). Codex built it and stopped on the alarm guard; Grok finished it under §11.21.
- **What I checked:**
  - the drain helper (BC, Toxic 0 → 256, little-endian HP-bar scratch words);
  - the heal clamp with 16-bit wrap;
  - the text/animation order and animation ids;
  - the 20-frame HP-0 branch;
  - `CheckNumAttacksLeft`;
  - the new WRAM addresses;
  - the alarm ruling applied, with the guard test unedited.
- **Gates**, one after another: build `index-Dn4MlLpw.js` (unchanged); ROM 2892/2892; no-ROM 2687 / 205 skip.
- **Mutations:** 7/7 of mine caught.
- **A5c3b1 (checkpoints 02–04) is complete.**
- **Next:** the checkpoint-05 brief, the damage numbers ported from the ASM under #77 (§11.23). Checkpoint-05b takes
  the hit test, Counter, the application, Substitute and the texts.

Local commit only.

### 2026-10-20 (A5c3b checkpoint-04 — finished after Codex's stop) — Grok

Codex's uncommitted checkpoint stayed. Claude's ruling (§11.21) applied: the alarm bridge is gone, and the audio module is the only owner of the alarm byte (note 68 §10.15). 105 new tests. Alarm-path mutations re-checked, including a new `$D082` sync, all caught and restored. Gates once, idle, from `game/`: typecheck/build clean, bundle `index-Dn4MlLpw.js` unchanged (`43dd8163…`), ROM **2892/2892**, no-ROM **2687 pass / 205 skip**. **A5c3f carry-over:** `BattleState`'s `wLowHealthAlarm` (`$D082`) and `wLowHealthAlarmDisabled` must delegate to the audio module or be removed. Stopped for Claude's check. Checkpoint-05 not started. Local commit only.

### 2026-10-20 (A5c3b checkpoint-04 - stopped on existing-test failure) - Codex

Implementation and104 new tests remain uncommitted; note68 section10.15 records the stop. Restored focused
check337/337;103/103 mutations caught/restored. Typecheck/build passed; bundle index-Dn4MlLpw.js unchanged.
ROM gate:2890 pass,1 failure in audio/low_health_alarm.test.ts:183: its source scan allows setLowHealthAlarm
calls only in audio/index.ts; the new battle_hud_state.ts bridge adds a caller. Existing tests unedited;
stopped immediately, no no-ROM gate, baseline unchanged. Await Claude's ruling; checkpoint-05 not started.

### 2026-10-20 (A5c3b checkpoint-03 checked) — Claude

Checkpoint-03 passes (note 68 §11.19).
- **What I checked:**
  - both status checks, row by row;
  - the animation and move constants;
  - the self-hit on both sides;
  - disobedience (badge caps with `<=`, the single SWAP, the unsigned nap, the ignore-text order, the alternate slot
    leaving `wPlayerMoveListIndex` alone);
  - the new WRAM addresses.

  No existing test was edited.
- **Gates**, one after another: build `index-Dn4MlLpw.js` (unchanged); ROM 2787/2787; no-ROM 2582 / 205 skip.
- **Mutations:** 8/8 of mine caught.
- **Next:** the checkpoint-04 brief, residual damage, the `UpdateHPBar2` Program and the HUD composition (§11.20,
  Codex).

Local commit only.

### 2026-10-20 (A5c3b checkpoint-03 — complete, awaiting check) — Codex

Both status paths and disobedience ported with explicit continuations, shared self-hit ports and committed text
(note 68 §10.14). Added 146 tests; 129/129 mutations caught/restored; existing tests unedited. Corrected a new
test's Array.at typecheck error, then the ordered gates passed: typecheck/build, ROM 2787/2787, no-ROM 2582 pass /
205 skip. Bundle index-Dn4MlLpw.js unchanged. One local commit only; stopped for Claude's check; checkpoint-04
not started.

### 2026-10-20 (A5c3b checkpoint-02 checked) — Claude

Checkpoint-02 passes (note 68 §11.17).
- **What I checked:** the used-move handlers, `GetMoveGrammar` (resolved against the move constants), `GetCurrentMove`,
  `ReloadMoveData`, the announce/PP sites, and the big-endian words (only the ruled test edit).
- **A probe** compared all 165 move records with the ROM's `Moves` table: 0 mismatches.
- **Gates**, one after another: typecheck clean; build `index-Dn4MlLpw.js` (unchanged); ROM 2641/2641; no-ROM
  2436 / 205 skip.
- **Mutations:** 6/6 of mine caught.
- **Next:** the checkpoint-03 brief, the status checks and disobedience (§11.18, Codex).

Local commit only.

### 2026-10-20 (A5c3b checkpoint-02 — complete, awaiting check) — Codex

Resumed after Claude ruled the wrong-directory run skipped, not a test failure. From game/: restored
focused check78/78, then final gates once in order: typecheck/build clean, ROM2641/2641, no-ROM2436 pass /
205 skip. 50 new tests;46/46 mutations caught/restored. Only the ruled existing alias case changed.
Bundle `index-Dn4MlLpw.js` and its SHA256 are unchanged. Note68 §10.13 contains the implementation,
old/new endian expectations, mutation evidence and gates. One local commit; never pushed.
**Stopped for Claude's check; checkpoint-03 not started.**

### 2026-10-20 (A5c3b checkpoint-02 — stopped before gates) — Codex

Prepared unused move-data/text modules and50 new tests; BE fix and the sole ruled alias-test edit pass
28/28 in isolation; correct combined focused run passed78/78. 46/46 mutations caught/restored.
The post-mutation check was mistakenly run from the repo root, bypassing game's Vitest/fetch setup:
`Invalid URL: pokemon.json`,78 tests skipped. Initially stopped; Claude subsequently ruled this a skipped
run, not a test failure, and re-ran correctly:78/78 pass. The completion entry above records resumed gates
and close-out. Note68 §10.13 contains the ruled expectation edits and mutation evidence.

### 2026-10-20 (O-43 answered) — the user, recorded by Claude

"yes to your recommendation" → DECISIONS #77. A5c3b checkpoint-05 ports the damage, hit and crit routines from the
ASM, and the audit verifies them. Next is still checkpoint-02 (Codex, note 68 §11.16). Local commit only.

### 2026-10-20 (A5c3b checkpoint-01 checked) — Claude

Codex's trace passes (note 68 §11.15). I re-read the menu gates, the speed tie, sleep, confusion, Bide, Toxic, the
crit text's wait, `PlayMoveAnimation`, disobedience and `GetCurrentMove` against the ASM.
- **The six questions are answered.** The Bide words and `wExpAmountGained` are big-endian. They were wrong since
  A5c3a checkpoint-03, my miss. Checkpoint-02 fixes them, with one ruled test edit.
- **Divide by 0:** the cartridge freezes. The port keeps the freeze as a never-ending serviced Program.
- **Invalid states** throw `BattleUnsupportedState`; glitch moves go to J2 (note 57).
- **The b1 / b2 split** (checkpoints 02–07) is approved.
- **O-43 is new, for the user:** port the damage, hit and crit routines from the ASM in A5c3b, or keep them for the
  audit. Checkpoint-05 waits for the answer.
- **Next:** the checkpoint-02 brief (§11.16, Codex).

Local commit only.

### 2026-10-20 (A5c3b checkpoint-01 — trace, awaiting check) — Codex

Traced the turn from pret `e89ead15` in note 68 §12, with numbered evidence in
`notes/68-a5c3b-checkpoint-01/`: both execution orders, statuses/disobedience, damage/text/PP, RNG/frame
ledgers, later-slice ports/fakes, oldamber comparison and the complete engine catalogue mapping.
Six questions for Claude include math/RNG scope, Bide byte order and unsupported move records; proposed
b1/b2 checkpoints 02–07 reuse the existing HP scheduler and PP ports. No code/tests changed; no gates.
Diff scope checked: only `notes/` and this STATUS. Local commit: `A5c3b checkpoint-01: trace the turn`.
**Stopped for Claude's check and plan ruling; checkpoint-02 not started.**

### 2026-10-20 (A5c3a checkpoint-05 checked; A5c3a complete) — Claude

Checkpoint-05 passes (note 68 §11.13), so **A5c3a is complete**.
- **What I checked:**
  - the host's three frame kinds;
  - the per-print `actors` / `asm` seam, with defaults unchanged and no leaking;
  - `$D11D` ending as the enemy's dex number (`palettes.asm:28–41`, `297–313`);
  - the bar-colour addresses (`wram.asm:1222–1228`);
  - no existing test edited.
- **Gates**, one after another:
  - typecheck clean;
  - build 160 modules, `index-Dn4MlLpw.js`, matching Codex's record and changed only by the live `textbox.ts`
    seam;
  - ROM 2591/2591;
  - no-ROM 2386 / 205 skip.
- **Mutations:** 4/4 of mine caught.
- **Next:** the A5c3b checkpoint-01 brief, a trace of the turn with no code (Codex), in §11.14. Its results become
  note 68 §12, A5c3b's plan.
- Local commit only.

### 2026-10-20 (A5c3a checkpoint-05 — awaiting check) — Codex

Added unused host, per-print runner options and the palette's `$D11D` write (note 68 §10.12). 27 new tests;
existing tests unedited, 36/36 mutations caught/restored. Fixed a new mock's initial typecheck error, then both
full idle gate rounds pass: typecheck/build clean, ROM **2591/2591**, no-ROM **2386 / 205 skip**. Final builds
hash identically; live TextBox seam changes the prior bundle, host excluded. Local commit only. Stop for Claude's
check to close A5c3a; A5c3b not started.

### 2026-10-20 (A5c3a checkpoint-04b checked) — Claude

Checkpoint-04b passes (note 68 §11.11). The trainer list and band loop, the type bypass and the dex views match the
ASM. Only §11.10's four test edits, plus setup. Gates, one after another: typecheck clean, build 160 modules
`index-ColW8QAX.js` (changed by the `trainer_ai.ts` dispatch export, same behaviour), ROM 2564/2564, no-ROM 2359 /
205 skip; 4/4 of my mutations caught. Trainer-AI audit line added to note 57. Checkpoint-05 brief in §11.12 (the
host owns no audio clock; the TextBox runner seam; `$D11D` after the palette). Local commit only.

### 2026-10-20 (A5c3a checkpoint-04b — awaiting check) — Codex

Fixed type bypasses, palette dex views, and trainer candidate-list/band sampling; removed the raw moves import.
43 new tests; exactly §11.10's four approved cases plus cache setup edited (old/new expectations in §10.11).
38/38 mutations caught/restored, including all four edited cases. Gates once, serially, idle: typecheck/build clean,
ROM **2564/2564**, no-ROM **2359 / 205 skip**. Local commit only; stop for Claude. Checkpoint-05 not started.

### 2026-10-20 (A5c3a checkpoint-04 checked) — Claude

Checkpoint-04 passes as briefed (note 68 §11.8): RNG, modified stats with the mod-0 ROM read, double/halve, the wild
bands and Metronome match the ASM. Three fixes first, as checkpoint-04b (§11.9):
- set-damage moves and Counter skip the type walk;
- the palette views must convert internal ids to dex numbers;
- the trainer path must use `AIEnemyTrainerChooseMoves`' list and the band loop (my §11.6 brief was wrong there).

Plus one cleanup: the `?raw` moves import. Gates, one after another: typecheck clean, build 160 modules
`index-D-cKR3ww.js`, ROM 2521/2521, no-ROM 2316 / 205 skip; 3/3 of my mutations caught. Audit line added to note 57.
Local commit only.

### 2026-10-20 (A5c3a checkpoint-04 — awaiting check) — Codex

Added unused RNG/stat/math/selection ports and real party type/move/species packing (note 68 §10.10). 110 new
no-ROM tests; all existing tests unedited. 104/104 mutations caught/restored, including last-row vs first/product.
One idle, sequential gate pass: typecheck/build clean (unchanged bundle), ROM **2521/2521**, no-ROM **2316 / 205 skip**.
Audit floor-to-zero gap logged in note 57. Local commit only. **Stop for Claude; checkpoint-05 not started.**

### 2026-10-20 (checkpoint-04 handoff) — Claude

Read the whole codebase at the user's request; baselines re-run (typecheck clean, ROM 2411/2411, no-ROM 2206 / 205
skip). Two findings into note 68 §11.7: `wDamageMultipliers` is the last matching `TypeEffects` row, not a product
(corrects the checkpoint-04 brief), and stat experience isn't modeled anywhere (O-42, for A5c3d). The user renamed
"CP" to "checkpoint-NN" and named Codex for checkpoint-04 (DECISIONS #76). Docs only. Local commit only.

### 2026-10-20 (session closed) — Claude

The user stopped for the day. Context files brought up to date: STATUS, CLAUDE.md *Where things stand*, PLAN (A5 row),
PROJECT (*State*), CONVENTIONS (CP2/CP3 marked checked). **Resume with A5c3a CP4:** Grok implements from note 68
§11.6 (paste-ready prompt in the previous Claude turn; the brief itself is complete). Then Claude checks CP4, and CP5
(the host and verification) closes A5c3a. Baselines: ROM 2411/2411, no-ROM 2206 / 205 skip. Local commits only.

### 2026-10-20 (A5c3a CP3 checked) — Claude

CP3 passes (note 68 §11.5). Loaders, penalties, badge boosts, write-backs and the `partySpecies` view match the ASM.
Zero A5c2 test edits: the fixtures are plain objects, and a new view test proves the one-byte `$D11D`. Gap carried
to CP4: `partySlotFromPokemon` packs zero types and zero moves. CP4 brief in §11.6. Gates, one after another:
typecheck clean, build 160 modules `index-D-cKR3ww.js`, ROM 2411/2411, no-ROM 2206 / 205 skip. Local commit only.

### 2026-10-20 (A5c3a CP3 — awaiting check) — Grok

Implemented note 68 §11.4 in `battle_state.ts` and `battle_loaders.ts` (detail in §10.9). One WRAM cell per address. A5c2's contexts are a view over it. Zero A5c2 test edits: `move_selection_menu.test.ts:237` still passes because that fixture is a plain object (`item_effects.asm:2802–2807` writes both names of `$D11D`; the new view test asserts `usingPPUp === maxPP`). 28 new tests. Gates once, sequential, idle: typecheck clean, build 160 modules `index-D-cKR3ww.js` (the new modules are not on the production graph), ROM **2411/2411** (138 files), no-ROM **2206 pass / 205 skip**. **CP3 awaits Claude's check; CP4 not started.** Local commit only.

### 2026-10-20 (A5c3a CP2 checked) — Claude

CP2 passes (note 68 §11.3). Handlers, `TX_LOW`, the 1-digit walk, `<USER>`/`<TARGET>` and `DoneText` match the ASM;
the two edited `text_runner.test.ts` assertions are accepted. The DoneText cursor change is live code but invisible
today: no committed program prints after a `<DONE>`/`<PROMPT>`. CP3 brief in §11.4 (moves the penalties and badge
boosts into CP3, because the loaders call them). Gates, one after another: typecheck clean, build 160 modules
`index-D-cKR3ww.js`, ROM 2383/2383, no-ROM 2178 / 205 skip. Local commit only.

### 2026-10-19 (A5c3a CP2 — awaiting check) — Grok

Implemented note 68 §11.2 in the text runner and printer (detail in §10.8). `TX_LOW`, 1-digit `TX_NUM`, `<USER>`/`<TARGET>` from `whoseTurn`, the `asm` registry (unregistered still returns `'asm'`), DoneText's cursor, and `MonsStatsRoseText` / `GainedText` / `WithExpAllText`. Two assertions in `text_runner.test.ts` were edited to match the ASM (the unsupported `low` case, and the FAR resume row `AD`). 29 new tests; the suite grew by 28. Gates once, sequential, idle: typecheck clean, build 160 modules `index-D-cKR3ww.js`, ROM **2383/2383** (137 files), no-ROM **2178 pass / 205 skip**. **CP2 awaits Claude's check; CP3 not started.** Local commit only.

### 2026-10-19 (A5c3a CP1 checked) — Claude

CP1 passes (note 68 §11.1). Re-read the cited ASM; every ✎ CP1 correction holds. One gap settled: `$D11D` is both
`wUsingPPUp` and `wMaxPP`, so `move_selection_menu.test.ts:237` pins a state the cartridge never has. Ruling: CP3's
one cell per address wins, and CP3 may fix only such alias assertions, each cited and listed. `curItem` stays a
string view until A5c3e. All seven open questions answered. CP2 brief in §11.2. Gates, one after another, idle:
typecheck clean, build 160 modules `index-Bax8aCF_.js`, ROM 2355/2355, no-ROM 2150 / 205 skip. Local commit only.

### 2026-10-19 (A5c3a CP1 — traced, awaiting check) — Grok

Traced A5c3a CP1 (note 68 §4.1 and §10.1–§10.7). No production code, tests or generated data. Evidence in
`notes/68-a5c3a-cp1/`. Gates twice, sequential, idle machine: typecheck clean, build clean (160 modules,
`index-Bax8aCF_.js` both rounds), ROM **2355/2355**, no-ROM **2150 pass / 205 skip**. **CP1 awaits Claude's
check; CP2 not started.** Local commit only.

### 2026-10-19 (O-41 answered) — the user, recorded by Claude

"yes to all, grok will implement" → DECISIONS #75: the six-sub-slice split, effects ported in A5c3c, catching in
A5c3e, Grok implements. **Next: Grok runs A5c3a CP1.** Local commit only.

### 2026-10-19 (A5c3 plan) — Claude

Wrote `notes/68-a5c3-plan.md` from `core.asm`'s routine map, `init_battle.asm`, `end_of_battle.asm`, upstream's
`battle.ts` / `effects.ts` / `main.ts`, and the reference implementations (`oldamber`'s C battle, `pkmn/engine`'s Gen 1
mechanics and bug catalogue, `gen1recomp`). Findings: A5c3 is about 27 CPs, not 5–6; upstream's effects embed
invented text, so porting `effects.asm` beats adapters; catching must come before A5f; `EndOfBattle` zeroes START's
cursor (note 67 corrected). No code changed. **Next: the user answers O-41.** Nothing pushed.

### 2026-10-19 (A5c2 CP5 checked; A5c2 complete) — Claude

Checked Codex's CP5 completion (`09a0b26`, note 67 §11.19). **Passes; A5c2 is complete.** Both fixes are as briefed;
typecheck clean, ROM **2355/2355**, no-ROM **2150 / 205 skip**. **Next: Claude writes A5c3's plan note.** Nothing
pushed.

### 2026-10-19 (A5c2 CP5 complete — awaiting check) — Codex

Fixed the refusal's frozen picture and CANCEL's recursive redisplay; six tests added,2/2 mutations caught/restored
(note67 §11.18). Gates twice sequentially with zero other test processes: typecheck/build clean, ROM **2355/2355**,
no-ROM **2150 pass /205 skip** both rounds. No timeout changes or recurrence; prior party/status and CP4 tests
unedited. Baselines/docs updated. **CP5 completion awaits Claude's check; A5c3 not started.** Local commit only;
nothing pushed.

### 2026-10-19 (A5c2 CP5 partial checked) — Claude

Checked Codex's CP5 partial (`2705b3f`, note 67 §11.17). **The two timeouts are load, not a regression:** my idle run
is **2349/2349**, and the two tests take 82 and 874 ms alone. The partial passes against the ASM, and the contact sheet
is right. **Two fixes before closing:** the refusal text's frozen picture, and CANCEL's tail jump. Then gates twice on
an idle machine (§12). **Next: Codex finishes CP5.** Nothing pushed.

### 2026-10-19 (A5c2 CP5 partial — stopped for check) — Codex

Added unused choose-only party hand-off, retained submenu, status reload/switch/quit tails;22 new tests and the
contact sheet; corrected CP4's cursor-byte test;13/13 mutations caught/restored (note67 §11.16). Archived four
old entries verbatim first (`4cadab0`). Typecheck/build pass; ROM **2347 pass /2 existing 5000ms timeouts** (Pewter
tripwire, text-program ASM macro oracle). Stopped under §5: no-ROM/round2 not run. Existing party/status tests
unedited. Frozen refusal-text/partial redraw limit recorded. **CP5 partial awaits Claude; A5c3 not started.**
Local commit only; nothing pushed.

### 2026-10-19 (A5c2 CP4 checked) — Claude

Checked Codex's CP4 (`a7ed94d`, note 67 §11.15). **Passes, with one test gap:** the RUN-type cursor-byte test picks
row 0, so its mutation survives (CP5 step 0). Re-ran ROM **2327/2327**, no-ROM **2122 / 205 skip**, and three more
mutations (caught). Wrote the CP5 brief (§12: the party hand-off, contact sheet, gates twice). **Next: Codex runs CP5.**
Nothing pushed.

### 2026-10-19 (A5c2 CP4 — awaiting check) — Codex

Added unused DisplayBattleMenu, bag and RUN, logical buffers/PrintText owner, ordered HUD palette/alarm handling
and ListMenu's default-off simulated path. Added 52 no-ROM tests; all existing tests unedited; 14/14 mutations
caught/restored (note67 §11.14). Gates once sequentially: typecheck/build clean, ROM **2327/2327**, no-ROM **2122
pass /205 skip**. No game entry-point, extractor or generated changes. **CP4 awaits Claude's check; CP5 not
started.** Local commit only; nothing pushed.

### 2026-10-19 (A5c2 CP3 checked) — Claude

Checked Codex's CP3 (`921adf3`, note 67 §11.13). **Passes.** Re-ran typecheck, ROM **2275/2275**, no-ROM **2070 / 205
skip**, and three mutations of my own (all caught). Checked `FormatMovesString`, `AddBonusPP`, `AnyMoveToSelect`, the
key order, the swap and `PlaceMenuCursor` against the ASM. `ListMenu`'s cursor now uses the shared, ASM-faithful
routine, with every old test passing. Wrote the CP4 brief (§12). **Next: Codex runs CP4.** Nothing pushed.

### 2026-10-19 (A5c2 CP3 — awaiting check) — Codex

Lifted TileSurface writers/cursors and the BattleScreen adapter first; step-0 ROM suite passed 2221/2221 with
every existing test unedited. Added the unused MoveSelectionMenu and context/ports, 54 move tests plus four
surface tests; 11/11 production mutations caught/restored (note 67 §11.12). Gates once, sequentially:
typecheck/build clean; ROM **2275/2275**; no-ROM **2070 pass /205 skip**. No main/battle/battle_ui, extractor or
generated changes. **CP3 awaits Claude's check; CP4 not started.** Local commit only; nothing pushed.

### 2026-10-19 (A5c2 CP2 checked) — Claude

Checked Codex's CP2 (`5e13116`, note 67 §11.11). **Passes.** Re-ran typecheck, ROM **2217/2217**, no-ROM **2012 / 205
skip**, and two mutations (both caught). Accepted one small runtime change: `run.json` now preloads with the other
sounds; nothing plays it. Wrote the CP3 brief (§12: `TileSurface`, then `MoveSelectionMenu`). **Next: Codex runs CP3.**
Nothing pushed.

### 2026-10-19 (A5c2 CP2 — awaiting check) — Codex

Added battle-bank RUN extraction/registration and its two generated files, the press-sound bank pin, and the
ROM-tested 27-entry type display table/reverse lookup (note 67 §11.10). All 895 prior generated files unchanged;
setup twice identical. Ten new tests; 6/6 mutations caught and restored. Gates once, sequentially: typecheck/build
clean; ROM **2217/2217**; no-ROM **2012 pass /205 skip**. No menu code, TYPE_NAMES/moves/chart changes or RUN
playback caller. **CP2 awaits Claude's check; CP3 not started.** Local commit only; nothing pushed.

### 2026-10-19 (A5c2 CP1 checked) — Claude

Checked Codex's CP1 (`f832354`, note 67 §11.9). **Passes.** Re-ran the ROM suite (**2207/2207**). Checked
`ManualTextScroll`'s sound wait, `AddBonusPP`, `TypeNames` and the identical press-sound copies against the ASM.
Answered the four questions: keep the shared C+22 opening (#73), an overlay layer for the battle party, RUN's overlap
→ V5, a ROM-tested 27-entry type-name table. Four backlog entries. Wrote the CP2 brief (§12). **Next: Codex runs CP2.**
Nothing pushed.

### 2026-10-19 (A5c2 CP1 — traced, awaiting check) — Codex

Traced all seven CP1 items in note 67 §11.1–§11.8; replaced §2's draft timing with tables and marked corrections
**✎ CP1**. Evidence in `notes/67-a5c2-cp1/`: BG phases, ROM sound/header/type checks and gate logs. Gates twice,
sequentially: typecheck/build clean; ROM **2207/2207**; no-ROM **2009 pass /198 skip**. An earlier interrupted ROM
run and its uncaptured failure cause are recorded in §11.8; both complete repeats passed with no code changes.
Four review questions for Claude (including PSYCHIC_TYPE's display mapping); no production, test or generated-data edits. **CP1 awaits Claude's check; CP2
not started.** Local commit only; nothing pushed.

### 2026-10-19 (O-40 answered) — the user, recorded by Claude

"yes to ur recommendations" → DECISIONS #74: A5c2 as note 67 plans it, `SFX_RUN` in CP2, `UseItem`'s battle bodies in
A5c3. Codex implements. **Next: Codex runs CP1.** Local commit only.

### 2026-10-19 (A5c2 plan) — Claude

Wrote `notes/67-a5c2-plan.md` from `core.asm` 2076–3085, `TryRunningFromBattle`, `HandleMenuInput_`, `DisplayListMenuID`,
the party-menu home routines and `InitBattleVariables`. Findings include: the battle menu's cursor byte is START's;
the move cursor jumps back to the last-used move after SELECT; the move menu reads every 6 frames; the bag hides the
menu box; upstream invents five texts and blocks items in trainer battles; `SFX_RUN` exists only in the battle bank.
No code changed. **Next: the user answers O-40; then CP1.** Nothing pushed.

### 2026-10-19 (session closed) — Claude

The user asked what the palette-timing finding means, then placed its fix in **V5** (DECISIONS #73): every CGB
palette command holds 2 frames before its Delay3, and today's screens advance 2 frames early. Updated the backlog
entry, PLAN's and the queue's V5 rows, and the engine docs (`context/ARCHITECTURE.md` → *Color*, module map;
`battle/ARCHITECTURE.md` → A5c1's modules). **Next session: Claude writes A5c2's plan note** (the battle's menus),
starting from note 66 §10.20's carry-overs. Gates as of A5c1 CP5: ROM **2207/2207**, no-ROM **2009 / 198 skip**.
No remote; nothing pushed.

### 2026-10-19 (A5c1 CP5 checked; A5c1 complete) — Claude

First, at the user's request, undid commands run in the wrong window: **removed the `origin` remote** (Hard rule #9;
nothing was pushed) and deleted `.git/filter-repo/`. `git filter-repo` had changed nothing: all 397 commits kept their
hashes, since none of its paths exist here. It also expired the reflog. Checked the ignored files: the ROM (SHA1
`cc7d0326…4a38e1`), `refs/` on their pinned branches, `pkmn-sprites/` and `node_modules` are intact.
Then checked Grok's CP5 (`585a243`, note 66 §10.20). **Passes; A5c1 is complete.** ROM **2207/2207**, typecheck clean,
alarm checked against the ASM, contact sheet checked (the diamond corners are Yellow's own border tiles). Backlog: SFX
on CHAN5 during the alarm. **Next: Claude writes A5c2's plan note.** Nothing pushed.

### 2026-10-19 (A5c1 CP5 — awaiting check) — Grok

Added the low-health alarm, the `wy` fast-path fallback, and the contact sheet (note 66 §10.19). The alarm runs
after the fade and before music, and returns immediately while bit 7 is clear. Nothing sets that bit. 8/8
mutations caught. Moved the oldest session entries (from 2026-10-18's "session closed" through A5d CP2) verbatim
to HISTORY. Gates twice: typecheck and build clean (159 modules, `index--OzXZl0W.js`); ROM **2207/2207**; no-ROM
**2009 pass / 198 skip**. **CP5 awaits Claude's check. A5c2 not started.** Local commit only.

### 2026-10-19 (A5c1 CP3b and CP4 checked) — Claude

I checked Grok's CP3b (`10b2f4e`) and CP4 (`76110c5`), note 66 §10.18. **Both pass.** Re-ran the ROM suite
(**2193/2193**) and typecheck. Checked the HUD order, alarm branches, enemy divide and the `DrawHPBar` sliver (`de` is
restored, so the colour sees the pre-sliver 0) against the ASM. One old renderer edge (a band crossing a non-aligned
`wy`) goes into CP5 step 0. Wrote the CP5 brief into §11. **Next: A5c1 CP5.** Nothing pushed.

### 2026-10-19 (A5c1 CP4 — awaiting check) — Grok

Added the battle HUD writers and the HP bar's decrease (note 66 §10.17). Both are unused by battle. 42 HUD
fixtures, the 16 HP traces, and every alarm branch. 17/17 mutations caught. Field medicine's tests were not
edited. Gates twice: typecheck and build clean (158 modules, `index-WnW_DSQ-.js`); ROM **2193/2193**; no-ROM
**1995 pass / 198 skip**. **CP3b (`10b2f4e`) and CP4 await Claude's check. CP5 not started.** Local commit only.

### 2026-10-19 (A5c1 CP3b — awaiting check) — Grok

Fixed the two CP3 defects (note 66 §10.16). Border glyphs map to $79–$7E, and `captureText` draws the border then
the inner 4×18. OBJ colours follow the current OBP. Species inputs are documented as dex numbers, and `bandStays`
tests `scxSplit === null`. 4/4 mutations caught. Gates once: typecheck and build clean (158 modules,
`index-DHc45_UK.js` unchanged); ROM **2170/2170**; no-ROM **1972 pass / 198 skip**. **CP3b awaits Claude's check.
CP4 is the next commit. CP5 not started.** Local commit only.

### 2026-10-19 (A5c1 CP3 checked) — Claude

I checked Grok's CP3 (`685c65d`, note 66 §10.15). **Passes, with two required fixes**, both reproduced with a throwaway
probe (deleted): `┌─┐│└┘` throw in `battleGlyphTile`, and `captureText` copies the TextBox buffer's blank border
over the box, so battle text couldn't show; OBJ palettes stay at the install-time OBP. Moved Grok's §10.14 back
into §10 order. Wrote CP3b + CP4 into §11. **Next: CP3b, then CP4.** Nothing pushed.

### 2026-10-19 (A5c1 CP3 — awaiting check) — Grok

Built `BattleScreen` and its pure renderer, unused (note 66 §10.14). No HUD writers and no `main`/`battle` wiring.
32×32 background, battle attribute map, eight OBJ palettes, `PAL_BLACK`, and the 2-hold plus 3-serviced palette step.
12 tests. 22/22 production mutations caught. Gates twice: typecheck/build clean (158 modules); ROM **2169/2169**;
no-ROM **1971 pass / 198 skip**. A cached frame was 0.48 ms. **CP3 awaits Claude's check. CP4 not started.** Local commit only.

### 2026-10-19 (A5c1 CP2 checked) — Claude

I checked Grok's CP2 finish (`a35be0c`, note 66 §10.13). **CP2 passes and is complete.** The census change is exactly
§10.12's; my ROM run is **2157/2157**; the eight entries moved to HISTORY are verbatim. Fixed CLAUDE.md's stale "160
ROM tests skip" (196). Wrote the CP3 brief into §11. **Next: A5c1 CP3** (`BattleScreen` and its renderer). Nothing
pushed.

### 2026-10-19 (A5c1 CP2 finished — awaiting check) — Grok

Finished CP2 as note 66 §10.12. The opcode census now includes `low`, and `ItemUseText00` is the only program that
contains it, with ops `far` `_ItemUseText001`, `low`, `far` `_ItemUseText002`. The runner and its unsupported-op
test are unchanged. Gates twice, one after another: typecheck and build clean (158 modules); ROM **2157/2157**;
no-ROM **1961 pass / 196 skip**. Moved the eight oldest session entries to HISTORY so this file stays under 40 KB.
**CP2 awaits Claude's final check. CP3 not started.** Local commit only.

### 2026-10-19 (A5c1 CP2 partial checked) — Claude

I checked Codex's CP2 partial (`447edd6`, note 66 §10.12). **Passes so far.** The op-and-address bindings, the per-row
cache and the frozen 633 old programs are right. The one ROM failure is a stale A5b4 census: `ItemUseText00` really has
`text_low`. Ruling: add `low` with a guard that only `ItemUseText00` has it; A5c3 must run TX_LOW. **Next: Codex
finishes CP2** (that change, gates twice, baseline). Nothing pushed.

### 2026-10-19 (A5c1 CP2 partial — stopped for check) — Codex

Added all 360 selected programs, 11 opcode-aware bindings, context-aware row caching and independent oracle/frozen
baseline guards (note 66 §10.11; evidence `notes/66-a5c1-cp2/`). Setup twice: only the JSON pair changes, all 633
old programs/pointers and 893 other assets preserved; all output identical between runs. Focused **39/39**,
mutations **24/24** caught/restored; typecheck/build clean. First ROM gate **2155 pass / 1 fail**: untouched
text_runner opcode census omits new `low`. Stopped under §5, leaving the assertion unchanged; no-ROM gates and
round 2 not run. **Claude checks the partial and census finding; CP2 not complete, CP3 not started.** Local commit only.

### 2026-10-19 (A5c1 CP1 checked) — Claude

I checked Codex's CP1 (`92032d3`, note 66 §10.10). **Passes.** Re-ran both trace scripts (368/368 streams match the
ROM); verified the new binding addresses, the HUD tile layout, `CenterMonName`, the status priority, the stat-text
choice, the alarm's 7-bit timer, and the palette command's interrupt-disabled copies. Answered §10.9's four questions
(`SET_PAL_BATTLE` = 2 held frames + Delay3 in our frame model). New backlog finding: **every CGB palette command
holds 2 more frames than the port models** (StatusScreen, party menu, …) and needs a small slice the user places.
Wrote the CP2 brief into §11. **Next: A5c1 CP2.** Nothing pushed.

### 2026-10-19 (A5c1 CP1 — traced, awaiting check) — Codex

Trace only, note 66 §10.1–§10.9; evidence in `notes/66-a5c1-cp1/`. All 368 selected text streams match source/ROM;
360 additions proposed (633→993), with the boxed-nickname binding, three row-cache conflicts and source fallthrough
recorded. Traced VRAM/layers, CGB attributes and blocked VBlanks, HUD cells, both HP-bar directions/types and the
seven-bit/31-update alarm; §2 corrections marked. Four review questions in §10.9. No production or generated-data
changes. Gates twice sequentially: typecheck/build clean, ROM **2124/2124**, no-ROM **1950 / 174 skip**.
**Stop for Claude's CP1 check; CP2 not started.** Local commit only; nothing pushed.

### 2026-10-19 (O-39 answered) — the user, recorded by Claude

"yes to all" → DECISIONS #72: A5c1 as note 66 plans it (five CPs, no runtime change), `IntroScreen` stays, text
extraction option a, Codex implements. **Next: Codex runs A5c1 CP1** (note 66 §11). Local commit only.

### 2026-10-19 (A5c1 plan) — Claude

Wrote `notes/66-a5c1-plan.md` from `core.asm`'s HUD routines, the battle text files, `SetPal_Battle`, the CGB
attribute maps and `low_health_alarm.asm`. Findings: on CGB the battle colours come from the ROM map
`BGMapAttributes_Battle` (the text box takes the player mon's palette); `wExpAmountGained` shares `wStringBuffer`'s
address, which the address-keyed bindings can't tell apart; about 400 new text programs. No code changed.
**Next: the user answers O-39; then Codex runs A5c1 CP1.** Nothing pushed.

### 2026-10-19 (stale docs fixed) — Claude

Read the context files, then at the user's request fixed stale lines: PROJECT's test counts (2123/2105 → 2124), the
pre-A5d transition text in `context/ARCHITECTURE.md`, `overworld/` and `battle/` ARCHITECTURE (the plural module is
gone; the file table now lists A5d's five modules), the Trainers row above, Bill's PC's heading, and a retired marker
in note 65 §1. Docs only; tests not rerun. **Next: Claude writes A5c1's plan note.** Nothing pushed.

### 2026-10-18 (session closed) — Claude

The user asked where the battle's SELECT move swap lands: **A5c2** (`MoveSelectionMenu`), live with A5c3's switch-over.
The facts are in note 57. Archived the seven intro-animation session entries to HISTORY (DECISIONS #61) and stopped the
5173 dev server. **Next session: Claude writes A5c1's plan note** (battle text data, `BattleScreen`, the HUD); the user
approves it, then Codex or Sonnet runs CP1. Gates: ROM **2124/2124**, no-ROM **1950 / 174 skip**. Nothing pushed.

### 2026-10-18 (A5d done; A/B keys swapped) — the user, recorded by Claude

The user play-tested A5d with sound: "everything works as intended". **A5d is done.** At their request, A is now the X
key and B the Z key (`input/input.ts`, DECISIONS #71); docs updated. **Next: A5c1's plan note.** Nothing pushed.

### 2026-10-18 (A5d CP5 checked) — Claude

I checked CP5 (note 65 §10.18). **Passes.** Codex's pending-song test passes. I viewed Sonnet's contact sheets for Route
1, the Forest shrink, the Lab's outward spiral and Pallet, and read all ten run summaries. The survivors, the frozen
sprites, the flash colours, the music (stop at E, song at E+1) and the black hold all match §10.5. The first battle
frames are white; that's upstream's intro (A5e). **Next: the user's play-test with sound (§6.4).** Nothing pushed.

### 2026-10-18 (A5d CP5 steps 3–5: the browser walk) — Claude Sonnet

Ran the walk on spare port 5191 (never 5173) with Playwright, one fresh browser context per attempt and a hand-written
`p151-s` save; observation only, no source edits. Ten transitions reached and checked: Route 1 DoubleCircle and Circle,
Forest wild HStripes and VStripes, Forest trainer Shrink and Split, Lab rival inward and outward spiral, Oak's Pikachu
(Pallet) and the old man's demo (both DoubleCircle). Black-from and tail ticks equal §10.5's +2; the flash BGP table is exact
with OBP0/OBP1 untouched; NPCs and Pikachu go at E+7 and only the player and the `hSpriteIndex` source stay; black
holds to the hand-off and never flashes back. Music: stop at E, `wildbattle`/`trainerbattle` at E+1, nothing after.
No page errors; one handled 404 per run on maps with no wild table (Lab, Pallet, Viridian), upstream baseline. Finding for
the play-test: the first battle frame is white (upstream's intro, A5e's job). Results in note 65 §10.17 part 2; scripts and
screenshots in `notes/65-a5d-cp5/` (five local commits, by group). Server stopped, contexts' storage cleared. **Next:
Claude's CP5 check, then the user's play-test with sound.** Nothing pushed.

### 2026-10-18 (A5d CP5 steps 1–2 done) — Codex

Added one real-main regression (`ecb2d38`): wild turn during a warp's door sound cancels the pending map song.
Removed only beginBattleEntry's cancellation to prove the test fails (routes1 fade requested), then restored
main.ts byte-for-byte. Final gates twice sequentially: typecheck/build clean, ROM **2124/2124**, no-ROM
**1950 pass /174 skip**. Test setup corrections and evidence in note 65 §10.17 (part 1); production unchanged.
Moved the three oldest session entries verbatim to HISTORY to keep STATUS below 40 KB.
**CP5 steps 1–2 done; the browser walk (steps 3–5) is next, by another agent.** Committed locally, never pushed.

### 2026-10-18 (A5d CP4 checked) — Claude

I checked Codex's CP4 (`ed9513a`, note 65 §10.16). **Passes.** Every battle start now runs stop → one frame → PM →
one frame → the chosen transition, holding black until the battle is ready. Re-ran the gates one at a time: ROM
**2123/2123**, no-ROM **1949 / 174 skip**. 2 of my 3 mutations were caught. The survivor is an untested old call
(dropping a warp's pending map song); CP5 adds that test. Logged a V3 backlog entry: `wGymLeaderNo` comes from the
trainer class, not the gym scripts. Wrote the CP5 brief into §11. **Next: A5d CP5.** Nothing pushed.

### 2026-10-18 (A5d CP4 — implemented, awaiting check) — Codex

Note 65 §10.15: ROM object counts first (`366e8a5`, generated diff exactly the JSON pair), then shared
E stop → E+1 PM → E+2 capture/prologue → choice/tail → black until Battle/demo readiness (`e717d38`).
All entries wired; explicit hidden/source slots and Oak aliases; raw sheets preloaded; old transitions retired.
+18 tests; **32/32** production mutations caught/restored (`notes/65-a5d-cp4/`). Sequential gates clean:
ROM **2123/2123** (123 files), no-ROM **1949/174**; build 158 modules, `index-C5g3zY9S.js`.
Existing test changes/reasons and timing evidence logged in §10.15. **Stop for Claude's CP4 check; no CP5 walk.**
Committed locally, never pushed.

### 2026-10-18 (A5d CP3 checked) — Claude

I checked Codex's CP3 (`09a59cf`, note 65 §10.14). **Passes.** Every frame program matches `battle_transitions.asm`
and the tail matches `core.asm`. I decoded the flash, circle and half-circle tables from the ROM myself; they equal the
constants. Re-ran the gates one at a time: ROM **2105/2105**, no-ROM **1932 / 173 skip**. 3 of my 4 mutations were
caught; the survivor is equivalent. CP4 carry-over: the survivor slot table needs each map's ROM object count, because
three maps drop hidden objects from the port's data. Wrote the CP4 brief into §11. **Next: A5d CP4.** Nothing pushed.

### 2026-10-18 (A5d CP3 — implemented, awaiting check) — Codex

Note 65 §10.13: screen and all eight transition frame programs, 8-frame prologue/9-frame tail, native map capture,
frozen raw OBJ renderer, ROM constants and all-map slot tripwires. +62 tests, **59/59** production mutations
caught/restored (`notes/65-a5d-cp3/`). Sequential typecheck/build clean; ROM **2105/2105**, no-ROM **1932/173**,
122 files. CP1's two pre-tail enable snapshots are accounted for explicitly; checked CP1 evidence unchanged.
Main, legacy transitions, extractors and generated assets unchanged; production bundle unchanged. Partial
`122bd04`, then completion commit. **Stop for Claude's CP3 check; CP4 not started.** Nothing pushed.

### 2026-10-18 (A5d CP3 — partial implementation) — Codex

CP3 only: TransitionScreen, literal frame routines, ROM constants/slot guards, native map capture and frozen
OBJ rendering. Typecheck clean; new suites pass **62/62** with ROM. Per-cell oracle covers all three inherited
portions; raster tests use committed Pallet art. CP1's pre-tail enable-flag logging seam is accounted for explicitly.
Main, legacy transitions, extractors and generated assets unchanged. Mutations/full gates and final §10.13 pending.

### 2026-10-18 (A5d CP2 checked) — Claude

I checked Codex's CP2 (`a27a3d3`, note 65 §10.12). **Passes.** Checked against the ASM: the data bytes, the choice table,
the level compare, `PlayBattleMusic`'s branches and the register writers. NPC `textId` equals the object slot on all 24
maps. `wNameBuffer` and `wStringBuffer` are separate, so the name rule holds. Re-ran the gates one at a time: ROM
**2043/2043**, no-ROM **1879 / 164 skip**. 3 of my 4 mutations were caught; the survivor is equivalent. Wrote the CP3
brief into §11 (ROM tables as constants with ROM tests, plus a slot tripwire). **Next: A5d CP3.** Nothing pushed.

### 2026-10-18 (A5d CP2 — implemented, awaiting check) — Codex

Note 65 §10.11: new dungeon/map-ID JSON pair, tile/preset-byte ROM guards, choice/level/name/OAM helpers,
sprite-index writers and the one-frame music facade. No battle wiring or CP3 work. +73 tests; typecheck/build
clean; sequential ROM **2043/2043**, no-ROM **1879 pass /164 skip** (119 files). **46/46** production mutations
caught/restored (`notes/65-a5d-cp2/`). Only two new generated files; all 893 old files unchanged, setup twice
byte-identical. Eleven exact-command cases gain only metadata; no assertion removed. Partial `6b1d8f1`, then
local completion commit. **Stop for Claude's CP2 check; CP3 not started.** Nothing pushed.

### 2026-10-18 (A5d CP2 — in progress) — Codex

CP2 only, note 65 §11 including the clarifications. First partial commit: new transition data/extraction,
choice/level/name/OAM helpers and audio-facade steps. Typecheck clean; the three new suites pass **56/56**
with ROM. Sprite-register writers are in progress; full gates and production mutations still pending.
No battle paths wired. Stop for Claude's check once CP2 is complete; never push.

### 2026-10-18 (docs sync, CP2 brief tightened) — Claude

Read the context files and code. Fixed stale lines: PROJECT's 1913 → 1970 test counts, ARCHITECTURE's "intro CP4 awaiting
check" and the SFX count (16 → 20). Added three clarifications to note 65 §11's CP2 brief: map IDs go in the new data file,
the `hSpriteIndex` writers are in scope, and the preset rival-name bytes are constants with a ROM test. **Next: A5d CP2.**
Docs only; nothing pushed.

### 2026-10-18 (repository orientation) — Codex

At the user's request, read the project instructions, live handoff, context and subsystem architecture documentation,
and reviewed the runtime entry points, data loading, overworld controller, existing transitions and test setup.
Read note 65's CP1 review and CP2 handoff. No implementation slice claimed; **A5d CP2 remains next**.
No code or generated data changed; tests not rerun for this reading-only session. Local documentation commit only.

### 2026-10-18 (planning session closed) — Claude

At the user's request: synced CLAUDE, PROJECT and PLAN to the A5 re-split (#70; A5d at CP2), wrote the CP2 handoff
and brief into note 65 §11, and stopped the 5173 dev server. **Next session: the user relays A5d CP2 to Codex or Sonnet;
Claude checks it.** Nothing pushed.

### 2026-10-18 (A5d CP1 checked) — Claude

I checked Sonnet's A5d CP1 (`a223d7b`, note 65 §10). **Passes.** Verified: C4 (`ReadTrainer` runs before the
transition, last level wins); C1 (Oak's `hTextID` = 1 = his slot); C3. I re-derived both spirals with my own transcriptions:
19 writes past `wTileMap` and 19 unpainted cells outward; inward 359 writes, (9,8) missed, 153 ticks. Decided §10.9's
three questions: the rival-byte rule (an approximation until the J2 naming audit), track `hSpriteIndex`, hold black.
Removed a committed `.pyc` and `err.txt`. **Next: A5d CP2.** Nothing pushed.

### 2026-10-18 (A5d CP1 — trace only) — Claude Sonnet

CP1 only; note 65 §10.1–10.9 plus `notes/65-a5d-cp1/` (a model of `battle_transitions.asm`, `frame_tables.txt`, `ticks_p0.txt`).
Totals confirmed exactly: DoubleCircle 102, Circle 132, HStripes 60, VStripes 54, Shrink 64, Split 64, inward spiral 153, outward 120;
prologue 8, tail 9, `PlayBattleMusic` = stop at E, song at E+1, transition entered E+2. Corrections to §6.1 (C1–C10, marked ✎ there):
- the OAM survivor is the sprite at `hSpriteIndex` (so Oak and the old man stay in their scripted wild-type battles; a walked wild
  step keeps the player only; OAM has 10 blocks); trainer `wCurEnemyLevel` is the **last** party member's;
- Oak's Pikachu walks `CompareLevels` to `wRivalName`+6 and reads `wCurMapConnections` (12): **DoubleCircle** for preset names, Circle
  only for a ≤ 5-letter custom name with zero leftover bytes (**Claude's call**);
- the outward spiral overshoots 19 cells into row 18 and leaves 19 screen cells unpainted; only Viridian Forest is a dungeon (IDs 51);
  the tile is 16 × $FF; no existing test pins any of this (§7's rows are empty).
Gates, run one after another: typecheck clean; ROM **1970/1970**; no-ROM **1810 pass / 160 skip** — unchanged. Local commits
(`A5d CP1 (partial)` ×2, then this one); nothing pushed. **CP1 awaits Claude's check; CP2 not started.**

### 2026-10-18 (O-38 answered) — the user, recorded by Claude

"yes to all" → DECISIONS #70: A5d first, then A5c1–A5c3, A5e, A5f; the battle as a frame program on a `BattleScreen`;
the mechanics audit after V5, before Phase B; the small sub-animation player; Codex implements. **Next: Codex runs A5d
CP1.** Local commit only.

### 2026-10-18 (A5c–A5f plan) — Claude

At the user's request, wrote `notes/65-a5c-a5f-plan.md` from `core.asm`, `battle_transitions.asm`, `init_battle*.asm`,
`play_battle_music.asm`, the palette packets and the battle texts. The four slices are much bigger than note 21's 6–8
sessions: six sub-slices, about 28 CPs. None of the battle texts are extracted. Battle needs per-block CGB palettes;
`PrintText` in battle is the home routine A5b already ported. Proposed design: the battle as a frame program on a
`BattleScreen`, flow from `core.asm`, math behind ASM-named ports. Proposed order: A5d first, planned in detail.
- **Transitions:** all 8 transitions and the 3-bit choice.
- **The screen they run on:** the overworld tilemap in thirds, with a BGP-only flash (sprites keep their colours).
- **The sprite clear:** NPCs and Pikachu cleared, the trainer kept; a 256-iteration wild-battle quirk.
- **The music:** `PlayBattleMusic`'s one-frame gap.
**O-38 open.** Docs only; nothing pushed.

### 2026-10-18 (intro animation done) — the user, recorded by Claude

The user play-tested with sound: "everything checks perfectly". They asked whether the ~2.4 s of silence between the
intro music fading and Pallet Town could be ~0.5 s shorter. I explained it is the cartridge's: the control-10
fade-to-stop at R+24, then the 40-frame hold, then the room's DF(10) fading silence for 88 updates (note 63 §10.6).
The user: "let's keep it then". **The intro animation is done.** Context files updated. Next: A5c–A5f, planned by
Claude. Nothing pushed.

### 2026-10-18 (intro animation CP5 checked) — Claude

I checked Codex's CP5 (`a1bb38c`, note 64 §10.16). **Passes.** I viewed the screenshots: the red-ink silhouette (CGB
MEWMON shade 2), mirrored Pikachu on the window, the torn frame, the shrink wipe, little Red, the white hold, the room.
The audio trace matches (Routes2 at E2, `shrink` at R, the fade at R+24 / 88 updates, the room's DF at R+166). Zero
console errors or failed requests. **Next: the user's play-test with sound (§6).** Nothing pushed.

### 2026-10-18 (intro animation CP5 — verification) — Codex

Both sequential gate rounds clean: typecheck/build, ROM **1970/1970**, no-ROM **1810 pass /160 skip**; no timeout.
Browser5187: real NEW GAME → NO, YELLOW/BLUE and custom Ab/Ab; all16 requested canvas moments captured and reviewed.
Actual audio: Routes2 after20, shrink atR, fadeR24/88 updates, roomDF R166 after white40; loads ready byR127.
No page/console errors or failed requests (219 responses/path); FPS toast/debug panel exercised. Evidence/scripts
in `notes/64-intro-cp5/`, detail in note64 §10.16. Both stores cleared, browser closed, server stopped/no5187
listener. No game/data/static/test edits. **CP5 awaits Claude's check before user's sound-on play-test.**
Committed locally; never pushed.

### 2026-10-18 (intro animation CP4 checked) — Claude

I checked Codex's CP4 (`7aab141`, note 64 §10.14). **Passes.** The frame program follows the ASM call for call:
`MovePicLeft` 16, custom return 13, preset tail 31, the shrink tail and little Red at R+51. `main.ts` adds the
20-frame entry and 40-frame white exit. No old test was dropped. Re-ran the gates one at a time: ROM **1970/1970**,
no-ROM **1810 / 160 skip**. My 3 timing mutations were all caught. **Next: Codex runs CP5** (the browser walk), then
the user's play-test. Nothing pushed.

### 2026-10-18 (intro animation CP4 — speech and main) — Codex

OakSpeech now runs the CP1 frame program on CP3's screen model. Main holds the menu 20 frames, then the speech owns
Routes2/shrink/control10; done R126, white40, today's room load/music entry R166 (waits white if late). Menu snapshot
preserves E3's clear thirds; cached MEWMON border/OBJ art avoids frame-time loading. Both name-path frame tables,
all three custom-return phases and actual main dispatch tested; all 17 existing Oak tests migrated with reasons.
+12 no-ROM cases; **46/46** production mutations caught/restored. Sequential gates clean: ROM **1970/1970**,
no-ROM **1810 pass /160 skip**, 115 files, no timeout. Detail/migrations/mutations in note 64 §10.14. No generated
changes or browser walk; facing stays down. **CP4 awaits Claude's check; CP5 not started.** Committed locally;
never pushed.

### 2026-10-18 (intro animation CP3 checked) — Claude

I checked Codex's CP3 (`67288c4`, note 64 §10.12). **Passes.** The slides match `OakSpeechSlidePicCommon` byte for byte,
the copy batches and flag restore match `CopyVideoData`, there is one shared BG portion, and Pikachu is mirrored once.
Re-ran the gates one at a time: ROM **1958/1958**, no-ROM **1798 / 160 skip**. My 3 extra mutations were all caught.
CP4 carry-overs are in §10.13: `vblank` as the only tick, nothing unshaded drawn before the pass, little Red one DMA
behind. **Next: Codex runs CP4.** Nothing pushed.

### 2026-10-18 (intro animation CP3 — screen model) — Codex

CP3 only: separate intro tilemap with numeric picture slots, literal slides and the single shared TextBox BG
phase; exact palette pass, WX clipping and Pikachu's mirrored preparation. Choice/API, tests and 26/26 production
mutations recorded in note 64 §10.12. +41 no-ROM tests. Sequential gates: typecheck/build clean, ROM **1958/1958**,
no-ROM **1798 pass /160 skip** (114 files). OakSpeech, main.ts and generated assets unchanged. **CP3 awaits
Claude's check; CP4 not started.** Committed locally; nothing pushed.

### 2026-10-18 (intro animation CP2 checked) — Claude

I checked Codex's CP2 (`5c1edda`, note 64 §10.10). **Passes.** `shrink.json` matches `shrink_1.asm`, and the generated
diff is exactly its two files. Re-ran the gates one at a time: ROM **1917/1917**, no-ROM **1757 / 160 skip**,
typecheck clean. My ID mutation failed 2 tests. Fixed the stale 521 → 524 PNG count in CLAUDE/ARCHITECTURE.
**Next: Codex runs CP3.** Nothing pushed.

### 2026-10-18 (intro animation CP2 — SFX_SHRINK data) — Codex

CP2 only: bank-$02 shrink header `$41d4`, ID `$9c`, extraction/preload registrations, 4 new tests. Setup adds only
`data/audio/sfx/shrink.json` and its static mirror; all 891 existing asset files hash-identical. 9/9 production
mutations caught and restored. Gates ran sequentially: typecheck/build clean, ROM **1917/1917**, no-ROM **1757 pass /
160 skip** (111 files). Details and carry-overs in note 64 §10.10. **CP2 awaits Claude's check; CP3 not started.**
Committed locally; nothing pushed.

### 2026-10-18 (intro animation CP1 checked) — Claude

I checked Codex's CP1 (`149a369`, note 64 §10). **Passes, no required fix.** I re-derived the frame arithmetic
(T1 = 95 … X2 = R + 166), every BGP/OBP byte, the window and slide frames, the shrink wipe and little Red's first render
(R+51). I also checked the shrink header (02:41d4, ID $9c) and Routes2 (02:42cd, $EF) in the symbols branch, MEWMON's CGB
colours, and the facing (`UpdatePlayerSprite` → up). The facing went to the backlog. CP2 carry-overs are in §10.9.
Process note: the gates timed out when run concurrently, so run them sequentially. **Next: Codex runs CP2.** Nothing pushed.

### 2026-10-18 (intro animation CP1 — trace only) — Codex

CP1 only, DECISIONS #69: note 64 §10 records the source-derived E1–X2 tables for preset/preset and custom/custom,
all wait costs, BG portions, palette/window writes, slide tears and real-art checks, shrink wipes/OAM and audio.
Custom return: logical border/pic IDs +13, glyph +16; scanout follows the inherited third. Little Red first R+51;
audio fade completes R+112. Room faces up on cartridge versus down in port, reported only. Typecheck clean;
ROM **1913/1913**, no-ROM **1756 pass /157 skip**, unchanged tests/settings. Initial concurrent-suite runs timed out;
sequential reruns passed (detail in §10.8). Only note 64 and STATUS changed. **CP1 awaits Claude's check; CP2 not
started.** Committed locally; nothing pushed.

### 2026-10-18 (O-37 answered) — the user, recorded by Claude

"yes to 1", "yes to 2 decision a", and Codex "implements, and you test" → DECISIONS #69. The intro slice runs as note 64
plans it. The opening and title screen get their own slice after V5. **Next: Codex runs CP1** (trace only). Local commit only.

### 2026-10-18 (intro-animation plan) — Claude

At the user's request, wrote `notes/64-intro-animation-plan.md` from `oak_speech.asm`, `oak_speech2.asm` and the fade, pic
and VBlank routines. Nearly every step differs today:
- the fades are BGP steps: a silhouette fade-in of 6 × 10, white fades of 3 × 8;
- Pikachu and Red slide in on the window (`rWX` 119 → 7);
- the name slides are tile copies with a one-frame BG-thirds tear;
- each pic load is a 7-frame VRAM copy, which makes the shrink a column wipe;
- after the shrink the music fades and the little overworld Red stands for 50 frames before the last fade;
- `SFX_SHRINK` needs extracting, and Pikachu sits at window (56, 48).

A5b6's custom-name anchor is probably 7 frames short (§2.6; CP1 checks). Backlog: the unported opening/title, and the
shade model's other users. **O-37 open**; Codex runs CP1 after it. Docs only; nothing pushed.



### 2026-10-18 (stale lines) — Claude

At the user's request: PLAN's sequencing note now says done through the map-music fade-out. Codex's `c12a732` had
already fixed STATUS's phase line and PROJECT's counts. Re-ran the ROM suite: **1913/1913** (the first, cold run timed
out once in `text_programs.test.ts` at 5 s; it passes alone in 256 ms and on the re-run). Docs only; nothing pushed.

### 2026-10-18 (context and codebase study) — Codex

Read the entry point, live handoff, project, roadmap, conventions, architecture, relevant decisions and backlog;
checked the latest map-music acceptance against the runtime and notes. Confirmed 24 maps, branch `master`, no remote,
and an initially clean tree at `0c40f42`. Re-ran typecheck and the ROM-backed suite: **1913/1913 across 111 files**.
Corrected stale context summaries only; no gameplay changes or slice claimed. **Next remains Claude's intro-animation
plan (#51).** Committed locally; nothing pushed.

### 2026-10-18 (context update, day closed) — Claude

At the user's request: CLAUDE, PROJECT and PLAN mark the map-music fade-out done; V2-era session entries archived to HISTORY (DECISIONS #61). **Next session: Claude plans the intro animation (#51).** Nothing pushed.

### 2026-10-18 (map-music done) — the user, recorded by Claude

CP4 (`a75ef25`) accepted on its gates and browser trace; the user play-tested: "all passess". **The map-music fade-out is done.** Next: the intro animation (#51). Nothing pushed.

### 2026-10-18 (map-music CP4 — #68 and verification) — Claude Sonnet

Built DECISIONS #68: `handleWarpLoad` sets `pendingWarpMusic`; `gameTick` makes the request (six passes, then DF) once
`isSoundFinished()`; any later music start or the blackout supersedes it; the screen fade is untouched. New
`main_door_audio.test.ts` drives main's real door path on the real audio engines: `go_inside` (20 updates) and
`go_outside` (40) play in full before the fade's ID clear, and the song arrives 88 updates after the request. Four
existing `main.test.ts` cases take one `gameTick` after their warp (reasons in §10.15). 6/6 production mutations caught (my
first sweep missed one; test added). Gates twice: typecheck/build clean, ROM **1913/1913**, no-ROM **1756 pass / 157 skip**.
Muted browser walk on port 5191 (never 5173; save cleared, server stopped): a door out (`go_outside` in full, then the fade,
then the song) and in (`go_inside`), a same-music door (no change), a connection, a won and a fled battle, no sound during
a fade, CONTINUE, the Pallet walk (MuseumGuy across the Lab door, then Oak's Lab music), a blackout, the healing machine and
StatusScreen all behaved as the cartridge does. Route 2 → Pewter itself was not reachable from the debug spots (Viridian →
Route 1 walked instead). Details and the trace table are in note 63 §10.15. Committed locally, never pushed. **Stop for
Claude's CP4 check; then the user's play-test.**

### 2026-10-18 (O-36 answered) — the user, recorded by Claude

"i choose a" → DECISIONS #68: the warp's map-music request waits until the door sound has finished, keeping the
cartridge's audible order. The warp's own timing goes to a backlog warp-timing slice. **Next: CP4.** Local commit only.

### 2026-10-18 (map-music CP3 checked) — Claude

I checked Sonnet's map-music CP3 (`c36928c`, note 63 §10.12). **Passes**, with one decision for the user (**O-36**).
The wiring follows note 63 §10: loaders, connections, battle and evolution returns, the blackout's two requests,
CONTINUE without the menu stop, the flags, and Pallet's MuseumGuy carried into the Lab. The existing-test edits only add
mock entries, plus one assertion flipped to the cartridge's drop rule. Re-ran typecheck and ROM **1910/1910**; my
mutation (no `NO_MAP_MUSIC` skip) failed 1. O-36: the port's short warp clips the door sound when the music changes;
I recommend requesting the fade after the door sound ends. **Next: the user answers O-36, then CP4.** Nothing pushed.

### 2026-10-18 (map-music CP3 — wiring) — Claude Sonnet

CP3 only (note 63 §10.12). One shared `PlaySound` in `audio/index.ts` over the real engines with a real
`determineAudioFunction`; the facade's `playMusic`/`playSFX`/`stopMusic` are PM/PS/SA, with new PN (`playMusicNew`), DM,
the nurse restoration, DF, `updateMusic6Times` and `stopAllSounds`. `AudioFade`'s standalone shims are gone (they now
live only in the engine-test rig); `BIT_NO_AUDIO_FADE_OUT` (StatusScreen) and `BIT_NO_MAP_MUSIC` are real flags in
`audio/audio_flags.ts`. `main.ts`: six passes + DF at warps, CONTINUE, NEW GAME and every battle return (after-battle
reason through the whole evolution queue and the catch demo); DF only at connections; the blackout waits out
`StopMusic(8)`, calls `StopAllSounds`, requests the departed map's song, then the destination's; CONTINUE no longer stops
the title music. The Pallet escort plays MuseumGuy and sets the bit; the Lab clears it and restores. `cancelDrum` checked
on Routes3: it only frees channel 8. +34 tests; **36/36** production mutations caught (my first sweep missed nine, which
I closed). Existing-test changes, each with its reason, are in §10.12. Typecheck and build clean; ROM **1910/1910**,
no-ROM **1753 pass / 157 skip**; no generated data. **Disclosed departure: the port's 8-frame warp cuts a door sound**
(§10.12 item 1), which the play-test will hear. Committed locally, never pushed. **Stop for Claude's CP3 check; CP4 not
started.**

### 2026-10-18 (map-music CP2 checked) — Claude

I checked map-music CP2 (`374d8c4`: Codex implemented, Sonnet finished the handoff; note 63 §10.10). **Passes, no
required fix.** `play_sound.ts` matches `home/audio.asm`, `fade_audio.asm` and `init.asm` branch for branch (SFX
dropped during a fade; reload from control; PlayMusic cancels; the bank compare; completion → SA, bank restore,
PN). Re-ran typecheck and ROM **1876/1876**; my mutation (no SFX drop) failed 2. Carry into CP3: one shared PlaySound
over the real engines, retiring `AudioFade`'s standalone shims, a real `determineAudioFunction`, and the drum check.
**Next: CP3.** Nothing pushed.

### 2026-10-18 (map-music CP2 handoff finished) — Claude

Codex stopped before committing CP2; I finished the handoff and changed no code. Reviewed the uncommitted tree against
note 63 §4 CP2 and `home/audio.asm`, `home/fade_audio.asm`, `home/init.asm`: every item is covered, no existing test is
edited, and there is no `main.ts` or `index.ts` wiring. Re-ran the gates: typecheck and build clean, ROM **1876/1876**,
no-ROM **1719 pass / 157 skip**, matching Codex's logs. Wrote note 63 §10.10 (file by file, the tests, all 44
mutations, the gates). CP2 is done and awaiting Claude's check. Three carry-overs for CP3 are in §10.10, chiefly that
`AudioFade` is still built standalone, so the running game doesn't use the new entries until CP3 shares one
`PlaySound`. Committed locally, never pushed. **Stop for Claude's CP2 check; CP3 not started.**

### 2026-10-18 (map-music CP2 — audio state) — Codex

Pure PlaySound state owns numeric IDs/banks and the fade queue; AudioFade delegates its tick. Distinct PM/PS/PN/
PW/SA/DM/DF, source-checked 49-track/19-SFX table, ID-only SFX clear and six music/SFX passes without fade ticks.
23 new real-rig/identity tests; all 54 existing audio tests unchanged. **44/44** actual one-line production
mutations caught/restored (note 63 §10.10). Typecheck/build clean; ROM **1876/1876**, no-ROM **1719 pass / 157 skip**;
no timeout or generated changes. index.ts/main.ts and caller routing untouched; CP3 wiring remains pending.
Committed locally, never pushed. **Stop for Claude's CP2 check.**

### 2026-10-18 (map-music CP1 checked) — Claude

I checked Codex's CP1 (`f0072f9`, note 63 §10). **Passes; its corrections stand.** The big one: an ordinary SFX leaves
`wNewSoundID` = 0, so during a fade it is **dropped**, not queued. My plan's "silent-music glitch" was a misreading
(note 63 and DECISIONS #67 corrected). The blackout first requests the departed map's song (`StopAllSounds` zeroes
last; `PrepareForSpecialWarp` skips the music fields). The census covers 85 requests and 10 map-music callers. Carry
into CP2: numeric IDs/banks for the reload-from-control case, distinct entry kinds, `UpdateMusic6Times` without a fade
tick. Backlog: UI-beep and evolution-sound gaps. **Next: Codex runs CP2.** Nothing pushed.

### 2026-10-18 (map-music fade-out CP1 — trace) — Codex

Docs only; note 63 §10 covers all seven CP1 items and audits every §2 claim. Census: 85 music/SFX/stop
request expressions + 10 updateMapMusic callers. audio_rig confirms fade 10/8 at 88/72, six Audio1-only passes
do not tick the fade, door SFX end at 20/40. Corrected the plan: ordinary PlaySound SFX leave new ID=0 and
are ignored during a fade, so the claimed bump-silence glitch does not follow from this ASM. Blackout resets
last=0 and requests the departed song before loading the destination header; Mom/nurse/healing jingle use direct
entries. Traced evolution, Lab loss, CONTINUE, real NEW GAME, and the exact Pallet/Lab command points.
Typecheck/build clean; unchanged ROM **1853/1853**, no-ROM **1696 pass / 157 skip**; no timeout. No source/data/test
edits, extraction or browser. Local commit only; nothing pushed. **Stop for Claude's CP1 check; CP2 not started.**

### 2026-10-17 (O-35 answered) — the user, recorded by Claude

The user approved note 63 §9: "yes to 1 and 2, and to 3 it's gonna be Codex" → DECISIONS #67. The full fade-out with
the PlaySound-during-fade rules (incl. the silent-music glitch) and the Pallet/Lab music fix; Codex implements.
**Next: Codex runs CP1** (trace only). Local commit only.

### 2026-10-17 (map-music fade-out plan) — Claude

At the user's request, wrote `notes/63-map-music-fade-plan.md` from the ASM. It covers
`PlayDefaultMusicFadeOutCurrent`'s rules: fade 10 → the new song at update 88, or 8 → 72 after a battle; a same song is
a no-op. Its callers are warps (`LoadMapData`, with `UpdateMusic6Times`), connections, battle returns, the blackout and
CONTINUE. Found: during a fade, `PlayMusic` cancels it, but a plain `PlaySound` SFX replaces the queued song, so the
new music never starts (the Gen 1 silent-music glitch). The Pallet walk should play the "follow me" theme into the lab
(`BIT_NO_MAP_MUSIC`); ours doesn't. Backlog adds the bike/surf music and RIVAL3's flag. **Next: the user answers O-35.**
Docs only; nothing pushed.

### 2026-10-17 (V2c play-test → V2 done) — the user, recorded by Claude

The user play-tested note 62 §6. They asked whether one talk waking Pikachu is intended (yes: emotion 26 ends with
CHECKPEWTERCENTER = `EnablePikachuFollowingPlayer`), then said "this slice passes". **V2c is done, and with it V2:**
Pewter City, its buildings, both guides, Jigglypuff and the sleeping Pikachu. Milestones 5/36. Context updated
(CLAUDE, PROJECT, PLAN, STATUS). **Next: the map-music fade-out (#63)**, planned by Claude first. Nothing pushed.

### 2026-10-17 (V2c CP5 checked) — Claude

I checked Codex's V2c CP5 (`a4d5b07`, note 62 §10.12). **Passes.** Docs only. Gates twice (1853/1853, 1696/157); the
muted 5198 walk covered every §4 CP5 case, and the save was cleared with 5173 untouched. I looked at screenshots 023 (the
song box), 028 (the nurse refusing), 029 (no Pikachu icon), 036 (ZZZ over Pikachu) and 039 (the waking portrait).
**Next: the user play-tests V2c** (note 62 §6). Nothing pushed.

### 2026-10-17 (V2c CP5 — verification and docs) — Codex

No code changes. Typecheck/build passed **twice**; ROM **1853/1853 twice**, no-ROM **1696 pass / 157 skip twice**
(four workers; no known text-program timeout). Muted browser walk on **5198** passed song/17 writes/auto-close,
frozen Pikachu/B collision, nurse refusal, party icon/cancel, Bill's deposit, talk wake/portrait/saved facing,
door wake, debug-panel PAR staying awake, and Viridian's wandering Youngsters. Note 62 §10.12 records results,
method, limits and screenshot index. Spare-origin save cleared; own browser/server stopped; no 5173 or ROM
requests. Docs committed locally; nothing pushed. **Stop for Claude's CP5 check, then the user's §6 play-test.**

### 2026-10-17 (V2c CP4 checked) — Claude

I checked Codex's V2c CP4 (`b3c0648`, note 62 §10.10). **Passes, no required fix.** Emotion 26 runs in the ASM's order:
no turn, the 61-frame ZZZ bubble with updates off, border, portrait 26, SHOWMAPVIEW + Delay3, the wake and facing
write, then a close that restores the saved facing. The party menu cancels the sleeping starter in START, SWITCH and
field medicine (not battle) and draws no icon for it; the Flute tripwire is in place. Tests drive main's real dispatch.
Re-ran typecheck and ROM **1853/1853**; my mutation (no facing restore at close) failed 3. **Next: V2c CP5**, then the
user's play-test. Nothing pushed.

### 2026-10-17 (V2c CP4 - waking and party menu) - Codex

Implemented emotion 26's map/flag priority, frozen ZZZ bubble, exact portrait, SHOWMAPVIEW/Delay3, wake and
saved-facing close; sleeping starter party selection (including SWITCH) now prints/cancels and has no icon.
Real main talk/menu/medicine paths, the Flute tripwire and committed ZZZ rendering are covered; 34/34 one-line
production mutations caught/restored (note 62 section 10.10). Typecheck/build clean; ROM **1853/1853** (+17),
no-ROM **1696 pass / 157 skip**. Default ROM hit the known text-program timeout; it passed alone 7/7, then the
full ROM suite passed with four workers. Committed locally; nothing pushed. **Stop for Claude's CP4 check;
CP5/browser verification not started.**

### 2026-10-17 (V2c CP3 revision checked) — Claude

I re-checked Codex's CP3 revision (`8fcc482`, note 62 §10.8). **Passes.** The Jigglypuff box closes with no A/B wait
(my mutation back failed 6 tests). The nurse branch checks map + flag. The wake and no-wake tests now drive main's
real paths (new game, CONTINUE, the door, blackout, the connection). The song is pinned frame by frame, and the asleep
follower, the B-held block and Bill's deposit are tested. Re-ran typecheck and ROM **1836/1836**. One non-blocking
structural note (N-1 in §10.9). **Next: V2c CP4.** Nothing pushed.

### 2026-10-17 (V2c CP3 revision F-1…F-7) — Codex

Revised Sonnet's `d2e69d1` only: Jigglypuff closes with Hold/A-release only; the dedicated nurse condition
checks Pewter + flag; hide/return commands now respect the heal path's follow checks. Replaced simulated clears
with real main paths and added executed nurse, exact song-timeline, frozen follower, B-collision and real main
Bill's deposit tests. **23/23** one-line production mutations caught/restored (note 62 §10.8).
Typecheck/build **clean**; ROM **1836/1836**, no-ROM **1679 pass / 157 skip** (baseline 1827/1827, net +9).
Both suites passed first final run; the known text-program timeout did not recur. Committed locally; nothing
pushed. **Stop for Claude's CP3 re-check. CP4 not started.**

### 2026-10-17 (V2c CP3 revision reassigned) — the user, recorded by Claude

The user gives the V2c CP3 revision (note 62 §10.7, F-1…F-7) to **Codex** instead of Sonnet: "let me give it to codex
instead". This changes who implements this revision only; DECISIONS #66's plan is unchanged. Local commit only.

### 2026-10-17 (V2c CP3 checked: needs fixes) — Claude

I checked Sonnet's V2c CP3 (`d2e69d1`, note 62 §10.6). **Needs fixes before CP4** (note 62 §10.7):
- **F-1:** the Jigglypuff box waits for A/B. The cartridge's no-wait flag closes it on A's release only (`outerWait:false`).
- **F-2:** the nurse's asleep branch must test map + flag, not "starter alive".
- **F-3…F-6:** several tests only call the functions they claim to test (the warp, CONTINUE, blackout and connection
  clears; the heal-path skips). The Jigglypuff timeline and the readers' tests are missing.
- **F-7:** no real production-mutation list.

The flag module, the frozen update, collision and the spin loop are right. Gates: typecheck clean, ROM 1827/1827 (the
known timeout passes alone). **Next: Sonnet fixes F-1…F-7**, then Claude re-checks. Nothing pushed.

### 2026-10-17 (V2c CP3 — state and song) — Claude Sonnet

V2c CP3 (note 62 §3.1–§3.3, §4 CP3), following §10.3's F-1. New `pikachu/pikachu_following.ts`:
`isPikachuFollowingDisabled` / `disablePikachuFollowing` / `enablePikachuFollowing`, module-level, not saved.
Wired into: `pikachu_follower.ts` (extracted `func_fc76a`; disabled guards in `updateSprite` and `facePlayer`;
`fontLoadedUpdate` calls `func_fc76a`); `overworld/player.ts:332` (`false` → real flag); `main.ts`
(`enablePikachuFollowing` in `handleWarpLoad` only, not `handleBlackoutWarp` — F-1; also `loadSavedGame`,
`startNewGame`; `isPikachuFollowingDisabled` wired at Bill's PC callback). New `story/pewter_pokecenter.ts`:
`registerTextHandler('PewterPokecenter', 3, …)` with `jigglypuffSpin` command (spin loop, both-channels-dead
exit, 17 writes). `story/pokecenter.ts`: Pewter sleeping branch (`ifStarterPikachu following:false →
LooksContentText`, replaces rest of script); three heal-path sites → `following:true`. `script/types.ts`: 
`following?: boolean` on `ifStarterPikachu`; new `jigglypuffSpin`. `script/script_controller.ts`:
`scriptJigglypuffSpin` state, full `jigglypuffSpin` case, updated `ifStarterPikachu` case.
`overworld/overworld_controller.ts` imports the handler. Tests: `pikachu_following.test.ts` (8), 
`pewter_pokecenter.test.ts` (5), extended `pokecenter.test.ts` (4 branch tests), census exclusion removed.
ROM **1827/1827** (+18), no-ROM **1670/157** (+18); typecheck and build clean. Committed locally, nothing pushed.
**Stop for Claude's CP3 check; CP4 not started.**

### 2026-10-17 (V2c CP2 checked) — Claude

I checked Sonnet's V2c CP2 (`d38de78`, note 62 §10.4). **Passes, no required fix.** The four addresses match pret's sym;
both portrait graphics are 25 tiles (400 bytes); the ZZZ emote is 16×16 like the shock emote. Re-ran typecheck (clean),
ROM **1809/1809**, and setup a third time: the tree was unchanged. **Next: Sonnet runs V2c CP3** (note 62 §3.1–§3.3,
with §10.3's F-1). Nothing pushed.

### 2026-10-17 (V2c CP1 checked) — Claude

I checked Sonnet's V2c CP1 (`29c3dab`, note 62 §10). **Passes, one correction (F-1).** Confirmed the 17 writes and the
S+408 exit, `Func_fc82e`, the party menu's check order and the facing restore. I closed the open `$40` item:
`GetSpriteImageBaseOffset` gives Jigglypuff base 5, so its image is `$40|facing`. F-1: a blackout or after-battle map
load must **not** wake Pikachu (`LoadMapData` skips the schedule then); item 3 said otherwise and is corrected.
**Next: Sonnet runs V2c CP2** (data). Nothing pushed.

### 2026-10-17 (V2c CP2 — data) — Claude Sonnet

Added three new graphics (e7b83, e7d13 from bank 39; zzz emote from bank 10) and `PartyMenuText_12cc`
(with `_SleepingPikachuText1` far child) — all addresses from pret's sym file, no byte search. Three
new pixel-equality tests against refs/pokeyellow. Setup ran twice; only `text_programs.json` modified,
three PNGs newly untracked. ROM **1809/1809** (+3), no-ROM **1652/157** (+3 skip); typecheck and build
clean. Committed locally, nothing pushed. Stop for Claude's CP2 check; CP3 not started.

### 2026-10-17 (V2c CP1 — trace) — Claude Sonnet

Ran the full CP1 trace from note 62 §4. Re-measured Jigglypuff's song on `audio_rig` (CHAN2=392, CHAN1=397, both dead by
update 397 — matches note 60). Confirmed `$40` image base and wSprite03 from `PewterPokecenter.asm` objects +
`map_sprite_sets.json`. Traced all 11 readers of the following-disabled flag against ASM and engine; two gaps in
`pikachu_follower.ts` (no following-disabled guard in `updateSprite` and `facePlayer`). Wake points: `performWarpLoad`
and `loadSavedGame` both need `enablePikachuFollowing()` in CP3; `performMapConnection` correct (no call). Emotion 26:
ANIM_SCRIPTS and EMOTION_MOVEMENTS need CP2/CP4 additions; exit phase (SHOWMAPVIEW + CHECKPEWTERCENTER + facing restore)
needed in CP4; net: Pikachu keeps its asleep facing. Party-menu sleeping check fires before swap check — both A-press and
SWITCH target cancelled. Starter-status conditions confirmed. Full results in note 62 §10. Docs only, no code/data/test
changes. No-ROM **1652 pass / 154 skip** (baseline). Typecheck clean. Committed locally, nothing pushed.
**Stop for Claude's CP1 check; CP2 not started.**

### 2026-10-17 (O-34 answered) — the user, recorded by Claude

The user approved note 62 §9 ("yes") → DECISIONS #66: V2c as planned with Claude Sonnet implementing, emotion 26's
ZZZ bubble and exit now (amends #39), the party menu's two sleeping-Pikachu rules now. **Next: Sonnet runs V2c CP1**
(trace only). Local commit only.

### 2026-10-17 (V2c plan) — Claude

At the user's request ("plan the next slice, V2c"; Claude Sonnet will implement), wrote `notes/62-v2c-plan.md` from the
ASM. It replaces note 60 §7:
- `PewterJigglypuff`'s timeline (17 image writes, the channel poll);
- every reader of the following flag (`wPikachuOverworldStateFlags` bit 1) reachable in Pewter's Pokécenter;
- emotion 26 (ZZZ bubble, portrait 26 = e50af/e7b83/e7d13, SHOWMAPVIEW, CHECKPEWTERCENTER);
- when it wakes (every warp's `LoadMapData` and CONTINUE; the flag can stay unsaved).

New readers: the party menu's "There isn't any response..." and the missing icon. Correction: Pikachu doesn't visibly
turn when it wakes (`CloseTextDisplay` restores its facing). Five CPs. Backlog adds the Poké Flute (D) and the Fan
Club / Bill's house checks. **Next: the user answers O-34.** Docs only; nothing pushed.

### 2026-10-17 (V2b play-test → V2b done) — the user, recorded by Claude

The user play-tested note 61 §6: "all works perfect as tested on the browser". **V2b is done:** the museum and gym
guides walk the player as the cartridge's simulated joypad does, the east road is closed before BEAT_BROCK, the walk-offs
and resets match, and the Youngster turns at random until a reload. Context updated (CLAUDE, PROJECT, PLAN, STATUS).
**Next: V2c** (Jigglypuff and the sleeping Pikachu, note 60 §7), starting with its CP1 trace. Nothing pushed.

### 2026-10-17 (V2b CP4 checked) — Claude

Codex wrote CP4 (note 61 §10.19–§10.21) but hit its usage limit before committing; I reviewed the docs-only diff and
committed it (`d4aa2ed`). **Passes:** two unchanged gate rounds (1806/1806, 1652/154); the muted 5197 walk covered all
nine approaches, museum YES, walk-offs, the Youngster's random turns and DOWN after reload, Pikachu, the east block,
and Viridian/Forest NPCs. I looked at screenshots 008, 009, 051 and 099 myself. **Next: the user play-tests V2b** (note
61 §6). Nothing pushed.

### 2026-10-17 (V2b CP4 — verification/docs) — Codex

Two unchanged rounds: typecheck/build clean, ROM **1806/1806**, no-ROM **1652 pass / 154 skip**, no timeout.
Muted 5197 browser walk passed every museum/gym/east approach, walk-off/return, random turns/reload DOWN,
Pikachu and east-block checks; Viridian/Forest NPC glance done. Note 61 §10.19–§10.21 records results and 117-shot
index. Save cleared, browser/servers closed, 5173 untouched. Docs only, local commit, never pushed.
**Stop for Claude's CP4 check**, then user's §6 play-test; no next slice started.

### 2026-10-17 (V2b CP3 checked) — Claude

I checked Codex's V2b CP3 (`1d5fcea`, note 61 §10.15–§10.17). **Passes, no required fix.** Re-ran typecheck (clean) and
ROM **1806/1806** (104 files). Read `story/pewter_city.ts` against `scripts/PewterCity.asm` state by state: the default
resets before the east check, `'controls'` mask, both handlers' branches, the two-frame continuation (extra update on
the east path only), museum live UP / 6 frames / image UP, gym image LEFT with RIGHT restored at close, wait-only
music, `$40` as `screenDx -16`, the walk-off options, HIDE and RESET. The nine-variant test runs the real controller
on the committed map. My mutation (east-only update dropped) failed 8 tests. Notes in §10.18. **Next: Codex runs
V2b CP4**, then the user play-tests. Nothing pushed.

### 2026-10-17 (V2b CP3 — Pewter story wiring) — Codex

Implemented `story/pewter_city.ts`: default museum resets/east check, :3/:5 handlers, both native escorts/end
displays and HIDE/RESET; wired `runMapScript` and removed the two census exclusions. CP2 engine unchanged.
28 new tests cover every planned CP3 item, all nine real-controller flows and the BEAT_BROCK/Route3 tripwire;
35 production mutations caught/restored byte-for-byte. Typecheck/build clean; ROM **1806/1806**,
no-ROM **1652 pass / 154 skip**, serial gates with no timeout. Note 61 §10.15–§10.17 has the evidence/list.
No data/extractor/setup/browser work. Committed locally, nothing pushed. **Stop for Claude's CP3 check; do not
start CP4.** N-2's other-map wanderer browser glance remains CP4.

### 2026-10-17 (V2b CP2 checked) — Claude

I checked Codex's V2b CP2 (`4cebf3f`, note 61 §10.11–§10.13). **Passes, no required fix.** Re-ran typecheck (clean) and
ROM **1778/1778** (102 files). Read every production diff against the ASM: `SimulatedJoypad` (reversed read, index-0
collision), the PAD/NPC_MOVEMENT encodings, the frozen in-step map position, the ready + standing recompute,
`MoveSprite`'s opt-in STAY/NONE, `PassClock.reset` lining up with the two-frame `overworldLoop`, ShowObject's real
update. My own two mutations (collision flag, recompute guard) were caught. `vitest.config.ts` only exposes two
bindings; no limit loosened. Removed the checkpoint row Codex added to *Completed* (milestones only). Notes N-1/N-2
in §10.14. **Next: Codex runs V2b CP3.** Nothing pushed.

### 2026-10-17 (V2b CP2 — engine) — Codex

Implemented note 61 §3.1–§3.4 and CP1 carry-overs, engine only: raw simulated input/player pass, frozen NPC map
position and native exit options, controller commands, facing/image and SFX/opening handoffs, new input mask,
explicit two-frame continuations and RESET's ordinary same-pass input. Note 61 §10.11–§10.13 has the evidence.
55 new tests in six new files; **every existing test file unchanged**. All **31** temporary production mutations
caught and restored byte-for-byte. Typecheck/build clean; ROM **1778/1778**, no-ROM **1624 pass / 154 skip**;
serial gates, no timeout. No story/data/extractor changes, setup, browser run or push. Committed locally.
**Stop for Claude's CP2 check. CP3 has not started.**

### 2026-10-17 (V2b CP1 checked) — Claude

I checked Codex's V2b CP1 (`efb0fbb`, note 61 §10). **Passes, no required fix.** Verified its corrections against the
ASM and engine: HideObject/ShowObject end in `jp UpdateSprites`; the east-triggered close returns into the same
`JoypadOverworld` (an extra `UpdateSprites` at T); the PassClock keeps parity across script → overworld
(`main.ts:1134`), so the escort handoff needs an explicit two-frame continuation. Counts 185/329 and end positions
agree with my simulation. Backlog: today's `hideObject` callers skip HideObject's sprite update → J2. §10.10 lists
what CP2/CP3 must carry. **Next: Codex runs V2b CP2** (engine only). Docs only; nothing pushed.

### 2026-10-17 (V2b CP1 — trace) — Codex

Checked note 61 §2 against pret and the unchanged engine; §10 records all seven CP1 items. Engine step models
confirm all nine 185/329-pass routes, endpoints and no path hazards. Corrections include the east-only close-return
update, HideObject/ShowObject's full updates, initial-close pass-clock parity, and the idle-prefix/guide spacing.
The fixed Youngster is essential to the east-edge reachability proof; the `$40` ready/resting distinction holds.
Typecheck clean; no-ROM **1570/153**. First concurrent ROM run hit the existing text-source 5 s timeout (1722/1);
full unchanged rerun alone **1723/1723**. No code/data/test edits, setup or browser run. Docs committed locally.
**Stop for Claude's check; CP2 has not started.** Nothing pushed.

### 2026-10-17 (O-33 answered) — the user, recorded by Claude

The user approved note 61 §9 ("yes tp a;;", i.e. yes to all) → DECISIONS #65: V2b as planned, `MoveSprite`'s byte
reset for Pewter's walks only, the post-BEAT_BROCK east edge left to V3. **Next: Codex runs V2b CP1** (trace only, no
code; note 61 §4 → results in §10). Local commit only.

### 2026-10-17 (V2b plan) — Claude

At the user's request ("plan the next slice, Codex will implement"), wrote `notes/61-v2b-plan.md` from the Pewter ASM.
It replaces note 60 §6 and corrects three readings:
- **The east edge is closed by the four triggers.** A reachability search from every Route 2 entrance finds nothing
  east of x 37 without them. The south-east corner from my CP4 check is walled off; CP4 reached it off-map (backlog
  entry corrected).
- **The `$40` placement lasts at most one pass:** `InitializeSpriteScreenPosition` re-derives it.
- **`MoveSprite` resets the Youngster** to STAY/NONE until the map reloads.

A scratch simulation gives 185/329 passes for all nine variants. Backlog adds three J2 items. Earlier today: two
docs-only drift fixes (`12b73b4`, `2cc552d`). **Next: the user answers O-33; then Codex runs V2b CP1.** Docs only;
nothing pushed.

### 2026-10-17 (V2a play-test → V2a done) — the user, recorded by Claude

The user play-tested note 60 §10 for V2a: "all passes". **V2a is done:** Pewter City, its Pokécenter, Mart and two
houses, the Route 2 connection, the Mart lists from the ROM, the no-auto-text-box set, the PARLYZ HEAL name fix.
Context updated (CLAUDE, PROJECT, PLAN, STATUS). Session closed for the day. **Next session: V2b CP1** (trace only;
include the Pewter east-edge `CheckMapConnections` item). Nothing pushed.

### 2026-10-17 (V2a CP4 checked) — Claude

I checked Sonnet's V2a CP4 (`f089341`, note 60 §16). **Passes.** Re-ran ROM **1723/1723** after my fix below. Looked at the
crossing (gray PEWTER palette) and the Mart list screenshots. The list showed **`PARALYZE HEAL`, overflowing the box**,
a pre-existing bug (Viridian Mart and the bag too, plus `OAKS PARCEL`): those runtime ids differ from pret's
`PARLYZ_HEAL`/`OAKs_PARCEL`, which key `item_names.json`. **Fixed** with a two-entry alias in `getItemName` and a test
that every runtime item id resolves to a ROM name (alias removed → fails); no id or save change. No-ROM **1570/153**.
Findings: the nurse's saved first-visit bit → J2 (as logged). Pewter's east edge: the SE corner is reachable without
the east triggers, so V2b CP1 now traces the cartridge's `CheckMapConnections` there (no stopgap). **Next: the user
play-tests V2a (note 60 §10).** Nothing pushed.

### 2026-10-17 (V2a CP4 — verification) — Sonnet 5.5, standing in for Sol

Gates twice: typecheck/build clean, ROM **1722/1722**, no-ROM **1569/153**, no timeout; tree clean throughout. Muted browser walk on port
5207 (never 5173): Forest north gate → Route 2 → Pewter (the `cities1` fetch only on crossing, PEWTER palette), every talker and
sign, both Super Nerd answers, nurse heal (the machine, with a real party: ball + eight flashes in Pewter; blackout point =
Pewter's door warp), bench guy, PC, Mart (seven items and prices, a purchase, START with **no early box**: first change ≈+22 ticks),
both houses incl. the Nidoran line, SAVE → reload → CONTINUE, Museum/Gym doors fail gracefully. **Two findings, not fixed:**
the player **does not stop at Pewter's east edge** (border block `$0a` is walkable; no Route 3 until V4), and the nurse's
first-use text reappears after CONTINUE (`BIT_USED_POKECENTER` isn't saved). Both are in the backlog; note 60 §16 has the table,
the screenshot index and the browser-testing traps. Evidence in `%TEMP%/pkmn-v2a-cp4/`. Docs only. **Stop for Claude's check.**
Local commit only, nothing pushed.

### 2026-10-16 (V2a CP3 checked) — Claude

I checked Sonnet's V2a CP3 (`3ae8a88`, standing in for Sol). **Passes, no required fix.** Re-ran typecheck (clean) and
ROM **1722/1722**. Read the diff: the tables match `songs.asm` and the plan; `pewterSuperNerdText` is YES → ThatsRight
(`cp $0`); `text/auto_text_box.ts` holds {OaksLab, PewterMart} and is applied at the entry points (handlers/TX_SCRIPT
via `applyMapAutoTextBox`, plain/printText NPCs, Lab free-move, `displayOpen`'s default, START's early border).
`applyMapAutoTextBox` forces the first `displayOpen` to false on those maps, which is the cartridge's rule for every
DisplayTextID there; no Lab or Pewter Mart handler opens with an explicit `true` (the only one is Viridian City's,
an auto-box map). START's new test keeps labels at +20 and the first read at +23. **Next: CP4** (gates twice, muted
browser walk, docs), then the user's V2a play-test. Nothing pushed.

### 2026-10-16 (V2a CP3 — runtime wiring) — Sonnet 5.5, standing in for Sol

Read the ASM first (PewterMart/OaksLab scripts, `PewterCitySuperNerd2Text`, songs.asm). Five Pewter maps wired in
`main.ts` (City outdoor; music per songs.asm), all `PEWTER`, six debug warps. `PewterCity:4` Super Nerd handler
(YES → ThatsRight, NO → ImSprayingRepel), census exclusion removed. New `text/auto_text_box.ts` ({OaksLab,
PewterMart}) replaces the Lab name check for plain/printText NPCs, handlers, TX_SCRIPT (`buildMartScript`), Lab
free-move and START's early border (+20/+23 kept); explicit `true` (bookshelves) untouched. A first design that
made `displayTextID` default to the map broke Lab shelves and was reverted. Guides and Jigglypuff still silent.
+19 tests, 3 mutations caught. Typecheck/build clean, ROM **1722/1722**, no-ROM **1569/153** (96 files). Note 60 §15.
No browser run. **Stop for Claude's check; CP4 has not started.** Local commit only, nothing pushed.

### 2026-10-16 (V2a CP2 checked) — Claude

I checked Sol's V2a CP2 (`e7f2902`, `50f6f90`). **Passes, no required fix.** Re-ran typecheck (clean), ROM **1703/1703**,
and `npm run setup` again: tree unchanged. Read the extractor diff: `readMartItems` reads both pointer tables, resolves
home-bank pointers, checks $FE, the count against the $FF terminator and every item id, and maps $0f to
`PARALYZE_HEAL`; the hard-coded Viridian list is gone and its extracted list is unchanged. Test diffs only add Pewter
rows/counts (24 maps, 182 JSON, census 38, bench check 9, Nidoran's exact FAR + asm guard) plus new extraction tests
with malformed-`script_mart` rejections; the Pewter tripwire is re-keyed to Jigglypuff's registration as planned.
The approved `map_sprite_sets.json` rows only add the five maps. Note for CP3: the census exclusion
`PewterCity:4` ("V2a CP3 Super Nerd handler") must go when that handler lands. **Next: Sol runs V2a CP3.** Nothing pushed.

### 2026-10-16 (V2a CP2 completed after scope approval) — Codex/Sol

The user approved the two generated sprite-set files and four omitted fixture updates. Added only
Pewter rows/counts and count labels/comments; every old assertion retained. Note 60 §14 records each
cartridge reason before those edits; §8 includes all four files. All 888 setup outputs match byte for
byte; 872 prior files unchanged. Final ROM **1703/1703**, no-ROM **1550 pass/153 skip** (95 files),
typecheck/build clean; no final timeout. Earlier unchanged text-source timeout/rerun recorded in §13.8.
CLAUDE/CONVENTIONS baselines updated. Completes WIP `e7f2902`; no runtime wiring or browser check.
**Stop for the user's/Claude's check. CP3 has not started.** Committed locally; nothing pushed.

### 2026-10-16 (V2a CP2 — implementation; scope answers pending) — Codex/Sol

Five maps/text tables, 54 sym-checked programs, parent/hidden-event rows and ROM-derived Mart stock
implemented; Viridian stock bytes unchanged. Setup twice: **888 files identical** (182 JSON per tree).
No runtime wiring. Note 60 §13.8 records two extra generated sprite-set files and four stale fixture
counts/lists outside the user's allowlists; approval was requested, not assumed. Only §8's five test
files edited so far. Typecheck/build clean; ROM **1698 pass/5 fail**, then unchanged timeout rerun
**7/7**; no-ROM **1546 pass/4 fail/153 skip**. The remaining four failures are those omitted fixtures.
**CP2 not complete; await the user's scope answers, then finish gates/commit before Claude's check.**
Authorized changes saved in a local WIP commit; the two extra generated sprite-set files remain
uncommitted pending the user's answer. No omitted fixture was edited. Nothing pushed.

### 2026-10-16 (V2a CP1 checked) — Claude

I checked Sol's V2a CP1 (`0971786`, note 60 §13). **Passes, no required fix.** Verified against the ROM and source:
both clerks' bytes (`00:233b` `FE 05 04 14 0B 0F 0C FF`, `00:2343` `FE 07 04 14 1D 0B 0C 0E 0F FF`); `printTextWrapper`
already matches the inline `call PrintText` form, so my planned extractor rule is unneeded; Nidoran starts with
TX_FAR while Viridian's Spearow starts with `text_asm`, so its call is `text` and the census grows by 8 (City 3/4/5,
Pokécenter 1/3/4/6, Mart 1) to 38; `$0f` needs the `PARALYZE_HEAL` alias; START must take the map's no-auto-box
default. All four corrections are already folded into §2–§8. Docs only. **Next: Sol runs V2a CP2.** Nothing pushed.

### 2026-10-16 (V2a CP1 — trace) — Codex/Sol

Checked pret ASM/symbols and ROM: five text tables, 27 new root/FAR pairs, all calls, both Mart byte
streams, connection offsets, four door spawn states, empty Pokécenter slot 10, and Mart/START openings.
Note 60 §13 records the trace and corrections: inline PrintText already supported (no old kind changes);
Nidoran is text + ASM, so future handler/script census **38**; $0f needs runtime **PARALYZE_HEAL**;
no-auto-box must cover START, whose initial border is unconditional today. Viridian's mapped stock
equals today's exactly. Gates: ROM **1687/1687**, no-ROM **1550/137** (95 files), typecheck/build clean;
no timeout. Docs only; no code/data/test changes or setup/browser run. **Stop for Claude's check;
CP2 has not started.** Local commit only, nothing pushed.

### 2026-10-16 (O-32 answered) — the user, recorded by Claude

The user approved note 60 §12 ("yes pls split it and yes to codex ompelmenting") → DECISIONS #64: V2 runs as
V2a → V2b → V2c, each with its own CPs and play-test; Sol implements, Claude checks each CP. **Next: Sol runs V2a
CP1 (trace only, no code).** Local commit only.

### 2026-10-16 (V2 plan) — Claude

At the user's request ("please update all context files then ultrathink and plan the next slice"):
- **Context sweep** (`1468cc3`): the 19 session entries before the healing-machine plan moved verbatim to HISTORY
  (DECISIONS #61; STATUS ~40 → ~28 KB). The machine is marked done in PLAN, note 59, the backlog and the story doc.
  ARCHITECTURE's module map now has `fade_audio`, `healing_machine`, `loadSpriteMapped`/`obpMapping` and
  `StatusScreenSession`, which replaces the stale `StatsScreen`.
- **V2 plan:** wrote `notes/60-v2-plan.md` from the Pewter ASM.
  - The Pokécenter, Mart and houses are byte-identical layouts to Viridian's, and Pewter Mart's prices already match.
  - I simulated the guides' nine start variants from the ASM lists (reversed consumption, `PewterGuys`' overwrite):
    each ends with the player one tile behind, at museum (14,8) and gym (11,18).
  - Measured the Jigglypuff song on `audio_rig`: CHAN2 ends at update 392, CHAN1 at 397, so the spin runs 17 times.
  - Found that Jigglypuff disables Pikachu's following, which the engine has no state for (V2c).
  - Three findings went to the backlog (the Youngster's unterminated table → V3; connection music fades → #63's
    slice; `wTownVisitedFlag` → Fly).

**Next: the user answers O-32.** No code changed; the throwaway rig test was deleted. Local commit only.

### 2026-10-16 (healing-machine CP4 checked; slice closed) — Claude

I checked Sol's CP4 (`ca6d38a`, note 59 §15): Markdown only, no runtime/test/data change. Re-ran typecheck (clean)
and ROM **1687/1687**. Looked at the evidence in `%TEMP%/pkmn-healing-cp4/`: the six-ball frame at J and J+10
differ in 90 pixels, all inside the machine (X 43–52, Y 18–39), so the $c8/$e0 swap is real, not a dim; J+170
also differs at the nurse, who turns back down in the return tick (`Func_6ebb`). The audio trace matches CP1's
anchors (NR50 steps H+6…H+36, $77 and ball 1 at H+41, jingle at J, map music at J+168). **Passes.** With the
user's play-test ("it all works well") the **healing-machine slice is closed**: Done table, CLAUDE, PROJECT
updated; queue renumbered. **Next: Claude plans V2 (Pewter).** Nothing pushed.

### 2026-10-16 (healing-machine CP4 verification) — Codex/Sol

After Claude's CP3 check `6029992`: all four gates **twice**, ROM **1687/1687**, no-ROM
**1550 pass / 137 skip** (95 files), typecheck/build clean; no timeout or test edit.
Muted Chromium on **5194**, Viridian nurse with parties **1 and 6**: screenshots through **J+170**,
fade restored **$77 at update 40**, one SFX per ball, real jingle and map restart; normal browser
clocks matched too. No page/asset errors, ROM requests or save writes. **The user already play-tested
the machine in the browser and reports it all works well.** Evidence/helpers outside the repo;
note 59 §15 has details. Audio/story ARCHITECTURE and CONVENTIONS updated; unchanged CLAUDE baseline.
Docs only; oldest three STATUS entries archived verbatim in `1a6a616`. **Stop for Claude's final
check; the slice remains open for Claude to close.** Local commit only, nothing pushed.

### 2026-10-16 (healing-machine CP3 checked) — Claude

I checked Sol's CP3 (`0529e66`, note 59 §14). **Passes, no required fix.** Re-ran typecheck (clean), ROM
**1687/1687** (95 files), no-ROM **1550/137**. Walked `HealingMachineSession.frame()` tick by tick against
`healing_machine.asm`: monitor write H+1 / drawn H+2; balls + SFX at H+41+30(k−1); jingle and first XOR at
J; seven more XORs at J+10…J+70, loop out at J+80 with $e0; CHAN1 poll (`.waitLoop2` reads
`wChannelSoundIDs`, so CHAN1, not the playing latch); tail 32 → done J+168; OAM kept at J+168/J+169, gone
J+170. Saved OBP1 $e0 matches `FadePal4`. Seven OAM positions/flips match §3.4; `obpMapping` gives
$e0 → 0,0,2,3 and $c8 → 0,2,0,3. Audio ticks before the script in `gameTick`, so fade-done and ball 1
share a tick. The nurse order (machine → UpdateSprites → HealParty → map music, one tick) matches
`pokecenter.asm:51–61`; the held-A path no longer syncs the joypad. My own mutations, beyond Sol's 11:
first XOR skipped at J (2 fail), fade control 3 (5), no ball SFX (2), OBP1 not restored (1), nurse without
`updateSprites` (1); all restored, tree clean. **Next: Sol runs CP4** (gates twice, muted browser check,
final handoff), then the user play-tests. Nothing pushed.

### 2026-10-16 (healing-machine CP3) — Codex/Sol

Machine session/nurse integrated; old machine deleted; TV N-2 covered. Note 59 §14.
Exact one/six-member timeline and drawing, same-tick heal/restart, OAM cleanup and BG ownership tested.
11 mutations caught/restored. ROM **1687/1687**, no-ROM **1550/137**, typecheck/build clean; no timeout.
No generated changes. **Stop for Claude's check. CP4 browser verification has not started.** Local only.

### 2026-10-16 (healing-machine CP2 checked) — Claude

I checked Sol's CP2 (`f1cbca1`). **Passes, no required fix.** Re-ran typecheck (clean) and ROM **1673/1673**
(93 files, no timeout). Read `fade_audio.ts` against `home/fade_audio.asm` + `PlaySound`: counter/reload,
the DEC/SWAP/OR step with its underflow, CHAN5–8 cleared on the request, `wLastMusicSoundID` = $ff making a
second stop immediate, and $77 at completion through `StopAllAudio`. NR50 gain (n+1)/8 keeps $77 at 0.5.
The SFX JSON matches `healing_machine_1.asm` command for command. Skipping the idle $77 write is safe:
all 173 `volume` commands in our audio data are 7,7, and the fade reads the live register as the ASM does.
Mutations: no $77 at completion (7 fail), counter off by one (6), old NR50 formula (1), no SFX stop on the
request (1); all restored, tree clean. Nits, not required: `fade` is `| undefined` beside the module's
`| null` siblings; `sound_wait.ts`'s doc comment has a stray line break. **Next: Sol runs CP3.** Nothing pushed.

### 2026-10-16 (healing-machine CP2) — Codex/Sol

Audio fade + public API, NR50 (n+1)/8, and preloaded/extracted `healing_machine`; note 59 §13.
Setup twice: all 878 files identical, only SFX + mirror added. Six mutations caught/restored.
ROM **1673/1673** on rerun after the known source-test timeout; no-ROM **1536/137**; typecheck/build clean.
**Nurse unchanged; CP3 not started. Stop for Claude's check.** Local only; oldest STATUS entry archived
verbatim in `8b9bdb6` before implementation.

### 2026-10-16 (healing-machine CP1 checked) — Claude

I checked Sol's CP1 (`4fd0399`, note 59 §12). **Passes, no required fix.** Verified all three corrections
against the ASM myself: (1) the fade's completion goes `StopAllMusic` → `PlaySound` → `Audio1_PlaySound`
`.stopAllAudio` → `Audio2_StopAllAudio`, which writes $77 to `rAUDVOL` (`engine_2.asm:376`), so the restore
is at update **40**; (2) all five Viridian Pokécenter NPCs are below `FIRST_STILL_SPRITE` and
`wSpriteSet[0]` is Pikachu's, so they're slots **1–5**; slot 10 ($7c–$7f) is empty and nothing draws $7e;
(3) decoded the ball tile and computed the six OAM entries: exactly 8 coincident opaque pixels (X 44,45,50,51;
Y 34,39), colour 3 on both. Re-measured the jingle in a throwaway rig test (deleted): CHAN1–3 all end at
update **136**. The fade loop and VBlank order support H+41 and the timeline. Docs only.
**Next: Sol runs CP2** (fade-out §4.1, NR50 §4.3, `healing_machine` SFX §4.2 + regenerated data; not
wired to the nurse). Nothing pushed.

### 2026-10-16 (healing-machine CP1) — Codex/Sol

Trace only; note 59 §12. Jingle CHAN1 measured **136**; machine anchors and unused Viridian $7e
confirmed. Corrected NR50 restore to fade update **40**, NPC slots to **1–5**, and ball overlap.
Typecheck/build pass; no-ROM **1523/133**; ROM **1656/1656** on unchanged rerun after one source-test
timeout (recorded in §12.6). No code/data changes. **CP2 not started; stop for Claude's check.** Local only.

### 2026-10-16 (O-31 answered) — the user, recorded by Claude

The user approved note 59 §11 ("yes") → DECISIONS #63: one slice, four CPs; NR50 (n+1)/8 here; map-transition
fade-out as its own slice right after V2 (queue #3); Sol implements. **Next: Sol runs CP1 (trace only, no code).**
Local commit only.

### 2026-10-16 (healing-machine plan) — Claude

At the user's request ("ultrathink and write the plan to tackle the next slice") I traced `AnimateHealingMachine`,
`FadeOutAudio`, `PlaySound`'s fade path, the OBP1/CGB palette conversion, `PrepareOAMData`'s $ff and clear rules,
`HealParty` and the nurse's tail, and wrote `notes/59-healing-machine-plan.md`. Key findings: the machine is
41 + 30n frames to the jingle (40-VBlank fade from $77, reload 4), then 168 to done (flashes 80, CHAN1 at
update 136, tail 32), drawn until J+169; the flash swaps OBP1 colours 1 and 2 ($e0 ⇄ $c8), it does not dim; the
art draws through OBP1 ([0,0,2,3]), not OBP0; positions are screen-fixed; `SFX_HEALING_MACHINE` is bank $02
header $41da; HealParty and the music restart come after the machine. Also proposed: NR50 (n+1)/8.
**Next: the user answers O-31.** No code changed. Local commit only.

### 2026-10-16 (StatusScreen final review) — Claude

Reviewed CP5 (`183e2e4`) and the whole slice. **Passes.** Re-ran typecheck (clean), ROM **1656/1656**, no-ROM **1523/133**,
build clean, tree clean. Looked at Sol's picture review (Pikachu 5×5, Ivysaur 6×6, Charizard 7×7): placement, mirroring,
both pages, glyphs and FNT/status all look like the cartridge. **The user then play-tested it: all verified (2026-10-16). StatusScreen is closed.**

### 2026-10-16 (StatusScreen CP5) — Codex/Sol

All gates twice: ROM **1656/1656**, no-ROM **1523/133**, typecheck/build clean. Muted fresh Chromium on
5193: three picture sizes visually inspected and pixel-identical to full-PNG mirror references on both
pages; party/PC/battle, volume automation and medicine return pass. No errors, failed assets or save
writes. Note 58 §16 has evidence paths. Docs only; server stopped. **Stop for final review/play-test.**

### 2026-10-16 (StatusScreen CP4 check) — Claude

Checked Sol's CP4 (`cbc4c86`). **Passes, no required fix.** Re-ran typecheck (clean), ROM **1656/1656**, no-ROM **1523/133**.
Read `party_menu_opening.ts` (C+19 reveal, C+22 first read) and the medicine diff (+3 `msg-palette`, return at P+39
list / bag visible P+51); every prior assertion kept with moved anchors. Mutations (first read 22→21, return 39→38,
palette wait 3→2) failed 15 / 4 / 1 tests; restored, tree clean. Next: Sol runs CP5 (gates twice, muted browser check
on a spare port, docs). Local only.

### 2026-10-16 (StatusScreen CP4) — Codex/Sol

Shared opening, +7/+3 medicine waits and 38-frame restore implemented; main presents the new white flag
in the same frame. All prior medicine assertions retained. Note 58 §15: 12 added tests, 11 mutations
caught/restored. ROM **1656/1656**, no-ROM **1523/133**, typecheck/build clean. Local only. **Stop before CP5.**

### 2026-10-16 (StatusScreen CP3 check) — Claude

I checked Sol's CP3 (`8f69174`). **Passes, no required fix.** Re-ran: typecheck clean, ROM **1644/1644** (90 files), no-ROM
**1511 pass / 133 skip**. Read `status_screen.ts` against note 58 §5 and the ASM: the frame ages match §12.2 (clear at S+3,
sprites S+6, labels S+14, page 1 at S+17, reveal S+20, picture cells and first read S+27, page-2 read P+3, done Q+3); page 1 and 2
cells, FNT, the erased TYPE2/, species name and PP masking agree; one `present()` per frame is the only BG tick; Bill's PC returns
white until Q+6. Three mutations of mine (stats column, no white on Bill's tail, A-only advance) each failed tests and were restored.
Note for CP4/CP5: the browser has not seen this yet (pic drawn per tile through the canvas). Docs only. **Next: Sol runs CP4.**
Nothing pushed.

### 2026-10-16 (StatusScreen CP3) — Codex/Sol

Implemented the session, party/battle/Bill callers, glyphs and volume; deleted legacy stats. Note 58 §14
records timing, ownership and ten caught/restored mutations. ROM **1644/1644**, no-ROM **1511/133**;
typecheck/build clean. No generated-data changes. **Stop for Claude's review; CP4 unstarted.** Local only.

### 2026-10-16 (StatusScreen CP2 check) — Claude

I checked Sol's CP2 (`367ef78`). **Passes.** Re-ran: typecheck clean, ROM **1609/1609** (90 files), no-ROM **1476 pass / 133 skip**,
and `npm run setup` again left `git status` empty (176 JSON, 521 PNG). Read the diff: `readMoveNameEntries` shares one walk
between `readMoveNames` and the new `readMoveDisplayNames`; `move_names.json` has SAND-ATTACK, DOUBLE-EDGE and PSYCHIC (PSYCHIC_M);
`P.png` comes from `P_TILE` (04:5682, 8 bytes). The tests pair refs' constants with `names.asm` by id, and check P against ROM bits and
pret's PNG. Docs only. **Next: Sol runs CP3 (the session and its callers).** Nothing pushed.

### 2026-10-16 (Claude's CP1 handoff reconciled with completed CP2) — Codex/Sol

Read the user's pasted handoff and checked commit `9aa0134`: it is the parent of CP2 `367ef78`, so the
plan/decision corrections were preserved. Every requested CP2 change is already complete. Rechecked
all 876 generated files against the verified setup manifest: only the same 3 additions, all 873 prior
files unchanged. No further implementation needed; CP3 remains unstarted. Local docs commit only.

### 2026-10-16 (StatusScreen CP2 — move names and bold P data) — Codex/Sol

The user requested the next part after CP1. Completed only CP2; details in note 58 §13. Shared MoveNames
walk supplies `readMoveDisplayNames`; both extraction paths write `move_names.json`. PTile 04:5682 exports
the 8×8 `font/P.png`. Added 5 tests for all source names/IDs, ROM/display fidelity, P pixels and registration.
Setup twice: all 876 files identical, exactly 3 additions, all 873 prior files unchanged. ROM **1609/1609**
(90 files), no-ROM **1476/133**, typecheck/build/diff clean. No runtime caller change or browser check.
Updated asset counts, schema and test docs. **Stop before CP3; wait for the user.** Local commit only;
nothing pushed.

### 2026-10-16 (StatusScreen CP1 check) — Claude

I checked Sol's CP1 (`bd9bdfc`, note 58 §12). **Passes.** Verified the one correction against the ASM: `.done` runs
`GBPalWhiteOut` (`xor a`, Z=1; every `UpdateCGBPal_*` saves/restores AF) then `call z, RunDefaultPaletteCommand`, so
medicine's return is +32 (my +29 missed that Delay3). Fixed note 58 §2/§7/§8 and DECISIONS #62 to say so. Everything
else in §12 (copy arithmetic, anchors, tiles, pic placement, OAM, hJoy7) agrees with my derivation and the ASM I
read. Docs only. **Next: Sol runs CP2 (move names + bold P data).** Nothing pushed.

### 2026-10-16 (StatusScreen CP1 — trace only) — Codex/Sol

Completed only note 58 CP1 at the user's request; results and source evidence are in §12, committed alone
as `bd9bdfc`. Confirmed §5.8–§5.10's anchors, §5.4's tiles, §5.3's placement, Bill's hidden OAM and hJoy7=0.
Corrected F-2: an additional taken CGB palette call before START's 35-frame restore makes medicine's full
return 38 frames before the bag list, visible P+51 / first read P+54 (+32 over today, not +29).
Read-only ROM/PNG probes and typecheck/diff checks passed; runtime suites not re-run (baseline unchanged).
No engine/data/assets changed. **Stop before CP2; wait for the user.** Separate handoff-log commit only;
nothing pushed.

### 2026-10-16 (O-30 answered) — the user, recorded by Claude

The user approved all four StatusScreen decisions ("yes to all") → DECISIONS #62:
- one slice in five checkpoints;
- F-1/F-2 fixed in CP4 through the shared `DisplayPartyMenu` opening;
- `move_names.json` and `P.png` extracted in CP2;
- battle's STATS on the new pages now.

Note 58 is marked approved. Docs only. **Next: Sol runs CP1, the trace (note 58 §7; results into §12).**
Nothing pushed.

### 2026-10-16 (StatusScreen plan) — Claude

At the user's request ("ultrathink and prepare the plan. ChatGPT Sol will implement"), I traced `StatusScreen` /
`StatusScreen2` and their three callers against the ASM and wrote `notes/58-statusscreen-plan.md`:
- 17 departures in today's pages (§4). Among them: B leaves after page 1, stats sit one column left, the
  pic is misplaced for 5×5/6×6 mons, page 2 shows the nickname, move names come from ids, and there's no
  volume dip;
- cell-exact layouts, glyph sources, the pic placement and a derived timeline (§5) for Sol's CP1 to confirm;
- **F-1/F-2** (§2): A5b7c2's `DisplayPartyMenu` opening misses a 30-tile copy and the CGB palette Delay3 (+7),
  its result redraw misses the palette (+3), and the return to the bag misses
  `RestoreScreenTilesAndReloadTilePatterns`' 29 frames.

Two battle findings went to the backlog (A5c). Docs only; gates not re-run (baseline 1604/1604, no-ROM 1474/130).
**Next: the user answers O-30, then Sol implements CP1.** Nothing pushed.

### 2026-10-16 (codebase and context study after A5b7) — Codex

At the user's request, read the project guidance, live handoff, roadmap, architecture, relevant decisions,
latest review and backlog; traced startup/static data, tick/pass/input ownership, interactions,
retained text/menus, saves, shared stats pages and the nurse's existing machine. No implementation slice
claimed. A5b remains user-verified complete; next is the StatusScreen plan (#58), then healing and V2.
Fresh checks: ROM **1604/1604** (89 files), no-ROM **1474 pass / 130 skip**, build/typecheck clean;
19 map files, 175 JSON and static 520 PNG/3 tilemaps confirmed. No ROM-gate markers in the built JS.
Some older test counts and handoff wording in PROJECT/ARCHITECTURE/subsystem docs are stale; use this
file's baseline. Note 56 N-1/N-2 and the backlog's proposed battle-mechanics audit remain carried forward.
No browser play-test or runtime/data changes. Local docs commit only; nothing pushed.

### 2026-10-16 (STATUS.md trimmed) — Claude

At the user's request, STATUS.md went from ~201 KB to about a fifth of that. **Nothing was deleted;
everything moved verbatim:**
- session-log entries from before the A5b7g work → `HISTORY.md` → *Recent session archive*;
- the full *Completed* table, the old *In progress* handoffs, the old A5 queue row and the resolved open
  questions → `HISTORY.md` → *Archived STATUS sections*;
- *Notes for later* → `notes/57-findings-backlog.md`.

How to keep it short from now on: DECISIONS #61 and CONVENTIONS step 5. Docs only. Nothing pushed.

### 2026-10-16 (A5b7g2 play-test → A5b7 done) — the user, recorded by Claude

The user play-tested note 56 §5, which also covered g1's F-1: "i tested it, we can mark A5b7 as fully
finished". **A5b7g is done, and so are A5b7 and A5b.** Context files updated (CLAUDE.md, PROJECT, PLAN,
STATUS). **Next: Claude plans the StatusScreen port.** Nothing pushed.

### 2026-10-16 (A5b7g2 review) — Claude

I reviewed CP1 (`a6b609f`) and Grok's CP2 (`8fd0111`, `13fd2f6`, `269d8c2`, `09df736`) in
`notes/56-a5b7g2-review.md`. **Passes, no required fix.** Gates re-run: ROM 1604/1604 twice, no-ROM
1474/130, typecheck/build clean.

What I checked against the ASM:
- the facing-up one-tile shelf gate, and the shelf table row for row;
- the +20 / +23 openings, Diglett, and the statues' parity;
- the poster's `jr c`, the shared builder in both paths, and note 55's N-1–N-3.

Grok's finding that Oak's Lab is on the DOJO tileset (shelf $1D) is confirmed in its map header.
9 mutations: 7 caught; the seen-by-trainer gate for programs (unreachable today) and the TV routing
survived as test gaps N-1/N-2. **Next: the user play-tests note 56 §5.** Nothing pushed.

### 2026-10-15 (A5b7g2 CP2 — tests) — Grok

`story/bookshelf_display.test.ts` (25) covers plain predefs at +20, books and the Diglett sculpture and the
statues at +23, the 15-frame outer-wait close, the right poster at 1 and 2 owned (builder and overworld),
the facing-up one-tile gate, the Blues House Town Map, a hidden event winning over a shelf, and Lab free
movement for the poster, the e-mail, and a DOJO shelf (`$1D` on `blockset_gym`; the map header is DOJO).
`oaks_lab.test.ts` adds N-2 (the guard's Delay3, three frames with no joypad read after the pass that
starts it) and N-3 (a free-move NPC stays borderless through frame 18). Five mutations each failed a test
and were restored: any-facing shelf, the second tile up, book `box: 'keep'`, owned threshold 1, and
free-move script ids ignored. ROM 1604/1604 (89 files), no-ROM 1474 pass / 130 skip, typecheck and build
clean. Not run in the browser (no browser tool in this session; :5173 was not touched). **Stop for Claude's
review. CP2 is the end of this session.** Nothing pushed.

### 2026-10-15 (A5b7g2 CP2 — bookshelves) — Grok

`PrintBookshelfText` now runs only when the player faces up, and only on the one tile directly above the
player's step (screen (8,7)). That includes the Town Map shelf. `GameMap.getBookshelfPredef` returns the
`BookshelfTileIDs` label. Town Map, `BookOrSculptureText`, and `IndigoPlateauStatues` become script ids;
`PokemonStuffText` and `ElevatorText` are plain programs (`box: 'keep'`). `BOOKSHELF_TEXT`, the hand-written
"This is an elevator." line, and the three `getText('BOOKSHELF_*')` calls are gone. `overworld/map.ts` left
the census allow-list. A found hidden item still skips the shelf. Typecheck clean. 135/135 across Lab, town
map, census, item pickup, map trainers, and the TV handlers. Full suite and build not run.
**Next: the CP2 timing tests, including N-2 and N-3.** Nothing pushed.

### 2026-10-15 (A5b7g2 CP2 — builder) — Grok

`interactionDisplay` (`story/hidden_events.ts`) builds one display for a hidden event that carries `program`
or `scriptId`. The overworld and Lab free movement both call it. A plain predef is `printText` with
`box: 'keep'` (auto border, outer wait, first glyph +20). `OAKS_LAB_RIGHT_POSTER` prints `SaveOptionText`
when `ownedCount < 2`, otherwise `StrengthsAndWeaknessesText`. TV, notebook, blackboard, PCs, and the Town
Map keep their current handlers. Free movement deletes the "ignore script ids" branch and the
`textBox.show` fallback. N-1 restores Pikachu's facing only when `textBox.active && textBox.displaySession`.
Book and statue cases live in the builder; nothing returns those script ids until the bookshelf sub-step.
Bookshelves still use `getBookshelfText` / `getBookshelfScript` on two tiles at any facing.
Typecheck clean. `oaks_lab.test.ts` 35/35 (F-1 accepts a program glyph when the right poster has no
flattened string). Also passed: town map, school, PC, small text handlers, item pickup, map trainers.
Full suite and build not run. **Next: the bookshelf gate.** Nothing pushed.

### 2026-10-15 (A5b7g2 CP2 — data) — Grok

Oaks Lab's right poster (step 5,0) is now `scriptId` `OAKS_LAB_RIGHT_POSTER` in the extractor.
`textOffset` stays on that source entry; the resolver still strips it for a script id, so the committed
map drops the flattened "SAVE option" string and does not gain `program`. Setup ran twice and was
byte-identical (`OaksLab.json` SHA256 `EC145603212EEAD4…`). `git diff` on `data/` and `static/` is only
`game/data/maps/OaksLab.json` and `game/static/maps/OaksLab.json`. `hidden_event_programs.test.ts` expects
that script id and no program (2/2). Full suite, typecheck, and build were not run for this sub-step: the
poster has no display handler until the builder commit, so F-1 would fail on this commit alone. Baseline
stays 1577/1577. **Next: the shared interaction→display builder.** Nothing pushed.

### 2026-10-15 (A5b7g2 CP1 — data) — Claude

The user asked Claude to implement CP1, because Sol was out of usage. `rom/text_program_symbols.ts`
now has 28 labels:
- the predef roots, checked against `TextPredefs` (00:3F67) in the ROM;
- the `ld hl` operands of the two `text_asm` shelf routines;
- the Viridian row of `BenchGuyTextPointers` (3-byte rows: map, facing, predef ID).

`extractors/maps.ts` adds `program` to the 8 plain hidden events. Setup was run twice: byte-identical,
additions only (text_programs + 4 maps + mirrors). New no-ROM test `hidden_event_programs.test.ts` (2)
derives each predef from refs' tables; a wrong-label mutation fails it.

Deviation, recorded in note 54 §12: the right poster's `scriptId` waits for CP2, so the poster never
goes dead in between. ROM 1577/1577 (×2), no-ROM 1447/130, typecheck/build clean. Not run in the browser
(no visible change). **Next: CP2.** Nothing pushed.

*Moved from STATUS.md on 2026-10-16 before healing-machine CP3; oldest entry, verbatim.*

### 2026-10-15 (A5b7g1 review) — Claude

I reviewed Sol's A5b7g1 (`4cb3f57`, `81f80ad`) in `notes/55-a5b7g1-review.md`. **Passes, no required
fix.** Gates re-run: ROM 1575/1575 twice, no-ROM 1445/130, typecheck/build clean, working tree clean.

What I checked:
- the removals against note 54 §3's census;
- F-1 against `EnableAutoTextBoxDrawing`;
- the A6e fixture now on the real nurse script, with every assertion kept;
- the coverage map for the deleted explicit-ending tests;
- all seven review-gap assertions and the AST census tripwires.

7 mutations: 5 caught, 2 survived (N-2 the guard's Delay3, N-3 the borderless free-movement NPC
opening). Both predate g1, and both go to g2. N-1 (`pikachuFacing` restore without an `active` check) is
latent.

**Next: the user glances at F-1** (Lab posters and e-mail during the starter choice), **then Sol
implements A5b7g2 CP1.** Nothing pushed.

*Moved from STATUS.md on 2026-10-16 before healing-machine CP2; oldest entry, verbatim.*

### 2026-10-15 (A5b7g1 CP2 — retirement, F-1 and regression) — Codex/Sol

The user requested the next part after CP1. Implemented only g1 CP2 (note 54 §4, result §11).
Retired script text/closeText, non-display button-wait fallback, guardText/dead free-move states,
unused commandState/isCommandDone and the nurse re-export; TextBox.show is now DisplayTextID only.
Standalone PrintText and live displayClose retain their existing input/transfer/close behavior.
F-1 enables the border for Lab hidden-event/bookshelf text during the starter await, matching the
poster/e-mail/bookshelf ASM. Guard programs are required; ordinary Lab NPC auto-box behavior stays.

Five new tests: closed/standalone invalid wait rejection, both Lab posters and e-mail visibly returning
to the await/ball. Updated two test-only legacy branches, TextBox callers, subsystem docs and baselines.
No data/extractor/schema/battle-union change, no setup; refs and curated sprites untouched.

Gates: focused **316/316**; three fresh ROM runs **1575/1575** each, three no-ROM runs **1445/130**;
no intermittent failures. Typecheck/build/diff clean. Ten temporary production mutations all caught and
restored byte-for-byte (seven CP1 review lines plus close beep, invalid wait fallback and F-1).
Browser: 13 checks across core/tail fresh profiles at :5189, actual interactions/sound waits, zero page
errors/unexpected failed resources. Includes hidden-item full bag, ball, Lab guard/girl/posters/e-mail,
nurse/Pikachu, Mom, sign, trainer battle entry and SAVE/reload/CONTINUE. Harness reload/wrong-NPC
corrections and exact smoke limits/evidence are in note 54 §11. Profiles cleared/closed, owned server
stopped, :5173 saves untouched. No permanent debug hook. Local commit only; nothing pushed.
**Next: Claude's g1 review, then the user's F-1 glance. No g2 implementation started.**

*Moved from STATUS.md on 2026-10-16 during CP4: its three oldest entries, verbatim.*

### 2026-10-15 (A5b7g1 CP1 — tests first, stopped at the user boundary) — Codex/Sol

Implemented only note 54 §4 CP1 at the user's explicit request. The A6e nurse now runs the real
buildNurseScript YES flow on a hosted TextBox with a program spy; every earlier motion/image/facing/
follow-buffer/render assertion remains. The A6d pushed hop dispatches a real display/program.
Script text routines use retained displays; nine obsolete legacy/explicit-ending test instances were
removed with header mappings to existing source-path coverage. Sixteen new cases cover main ITEM/SAVE
pictures, SAVE timing/restore, Bill's PC labels/bottom box and the three no-ROM census tripwires.
Net **+7**. Production has no diff; nurse re-export and all CP2 retirement/F-1 work remain.

Seven temporary reviewer mutations all failed in their intended assertions, then were restored
byte-for-byte with SHA-256 checks: note 53 M1 (3 failures), V9 (1), M6 (3), V8 (3), M5 (3),
note 51 M2 (2), M10 (1). Details and temporary log paths: `notes/54-a5b7g-plan.md` §10.

Gates: typecheck clean; focused **185/185**; two separate full ROM processes **1570/1570** each
(87 files); without ROM **1440 pass / 130 skip**. Both ROM runs passed without intermittent failures.
Diff check clean. Tests and docs only; no build/browser/setup, no data/extractor change, no writes
to refs or curated sprites. Baselines and CONVENTIONS test-suite descriptions updated.
Local checkpoint commit only; nothing pushed. **Stop here and wait for the user. CP2 has not started.**

### 2026-10-15 (O-29 answered) — the user, recorded by Claude

The user approved all four A5b7g decisions ("yea to all") → DECISIONS #60:
- A5b7g1 (retirement, test debt, F-1, final regression), then A5b7g2 (hidden events and bookshelves as
  programs);
- g2's additive data;
- the bookshelf facing-up rule in g2;
- Sol implements.

Note 54 is marked approved. Docs only. **Next: Sol implements A5b7g1 CP1 (`notes/54-a5b7g-plan.md` §4).**
Nothing pushed.

### 2026-10-15 (A5b7g plan) — Claude

At the user's request ("ultrathink and plan the next slice"), I ran A5b7g's caller census against the ASM
and wrote `notes/54-a5b7g-plan.md`. Findings:
- **Dead legacy, no production caller:** script `text` and `closeText`, the Lab guard's `guardText`
  branch, the non-display `textButtonWait` fallback, TextBox's `legacy` mode and `end` option, and
  upstream's never-set `commandState`.
- **`textButtonWait` stays:** it is `WaitForTextScrollButtonPress` (silent with no arrow, because
  `HandleDownArrowBlinkTiming` never draws ▼ from a zero count), and the hidden-item full-bag path uses it.
- **F-1 (visible bug):** during the Lab's starter choice, posters, the e-mail and the Lab shelves open a
  borderless display. `TextBox.render()` then draws nothing, but input is blocked. The fallback passes
  `autoBox: false`, while each routine calls `EnableAutoTextBoxDrawing`.
- **Not on programs:** bookshelves (three `getText` keys and a hand-written elevator line) and hidden-event
  texts (flattened strings). None of their programs is extracted. Three visible departures on today's maps:
  - the Lab's right poster never switches to StrengthsAndWeaknessesText at 2 owned;
  - shelves read from any side, but `PrintBookshelfText` needs facing up and the one tile at (8,7);
  - the books text starts at +20, not `BookOrSculptureText`'s inner-PrintText +23.
- **Plain NPC and sign strings are equivalent today:** 78 of 80 plain map calls are text-only, and the two
  with `sound` run as handlers. A tripwire is planned.

Recommended split: **g1** (retirement, test debt, F-1, final regression), then **g2** (hidden events and
bookshelves as programs, before V2 adds more). Docs only; gates not re-run (baseline 1563/1563, no-ROM
1433/130). **Next: the user answers O-29.** Nothing pushed.

*Moved from STATUS.md on 2026-10-16: the session log from 2026-10-06 to the A5b7g plan, newest first.*

### 2026-10-15 (context and codebase study, before A5b7g) — Claude

The user asked for a study of the codebase and the context files. I read STATUS, PROJECT, ARCHITECTURE, CONVENTIONS,
PLAN, DECISIONS #52–#59, note 39 (A5b7g's row and §6 *Cleanup*), the story/text/menus subsystem docs, and the
source tree, focusing on what A5b7g will touch. **Caller census for A5b7g's plan:**
- Script `text` and `closeText` have **no production caller**. Only `text_commands.test.ts` and the A6e fixture
  (`overworld_controller.test.ts` `healScript()` and a `pushPlayer` case, note 36 N-3) still use `text`.
- `textButtonWait` still has one real caller, `overworld/item_pickup.ts:36` (hidden-item full bag).
- Both `awaitInteraction` callers (`story/oaks_lab.ts`) pass `guardProgram`. So the `guardText` field, the
  `guard_text` sub-state and the legacy-mode `textBox.show` fallbacks in `script_controller.ts` (~1164–1199) are
  unreachable.
- TextBox `legacy` mode is now reached only through those script paths. Battle and catch-demo `text` steps are
  separate unions (note 39 §6).

Gates: typecheck clean. ROM suite **1563/1563** in 8 of 9 runs. The first, cold run (44 s of imports) had **1
failure that I couldn't reproduce or name**, most likely a timeout under load. If it comes back, run with a
reporter that names the test. Study only: no slice claimed, no code changed. **Next: Claude plans A5b7g.** Nothing pushed.

### 2026-10-15 (context and codebase study after phone connection) — Codex

User requested repository familiarization. Read the entry-point rules, live
handoff and queue, project goals, architecture, session conventions, roadmap,
recent decisions and A5b7 plan/review material; surveyed subsystem architecture
docs. Traced main initialization and state dispatch, frame/pass clocks and
background ticking, overworld actions, retained script/menu/text ownership,
START/SAVE integration, save schema and Vitest/Vite configuration/test setup.
This was an architecture study, not an exhaustive source audit or code review.

Study only: no implementation slice claimed, no engine or generated-data
changes, and no tests/build/setup rerun. Recorded reviewed baseline remains
**1563/1563** with ROM, **1433 pass / 130 skip** without ROM, across 86 files.
Older summary counts are historical; trust the latest handoff/review.
**Next: Claude plans A5b7g** (caller census, justified legacy retirement, A6e
fixture migration and note 51/53 N-1 assertions), then StatusScreen, healing
machine and V2 in the approved order. Local documentation commit only; nothing
pushed.

### 2026-10-15 (A5b7f play-test) — Claude

The user play-tested note 52 §8, both halves: "playtested and everything works well". **A5b7f is done.** START:
the delayed menu and sound, the remembered cursor, the silent START close, the wrap, the hollow arrow and every
submenu return. SAVE: the info box, the typed question with YES/NO on the left, NO closing everything, YES with
"Saving...", the jingle and the automatic close, and CONTINUE at the saved spot. Docs only. **Next: Claude plans
A5b7g** (the caller census, legacy-command retirement, the A6e fixture migration, the final regression, plus
note 51 N-1 and note 53 N-1's missing assertions). Nothing pushed.

### 2026-10-15 (A5b7f review) — Claude

Reviewed A5b7f1 and A5b7f2 together (`0da8f48`…`6fb3c92`); the user had lifted the checkpoint stops. **Passes,
no required fix:** `notes/53-a5b7f-review.md`. Gates re-run: ROM 1563/1563 (86 files), no-ROM 1433/130,
typecheck/build clean, no test hook in the bundle. I traced `start_menu.ts` and `save_menu.ts` against
`start_menu.asm`, `draw_start_menu.asm`, `window.asm`, `start_sub_menus.asm`, `save.asm` and
PrintSaveScreenText. The cursor byte is WRAM outside every saved range (`wram.asm:389`), so the reset on load is
right. I ran 32 mutations: 26 caught, 1 equivalent, 5 survived as test gaps (N-1). Fixed the STATUS
*Completed* table (N-3). **Next: the user's play-test of note 52 §8; then A5b7g.** Nothing pushed.

### 2026-10-15 (A5b7f2 CP5 — final integration and browser verification) — Codex/Sol

Completed CP5 under the user's authorization to continue without checkpoint
stops. Added six main actual-input/storage cases for YES at three offsets,
NO/B and held-A release/direct close. Nine SAVE mutations caught/restored;
final full ROM **1563/1563**, no-ROM **1433/130**, 86 files, typecheck/build
clean. No generated files, save-schema changes or shipped test hooks.

Muted fresh :5187 browser passed YES write once, typed question/left chooser,
actual save-jingle completion, automatic close, reload/title/CONTINUE at the
saved position, NO without changing saved bytes, held-A release and walking.
Zero page exceptions; screenshot inspected. :5173 storage untouched.
CP3 `86a990e`, CP4 `d413bf2`, CP5 this commit; full results note 52 §§12–14.
**A5b7f is ready for review and the user's play-test; no A5b7g started.**

### 2026-10-15 (A5b7f2 CP4 — retained SAVE) — Codex/Sol

Replaced SaveMenu with SaveSession sharing START tiles/Buffer2 and typed
TextBox programs. Added left YES/NO and narrow $6d colon. Info at +5, question
+45, glyph +48; YES writes once at answer+25; then SavingText/128/saved text/
10/current-sound/save-sound/30. Both outcomes restore Buffer2, poll held A and
enter the shared close directly without redisplay or START's extra five frames.
Added eight session cases, left-layout and colon-rendering cases. Focused
**103/103**, ROM **1557/1557**, no-ROM **1427/130**, typecheck/build pass.
Local commit, no generated changes/push. Continuing CP5 per user instruction.

### 2026-10-15 (A5b7f1 CP3 — START integration) — Codex/Sol

Main now uses StartMenuSession for ordinary and script openings. Removed the
competing input sync and duplicate UiEntry sprite update. Wired all CGB return
tails, the five-frame START close prefix before the unchanged close core,
WRAM reset on new game/load and retained START below ITEM/legacy SAVE. Retired
StartMenu. Legacy SAVE remains for CP4, including a temporary redisplay bridge.

Added 25 main-dispatch cases, 5 tail/transfer cases, one retained scanout case;
migrated the two existing START/Pikachu tests. ROM **1547/1547** (85 files),
no-ROM **1417/130**, strict typecheck/build pass. Four mutations caught: extra
input sync, omitted WRAM resets, duplicate UiEntry update, short ITEM tail.
Muted fresh browser :5187 passed B/START/EXIT, remembered cursor, all submenus,
legacy SAVE NO, unchanged bag quantity and walking after close; zero page errors.
Temporary hooks were supplied through Playwright routing, never shipped.
The user lifted checkpoint stops and authorized continuing CP4–CP5. Next SAVE.

### 2026-10-15 (A5b7f1 CP2 only — START session) — Codex/Sol

Implemented note 52 §6 CP2 after the user authorized it following Claude's
CP1 check. StartMenuSession retains logical/visible tiles, opens at +20/+23,
uses HandleMenuInput's last-placed row and Delay3, saves the raw shared cursor,
hollows A/B/START and snapshots Buffer2 on A. Its close owns the five-frame
text-box copy before returning exit to the unchanged shared close core.
Redisplay redraws immediately and arms +3 input (including an empty party).

Added 15 real-input session tests and 2 shared-input tests. Full ROM
**1516/1516**, no-ROM **1386/130**, strict typecheck and production build pass.
No generated files changed. No browser run: main still uses the legacy menu;
CP3 will wire this session, the submenu tails, new-game/load resets and smoke
the actual integrated flow. See note 52 §11. Committed locally, nothing pushed.
**Stopped before CP3; wait for the user's next instruction.**

### 2026-10-15 (A5b7f1 CP1 check) — Claude

I checked Sol's CP1 trace (`ab1303d`, note 52 §4.1–4.6) against the ASM. It is confirmed:
- **The tile-copy rule:** CopyVideoData waits floor(c/8)+1 frames, because the final batch waits even at 0
  tiles (`home/copy2.asm`). So the 32 text-box tiles take **5** frames, not the 4 my plan said; the plan
  error is corrected in the note.
- **The opening:** font 128 → 17 + the 3-frame screen copy = 20, matching A5a's opening.
- **The close:** today's close cost `5 + 2W` ends in the player's two 12-tile copies (2+2), not text-box
  tiles. CloseStartMenu's own 5 frames are missing and must stay out of the shared helper.
- **The tails:** ITEM `.exitMenu` (Buffer2, text-box tiles 5, UpdateSprites) and POKéMON's
  `RestoreScreenTilesAndReloadTilePatterns` match `start_sub_menus.asm` / `home/palettes.asm`.
- MenuInput lacks `wLastMenuItem`, as Sol found; CP2 must add it.

Docs only. **Next: Sol continues with A5b7f1 CP2.** Nothing pushed.

### 2026-10-15 (A5b7f1 CP1 — START source timing trace only) — Codex/Sol

User requested only note 52 §6 CP1, from `18700fe`. Read DisplayTextID/init,
START draw/loop/exit, each submenu tail, font/copy/palette/LCD/sprite reload
ASM and current MenuInput/close/Bag paths. Wrote counts into note 52 §§4.1–4.6,
result §10. Opening +20/+23 stands; the assumed four text-box-copy frames are
actually **five** (32 tiles, 8+8+8+8+0 waits). CurrentMapCloseFrames's +4 is
the player's graphics, so START's separate prefix is missing. CGB tail
redraw/read anchors: dex +3/+6, empty party +0/+3, party +35/+38, item and
option +5/+8, trainer +20/+23; SAVE returns through Hold/close, not START.
MenuInput can return watched Up/Down but lacks last-placed-row state and needs
restart after each START loop return. Propagated numeric corrections to the
future SAVE plan (+45/+48) without implementing it. Typecheck clean; focused
existing ROM-enabled MenuInput/TextBox/map-sprite-set tests **62/62**. No runtime,
test or generated changes; full baseline remains 1499/1499 (1369/130 no-ROM).
Documentation committed locally, nothing pushed. **CP2 not started; stop here.**

### 2026-10-15 (O-28 answered) — the user, recorded by Claude

The user approved all four A5b7f decisions ("yes to all") → DECISIONS #59:
- A5b7f1 (the START menu), then A5b7f2 (SAVE);
- the older-file question waits for A4's player ID;
- the shared START/battle cursor byte now, with battle wiring in A5c;
- Sol implements.

Note 52 is marked approved. Docs only.
**Next: Sol implements A5b7f1 (`notes/52-a5b7f-plan.md` §6 CP1–CP3), then Claude reviews.** Nothing pushed.

### 2026-10-15 (A5b7f plan) — Claude

At the user's request ("ultrathink and plan it, then ChatGPT Sol will implement"), I traced
`home/start_menu.asm`, DrawStartMenu, the StartMenu_X tails, DisplayTextIDInit, HandleMenuInput, SaveMenu,
PrintSaveScreenText, DisplayTwoOptionMenu and CheckPreviousSaveFile against `start_menu.ts`, `save_menu.ts`
and main. I wrote `notes/52-a5b7f-plan.md`. Findings:
- **START is a DisplayTextID(0) session:** the sound and items at +20, first read at +23.
- **The START cursor is shared with battle** (`wBattleAndStartSavedMenuItem`, WRAM).
- **Wrapping:** up wraps only from 0 with last 0; down wraps through a hidden index 7/6.
- **▷ after any A/B/START. START closes silently.** The close copies text-box tiles for 4 frames.
- **SAVE writes before "Saving...".** YES/NO is on the left at (0,7). NO closes everything.
- **The TIME colon is tile $6D.**
- **No player ID exists**, so the older-file question can't be ported yet.
- All save texts are already extracted.

No code change. **Next: the user answers O-28.** Nothing pushed.

### 2026-10-15 (A5b7e play-test) — the user, recorded by Claude

The user: "checked and passed" (note 49 §8). **A5b7e is done.** Context files updated. Docs only.
**Next: Claude plans A5b7f (save presentation).** Nothing pushed.

### 2026-10-15 (A5b7e review) — Claude

I reviewed Sol's A5b7e (`8f05658`…`8db95fd`) in `notes/51-a5b7e-review.md`.
- **Gates re-run:** ROM 1499/1499, no-ROM 1369/130, typecheck/build clean.
- **Trace:** `bills_pc.ts` against `bills_pc.asm`, ChangeBox/DisplayChangeBoxMenu, `list_menu.asm` and the
  happiness `.decreased` path; F-1, F-2 and N-4 checked; the follower adapter traced through main's
  `scriptEnded` re-check.
- **Mutations:** 9 of 11 non-equivalent reviewer mutations caught. The submenu label and the empty bottom box
  have no assertion (N-1).

**Passes, no required fix.** Docs only. **Next: the user play-tests note 49 §8.** Nothing pushed.

### 2026-10-15 (A5b7e CP5 — final verification and handoff) — Codex/Sol

All five checkpoints implemented under the user's instruction to finish the
remaining work without intermediate stops. CP3 `837a4fe`, CP4 `af55f0c`, CP5
this handoff commit. Final audit preserves Change Box's filled cursor during
save and the hidden follower's old antic offset until initialization is allowed.
Final strict typecheck/build clean; ROM **1499/1499** in 83 files; no-ROM
**1369/130**. Eleven source mutations caused assertion failures and were restored
before the final gates. Muted isolated :5199 Chrome passed 13 checks: all note
49 §8 flows, both shared stats pages, source restrictions/happiness/release,
healthy/fainted follower through close, Change Box NO/B/same/other A, actual
save/reload/CONTINUE, nested item-PC text and medicine capitals. No page errors
or unexpected missing assets; temporary storage cleared, :5173 untouched.
Results/evidence in note 49 §14 and `%TEMP%/pkmn-a5b7e-cp5/`. No generated
changes after CP1. Architecture, roadmap, baselines and test list updated.
Committed locally; nothing pushed. **Next: Claude review and user play-test.
A5b7f is not started; do not mark A5b7e user-verified before that feedback.**

### 2026-10-15 (A5b7e CP4 — shared STATS, Change Box and retirement) — Codex/Sol

From CP3 `837a4fe`, shared the existing stats pages/tiles, implemented source
Change Box warning/typed hidden chooser/save and empty PRINT BOX, and deleted
the legacy Bill menu/export. Source-aligned tests cover E+6 stats return,
C+48/+51 medium chooser, occupied balls/spacing, NO/B/no save and same/other-box
A save ordering. Production controller flows use real per-tick taps, check
input/transfer ownership, and cover follower state before glyphs through close.
Strict typecheck clean; focused **505/505** in 36 files. Result: note 49 §13.
Committed locally; CP5 final gates/browser/docs follow without another stop.

### 2026-10-15 (A5b7e CP3 — retained Bill menu, transfers and follower) — Codex/Sol

User lifted checkpoint stops and authorized the rest, including the narrow CP1
follower dependency. From `2c2f3de`, implemented retained BillsPc and common
PcDisplay, source lists/submenu/transfers/release, starter restrictions/happiness,
offset/cursor resets and status-0 eligibility/coverage initialization. Result
and boundaries: note 49 §12. Strict typecheck clean; focused **490/490** (35
files). +22 tests; no generated changes. CP3's permitted STATS stub remains;
CP4 now adds shared pages/Change Box/Print Box and removes the legacy bridge.
Committed locally with this entry; continue without another permission stop.

### 2026-10-15 (A5b7e CP2 only — shared foundations and F-1/F-2) — Codex/Sol

User authorized CP2 after the CP1 pause. Implemented note 49 §6 CP2 from
`a7a6edd`: shared text-delay flag, typed post-list item-PC text (F-1), uppercase
display-name helper including medicine (F-2), mon-list LV/100 layout, single-row
input stride, LV/ball painter assets, shared storage types/conversion/capacities,
boxed starter stand-in, source DEPOSITED modifier, and factored START save callback.
Bill's bridge stays; deposit gating and follower integration have not started.
Detailed result/source timing in note 49 §11. +26 tests; ROM **1462/1462** (80
files), no-ROM **1332/130**, strict typecheck/build/diff clean. Muted isolated
:5198 browser passed real-input PC text, uppercase Potion result, START save
payload and reload/CONTINUE; no page errors/unexpected failed assets. Scratch
logs/screenshots in `%TEMP%/pkmn-a5b7e-cp2/`; :5173/user saves untouched.
Committed locally with this handoff; nothing pushed.
**STOP: CP3 has not started. Wait for confirmation, including CP1's narrow
follower adapter (§4.10), before the next checkpoint.**

### 2026-10-15 (A5b7e CP1 only — trace and data) — Codex/Sol

Implemented only the explicitly authorized CP1 from `8f05658`. Source frame
anchors and follower answer are in note 49 §§4.9–4.10; result in §10. Confirmed
both missing text addresses against pret's symbols/ASM and registered the
NoPokemonText FAR pair. Setup twice: all 873 generated paths/hashes identical;
only the two text-program mirrors changed, exactly two additions (547 → 549),
all older programs/pointer tables intact. No runtime or test implementation.

Baseline/final typecheck clean; baseline/final ROM **1436/1436** (78 files);
no-ROM **1306 pass / 130 skip**; final text-program/static-export **14/14**;
diff/whitespace clean. Logs and hash manifests in `%TEMP%/pkmn-a5b7e-cp1/`.
No browser/build run for the data-only change. Follower dependency reported:
result PrintText runs the first post-transfer sprite update; exact hidden-slot
respawn needs eligibility/status/coverage integration, to confirm before CP3.
Committed locally with this handoff; nothing pushed.
**STOP: CP2 has not started. Wait for the user's confirmation.**

### 2026-10-15 (A5b7e CP1 implementation plan only) — Codex/Sol

Read approved note 49 and DECISIONS #58, the current PC/session/follower code,
the Bill's PC tile-copy/menu/follower ASM and the text-program fixtures. Added
`notes/50-a5b7e-cp1-plan.md`: source timing trace, follower integration contract,
the two missing text-program registrations, deterministic regeneration and
verification. Confirmed both proposed text addresses against pret's symbol
branch. The current UI and ordinary sprite helpers skip hidden followers; CP1
must resolve withdrawal's spawn boundary before later implementation.
No runtime code, tests or generated files changed; no verification suites run
for this documentation-only plan. Whitespace and the final diff checked.
**Stop: wait for the user's go-ahead for CP1. After CP1, ask again before CP2.**
The user's sequential-work instruction applies despite the parent plan's approval.

### 2026-10-15 (O-27 answered) — the user, recorded by Claude

The user approved all five A5b7e decisions ("1 yes, 2 yes, it should save the game, 3 yes, 4 yes, 5 sol") →
DECISIONS #58. That means:
- the cartridge's Bill's PC now;
- Change Box saves the game;
- STATS uses the existing pages, and the StatusScreen port becomes its own slice after A5b7g;
- F-1/F-2 are fixed here and N-4 is closed;
- Sol implements.

PLAN's E2 no longer holds Bill's PC. Note 49 is marked approved. Docs only.
**Next: Sol implements A5b7e (`notes/49-a5b7e-plan.md` §6, CP1–CP5), then Claude reviews.** Nothing pushed.

### 2026-10-15 (A5b7e plan) — Claude

At the user's request ("ultrathink and make a plan for A5b7e"), I traced Bill's PC against `BillsPcMenu` and
A5b7d's bridge and wrote `notes/49-a5b7e-plan.md`. Sources: all of `bills_pc.asm`, `pc.asm`, `ChangeBox` /
`DisplayChangeBoxMenu`, `DisplayListMenuID` (PCPOKEMONLISTMENU), the starter-Pikachu helpers, the happiness
table and `PrintPCBox`. Findings:
- **Bill's menus are silent.** The Bill's branch never clears the PCMainMenu flag.
- **The menu has six entries** (PRINT BOX included), an empty bottom box and a BOX No. box. There are no
  question texts: WhatText and the Which… texts are unreferenced in Yellow.
- **Withdraw and deposit go through DEPOSIT/WITHDRAW–STATS–CANCEL,** not YES/NO.
- **Release NO returns to the list on the same row.**
- **The starter can't be released.** DEPOSITED happiness applies only to the starter.
- **Change Box warns, chooses (typed while the BG transfer is off) and saves the game.**
- **Every Bill's PC text is already extracted** except PRINT BOX's NoPokemonText (sym addresses are in the
  plan).
- **F-1, a gap in my A5b7d plan:** `DisplayListMenuID` and the YES/NO clear `BIT_NO_TEXT_DELAY`, so the item
  PC's texts after a list should type; today they are instant.
- **F-2:** field medicine binds mixed-case nicknames.

No code change. **Next: the user answers O-27 and picks the implementer.** Nothing pushed.

### 2026-10-15 (context and codebase study) — Claude

The user asked for a read of the whole codebase and the context files. Read all seven context files, the eight
subsystem ARCHITECTURE docs, and all of `game/src`: main, core, input, renderer, text, script, overworld,
pikachu, story, audio, menus, battle, the `rom/` extraction system, debug, `scripts/extract_dev_data.ts`, and
the test helpers. The 78 test files were listed but not read in full. One small find, for A5b7g (cleanup):
`SFX_NAMES` in `rom/index.ts` (which has duplicates) and in `scripts/extract_dev_data.ts` disagree. The dev
script also writes `poisoned`, `shrink`, the four teleports, `ss_anne_horn`, `trade_machine` and
`safari_zone_pa`. This is harmless because `static/` mirrors `data/`'s JSON. Study only: no slice claimed, no
code or generated data changed, gates not re-run (baseline still 1436/1436, no-ROM 1306/130).
**Next: Claude plans A5b7e (Bill's PC).** Nothing pushed.

### 2026-10-15 (A5b7d play-test) — the user, recorded by Claude

The user: "i checked and all works well" (note 47 §7, the cursor fix, and the Mart/bag glance from note 48 N-1).
**A5b7d is done.** Context files updated. Docs only. **Next: Claude plans A5b7e (Bill's PC).** Nothing pushed.

### 2026-10-15 (A5b7d F-1 fix) — Claude

At the user's request, fixed note 48 F-1 in `menus/pc.ts`: ▷ only in PlayerPCMenu on A without B; the
main menu keeps ▶. Three tests in `menus/pc.test.ts` (Oak keeps ▶, B keeps ▶ through turn-off, A on LOG OFF
shows ▷); the first two fail with the fix reverted. ROM 1436/1436, no-ROM 1306/130, typecheck/build/diff
check clean. **Next: the user play-test (note 47 §7 + glance at the Mart and bag).** Nothing pushed.

### 2026-10-15 (A5b7d review) — Claude

Reviewed Sol's A5b7d (`notes/48-a5b7d-review.md`). Re-ran the gates: 1433/1433, no-ROM 1303/130,
typecheck/build/diff check clean. Traced players_pc / pc / oaks_pc / DisplayPCMainMenu / TossItem_;
everything matches except **F-1**: PCMainMenu never places ▷, and PlayerPCMenu places it only after the
B test, so the main menu (and B in the item PC) keep ▶; ours draws ▷. Seven extra mutations all caught.
A probe confirmed that Buffer2 after Oak's PC is harmless (TextBoxBorder blanks the interior). Docs only.
**Next: fix F-1, then the user play-test.** Nothing pushed.

### 2026-10-15 (A5b7d CP5 — verification and review handoff) — Codex/Sol

Final ROM suite **1433/1433**, no-ROM **1303 pass / 130 skip**, 78 files;
typecheck/build clean. Eight production self-mutations caught and restored
(sound, typed item text, remove-before-add, outer wait, main/parent cursors,
turn-on wait order, transparent tiles). CP1's setup-twice manifest covered all
873 generated files; final ROM tests verify the exports still match.

The muted spare-port browser found invisible menu cells: ScreenTiles' painter
used transparent font glyphs and had no border mapping. `drawScreenTile` now
paints each transferred cell, including blanks and the six source borders;
the shared PC/Mart host and bag use it. Added an actual-renderer regression;
visually checked Red's menu and the four-entry Pokécenter menu. Browser script,
screenshots and results are in `%TEMP%/pkmn-a5b7d/`; no test hooks committed.
Full browser flow/result details are in note 47 §9.

Oak's rating remains the approved gap, Bill's screen remains the A5b7e bridge.
Note 46 N-4 was revisited: PartyMenuInit uses the saved cursor without clamping,
and BillsPCMenu resets it to zero. The old bridge still has its own cursor;
port that shared-state behavior in A5b7e with Bill's menu, then remove/audit the
PartyMenu clamp. No party/storage mechanics changed in this slice.
**STOP: ask the user to check STATUS and review.** Nothing pushed.

### 2026-10-15 (A5b7d CP4 — retirement and integration) — Codex/Sol

Removed PcMenu/PokecenterPcMenu, main's legacy states/actions/render cases and
their UI-entry entries. The three old inventory-caller tests moved to actual
PcSession flows (including duplicate-slot retry/toss); SELECT swap is covered.
Nine production-dispatch tests use hidden events and real per-tick keys: both
facings/openings, first print +20/glyph +23, taps on three consecutive idle
frames, full withdraw/return/close, protected sound/Hold, Bill bridge and render
purity. Assertions monitor one transfer and no competing text/menu Joypad owners.
Main's existing scriptEnded path preserves follower refresh after storage.
Typecheck clean; full no-ROM run before the final three coverage additions:
1299 pass / 130 skip (78 files); focused PC tests including additions 36/36.
Next CP5: full final gates, mutations, spare-port muted browser, docs and handoff.

### 2026-10-15 (A5b7d CP3 — Pokécenter PC) — Codex/Sol

ActivatePC now uses the box-less opening, typed turn-on/preamble, after-prompt
sound wait, Delay3, source main-menu layouts and silent input. Nested PlayerPC
returns without cycling power; main returns at cursor 0. Oak's new programs
run typed with silent YES/NO and waitbutton closure; DisplayDexRating remains
the approved gap. Bill/SOMEONE preambles enter today's BillsPcMenu behind a
full-screen bridge, preserving Change Box through a storage callback. Nine
additional real-input tests cover flags/layouts, Delay3/read anchors, sound
order, nested exit, both Oak answers, both Bill names/current box and B+A logoff.
PC/bag/Mart 57/57; typecheck clean. Next CP4: retirement and dispatch integration.

### 2026-10-15 (A5b7d CP2 — Red's PC) — Codex/Sol

Added PcSession and RED_PC's retained hidden-event script. Source-matched typed
turn-on, silent/no-delay item menu with remembered parent cursor, shared lists
and plain quantities, withdraw/deposit/toss, atomic failures and source empties,
selected duplicate-slot removal, sound waits, Buffer2 restoration and outer-wait-free
exit. Fifteen real-input session tests pin P+6/M+19/Q+4, menu silence, both
sound waits, full inventories, key/HM refusal, quantity cancel, toss NO/YES and
the empty-slot reset. PC/bag/Mart 48/48; typecheck clean. Next CP3: Pokécenter
main menu, nested item PC, Oak and Bill bridge. Legacy retirement stays CP4.

### 2026-10-15 (A5b7d CP1 — plumbing and data) — Codex/Sol

User reassigned implementation from Grok to Codex/Sol. Read note 47,
players_pc/pc/oaks_pc/hidden-event ASM and TossItem_/silent input behavior.
Generalized the retained slot through MenuSession; factored TossItem_ source
inventory/confirmation/removal helpers. Silent YesNoMenu retains read/tail
timing and defaults to sound. Six Oak-PC symbols independently confirmed
against pret's sym branch. Focused menu/Mart 51/51, ROM text/export 14/14;
typecheck clean. Setup twice identical across 873 files; only text-program
mirrors change from baseline. Next CP2, then CP3–5; stop for user review.

### 2026-10-15 (O-26 answered) — the user, recorded by Claude

The user approved all four A5b7d decisions ("yes to all") → DECISIONS #57. The user then picked **Sol** to
implement ("sol will implement"). Note 47 marked approved. Docs only.
**Next: Sol implements A5b7d (`notes/47-a5b7d-plan.md` §6, CP1–CP5), then Claude reviews.** Nothing pushed.

### 2026-10-15 (A5b7d plan) — Claude

At the user's request ("ultrathink and make a plan for A5b7d"), traced `players_pc.asm`, `pc.asm`,
DisplayPCMainMenu, OpenOaksPC, DisplayDexRating and both hidden-event entries against `pc_menu.ts` /
`pokecenter_pc_menu.ts`, and wrote `notes/47-a5b7d-plan.md`. Findings:
- **Silent buttons:** `BIT_NO_MENU_BUTTON_SOUND` silences every menu in both PCs, even YES/NO; only
  text prompts beep.
- **No-delay text** inside PlayerPCMenu.
- **Sounds:** `turn_on_pc` starts before the text (the Pokécenter waits for it after the prompt);
  `enter_pc` before each child; `withdraw_deposit` after add-then-remove; `turn_off_pc` + wait on
  exit.
- **Both PCs close via HoldTextDisplayOpen** (no outer wait).
- **The auto box:** on for Red's PC, off for the Pokécenter's.
- **Cursors:** PlayerPCMenu reopens on the last entry, the main menu at the top.
- **Oak's PC:** the menu shows PROF.OAK's PC once you have the Pokédex. Its three texts aren't
  extracted (sym addresses in the plan).
- All item-PC texts are already extracted.

No code change. **Next: the user answers O-26 and picks the implementer.** Nothing pushed.

### 2026-10-15 (context and codebase study) — Codex

User requested reading the codebase and context files. Read the entry-point
rules, live handoff, project goals, roadmap, conventions, architecture and
recent decisions/review; surveyed the subsystem architecture docs. Traced
main initialization/state dispatch, frame/pass clocks and background ticking,
overworld actions, retained text/script contracts, bag/field medicine, existing
PC menus, save schema and development extraction/configuration.

Study only: no implementation slice claimed and no engine/generated-data
changes. Tests/build/setup were not rerun; the recorded reviewed baseline
remains **1393/1393** with ROM, **1263 pass / 130 skip** without ROM. Older
summary counts lag STATUS and the latest review. **Next: Claude plans A5b7d**
(item and Pokécenter PCs); A5b7c is complete and user-verified. Study handoff
committed locally; nothing pushed.

### 2026-10-15 (A5b7c2 play-test) — the user, recorded by Claude

The user: "just tested and it all works well" (note 45, Verification: Potion, Antidote, a no-effect Potion,
the SWITCH prompt, the Parcel). **A5b7c2 is done, and with it A5b7c.** Context files updated. Docs only.
**Next: Claude plans A5b7d.** Nothing pushed.

### 2026-10-15 (A5b7c2 review fixes) — Claude

At the user's request ("make a plan and apply the fixes yourself"):
- **F-1:** the item-use party menu reads every frame via `readJoypad`/`isPassPressed`, with Delay3
  only after an unwatched key. In useItem mode A suppresses movement and B wins over A
  (HandleMenuInput_/HandlePartyMenuInput).
- **F-2:** a frozen row picture (`PartyRowOverride`: pre-use color and status, animated bar and
  number) until the result redraw, which also erases the cursor. The chosen row shows ▷ (N-2).
- **F-3, found while fixing:** a real-input probe showed the result message never appeared. The
  text box was active but empty, because nothing ticked it in the result phase. The bag's
  `present()` now ticks it for every field-medicine PrintText.
- **Tests:** `menus/field_medicine_input.test.ts` (4) uses the real per-tick input module, and 3
  result-screen cases cover the text appearing all at once (N-1), the frozen color and status,
  and the cursor. Each fix was reverted once to confirm its test fails (7/7 caught).

ROM 1393/1393 (75 files), no-ROM 1263/130, typecheck/build/diff check clean. No browser play; the
user play-test is next. Nothing pushed.

### 2026-10-15 (A5b7c2 review) — Claude

Reviewed Grok's five A5b7c2 commits against note 45 and the ASM. `notes/46-a5b7c2-review.md`: data, HP-bar
math (floor, ÷4, low-byte divisor, 27/10 colors, col-13 fraction), the UpdateHPBar2 schedule (74 and 30
frames hand-checked), ItemUseMedicine outcomes and the P+19/P+22 return are right. Gates re-run: ROM
1386/1386, no-ROM 1256/130, typecheck/build clean, setup re-run no diff; 11 of 12 mutations caught (N-1:
result no-delay unpinned). **F-1:** `FieldMedicine.choose()` polls every third frame, so taps on two of
three frames are lost (a real-input probe confirmed it; the test rig latches `isPressed` until read, which
hid it). **F-2:** the bar's color follows the live pixels during the animation; on the cartridge the color
is a palette set only at the redraw. **Next: F-1/F-2, then the user play-test.** Nothing pushed.

### 2026-10-15 (A5b7c2 implemented) — Grok 4.7

Implemented `notes/45-a5b7c2-plan.md` and stopped after CP5 for Claude's review. CP1 `a21d718` extracts `heal_hp` and `heal_ailment` (bank `$1f` copies match) and `ItemUseNotYoursToUseText`, routes OAK'S PARCEL to it, and adds the missing cursor and toss-2 tests. CP2 `188a4a4` is `hp_bar.ts`: floor length, pixel color, the increase schedule, and the party fraction at column 13. CP3 `eb0d1f3` is the party menu's `useItem` mode, `wPartyAndBillsPCSavedMenuItem`, and the Normal/SWITCH programs. CP4 `784607e` is `field_medicine.ts` and deletes `item_menu.ts`. ROM **1386/1386** (74 files), no-ROM **1256/130**, typecheck and build clean. Spare-port smoke was a page load on `http://127.0.0.1:5199/` only; the canvas flows are pinned in the tests, not played. **Stop for review.** The play-test is note 45 Verification (Z = A, X = B, `http://127.0.0.1:5173/`). Do not start the healing machine, V2, or the intro animation. Nothing pushed.

### 2026-10-15 (A5b7c2 plan) — Claude

At the user's request ("ultrathink and make the plan for A5b7c2"), did note 43 §4's trace (DisplayPartyMenu,
RedrawPartyMenu_, HandlePartyMenuInput, ItemUseMedicine, UpdateHPBar2/GetHPBarLength/GetHealthBarColor,
StartMenu_Item's return, StartMenu_Pokemon's prompts, ModifyPikachuHappiness, RespawnOverworldPikachu)
and wrote `notes/45-a5b7c2-plan.md`. Findings:
- **The HP bar:** floor not ceil (÷4 above 255 max HP, min 1); color by pixels (27/10); the party
  fraction at col 13, not 12.
- **UpdateHPBar2:** 1 frame per HP step plus 2 per pixel, printing the pre-step HP, then 6 frames.
  Corrects note 43, which said steps without a pixel change cost nothing.
- **Field use:** under a white palette (visible R+12, read R+15); the result phase E+1..E+9,
  50 frames, a silent wait; the bag reappears at P+19 (`LoadGBPal`), read P+22.
- **Happiness:** for the starter Pikachu only, before the effect check.
- **Full Restore:** at full HP with a status it becomes Full Heal.
- **Addresses:** the Parcel's ItemUseNotYoursToUseText `$03:$6504` / `$2D:$6D92`; heal_hp
  `$02:$41A7`, heal_ailment `$02:$41AA` (to confirm against pret's sym).

The user approved and chose Grok to implement. Docs only. **Next: Grok implements A5b7c2.** Nothing pushed.

### 2026-10-15 (A5b7c1 play-test) — the user, recorded by Claude

The user: "all works fine" (note 43 §3.5). **A5b7c1 is done.** Docs only. **Next: Claude plans A5b7c2.**
Nothing pushed.

### 2026-10-15 (A5b7c1 review) — Claude

Reviewed Grok's four A5b7c1 commits against note 43 §3/§3.6 and the ASM. `notes/44-a5b7c1-review.md`:
**passed, no code fix.** Gates re-run: ROM 1348/1348 (71 files), no-ROM 1225/123, typecheck/build/diff
check clean. Ten mutations: eight caught, one equivalent, and two test gaps (N-1 the saved bag cursor
across close/reopen, N-2 tossing more than one). F-1: the Parcel's USE text is `ItemUseNotYoursToUse`
("This isn't yours to use!"), not NotTime. The plan was wrong; Grok flagged it. The program needs
extracting, so it goes to c2's data checkpoint. **Next: the user play-test.** Nothing pushed.

### 2026-10-15 (A5b7c1 implemented) — Grok 4.7

Implemented note 43 §3, including §3.6, and stopped after CP5 for review. CP1 `bb1846b` moves the list cursors into `list_state.ts` and zeroes them when a removal empties a slot (F-2), and pins the merge reset, the A/B re-arm of 5, and a lone `writeNumber` 0. CP2 `ef24017` is the bag list, USE/TOSS (B before A), and the return to START. Toss and field USE are both in `aecdc3d`: quantity, IsItOK, YES/NO, ThrewAway, TooImportant, NotTime for a ball and the parcel, the Town Map returning to `ItemMenuLoop`, and the old field screen for party-menu items. The message box stays up until the bottom third after the list's transfer comes back. ROM 1348/1348 (71 files), no-ROM 1225/123, typecheck and build clean. No browser play-through: the flows are pinned in `bag.test.ts` and `mart.test.ts`. **Next: Claude reviews, then the user play-tests note 43 §3.5 (Z = A, X = B), including the Mart scroll fix. Do not start A5b7c2.** Nothing pushed.

### 2026-10-15 (A5b7c1 made implementation-ready for Grok) — Claude Opus 5.5

The user asked for a plan for the next slice, implemented by Grok. A5b7c1 was already planned (note 43
§3), so Claude re-verified it against `start_menu.asm`, `tilemap.asm`, `palettes.asm`, `inventory.asm`,
`town_map.asm`, `start_sub_menus.asm` and today's code, and added note 43 §3.6. The findings:
- **F-2:** `RemoveItemFromInventory_` resets the list state when a slot empties. The Mart doesn't, so
  CP1 fixes it.
- The bag session owns the one BG tick in `item_menu`.
- The message box must linger through `ItemMenuLoop`'s 10 transfer-off frames.
- The transfer must be left enabled on exit.
- USE/TOSS takes B before A.
- USE dispatch: balls and the Parcel get NotTime, the Town Map returns to the bag, and medicine goes
  through a temporary bridge until c2.
- The Town Map's blank exit frames go to its own audit.
- Heads-up for V2: ESCAPE_ROPE is sold in Pewter.

DECISIONS #56 amended: Grok implements c1. No code change. **Next: Grok implements A5b7c1.** Nothing pushed.

### 2026-10-14 (O-25 approved) — the user, recorded by Claude Opus 5.5

The user approved all five A5b7c decisions ("yes to all") → DECISIONS #56. Docs only. **Next: Sol
implements A5b7c1** (note 43 §3). Nothing pushed.

### 2026-10-14 (A5b7c plan) — Claude Opus 5.5

At the user's request ("ultrathink and plan it now, but we will implement tomorrow"), traced
StartMenu_Item/ItemMenuLoop, UseItem's table, TossItem_, ItemUseMedicine, DisplayPartyMenu/
HandlePartyMenuInput, RedrawPartyMenu_'s messages and UpdateHPBar2 against `item_menu.ts`/
`party_menu.ts`. Wrote `notes/43-a5b7c-plan.md`: gaps H1–H9 (toss's prompt comes before YES/NO and
"Threw away" has no count; NotTime instead of "Can't use that here."; Town Map returns to the bag;
the HP bar moves 2 frames per pixel; "Move to where?" is invented), c1 fully specified in five
checkpoints, c2 at contract level with a trace-first CP1, O-25. All programs are already extracted.
No code change. **Next: the user answers O-25; Sol implements A5b7c1.** Nothing pushed.

### 2026-10-14 (V2 moved up) — the user, recorded by Claude Opus 5.5

The user: "let's move pewter up", choosing "After A5b7 + healing machine". DECISIONS #55: A5b7c–g →
healing machine → **V2** → intro animation → A5c–A5f → V3. Docs only. **Next: Claude plans A5b7c.**
Nothing pushed.

### 2026-10-14 (A5b7b play-test) — the user, recorded by Claude Opus 5.5

The user: "i tested, every check passes" (note 41 §7). **A5b7b is done.** The user noticed the road
north to Pewter is closed: expected, Pewter is V2, after A5 (DECISIONS #44 order). Docs only.
**Next: Claude plans A5b7c** (field items and party, note 39 §1). Nothing pushed.

### 2026-10-14 (A5b7b F-1 fix) — Claude Opus 5.5

At the user's request ("apply f1 yourself and test"): `pokemart.ts` takes A before B on BUY/SELL/QUIT;
new regression test in `story/mart.test.ts` (fails without the fix). ROM 1331/1331 (70 files), no-ROM
1208/123, typecheck/build/diff check clean. Note 42 closes F-1. **Next: the user play-test**, then plan
A5b7c. Nothing pushed.

### 2026-10-14 (A5b7b review) — Claude Opus 5.5

Reviewed Grok's six A5b7b commits against note 41 and the ASM (`pokemart.asm`, `list_menu.asm`,
`swap_items.asm`, `text_box.asm`, `joypad2.asm`, `window.asm`, `print_bcd.asm`, `print_num.asm`,
`print_text.asm`). `notes/42-a5b7b-review.md`: **passed with F-1** (A+B on BUY/SELL/QUIT quits instead
of taking A). Gates re-run: ROM 1330/1330, no-ROM 1207/123, typecheck/build/diff check clean. Ten
reviewer mutations, eight caught; the merge-reset assertion is vacuous (N-1) and the A/B-held repeat
re-arm is unpinned (N-2). N-3 `writeNumber` skips a lone 0 (unreachable now). Grok's "Joypad read twice
on a letter frame" is cartridge behavior (`PrintLetterDelay` spins without `DelayFrame`). **Next: F-1,
then the user play-test.** Nothing pushed.

### 2026-10-14 (A5b7b CP6 — handoff) — Grok 4.7

Finished note 41 §5 CP6. The spare-origin smoke (`http://127.0.0.1:5188/`, muted, disposable save; `http://127.0.0.1:5173/` untouched) bought an antidote, refused a short payment and a full bag, refused TOWN MAP, sold the later POTION slot (the MONEY digit changed before the bag did), swapped with SELECT, sold the remaining POTION stack, left through Thank You, and stepped right. The console had no errors. Six self-mutations were caught and reverted. ROM 1330/1330 (70 files); no-ROM 1207/123; typecheck and build clean. **Stop for review.** The play-test is note 41 §7 (A = Z, B = X). Do not start A5b7c, the healing machine, or the intro animation. Nothing pushed.

### 2026-10-14 (A5b7b CP5 — selling) — Grok 4.7

Implemented note 41 §5 CP5. SELL prints "What would you like to sell?", then the bag list. A key item or HM01–HM05 prints "I can't put a price on that." and returns to BUY/SELL/QUIT with no quantity box. A sale asks the halved total, adds it (capped at ¥999999) and redraws the MONEY box before the purchase sound, and removes that slot when the sound ends. There is no sold message. Selling the last item leaves a CANCEL-only list; the empty-bag text waits for the next SELL. SELECT swaps bag order. Quantity B and NO do not transact, and a scroll is kept. The items defined today match `key_items.asm` (TOWN MAP and OAK's PARCEL). Typecheck clean. Mart tests 16 passed. Full suites wait for CP6. **Next: CP6** (docs, browser smoke, full suites). The user reviews when the slice is reported done; the play-test is note 41 §7. Nothing pushed.

### 2026-10-14 (A5b7b CP4 — buying) — Grok 4.7

Implemented note 41 §5 CP4. BUY prints "Take your time.", then the priced list (first read at L+16, border visible by L+13). A quantity, a silent A, and `PokemartTellBuyPriceText` (the item name and the total; the second line break is the ▼). YES/NO uses the existing menu at (14,7) with the 15-frame tail. YES adds to the bag before subtracting money; the purchase sound waits with no Joypad reads; "Here you are! Thank you!" follows. The MONEY box keeps the old amount until the list redraw at B′+11. Not enough money and a full bag return to BUY/SELL/QUIT with nothing changed, and the retry charges once. A stack of 99 takes the overflow in a new slot. NO, B, and a quantity B do not transact; a scroll survives the quantity B and the cursor returns to the top row. Typecheck clean. Mart tests 8 passed. Full suites wait for CP6. **Next: CP5** (selling). The user reviews when the slice is reported done; the play-test is note 41 §7. Nothing pushed.

### 2026-10-14 (A5b7b CP3 — Mart entry, menu, and exit) — Grok 4.7

Implemented note 41 §5 CP3. The Viridian clerk's second text table (after OAK_GOT_PARCEL) runs the `mart` script: greeting at T+23, then DisplayPokemartDialogue. MONEY and BUY/SELL/QUIT are written on G and show by thirds from G+1; the first menu read is G+3. B or QUIT prints Thank You and keeps ▷ through the outer silent wait, Hold and close; the Mart tiles go away with the message box. Empty-bag SELL prints the prompt, restores the menu and returns the cursor to BUY. The Mart and the text box share one VBlank tick; a letter frame can read Joypad twice as the next letter starts, and the menu never reads on that same frame. `wListScrollOffset` is 0 while the menu is up and restored on exit. `openShop`, the shop state and `ShopMenu` are gone. Typecheck clean. ROM 1316/1316 (70 files); no-ROM 1193/123; build clean. **Next: CP4** (buying). The user reviews when the slice is reported done; the play-test is note 41 §7. Nothing pushed.

### 2026-10-14 (A5b7b CP2 — list menu and HandleMenuInput) — Grok 4.7

Implemented note 41 §5 CP2. `list_menu.ts` is DisplayListMenuID for priced and bag lists: LIST_MENU_BOX, four names, a cursor that stops on the third row, ▼ only while CANCEL is off screen, prices and quantities at the cartridge cells, and SELECT swap/merge/split. The first read is 16 frames in. A fresh Down scrolls at once and arms 30; once that elapses, a held Down scrolls every 6 frames. `menu_input.ts` adds `watchOutOfBounds` and `repeat`, both defaulting off, so the blackboard and Oak's name menu stay as they were. Typecheck clean. Focused tests plus Oak speech and the school: 43 passed. Full suites wait for CP3. **Next: CP3** (mart entry, frames, exit; retire ShopMenu). The user reviews when the slice is reported done; the play-test is note 41 §7. Nothing pushed.

### 2026-10-14 (A5b7b CP1 — screen tiles, transfer switch, quantity menu) — Grok 4.7

Claimed A5b7b and implemented note 41 §5 CP1. `menus/screen_tiles.ts` (border, PlaceString, BCD/number cells that skip rather than blank, Buffer1 including the message box). `BgTransfer.enabled` holds the portion while off; thirds stay 0–5, 6–11, 12–17. TextBox `saveScreen`/`restoreScreen` restores tiles only. `quantity_menu.ts`: both layouts, wrap at 99 and at a stack, priced total with floored halving, silent A/B, first read on the first frame. Typecheck clean. Focused tests plus textbox, Oak speech and the nurse: 79 passed. Full suites wait for CP3, as the plan says. **Next: CP2** (list menu, `watchOutOfBounds`, repeat). The user reviews when the slice is reported done; the play-test is note 41 §7. Nothing pushed.

### 2026-10-14 (O-24 approved) — the user, recorded by Claude Opus 5.5

The user approved all five A5b7b decisions ("yes to all") → DECISIONS #54. The implementer
(Sol or Grok) is the user's pick at handoff. Docs only. **Next: implement A5b7b CP1**
(note 41 §5). Nothing pushed.

### 2026-10-14 (A5b7b plan) — Claude Opus 5.5

At the user's request ("ULTRATHINK and make a plan yourself"), planned the Mart from
`pokemart.asm`, `list_menu.asm`, `swap_items.asm`, `text_box.asm`, `window.asm`,
`joypad2.asm`, `tilemap.asm`, `inventory.asm` and the code. Wrote `notes/41-a5b7b-plan.md`:
eleven gaps (G1–G11), the design (a `mart` text script + `pokemart` session in the display
session; a screen tile model with Buffer1 and the transfer switch; the cartridge list and
quantity menus), frame anchors, six checkpoints, a play-test and O-24. Findings: the buy
price text has a `cont` ▼; the quantity box is silent, has no Delay3 and wraps; selling
shows no message and redraws MONEY before its sound; the list cursor reaches only the
third row, scrolls every 6 frames held, auto-repeats 30/5, and selects on Down while A is
held; the list hides the restored money/message for 10 frames; `purchase` has no audio-bank
caveat; Viridian's inventory matches `marts.asm`, V2 should extract it. No code change.
**Next: the user answers O-24 and picks the implementer.** Nothing pushed.

### 2026-10-14 (A5b7a user check) — the user, recorded by Claude Opus 5.5

The user confirmed note 40's three checks ("yes, I confirm those"): the PC `'s` in one
tile, YES/NO unchanged, a battle contraction in one tile. **A5b7a is done.** Docs only.
**Next: Sol plans A5b7b (Mart)**, then implements; Claude reviews. Nothing pushed.

### 2026-10-14 (A5b7a review) — Claude Opus 5.5

Reviewed `1cfead5`, `943ac7f`, `936bcee` against note 39 §4 and the ASM
(`home/print_bcd.asm`, `print_num.asm`, `text.asm` TX_BCD/TX_NUM). **Passed, no
required fix** (`notes/40-a5b7a-review.md`). Gates re-run: ROM 1299/1299 (66 files),
no-ROM 1176/123, typecheck/build/diff check clean. Six reviewer mutations (zero
fallback back-up, `¥` delay, decimal delays, skip vs. blank, extra-glyph sheet,
deferred `¥`) all caught, all restored. Non-blocking: battle lines now draw single
contraction glyphs too (correct per ROM, added to the user check); column clip vs.
cartridge row wrap and out-of-range decimals throwing are unreachable today.
**Next: the user check in note 40**, then A5b7b. Commit locally; nothing pushed.

### 2026-10-14 (A5b7a CP3 — glyph rendering and final handoff) — Codex/Sol

Common menu text uses the printer's contraction primitive and the extra font
sheet for quotes/ellipsis; `textWidth` measures game pixels. Six Canvas tests;
no unrelated `.length`/layout rewrite or later menu migration. Documentation and
baseline refreshed. Net +57 tests (49 numbers +4 TextBox +6 glyphs −2 obsolete).
Final full gates: **1299/1299 in 66 files**, no-ROM **1176/123**, strict typecheck
and build clean (121 modules, 344.33 kB JS); diff check clean. No setup needed;
ROM static-export/source-program checks passed and generated files unchanged.

Three reverted production mutations caught: BCD flag polarity 18 failures,
standalone noDelay forwarding 3, static glyph tokenization 2. SHA-256 confirms
exact restoration; final focused numeric/TextBox/menu-render suite 89/89.
Isolated muted Chrome :5188: opened the real Pokécenter PC, inspected its single
tile contractions; rendered actual PC/YesNo/common glyph and existing battle
action/text functions with main paused. Six screenshots inspected; no page
exceptions or unexpected resource failures. Expected favicon/indoor-wild 404s
recorded in note 39. Scratch artifacts in `%TEMP%/pkmn-a5b7a-browser/`; no
permanent hooks. Storage cleared, Chrome and spare server closed; :5173 untouched.

**Stop for Claude's review, then the user's quick visible check** (note 39's
result; Z=A, X=B). No A5b7b begun. `game/.gitattributes` retained (#53).
Commit locally; nothing pushed.

### 2026-10-14 (A5b7a CP2 — standalone no-text-delay calls) — Codex/Sol

`printStandalone` now forwards its explicit noDelay flag through the existing
PrintText path. Four integration tests pin Delay3, retained BG transfer, numeric
bindings, native prompt/sound waits, actual-read history across repeated calls,
and unchanged default typing used by Oak. Focused TextBox/Oak/display-command
suite **58/58**; strict typecheck clean. No menu caller migrated. **Next: CP3
common glyphs and final gates.** Commit locally; nothing pushed.

### 2026-10-14 (A5b7a CP1 — numeric text operands) — Codex/Sol

Implemented note 39 §4 CP1: runtime number bindings, source BCD flags/currency/
digit delays and untouched skipped cells, immediate TX_NUM, and minimal cursor/
glyph primitives. Extractor/schema/generated files unchanged. Invalid values or
wrong binding kinds fail with their source label instead of coercing strings.
Added 49 numeric cases and removed the two now-obsolete unsupported-op cases.
Focused printer/runner/number suite: **94/94**, strict typecheck clean. Full
baseline remains pending the final gates. **Next: CP2 standalone no-delay calls.**
No later A5b7 slice started. Commit locally; nothing pushed.

### 2026-10-14 (O-23 approved; `game/.gitattributes` tracked) — Claude Opus 5.5

Checked note 39's main claims against the disassembly and the code. They hold:
BCD bit 7 hides leading zeroes, BCD digits have letter delays and HP numbers don't,
the 30+10 save delay and post-save order, Mart's outer wait versus the PCs going
straight to `HoldTextDisplayOpen`, the PCs' and party menu's no-text-delay flags,
`printStandalone`/`drawText`/SELL filter. The user: "yes, please mark everything as
approved". Recorded as DECISIONS #52 (seven slices, Sol implements/Claude reviews,
§6 scope limits, A5b6's gate approved, so A5b6 is done). The user also asked that the
untracked `game/.gitattributes` be part of the repo: committed, DECISIONS #53. Staging
it changed no working-copy file. Docs only; no tests rerun (baseline 1242/1242).
**Next: Sol implements A5b7a** (note 39 §4). Commit locally; nothing pushed.

### 2026-10-14 (A5b7 plan) — Codex

At the user's request, traced remaining menu consumers and the local disassembly
and wrote `notes/39-a5b7-plan.md`. Proposed A5b7a–g with an implementation-ready
three-checkpoint A5b7a. Findings: BCD suppress-zero flag and digit delays versus
instant decimal HP output; PC no-delay scope and Hold-only exits versus Mart's
outer wait; source buy/sell questions; save's 40-frame initial delay, timed
sound/return sequence and Hold/Close instead of redisplaying START. Required
carry-over: note 36 N-3, migrating A6e nurse tests off legacy text before removal.
Recorded explicit storage/Change Box/audio boundaries and the observed Full
Restore branch bug, without changing gameplay or promoting deferred work.

O-23 awaits approval; A5b6 user play-test remains unconfirmed. No implementation
slice claimed, no code/generated-data changes, no tests/build rerun for this
docs-only plan. Baseline verified earlier today remains 1242/1242 and clean
typecheck. Existing untracked `game/.gitattributes` untouched/excluded.
**Next:** user reviews note 39 and confirms A5b6's gate; then claim only the
approved first slice. Commit locally; nothing pushed.

### 2026-10-14 (context and codebase study) — Codex

User connected remotely and requested codebase/context study. Read the root entry
point and current handoff, project/conventions/roadmap/architecture, decisions and
historical context, subsystem architecture docs, and the latest A5b6 review.
Traced static-only startup, main state dispatch, fixed-rate ticking and two-frame
overworld passes, interaction dispatch, text program execution, and the migrated
school/Town Map handlers and shared menu input.

Verified today: `npm run typecheck` clean; `ROM_PATH=pokeyellow.gbc npm test`
**1242/1242 across 64 files**. No browser play-test or build rerun. Study only:
no implementation slice claimed, no engine/generated-data changes. Existing
untracked `game/.gitattributes` left untouched and excluded from this commit.
Some dated summaries still carry older counts; the live baseline and latest
review remain authoritative. **Next: user play-tests A5b6** using note 38's four
checks, then A5b7 planning. No later slice started. Nothing pushed.

### 2026-10-13 (A5b6 review pointers) — Grok 4.7

The review commit (`e40474f`) updated STATUS, the PLAN progress sentence and CLAUDE.md. This commit closes the remaining current pointers: PLAN's A5 row, PROJECT's state bullet, DECISIONS #51 and the CONVENTIONS test-suite bullet. All four now say A5b6 is reviewed (`notes/38-a5b6-review.md`, passed) and waiting on the user play-test. ARCHITECTURE's baseline was already 1242. Older session-log lines that say "next: plan A5b6" are history. No code change. Nothing pushed.

### 2026-10-13 (A5b6 review) — Grok 4.7

Claude was unavailable, so this session is the review the slice stopped for: `notes/38-a5b6-review.md`. **Passed. No required fix.** Re-ran the gates from `2f08803`: typecheck clean, ROM 1242/1242 (64 files), no-ROM 1119/123, build clean (121 modules, 342.82 kB JS, gzip 101.23 kB), `git diff --check` clean. No setup run; no extractor or generated file is in the slice, and the ROM suite's static-export test passed. Did not repeat the :5188 browser smoke.

Traced the notebook (+23, Text5's arrow-less wait, no outer wait, close 13), `HandleMenuInput_` (Delay3, no wrap, no tail), the blackboard (B/RIGHT/LEFT/item, Text2 `noDelay`, close 13), the Town Map double close (glyph +20, white 20, font-loaded 9/11/13 then full reload 14/17/22, Hold, return latch) and Oak's seven programs (glyph +3, cue then 2B, custom +6/+9, Text3 into shrink on the return tick, A-only name menu). YesNoMenu left as A5b5c fixed it. Intro fade/slide/shrink lengths left for #51.

Seven production mutations, each reverted, tree clean after the last. Six were caught (unconditional (18,16) clear; delay 0; wrap; second close without `reload: 'full'`; Text3 never reaching shrink; `cry` dropping 2B). M7, deleting `uiEntry.opened(true)` on the Town Map return, failed nothing (N-1). N-2: wrapping and out-of-bounds stay hardcoded off until a caller needs them.

**Stop for the user play-test** (note 38). No A5b7, healing machine or intro animation started. Nothing pushed.

### 2026-10-13 (A5b6 CP5 - cleanup and final handoff, this commit) - Codex/Sol

Retired legacy yesNo union/handler/state; retained yesNoChoice, text/textButtonWait/closeText. Confirmed CP2/CP3 removed BlackboardMenu/state, pendingTownMap and TextBoxOptions.close. Note 24 inventory, baselines and subsystem docs updated. Implementation result at bottom of note 37, including CP4 3aa238c, all test edits, seven reverted production mutations and browser method/counts.

Final gates: ROM 1242/1242 (64 files), no-ROM 1119/123; typecheck/build/diff check clean; 121 modules, 342.82 kB JS. No generated changes or setup run. Uninterrupted muted isolated :5188 Chrome: notebook three NO exits/full read (+23, menu +3/15, close 13); blackboard all headings/columns/top/QUIT/B (+23, instant question +3, menu +6, close 13); all three house maps with A held/B (+20, white/font 20, closes 9/14, 11/17, 13/22, two trailing updates, no return opening update); both intro naming paths through Red's room (seven programs +3, cue/2B, retained fades/shrink, custom +6/+9, name menu +3, Text3 into shrink same tick, no idle Oak reads). Fourteen flows, zero console errors; canvas snapshots inspected. Scratch tick/audio clock follows GB rate and yields for pending sound loads; no product hooks committed. Storage cleared; Chrome/spare server closed; user :5173/saves untouched.

Stop for chosen reviewer/note 38 and then the user play-test. No next slice begun; never pushed.

### 2026-10-13 (A5b6 CP4 - Oak speech, this commit) - Codex/Sol

Re-derived PrintText and both naming paths from the ASM; custom return is ClearScreen 3 + Delay3 3, then glyph +3. Added TextBox.printStandalone, seven program calls, declared Pikachu cue and complete 2B, retained boxes and BG transfers through fades/slides/menu/shrink, ClearScreen dismissal, A-only MenuInput, and no idle main joypad sync. Animation timings/sounds remain the approved separate slice.

Added 17 sequence tests. ROM 1242/1242 (64 files), no-ROM 1119/123, typecheck/build/diff check clean; 121 modules, 343.17 kB JS. One ASM comparison timed out while the build ran concurrently; the unchanged standalone full suite passed. Seven reverted production mutations caught: missing standalone Delay3 (9), missing cue/2B (2), extra final press (1), custom return +5 (2), watched B (1), idle joypad sync (1), missing retained BG transfers (1). No generated change. Next CP5 cleanup/docs/final muted browser smoke; no push.

### 2026-10-13 (A5b6 stopped after CP3; handoff to Codex) — Claude Opus 5.5

The user asked Claude to stop and hand the rest to OpenAI Codex. CP4 had only begun (an untested
`TextBox.printStandalone`); it was reverted, so the tree is clean at `3689f23`. The handoff is at the bottom of
`notes/37-a5b6-plan.md`: commits, tests, mutations, the CP3 browser probe method, the CP4 design and the CP5 list.
CLAUDE.md, CONVENTIONS and ARCHITECTURE baselines now say 1225/1225 (no-ROM 1102/123); the subsystem docs are
CP5's. The spare Vite server on :5189 was stopped (it hit its background time limit); the user's :5173 and saves
were never touched. **Next: Codex claims A5b6 CP4 (Oak's speech), then CP5.**

### 2026-10-13 (A5b6 CP3 — the Town Map sign) — Claude Opus 5.5

The HOUSE wall map ($3D) dispatches `TOWN_MAP_TEXT` (`getBookshelfScript`) to `buildTownMapSignScript`: direct text
+20, `promptButton` ▼/beep, white-out 3 + font copy 17, the existing Town Map via a `townMap` script action (main
returns into the script and pre-sets the UI-entry edge), `displayCloseInPlace` (font-loaded close, white until its
update), Hold, `displayClose {reload: 'full'}` (`fullReloadCloseFrames`: Blue's House 14, trade house 17, Nickname
House 22; outdoors 5). `pendingTownMap` and `TextBoxOptions.close` are gone. +10 tests (`town_map_sign.test.ts`);
the transitional textbox test is replaced. ROM 1225/1225, no-ROM 1102/123, typecheck/build/diff check clean. Five
mutations caught. Muted headless Chrome on :5189 with a per-tick probe (Date.now wrapper, scratch only): all three
houses, opening 20, white 20, first close 9/11/13, B exit Hold + full close 17, zero console errors. Next: CP4.

### 2026-10-13 (A5b6 CP2 — HandleMenuInput and the blackboard) — Claude Opus 5.5

`menus/menu_input.ts` ports `HandleMenuInput_` (Delay3 then one read a frame, no wrap, unwatched keys re-arm Delay3,
A/B sound, watched keys return with no tail). The blackboard is a hidden-event builder (`story/hidden_events.ts`):
`menuBox`, `printText {noDelay}`, `menuInput` (its `then` splices the next loop), `restoreSavedScreen`; B/QUIT, Hold,
close 13. `BlackboardMenu`, the `blackboard` state and `openBlackboard` are gone. +10 tests (`menu_input.test.ts` 5,
`school.test.ts` +5). ROM 1215/1215, no-ROM 1092/123, typecheck/build/diff check clean. Mutations caught: wrapping
(2), Text2 with delays (3), no initial Delay3 (5), LEFT ignored in its own column (1, after adding the no-heading
assertion that first let it through). Next: CP3, the Town Map sign.

### 2026-10-13 (A5b6 CP1 — the notebook and N-1) — Claude Opus 5.5

The user approved O-22 ("go"; DECISIONS #51) and asked Claude to implement today. CP1: the notebook is one display
(`story/hidden_events.ts`): four PrintTexts, three `TurnPageText` + A5b5c yes/no, Text5's own `text_waitbutton`,
no outer wait, Hold, close 13. N-1: `TextScreen.manual` clears (18,16) only for the arrow form. +10 tests
(`story/school.test.ts` 8, `text_runner.test.ts` 2). ROM 1205/1205, no-ROM 1082/123, typecheck/build/diff check
clean. Mutations caught: an outer wait on the notebook (5 tests), the unconditional clear (1). Next: CP2.

### 2026-10-13 (A5b6 plan) — Claude Opus 5.5

Planning only, Markdown only: `notes/37-a5b6-plan.md`, this file and PLAN.md's A5 line. Read the context files, the
A5b plan (note 23), the A5b5c plan/review, the notebook, blackboard, Town Map sign and Oak's speech ASM, and the
TypeScript they touch. Not run: typecheck, tests, build, setup, browser (the 1195/1195, 1072/123 baseline stands).

Findings beyond note 23: Pikachu's intro text is missing its second half (`_OakSpeechText2B`); the Town Map sign
closes the display twice (`jp CloseTextDisplay` inside the handler, then Hold and a full-reload close: 14/17/22
frames in Blue's House, the Route 2 trade house and the Nickname House); the blackboard wraps where the cartridge
doesn't, and a non-watched key re-arms `HandleMenuInput`'s Delay3; Oak's final `done` text has an invented press;
the intro boxes vanish before fades. No generated-data change needed. **Next:** the user answers O-22; then Sol
claims A5b6.

### 2026-10-12 (wrap-up) — Claude Opus 5.5

End of day. A5b5 is done: A5b5c reviewed (note 36), user-verified (all six points) and its F-1 checked (`ee148fa`).
Context files brought up to date: PLAN.md (A5 row, A5b progress, V2 preceded by the healing-machine slice, V5's
trim candidate now only the padded tileset reads), PROJECT.md, CLAUDE.md, STATUS. Working tree clean; dev server
stopped. **Next session: Claude plans A5b6** (school notebook, Town Map, Oak's speech; start from
`notes/23-a5b-plan.md` and the legacy `text`/`yesNo`/`textButtonWait`/`closeText` callers listed in
`story/ARCHITECTURE.md`); the A5b7 plan must also carry note 36 N-3.

### 2026-10-12 (A5b5c F-1 check) — Claude Opus 5.5

Checked Sol's `7839e37` against note 36 F-1: B gives NO without moving the drawn ▶, test checks all 15 frames, docs
and N-4 fixed. Gates re-run (typecheck, ROM 1195/1195, no-ROM 1072/123, build); my mutation (B moves the cursor
again) fails the B render test; reverted. F-1 closed in note 36. **A5b5 is done.** Next: plan A5b6.

### 2026-10-12 (A5b5c F-1 follow-up, this commit) - Codex/Sol

Re-read HandleMenuInput_ and DisplayTwoOptionMenu: B chooses NO without PlaceMenuCursor. Removed the cursor write; answer remains NO for B and A+B. Corrected the existing render test to check y=64 on each of the 15 visible frames, with no reads and return on tick 15. The corrected test failed on the old production code and passes with the fix. Corrected menus architecture and N-4's ui_entry comment; optional N-2 removals left for later.

Gates: typecheck/build/diff check clean; ROM 1195/1195 (60 files), no-ROM 1072 pass / 123 skip (unchanged baseline); setup twice, no generated changes. Muted isolated :5188 browser, real story/menu/render code stepped deterministically: YES+B, HEAL+B, NO+B and YES+A+B all select NO, preserve identical cursor pixels on every one of 15 frames, and close on tick 15. Zero browser errors. Isolated storage cleared; Chrome/spare Vite closed; user :5173/saves untouched.

Stop for Claude to check this one small local commit against notes/36-a5b5c-review.md. No next slice started; never pushed.

### 2026-10-12 (A5b5c play-test) — the user, recorded by Claude Opus 5.5

The user play-tested A5b5c: "it all went well, all 6 points checked off successfully" — Viridian Forest balls
(BUG-1 gone), Oak's facing and Lab music, Pokécenter first visit / second visit / CANCEL, the caterpillar youngster's
YES and NO. A5b5c is done except F-1 (Sol, one small commit; Claude checks it). Then plan A5b6.

### 2026-10-12 (A5b5c review) — Claude Opus 5.5

Reviewed Sol's five A5b5c commits in `notes/36-a5b5c-review.md`: **passed**, one small fix F-1 (P3) that does not
block the play-test. Re-ran every gate: setup twice (tree clean both times), typecheck, ROM 1195/1195, no-ROM
1072/123, build. Traced CP3 against `HandleMenuInput_`/`DisplayTwoOptionMenu`/`_Joypad` and CP4 line by line against
`pokecenter.asm`. Five production mutations (extractor ×16, 14-frame tail, box up during the bow, flag after
ShallWeHeal, still sprites using their facing rows) were each caught; reverted. F-1: after B the cartridge leaves the ▶
where it was for the 15 frames (no `PlaceMenuCursor`); the TS moves it to NO and a test pins that. Notes: N-1 map music
now restarts after the silent machine (faithful step, plan had put it with the machine slice); N-2 self-mutating tests;
N-3 the A6e fixture needs real sessions when A5b7 retires `text`; N-4 stale comment; N-5 old saves see "Shall we heal"
once. Updated STATUS, CLAUDE.md and PROJECT.md. Next: user play-test, then Sol's F-1 commit, then plan A5b6.

### 2026-10-12 (A5b5c CP5 - cleanup, final smoke and handoff) - Codex/Sol

Removed exclamation's command/state/tick/render fallback and uiEntryUpdates. Kept legacy text/yesNo/textButtonWait/closeText for their A5b6/A5b7/compatibility callers. Retired-command tripwires retain their assertions through string-list membership after removing the union members. A5b1 inventory marks every A5b5 row done. Baselines/subsystem docs updated; cable-club link decision logged. Nurse fixture exception is explicit in CP4 and note 35, with every original A6e assertion retained.

Final ROM 1195/1195 (60 files), no-ROM 1072/123, typecheck/build/diff check clean; 121 modules, 342.07 kB JS. Final uninterrupted muted isolated :5188 browser: first nurse YES, real save/reload and repeat YES, CANCEL, following-Pikachu YES, caterpillar YES/NO, all three Forest balls and Lab speech/ball. Ten checks, 10 displays/24 prints/6 menus, first glyph +23, all first menu reads +3 and answer tails 15, nurse closes 17 (Viridian 23, Lab 15), every successful nurse bow bare for 40 frames. All four balls watched 600 frames; Forest random turns draw row 0 unflipped, Lab watch stays down. Oak down, music oakslab, zero errors. Storage cleared; Chrome/spare server closed, :5173/user saves untouched. All other generated files remain unchanged since the identical CP2 setup runs.

Result appended to notes/35-a5b5c-plan.md. Stop for Claude notes/36-a5b5c-review.md, then user play-test (Z=A, X=B). No A5b6/A5b7 or healing-machine internals started; no push.


### 2026-10-12 (A5b5c CP4 - nurse display session) - Codex/Sol

Nurse dispatch uses the generated pokecenterNurse script registry, not NPC id. New story builder has one display, five source programs, saved USED_POKECENTER after Welcome (including NO), shared covered UpdateSprites, YES-only blackout callback, both LoadCurrentMapView hides and outer wait/17-frame close. Preserved A6e calls/waits and healing-machine internals; migrated machine waits read no input. TextBox tracks actual coverage and defers saved live facing until close, while the drawn image waits for the trailing update. Sixteen real-flow tests cover first/second/NO, alive/fainted starter, 69-frame walk, 40-frame bare bow, pauses, input ownership, dispatch and Pewter tripwire. Census nurse registered, cable-club label corrected.

Fixture exception to note 35 section 6: the old A6e healScript explicitly selected legacy yesNo and used a text-only fake box, so it could not exercise a migrated builder unedited. Adapted only its fixture selection and quick-text conversion; all original movement, facing, healing and timing assertions stay intact. All 67 controller tests pass. ROM 1195/1195, no-ROM 1072/123, typecheck/build/diff check clean. Final browser and CP5 cleanup next.


### 2026-10-12 (A5b5c CP3 - shared menu timing) - Codex/Sol

Re-derived HandleMenuInput Delay3 and DisplayTwoOptionMenu DelayFrames 15: menu at T, first read T+3; any non-A/B key re-arms three frames, choice returns at press+15. Menu owns reads only when polling; cursor stays visible in the tail, B selects/draws second option. Legacy yesNo unchanged. Updated display_commands timing assertions for the source delays; added 12 menu and four real caterpillar/old-man branch traces, including both delay-removal mutations. ROM 1179/1179, no-ROM 1056/123, typecheck/build/diff check clean. Existing small-handler/Viridian builder tests did not pin menu ticks and remain unchanged. Next CP4 nurse.


### 2026-10-12 (A5b5c CP2 - BUG-1 sprite sheets) - Codex/Sol

Shared A5b2 size/class validation now drives PNG extraction: 24 tiles per walker (standing and +$c0 walking half), four per still sprite. Npc.load rejects other heights; still sheets draw row zero unflipped for every facing/walk setting. Regenerated 76 overworld PNGs only; every retained pixel matches the previous sheet, all available pret rows match (including nurse bow/standing-only pictures). Other 793 generated files unchanged; second setup identical across 869. Added three ROM and six renderer tests, including old 64-tile decode and still-sheet misclassification mutations. ROM 1163/1163; no-ROM 1040/123; typecheck/build/diff check clean. Party BALL/HELIX use row 0; all walker frames stay at rows 0-95. Next CP3 menu timing; 600-frame ball browser checks at final smoke.


### 2026-10-12 (A5b5c CP1 - review fixes) - Codex/Sol

Re-read Lab object order, choose speech and map songs. Fixed F-1 to face the rival up, leaving Oak down; F-2 uses a restoreMapMusic command through the existing current-map callback at all four sites. Added two Lab regressions. ROM 1154/1154, no-ROM 1034/120; typecheck/build/diff check clean. Muted isolated :5188 browser completes all four choose displays with Oak down and restored oakslab, zero errors. A concurrently run ROM comparison hit a timeout; unchanged standalone suite passed. Next CP2 BUG-1.


### 2026-10-12 (A5b5c plan) — Claude Opus 5.5

Planning only, Markdown only: `notes/35-a5b5c-plan.md` and this file. Investigated BUG-1: `extractOverworldSprites`
reads `SpriteSheetPointerTable`'s third byte (`tiles × 16`) as a tile count, so walkers are 16×768 and still sprites
16×256; `npc.ts`'s still test (`height < 32`) never fires, and a STAY/NONE ball that turns draws the rows its facing
selects, which in ROM are the fossil (up) and the boulder (left/right). The cartridge draws a still slot with entry 0
always (`PrepareOAMData`). Also found the two-option menu's `Delay3` before reads and its 15-frame tail after the
choice, missing from A5b5a's `yesNoChoice` (my review missed it). Traced the nurse (`pokecenter.asm`) for the display
session: first-visit flag, two `pause`s, box hidden at `LoadCurrentMapView`, outer wait, close 17. Healing machine
left out (needs a music fade-out). The user then answered O-21 (DECISIONS #50): one slice, BUG-1 in the extractor,
the healing machine in its own slice (after A5b7, before V2). **Next:** Sol implements A5b5c; the user tells Claude
when it is done; Claude reviews (note 36); the user play-tests.

### 2026-10-11 (end of session: play-test, BUG-1, wrap-up) — Claude Sonnet 5.5

The user ran the dev server and play-tested A5b5b (fresh game, Pallet to the Pokédex): **"it all passed."** The
build had neither F-1 nor F-2; the user did not mention them, so treat both as still open and still wanted
(they are faithful-to-ASM fixes, not new content). The user also reported **BUG-1** (a Viridian Forest object
shows as ball, fossil or boulder; screenshots saved in their Pictures folder; recorded under Open questions, not
investigated). Markdown only; dev server stopped. **Next session, in order:** (1) Sol lands F-1/F-2 (note 34;
one small commit, tests for both); (2) investigate BUG-1 (ask the user which tile and what they did first,
reproduce, then decide the home); (3) A5b5c: the nurse (D12) and cleanup, note 32 §3.4 and §6 CP5–CP6; then the
user's play-test of a Pokécenter visit; (4) A5b6, A5b7. Carry-overs: A5b4 N-1 (`waitButton` blanks tile (18,16))
in A5b6; V5 bank-aware SFX lookup; the Pokédex rating screen gap.

### 2026-10-11 (A5b5b review) — Claude Sonnet 5.5

Reviewed `0d78633`, `aa4479d`, `389fe5f` against note 32 and the ASM (PalletTown, OaksLab, meetrival). Gates re-run: 1152/1152,
no-ROM 1032/120, typecheck, build, diff check clean. Two own mutations caught (1 and 3 tests). The rival alternate-start adapter
matches `meetrival.asm`. **Passed with two required fixes:** F-1 `labChooseSpeech` turns Oak (`prof_desk`) up where the ASM sprite 1
is the rival; F-2 the Lab's restored music is `pokecenter`, not the map's `oakslab`. Sol fixes both in one small commit, then the user
play-tests Pallet to the Pokédex. Markdown only. **Next:** Sol lands F-1/F-2; user play-test; then A5b5c.

### 2026-10-11 (A5b5b CP4 — Lab and handoff) — Codex/Sol

Re-derived Lab display order, auto-box changes, endings, side effects and rival
alternate-start entries from ASM. Migrated all existing Lab flows and reachable
Oak/rival/ball branches to named programs; removed their dialogue swaps and
bespoke controller branches. Ordinary Lab displays are borderless at opening;
the ball bubble remains borderless. Snatch/gift/parcel stay grouped, gift/jingle
precedes party and flag changes, advice is no longer printed automatically.
Pokédex arrival explicitly enables the automatic border and retains source
delays. Free-movement talks/guard use nested displays; each successive opening
has its own revision and sprite update. Existing A6 geometry, battle renderer,
nurse, printer and close timing remain; the audio facade reuses the committed
alternate entry, with no engine or generated-data change.

Added 30 Lab and 2 music tests (b total +39), five in-memory mutations across b.
All 67 controller tests and existing A6/nurse tests pass unchanged. Final gates:
ROM 1152/1152 in 55 files; no-ROM 1032/120; typecheck/build/diff check clean;
120-module build, 340.64 kB JS. Final uninterrupted muted isolated :5188 browser:
fresh-game initialization, actual house/Pallet walking, Oak catch demo, all four
choose displays, optional Oak/rival talks, guard, ball/snatch/gift, real rival
battle, both Pikachu displays, saved parcel staging, full Pokédex scene, ordinary
scientist. 27 displays/31 prints, +20/+23 first glyphs, every close 23/15, bubbles
61 each, ball total 96, 27 opening sprite updates, zero console errors. Browser
storage cleared, Chrome and spare server closed; :5173 and user saves untouched.
Result appended to note 32. Stop for Claude note 34 review, then user play-test;
do not start c.

### 2026-10-11 (A5b5b CP3 — Pallet displays) — Codex/Sol

Pallet's four calls now use extracted programs: HEY_WAIT's 10-frame delay and
61-frame player bubble stay inside its display, with no outer wait; greeting
and Whew keep the outer wait, ComeWithMe is direct. Existing movement paths and
catch demo remain. Added phase registry and instant map-script prefix dispatch;
callbacks and inside-display player facing return in the same CPU tick, leaving
pre-display/legacy movement waits alone. Seven source/timing/mutation tests
cover +23, bubble +10/61, outdoor close 23, endings, paths and three in-memory
mutations (bubble after close, extra outer wait, missing Delay3). Typecheck/build
and diff check clean; ROM 1120/1120, no-ROM 1000/120 (53 files). Next CP4 Lab;
full new-game browser smoke at the end of b; stop for note 34 review.

### 2026-10-11 (A5b5b first checkpoint — Mom blackout fix) — Codex/Sol

Re-read RedsHouse1FMomHealScript and SetLastBlackoutMap's only call site in
pokecenter.asm. Removed Mom's callback, preserving the nurse-only context port
for A5b5c. Corrected the plan row and test: real Mom healing retains a previously
set Viridian blackout destination and never calls the port. Documented review
N-2 (unmodelled ReloadMapData, no visible effect) and N-3 (Mart entry timing).
Typecheck/build/diff check clean; ROM 1113/1113, no-ROM 993 pass / 120 skip.
Next CP3 Pallet, then CP4 Lab; stop for note 34 review before A5b5c.

### 2026-10-11 (A5b5a review) — Claude Sonnet 5.5

Reviewed Sol's `0df47e8` and `25aa1c2` against note 32. Re-ran gates (1113/1113, no-ROM 993/120, typecheck, build, diff check clean),
traced the nine handlers and the Mart against the ASM, ran two own mutations (gambler mask, envelope outer wait: caught by 1
and 14 tests). **Passed.** Note 33: N-1 (P2, my plan's error, pre-existing) Mom's heal records the blackout map but only
`pokecenter.asm` calls `SetLastBlackoutMap`; fix as the first commit of A5b5b; N-2/N-3 docs. Markdown only.
**Next:** Sol claims A5b5b (Pallet, then the Lab).

### 2026-10-11 (A5b5a CP2 — small handlers and handoff) — Codex/Sol

Registered Mom/TV, Daisy, Route 1 and Viridian's six handler IDs. Added generated
call-kind dispatch and removed their string swaps/sentinels; TV uses its hidden
event coordinates and live facing. Mart now runs its two direct programs,
LEFT/UP/UP and Delay3, gives after the second close, and has no duplicate receipt.
Daisy give/hide/print/flag and Route 1's flag-first full-bag quirk are preserved.
Viridian old-men state/movement paths are retained; display envelopes replace
the text steps. Migrated DelayFrames reads nothing and returns on its final tick;
pre-display/legacy movement waits keep their timing.
The browser exposed that MusicEngine.isPlaying remains true after finite tracks.
Added a read-only audio facade query for CHAN1; Mom now polls the actual channel
return, loading included, restores map music, and heals correctly. A real music
rig test pins the source return at update 136; no audio-engine/interpreter edit.
Final gates: ROM 1113/1113 (52 files), no-ROM 993/120; typecheck/build/diff check
clean. 49 added tests total; three in-memory mutations detected. All existing
A6/nurse timing tests unchanged; only planned Route 1/Viridian builder tests edited.
Muted :5188 browser: all 17 Mom/TV/Daisy/Route 1/Mart/Viridian cases pass;
handler glyph +23, direct Mart +20, closes 9/13/23, real items/heal and both catch
demos finish, zero console errors. Browser response probes only; storage cleared,
Chrome/server closed, :5173 untouched. Docs/result updated. Stop for Claude's
note 33 review; do not begin Pallet/Lab or nurse. User play-test is after b and c.

### 2026-10-11 (A5b5a CP1 — handler foundation) — Codex/Sol

Added the typed map/text-ID registry and DisplayTextID envelope helper; no
handlers registered yet. New message-free yesNoChoice retains the open display,
emotionBubble shares A1c's 61-frame counter and returns through the font-loaded
sprite update, healJingle waits for loading/playback and restores map music.
START close now updates map plus script NPCs (A5b4 N-2); current Pallet/Lab
script NPCs are removed by hideNpc at the end of their scenes, before scripts
finish. Added seven foundation/command tests. Typecheck/build/diff check clean;
ROM 1071/1071, no-ROM 951 pass / 120 skip (51 files). Existing tests unchanged.
Next: CP2 small handlers only; stop for note 33 review before Pallet/Lab.

Newest first. Keep ~8–10 entries; move older ones to `HISTORY.md`.

### 2026-10-11 (A5b5 plan) — Claude Sonnet 5.5

The user play-tested A5b4: "it all works perfect" (recorded above). Then planning only, Markdown only:
`notes/32-a5b5-plan.md` and this file. Traced the ASM for Pallet's Oak scene, all of Oak's Lab, Mom and the TV,
Daisy, Route 1, the Mart, Viridian's talkers and old men, and the nurse, against the current TypeScript. Not
run: typecheck, tests, build, setup, a browser (the 1064/1064, 944/120 baseline stands).

Findings: the engine pre-swaps dialogue strings and uses sentinels where the cartridge's `text_asm` handlers
decide at talk time, so the plan adds a handler registry on A5b4's session. Twelve departures (§5), among them
a text that is not on the cartridge (Oak's "advice" right after the Pikachu gift), a missing healing jingle at
Mom, a reversed Mart walk, hand-typed Daisy/nurse/caterpillar strings, and the Lab's automatic text box (only
Oak's Lab disables it). Proposal: A5b5a (foundation + small handlers), A5b5b (Pallet + Lab), A5b5c (nurse +
cleanup). **Next:** Sol claims A5b5a. *(Approved the same day: "go" to O-20, DECISIONS #49.)*

### 2026-10-11 (A5b4 independent review passed) — Claude Sonnet 5.5

Reviewed Sol's four checkpoints against note 30: `notes/31-a5b4-review.md`. **A5b4 signed off, no blocking
findings.** Re-ran typecheck, **1064/1064** with ROM, **944 pass / 120 skip** without, build, and setup twice
(clean tree both times). Re-read the close routines (`CopyVideoData`, `InitMapSprites`, the player reload):
`5 + 2W` stands. Traced `TextBox`'s close tick by tick (trailing update on `H + 5 + 2W`, BG phase on the first
frame only, `cover` kept to the end). My mutation (`closeFrames` +1) failed 5 tests and was restored.
Not repeated: Sol's muted browser run. Non-blocking: N-1 `waitButton` blanks (18,16) (latent, A5b6); N-2 the
trailing update's NPC list differs from a pass's (A5b5); N-3 ARCHITECTURE's stale baseline (fixed).
The user's play-test is not claimed. Markdown only. **Next: plan A5b5.**

### 2026-10-11 (A5b4 CP4 — pickups and call kinds) — Codex/Sol

Ball/hidden-item scripts now use displayOpen/printText/displayClose and extracted
programs with named RAM bindings. Main enters pickup opening on the interaction
tick; legacy story dispatch is unchanged. Balls give/hide at T+20, first write
T+23; hidden found text starts T+20. Full-bag, flag/save/collision and jingle
regressions remain covered. NPC/sign calls use generated text IDs; custom
handlers remain direct and Lab/Mart alternates follow ASM flags. Town Map's
existing ending and Route 1's sample remain unchanged.
Added eight pickup/controller and two map-table tests; ROM 1064/1064 across
49 files; no-ROM 944 pass / 120 skip; typecheck/build clean. Muted :5188 Chrome
smoke repeats Pallet 23 / Nickname House 13 close and next pass +2, retained
coverage, START 23 with zero input syncs; Forest ball hide +20 / glyph +23 /
close 11, City hidden Potion glyph +20 / close 23, both add one Potion; Forest
trainer talk and sight glyph +23 / close 11, both reach battle. Zero console
errors. Probes only in intercepted browser responses; isolated storage cleared.
Required docs and full implementation result updated; Claude reviews next in
note 31. Four local checkpoint commits, no push, no A5b5 work.

### 2026-10-11 (A5b4 CP3 — session and exact close) — Codex/Sol

TextBox now owns retained opening/printing/wait/Hold/close phases and a shared
CloseSequence. Loaded text programs/sprite sets at startup, promoted A5b2's
selection/allocation helpers, wired map dialogue, START exit and closeText.
All current map costs use cartridge pictures; one final UpdateSprites after
the frozen reload. Closing keeps UI coverage and transfers BG on its first
frame only. Sound waits no longer synchronize Joypad; story builders remain
unchanged and the Town Map sign retains its old no-reload handoff.
Added 15 session/counter tests (including three in-memory cost/coverage/keep
mutations). Existing test edits add the source reload cost and final sprite
update, and remove the sound-wait read expectation. Typecheck/build clean;
ROM 1054/1054; no-ROM 934 pass / 120 skip.
Muted headless Chrome at :5188: Pallet close 23 frames, Nickname House 13,
next pass +2 in both, coverage retained; START close 23, zero main input-sync
reads during copies, no console errors. Browser-only response probes; no
debug hooks written to source. CP4 still owes pickup opening/handler ordering,
call-kind propagation, final smoke and the implementation result in note 30.

### 2026-10-11 (A5b4 CP2 — pure runner) — Codex/Sol

Split the existing printer into shared TextScreen and the unchanged one-string
wrapper; added the pure TextProgramRunner with current-level FAR returns,
shared cursor/Joypad history, named RAM bindings, no-delay mode, sound waits
without input reads and declared cry cues. Numeric/unused ops fail with label
and A5b7 home. Added 21 source-contract/census/equivalence tests. All 42 existing
printer/TextBox/BG tests passed unchanged. Actual extracted census is 11 kinds
(the plan's prose says 12 but lists those same 11).
Typecheck/build clean; ROM 1039/1039; no-ROM 919 pass / 120 skip.
No loader/main wiring yet. Next: CP3 display session and exact close.

### 2026-10-11 (A5b4 CP1 — data) — Codex/Sol

Added ROM-backed NPC/sign textId and mapObjects in cartridge order (including
filtered/hidden/duplicate pictures). All emitted sprite sets now compare with
source; a real in-memory set-3 mutation is caught. Three new ROM tests cover
object pictures, all current NPC/sign IDs and the middle-set guard.
Typecheck/build clean; ROM 1018/1018; no-ROM 898 pass / 120 skip.
Setup repeated with all 869 hashes identical; generated diff has only additions,
38 files changed / 831 unchanged. Plan's 40-file estimate counted Red's House 2F,
which has no ROM objects/signs and correctly has no map-file change. No runtime
wiring in this checkpoint. Next: CP2 pure runner; A5b5 remains out of scope.

### 2026-10-11 (A5b4 plan) — Claude Sonnet 5.5

Planning only, Markdown only: `notes/30-a5b4-plan.md` and this file. Read the cartridge's
`DisplayTextID`, `PrintText`, `TextCommandProcessor`, `CloseTextDisplay`, `CloseStartMenu`, `PickUpItem`,
`HiddenItems` and `HideObject`, and the text, script, overworld and `main.ts` code they touch. Not run:
typecheck, tests, build, setup or a browser (the recorded 1015/1015, 898/117 baseline stands).

Findings the earlier plans lacked: (a) `PickUpItem` runs inside `DisplayTextID` after the 20-frame
`DisplayTextIDInit`, so a ball disappears 20 frames after its box opens (A1b hid it with the box);
(b) map JSON NPCs and signs carry no `textId`, so the `text`/`printText` call kind cannot be told apart
(the extractor reads the id and drops it); (c) only ten op kinds need implementing now, since `bcd` and
`decimal` first appear in the shop and item menus (A5b7); (d) START's exit also costs the `5 + 2W` close.
Proposal: four checkpoints (CP1 data: 40 additive file changes; CP2 pure runner; CP3 session + exact
close + START/MapDialogue; CP4 pickups + call kinds), the A5b2 N-1 test hygiene folded into CP1.
**Next:** Sol claims A5b4. *(Approved the same day: the user answered "go" to O-19, DECISIONS #48.)*

### 2026-10-11 (A5b3 independent review passed) — Claude Sonnet 5.5

Reviewed Sol's `ad423e1`, `d90aaad`, `2e3c653` against note 28: `notes/29-a5b3-review.md`.
**A5b3 signed off, no blocking findings.** Source diff is exactly the plan (four headers,
`extractSfxAt`, preload names; decoder, engines and synthesizer untouched; no call sites).
Re-ran typecheck, **1015/1015** with ROM, **898 pass / 117 skip** without; setup twice left
`git status` clean (173 JSON per tree). My own mutation (turn_on_pc frequency +1) failed 4
tests and was restored. Not repeated: the build and Sol's :5187 browser smoke. Non-blocking:
N-1 the A1a parser moved to file scope; N-2 the bank guard relies on all 16 header addresses
being shared by banks $02/$1f, so an SFX that exists only in bank $02 needs the guard extended.
Markdown-only session. **Next: plan A5b4.**

### 2026-10-11 (A5b3 checkpoint 2 — playback and verification, `d90aaad`) — Codex/Sol

Added 10 interpreter tests for key-item pitch/note starts, PC traces, actual
sound waits and Forest music hand-off. Final gates: typecheck/build clean,
**1015/1015** with ROM, **898 pass / 117 skip** without ROM. Setup twice and
all-file hashes passed in checkpoint 1 (`ad423e1`), with no later asset edits.
Three scratch-only, in-memory mutations failed the source-derived trace
assertions: PC frequency +1, PC length -1 and removed key-item perfect pitch.

Headless Chrome on isolated `http://127.0.0.1:5187/`: splash clicked, all four
new SFX preloaded with HTTP 200, each started/ended (2025/1180/297/367 ms),
zero console errors or runtime exceptions. No game save existed there; storage
cleared, browser and temporary Vite server stopped. User's :5173 untouched.
Bank-aware lookup and all call-site wiring remain deferred. **Next: Claude
Opus reviews A5b3** in note 29; do not start A5b4. Full result follows in note 28.

### 2026-10-11 (A5b3 checkpoint 1 — extraction) — Codex/Sol

Added the four bank-$02 SFX headers, the explicit-header extraction entry point
and preload registry entries. Reused/extended the ASM fixture parser for
square_note and added 17 ROM tests: headers, JSON, commands, kind, all-header
bank comparison and source-derived return updates for the three differing sounds.
Independently derived note starts/registers from pret's SFX macros and notes.asm;
all matched note 28. No decoder or audio-engine changes.

Typecheck clean; ROM suite **1005/1005**. Setup ran twice: exactly eight new
JSON files, **all 861 existing generated files unchanged**, and the second run
left all **869** files byte-identical. Checkpoint 2 still owes the no-ROM rig
tests, final gates, browser smoke and implementation result in note 28.

### 2026-10-11 (A5b3 plan approved; STATUS restored) — Claude Sonnet 5.5

Planning and docs only; no code, data or generated file changed. The user asked for a plan
for the next slice (Sol implements, Claude reviews), then answered **go** to both
recommendations (O-18, DECISIONS #47).

- **Plan:** `notes/28-a5b3-plan.md` (commit `e8ef047`). A5b3 adds the key-item jingle and the
  three PC sounds. All four decode correctly with today's decoder (dry run in a scratch copy
  against the owner's ROM), and the A1a rig reproduces the hand-derived note starts,
  registers and `sound_ret` updates (121 / 70 / 18 / 22). Expected diff: 8 new files
  (169 → 173 JSON per tree, 861 → 869 generated files), ~27 tests, two checkpoints.
- **Finding:** the cartridge plays an SFX from the bank of the current map's music. Banks
  `$02` and `$1f` differ for `turn_on_pc`, `enter_pc` and the already-extracted `save`
  (`sound_ret` 70/81, 22/18, 40/37); `get_key_item` and `turn_off_pc` are identical. All A5b
  PCs are bank `$02`; Silph Co. 11F is the first that is not. Deferred with homes: V5 (a
  bank-aware lookup), A5b7 (`save` timing in Oak's Lab / the Forest), G1. Pinned by a
  guard test inside A5b3.
- **STATUS.md restored at the user's request.** It had uncommitted changes that were not
  Claude's (a Markdown reformat of the whole file, and edits to the 2026-10-11 study entry
  below). They were backed up to the session scratchpad and discarded with
  `git checkout -- context/STATUS.md`; the committed study entry is unchanged. If a Markdown
  formatter runs on save in the editor, it will reformat this file again: turn it off for
  `context/*.md`.

**Next: Sol claims A5b3** from `notes/28-a5b3-plan.md` and implements it in two checkpoints;
Claude then reviews (`notes/29-a5b3-review.md`). A5b4 stays future work.

### 2026-10-11 (context and codebase study) — Codex

User requested reading and studying the context files and codebase. Read the
entry point, live handoff, project/conventions/roadmap/architecture, decision
entries and subsystem architecture docs; skimmed archived history and studied
the A5b plan and latest sprite-set review. Traced main initialization/state
dispatch, simulation and background ticking, overworld controller, script
runner, save schema, extraction setup and sprite-set schema.

Study only: no implementation slice claimed, no engine/generated-data edits,
and no tests/build rerun. The recorded baseline remains 988/988 with ROM,
888 pass / 100 skip without ROM. Older PROJECT/ARCHITECTURE/PLAN summaries
lag the live handoff; STATUS and the latest review remain authoritative.
**Next: A5b3**, required audio extraction, unassigned; runtime text programs
and sprite-set selection/close execution remain A5b4.

### 2026-10-09 (A5b2 independent review passed) — Codex/Sol

Reviewed Grok's `156d02c` against note 26, pret ASM and the owner ROM.
**A5b2 signed off** (`notes/27-a5b2-review.md`). An independent full-data audit
matched all 37 outdoor selectors, 12 splits, 110 set entries, 82 picture
classes, 75 sprite names, 19 map ids and their allocation/close fixtures.
Extractor guards and dual registration checked; production bundle has no
runtime reference to the new JSON. In-memory invalid-ROM mutations rejected.

Typecheck and build clean; ROM suite **988/988**; no-ROM **888 pass / 100 skip**.
Setup twice preserved all 859 prior generated files and produced identical
861-file manifests. N-1 (P3, nonblocking): the source fixture compares only
emitted sets 1 and 10; an isolated altered set 3 plus matching generated mirrors
still passed 988/988. Actual committed set 3 was independently source-matched.
No code/data changes and no browser play-test (data only). **Next: A5b3**, unassigned.

### 2026-10-09 (A5b2 map sprite sets, awaiting review) — Grok 4.7

Implemented A5b2 only. `extractMapSpriteSets` reads the confirmed bank-$05
operands, checks their domains, and writes `map_sprite_sets.json`. Both pipeline
entry points register it. `SPRITE_NAMES` and `EXTRACTABLE_MAPS` are now exported;
their contents are unchanged. Selection and allocation stay in the tests.

The file has 37 outdoor selectors, 12 splits including the unused `$f8` row,
sets 1–10, pictures 1–82 (12 or 4 tiles), Route 20's branch (X cuts 43/55/62,
Y cuts 13 then 8, west set 1, east set 10), the 19 current map ids and the
canonical sprite names. No offsets or graphics. Nothing loads it at runtime.

`map_sprite_sets.test.ts` has 17 tests (7 need `ROM_PATH` and throw if
`refs/pokeyellow` is missing). `static_export.test.ts` asserts the new key is in
`extractRom`, `data/` and `static/`. ROM mutations stay in memory.

Typecheck clean. **988/988** with ROM. No-ROM **888 pass / 100 skip**. Build
clean. Setup twice: the 859 existing files kept their hashes; only
`data/map_sprite_sets.json` and `static/map_sprite_sets.json` were added (861
files, 10573 bytes, the two copies identical).

No schema departure. The test's map-name helper splits a digit from the next
word (`Route2TradeHouse` → `ROUTE_2_TRADE_HOUSE`) and leaves `1F`/`2F` attached.

**Next:** Codex reviews against note 26. Do not start A5b3 or A5b4.

### 2026-10-09 (A5b2 detailed plan and Grok handoff) — Codex/Sol

Planning only: `notes/26-a5b2-plan.md`. The user assigned Grok to implement the
next slice and Codex to review afterward; recorded that A5b2-specific change in
DECISIONS #46 and the active handoff. No implementation started.

Read the approved A5b plan, extraction/pipeline code and map-sprite/copy/close
ASM. Read-only probes verified the owner's ROM SHA1, all 37/48/110 outdoor table
bytes against source, all 82 picture size bytes, actual referring instruction
operands, and all 19 current maps' object-picture lists/W fixtures. The plan
specifies strict data/schema, Route 20's exceptional split, byte-length decoding,
canonical ID bindings, hidden/deduplicated indoor pictures and capacities,
independent fixture/mutation checks, dual registration and exact unchanged-file
manifests (859 existing files → 861). No code/data/assets changed; no suite/build
re-run in this documentation session. The recorded 970/970 and 878/92 baseline
remains A5b1's verified result.

**Next:** Grok claims and implements A5b2 from note 26, verifies and commits it
locally, then stops awaiting Codex review. Runtime wiring remains A5b4.

### 2026-10-07 (docs after A5b1 sign-off) — Claude Opus 5.5

Docs only, at the user's request ("we will do A5b2 later"). CLAUDE.md, PROJECT.md and
note 24 now say A5b1 is signed off at 970/970. The 39 session entries older than
2026-10-06's A1c verification moved to `HISTORY.md`. A5b2 was not started: only the ASM
was read (`engine/overworld/map_sprites.asm`). No code or data changed. **Next: A5b2**
(map sprite-set extraction, Claude implements, Sol reviews).

### 2026-10-07 (A5b1 correction re-review passed) — Codex/Sol

Re-reviewed Claude's `8152bbd` against all findings in `notes/25-a5b1-review.md`.
**R-1, N-1 and N-2 closed; no new findings. A5b1 signed off.** Eight medicine
roots/children and the hpDifference binding match the ASM/symbols; the new
coverage fixture requires the supported source pointer-table entries, and the
inventory, cry comment and counts are corrected. Updated the review note.

Independently ran typecheck, **970/970** ROM tests, no-ROM **878/92**, build;
setup twice preserved all **859** file paths/hashes from committed outputs.
All **560** catalog/table symbol addresses match pret. All original **523**
programs and map-text calls remain unchanged; only the required 16 records were
added. No runtime wiring/medicine change or browser smoke in this data-only fix.
Documentation-only re-review committed locally; nothing pushed.
**Next: A5b2**, map sprite-set extraction, Claude implements and Sol reviews.

### 2026-10-07 (A5b1 review fix) — Claude Opus 5.5

Fixed Sol's `notes/25-a5b1-review.md`, data only:
- **R-1:** added the eight medicine results of `PartyMenuItemUseMessagePointers` (Potion,
  Antidote, Parlyz/Burn/Ice Heal, Awakening, Full Heal, Revive) with their FAR children,
  and `wHPBarHPDifference` as the `hpDifference` binding (539 programs). A new test reads
  the pointer table from the ASM and requires each entry except RareCandyText (no caller
  yet). Another test pins Potion's operands. Dropping `ReviveText` fails 2 tests.
- **N-1:** the cry op's comment says PlayCry waits for the cry.
- **N-2:** note 24's JSON counts are 167 → 168 → 169.
- Note 24's inventory gains the item menu's medicine literals.

Medicine mechanics unchanged. Setup twice identical (859 files). Typecheck clean;
**970/970**; no-ROM 878 pass, 92 skip; build clean. **Next:** Sol re-reviews; then A5b2.

### 2026-10-07 (A5b1 independent review) — Codex/Sol

Reviewed Claude's `6e79276` against parent `193b641`, approved plan #45 and
pokeyellow ASM/symbols. Review: **`notes/25-a5b1-review.md`**, one P2 correction
R-1 before sign-off: catalog/inventory omit Potion, Revive and six status-cure
success programs already needed by the current field-item menu; Potion also
needs `wHPBarHPDifference` as a named numeric binding. In-memory catalog probe
reproduced the missing `$cefd` binding. Tests cover only listed programs, so
need an independent completeness fixture for the supported medicine results.
No current runtime regression found; new program data is not wired yet.

N-1: cry comment says "no wait", but PlayCry calls WaitForSoundToFinish (actual
cry playback/wait stays J2). N-2: note 24's JSON counts are one high; actual
current count is 168, then 169 with sprite sets. Implementation left untouched.

Independently ran typecheck, **969/969** ROM tests, no-ROM **878/91**, build.
Setup twice reproduced all **859** file paths/hashes from committed outputs.
Checked all **544** program/table symbol addresses against pret: no mismatch;
all **103** old getter values against the parent: identical, with 31 raw prompt
endings retained. Temporary unknown-command, FAR-cycle and unbound-RAM probes
all rejected correctly. No browser smoke (no new runtime wiring; getter
compatibility directly checked). Temporary probes removed, ROM/refs unchanged.

Documentation-only review committed locally; nothing pushed. **Next:** Claude
fixes R-1 and preferably N-1/N-2, Sol re-reviews, then A5b2. Do not mark all of
A5b done: A5b2–A5b7 remain future increments.

### 2026-10-06/07 (A5b approved; A5b1 text extraction) — Claude Opus 5.5

The user approved the A5b plan's four recommendations; recorded as DECISIONS #45 (`193b641`).
Then A5b1, data only (`notes/24-a5b1-text-data.md`):
- `text_programs.json` has two parts. `programs` holds 523 TextCommandProcessor programs by pret
  label: FAR children by name, RAM operands as named bindings, sounds, and the native
  `<DONE>`/`<PROMPT>` endings. `textPointers` holds the DisplayTextID call (script / text /
  printText / handler) for all 120 entries of the 21 TextPointers tables, ViridianMart's and
  OaksLab's second tables included. It keeps the forest leaving-sign bug.
- `game_text.json` keeps 31 trailing `<PROMPT>`s; `getText()` strips them until callers move.
- A consumer inventory maps every `getText` key and TypeScript-literal message to its program
  and increment, and lists the split keys as aliases.
- Departures from the plan's wording are listed in the note for Sol: strings are inline in
  programs instead of canonical game_text keys; the call table is in the same JSON; ten menu
  texts were added after the first audit.

Setup twice byte-identical. Typecheck clean; **969/969**; no-ROM 878 pass, 91 skip; build
clean. Mutation-checked: a key-item sound and the wrapper walker each fail 3 tests. No browser
test: the runtime path is unchanged apart from `getText()`'s strip, which the baseline-hash
test pins. **Next:** A5b2 (sprite sets); Sol reviews A5b1 when convenient.

### 2026-10-06 (A5b plan) — Codex/Sol

User requested reading the newly updated context and planning A5b. Read the
A5a review/user-verification updates and relevant context/subsystem contracts;
audited current extractors, text/script/menu callers and their pokeyellow ASM.
Wrote `notes/23-a5b-plan.md`; **planning only**, no engine/generated-data edits
and no test/build reruns. Baseline remains reviewed **963/963**, no-ROM 878/85.

Key findings: text command programs need @/done/prompt and FAR return distinctions;
PrintText returns inside a retained display; some questions must enter menus
immediately. Pallet's first bubble and the lab's snatching calls share their
source display sessions. CloseTextDisplay costs **5 + 2W** frames for current
walking maps (23 outdoors), including window hide and player reload, then a
trailing UpdateSprites with no extra invented frame. W includes hidden/live
picture IDs and the Pikachu sheet. The speech has an unsupported cry dependency,
explicitly proposed to remain J2. Save has source delays and sound followed by
automatic return, rather than the current extra A/B acknowledgement.

Proposed **A5b1–A5b7**, keeping text, sprite and required audio extraction separate
from engine wiring; new text-program/sprite-set contracts are proposals needing
approval, not changes to existing schemas. Updated PLAN/PROJECT and linked the
follow-up from note 21; removed stale A5a-awaiting-review statements there.
Open choices recorded as **O-17**, existing #44 unchanged. Documentation links
and whitespace checked; plan committed locally with this handoff, nothing pushed.
**Next:** user approves §8; record acceptance, then implement A5b1 only. Do not
start A5c or expand cry/PC/new mechanics scope implicitly.

### 2026-10-06 (A5a user-verified → done) — Claude Opus 5.5

The user play-tested A5a in the browser: "it all runs well". A5a is marked done in STATUS, PLAN,
PROJECT, CLAUDE.md and the plan note. No code changes. **Next:** plan A5b.

_Earlier session entries are archived in `HISTORY.md`._
### 2026-10-06 (A5a reviewed) — Claude Opus 5.5

Reviewed Sol's A5a (`7897e8e`…`4565e67`): `notes/22-a5a-review.md`. Re-ran typecheck, 963/963, no-ROM 878/85, and the build. Checked the printer, the openings and endings, and the BG transfer against the ASM. No blocking findings; two notes with homes (V5, A5b). **Next:** the user's play-test (plan §7).

### 2026-10-06 (A5a implementation) — Codex/Sol

The user accepted all nine A5 decisions and assigned Sol implementation (DECISIONS #44).
Baseline independently verified: 910/910 with ROM; typecheck clean; started from `f8907b5`.

Checkpoint 1: generator-based PlaceString, place-then-delay letters, printer-owned joypad
reads, protected prompts, sound wait, 5+5 cont scrolling, 20-frame paragraphs, contractions
and extra-font glyphs. TextBox legacy callers share the core; bottom-third visibility persists
between boxes and advances during retained script waits. Removed script text's unconditional
joypad synchronization. Existing prompt tests now drive held buttons at actual reads and
wait for display transfer; the protected wait accepts at +3 (no extra dispatch frame).
The 73/181-update jingle regressions are unchanged and pass. Added 27 printer/transfer tests.
**937/937** with ROM, typecheck clean. Next: checkpoint 2, the map-text decoder and data.

Checkpoint 2 (`7897e8e` is checkpoint 1): one strict decoder, row-aware newline tokens,
preserved prompt endings and missing glyphs. The shared decoder explicitly consumes a
leading TX_START command; unknown string bytes throw with their ROM address.
Generated diff: eight strings gain `<PROMPT>` across Route1, ViridianCity,
ViridianPokecenter and the Forest, mirrored in static/. No other data or image changes.
`game_text.json` retains its pre-A5a SHA256; all 857 generated files are byte-identical
across two setup runs. Eleven decoder/data regressions include all extracted map texts
against pret's text macros, eighteen-glyph widths and unchanged game_text output.
The old Forest header assertion now retains its ASM prompt. Battle page helpers strip
the new tokens until A5c. **948/948** with ROM, typecheck clean.
Next: checkpoint 3, DisplayTextID modes and map/trainer callers.

Checkpoint 3 (`9cebc1e` is checkpoint 2): main.ts uses the tested MapDialogue wrapper
for NPC, sign, bookshelf and hidden-event texts, plus the trainer's nested PrintText.
Meet music runs once at text completion, before the silent wait; sight starts none here.
The box appears at render +3 (scanout +4), first letter at +20 (+23 for trainers), and
closing waits for a new A/B and A release plus the window's DelayFrame.
Main and script paths no longer synchronize the joypad over printer-owned reads.
Retained script text advances the BG transfer once per frame across recursive commands.
Fifteen mode/render/trainer regressions pass; full suite **963/963**, typecheck clean.
Checkpoint 3 committed as `94625a0`.

Checkpoint 4: browser smoke passed on isolated :5183 (hooks outside the repository):
sign paragraph/scroll/silent-end/A-release, NPC contraction/B close, trainer talk music
before fresh-A/release/battle, sight youngster2's "!"/three-step approach/cont/battle,
item-ball automatic close, Route1 sample and old-man script text/push. Screenshots
inspected; no runtime errors. Temporary server stopped; :5183 storage cleared;
the user's :5173 save/server untouched. Docs updated with the printer/data contracts,
test baseline, six-slice order and accepted deferred work. Final verification:
**963/963** with ROM, **878 pass / 85 skip** without, typecheck/build clean,
`git diff --check` clean. All 857 generated files were checked for setup idempotence
at checkpoint 2; no later extractor edits.

**Next: Claude reviews A5a against `notes/21-a5-plan.md` and the ASM, then the user
play-tests §7 (A = Z, B = X). A5a is implemented, not yet marked completed.**
Review should cover actual Joypad reads, prior-write VBlank ordering, the two prompt
waits, trainer completion/music and recursive script display transfer. Limits are
the approved 30/30 blink, approximate phase until menu/battle integration, and
CloseTextDisplay sprite reload / trailing UpdateSprites in A5b. Do not start A5b here.

### 2026-10-06 (A5 plan) — Claude Opus 5.5

Planning only, no code. I read the ASM's text engine:
- `PlaceString` and the control characters;
- `PrintLetterDelay`, `ManualTextScroll`, `WaitForTextScrollButtonPress` and the ▼ blink;
- `ScrollTextUpOneLine`, `Paragraph`, `PromptText`;
- `DisplayTextID`, `DisplayTextIDInit`, `CloseTextDisplay`, the auto BG transfer.

I also read our text box and extractors, scanned all 2,565 pret text blocks, and probed the
battle transitions, intros and texts for sizing. The plan is `notes/21-a5-plan.md`: A5 splits
into A5a–A5f, and A5a is planned in full.

Facts new since the earlier notes:
- **Map texts open slowly:** the box appears 4 frames after A, and the first letter about 20
  frames after A (the font loads first).
- **Letters show every third frame.** The bottom-third transfer makes them arrive in threes
  with A held.
- **Contractions are single tiles.** We draw two, in 71 of 196 texts.
- **The blink is CPU-bound:** about 30–50 frames a phase, so 30 is the default.
- **The newline rule (`
`) is wrong only once** outside battle: Route 22's rival.
- **Closing a text costs** sprite-reload frames plus a trailing `UpdateSprites` → A5b.

**Next:** the user answers O-16; record DECISIONS #44; the implementer starts A5a at checkpoint 1.

### 2026-10-06 (A1c user-verified → A1 done) — Claude Opus 5.5

The user play-tested A1c (plan §7): "i checked and it all works well". A1c and milestone A1 are
marked done in STATUS, PLAN, PROJECT, CLAUDE.md and the plan note. No code changes.
**Next:** A5 (battle and text presentation). Plan it first.

## Prior work — code lost (discovered 2026-09-22)

The sessions below (2026-07-27 → 2026-08-04) built this list on a modified copy
of the engine. **That copy no longer exists anywhere** (DECISIONS #26); on
2026-09-22 `game/` was re-created from vanilla upstream. The knowledge survives
in the context files; the code is rebuilt in the slice named in the last column.

| Old ID | What it delivered | Rebuilt in |
|---|---|---|
| P1 | Environment + typecheck | setup 2026-09-22 ✅ |
| P-ROM | ROM verified; setup → 156 JSON | setup 2026-09-22 ✅ |
| P2-1/P2-2 | ASM generators `scripts/gen/` parked (DECISIONS #15) | not rebuilt — only needed for romhack-style edits |
| P2-3 | PSYCHIC chart asymmetric (DECISIONS #10) | **V5** (bug re-confirmed 2026-09-22) |
| P4-1 | PNG dumper → `static/gfx/**` (~518 PNGs) | ✅ R1a (exactly 518) |
| P4-2 | Title `.tilemap` binaries (3 files) | ✅ R1a |
| P4-3 | Asset spot check 52/52 + user play | ✅ R1a (PNGs viewed, pret cross-check) + R1b (user played) |
| P5-1 | `publicDir: 'static'`, mirror data (DECISIONS #16) | ✅ R1a + R1b |
| P5-2 | ROM gate deleted | ✅ R1b |
| P5-3 | Full path smoke + map graph (`scripts/smoke_p5_3.mjs`) | rebuild only if needed |
| Polish | Audio clock; walk FPS max 60; title PKMN; base `/` (#17) | ✅ R1b (title, base); ✅ 2026-09-25 (FPS: the Game Boy rate, DECISIONS #33) |
| Polish | Overworld sprite extract size fix | found in R1a (sheets are 16×768, harmless) — trim is a **V5** candidate |
| Save | Harden + verify on 127.0.0.1 | ✅ save → reload → CONTINUE re-tested from a fresh clone in R1c (upstream save code; the old copy's "harden" changes are unknown) |
| P7 | Final verification baseline | — |
| Stretch v1 | Battle move anims (category-based) | upstream has its own approximation (`battle_ui.ts:326`); revisit later |
| SFX | `SFX_HEADERS` expanded — 49 SFX (was ~10) | **V5** |
| SFX-wire | `playSFX` at faint / level_up / heal / ball / save / shop / ledge / items | **V5** |
| Maps-v1 | Demo gate off; Route 2 + Forest + Pewter (24 maps) | **V1, V2** |
| Maps-v2 | Gym + Museum + Diglett's Cave + Route 3 (30 maps); Brock → BADGE_1 | **V3, V4** |
| — | `scripts/_extract_maps_only.ts` helper | rebuild only if needed |

## Archived session entries

### 2026-10-06 (A1c implemented) — Claude Opus 5.5

The user asked Claude to implement the approved plan (`notes/20-a1c-plan.md`, DECISIONS #43).

- **`58dafde` (checkpoint 1):**
  - `readTrainerHeader` extracts `sightRange`. The regenerated diff is 10 lines: 5 each in
    `data/` and `static/`.
  - `overworld/trainer_sight.ts` is pure.
- **`b20c237` (checkpoints 2–3, built together):**
  - `map_trainers.ts`: the script trio on `w<Map>CurScript`.
  - `emotion_bubble.ts` and the `emotion_bubble` state replace `trainer_approach`.
  - `input/joy_ignore.ts` is `wJoyIgnore`.
  - The seen gates.
  - The walk-up keeps the trainer's movement status.
  - `EnterMap`'s `UpdateSprites` after battles.
  - Removed: the step-end sight loop and Npc's approach code.
  - The pop-in quirk, the `$fc` quirk and the plan's timeline (text at T+133, or T+131 when
    the trainer is ready) all came out of the port, and the tests pin them. Two mutations
    were caught: the latch, and the status rule.
- **Smoke test** on port 5179, with a crafted save, cleared afterwards:
  - the hidden Potion taken from (1,17), unseen;
  - stepping onto (1,18): youngster4's text right away;
  - the battle won, and the player moves again;
  - from (26,32), step down: "!" over youngster2, a 3-step walk-up, its text.
- **Docs:** the overworld and battle ARCHITECTURE files, `context/ARCHITECTURE.md`,
  CONVENTIONS (baseline, the test suite, the map-workflow line), PLAN, PROJECT, CLAUDE.md.

**910/910**; no-ROM 828 pass, 82 skip; typecheck/build clean.
**Next:** the user's play-test (plan §7; A = Z). After that, A1 is done; then A5, V2.

### 2026-10-06 (A1c plan) — Claude Opus 5.5

Planning only, no code. I read the ASM's trainer engine (`home/trainers.asm`,
`engine/overworld/trainer_sight.asm`, `emotion_bubbles.asm`, `MoveSprite_`, `_Joypad`, the loop,
VBlank's OAM order) and our sight path. The plan is `notes/20-a1c-plan.md`. It replaces
`notes/07-a1-plan.md` §2.4.

New findings since the A1 plan:
- **The bubble is on screen for 61 frames**, with two `UpdateSprites` back to back at its end.
- **`MoveSprite_` sets `wJoyIgnore = $ff`.** Only an adjacent trainer leaves A live, and then
  only for hidden events and bookshelves.
- **`EndTrainerBattle` takes the first pass after a battle.** No sight check runs on that pass.
- **Battle returns skip `EnterMap`'s `UpdateSprites`.**
- **A spotting at the hop midpoint would strand the player on the ledge.** It can't happen
  before V4.
- **`startScript`'s forced resting pass** matches Pallet's explicit `$2`, but not
  `MoveSprite` in general.
- **The Forest's youngster4 (sight 1) guards the hidden Potion's own tile, (1,18).**

**Then:** the user said **"go"**, which takes all seven recommendations (DECISIONS #43).
**Next:** Sol implements A1c from checkpoint 1 (plan §6), committing each checkpoint locally.
Claude reviews afterwards in `notes/21-a1c-review.md`.

### 2026-10-06 (root CLAUDE.md slimmed, 45.9k → 12.4k characters) — Claude Opus 5.5

Docs only, no code. Claude Code warned that root `CLAUDE.md` was over its 40k-character
limit, and the user asked to move content into the context files. Every slice had added
1–4k to it.

What moved (DECISIONS #42):
- Module map, state machine, data conventions and extraction system →
  `ARCHITECTURE.md` → *Engine reference*.
- Movement pitfalls → `game/src/overworld/ARCHITECTURE.md`.
- Audio → new `game/src/audio/ARCHITECTURE.md`.
- Pikachu happiness tables → `game/src/pikachu/ARCHITECTURE.md`.
- Battle mechanics merged into `game/src/battle/ARCHITECTURE.md`; the faint slide is
  corrected to 7 rows, and `lastBlackoutWarp` replaces the gone `BLACKOUT_POSITIONS`.
- Testing → `CONVENTIONS.md` → *The test suite*.

*Where things stand* is one paragraph now. Session contract step 5 says a slice no longer
grows CLAUDE.md.

**Next:** unchanged — plan A1c (trainer sight). Update CLAUDE.md only for the baseline and
finished milestones.

### 2026-10-06 (A1b user-verified → done) — Claude Opus 5.5

The user play-tested A1b (plan §7) after the review passed: "everything works perfectly".
Along the way they saw POTION ×99 + ×3 after adding 99 to 3, and a Potion bought at 99 with
free slots: both are the cartridge's per-stack rule (the refusal needs a full bag).
Marked A1b done in STATUS, CLAUDE.md, PROJECT, PLAN, ARCHITECTURE and CONVENTIONS. No code
changes. The user asked about trainers spotting the player with "!" — that is A1c, next.
**Next:** plan A1c (trainer sight).

### 2026-10-06 (A1b independent review passed) — Claude Opus 5.5

Reviewed Sol's A1b (`788ba6b`…`ba291ea`) against `notes/18-a1b-plan.md`, DECISIONS #41 and
the cited ASM: **passes, no blocking findings** (`notes/19-a1b-review.md`). Re-ran
everything myself: typecheck, **864/864** with ROM, **783 pass / 81 skip** without, build,
`git diff --check`; no generated-data, extractor, refs or art changes; the 67 existing
controller tests are unmodified. Two non-blocking notes that predate A1b:
- N-1: typed text completes one letter delay early → A5.
- N-2: wrong-facing hidden events fall through to signs/NPCs → V5.
Sol's Route 2 staged saves checked. Dev server started on 5173 for the play-test.
**Next:** the user's play-test (plan §7); then A1b is done and A1c is next.

### 2026-10-06 (A1b implementation) — Codex/Sol

User requested implementation of `notes/18-a1b-plan.md`; DECISIONS #41 applies.
Started from `5564446` (the user's sequential notes rename). Independently verified the
baseline: 812/812 with ROM, clean typecheck.

Checkpoint 1: `AddItemToInventory_`'s slot-order/99 rule and byte addition, selected-slot
removal in bag/shop/PC/battle menus, add-before-charge/transfer, verbatim save restoration.
18 regression tests cover split stacks, full inventories and the first-overflow quirk,
selected duplicate slots and failed menu transactions. Typecheck clean; no-ROM suite
749 pass / 81 skip (830 total). Commit `788ba6b`. No generated-data changes.

Checkpoint 2: retained `text_end` and protected `prompt`, blocking sound/silent-button/
A-release close commands, persistent HideObject keys and immediate collision refresh.
13 new primitive tests plus the existing 67 controller tests pass unchanged. Typecheck
clean; no-ROM suite 762 pass / 81 skip (843 total). Commit `2e787c3`.

Checkpoint 3: the three pickup builders, hidden-event/bookshelf/sign/NPC priority,
found-item fallthrough, saved `hiddenObjects` and restoration on every map load, new-game
reset, and removal of the unused free-move hidden-item copy. The runtime `NpcData` now
declares the `item` field already emitted by V1a; interaction handling is typed.
16 integration/data tests include ASM strings, real-engine 73/181-update jingle traces,
frozen NPCs, held A, full bags, save/reload and freed collision, Route 1's flag-first quirk,
and a 19-map overlap check. Typecheck clean; no-ROM 778 pass / 81 skip (859 total).
Commit `f7d49ca`.

Checkpoint 4: five more regressions drive selected duplicate stacks through field
toss/healing and battle ball/Potion/Antidote input. Updated CLAUDE, context and
overworld/story/text architecture docs; appended implementation handoff to the plan.
Final verification: **864/864** (36 files) with ROM; **783 pass / 81 skip** without ROM;
strict typecheck and production build clean. `git diff --check` clean; no generated
data, extractor, reference or art changes; no ROM gate/test hooks in the bundle.

Browser: real key input on temporary port 5181, with test-only access injected into
the served module outside the repository. Passed ball/hidden pickups, held A,
full-bag waits, split stacks, flag/follow-up behavior, save/reload/CONTINUE and freed
tiles, both Route 2 balls, Route 1's sample success/failure and the Mart's no-charge
refusal. The 5173 save/server were untouched. Prepared two Route 2 staged saves
(empty bag, Lv5 Pikachu, balls present) and loading/restore instructions in
`C:/Users/ajfm88/AppData/Local/Temp/pkmn-a1b/` (plan §10).

All four checkpoints committed locally; no push. Deferred findings stay in the
plan's §8 (A5 text endings/paging, J2/A3 cursor resets, A2 full item table, later
jingle sites/coins). **Awaiting Claude review, then the user's §7 play-test.**

### 2026-10-06 (notes renumbered) — Claude Opus 5.5

At the user's request, renamed the 18 files in `notes/` in the order they were first
committed, `01-r1a-graphics-export.md` … `18-a1b-plan.md` (`git mv`, history kept), and
rewrote all 207 references in tracked files, code comments included. New files take the next
number (CONVENTIONS → *Free to write*); A1b's review will be `19-a1b-review.md`. No code
changes. Typecheck clean; no-ROM suite 731 pass / 81 skip.
**Next:** unchanged: Sol implements `notes/18-a1b-plan.md`, then Claude reviews.

### 2026-10-06 (A1b plan) — Claude Opus 5.5

Planned A1b at the user's request: `notes/18-a1b-plan.md`. Probed `PickUpItem`, `HiddenItems`,
`DisplayTextID` / `HoldTextDisplayOpen` / `WaitForTextScrollButtonPress`, `TextCommand_SOUND`,
`AddItemToInventory_` / `RemoveItemFromInventory_` / `RemoveItemByID`, the Mart and PC
callers, `Route1PrintYoungster1Text`, and the overworld's A-press order. Findings:
- The bag rule's quirk: the room check happens at the *first* overflowing stack.
- Route 1's sample sets its flag before the give (a full bag loses the Potion); ours sets
  it on success, with invented texts.
- The ASM checks hidden events before signs and sprites; no tile on today's maps differs.
- **Every overworld `done` text closes silently, on A's release**, where ours beeps and
  closes on the press. Logged in the plan's §8 with a proposed home (A5, O-14.5).
No code changed. Tests not run (planning only; baseline 812/812 from A1a).

Five tracked files in `game/` (`index.html`, `package.json`, `tsconfig.json`,
`vite.config.ts`, `vitest.config.ts`) were missing at session start; the user restored them,
and the tree is clean again.
O-14 resolved (DECISIONS #41): Sol implements, Claude reviews; decisions 1–5 as recommended.
**Next:** Sol implements `notes/18-a1b-plan.md` in its four checkpoints (commit each), then
Claude reviews into `notes/19-a1b-review.md`, then the user's play-test (§7).

### 2026-10-06 (A1a independent review passed) — Codex

At the user's request, reviewed Claude Opus 5.5's A1a implementation through
`142f68f` against the approved plan, DECISIONS #40 and pinned Yellow assembly.
**No actionable findings within A1a's agreed scope.** Review:
`notes/17-a1a-review.md`. Independently verified **812/812** with the ROM,
**731 pass / 81 skip** without it, TypeScript + production build, the four-file
generated-data diff and clean diff whitespace. A separate temporary probe of
the actual public API passed preload/synchronous playback, successful pending
loads, failed-load wait cleanup and channel-8 drum cancellation. No engine,
generated-data or committed-test changes.

The documentation-only ear-test commit `142f68f` arrived during the review;
its recorded user verification is preserved. A1a remains done.
**Next:** plan A1b, item balls and hidden items (`notes/07-a1-plan.md` §2.2).

### 2026-10-06 (A1a user-verified → done) — Claude Opus 5.5

Started the dev server on `127.0.0.1:5173` for the ear test (`notes/16-a1a-plan.md` §7). The
user: "yes, i can hear the difference, very high fidelity and very close to what the game boy sounds like". **A1a is done and user-verified.** No separate
code review was requested. Context files updated (STATUS, PLAN, PROJECT, root CLAUDE.md,
the plan's result note). No code changes.

**Next:** A1b, item balls and hidden items (`notes/07-a1-plan.md` §2.2), which uses
`playSFX('get_item1' | 'get_item2')` and `isSoundFinished()`. Plan it first. Then A1c, A5,
V2.

### 2026-10-06 (A1a implemented) — Claude Opus 5.5

The user: "ultrathink and implement the plan yourself… I reply yes for all of them"
(DECISIONS #40, O-13 resolved). Implemented `notes/16-a1a-plan.md` in its four checkpoints,
one commit each:

1. **Data** (`3a4fabb`): music mode after `execute_music`, the two headers. The diff was
   exactly the 2 JSON files and their mirrors; setup ran twice byte-identical. +7 ROM tests
   (the sym addresses, pret's asm parsed directly). The `static_export` timeout.
2. **The move** (`732aa12`): `SoundChannel` extracted. 94 per-update synth traces (every
   track, alone and with SFX) identical before and after.
3. **The rules** (`75166d2`):
   - channel by id, SFX tempo $0100, the note arithmetic;
   - perfect pitch, vibrato (rate 0 included);
   - the wave octave and the per-note wave reload;
   - suppression, release instead of restore, music before SFX;
   - drum occupancy of channel 8;
   - `isSoundFinished()`, the preload, `_playSFX`.

   +18 tests.
4. **The jingles, the wait, drums, SFX-mode timing** (`8b1691e`): +11 tests. Docs.

**Beyond the plan:**
- **Rests now stay silent.** The old fade turned a decaying note back on mid-rest; this was
  demonstrated on the old code.
- **Pitch slides** skip vibrato and end at the next note.
- **Defaults are the init routines'**; checked neutral.

Details are in the plan's result note.

**Checks:** typecheck clean; **812/812** (33 files); no-ROM **731 pass / 81 skip**; build OK
with no test-rig code in the bundle; `git diff --check` clean.

**Browser** (agent, :5179, tab and server closed): the Forest + `_playSFX('get_item1')`
gave exactly the unit tests' register writes, the Forest's notes back from 83 and tempo
144. `get_item2` ended after 181 updates. No console errors. Not checked by ear.

**Next:** the user picks a reviewer, then plays the ear test (`notes/16-a1a-plan.md` §7: the
Forest jingles, deeper bass everywhere, the battle bass's wobble, A-button beeps over music,
the title-screen drums). Then A1b.

### 2026-10-06 (code read → findings logged → A1a plan) — Claude Opus 5.5

**Read** every context file and the engine, then ran the checks:
- typecheck clean;
- first full ROM run **775/776**: the `static_export` flake recurred. The next three
  runs were 776/776, and the test passes alone in 0.46 s.

**Findings logged** (the user: "fix those 5 problems … by noting them in the context
files"), committed as `f6ff8a1`:
- STATUS → *Found during the 2026-10-06 code read*:
  - the damage formula's missing stat scaling and misplaced 997 cap;
  - the garbage `pokefluteinbattle.json`;
  - sprite slot order on three maps, and walking Daisy;
  - the flake's recurrence.
- PLAN's V5 and E1 rows point at them, and PROJECT's stale "Next: A6e" is fixed.

**A1a plan** (planning only, no code): `notes/16-a1a-plan.md`. It is read from the whole of
`audio/engine_1.asm`, the init routines, `home/audio.asm` / `delay.asm` / `text.asm`, and
every bank's copy of both jingles. Key results:
- The jingles last 72 and 180 frames on every channel.
- An SFX's `tempo` never reaches the music (`SetSfxTempo` forces $0100). Our one global
  tempo would make the Forest music run 1.8× after a pickup.
- The interpreter the jingles need ignores perfect pitch, gets vibrato wrong (rate 0 =
  off), and plays the wave channel **an octave high in every track**.
- `WaitForSoundToFinish` waits on channels 5, 6 and 8. Music drums are noise-instrument
  SFX on channel 8, so a drum hit can hold the wait a frame.
- The plan has 7 decisions (O-13) and four checkpoints.

**Next:** the user answers O-13 and names the implementer. Then implement
`notes/16-a1a-plan.md` §6, review, and the user's ear test (§7).

### 2026-10-05 (A6e re-review) — Codex

Re-reviewed Claude's `128d7f8` against R-1/R-2 and Yellow's ASM. Both findings
are resolved; N-1's canvas and draw-order coverage is present, and the EOF
whitespace is cleaned. Independent checks: 776/776 with ROM, 702 pass/74 skip
without, TypeScript/Vite build clean, `git diff --check 0c51262 HEAD` clean.
Verdict and evidence: `notes/15-a6e-review.md` → *Re-review*. No browser check.

**Next:** the user runs `notes/14-a6e-plan.md` §9's play-test. Keep A6e open until
that result is verified; then mark it done before starting A1a.

### 2026-10-05 (A6e independent review) — Codex

Reviewed `f013fd1` against the A6e plan and Yellow source; results are in
`notes/15-a6e-review.md`. Re-ran 767/767 ROM tests, 693 pass/74 skip without ROM,
the production build and setup; tracked generated files stayed unchanged.
Three temporary focused fixtures failed on the two reported source mismatches
and were removed. `git diff --check f4ae41a HEAD` also found a blank EOF line
in `ui_entry.test.ts`; clean it on revision. No browser play-test claimed.

**Next:** Claude fixes R-1/R-2 with regression tests, rechecks sprite-priority
rendering, and requests re-review. Then the user runs the A6e §9 play-test.

### 2026-10-05 (A6e done → A6 done) — Claude Opus 5.5

Codex's re-review of the revision `128d7f8` passed with no blocking findings
(`18732e7`, `notes/15-a6e-review.md` → *Re-review*). The user then play-tested A6e:
**A6e is done and user-verified, and with it milestone A6** (A6a–A6e). Context files
updated (STATUS, PLAN, PROJECT, root CLAUDE.md). No code changes.

**Next:** A1a, music-mode SFX and the item jingles (`notes/07-a1-plan.md` §2.1), then A1b,
A1c (which owns the hop-midpoint map scripts and trainer sight after landing), A5, V2.

### 2026-10-05 (A6e revision: review R-1, R-2, N-1) — Claude Opus 5.5

Fixed Codex's review (`notes/15-a6e-review.md`) in one local commit.

- **R-1:** the nurse's facing save/restore no longer depends on Pikachu being drawn.
- **R-2:** the interpreter now uses screen-pixel and map bytes (+4 border), each write
  wrapping; the follower converts at the call with the player as the fixed anchor.
- **N-1:** `spriteDrawOrder` for the scene's OAM order, and a canvas-spy test of
  `drawShadowUnderSprites`. The EOF blank line is removed.

**Checks:** typecheck clean; **776/776** with ROM_PATH (31 files), **702 pass / 74 skip**
without; build OK; `git diff --check` clean. No browser check.

**Next:** Codex re-reviews; then the user's play-test (plan §9).

### 2026-10-04 (A6e implemented) — Claude Opus 5.5

The user: "notes\14-a6e-plan.md pls ultrathink, plan and implement this plan". Implemented
Codex's plan in its three checkpoints, verifying its claims against the ASM first.

- **1 (`0a89455`):** `pikachu_movement.json` (63 records, SineWave_3f, ten programs) and the
  pure runner. Sol's durations (37/69/67/35), sine traces and the subtimer bug all
  checked by hand. **Correction:** Viridian's program is at 3c:5a0a (the `ld hl` operand
  of `ViridianCityMovePikachu`), not 3c:5e2b.
- **2 (`1a7231f`):** the follower's own map position and step-vector moves; the stand-in
  queue and its arc removed; TryApply for Viridian and the lab (whose step was missing);
  the nurse rebuilt from `DisplayPokemonCenterDialogue_`. **Correction:** spawn state 5
  only places a starter that wasn't out (its readers need movement status 0), so a healthy
  Pikachu stays where its walk ended; CloseTextDisplay restores its saved facing.
- **3 (`89f620b`):** the emotion phases — entry turn, movement prelude, border
  (Delay3, covered update, Delay3), portrait.

**Checks:** typecheck clean; **767/767** with ROM_PATH (30 files), **693 pass / 74 skip**
without; build OK; setup twice byte-identical (only the new JSON); the A6d following
hash still matches. **No browser check was run.**

**Next:** an independent review (the user's choice of agent), then the user's play-test
(plan §9 plus the *Implementation result* notes). Then A1a.

### 2026-10-04 (A6e plan) — Codex (Sol)

Read the updated context, subsystem architecture notes, A6d plan/review and the
full Yellow movement interpreter plus its callers. Wrote `notes/14-a6e-plan.md`:
all 63 records, ten current programs, two-frame command holds and one-frame
return, explicit map/pixel state, the native animation subtimer bug, integer
sine hops, swapped sprite priority, shared shadow composition and caller-owned
refreshes. Includes Viridian, the missing lab parcel-return call, nurse and five
ordinary emotion movement preludes; three implementation checkpoints, exact
timing fixtures, regression checks and a user checklist. O-12 proposes bounded
emotion work and nurse outer choreography; implementation remains unassigned.

Read-only ROM probes matched the entire ASM database uniquely at `fd3b0`,
verified all ten programs and sine data at `fd938`, produced three integer hop
traces and confirmed the two shadow banks have identical bytes. **N-2 timing
correction:** `Func_6ebb(15,0)` directly writes Pikachu's image after fighting-fit
text; the subsequent Delay3 publishes it before the bow, not after its 40-frame
wait. §7 requires a focused image/OAM call trace during implementation/review.

**Verification:** documentation diff/whitespace checked. No setup, engine edits,
game tests or browser play-test performed in this planning session. The reviewed
baseline remains **729/729**, no-ROM **657 pass / 72 skip**. Plan and handoff are
committed locally in this session's A6e planning commit.

**Next:** the user settles O-12 and the implementer; then implement this plan,
independent review and user play-test. A6e stays open; A1a–c follow it.

### 2026-10-04 (A6c + A6d done) — Claude Opus 5.5

The user played the combined A6c/A6d checklist on `http://127.0.0.1:5173/` (the dev
server wasn't running at first; started with `npx vite --host 127.0.0.1 --port 5173
--strictPort`): "it works, it is all looking good". **A6c and A6d are done and
user-verified.** Context files updated (STATUS, PLAN, PROJECT, ARCHITECTURE,
CONVENTIONS, root CLAUDE.md). No code changes.

**Next:** Sol (Codex) plans A6e (`ApplyPikachuMovementData`). Then A1a–c, A5, V2.

### 2026-10-04 (A6d + A6c R-3 review) — Claude Opus 5.5

Reviewed Sol's A6d (`4166071`, `7384386`) against `notes/12-a6d-plan.md` and the ASM, and
A6c's R-3 fix (`9897020`). **Approved, no blocking findings** (`notes/13-a6d-review.md`).

- Re-ran everything: typecheck clean, **729/729** with `ROM_PATH`, 657 pass / 72 skip
  without, build OK, `git diff --check` clean, generated output = `shadow.png` only.
- Reproduced Sol's ordinary-following regression hash on the pre-A6d code in a scratch
  worktree (removed afterwards): identical, 0 of 240 passes differ.
- R-3: bit 7 is served on every eligible update, and talking to Pikachu opens in source
  order. `DisplayTextIDInit` saves facings after its `UpdateSprites`, so closing keeps
  the turn.
- Notes: N-1 (an extra refresh after the nurse walk, not in the ASM, no visible effect)
  and N-2 (when Pikachu reappears after a heal) → A6e. Carry-over: trainer sight before
  the landing → A1c (already its job).

**Next:** the user's combined play-test (`notes/10-a6c-plan.md` §10 + `notes/12-a6d-plan.md`
§9). On success, mark A6c and A6d done, then plan A6e.

### 2026-10-04 (A6d implemented) — Codex

Implemented `notes/12-a6d-plan.md` after the user's go; all three O-11 recommendations
recorded as DECISIONS #38. Kept the concurrently committed start-condition update
`530363c`: Claude reviews A6d and A6c's R-3 on `9897020` together.

- Native 16-command buffer, retained newest command, literal bit-6 toggle at both hop
  halves; no position-buffer teleport. Pikachu stops at takeoff, then crosses two tiles
  in eight flat 4px updates on the next step. Ordinary catch-up threshold matches ASM.
- Landing UpdateSprites at armed+34, 1-frame hold, continuation at +37 and next pass
  at +39. Landing blocks input/map scripts/interaction; script pushes clear the shadow
  before their next command. Both simulated step boundaries stay unchanged.
- Extracted the ROM shadow and composed its mirrored tile with a player alpha mask,
  after grass overlay. Setup: 520 PNGs / 3 tilemaps / 164 JSON. Generated diff is only
  `game/static/gfx/overworld/shadow.png`; no JSON changed.
- Separate script targets retain the nurse arc; state-5 heal placement and completed
  scripted moves refresh native following. Interpreter deferred to A6e as agreed.
- Added 24 tests. The 30-step ordinary pixel trace matches the original committed
  follower; a seeded 200-step walk keeps at most two commands. Temporary probes removed.

**Checks:** typecheck/build clean; ROM suite **729/729**, 29 files; no-ROM suite
**657 pass / 72 skip**; `git diff --check` clean. No browser or user play-test claimed.
Implementation commit **`4166071`** (`A6d (1/2): native Pikachu following, ledge shadow
and landing pass`). The follow-up `A6d (2/2)` commit records this exact hash and handoff.

**Next:** Claude reviews the A6d implementation against the plan and ASM plus A6c R-3.
Then the user play-tests `notes/12-a6d-plan.md` §9 and `notes/10-a6c-plan.md` §10 together.
Keep both slices in progress until those gates pass; do not start A6e or A1 yet.

### 2026-10-04 (A6d plan) — Claude Opus 5.5

Planning only; no engine, data or test changes. The user asked Claude to plan the next
slice for Sol (Codex) to implement, with Claude reviewing afterwards. Wrote
`notes/12-a6d-plan.md` from the ASM (`ledges.asm`, `_HandleMidJump`, `sprite_oam.asm`,
`pikachu_follow.asm`'s buffer routines) and the current code.

What it found:

- **The user's ledge report is the follow model.** Yellow appends one hop command (5–8)
  per ledge, on the first half (`Func_fcc64`'s bit-6 toggle). With nothing behind it,
  the command can't be popped. So Pikachu waits on the takeoff tile and, on the player's
  next step, moves 2 tiles in 8 updates of 4 px with no arc. Upstream queues the ledge
  tile itself, with a sine arc. gen1recomp reads it the same way as this plan.
- **The landing pass runs one more `UpdateSprites`** at a+34, before `Delay3`. Ours
  skips it; the standing pass at a+37 is already right.
- **The shadow:** 06:6893, 8 bytes = pret's `shadow.png`, one tile drawn twice (the
  second mirrored) at screen (64,72). It sits above grass and below every sprite pixel.
  A probe of today's maps: 186 ledge spots, 27 land on grass, none on a warp or across a
  connection.
- **Native fast-follow** needs three or more steps of lag (upstream: two). Every place
  that puts Pikachu somewhere must refresh the buffer; the Pokécenter's `showPikachu`
  doesn't today.
- `ApplyPikachuMovementData` is its own ~1000-line interpreter with four users on our
  maps (one of them, Oak's Lab's Pikachu step, missing from our port) → proposed A6e.

**Next:** the user answers O-11. Sol implements A6d right away; the user dropped Codex's
separate A6c re-review. Claude then reviews A6d, including A6c's R-3 fix, and the user
play-tests A6c (§10) and A6d (§9) together.

### 2026-10-03 (A6c revision 2: re-review R-3) — Claude Opus 5.5

Fixed R-3 from Codex's re-review (`2eff68a`), one local commit.

- The face-player request (bit 7) is now served by the first update that finds Pikachu
  on screen, ordinary or font-loaded (`Func_fc745` sits before both dispatches in
  `SpawnPikachu_`). A box covering Pikachu only defers it.
- Talking to Pikachu opens in source order (`ui_entry.ts` `openOverworldUi`): the
  borderless DisplayTextIDInit update on the bare map (the turn), then the portrait box
  (`PlacePikapicTextBoxBorder`) and its update, which hides Pikachu under it.
- The surrogate test (bottom text box standing in for the portrait) is replaced:
  `ui_entry.test.ts` captures the real `renderPikachuEmotionBox` from all four sides.

**Checks:** typecheck clean; `ROM_PATH` suite **705/705 in 27 files**; without it 634
pass / 71 skip; build OK; `git diff --check` clean.

**User play-test report (same day):** after hopping a ledge, Pikachu lands on the
ledge row and trails a step further behind. Probed through the real controller on both
`1854ef1` and the current code: identical traces, so it predates A6c. It's upstream's
ledge-follow approximation → recorded under **A6d**.

**Next:** Codex re-reviews; then the user's plan §10 play-test.

### 2026-10-03 (A6c re-review — R-1/R-2 resolved, R-3 requested) — Codex

Reviewed Claude's exact revision **`4d3c407`** against parent `47a940e`, the
previous findings and read-only Yellow ASM at `e89ead15`. The original START
clipping and ordinary text/nurse antic-reset cases are fixed. Inspected all
changed files, the actual UI capture/entry path and Pikachu conversation
entry/exit. Added the latest verdict/evidence to `notes/11-a6c-review.md` and the
plan. No engine/data/assets/config changes, reference refresh, browser/server
or save manipulation.

**One new P2 finding, R-3:** the real centered Pikachu face box covers all four
normal adjacent follower positions. The new pending turn returns at the
availability guard, and ordinary updates never handle it afterward. Pikachu
can reappear facing its old direction and turn later during unrelated text.
The new controller test substitutes the bottom dialogue box for the portrait,
so it misses the regression. An independent Node probe used actual
`captureUi(renderPikachuEmotionBox)` and the live follower/UI helpers: two
expected-behavior assertions failed, reproducing the skipped and delayed turn.
Scratch source/bootstrap/bundle lived outside the repository and were removed.
ASM requires the bit-7 branch before ordinary as well as font dispatch, and
initializes Pikachu text without a border before drawing the portrait.

**Independent checks:** typecheck clean; ROM-enabled **699/699 in 27 files**,
default timeout; without ROM **628 pass / 71 skip**; build OK (97 modules,
308.65 kB / 88.56 kB gzip); `git diff --check` clean. No browser/user play-test
claimed. R-1/R-2 retained as resolved; existing deferred issues keep their homes.

**Next:** Claude fixes R-3 using the review's focused instructions and actual
portrait regression tests, then Codex reviews that exact follow-up. User
plan §10 play-test follows a passing review; A6c stays in progress. Commit
review documentation locally; nothing pushed.

### 2026-10-03 (A6c revision: review R-1, R-2) — Claude Opus 5.5

Fixed both findings of `notes/11-a6c-review.md`, one local commit on `47a940e`.

- **R-1:** `pikachuCovered` (`sprite_visibility.ts`) ports `WillPikachuSpawnOnTheScreen`'s
  footprint ((Y + 4) & $f0 rows, (X + 2) >> 3 columns, bounce included). The follower
  checks window + UI before any dispatch (hidden, frozen, no RNG) and its `render` hides
  the whole sprite under UI from the first frame.
- **R-2:** `PikachuFollower.fontLoadedUpdate` = `SpawnPikachu_` with the font loaded:
  the screen check first, then `Func_fc745` for a talked-to Pikachu (bit 7, set by the
  controller's `requestFacePlayer`) or `Func_fc76a` (standing image, screen position
  back on the map position, ready, countdown 0, follow command reseeded). `main.ts`
  runs it once per UI opening (`overworld/ui_entry.ts`: closed → open), with the boxes
  captured in the tick. The nurse's `pikachuToNurse` runs it first, with no UI (the ASM
  reloads the map view before that UpdateSprites).
- A Pikachu covered mid-bounce stays invisible until the bounce ends — `asm_fc87f`
  never redraws the image. Pinned by a test.

**Checks:** typecheck clean; `ROM_PATH` suite **699/699 in 27 files**; without it 628
pass / 71 skip; build OK; `git diff --check` clean. No browser run.

**Next:** Codex re-reviews the revision; then the user's plan §10 play-test.

### 2026-10-03 (A6c independent review — changes requested) — Codex

At the user's request, reviewed Claude's implementation **`22919a7`** against
the A6c plan, engine baseline **`1854ef1`**, and read-only Yellow ASM at
`e89ead15`. Read the changed engine/tests/docs and traced actual menu, text and
script callers. Added **`notes/11-a6c-review.md`** and appended the verdict to the
plan. No engine/data/assets/config changes, reference refresh, browser/server
or save changes.

**Verdict: two P2 fixes required.** R-1: Pikachu has the map-window guard but
omits `WillPikachuSpawnOnTheScreen`'s UI footprint guard; a bounce can expose
opaque pixels beside START, and covered sprite passes lack native hide/freeze
behavior. R-2: text/START entry omits the font-loaded `Func_fc76a` transition;
an uncovered antic remains suspended during UI and resumes afterward. The
nurse's already-above-player path also bypasses direct movement/reset. The
review specifies source ordering, fixes and permanent integration regressions.
Core NPC byte/displacement/rest rules, ordered collision geometry, transient
trainer override, antic helpers and player obstruction gate passed review.

**Independent checks:** typecheck clean; ROM-enabled suite **681/681 in 26
files**, default timeout; without ROM **610 pass / 71 skip**; build OK;
`git diff --check` clean. Four temporary deterministic UI/font probes each
failed an expected-behavior assertion, reproducing R-1/R-2; probes removed,
evidence recorded in the review. Inspected source sprite pixels for the START
edge example. Existing NPC image lag and map metadata discrepancies remain
separate follow-ups; no browser or user play-test was claimed.

**Next:** Claude resolves R-1/R-2, records the exact revision/checks, then Codex
re-reviews before the user's plan §10 play-test. A6c stays in progress. This
review ends in a local documentation commit; nothing pushed.

### 2026-10-03 (A6c implementation) — Claude Opus 5.5

**Implemented `notes/10-a6c-plan.md` in one local commit** (`A6c: …`, on `1854ef1`).
Re-read the plan's ASM anchors first (`movement.asm`, `sprite_collisions.asm`,
`pikachu_follow.asm`, `home/overworld.asm`, `npc_movement_2.asm`).

- NPCs: live movement bytes; the direction byte on every try (STAY and fixed too); STAY
  fails into a random rest, so NONE sprites turn in place; displacement bytes 8/8 with no
  origin box; the screen edge in the GB basis; pixel collision masks in slot order
  (`overworld/sprite_collision.ts`, `sprites.ts`); claimed-tile blocking and the old
  wander rules are gone.
- Beaten map trainers turn at random for the current visit (not rivals, not Tower 7F).
- Pikachu: retained follow command, the 256-then-32 glance countdown, the four antics
  with the reverse bounce table as a screen offset (`pikachu/pikachu_idle.ts`), an image
  latch, equality-compared animation counters; scripts moving Pikachu directly never idle.
- Turning into Pikachu: the counter arms 8, seven blocked checks, B bypasses.

**Checks:** typecheck clean; `ROM_PATH` suite **681/681 in 26 files**; without it 610
pass / 71 skip; build OK; `git diff --check` clean. No browser run — the user
play-tests (§10 of the plan; A = Z, B = X).

**Found:** map metadata that disagrees with pret's `object_event` bytes — Route 1's two
youngsters and the Viridian Pokécenter gentleman should be axis-limited walkers;
Viridian's `oldman2` should be NONE. Data fix, not this slice (detail in the plan's
result note; proposed home V5 or a small data slice).

**Next:** Codex reviews (`notes/11-a6c-review.md`); then the user's play-test. A6c stays
in progress until both are recorded.

### 2026-10-03 (A6c research and implementation handoff) — Codex

**Plan only, at the user's request.** Read the context and project Markdown,
then traced A6c against Yellow ASM and current movement, collision, battle-return,
Pikachu and script code. Added `notes/10-a6c-plan.md`; linked it from the old A6
sketch. The user assigned implementation to Claude Opus and review to Codex.

Key refinements: Yellow removed the positive wander cap but retains unsigned
displacement bytes; direction selection consumes RNG even for fixed STAY;
collisions use pixel/vector geometry and ordered sprite updates; defeated-trainer
turning is transient for the current map visit; Pikachu's four antics use a
retained follow command, byte-wrap idle countdown and immediate entry update;
the bounce retains its displayed image while its live facing changes; interrupted
antics carry byte/equality animation counters into following; the armed
obstruction blocks seven eligible checks before the eighth passes.
No engine/data/assets changed, no browser/server/save changes, no ref refresh.

**Baseline checks:** typecheck clean. Default ROM-enabled tests: 569 pass plus
the previously observed cold static-export 5-second timeout. That file passed
6/6 in isolation with a 20-second CLI timeout; the full suite then passed
**570/570 across 23 files** with the same override. No timeout/config edits.
No production build run was needed for this documentation-only slice.

**Next:** Claude implements `notes/10-a6c-plan.md`, records its exact commit and
validation, and leaves **A6c awaiting Codex review**. Codex then reviews the
implementation and writes `notes/11-a6c-review.md`; user play-test follows. A6c is
not done. This planning slice ends in a local documentation commit with the
project's co-author line.

### 2026-10-01 (A6b review → play-test → done) — Claude Opus 5.5

- **Review:** interim pass on the working tree, then the final review of `eac3dd3`
  (`notes/09-a6b-review.md`, committed `2e9e765`): 570/570, typecheck and build clean.
  Sol fixed R-1 (the menu footprint was one tile row high) and N-1 (Indigo Plateau).
  F-1 (the overworld is drawn 4 px above the Game Boy's), N-2, N-3 and N-5 are logged
  with homes.
- **The user play-tested §5.3-8: "all working well". A6b is done.**
- **Next:** A6c (NPC wandering and turning), another day. Probe `notes/08-a6-plan.md`
  §2.3 against the code first.

### 2026-10-01 (A6b implementation) — Codex

Implemented `notes/08-a6-plan.md` §5.3 and all four approved decisions. Standing passes
run map scripts before input; step end counts → updates Pikachu → rolls → checks
warps/connections. Turn encounters, two calm post-battle steps, simulated hop
halves/door exits, the indoor rule, NPC window/pop-in and whole-sprite UI masking,
retained talk-facing and the fixed STAY delay cycle are wired and tested.

**ASM clarifications:** only EnterMap resets the step counter and active cooldown;
seamless connections preserve them. WALKING's `$80` mood target does nothing, so
the per-step drift is exactly one even when the 256-step bonus wins. Oak's in-step
routine still refreshes animation while the player moves. The result note records
these details and the refreshed gen1recomp cross-check.

**Checks:** typecheck clean; **570/570** with ROM_PATH; production build OK;
without ROM_PATH **499 pass, 71 extraction checks skip**; diff whitespace clean.
68 tests added. Runtime remains static-file-only; no extractor/data/static changes.
The existing refs-refresh commit (`164d4bf`) was preserved.

Claude's interim review file appeared while implementation was in progress. Its
R-1 menu-footprint bug and N-1 classifier omission are fixed and tested; N-4's
catch-demo path is ASM-verified. Off-slice findings are logged above. The review
file itself was left untouched; the final committed diff still needs re-review.

**Claude's final review (2026-10-01): passed.** `notes/09-a6b-review.md` → *Final review*:
570/570, typecheck and build clean; R-1 and N-1 fixed; the WALKING mood and starter
checks verified against `ModifyPikachuHappiness`; the UI capture covers every state the
old render branch drew. The one small gap (the OT check) falls under the already-logged
Pikachu state audit. **A6b now waits only on the user's play-test of §5.3-8.**

**Handoff (as written before the review):** A6b is **awaiting review**. Claude reviews the local implementation diff
from `164d4bf`; then the user performs §5.3-8's browser checks. The agent did not
drive those checks, per §5.5. Log review/play-test outcomes before claiming A6c.

### 2026-10-01 (7th session: repo check → stale-line fixes) — Claude Opus 5.5

**Repo check** (read-only): every *Setup* claim matched — git (`master`, no remote,
clean), ROM SHA1, the 5 refs on their pinned commits, 164 JSON / 19 maps / 57 wild /
47 music / 10 SFX / 520 PNG / 3 tilemaps, typecheck clean, **502/502** (the
`static_export` test that failed once last session passed in 1.7 s).

**Docs only, at the user's request ("pls fix the stale lines"):** the walk speed in
ARCHITECTURE (was 2 px/frame, 8 frames a step); the baseline label in CONVENTIONS
(after A6a, not V1e) and its key-poll note; PLAN's "35 sittings", A6 marked 🔨 and its
NPC step 32 → 34; this file's *Where things stand* date, the key-tap note (was 50 fps),
and the A6 slice note; a ⚠ note on DECISIONS #35 (NPC step 34). No code changed.

**A6a done.** Dev server on `127.0.0.1:5173`; the user played all 8 remaining checks
(`notes/08-a6-plan.md` → *Progress* → "Still to verify") and said "all 8 points work
perfectly". Logged as done, user-verified.

**A6b plan** (no code): `notes/08-a6-plan.md` §5. Key results:
- A6a already fixed the held-key triggers.
- Map scripts run on every standing pass, before input. Pallet's trigger has no facing
  check in the ASM.
- The step-end order is: step count → Pikachu happiness and mood → encounter → warps →
  connections.
- The walking happiness departs three ways: the counter resets per map, it's a 50% roll,
  and the mood drifts 1 toward 128 every step.
- **The post-battle cooldown is 2 calm steps, not 3**: the count reaches 0 before the
  third step's roll.
- The ledge hop is two simulated steps: no count, no encounter.
- Sprites outside the 4/5-step window aren't drawn and pop in after a step. A sprite with
  any tile under a text box or menu is hidden whole.
- NPCs keep facing you after a talk. Fixed-facing STAY NPCs turn back after a random
  1–256-pass delay.
- Grass priority checked: no change needed.
- 4 decisions (O-10).

**Decisions:** the user said yes to all four (DECISIONS #37) and assigned A6b's
implementation to **Sol 6.1**, with Claude reviewing. `notes/08-a6-plan.md` §5.4 is marked
decided, and §5.5 adds notes for the implementer. The dev server was left running on
`127.0.0.1:5173` for the user.

**Refs refreshed** (`./pull-refs.sh`, at the user's request): `gen1recomp` +165 commits
(`20ab97ab`, including changes to its Yellow overworld, Player and Pikachu follower
files, now noted in `notes/08-a6-plan.md` §5.5), `engine` +13 (`79957401`, a Zig toolchain
update with no Gen 1 logic change). The other three were already current. All five are
clean and on their pinned branches.

**Next:** Sol 6.1 implements A6b (`notes/08-a6-plan.md` §5.3 + §5.5) and leaves it
"awaiting review". Then Claude reviews the diff, and the user play-tests §5.3-8.

### 2026-09-27 → 28 (6th session: A1 plan → A6 plan → A6a) — Claude Opus 5.5

**A1 plan** (no engine code): `notes/07-a1-plan.md`. It is read from `pick_up_item.asm`,
`hidden_items.asm`, `inventory.asm`, `trainer_sight.asm`, `home/trainers.asm`,
`emotion_bubbles.asm`, `movement.asm` and `home/overworld.asm`, the item jingles' audio
headers, and gen1recomp's sight and movement code. Key results:
- **The pickup needs its jingle, and nothing can play it yet.**
  - An item ball closes its "found" box by itself when `SFX_GET_ITEM_1` ends; a hidden
    item plays `SFX_GET_ITEM_2`.
  - Both are music-mode SFX (`execute_music`). The extractor misdecodes them after that
    command, and the SFX engine can't play notes. The music engine can, and A1a would
    reuse it.
- **Hidden items depart from the ASM three ways:** the order, the jingle and the
  bag-full text.
- **`GiveItem`'s 99-per-slot rule is missing.** Upstream stacks grow past 99.
- **Trainer sight, as the ASM does it:**
  - It is checked at the start of every overworld pass while the player isn't
    mid-step, before input. So a trainer also spots a player who is standing still,
    for example right after a wild battle.
  - The math is in 8-bit screen pixels, and the trainer must be on screen.
  - Two quirks follow. A down-facing trainer can't see exactly 4 steps (the $fc wrap).
    And a trainer at the window's edge spots a player who keeps walking toward it one
    step closer (the sprite pops in one pass late).
  - The meet music starts at spotting. The "!" lasts 60 + 1 frames, and the walk-up is
    distance − 1 steps with collisions ignored.
- **Found: the overworld runs at 2×** (Notes for later). This is why the plan proposes a
  new milestone, A6, before the sight slice.
- The plan proposes **A1a** (the jingles) → **A1b** (item balls + hidden items) → **A6**
  (overworld pace) → **A1c** (trainer sight), with **6 decisions** (O-8).

**The unexplained test failure from O-5 came back and is fixed.**
- The suite failed 1 of 476 in the first run this session. A background loop caught
  it on run 64 of 150.
- The failing test was `damage.test.ts` › "power-0 moves return damage=0,
  missed=false". It rolled GROWL's accuracy with an unmocked `Math.random`, and Gen 1
  misses 1 in 256.
- Test-only fix: `mockRandomFixed(0.5)`, as its neighbours do. Typecheck is clean and
  the suite is **476/476**.

**Docs:** root `CLAUDE.md` had two stale test counts. Extraction is 65 (not 62), and
71 tests skip without `ROM_PATH` (not 68).

**Decisions:** the user answered "yes, pls do walking speed first, lol, that was bugging
me a lot". That takes all six recommendations, with A6 moved first (DECISIONS #35).
PLAN now has 36 milestones and the queue is A6 → A1a → A1b → A1c → A5 → V2.

**A6 plan** (no code): `notes/08-a6-plan.md`. It is read from `home/overworld.asm`,
`movement.asm`, `facings.asm`, `auto_movement.asm`, `pikachu_follow.asm`, the ledge and
jump code, and the encounter code. Key results:
- **The overworld has two clocks.** Frames drive text, waits, audio and battles. Passes
  of 2 frames drive everything that moves.
- **Per step:** the player 16 frames. A normal NPC takes 34 (a start pass + 16 × 1 px).
  Yellow's fast NPC codes (`$04`–`$07`, the lab rival) take 18. An NPC walking in
  step with the player (Oak's walk to the lab) takes 16. Pikachu 16, catching up at
  4 px per pass. Upstream takes 8 for all of them.
- **Found as well:**
  - Turning costs a pass only from a standstill.
  - The walking frames are mirrored for up and down, so the feet alternate.
  - Pikachu's walking animation is slower below 80 happiness.
  - The ledge hop has a height table and a shadow.
  - Turning in grass rolls an encounter.
  - No encounters for 3 steps after a battle.
  - NPCs keep facing you after a talk; they wander up to 8 steps up/left, unlimited
    down/right, never off screen; STAY NPCs turn in place.
- **The proposed split:** A6a (pace) → A6b (pass order, pop-in, encounters) → A6c (NPC
  wandering and turning) → A6d (ledge hop details), with 4 decisions (O-9).

**A6 decisions:** the user said "go", taking all four (DECISIONS #36). A6a is claimed.

**A6a — the overworld on the ASM's 2-frame pass** (code landed; browser verification
partial; see `notes/08-a6-plan.md` → *Progress*):
- **`overworld/walk_pace.ts`**, pure, with 26 tests: `PassClock`, `PlayerWalk`,
  `NpcWalk` (normal, fast and in-step modes), `WalkAnim` and the jump table.
  `Player`, `Npc` and `PikachuFollower` run it. `overworld/sprites.ts` holds
  `updateSprites()`.
- **Joypad:** `input.ts` reads it the ASM's way (`readJoypad` on standing passes).
- **Scripts** move only on passes. They gained modes for NPC steps and a parallel walk
  whose player part starts partway through.
- **Pallet:** Oak walks to the lab in step with the player.
- **Oak's Lab:** the rival's shove (fast steps, with the push starting on his last step)
  and his exit (2 normal steps, then fast ones).
- **Viridian:** the held-key workaround is removed, because the next step now starts on
  the pass after one ends.
- **Checks:** typecheck clean, **502/502**, build OK.
- **Browser (user's Chrome, temporary server :5179):** measured 2 px a pass, 8 passes a
  step, **15.99 frames a step**, plus the turning pass.
- **The user:** "he walks at a perfect, gb speed".
- **The user's find:** "oak BOLTS" — his legs flickered on the walk to the lab. My
  in-step frame came from the intra counter, following pret's comment; the code reads
  `ANIMFRAMECOUNTER`. Fixed and pinned by a test, not re-played yet.
- **Cleanup:** the temporary measurement hook was removed, the :5179 server stopped and
  its tab closed.
- **Also:** a Bash-classifier outage mid-session; PowerShell ran the same commands.
- **To watch:** after the session restarted, the first full run failed once, in
  `static_export.test.ts` › "static/ is up to date with the extractors". The error text
  wasn't captured. The test has no explicit timeout (vitest's default is 5 s) and reads
  all 848 files, so a cold file cache is the likely cause. It passed alone and in three
  full reruns, and A6a changes no extractor or data. If it shows up again, capture the
  message and consider a longer timeout for that test.

**Next:** finish A6a's browser checks (`notes/08-a6-plan.md` → *Progress* → "Still to
verify"): Oak's walk again, the lab scenes, the old man, the nurse, the Mart, a ledge,
NPC and Pikachu pace. Then log A6a as done and claim **A6b**.

### 2026-09-25 (5th session: O-5 → V1e plan → V1e) — Claude Opus 5.5

**O-5, the frame rate** (the user: "pls match the game boy 59.7"; DECISIONS #33):
- **Found first:** upstream's loop dropped its leftover time on every call, so the
  display refresh capped the rate. Its "50" ran 30 ticks/s at 60 Hz, 40 at 120 Hz,
  48 at 144 and 240 Hz, and 41.6 on the background worker. Changing the constant alone
  would still have given 30 on a 60 Hz display.
- `core/tick_clock.ts` has `GB_FPS = 4194304 / 70224` and a `TickClock` that keeps
  the remainder (the audio clock already did). `-`/`+` now step through multiples of
  5 with the Game Boy rate as a stop between 55 and 60, and the toast shows 59.73.
- +11 tests → **452/452**, typecheck clean, build OK.
- **Measured in the user's Chrome** (240 Hz display): **59.70 ticks/s over 20 s**,
  59.79 over 10 s. Upstream's loop gave 48 there, about 80% of Game Boy speed. This used
  a temporary tick counter on a spare port (:5179), which was removed before the
  commit, along with the test FPS key.
- **One unexplained test failure:** the first full run after the change had 1 failure
  in 452. The next 16 runs were all clean, and the failure wasn't captured.
  `tick_clock.test.ts` is deterministic and had just passed on its own, so this is
  probably an unmocked random roll in an older test. If it shows up again, note which
  test it is.

**V1e plan** (no code): `notes/06-v1e-plan.md`. It is read from `scripts/ViridianCity.asm`,
`ViridianCity_2.asm`, `OaksLab.asm`, `ViridianMart.asm` and the Pikachu movement engine,
and compared with gen1recomp's Yellow old man. Key results:
- **The city runs a saved state machine** (`wViridianCityCurScript`, 11 states). Only 0
  / 1 / 2 can be saved; 3–10 run with input locked. Only a new game resets it.
- **A Gen 1 quirk to keep:** the Gym-door push-back (32,8) sends the city to
  `POST_CATCH_TRAINING` from any state. That turns off the (19,9) old-man check, so
  before the Pokédex you can walk to Route 2 without one. Keeping it needs the state
  index saved (O-7).
- **The walk-away when you're not at x=19** is right *then* down 6 (`MovementData1` falls
  through into `Data2`). Pikachu steps aside (down, left, look right) only when it stands
  on the player's right. gen1recomp gets both wrong, and `notes/02-v1-plan.md` §2.5 had the
  first one wrong.
- **`EVENT_INITIAL_CATCH_TRAINING` stays set after the first demo;** only the repeat demo
  clears it.
- **Also missing upstream:** the sleeping man's push fires from any direction and when you
  talk to him (upstream: facing up only, no push on talk). The walking old man is missing
  `walkDir: left_right`. There is no Gym-door check.
- **Data changes** landing with V1e: +`oldman2`, oldman1's `walkDir`, no Route 22 NPCs,
  −`VIRIDIAN_OLDMAN_DEMO`.

**V1e** (`85b2c6b`; DECISIONS #34):
- The user said "do v1e as one slice". The other two decisions took their recommended
  defaults, and DECISIONS #34 says so.
- **Data:** +`oldman2`, oldman1's `walkDir: left_right`, no Route 22 NPCs,
  −`VIRIDIAN_OLDMAN_DEMO`. The regenerated diff was exactly those 3 files and their
  mirrors.
- **Engine:**
  - `story/viridian_city.ts` holds the state machine and the command lists.
  - `events.ts` gained map-script state, saved as `mapScripts`, with Viridian's state
    derived for old saves.
  - New script commands `clearFlag`, `setMapScript`, `pushPlayer` and `movePikachu`.
  - `player.update` takes a simulated input, and `PikachuFollower.forgetPlayerStep`
    was added.
  - Oak's Pokédex script sets the city to `AFTER_POKEDEX`, and the Mart hook sets
    `SPAWNED_OLD_MAN_1`.
- **Two bugs found in the browser and fixed:**
  - A push into the Gym ledge only bumped, where the ASM hops. That's why `pushPlayer`
    runs through `player.update`.
  - A held key carried the player onto the Gym door tile, because the next step had
    already begun.
- Tests 452 → **476**, build OK.
- **Browser:** the agent checked every row of the plan's verify list except the
  Pikachu step-aside (unit-tested) and the full Forest walk. **The user play-tested the
  forced demo and the repeat demo: "it all works as intended".** Test saves on
  :5179/:5180 were cleared and both servers stopped.
- (20,9) turned out not to be walkable; §1.2 of the plan is corrected.

**Next: A1** (item balls + trainer sight). See its slice note above. Plan first.

### 2026-09-24 (4th session: V1d plan → V1d) — Claude Opus 5.5

**V1d plan** (`bea1bce`, no code): `notes/05-v1d-plan.md`. It traces both battle types
through the ASM: `_InitBattleCommon`, `StartBattle`, `DisplayBattleMenu`
`.doSimulatedMenuInput`, `DisplayListMenuID` and `ItemUseBall`. Key results:
- **The frame counts:** HUD + 40, ▶ FIGHT 20, ▶ ITEM 20, 10 frozen, bag 3, ▶ POKé
  BALL 20, "used" text 20, then the toss.
- **The outcome rule:** PIKACHU is always caught. OLD_MAN fails only while
  `EVENT_INITIAL_CATCH_TRAINING` is set (`$63`: 3 shakes, a poof, the pic back).
- **Upstream's Pikachu catch departs in 8 places,** among them no menu, the HUD shown too
  early, and "caught" ending without an A press.
- **The normal wild catch has invented texts** and no toss animation (logged above).

**Decisions** (`821af24`): the user said "go" to all four (DECISIONS #32).

**V1d** (`1658e96`):
- `battle/catch_demo.ts` holds the rules and step list as tested data.
- `battle/catch_demo_screen.ts` is `pikachu_battle.ts`, moved with `git mv` and
  generalized to walk those steps.
- The script command is now `catchDemo` and the state `catch_demo`.
- `renderItemMenu` gained a `showCursor` option.
- New text key `BATTLE_PROF_OAK_NAME`; the regenerated data diff was that key only.
- Tests 429 → **441** (+11 catch demo, +1 extraction). Build OK.

**Browser check** (agent-driven, temporary server on :5179, test saves cleared, server
stopped). Oak's catch was staged from a Pallet Town save with no flags:
- "Wild PIKACHU / appeared!" with no HUD, then the HUD, ▶ FIGHT, ▶ ITEM, the bag
  "POKé BALL × 1 / CANCEL", ▶ POKé BALL.
- "PROF.OAK used / POKé BALL!" stays up through the throw, poof and shakes. The pic is
  hidden after the poof while the HUD stays.
- "All right! / PIKACHU was" waits for A, then "caught!", then the white screen and
  Oak's "Whew…". The walk to the lab and the lab scene follow unchanged.

The old man, through a **temporary hook** (Pallet's command switched to `OLD_MAN` /
`RATTATA`, reverted before the commit, `git diff` checked):
- With the flag set: the old man's back pic, "OLD MAN used / POKé BALL!", 3 shakes, a
  poof, the Rattata back, "Shoot! It was so / close too!", then back to the script.
- With it clear: "All right! / RATTATA was" → "caught!".
- RATTATA was marked seen (`isSeen(19)` read from the page). No console errors.

The user hasn't play-tested V1b, V1c or V1d yet.

**Next: V1e** (the real Viridian old man). See the V1 slice note above and
`notes/02-v1-plan.md` §2.5 / §3 V1e. Plan first.

### 2026-09-23 → 24 (3rd session: V1c plan → V1c) — Claude Opus 5.5

**V1c plan** (`02fb580`, plan commit, no code): `notes/04-v1c-plan.md`. It is read from the ASM
(`home/trainers.asm`, `TrainerBattleVictory`, `HandlePlayerBlackOut`,
`scroll_draw_trainer_pic.asm`, `scripts/OaksLab.asm`) and set against the upstream
code. Key results:
- **Meet music timing.** It starts when the before-battle text has finished typing,
  before the A press, because the text ends with `done`. On the sight path it starts
  at spotting (for A1).
- **Victory sequence, with frame counts.** The pic scrolls in 6 × 4 frames and stops
  at 112 px with its last column off-screen. After 40 frames comes "NAME: " + the
  won text, then the money. Every end text's first line fits in 18 characters,
  youngster5's exactly.
- **The lost-battle text is never printed** for map trainers. A loss doesn't set the
  beaten flag.
- **Three more upstream departures:**
  - the trainer fanfare plays at the *first* enemy faint;
  - losing to the lab rival blacks you out and strands the lab script;
  - map trainers get no battle transition.
- **Also found:** 5×5 enemy pics and the trainer intro pic sit 8 px right of the ASM;
  battle text isn't typed; beaten trainers should turn at random; the post-battle
  Pikachu mood floor is missing; `wRivalStarter` isn't recorded.
- **4 decisions** put to the user: the lab loss fix, recording `rivalStarter`, the
  meet-evil-trainer typo fixed in V1c, and a new slice **A5 Battle presentation**
  queued after A1.

**V1c decisions** (`439b402`): the user said "go" to all four (DECISIONS #31). A5 was
added after A1, making 35 milestones.

**V1c** (`753e50c`):
- The new module `battle/trainer_flow.ts` holds the rules as tested data.
- `Battle` runs its win/loss steps in a new `trainer_end` state.
- `main.ts` `engageTrainer()` covers talk and sight: text, meet music, battle. The
  beaten flag is set in the battle-finish handler, unless the battle was lost.
- In Oak's Lab the rival's texts are shown, a loss has no blackout, and `rivalStarter`
  is saved.
- `meeteviltrainer` extracts (47 tracks), and 2 text keys were added.

**The browser check found two upstream bugs, and both are fixed:**
- **Trainer pics loaded by display name.** Every Forest battle hung on
  `bug catcher.png`.
- **Species lookup missed pret constants.** The Lass's `NIDORAN_F` hung the game, and
  Route 22's wild Nidorans never appeared.

The user noticed the first hang while watching and asked whether it was a later slice;
it wasn't, so it was fixed here. After that, every row of the verify table passed,
including both Oak's Lab outcomes, which were staged by editing a save. Tests went
409 → **429**, and the build is OK.

Newly logged: Pokémon names show as "NIDORAN-F" where the cartridge says "NIDORAN♀",
and `startTrainerBattle` can hang silently. Both are in *Found during V1c* above.

The user hasn't play-tested V1b or V1c yet.

### 2026-09-22 (2nd session: repo check → doc fixes → V1 plan → V1a → V1b) — Claude Opus 5.5

**Repo check** (read-only, before any edit): every verifiable claim in this file
matched the repo — git (`master`, no remote, clean), ROM SHA1, the 5 refs on their
pinned commits, data counts (156 JSON / 518 PNG / 3 tilemaps / 12 maps / 57 wild /
46 music / 10 SFX), typecheck clean, **381/381**.

**Doc fixes** (`35f18f6`):
- `game/README.md` is upstream's and described the deleted ROM-upload flow. Added a
  "does not describe this copy" banner. The user asked for the fix without picking
  an option; the banner is the least destructive one — replacing it with a pointer
  or deleting it is still the user's call.
- Milestone count **34 → 33** everywhere (R1 + V1–V5 + A1–X2). The old "29" was
  already one too many. DECISIONS #26 annotated.
- CLAUDE.md SFX line: only the 10 `SFX_HEADERS` entries extract.
- Stale pointers: PLAN.md → *What the game has today*; FPS default at
  `main.ts:885`; ARCHITECTURE test baseline 381.

**V1 plan** (plan commit; no code): `notes/02-v1-plan.md`. It is based on the ASM, on
pret's sym file (read with `git show`, matches our ROM), and on a read-only ROM probe
that replicates the map extractor. Key results:
- V1 needs five slices, V1a–V1e.
- The NPC-text fallback returns wrong text for all five Forest trainers, so read
  trainer headers instead.
- The engine's trainer flow departs from the ASM in 4 ways.
- Yellow's old man runs a forced catch demo (Lv5 Rattata, the throw fails) using
  `BATTLE_TYPE_OLD_MAN`, which shares code with Oak's Pikachu catch.
- The Forest's leaving sign has a Yellow bug to keep.
- In-game trades and Route 22's fake Blue aren't in PLAN.

Also: CONVENTIONS → *Map expansion workflow* gained the sym-file recipe and the
text-fallback trap; `src/overworld/ARCHITECTURE.md` FPS lines fixed (10–200,
`p151-f`).

**Decisions** (`307601d`): the user approved the split and all six recommendations
(DECISIONS #29). A1 moved up to right after V1, A4 (in-game trades) was added —
34 milestones — and the queue was rebuilt.

**V1a** (`ca93482`, extraction only). The seven maps are extracted: trainers come
from their headers, item balls carry their item, Viridian has its north connection,
`oldmanb.png` is exported, and 11 text keys are waiting for V1b–V1e.
399/399, setup twice → byte-identical (848 files), build OK. Dev server check: all
new files are served (200); PewterCity / DiglettsCave are real 404s as intended.
What the regenerated-data diff caught:
- **Blue's house regression, avoided.** Yellow's Daisy and Town Map objects are
  item-flagged with item 0 (a stray `, 0` in `objects/BluesHouse.asm`). A plain
  `isItem` check blanked their text. Item balls are now the objects whose text is
  `PickUpItemText` (00:23ef); a test guards Blue's house.
- **Route 22's north connection** to the unextracted Route 23 is unreachable (no
  walkable step on its top row, solid border), so it can't hang the game.

**V1b plan** (no code): `notes/03-v1b-plan.md`. The research is measured, not assumed:
- **Pikachu:** the spawn states are decoded from `pikachu_follow.asm`, and which setter
  runs comes from `WarpFound2`. The branch can be inferred from tilesets because no
  Yellow indoor map warps explicitly to an outside map.
- **Facing:** the ASM never resets it on a warp (`ResetPlayerSpriteData` runs only at
  Continue / new game). Upstream forces `down`; its Mart script works around that.
- **Reachability** (flood fills): Oak's Aide and Route 2's two item balls need Cut; the
  trade house needs Diglett's Cave; the Forest can be walked end to end.
- **Bag:** it has no TM/HM items, so HM05 can't be given yet.

**V1b decisions** (`b862d0c`): the user said "go" to all three (DECISIONS #30). Oak's
Aide moves to A2, facing is kept through warps, and the door SFX rule waits for V5.

**V1b** (`ab89b9b`, engine only):
- Music, the cave palette, and 8 debug warps (the dropdown is now keyed by index).
- Facing is kept through warps.
- `pikachu/pikachu_spawn.ts` ports all three spawn setters with their full map lists,
  plus placement and facing for states 0–7. It replaces upstream's 3-case model, and
  the door step is now an ordinary step for Pikachu, as `PlayerStepOutFromDoor` is.
- NPCs with no text open no text box.

Checks: 409/409, build OK. **Browser-checked by the agent** on a temporary server:
- Route 2 door step: Pikachu in the doorway (3).
- South Gate: right, facing up (1). Forest: right (1).
- Route2Gate, northward: facing up, right (1). Southward: doorway (3).
- Trade house: the scientist's ROM text shows; the Game Boy kid opens no text box.
- Diglett's Cave entrance: CAVE palette, and the cave warp fails gracefully (only the
  expected warning).
- Viridian Pokécenter entry: facing up, Pikachu right.
- Music routes1 → cities1 → dungeon2, from the resource log. No console errors.

The user hasn't play-tested V1b yet.

**Next:** **V1c** (trainer battles per the ASM). See the V1 slice note and
`notes/02-v1-plan.md` §2.4. Plan first (CONVENTIONS → *Working with the user*).

### 2026-09-22 (setup → Phase R done: R1a, R1b, R1c) — Claude Opus 5.5

One long session: setup, discovering the lost work, a new plan, and all of
Phase R. **The game now runs with no ROM, from committed files.** Local commits
`9bf2d7d` → `de355ba` (no remote, never pushed).

**Setup + planning**
- `git init` at the root; user rule: **local-only, never pushed** (Hard rule #9,
  DECISIONS #24). The ROM stays at `game/pokeyellow.gbc`, covered by `*.gbc`;
  `pkmn-sprites/` ignored (#25). `./pull-refs.sh` cloned the 5 refs.
- Copied upstream into `game/` → it is **vanilla** (12 maps, ROM gate, PSYCHIC
  bug, 10 SFX). The July–August modified copy is gone; the user confirmed **no
  copy exists anywhere**. Audited upstream (table above).
- Plan approved: R1 → R1a/b/c; new **Phase V** rebuilds the lost work before A;
  A re-scoped (#26). Upstream `game/CLAUDE.md` folded into root `CLAUDE.md` →
  *Engine reference* and deleted. Docs reset to the verified state. User
  authorized a **local commit at the end of every slice**.

**R1a** (`dbca9d3`) — setup exports `static/` by running the browser's own
`extractRom()` in Node (`node_image_data.ts`, `static_export.ts`): 518 lossless
PNGs + 3 tilemaps + JSON mirror, byte-identical across runs. +6 tests → 381.
`tsconfig` covers `scripts/`; the Pikachu pret pixel test runs again. Probe +
pret cross-check (overworld sheets read 16× too much, padded tileset reads —
harmless, V5 trim candidate) in `notes/01-r1a-graphics-export.md`.

**R1b** (`a319b0d`) — ROM gate deleted; `publicDir: 'static'`, `base: '/'`,
`appType: 'mpa'`; title PKMN; bundle has 0 gate code. **User played it.** At the
user's request the game now **keeps running in background tabs** (worker ticker +
keys released on blur, DECISIONS #27) — user-verified.

**R1c** (`2c3fced` data, `de355ba` docs) — `data/` + `static/` committed;
`.gitattributes` (LF text; PNG/tilemap/ROM binary). **Phase R gate passed** from
a fresh clone with no ROM: byte-identical data, `npm ci` → typecheck → 334 pass /
47 skip → build → played title → Red's house → Pallet → save → reload →
CONTINUE. `game/LICENSE` removed at the user's request (#28).

**Incidents / tips:**
- The user's :5173 dev server crashed once (Vite watcher EBUSY on a transient
  `game/.zip`, not ours) — just restart it.
- Browser automation must hold keys ~100 ms (see slice notes).
- **Shell trap:** never put Markdown with backticks inside a double-quoted
  `node -e "…"` — bash runs every backtick span as a command. It happened once
  this session: every stray command failed harmlessly, and only this log entry
  got garbled (repaired). Write text to a file with the Write tool, or use a
  quoted heredoc (`<<'EOF'`).
- Not done: my own pixel-digest check of browser PNG decoding (the user took
  over testing; the fresh-clone playthrough covered it visually).

**Next:** **V1** (Route 2 + Viridian Forest). Read its slice note above; present
a plan to the user before implementing (see CONVENTIONS → *Working with the user*).

### 2026-09-05 (context refactor) — Claude Opus 5

Flattened the two-level context system to one level at the user's request. The
nested `context/agent/` pack (00–06) is gone; its content merged into the
top-level files, and root `CLAUDE.md` is now the single entry point that carries
the reading order.

- `agent/01-progress-tracker.md` → **`STATUS.md`** (this file)
- `agent/02-project-overview.md` → merged into `PROJECT.md`
- `agent/03-architecture.md` + `agent/06-ui-context.md` → merged into `ARCHITECTURE.md`
- `agent/04-code-standards.md` + `agent/05-ai-workflow-rules.md` → merged into `CONVENTIONS.md`
- `agent/00-readme.md` → dissolved into root `CLAUDE.md`
- `PROGRESS.md` → **`HISTORY.md`** (kills the PROGRESS vs progress-tracker name clash)
- `README.md` (third-party article) → `_reference-article.md`, parked
- DECISIONS #19 added; all cross-references updated.

**Then, same session — workspace layout adopted (DECISIONS #20).** Reference
repos move into a gitignored `refs/`, refreshed by `pull-refs.sh` on pinned
branches. Renames: `pokemon-yellow-typescript-main/` → `game/`,
`pokeyellow-master/` → `refs/pokeyellow/`, plus new `notes/`. Created
`pull-refs.sh`, `.gitignore`, and `README.md` with setup + credits.

**The user stated the project vision (DECISIONS #21–#23):** a local-only **1:1
replica of vanilla Yellow** on `gididaf/pokemon-yellow-typescript`, with one
eventual deviation — battle sprites randomized **per encounter** from 6 sets
(#22 supersedes "seeded per save"; #23 admits Gen 2 *art*, not content).
**Clarified 2026-09-06:** the randomizer is a year-two idea, not core. Plan
reframed as milestones; expect **1–2 years, ~700–800 sessions**.

**ROM-free promoted to Hard rule #1 / Invariant #1 (2026-09-06).** The ROM dump
was placed at `game/pokeyellow.gbc` and SHA1-verified against DECISIONS #14.

### 2026-08-04 (commit-data pivot + plan restructure) — Claude Opus 4.6

User requested zero ROM dependency in the final product. Clarified approach: ROM
is available during development for extraction; the extracted output (JSON +
PNG) gets committed. Restructured the plan from 90 slices to **29** (R1–X2).
DECISIONS #18. No production code changed. *(The code state this session
described was later lost — see 2026-09-22.)*

### 2026-08-02 (roadmap restructure) — Claude Opus 4.6

Rewrote `PLAN.md` from vague "Maps-vN" estimates to 90 numbered slices
(A1–O1). Updated tracker queue, agent onboarding files. No production code.
**Superseded 2026-08-04:** 90-slice plan replaced by 29-slice plan (R1–X2).

### 2026-07-30 (context sync) — stopped after Maps-v2 (Grok)

User asked to refresh context only (no new code). Synced handoff snapshot,
PROJECT/PLAN/agent overview, test baseline **395**, map list (30), Next Up.

### 2026-07-30 — Vanilla maps-v2: Gym / Museum / Cave / Route3 (Grok)

Added 6 maps (24→**30**): `PewterGym`, `Museum1F/2F`, `DiglettsCave`,
`DiglettsCaveRoute11`, `Route3`. Pewter east→Route3 open.

- Brock/Jr.Trainer are real trainers; **Brock victory → BADGE_1** + gym music
- Digletts Cave walkable Route2↔Route11 entrance (Route11 outdoor not yet)
- Route3 west only (north=Route4 deferred)
- typecheck clean; **395/395** tests

### 2026-07-30 — Vanilla maps-v1: open north of Viridian (Grok)

Demo old-man "thanks for playing" gate removed (path open with GOT_POKEDEX).
Extracted **12 → 24** maps. ViridianCity north → Route2; forest trainers have
`trainerClass`. typecheck clean; **391/391** tests.

### 2026-07-30 — SFX-wire call sites (Grok)

Wired extracted SFX into gameplay (typecheck + 388/388). Files: `battle.ts`,
`save_menu.ts`, `shop_menu.ts`, `player.ts`, `script_controller.ts`,
`overworld_controller.ts`.

### 2026-07-30 — SFX extraction expanded (Grok)

Walked pret `sfxheaders{1–4}.asm`. Filled `SFX_HEADERS` for UI/OW, battle,
intro + aliases. 49 SFX JSON; **388/388** tests.

### 2026-07-30 (note) — Netlify DEAD LAST (user)

User wants a fully working product before any deploy concern.

### 2026-07-30 — battle move anims v1 / P7 / OW sprites / save (Grok)

Crude category anims, final verification, sprite size fix, save harden.
All user-confirmed. Detail archived below.

### 2026-07-29 — ROM-based extraction pivot (Claude Opus 4)

User's cartridge dump verified (SHA1 match). `npm run setup pokeyellow.gbc`
emitted 156 JSON files. Tests went from unrunnable to **375/375**.
DECISIONS #14 (ROM as build-time source), #15 (ASM generators parked).

### 2026-07-27 — Initial project assessment + context system (Claude Opus 4)

Evaluated both repos; chose `pokemon-yellow-typescript-main` as base.
Established six-file context system. DECISIONS #1–#9.

## Archived STATUS sections (moved 2026-10-16)

### Completed-slice table

| Slice | Result |
|---|---|
| **A5b7g1 CP2 — implemented, awaiting Claude review (2026-10-15)** | Approved legacy retirement and F-1; +5 tests, ROM **1575/1575** and no-ROM **1445/130**, three fresh runs each; typecheck/build/diff clean. Ten real mutations caught/restored; 13 muted :5189 browser checks, no page/unexpected-resource errors. Note 54 §11; g2 not started. |
| **A5b7g1 CP1 — tests complete (2026-10-15), `4cb3f57`** | Real nurse TextBox/program fixture and pushed-hop migration; display command tests; legacy-case coverage map; seven reviewer mutations caught/restored; no-ROM census tripwires. Net +7, ROM **1570/1570** twice, no-ROM **1440/130**, 87 files; typecheck/diff clean. Note 54 §10. CP2 subsequently implemented above. |
| **A5b7f — done: Claude review passed 2026-10-15 (`notes/53-a5b7f-review.md`); user-verified 2026-10-15 (note 52 §8, START and SAVE)** | Note 52 CP1–CP5 complete: retained START and SAVE, source timings/input/cursor/return tails, real save waits and direct close. +64 tests; ROM **1563/1563**, no-ROM **1433/130**, 86 files; typecheck/build pass. Muted browser START and SAVE/reload/CONTINUE passed; 13 mutations caught. Local commits only; note 52 §§10–14. |
| **A5b5c — done: Claude review passed 2026-10-12 (`notes/36-a5b5c-review.md`); user-verified 2026-10-12 (all six play-test points). F-1 (the ▶ stays put after B) fixed in `7839e37`, checked by Claude** | Five checkpoints: 94555e5, 659ef0a, 4f632fd, f07f6c7, CP5 commit containing this result. Review fixes, 76 corrected sprite PNGs, +3/+15 menus, one-display nurse, saved first-use flag, exact hides/close, dead-command cleanup. +43 tests: **1195/1195**, no-ROM 1072/123; clean typecheck/build/diff check; setup twice identical across 869 files. Ten muted browser checks, 10 displays/6 menus, correct timings, 600-frame ball watches, zero errors. Result in note 35. Review in note 36: gates re-run (setup twice clean, 1195/1195, 1072/123, build), ASM traced, 5 own production mutations all caught |
| **A5b5b - reviewed and user-verified 2026-10-11; F-1/F-2 fixed in A5b5c CP1 (`94555e5`)** | Mom blackout fix `0d78633`, CP3 Pallet `aa4479d`, CP4 Lab `389fe5f`. Pallet/Lab source programs, retained bubbles, grouped snatch/gift/parcel, live handlers, borderless ordinary Lab displays, enabled direct Pokédex displays and alternate rival music entry. +39 tests; **1152/1152**, no-ROM 1032/120, typecheck/build clean. Full muted new-game browser sequence: 27 displays, +20/+23 glyphs, 23/15 closes, both bubbles 61, zero console errors. Result in note 32. Review/play-test passed; F-1/F-2 fixed in A5b5c CP1 |
| **A5b5a — done, Claude review passed 2026-10-11** (`notes/33-a5b5a-review.md`; user play-test after A5b5b) | CP1 foundation `0df47e8`, CP2 small handlers `25aa1c2`: registry/envelope, retained choice/bubble/healing commands, Mom/TV, Daisy, Route 1, Mart, Viridian talkers/old men. +49 tests; **1113/1113**, no-ROM 993/120, typecheck/build clean. 17 muted browser flows passed, correct +20/+23 glyphs and 9/13/23 closes, both demos finished, zero console errors. Result in note 32. Reviewed; user tests after b and c |
| **A5b4 — done, Claude review passed 2026-10-11; user-verified 2026-10-11 ("it all works perfect")** (`notes/31-a5b4-review.md`) | Four checkpoints per approved note 30/#48: additive IDs/object pictures (`2ad290d`), pure runner (`2b3403f`), retained sessions/exact close (`b2e6bd6`), pickups/call kinds (CP4 commit includes this entry). **1064/1064**, no-ROM 944/120; typecheck/build clean; setup repeated identical across 869 files. Muted isolated browser validates closes, pickup timings and both trainer paths. Result at bottom of `notes/30-a5b4-plan.md`; review and user play-test remain next |
| **A5b3 — done, Claude review passed 2026-10-11** (`notes/29-a5b3-review.md`) | Four required bank-$02 SFX extracted/preloaded, no call-site or decoder/engine change (`notes/28-a5b3-plan.md`, #47). Checkpoints `ad423e1`, `d90aaad`; 17 ROM fixtures/bank guards and 10 no-ROM interpreter tests. **1015/1015**, no-ROM 898/117; typecheck/build clean; setup twice identical (869 files, all 861 earlier files unchanged); three in-memory mutations detected; isolated :5187 browser smoke passed. A5b4 remains future work |
| **A5b2** | Map sprite-set extraction only (`notes/26-a5b2-plan.md`, DECISIONS #46). Grok implemented `map_sprite_sets.json` in `156d02c`: outdoor selectors, 12 splits including unused `$f8`, sets 1–10, 82 picture classes, Route 20's branch, current map ids and canonical sprite names. **Codex review passed 2026-10-09** (`notes/27-a5b2-review.md`); N-1 is a nonblocking test coverage follow-up. Not loaded at runtime. 988/988; no-ROM 888/100; typecheck/build clean; setup twice byte-identical (859 files unchanged, 861 after the two new JSON files) |
| **A5b1** | Text data only (`notes/24-a5b1-text-data.md`, DECISIONS #45): 539 source-matched programs, 120 map-text calls, prompt-preserving strings with compatible existing getters; medicine-results coverage and HP binding included. Claude implemented `6e79276`, corrected `8152bbd`; **Sol re-review passed 2026-10-07**, R-1/N-1/N-2 closed (`notes/25-a5b1-review.md`). 970/970; no-ROM 878/92; typecheck/build clean; setup twice byte-identical (859 files) |
| Setup | ROM verified, refs cloned, upstream copied, 375/375 — baseline commit `9bf2d7d` |
| **R1a** | setup exports `static/` via the browser's own `extractRom()`; +6 tests (381); `scripts/` now typechecked; Pikachu pret pixel test un-skipped (passes). Details: `notes/01-r1a-graphics-export.md` — commit `dbca9d3` |
| **R1b** | browser runs from `static/`: ROM gate deleted, `publicDir: 'static'`, `base: '/'`, `appType: 'mpa'`, title PKMN; build bundle has 0 gate code. **User played it with no ROM.** Plus (user request) the game keeps running in background tabs + keys released on blur — DECISIONS #27 — commit `a319b0d` |
| **R1c** ✅ **= Phase R gate** | `data/` + `static/` committed (`2c3fced`); `.gitattributes` (LF text, binary PNG/tilemap). **Fresh clone** (no ROM, no refs, no setup): byte-identical data, 0 CR bytes, `npm ci` + typecheck clean, 334 pass / 47 skip, build OK; served on :5174 → title → new game → Red's house → Pallet (0 failed requests besides expected `wild/*` + favicon 404s, no ROM requested) → **save → reload → CONTINUE works** |
| **V1a** | The 7 Route 2 / Viridian Forest maps extracted (extraction only), with trainer data read from trainer headers, item balls, the leaving-sign Yellow bug, Forest hidden items, Viridian's north connection, `oldmanb.png`, and 11 text keys for V1b–V1e. Existing maps unchanged apart from Viridian's connection (data diff checked). 399/399; setup twice → byte-identical; build OK. Details: `notes/02-v1-plan.md` → *V1a result* — commit `ca93482` |
| **V1b** | Route 2 + the Forest playable through the debug warps: music, the cave palette, 8 debug warps, the player keeping their facing through warps, Pikachu's spawn states ported from the ASM, and item balls / trade kid / Aide doing nothing when talked to. Oak's Aide moved to A2 (DECISIONS #30). 409/409; build OK. **Browser-checked by the agent** — every Pikachu placement matched the ASM table, plus music, palette, NPC text, the inert kid, the graceful cave warp and a Pokécenter regression; no console errors. Details: `notes/03-v1b-plan.md` → *Result* — commit `ab89b9b` |
| **V1c** | Trainer battles per `home/trainers.asm`: before-battle text, meet music once it has typed, the `TrainerBattleVictory` sequence (fanfare only after the last Pokémon, "defeated", pic scroll, 40 frames, "CLASS: " + end text, money), beaten only after a win, after-battle text. Oak's Lab: the rival's win text, a loss with `_Rival1WinText` and no blackout, `rivalStarter` saved; the meet-evil-trainer typo fixed; new slice A5 (DECISIONS #31). **Two upstream bugs found in the browser and fixed:** trainer pics looked up by display name (every Forest battle hung) and species lookup missing pret constants (the Lass hung; Route 22's wild Nidorans never appeared). 429/429; build OK; **browser-checked by the agent** — every step of the verify table, including both lab outcomes. Details: `notes/04-v1c-plan.md` → *Result* — commit `753e50c` |
| **V1d** | The catch demo shared by `BATTLE_TYPE_OLD_MAN` and `BATTLE_TYPE_PIKACHU` (DECISIONS #32): `battle/catch_demo.ts` (rules + step list, tested) and `battle/catch_demo_screen.ts` (upstream's `pikachu_battle.ts`, moved and generalized). The ASM's simulated FIGHT → ITEM → POKé BALL input, both outcomes by `INITIAL_CATCH_TRAINING`, no ball used, nothing added to the party, the enemy marked seen; the 8 departures in upstream's Pikachu catch fixed; script command `catchDemo`; text key `BATTLE_PROF_OAK_NAME`. 441/441; build OK; **browser-checked by the agent** — Oak's catch step by step, and the old man's both outcomes through a temporary hook (reverted). Details: `notes/05-v1d-plan.md` → *Result* — commit `1658e96` |
| **O-5** (2026-09-25) | The game ticks at the Game Boy's 59.7275 Hz (DECISIONS #33). Upstream's loop dropped leftover time, so its "50" really ran 30–48 ticks/s depending on the display. `core/tick_clock.ts` keeps the remainder. +11 tests (452); build OK; **measured in the browser at 59.70 ticks/s** (240 Hz display, where upstream gave 48) — commit `de5e0ba` |
| **V1e** ✅ **= V1 done** | The real Viridian old men per `scripts/ViridianCity.asm` (`story/viridian_city.ts`): the city's script state saved per map (`mapScripts`, DECISIONS #34) with the Gym-door quirk kept; the sleeping man's push from any side and on talk; the forced demo that fails, then the walk-away (right + down 6 off x = 19, Pikachu stepping aside when on the right); the Mart spawning the walking old man; the repeat demo (caught); the locked Gym door, where the push hops the ledge. Both demo gates deleted (+`oldman2`, oldman1's `walkDir`, Route 22 without NPCs). New script commands `clearFlag`, `setMapScript`, `pushPlayer` (a simulated joypad step through `player.update`) and `movePikachu`. 476/476; build OK. **Browser-checked by the agent and user-verified** ("it all works as intended"). Details: `notes/06-v1e-plan.md` → *Result* — commit `85b2c6b` |
| **A6a** | The overworld on the ASM's 2-frame pass (DECISIONS #36, `overworld/walk_pace.ts`): player and Pikachu 16 frames a step (measured 15.99), NPCs 34, Yellow's fast codes 18, in-step walks 16; the turn rule, mirrored walk frames, the ledge jump table, the joypad read on standing passes, held-key triggers fixed; every cutscene walk re-timed with its ASM mode. 502/502; build OK. **User-verified 2026-10-01: all 8 browser checks** (Oak's walk after the leg fix, the lab intro/shove/exit, a Route 1 ledge, the Mart, the nurse, the old man's walk-away, NPC and Pikachu pace, START across a step): "all 8 points work perfectly". Details: `notes/08-a6-plan.md` → *Progress* — commit `5ee0d55` |
| **A6b** | The order inside an overworld pass (DECISIONS #37): map scripts on every standing pass before the joypad read (Pallet y = 0, the lab y = 6); the step-end order count → Pikachu → encounter → warp → connection (`overworld/step_end.ts`); the walking happiness coin flip and mood drift; the encounter gates (turn roll, the 2-calm-step cooldown, no roll on a hop or door exit, indoor/FOREST/water rules); the sprite window with pop-in, sprites hidden whole under menus and text boxes; NPCs keep facing you, fixed-facing ones turn back after a random delay. **Implemented by Sol 6.1 (Codex), reviewed by Claude** (`notes/09-a6b-review.md`, R-1 menu row and N-1 fixed). 570/570; build OK. **User-verified 2026-10-01: all 7 browser checks** ("all working well"). Details: `notes/08-a6-plan.md` §5 + *A6b result* — commits `eac3dd3`, review `2e9e765` |
| **A6c** | NPC wandering and turning (`notes/10-a6c-plan.md`, planned by Codex, implemented by Claude): Yellow's direction byte, displacement bytes, screen edges and pixel sprite collisions (`overworld/sprite_collision.ts`); STAY/NONE turning; beaten trainers turning at random; Pikachu's idle glances and four antics (`pikachu/pikachu_idle.ts`); turning into Pikachu blocks seven checks; boxes and menus hide or reset Pikachu as `DisplayTextIDInit` does. Codex reviews R-1–R-3 fixed; R-3 checked in Claude's A6d review. 705/705 at the time. **User-verified 2026-10-04** (with A6d: "it is all looking good") — commits `22919a7`, revisions `4d3c407`, `9897020` |
| **A6d** | The ledge hop (`notes/12-a6d-plan.md`, planned by Claude, **implemented by Sol (Codex)**, reviewed by Claude, `notes/13-a6d-review.md`): the ROM shadow (`/gfx/overworld/shadow.png`, 520 images), the landing pass's extra `UpdateSprites` before `Delay3`, and Yellow's follow-command buffer (`pikachu/follow_buffer.ts`) replacing upstream's position buffer: Pikachu waits on the takeoff tile and crosses the ledge in one flat 2-tile move on the next step; fast catch-up only at 3+ behind; no teleport; refreshes after the Pokécenter and the step-aside (DECISIONS #38). 729/729; build OK; ordinary-following trace unchanged (hash reproduced on pre-A6d code). **User-verified 2026-10-04** ("it works, it is all looking good") — commit `4166071`, review `218b321` |
| **A1a** | The item jingles as music-mode SFX on one shared channel interpreter (`notes/16-a1a-plan.md`, DECISIONS #40, planned and implemented by Claude, independently reviewed by Codex: `notes/17-a1a-review.md`, no actionable findings). It follows `engine_1.asm` for the music too: the wave channel an octave lower, perfect pitch, vibrato with rate 0, silent rests, the SFX tempo, the SFX hand-off. `isSoundFinished()` answers `WaitForSoundToFinish`. 812/812; build OK; agent-checked in the browser. **User-verified 2026-10-06** ("very high fidelity and very close to what the game boy sounds like") — commits `3a4fabb`, `732aa12`, `75166d2`, `8b1691e` |
| **A1b** | Item balls and hidden items (`notes/18-a1b-plan.md`, DECISIONS #41, planned by Claude, **implemented by Sol (Codex)**, reviewed by Claude: `notes/19-a1b-review.md`, no blocking findings). Balls per `PickUpItem` (hidden with the box, `get_item1`, the box closes after the jingle and A's release) and saved as `hiddenObjects`; hidden items per `HiddenItems` (text before the give, `get_item2`, the cartridge's full-bag waits); Route 1's Potion sample with its flag-first quirk; `AddItemToInventory_`'s exact rule (first-overflow refusal kept), removal by selected slot, add-before-charge in the Mart and PC, verbatim bag restore; the ASM's interaction order. 864/864; no-ROM 783 pass / 81 skip; build OK. **User-verified 2026-10-06** ("everything works perfectly") — commits `788ba6b`, `2e787c3`, `f7d49ca`, `ba291ea`, review `c259981` |
| **A1c** ✅ **= A1 done** | Trainer sight (`notes/20-a1c-plan.md`, DECISIONS #43; planned and implemented by Claude, **user-verified 2026-10-06**: "it all works well"). The Forest's map script runs `TrainerEngage` on standing passes ($fc quirk, pop-in), with the meet music at spotting, EmotionBubble (61 frames), the `MoveSprite` walk-up, `wJoyIgnore`/`BIT_SEEN_BY_TRAINER`, `EndTrainerBattle`'s pass and `EnterMap`'s `UpdateSprites` after battles. 910/910 (`58dafde`, `b20c237`, `7de5156`). The hop-midpoint `RunMapScript` → V4 behind a tripwire |
| **A5a** | The text printer (`notes/21-a5-plan.md`, DECISIONS #44; Sol implemented, Claude reviewed `notes/22-a5a-review.md`, **user-verified 2026-10-06**). `PlaceString`'s timing (place-then-delay letters, `cont`'s 3 frames and 5 + 5 scroll, `para`'s clear + 20, `prompt`/`done`), single-tile contractions, the bottom-third BG transfer, and `DisplayTextID`'s opening (box at +4, letters at +20) and silent A-release ending for NPC, sign and trainer texts. Map texts carry `<PROMPT>`. 963/963 |
| **A6e** ✅ **= A6 done** | Pikachu's scripted movement (`notes/14-a6e-plan.md`, planned by Codex, implemented by Claude, reviewed by Codex: `notes/15-a6e-review.md`): Yellow's `ApplyPikachuMovementData` ported whole (`pikachu/pikachu_movement.ts`, data `pikachu_movement.json`), in the cartridge's byte coordinates. It drives Viridian's step-aside, Oak's Lab's step after "GRAMPS!" (missing before), the nurse's walk and the heal's Pikachu handoffs, and the emotion preludes 4/6/7/9/13 before the portrait. Corrections to the plan and the review fixes: STATUS → *Found during A6e*. 776/776; build OK. **User-verified 2026-10-05** (play-tested after Codex's re-review passed) — commits `0a89455`, `1a7231f`, `89f620b`, revision `128d7f8`, reviews `0c51262`, `18732e7` |

The July–August work (P1…Maps-v2) is listed in `HISTORY.md` → *Prior work — code
lost*. It does not count here.

### Old *In progress* handoffs

**A5b7g2 reviewed by Claude: passes, no required fix (`notes/56-a5b7g2-review.md`).** Gates re-run: ROM
1604/1604 (twice), no-ROM 1474/130, typecheck/build clean. 9 reviewer mutations: 7 caught, 2 survived as
test gaps (N-1: the seen-by-trainer gate for program events, unreachable today; N-2: the TV's routing test,
for the next `story/` slice). Grok's DOJO finding is confirmed: the Lab shelf is DOJO $1D.
**Next: the user's play-test (note 56 §5, which also covers g1's F-1). Then A5b7g, and so A5b7, is done.
Next slice after that: the StatusScreen port (#58), Claude plans.**

**A5b7g2 CP2 implemented by Grok, 2026-10-15, awaiting Claude's review** (note 54 §13). Commits: data
`8fd0111`, builder `13fd2f6`, bookshelves `269d8c2`, tests in this commit. ROM **1604/1604** (89
files), no-ROM **1474/130**, typecheck/build clean. Five mutations caught and restored. Not run in the
browser. **Stop for review. No later checkpoint started.** The user's F-1 glance from g1 is still open.

**A5b7g2 CP1 (data) done by Claude, 2026-10-15** (Sol was out of usage; note 54 §12). There are 28 new
hidden-event and bookshelf programs (roots checked in the ROM). The 8 plain hidden events carry an additive
`program`. Setup twice byte-identical; additions only. ROM **1577/1577**, no-ROM **1447/130**, typecheck/build
clean. No runtime change. The right poster's `scriptId` was left for CP2.
**Next was CP2** (note 54 §5.3, + note 55 N-2/N-3). The user's F-1 glance from g1 is still open.

**A5b7g1 reviewed by Claude: passes, no required fix (`notes/55-a5b7g1-review.md`).** Gates re-run: ROM
1575/1575 (twice), no-ROM 1445/130, typecheck/build clean. 7 reviewer mutations: 5 caught; 2 survived, both
pre-existing test gaps (N-2: the Lab guard's Delay3; N-3: the borderless free-movement NPC opening), which
go to g2. N-1: `pikachuFacing` restore checks `displaySession` without `active`, which is latent.
**Next: the user's F-1 glance (note 54 §8, g1), then Sol implements A5b7g2 CP1** (note 54 §5.2), adding
N-2/N-3 in CP2.

**Sol's handoff (A5b7g1 implemented, Codex/Sol, 2026-10-15)** (note 54 §§10/11, DECISIONS #60).
CP1 `4cb3f57`; CP2 retires the dead legacy paths and fixes visible Lab hidden text (F-1).
ROM **1575/1575**, no-ROM **1445/130**, three fresh processes each; typecheck/build/diff clean.
Ten production mutations caught and restored; 13 muted browser checks passed with no page/unexpected
resource errors. Owned :5189 stopped; :5173 untouched. **Stop for g1 review. No g2 started.**

**A5b7f is done: implemented by Sol, reviewed by Claude (`notes/53-a5b7f-review.md`, passes, no required fix),
user play-test passed 2026-10-15 ("playtested and everything works well", note 52 §8, START and SAVE).
A5b7g is now approved; CP1 result above.** A5b7f gates: ROM 1563/1563, no-ROM 1433/130, typecheck/build clean.
I traced START and SAVE against the ASM and caught 26 of 31 non-equivalent reviewer mutations.
- **N-1:** five lines have no test. The most important is the text-box dismiss at the end of `menu_closing`:
  without it the message box stays active after SAVE. One assertion catches it. The others: the 10 frames before
  the save sound, the bag's retained scanout through main, and two 1–2-frame message-box details. For A5b7g
  with note 51 N-1.
- **N-2:** the dex/OPTION returns switch to START all at once instead of by thirds (≤3 frames) → J2.
- **N-3:** the STATUS *Completed* table row was above its separator; fixed in the review commit.

**Sol's handoff (A5b7f implemented, 2026-10-15):**
All five checkpoints in approved note 52 are complete. The user lifted the
checkpoint stops during CP3 and authorized completion through CP5.
Commits: CP1 `ab1303d` (Claude check `5ea60c7`), CP2 `0da8f48`, CP3 `86a990e`,
CP4 `d413bf2`, CP5 this handoff commit. Results: note 52 sections 10-14.

START now uses the retained source session: +20/+23 opening, raw shared
cursor, source wrap/Delay3/hollow arrows, silent START, private five-frame
close copy and all CGB submenu return tails. SAVE uses the retained info box,
typed messages, left YES/NO, write once at answer+25, exact waits and real
sound completion, Buffer2/held-A/direct close without START redisplay.
Both legacy classes are retired; no save-data schema or generated changes.

Final ROM **1563/1563** (86 files), no-ROM **1433 pass / 130 skip**,
typecheck/build clean. Main dispatch/storage and muted :5187 browser passed:
all START entries/returns/closes; SAVE YES, real jingle wait, automatic close,
reload/title/CONTINUE at the saved position, NO without write, held-A release,
walking afterward. Thirteen temporary production mutations caught/restored
(four START, nine SAVE). Fresh browser storage only; :5173 save untouched.

Review and play-test have since passed (above). A5b7g1 is implemented above; g2 has not
started. Remaining approved gaps: player-ID/older-file question A4, battle's
shared cursor A5c, submenu internals/play-time frame counter J2, save-bank
lookup V5. All requested A5b7f implementation is complete.

**A5b7e is done: implemented by Sol, reviewed by Claude (`notes/51-a5b7e-review.md`, passes), user play-test passed 2026-10-15 ("checked and passed", note 49 §8). A5b7f is implemented (handoff above).**
Gates re-run: ROM 1499/1499, no-ROM 1369/130, typecheck/build clean. I traced `bills_pc.ts` line by line
against `bills_pc.asm`/ChangeBox/`list_menu.asm` and caught 9 of 11 non-equivalent reviewer mutations.
- **N-1:** two layout lines have no assertion (the submenu label, the empty bottom box).
- **N-2:** a stale pending-spawn flag after a visit with an ineligible starter; harmless today.
- **N-3:** the existing mood-nudge gap.

**A5b7e implemented - awaiting Claude review and user play-test (2026-10-15).**
All five checkpoints in approved note 49 are implemented. The user lifted the
intermediate stop gates and authorized CP3-CP5, including the narrow follower
lifecycle adapter. Commits: CP1 `a7a6edd`, CP2 `2c2f3de`, CP3 `837a4fe`,
CP4 `af55f0c`, CP5 this handoff commit. Results: note 49 sections 10-14.

Bill's PC now uses the retained six-entry menu, source mon/submenus,
withdraw/deposit/release and starter rules, shared existing STATS pages,
Change Box with its real save, and PRINT BOX's empty-box prompt. F-1/F-2 and
N-4 are closed. The legacy Bill menu/bridge is deleted. The follower reconciles
party/HP at result PrintText before glyphs, with coverage and pending status-0
initialization separate. Healthy withdrawal uses settled state 0; fainted
withdrawal stays absent. CP1's dependency is implemented, with tests.

Final ROM **1499/1499** (83 files), no-ROM **1369 pass / 130 skip**,
strict typecheck/build clean, 11 production mutations caught/restored, and a
muted isolated browser run covering all section 8 checks plus follower and
save/reload. No generated changes after CP1; user's :5173 save untouched.
Approved gaps remain: cries/PCM and printer screen (J2), full StatusScreen
port (after A5b7g), following-disabled scene (V2), OT starter identity (A4),
and the existing box/stat-exp data model (J2). Do not mark user-verified yet.
**Next: Claude reviews the implementation; user play-tests note 49 section 8.
Then A5b7f, not started here.**

**A5b7d is done — implemented by Codex/Sol, reviewed by Claude (`notes/48-a5b7d-review.md`), user-verified 2026-10-15.**
All five checkpoints of note 47 implemented: CP1 `ef19db9`, CP2 `044618c`,
CP3 `b0dd53f`, CP4 `85a461b`, CP5 (this handoff commit). Red's item PC,
Pokécenter PC with nested items/Oak/Bill bridge, legacy retirement and shared
opaque tile painting. **1433/1433** with ROM, **1303 pass / 130 skip** without;
typecheck/build clean. Setup twice identical across 873 generated files; only
the text-program mirrors changed. Eight production mutations caught/restored.
Result and browser evidence: note 47 §9. **Reviewed by Claude (`notes/48-a5b7d-review.md`): passes
with one small required fix, F-1** (the main menu keeps a filled ▶ after a choice, and B in the item PC
keeps ▶; ours draws ▷). Gates re-run: 1433/1433, no-ROM 1303/130, typecheck/build/diff check clean;
Claude's 7 extra mutations all caught. N-1: the opaque tile painter also changes the Mart and bag
drawing, so glance at both in the play-test. **F-1 fixed by Claude at the user's request** (3 tests; 2 fail without the fix): 1436/1436, no-ROM 1306/130, typecheck/build/diff check clean. **User play-test passed 2026-10-15 ("all works well", note 47 §7 plus the Mart and bag). A5b7d is done.**
**A5b7e is done (above).**

**A5b7a is done — reviewed (Claude, `notes/40-a5b7a-review.md`, passed) and user-verified 2026-10-14**
(all three checks: PC `'s`, YES/NO, a battle contraction). Gates re-run from `936bcee`: 1299/1299,
no-ROM 1176/123, typecheck/build/diff check clean; six reviewer mutations caught and reverted.
**A5b7b is implemented (Grok, 2026-10-14) and reviewed (Claude, `notes/42-a5b7b-review.md`): passed
with one small required fix.** Gates re-run from `472f902`: 1330/1330, no-ROM 1207/123, typecheck/build/
diff check clean; 8 of 10 reviewer mutations caught (two survivors are test gaps N-1/N-2, the code is
right). **F-1 fixed by Claude at the user's request** (A+B in one frame on BUY/SELL/QUIT now takes A, as
`DoBuySellQuitMenu`; regression test added): ROM 1331/1331, no-ROM 1208/123, typecheck/build clean.
**User play-test passed 2026-10-14 (all seven checks, note 41 §7). A5b7b is done.** **A5b7c1 is implemented by Grok (2026-10-15, note 43 §3 and §3.6) and reviewed (Claude, `notes/44-a5b7c1-review.md`): passed, no code fix.** Gates re-run: 1348/1348, no-ROM 1225/123, typecheck/build clean; 8 of 10 reviewer mutations caught (one equivalent; N-1 saved-cursor and N-2 toss-quantity tests missing). **F-1:** OAK's PARCEL should print "This isn't yours to use!" (`ItemUseNotYoursToUse`; a plan error, the program isn't extracted) → fix in A5b7c2's data checkpoint. **User play-test passed 2026-10-15 ("all works fine", note 43 §3.5). A5b7c1 is done.** **A5b7c2 is implemented by Grok (2026-10-15, `notes/45-a5b7c2-plan.md`) and reviewed (Claude, `notes/46-a5b7c2-review.md`): two required fixes before the play-test.** CP1 `a21d718`, CP2 `188a4a4`, CP3 `eb0d1f3`, CP4 `784607e`, CP5 `461d43f`. Gates re-run: ROM **1386/1386** (74 files), no-ROM **1256/130**, typecheck/build clean, setup re-run no diff; 11 of 12 reviewer mutations caught. **F-1** (input read every third frame, presses dropped), **F-2** (bar recolored mid-animation) and **F-3** (found while fixing: the result message never printed, because nothing ticked the text box) **are fixed by Claude at the user's request**, with N-1/N-2. ROM 1393/1393, no-ROM 1263/130, typecheck/build clean. **User play-test passed 2026-10-15 ("it all works well", note 45 Verification). A5b7c2 is done, and with it A5b7c.** **A5b7d planned by Claude (`notes/47-a5b7d-plan.md`) and approved (O-26 → DECISIONS #57, "yes to all"); Sol implements next** (Red's item PC, the Pokécenter PC, the nested item PC; Oak's PC entry; Bill's PC as a bridge until A5b7e). Carry-overs: note 46 N-3 (cures clear `status` only, harmless) and N-4 (the saved party cursor is clamped; revisit when the PC can shrink the party). Do not start the healing machine. F-2 is fixed in CP1: emptying a slot zeroes the shared list cursors, including the Mart's saved scroll.

*Implementation:* Note 39
§4's three checkpoints under DECISIONS #52: CP1 `1cfead5` numeric printing,
CP2 `943ac7f` standalone no-delay text, CP3 common glyphs and final handoff (this
session's last commit). ROM 1299/1299; no-ROM 1176/123; typecheck/build clean.
Targeted isolated Chrome rendering smoke passed; three production mutations
caught and reverted. Result and user-check instructions at the bottom of note 39.
No A5b7b or later caller migration started.

**A5b7 plan approved (Codex plan, 2026-10-14; DECISIONS #52):** `notes/39-a5b7-plan.md`.
A5b7a–g: shared number/glyph execution, Mart, field items/party, item/top-level PCs,
Bill's PC, save, then legacy cleanup/A6e real-session fixture migration (note 36 N-3).
**A5b7a ✅** (note 39 §4/result, `notes/40-a5b7a-review.md`, user-verified 2026-10-14);
the user play-tests visible slices afterward. Full storage mechanics, Change
Box autosave, new medicine SFX/effects and the observed Full Restore branch bug are
approved exclusions, with homes in note 39 §6. **A5b6's gate approved by the user
2026-10-14 — A5b6 is done.**

**A5b6 reviewed (Grok, `notes/38-a5b6-review.md`, passed, 2026-10-13). No required fix.** Implementation: Claude CP1-CP3 `ad397c2`, `8ba1f11`, `3689f23`; Codex/Sol CP4 `3aa238c`, CP5 `2f08803`. Gates re-run from `2f08803`: ROM 1242/1242 (64 files), no-ROM 1119/123, typecheck/build/diff check clean. Six production mutations caught and reverted. N-1: no committed test fails if the Town Map return latch is removed; the trace and note 37's browser smoke still hold. **Stop for the user play-test** (note 38; A = Z, B = X, `http://127.0.0.1:5173/`). No A5b7, healing-machine or intro-animation work started.

**A5b5c implemented (Codex/Sol, 2026-10-12) and reviewed (Claude, `notes/36-a5b5c-review.md`, passed).** Five checkpoints per approved note 35/#50: 94555e5 (review fixes), 659ef0a (BUG-1), 4f632fd (menu), f07f6c7 (nurse), 34f8947 (cleanup). **User play-test passed 2026-10-12: all six points** (Forest balls, Lab facing/music, first/second/CANCEL nurse, caterpillar YES/NO). **F-1 fixed in `7839e37`; Claude checked it 2026-10-12 (note 36, closed). A5b5c is done.** B selects NO while preserving the drawn cursor for all 15 frames; the regression checks each frame and retains A+B selecting NO. Menus architecture and N-4's opening-update comment corrected. N-2 test removals deferred (optional, on a later touch of those files); baseline remains 1195/1195, no-ROM 1072/123. N-3 goes into the A5b7 plan. **Next: Claude plans A5b6** (school notebook, Town Map, Oak's speech; `notes/23-a5b-plan.md`); nothing claimed yet.

**A5b5b implemented, reviewed (note 34) and user-verified. F-1/F-2 fixed in CP1 (94555e5); BUG-1 fixed in CP2 (659ef0a).** History: First fixed Mom's blackout destination (`0d78633`),
then CP3 Pallet (`aa4479d`) and CP4 Lab (`389fe5f`), per note
32/#49. Final gates: 1152/1152, no-ROM 1032/120, typecheck/build/diff check clean;
27 displays in a full muted browser sequence, zero console errors. Result at
the bottom of note 32. The user's fresh-game play-test (Pallet grass to the Pokédex) passed.

A5b3 is done: Sol implemented, Claude's review passed 2026-10-11
(`notes/29-a5b3-review.md`, no blocking findings; gates re-run: 1015/1015, no-ROM 898/117,
setup twice clean, own mutation caught by 4 tests). Plan and result: `notes/28-a5b3-plan.md`;
DECISIONS #47. The four bank-$02 sounds are extracted/preloaded and tested; bank-$1f
variants stay deferred behind the guard.

**A5b4 is done:** Sol implemented in four checkpoints (`2ad290d`, `2b3403f`, `b2e6bd6`,
`905959b`), and Claude's review passed 2026-10-11 (`notes/31-a5b4-review.md`, no blocking findings;
gates re-run: 1064/1064, no-ROM 944/120, build clean, setup twice clean, own mutation caught by 5 tests).
Plan and result: `notes/30-a5b4-plan.md`; DECISIONS #48. **User-verified 2026-10-11** ("i tested, it all works perfect").
Non-blocking carry-overs: N-1 `waitButton` blanks tile (18,16) (fixed in A5b6 CP1, ad397c2);
N-2 resolved in A5b5a (START/text closes share map plus script NPCs; current
script NPCs are removed before their scenes end). **A5b5 (the existing story handlers) is approved; A5b5a done and reviewed** (2026-10-11; DECISIONS #49):
`notes/32-a5b5-plan.md`, split into A5b5a (handler foundation + small handlers), A5b5b (Pallet + Oak's Lab) and
A5b5c (the nurse + cleanup), in that order. **Sol implements each, Claude reviews each** (`notes/33-a5b5a-review.md`
first); the user play-tests after b and c.

**A5b5a implemented - Codex/Sol, 2026-10-11.** CP1 foundation `0df47e8`;
CP2 small handlers and verification are in `25aa1c2`.
ROM 1113/1113; no-ROM 993 pass / 120 skip; typecheck/build clean; 17 muted
browser flows pass, zero console errors. Result at bottom of note 32.
Claude's `notes/33-a5b5a-review.md` passed. Mom's N-1 is fixed in `0d78633`;
N-2/N-3 are documented in story architecture. A5b5b is implemented above;
A5b5c is reviewed and user-verified; F-1 fixed and checked (`7839e37`). A5b5 is done.

**A5b1 is done: Claude implemented, Sol re-review passed 2026-10-07
(`notes/25-a5b1-review.md`); R-1, N-1 and N-2 closed in `8152bbd`.**
A5b's plan is `notes/23-a5b-plan.md`, approved as DECISIONS #45: seven increments,
with the A5b2 assignment now amended by #46. A5b1 is data only (`notes/24-a5b1-text-data.md`):
`text_programs.json` (539 programs since the review fix, + every map text's DisplayTextID call), `<PROMPT>` kept
in `game_text.json` with a `getText()` strip, and the consumer inventory. The runtime is
unchanged. The fix added the eight medicine results with an `hpDifference` binding, a
coverage test read from the ASM pointer table, the inventory rows, the cry comment and
the note's counts. **A5b2 passed Codex review**
(`notes/27-a5b2-review.md`).

**A5a is done** (Sol implemented, Claude reviewed in `notes/22-a5a-review.md`,
user-verified 2026-10-06: "it all runs well").

A1c is done, and with it milestone A1 (user-verified 2026-10-06: "it all works well").

*A1c, for the record:* implemented by Claude at the user's request ("pls implement
yourself"; DECISIONS #43). Commits `58dafde` (checkpoint 1) and `b20c237` (checkpoints 2–3), then the
docs commit. **910/910**; no-ROM 828 pass, 82 skip; typecheck/build clean. A browser smoke test
on a spare port passed: youngster4 adjacent, youngster2's "!" and 3-step walk-up, a win, moving
again. The user's play-test (`notes/20-a1c-plan.md` §7) **passed**.

### Old queue table (before 2026-10-16)

Claim the top one, finish it, verify, **commit locally**, log it, stop. Full
roadmap in `PLAN.md`.

| # | Slice | Phase | Notes |
|---|---|---|---|
| 1 | **A5** Battle and text presentation | A | **Milestone order approved: `notes/21-a5-plan.md`, DECISIONS #44.** A5a ✅ (user-verified). **A5b: `notes/23-a5b-plan.md`, approved (DECISIONS #45); A5b1 ✅, Sol re-review passed (`notes/25-a5b1-review.md`); A5b2 ✅, Codex review passed (`notes/27-a5b2-review.md`, #46). A5b3 ✅, Claude review passed (`notes/29-a5b3-review.md`, #47). A5b4 ✅, Claude review passed (`notes/31-a5b4-review.md`, #48), user-verified. Next: A5b5 — planned and approved (`notes/32-a5b5-plan.md`, #49): A5b5a reviewed; A5b5b implemented, reviewed (note 34) and user-verified; A5b5c implemented, reviewed (`notes/36-a5b5c-review.md`, passed) and user-verified; F-1 fixed and checked (`7839e37`). A5b6 ✅ (`notes/38-a5b6-review.md`, #51; user-approved 2026-10-14). **Now A5b7, approved as A5b7a–g (`notes/39-a5b7-plan.md`, #52): A5b7a ✅ (`notes/40-a5b7a-review.md`, user-verified 2026-10-14); A5b7b ✅ (user-verified 2026-10-14). A5b7c ✅ (c1 `notes/44-a5b7c1-review.md`, c2 `notes/46-a5b7c2-review.md`, user-verified 2026-10-15). A5b7d ✅ (`notes/48-a5b7d-review.md`, user-verified 2026-10-15). A5b7e ✅ (`notes/51-a5b7e-review.md`, user-verified 2026-10-15). A5b7f ✅ (`notes/53-a5b7f-review.md`, user-verified 2026-10-15). **A5b7g approved (`notes/54-a5b7g-plan.md`, #60): g1 reviewed (note 55); g2 CP2 implemented and awaiting review (note 54 §13), then the StatusScreen port (#58)**, then the healing-machine slice (#50), **then V2 (DECISIONS #55)**, then the intro-animation slice (#51) and A5c–A5f, before V3.** Order: A5a printer/map texts → A5b script/menu texts → A5c battle text → A5d transitions → A5e intros/pic positions → A5f wild catch. Inputs: #31/#41, `04-v1c-plan.md` §1.6, `05-v1d-plan.md` §1.4/§4, `18-a1b-plan.md` §8, `19-a1b-review.md` N-1 |
| 2 | **V2** Pewter City | V | **Moved up (DECISIONS #55): right after A5b7 and the healing machine, before A5c–A5f.** city + Pokécenter, Mart, 2 houses; extract the `script_mart` inventories (note 41 §6). **Preceded by the Pokécenter healing-machine slice** (DECISIONS #50: fade-out, `SFX_HEALING_MACHINE`, healed jingle, flashes, heal order; `notes/35-a5b5c-plan.md` §9) |
| 3 | **V3** Pewter Gym + Museum | V | Brock → BADGE_1; Museum 1F/2F |
| 4 | **V4** Diglett's Cave + Route 3 | V | cave, Route 11 entrance building, Route 3. **Also (DECISIONS #43):** `RunMapScript` at the hop midpoint and the mid-hop spotting aftermath (`notes/20-a1c-plan.md` §1.8); `trainer_tripwires.test.ts` fails first |
| 5 | **V5** Recovered fixes | V | PSYCHIC chart, SFX catch-up, species display names (`MonsterNames`, DECISIONS #44), the padded tileset-read trim (the overworld-sheet trim moved to A5b5c, #50); the map-object audit, incl. hidden-event facing (`notes/19-a1b-review.md` N-2); Pallet's and Oak's Lab's "!" onto `EmotionBubble` (61 frames, `notes/20-a1c-plan.md` §8; now planned in A5b) |

After that come A2, A3 and A4 (in-game trades, new, DECISIONS #29), then Phase B.

**Phase R gate — ✅ passed 2026-09-22:** a fresh clone plays with no ROM and no
setup. From now on every data change is: edit extractor → `npm run setup
pokeyellow.gbc` → commit the regenerated `data/` + `static/` with the code (the
"static/ is up to date" test catches a forgotten re-run).

### Resolved open questions

- ~~**O-29: A5b7g plan**~~ ✅ **Resolved 2026-10-15 → DECISIONS #60** ("yea to all"). Was (`notes/54-a5b7g-plan.md` §9):
  1. Split A5b7g into **g1** (retire the dead legacy text paths, migrate the A6e fixture and the legacy
     tests, add notes 51/53 N-1's seven assertions, census tripwires, F-1, the final A5b regression), then
     **g2** (hidden events and bookshelves as extracted programs: the Lab's right poster branch, the
     bookshelf facing-up one-tile rule, `BookOrSculptureText`'s +23), before the StatusScreen port.
  2. g2's data: additive hidden-event `program` fields, a script id for the right poster, and all four
     bookshelf predefs extracted.
  3. The bookshelf facing rule goes in g2; the hidden-event facing filter stays V5.
  4. Sol implements (two checkpoints each); Claude reviews; the user play-tests g2.
- ~~**O-28: A5b7f plan**~~ ✅ **Resolved 2026-10-15 → DECISIONS #59** ("yes to all"). Was (`notes/52-a5b7f-plan.md` §9):
  1. Split it into A5b7f1 (the START menu) and A5b7f2 (SAVE), each reviewed and play-tested.
  2. The older-file question stays out until A4 adds a player ID.
  3. START gets the shared cursor byte now; battle wires it in A5c.
  4. Sol implements: f1 in three checkpoints, then f2 in two.
- ~~**O-27: A5b7e plan**~~ ✅ **Resolved 2026-10-15 → DECISIONS #58** (yes to all five; Sol implements;
  the StatusScreen port is its own slice right after A5b7g). Was (`notes/49-a5b7e-plan.md` §9):
  1. Build the cartridge's Bill's PC now, with only the note's §7 gaps. This amends #52's limits; PLAN's E2
     drops Bill's PC and DEPOSITED.
  2. Change Box saves the game through the START → SAVE write.
  3. STATS shows the existing stats pages, moved into a shared module. Where does the StatusScreen port go:
     its own slice right after A5b7g (recommended), or with A5c?
  4. Fix F-1 (text speed after lists, A5b7d) and F-2 (capitalized names, A5b7c2); keep the party cursor clamp
     as a guard and close N-4.
  5. One slice, five checkpoints; Sol or Grok implements.
- ~~**O-26: A5b7d plan**~~ ✅ **Resolved 2026-10-15 → DECISIONS #57** ("yes to all"). Was (`notes/47-a5b7d-plan.md` §8):
  (1) show PROF.OAK's PC and run its YES/NO flow, with DisplayDexRating as the existing approved gap;
  (2) Bill's PC stays a bridge until A5b7e;
  (3) generalize the Mart's session slot for both sessions;
  (4) one slice, five checkpoints; implementer Sol (the user's pick).
- ~~**O-25: A5b7c plan**~~ ✅ **Resolved 2026-10-14 → DECISIONS #56** ("yes to all"). Was (`notes/43-a5b7c-plan.md` §8): (1) split into A5b7c1 (bag
  list, USE/TOSS, toss, NotTime, Town Map back to the bag, note 42 N-1–N-3) and A5b7c2 (party-menu
  prompts, ItemUseMedicine, HP bar); (2) extract SFX_HEAL_HP/HEAL_AILMENT in c2; (3) port UpdateHPBar2 as
  a shared module; (4) fix the TS Full Restore branch; (5) Sol implements, Claude reviews, user play-tests.
  No answer assumed.
- ~~**O-24: A5b7b plan**~~ ✅ **Resolved 2026-10-14 → DECISIONS #54** ("yes to all"). Was (`notes/41-a5b7b-plan.md` §9):
  (1) port `DisplayListMenuID` + `DisplayChooseQuantityMenu` now as shared modules
  (amends #52's J2 placement for this list menu only); (2) include the SELECT item swap;
  (3) a screen tile model with Buffer1 save/restore (incl. the message box) and the
  auto-transfer switch; (4) the list's ▼ steady, its CPU-paced blink → J2; (5) one slice,
  six checkpoints, Sol or Grok implements, Claude reviews, user play-tests.
  No answer assumed.
- ~~**O-23: A5b7 plan**~~ ✅ **Resolved 2026-10-14 → DECISIONS #52** (all approved, incl. A5b6's gate). Was (`notes/39-a5b7-plan.md` §8):
  (1) recommend seven implementation slices A5b7a–g, starting with only A5b7a
  (number printing, standalone no-delay calls, common glyphs), Sol implements /
  Claude reviews / user play-tests visible slices;
  (2) recommend retaining the parent plan's existing-effects/storage boundary
  and current SFX bank, with explicit deferred PC/medicine/audio gaps;
  (3) confirm A5b6's four play-test checks passed before implementation.
  No answer assumed and no new accepted decision added to DECISIONS.md.

- ~~**O-22: A5b6 plan decisions**~~ — **resolved 2026-10-13 (DECISIONS #51):** "go" (all five recommendations), and
  Claude implements today. The questions were (`notes/37-a5b6-plan.md` §10), recommendations first:
  (1) one slice, five checkpoints, one review and play-test (alternative: school + Town Map, then the speech);
  (2) the new `HandleMenuInput` port drives the blackboard **and** the intro's name menu (amends #45's J2 placement
  for that menu; alternative: blackboard only);
  (3) the Town Map: everything in `TownMapText` now, `DisplayTownMap`'s internals in a later Town Map audit;
  (4) the intro's animation (fades, slides, shrink, music fade-out): its own slice right after the healing-machine
  slice (alternative: J2, as #45);
  (5) Sol implements, Claude reviews, the user play-tests (assumed).

- ~~**O-21: A5b5c plan decisions**~~ — **resolved 2026-10-12 (DECISIONS #50):** one slice; BUG-1 in the
  extractor; the healing machine in its own slice; Sol implements, Claude reviews when the user says it is done,
  then the user play-tests. The questions were (`notes/35-a5b5c-plan.md` §10):
  (1) one slice with five checkpoints (recommended) or fixes first then the nurse;
  (2) fix BUG-1 in the extractor and regenerate the sprite PNGs (recommended) or a renderer-only fix;
  (3) the healing machine (silent today; needs a music fade-out): its own slice after A5b7, before V2
  (recommended) or J2 as in #39; (4) Sol implements, Claude reviews, the user play-tests (assumed).

- **BUG-1 fixed in A5b5c CP2 (`659ef0a`).** Sprite-table byte size was multiplied by 16 again, so turning balls indexed the following fossil/boulder. Shared size/class validation now extracts 24-tile walkers and four-tile still pictures, rejects malformed sheets, and always renders still row 0 unflipped. All 76 prefixes/pret pixels match; 76 PNGs regenerated, no other generated file changed, setup twice identical. Three Forest balls each pass 600 turning frames in the muted browser; the Lab ball passes its 600-frame watch. Slot allocation was not the cause. Claude review passed (note 36); user-verified 2026-10-12 (the Forest balls stay balls).

- ~~O-20: A5b5 plan decisions~~ — **resolved 2026-10-11** (DECISIONS #49). The user: "go", taking all six
  recommendations: three sub-slices in order; a handler registry; the §5 departures fixed (including Oak's
  invented advice text and the reversed Mart walk); the §9 exclusions; Oak's two-Pokémon branch prints and closes;
  Sol implements and Claude reviews each, the user play-tests after b and c.

- ~~O-19: A5b4 plan decisions~~ — **resolved 2026-10-11** (DECISIONS #48). The user: "go", taking all
  seven recommendations: one slice with four checkpoints; `textId` and `mapObjects` as generated data;
  `bcd`/`decimal` deferred to A5b7; `PrintText`'s `UpdateSprites` stays J2; START's exit uses the shared
  close; the Town Map sign keeps its ending until A5b6; Sol implements, Claude reviews.

- ~~O-18: A5b3 plan decisions~~ — **resolved 2026-10-11** (DECISIONS #47). The user: "go and
  take both of the plan's recommendations". (1) Scope exactly as #45 limits it: the four
  bank-`$02` sounds, extractor headers only. (2) The bank-`$1f` variants of `save`,
  `turn_on_pc` and `enter_pc` are deferred; the guard test stays. Sol implements, Claude
  reviews.
- ~~O-17: A5b detailed plan~~ — **resolved 2026-10-06** (DECISIONS #45). The user: "go and
  yes to all 1 through 4 as recommended". Claude implements, Sol reviews.
- ~~O-16: A5 plan decisions~~ — **resolved 2026-10-06** (DECISIONS #44).
  The user accepted all recommendations and assigned Sol implementation; Claude reviews.
  `notes/21-a5-plan.md` §9, nine decisions:
  recommendation:
  1. the split and its order;
  2. the text data encoding (`
` plus tokens only where needed, a trailing `<PROMPT>`);
  3. contraction glyphs;
  4. the third-by-third BG transfer;
  5. the ▼ blink at 30/30 (you could time it);
  6. `CloseTextDisplay`'s reload frames go to A5b;
  7. species display names go to V5;
  8. the wild catch inside A5;
  9. who implements.
- ~~O-15: A1c plan decisions~~ — **resolved 2026-10-06** (DECISIONS #43). The user: "go". All
  seven recommendations are taken: Sol implements and Claude reviews.
- ~~O-14: A1b plan decisions~~ — **resolved 2026-10-06** (DECISIONS #41). The user: "let me
  have sol implement", "u will review their work"; decisions 1–5 take the recommendations.
- ~~O-13: A1a plan decisions~~ — **resolved 2026-10-06.** The user: "I reply yes for all
  of them", and asked Claude to implement the plan (DECISIONS #40).

- ~~O-12: A6e plan scope and implementer~~ — **resolved 2026-10-04.** The user asked
  Claude to "plan and implement this plan": all three recommendations (DECISIONS #39).

- ~~O-11: A6d plan decisions~~ — **resolved 2026-10-04.** The user requested
  implementation of `notes/12-a6d-plan.md`: all three recommendations accepted.
  A6e split, native follow buffer, midpoint map scripts/trainer sight deferred to A1c
  (DECISIONS #38).

- ~~O-10: A6b plan decisions~~ — **resolved 2026-10-01.** The user: "mark those 4
  decisions as yes" (DECISIONS #37).

- ~~O-9: A6 plan decisions~~ — **resolved 2026-09-27.** The user: "go", taking all four
  (DECISIONS #36).
- ~~O-8: A1 plan decisions~~ — **resolved 2026-09-27.** The user: "yes, pls do walking
  speed first". All six recommendations, with A6 moved before A1a (DECISIONS #35).
- ~~O-5: Sim FPS default~~ — **resolved 2026-09-25.** The user: "match the game boy
  59.7". Done the same day; see DECISIONS #33.
- ~~O-7: V1e plan decisions~~ — **resolved 2026-09-25.** The user: "do v1e as one
  slice"; the other two took the recommended defaults (DECISIONS #34).
- ~~O-6: V1 plan decisions~~ — **resolved 2026-09-22.** The user accepted all six
  recommendations; see DECISIONS #29.

## Archived STATUS sections (moved 2026-11-02)

Moved verbatim from `STATUS.md` on 2026-11-02, at the end of the session that closed A5c3f and ran the timing-tests and
overworld RNG slices (DECISIONS #61).

### In progress (as of 2026-11-02)

**A5c3f, the switch-over** (plan `notes/72-a5c3f-plan.md`; DECISIONS #83–#89). The game runs on the new battle engine
since 09b. The user's play-test passed on 2026-11-01 after the fixes 10c–10f. **Checkpoint 11, the retirement, is
nearly done:**
- 11a ✅ RUN draws from `BattleRandom` (a live bug: it rolled `Math.random()`), §11.79, `4f3e547`.
- 11b ✅ the missing retirement manifests, §11.81, `c0b88da`.
- 11c ✅ the old engine deleted (7,651 lines), §11.86, `7ca9e22`.
- 11d ✅ `battle_ui.ts`, `experience.ts`, `trainer_flow.ts` shrunk to their live callers, §11.92, `61aa262`
  (Codex, then Grok).
- 11e ✅ the production carries (§10.32, checked §11.95, `3c65e29`, Codex). The production carries are cleaned up:
  audio-owned alarm cells, public medicine accessors, `loadMonData`, WRAM-only trainer move selection and the old
  party-menu modes. `bindPlayerSwitch` stays (row closed by 07c). Ten cases retired, one palette pin added; all four
  mutations caught/restored. ROM 5971/5971, no-ROM 5714/257; no ledger or snapshot change, bundle −1,642 bytes.
- 11f ✅ the test helpers (§10.33.4, checked §11.98, `69593af`, Codex). The fixture writers moved verbatim to
  `src/test/party_slot_fixture.ts`; `decodeNick`, `battlePokemonFromPartyBytes` and the flip alias are gone. An import
  guard and a padding pin were added. ROM 5973/5973, no-ROM 5716/257, bundle −93 bytes.

**A5c3f ✅ complete (2026-11-02).**

**The overworld RNG slice (O-49, #91) ✅ complete (Codex, `82450d6`; checked in note 74 §9, 2026-11-02).** Report in note 74 §8.
Claude's check added one pin, the walking-happiness carry, which the brief had missed. ROM 5984/5984, no-ROM 5727/257.
All 26 files / 72 hunks match the supplied spike; cited ASM carries agree. One page-lifetime owner, VBlank calls
outside battle, encounter byte reads, explicit site carries, two-draw gift DVs and no production `Math.random`.
Nine cases added, none deleted; seven plain mutations caught/restored byte for byte. First-run gates pass:
ROM 5983/5983, no-ROM 5726/257, bundle +617. No ledger or snapshot changes. Battle VBlank remains backlogged.

**The timing-tests slice (O-46, #90) ✅ complete (Codex, `0c50bb7`; checked in note 73 §7, 2026-11-02).** Report in note 73 §4.
All 12 code/config files exactly match the supplied spike: one 30 s default, 27 overrides removed, best-of-10
cached render and one AST guard. Three mutations caught/restored byte for byte. First-run gates pass:
ROM 5974/5974, no-ROM 5717/257; both concurrent ROM suites pass, slowest cases 5331.0844 / 5112.6093 ms.
Bundle unchanged. Note 72 §11.16's re-run-alone rule is retired. A5e is not started.

**Rules learned in 11 (note 72):** census rows go only when the source text they record is deleted (§11.89);
snapshots may only lose subtrees named after deleted things (§11.85); a `keep` case reading dead code is replaced by
a new-engine test (§11.88). Spike before every brief, and carry every failure the spike shows into the brief.

**Implementer:** Codex for the overworld RNG slice (DECISIONS #91). Claude checks.

The earlier *In progress* text (play-test findings, A5c3f's checkpoint list, A5c3e, the A5c3f carry list) is in
`HISTORY.md` → *Archived STATUS sections (moved 2026-11-01)*.

### Answered open questions (O-42 … O-45)

- **O-45 ✅ answered 2026-10-26 → DECISIONS #83:** yes to note 72 §9's 1–3 (the OFF-path move presentation, the
  catch's stand-in screens, retirement after the play-test); Grok implements.
- **O-44 ✅ answered 2026-10-24 → DECISIONS #82:** yes to all four of note 71 §9: the AI's move-choice modifications are
  ported in A5c3e; the Pokédex page and naming screen are hand-off ports; Safari Bait and Rock come in; Codex implements.
- **O-43 ✅ answered 2026-10-20 → DECISIONS #77:** A5c3b checkpoint-05 ports the damage, hit and crit routines from the ASM.
- **O-42 ✅ answered 2026-10-22 → DECISIONS #80:** stat experience goes inside A5c3d, as checkpoint-02 (note 70 §2.2).

## Archived STATUS sections (moved 2026-11-01)

Moved verbatim from `STATUS.md` on 2026-11-01, at the end of the session that checked A5c3f 10c–11d (DECISIONS #61).

### In progress (as of 2026-11-01)

**2026-10-30 — A5c3f checkpoint-10 ✅ (10a §11.59, 10b §11.62); the user's play-test ran, found three bugs, and stopped for the day.** Fix them in this order, then the user resumes the play-test (checklist note 72 §11.62.2):
1. **10c ✅ checked (§11.70, `6e6abbb`): the send-out pics, the slide-offs and the ball's hide/show.** Bundle `index-DCWF4j_j.js`.
2. **10d ✅ checked (§11.71, `947f5a7`): the follower's palette.** Bundle `index-Dl3O9buu.js`.
3. **10e ✅ checked (§11.74, `8757cc7`): the move names; finding 3 fixed, confirmed in Chrome.** Bundle `index-DjTcq8Jh.js`.
4. **10f ✅ checked (§11.76, `6b057c1`): battle STATS page 2 prints the cartridge's species name.** The play-test's fixes are complete; **next: the user resumes the play-test (§11.62.2)**, then 11.
5. **The play-test round 2 ✅ (the user, 2026-11-01): "everything works well".** Next: Claude plans and briefs checkpoint-11, the retirement (note 72 §10.1.13, §10.1.16 item 11, the carries in §10.1.15).
6. **Checkpoint-11 planned and split (§11.78, DECISIONS #89): 11a RUN on `BattleRandom` (a live bug: it rolled `Math.random()`), 11b the missing manifests, 11c the deletion, 11d the shrink and carries.**
7. **11a ✅ (§11.79, `4f3e547`): RUN on `BattleRandom`.** 8. **11b ✅ (§11.81, `c0b88da`): the missing manifests.**
9. **11c ✅ checked (§11.86, `7ca9e22`): the old engine is deleted (7,651 lines).** No-ROM 5756/257; ROM 6013/6013.
10. **11d ✅ checked (§11.92, `61aa262`): the shrink (Codex, then Grok).** Bundle `index-BWcH8Scp.js`. ROM 5980/5980; no-ROM 5723/257. **11e/11f inventoried (§11.93): 11e the six production cleanups, 11f the five test-infrastructure helpers. Next: Claude spikes and briefs 11e.**

**A5c3f, the switch-over** (Claude's plan `notes/72-a5c3f-plan.md`; O-45 answered → DECISIONS #83: the BATTLE ANIMATION
OFF move presentation, the catch's stand-in screens, the old engine retiring after the play-test; Grok ran 01–03;
Codex ran 04, #84, and 04b onward. **08 split into 08a–08g (§11.35, §11.41), all ✅**).
Checkpoints: 01 ✅ (trace, §11.1) · 02 ✅ (data, §11.3) · 03 ✅ (the trainer's party, §11.5) · 04 ✅ (the battle's start
up to StartBattle, §11.7) · 04b ✅ (StartBattle to EndOfBattle, §11.10) · 05 ✅ (the OFF move animation, §11.11) · 06 ✅ (the pictures, §11.12) · 07a ✅ (the party codec, §11.17) · 07b ✅ (inputs and outputs, §11.20) · 07c ✅ (the party refresh, §11.22) · 08a ✅ (the session's core, §11.27) · 08b ✅ (the core fixes, §11.29) · 08c ✅ (trainers, §11.34) · 08d ✅ (menus, §11.36) · 08e ✅ (the stand-in screens, §11.38) · 08f ✅ (the catch, §11.40) · 08g ✅ (species names, §11.43) ·
09a ✅ (the live adapter, §11.45) · 09b ✅ (the switch, §11.51) · 09c ✅ (§11.54) · 10a ✅ (§11.59) · 10b ✅ (§11.62) · play-test round 1 (three findings, §11.63–§11.65) · 10c ✅ (§11.70) · 10d briefed · 10e after finding 3's diagnosis · 11 retirement.
08f: all three catch homes, separate once-only stand-in loader, naming/dex adapters and abort audio restoration. ROM6173 /no-ROM5923 validated,250 skips, timing fallbacks recorded; bundle `index-BAeUVEwA.js` unchanged. All15 mutations fail plain assertions. Results/carries: note72 §10.17; stop for Claude's check.

**A5c3e ✅ complete** (note 71 §11.38, 2026-10-26).

**A5c3e, items in battle** (Claude's plan `notes/71-a5c3e-plan.md`, DECISIONS #82; **Codex implements**). **Checkpoint-01 ✅
checked** (note 71 §11.1): the trace passes, all eleven corrections accepted, the four questions answered. The slice is now
01 ✅ · 02 ✅ · 03 ✅ · 04 ✅ · 04b ✅ · 05 ✅ · 05b ✅ ·
06 ✅ · 06b ✅ · 07 ✅ · 07b ✅ · 08 ✅ · 09 ✅ ·
10 the composition (10b if split). **Checkpoint-02 ✅ checked** (note 71 §11.4; Claude applied
the two count/golden exceptions). **Checkpoint-03 ✅ checked** (note 71 §11.6; three test gaps
closed in 04). **Checkpoint-04 ✅ checked** (note 71 §11.8). **Checkpoint-04b ✅ checked** (note 71 §11.11; the one
`SfxEngine` method, bundle now `index-DCGYEZm7.js`). Medicine is split into 05 / 05b. **Checkpoint-05 ✅ checked**
(note 71 §11.13): the happiness event fix is now applied as05b item0; the named USEDITEM2 and mood$83 pins pass.
**Checkpoint-05b ✅ checked** (note 71 §11.16): the real environment, first read 24, redraw 14, the battle palette;
no live mood change (§11.15, the Pikachu audit / J2). **Checkpoint-06 ✅ checked** (note 71
§11.18): the PP logic is right, with two WRAM deviations. `wCurItem` is `wCurPartySpecies` (Claude's brief error), and
the party menu's row loop runs `LoadMonData` for each row. **Checkpoint-06b ✅ checked** (§11.20). **Checkpoint-07 ✅ checked** (§11.22): no bug; one test gap (the reload's HP write-back), closed as 07b's item 0.
**Checkpoint-07b ✅ checked** (§11.24, fix §11.26): the caught mon's home is complete. **Checkpoint-08 ✅ checked** (§11.28, fix §11.30): the trainer AI's items and switching are complete. **Checkpoint-09 ✅ checked** (§11.32): the move-choice modifications are complete; two small test items go into 10's item 0. **The checkpoint-10 brief is written (§11.33); 10 is split into 10 (the player's items) and 10b (the trainer AI,
the Counter regression, the manifests). Next: Codex runs checkpoint-10.** Then 10b closes A5c3e.
**Implementer:** Codex or Grok, whichever the user names; **Grok ran 07b, 08 and 09** (the user, 2026-10-26, while Codex is out). A Claude Sonnet agent may also run
checkpoints from the same briefs. Claude checks each one the same way. A5c3f follows A5c3e.

**Carried into A5c3f** (each is also in its note): fold the `stat_mod_text` extractor into `extractRom()` (it runs from
`extract_dev_data.ts` only; note 69 §10.7); `BattleState`'s `wLowHealthAlarm` (`$D082`) and `wLowHealthAlarmDisabled`
delegate to the audio module or are removed (A5c3d already uses the alarm module); everything in note 70 §7 *Out to A5c3f*; replace the `as unknown as` private-member casts in
`battle_slides.ts`, `battle_enemy_send_out.ts` and `battle_item_medicine_env.ts` with real accessors (note 71 §11.16); rename `loadExperienceMonData`, now the general `LoadMonData_` port (§11.20); sync `main.ts`'s `pcBoxes` from the box bytes, front insertion (§11.23); call `loadTrainerAIItemNames()` at startup (§11.28); remove `TrainerMoveSelection` once callers read `wTrainerClass` (§11.31).
The rest is in `notes/57-findings-backlog.md` (search `A5c3f`).

The earlier *In progress* text (A5c1 → A5c3d, checkpoint by checkpoint) is in `HISTORY.md` → *Archived STATUS sections
(moved 2026-10-24)*.

## Archived STATUS sections (moved 2026-10-24)

Moved verbatim from `STATUS.md` on 2026-10-24, when the A5c3e plan was written (DECISIONS #61). Each block is the
section as it stood that day, before it was rewritten short.

### *Current phase* (as of 2026-10-24)

**Phase R is done** (2026-09-22): the game runs from committed files, no ROM, no setup. **Phase V** rebuilds
the lost 30-map state (V1 ✅ → V2 Pewter → V3 Gym + Museum → V4 Diglett's Cave + Route 3 → V5 fixes), with
Phase A slices placed in between (DECISIONS #29, #35, #55). Done so far: V1, A6, A1, A5a, A5b. **StatusScreen
and the healing machine are user-verified complete.** **V2 (Pewter City) is user-verified complete (2026-10-17):** V2a → V2b → V2c (notes 60–62). **Map-music fade-out is complete and user-verified (2026-10-18):** CP1–CP4 checked, including the door-sound wait (#67/#68; note 63 §10.16). **The intro animation is complete and
user-verified (2026-10-18):** CP1–CP5, note 64, DECISIONS #51/#69. **Now: A5c–A5f** — A5c3a and A5c3b ✅ (2026-10-20); **A5c3c ✅ complete (2026-10-22**; ten checkpoints, note 69 §10.20). **A5c3d planned (2026-10-22**, `notes/70-a5c3d-plan.md`, DECISIONS #80; Codex implements). **A5c3d checkpoint-01 ✅ checked** (note 70 §9.2; Codex). **Checkpoint-02 ✅ checked** (note 70 §9.4). **Checkpoint-03 ✅ checked** (note 70 §9.6). **Checkpoint-04 ✅ checked** (note 70 §9.8). **Checkpoint-04b ✅ checked** (note 70 §9.14). **Checkpoint-04c ✅ checked** (§9.16). **Checkpoint-05 ✅ checked** (§9.18; four test gaps carried to 05b item 0). **Checkpoint-05b ✅ checked** (§9.20; three test gaps carried to 06 item 0). **Checkpoint-06 ✅ checked** (§9.22; three test gaps carried to 06b item 0). **Checkpoint-06b ✅ checked** (§9.24; one test gap carried to 07 item 0). **Checkpoint-07 ✅ checked** (§9.26; one blackout `Delay3` fix and four test gaps carried to 08 item 0). **Checkpoint-08 ✅ checked** (§9.28; clean, no item 0). **Checkpoint-08b ✅ checked** (§9.30). **A5c3d ✅ complete (2026-10-24**, thirteen checkpoints). Next: plan A5c3e (Claude, note 71; items in battle).

---

### *In progress* (as of 2026-10-24)

**A5c3d ✅ complete, 2026-10-24** (note 70 §9.30; thirteen checkpoints, all checked). **Next: A5c3e, items in battle** (note 68 §2 row A5c3e: the battle bodies of `UseItem`, X items, Guard Spec, Dire Hit, Poké Doll, the PP items, the flute, `ItemUseBall`'s flow and texts, and the trainer AI's items and switching). It has no plan yet: Claude writes `notes/71-a5c3e-plan.md` first, then Codex runs a checkpoint-01 trace. A5c3f (the switch-over and your play-test) follows.

**A5c3b ✅ complete, 2026-10-20** (checkpoints 01–07, note 68 §11.34). **A5c3c planned, 2026-10-21** (Claude, `notes/69-a5c3c-effects.md`; **Codex implements**, DECISIONS #78). **Checkpoint-01 ✅ checked** (note 69 §10.1; the slice is now eight checkpoints: 01–05, 06, 06b, 07). **Checkpoint-02 ✅ checked** (§10.3): dispatch, shared helpers and Yellow's 12-frame refresh. **Checkpoint-03 ✅ checked** (§10.5): entry-screen hardening and the status ailments. The stat family is split into checkpoint-04 (stat up / down, §10.6) and 04b (Haze, Mist, Focus Energy, Reflect / Light Screen); the slice is now nine checkpoints. **Checkpoint-04 ✅ checked** (§10.7): stat up / down, the stat-name extractor, Minimize and Rage. **Checkpoint-04b ✅ checked** (§10.9): Haze, Mist, Focus Energy, Reflect / Light Screen; the stat family is done. **Checkpoint-05 ✅ checked** (§10.11): multi-turn moves and escape; one test gap (the escape rejection boundary) goes to checkpoint-06 item 0. **Checkpoint-06 ✅ checked** (§10.13): HP movement, Heal and Substitute, with the escape boundary closed. **Checkpoint-06b ✅ checked** (§10.16; Grok): Transform, Conversion, Mimic, Disable and Splash; all 34 effect labels now exist. The rest is split: **checkpoint-07** (the composed registry, every ID through the real execute stage, the §4 bug pins; brief §10.17) and **checkpoint-07b** (the 139-row retirement manifest); the slice is now ten checkpoints. **Checkpoint-07 ✅ checked** (§10.18; Grok): the composed registry, all 86 IDs through execute on both sides, the §4 bug pins. **Checkpoint-07b ✅ checked** (§10.20; Grok): the 139-row retirement manifest. **A5c3c ✅ complete, 2026-10-22.** Carry-overs: `getMonName` byte-exactness (A5c3f) and the `PrintStatText` overrun (J2), both in the backlog. **A5c3d planned, 2026-10-22** (Claude, `notes/70-a5c3d-plan.md`; **Codex implements**, DECISIONS #80; O-42 answered: stat experience is checkpoint-02). Eight checkpoints: 01 the trace (no code), 02 stat experience (the one live change, no behaviour change), 03 the battle SFX (data), 04 shared plumbing, 05 send-out and switching, 06 EXP / level-up / learning moves, 07 faint, victory and blackout, 08 `EndOfBattle`, the loop driver and the retirement manifests. **Checkpoint-01 ✅ checked** (note 70 §9.2): passes; Codex's corrections hold (run result 2, a two-copy `LoadHudTilePatterns`, 14-frame back pic, the PCM's three-frame prefix). Seven questions answered there. The slice is now 01 · 02 · 03 (+ the two end-text keys) · 04 · 04b (audio bridge) · 04c (yielding text) · 05/05b · 06/06b · 07 · 08/08b. **Checkpoint-02 ✅ checked** (note 70 §9.4): stat experience; new bundle baseline `index-DmUTdeN6.js`. **Checkpoint-03 ✅ checked** (note 70 §9.6): the three battle SFX and the two end-battle text programs, data only. **Checkpoint-04 ✅ checked** (note 70 §9.8): shared plumbing. **Checkpoint-04b ✅ checked** (note 70 §9.14): the battle audio bridge, after two correction rounds (§9.10, §9.12); new bundle baseline `index-CSNAcAv6.js`. **Checkpoint-04c ✅ checked** (note 70 §9.16): the three test gaps closed, the yielding `text_asm` continuation and the two money bindings; new bundle baseline `index-DbYKMUqM.js`. **Checkpoint-05 ✅ checked** (note 70 §9.18): the player side of send-out and switching; bundle unchanged. **Checkpoint-05b ✅ checked** (note 70 §9.20): the enemy side of send-out, replacement and SHIFT; bundle unchanged. **Checkpoint-06 ✅ checked** (§9.22). **Checkpoint-06b ✅ checked** (§9.24). **Checkpoint-07 ✅ checked** (§9.26; required blackout fix completed in08). **Checkpoint-08 ✅ checked** (§9.28; clean): EndOfBattle, the flat battleLoop, the blackout `Delay3` fix and five item 0 regressions. **Checkpoint-08b ✅ checked** (§9.30; Codex implemented, Claude ran the final gates after Codex ran out of credits): 26 whole-battle ledgers and the executable 26/17 retirement manifests. **A5c3d ✅ complete, 2026-10-24.**

**A5d ✅ done and user-verified, 2026-10-18** ("everything works as intended").

**A5c1 ✅ complete, 2026-10-19** (`notes/66-a5c1-plan.md`, DECISIONS #72; CP1 Codex, CP2 Codex + Grok, CP3–CP5 Grok,
each checked by Claude, §10.20). It has no play-test: nothing in the game changes until A5c3.

**A5c2 ✅ complete, 2026-10-19** (`notes/67-a5c2-plan.md`, DECISIONS #74; CP1–CP5 Codex, each checked by Claude,
§11.19). The battle menu, the bag and RUN, the party hand-off and `MoveSelectionMenu`, all unused until A5c3; no
play-test. **A5c3 planned, 2026-10-19** (`notes/68-a5c3-plan.md`, Claude): re-split into six sub-slices, A5c3a–A5c3e unused,
then A5c3f the switch-over with your play-test (about 27 CPs), and A5c3a (state and plumbing) planned in detail.
**O-41 answered: yes to all** (DECISIONS #75). **Grok implements. A5c3a CP1 ✅ checked** (note 68 §10, §11.1). **A5c3a CP2 ✅ checked** (note 68 §11.3). **A5c3a CP3 ✅ checked** (note 68 §11.5). **A5c3a checkpoint-04 ✅ checked** (note 68 §11.8). **Checkpoint-04b ✅ checked** (§11.11). **Checkpoint-05 ✅ checked** (§11.13). **A5c3a ✅ complete, 2026-10-20.** **A5c3b checkpoint-01 ✅ checked** (§11.15; b1/b2 split, checkpoints 02–07). **Checkpoint-02 ✅ checked** (§11.17). **Checkpoint-03 ✅ checked** (§11.19). **Checkpoint-04 ✅ checked** (§11.22; Codex, finished by Grok). **A5c3b1 ✅ complete.** **Checkpoint-05 ✅ checked** (with its fix, §11.24–11.26). **Checkpoint-05b ✅ checked** (§11.28). **Checkpoint-06 ✅ checked** (with its fix, §11.30–11.32). **Checkpoint-07 ✅ checked** (§11.34). **A5c3b ✅ complete.** **A5c3c checkpoints 01–06 checked** (note 69 §10.1, §10.3, §10.5, §10.7, §10.9, §10.11, §10.13). **A5c3f carry-over:** fold the `stat_mod_text` extractor into `extractRom()` (it runs from `extract_dev_data.ts` only; §10.7). **A5c3f carry-over:** `BattleState`'s `wLowHealthAlarm` (`$D082`) and `wLowHealthAlarmDisabled` delegate to the audio module or are removed. **O-43 answered → #77** (checkpoint-05 ports the math from the ASM).

**A5c–A5f is planned:** `notes/65-a5c-a5f-plan.md` (Claude, 2026-10-18). It re-splits the work into six sub-slices
(A5d → A5c1 → A5c2 → A5c3 → A5e → A5f) and plans A5d (the transitions) in detail. **Approved (O-38 → DECISIONS #70).
A5d CP1 ✅ checked by Claude** (note 65 §10.10, passes; the three open questions decided there).
Claude checks each CP; the user names the implementer (Codex or Sonnet).

### *Next up* queue (as of 2026-10-24)

Claim the top one, finish it, verify, **commit locally**, log it, stop. Full roadmap in `PLAN.md`.

| # | Slice | Phase | Notes |
|---|---|---|---|
| 1 | **A5c–A5f** | A | Note 65, DECISIONS #70; **A5d ✅ user-verified** → **A5c1 ✅** (note66) → **A5c2 ✅** (note 67) → **A5c3** (note 68, #75: a–e unused, f switch-over; **A5c3a ✅ complete (checkpoints 01–05, §11.13); A5c3b checkpoint-01 ✅; checkpoint-02 ✅; checkpoint-03 ✅; checkpoint-04 ✅ (A5c3b1 complete); checkpoint-05 ✅ (with its fix, §11.26); checkpoint-05b ✅ (§11.28); checkpoint-06 ✅ (§11.32); checkpoint-07 ✅ — **A5c3b ✅ complete (§11.34)**; ****A5c3c ✅ complete (note 69 §10.20); A5c3d planned (note 70, #80); A5c3d checkpoint-01 ✅ (note 70 §9.2); checkpoint-02 ✅ (§9.4); checkpoint-03 ✅ (§9.6); checkpoint-04 ✅ (§9.8); checkpoint-04b ✅ (§9.14); checkpoint-04c ✅ (§9.16); checkpoint-05 ✅ (§9.18); checkpoint-05b ✅ (§9.20); checkpoint-06 ✅ (§9.22); checkpoint-06b ✅ (§9.24); checkpoint-07 ✅ (§9.26); checkpoint-08 ✅ (§9.28); checkpoint-08b ✅ (§9.30) — **A5c3d ✅ complete (2026-10-24)**; next: plan A5c3e (items in battle, note 71)**; A5c3f must delegate or remove BattleState's two alarm cells; checkpoint-05 ports the math (#77)**) → A5c3 program → A5e intro → A5f wild catch, with catch demo folded in |
| 2 | **V3** Pewter Gym + Museum | V | Brock → BADGE_1; Museum 1F/2F |
| 3 | **V4** Diglett's Cave + Route 3 | V | Also `RunMapScript` at the hop midpoint (#43; `trainer_tripwires.test.ts` fails first) |
| 4 | **V5** Recovered fixes | V | PSYCHIC chart, SFX catch-up and bank-aware lookup, species display names, the map-object audit incl. hidden-event facing (note 19 N-2), **the CGB palette-command hold** (2 held frames before each `SET_PAL_*`'s Delay3; DECISIONS #73) |

After that: **the opening and title screen** (DECISIONS #69: copyright, Game Freak star, Yellow's intro movie, the title
animation and Pikachu's PCM clips; backlog entry in note 57), then **the battle-mechanics audit** (#70), then A2, A3, A4
(in-game trades, plus the player ID and the older-save question, #59), then Phase B.
Before planning any of these, search `notes/57-findings-backlog.md` for the slice id.

### Slice notes (as of 2026-10-24)

- **R1a–c** — done; see *Completed*, `notes/01-r1a-graphics-export.md`, and
  ARCHITECTURE → *Data flow* / *Game loop & background tabs*.
- **Driving the game from browser automation:** synthetic key taps shorter than
  one read are lost, because `input.ts` polls key *state*: once per tick (16.7 ms)
  in menus and text, and since A6a once per standing pass (33.5 ms) in the overworld. Hold each key ~100 ms (keydown → wait → keyup via
  `window.dispatchEvent`, `e.key` names: `x` = A, `z` = B (since DECISIONS #71; harnesses in `notes/` before 2026-10-18's swap used `z` = A), `Enter` = Start, arrows).
  Walking one step = ~160 ms held. More from V1b:
  - Start a temporary server with `npx vite --host 127.0.0.1 --port <spare>
    --strictPort`. Plain `npx vite` binds `localhost`, which is IPv6 `::1` here, so
    `127.0.0.1` URLs time out.
  - The splash needs a real click, then about a second before the title shows.
  - Debug overlay: backtick, then Skip Intro (Pikachu), then the warp dropdown + Warp.
  - The debug panel shows `Map … step x,y … dir:`, which is handy to read back with
    JS.
  - The first step after any warp skips the warp check (`justWarped`). A debug warp
    next to a door needs one step away and back.
  - A text box with `cont` lines needs one A press per scroll.
  - From V1c: a `javascript_exec` call times out after **45 s**, so keep each walk or
    button loop short. A stray A press that opens a text box makes every walk loop
    stall. The tab can turn `hidden`: rAF stops, and the debug panel stops
    rebuilding until the tab is visible again.
  - To stage a story state, edit the save in `localStorage` (`p151-s`: `mapName`,
    `playerX/Y` in px = step × 16, `eventFlags`, `party`) and CONTINUE. That's how
    V1c reached the lab rival. Use a spare port (V1c used 5179), so test saves never
    touch the user's 5173 origin, and clear them afterwards.
  - Music changes show up as `performance.getEntriesByType('resource')` entries
    under `/audio/music/`, one per track per page load.
  - From V2a CP4: arrow keys are `ArrowUp`/`ArrowDown`/…; text boxes close with **B** (A re-talks); after `NEW GAME` →
    "Skip intro? YES" the party is **empty** (the debug panel may still show a stale lead — type a species + `+ Add`); the panel
    lags about a second; the game only advances while a script runs in the page; don't press `-`/`=`; don't poll `getImageData`
    every frame. Details: `notes/60-v2-plan.md` §16.
- **V1 is done** (V1a–V1e). The detail is in `notes/02-v1-plan.md` and `notes/03-v1b-plan.md`
  … `notes/06-v1e-plan.md`. Two V1e patterns later slices will reuse:
  - **Map script state:** a map whose ASM keeps `w<Map>CurScript` saves its resting
    value with `getMapScript` / `setMapScript` (`events.ts`), as
    `story/viridian_city.ts` does (DECISIONS #34).
  - **ASM push-backs** (`StartSimulatingJoypadStates`) are the `pushPlayer` script
    command, not `movePlayer`: they collide and hop ledges.
- **A6 is done** (2026-10-05): `notes/08-a6-plan.md` (the loop's 2-frame pass, player 16 /
  NPC 34 frames per step), decisions in DECISIONS #36–#39. Each later slice has its own
  plan and review: A6c `notes/10-a6c-plan.md` + `11-a6c-review.md`, A6d `12-a6d-plan.md` +
  `13-a6d-review.md`, A6e `14-a6e-plan.md` + `15-a6e-review.md`.
- **A1 (after A6)** is planned in `notes/07-a1-plan.md` (2026-09-27), with the decisions
  in DECISIONS #35: A1a → A1b → A1c.
- **Browser automation:** the game's A button is **X** and B is **Z** (DECISIONS #71, 2026-10-18; before that it was
  the other way round). Say so when handing over for a play-test.

## Archived PROJECT state and PLAN A5 row (moved2026-11-03)

Historical snapshots, superseded by the November3 handoff. Preserved verbatim; not current status.

## State as of 2026-11-01

- **The July–August code was lost** (DECISIONS #26). `game/` was re-created from
  vanilla upstream (`gididaf/pokemon-yellow-typescript` @ `05faa114`).
- **24 maps**: upstream's 12 (Pallet Town, the two houses, Oak's Lab, Route 1, Route 22,
  Viridian City + Pokécenter, Mart, School, Nickname House), the 7 Route 2 / Viridian
  Forest maps (V1), and Pewter City + Pokécenter, Mart and two houses (V2a). The Forest
  trainers battle as in the original (V1c); Oak's Pikachu catch runs the original's
  catch demo, which the old man shares (V1d); the real Viridian old men replace
  upstream's demo gates and the walk north is open (V1e) — **V1 done**.
- **5984/5984** tests (2026-11-02, after the overworld RNG slice; no-ROM 5727 pass / 257 skip). Counts fell from a 6304 peak as the old engine's tests retired under their manifests (note 72 §11.78–§11.92). The live count is in `STATUS.md`.
- **A5c3f (2026-10-26 → 11-01):** the game switched to the new battle engine, ported from the ASM (checkpoint-09b). The user's play-test found four bugs, fixed in 10c–10f, then passed. The old upstream engine is retired (11a–11f; RUN's `Math.random()` roll fixed on the way). **A5c3f done 2026-11-02.**
- **2026-11-02:** one 30 s suite timeout (note 73, #90), and the cartridge's `Random` in the overworld (note 74, #91):
  VBlank's per-frame call, the encounter's two bytes, each site's carry, and no production `Math.random`. Next: A5e.
- Since A6a (2026-09-28) the overworld moves at the Game Boy's pace: a 2-frame pass, 16 frames a player step, 34 an NPC step (DECISIONS #36). A6b–A6e (done and user-verified by 2026-10-05; A6 complete) port the order inside a pass, NPC wandering and turning, Pikachu's idle behavior, the ledge hop with Pikachu on Yellow's follow buffer, and Pikachu's scripted movement (DECISIONS #37–#39). A1a (2026-10-06, user-verified) ported the item jingles and brought the music engine to `engine_1.asm`: the wave channel an octave lower, perfect pitch, vibrato, silent rests (DECISIONS #40).
- **A1b done 2026-10-06** (implemented by Sol, reviewed by Claude, user-verified; DECISIONS #41): collectible item balls that stay gone in saves, hidden items and Route 1's sample per the ASM, the cartridge's text/sound waits, the slot-order/99 inventory rule and selected-stack removal.
- **A1c done 2026-10-06** (Claude; DECISIONS #43; user-verified): Forest trainers spot the player as `TrainerEngage` does, with the meet music, the "!" and the walk-up. **Milestone A1 is done.** Next: A5, V2.
- **A5a done 2026-10-06** (Sol implemented, Claude reviewed, user-verified; DECISIONS #44): text types, scrolls and ends as the cartridge's printer does; NPC, sign and trainer texts open and close per `DisplayTextID`. Next: A5b.
- The game ticks at the Game Boy's 59.7275 Hz (DECISIONS #33).
- **A5c (the battle) in progress** (`notes/65-a5c-a5f-plan.md`, DECISIONS #70): A5d (transitions) ✅ user-verified 2026-10-18; A5c1 (foundations) and A5c2 (menus) ✅ 2026-10-19; A5c3 (the battle engine from the ASM, note 68, #75) runs as six sub-slices, all built unused until A5c3f switches the game over. **A5c3a (state and plumbing) and A5c3b (the whole turn, MainInBattleLoop down) ✅ 2026-10-20. A5c3c (every move effect, note 69, Codex and Grok) ✅ 2026-10-22.** A5c3d (faint, EXP, switching and the end; note 70, #80, Codex) ✅ 2026-10-24 (thirteen checkpoints). A5c3e (items in battle and the trainer AI; note 71, #82, Codex and Grok) ✅ 2026-10-26 (checkpoints 01–10b: medicine, the PP items, catching, the trainer AI's items, switching and move choice, proved in whole battles; the bundle changed once, at 04b, to `index-DCGYEZm7.js`). Then A5c3f (switch-over). The production bundle changed once, on purpose, at A5c3d checkpoint-02 (stat experience on each Pokémon, no behaviour change): then at checkpoints 04b and 04c (opt-in shared-audio and text-runner hooks, no behaviour change): now `index-DbYKMUqM.js`.
- **A5b planned by Sol 2026-10-06, approved as DECISIONS #45**: seven increments
  (`notes/23-a5b-plan.md`): text, sprite-set and audio extraction, then execution/close,
  story, school/intro and menu texts. **A5b1 done 2026-10-07** (Claude implemented, Sol
  reviewed and signed off): `text_programs.json` holds the cartridge's text programs and each
  map text's call; the runtime is unchanged until A5b4. **A5b2–A5b4 done** (sprite sets, key-item/PC
  SFX, the text runner and exact close; A5b4 user-verified). **A5b5a/b done 2026-10-11** (DECISIONS #49: a
  `(map, textId)` handler registry on the display session; Mom, TV, Daisy, Route 1, Mart, Viridian's
  talkers, Pallet's Oak scene and Oak's Lab; A5b5b user-verified). **A5b5c implemented and reviewed
  2026-10-12** (`notes/36-a5b5c-review.md`: the A5b5b fixes, BUG-1, yes/no timing, the nurse on one
  display; tests 1195/1195; user-verified; F-1 fixed). **A5b6 is done** (`notes/38-a5b6-review.md`, passed; user-approved 2026-10-14). A5b7 is approved as seven slices A5b7a–g (`notes/39-a5b7-plan.md`, DECISIONS #52); **A5b7a is done** (`notes/40-a5b7a-review.md`, user-verified 2026-10-14), with 1299/1299 tests and clean typecheck/build; A5b7b (the Mart) is done (`notes/42-a5b7b-review.md`, user-verified 2026-10-14); A5b7c (the bag, toss, field medicine, the HP bar) is done (`notes/44-a5b7c1-review.md`, `notes/46-a5b7c2-review.md`, user-verified 2026-10-15), with 1393/1393 tests; A5b7d (the item and Pokécenter PCs) is done (`notes/47-a5b7d-plan.md`, `notes/48-a5b7d-review.md`, user-verified 2026-10-15; 1436/1436 tests); A5b7e (Bill's PC) is done (`notes/49-a5b7e-plan.md`, `notes/51-a5b7e-review.md`, user-verified 2026-10-15; 1499/1499 tests); A5b7f (START and SAVE) is done (`notes/52-a5b7f-plan.md`, `notes/53-a5b7f-review.md`, user-verified 2026-10-15; 1563/1563 tests); A5b7g (legacy retirement; hidden events and bookshelves as programs) is done (`notes/54-a5b7g-plan.md`, reviews `55`/`56`, user-verified 2026-10-16; 1604/1604 tests). **A5b7, and so A5b, is complete.** The StatusScreen port is done (note 58, DECISIONS #62, user-verified 2026-10-16), and so is the Pokécenter healing machine (note 59, DECISIONS #63, user-verified 2026-10-16). V2 runs as V2a → V2b → V2c (note 60, DECISIONS #64): **V2a (Pewter City, its Pokécenter, Mart and two houses; Mart lists read from the ROM) V2b (the museum and gym guides, the east block; note 61) and V2c (Jigglypuff and the sleeping Pikachu; note 62) are user-verified 2026-10-17: **V2 is done.** The map-music fade-out (note 63) and the intro animation (Oak's speech frame for frame, note 64) are done and user-verified 2026-10-18. Next: A5c–A5f, re-split by note 65 (DECISIONS #70) as A5d → A5c1 → A5c2 → A5c3 → A5e → A5f, the battle becoming a frame program on a `BattleScreen`; A5d (the transitions) is done and user-verified (2026-10-18), A5c1 (battle foundations, note 66) and A5c2 (the battle's menus, note 67) are done (2026-10-19), and A5c3 (note 68, DECISIONS #75) is in progress: A5c3a and A5c3b are complete (2026-10-20), and A5c3c (the move effects) is planned in note 69 (2026-10-21);
  species display names belong to V5.
- **Runs with no ROM, from committed files** (Phase R done): the browser loads
  only `static/`, upstream's upload gate is deleted, and `data/` + `static/` are
  in git. A fresh clone plays with no ROM and no setup.
- The game keeps running in background tabs (DECISIONS #27).
- Git: local repo, baseline commit, never pushed (DECISIONS #24).
- Plan: **36 milestones** — R (split R1a–c), **V** (rebuild the lost 30-map
  state), A (core systems), B–I (story order), J (postgame), X (extras).


| A5 🔨 (A5a ✅ 2026-10-06, user-verified; A5b1–A5b5 ✅, A5b5c user-verified 2026-10-12, `notes/36-a5b5c-review.md`; A5b6 ✅ (`notes/38-a5b6-review.md`, user-approved 2026-10-14); A5b7 approved as A5b7a–g (`notes/39-a5b7-plan.md`, #52), A5b7a and A5b7b ✅ user-verified 2026-10-14; A5b7c ✅ user-verified 2026-10-15; A5b7d ✅ user-verified 2026-10-15; A5b7e ✅ user-verified 2026-10-15; A5b7f ✅ user-verified 2026-10-15; A5b7g ✅ user-verified 2026-10-16 — **A5b done**; A5c–A5f re-split by `notes/65-a5c-a5f-plan.md` (DECISIONS #70) as A5d → A5c1 → A5c2 → A5c3 → A5e → A5f; A5d ✅ user-verified 2026-10-18; A5c1 ✅ 2026-10-19 (note 66, #72); A5c2 ✅ 2026-10-19 (note 67, #74); A5c3 in progress (note 68, #75: A5c3a–f; A5c3a ✅ and A5c3b ✅ 2026-10-20; A5c3c ✅ 2026-10-22, note 69; A5c3d ✅ 2026-10-24, note 70; A5c3e ✅ 2026-10-26, note 71; A5c3f ✅ 2026-11-02, note 72) — **A5c done**; then the timing tests (#90, note 73) and the overworld RNG (#91, note 74) ✅ 2026-11-02; **A5e next**, then A5f) | **Battle and text presentation per the ASM** (DECISIONS #31, #41) — **runs right after A1, before V2.** (1) All 8 battle transitions (`engine/battle/battle_transitions.asm`: DoubleCircle, Circle, Spiral in both directions, Horizontal/Vertical stripes, Shrink, Split, plus the flash) and the choice between them: trainer bit, enemy ≥ lead + 3 levels, dungeon map (`data/maps/dungeon_maps.asm`, keeping its missing-maps bug). Map-trainer battles use it too; today they cut straight in. (2) Enemy pic positions: a w-wide front pic sits at tile 12 + ⌊(8−w)/2⌋ (`home/pics.asm` `LoadUncompressedSpriteData`), so the 47 5×5 pics move 8 px left; the trainer intro pic sits at tile 12 (`init_battle.asm:46`), not 13. (3) Battle text that types out and scrolls on `cont` instead of paging. (4) **Overworld text-box endings** (DECISIONS #41, `notes/18-a1b-plan.md` §8): a `done` text waits silently and closes on A's release (`HoldTextDisplayOpen`), a `prompt` ending shows ▼, `PrintText`'s `Delay3`, `para`'s 20 frames, the two-step `cont` scroll; needs each text's terminator from the extractor, and reuses A1b's text primitives. Detail: `notes/04-v1c-plan.md` §1.6 | a Route 1 wild battle → DoubleCircle; a Forest wild battle → horizontal stripes; a Forest trainer → Shrink (Split when ≥ 3 levels above the lead); the Oak's Lab rival → Spiral; Caterpie drawn at x 104; battle text types letter by letter; closing an NPC's text makes no beep and waits for A's release |

## Archived PROJECT state (moved 2026-11-05 after checkpoint-08c review)

## State as of 2026-11-04 — stopped after A5e checkpoint-04 (live silhouette intro, user-verified)

- **R1, V1, A6, A1 and V2 are done (5/36 milestones).** A5a/b/c/d are done; A5e and A5f remain open.
  The lost July–August code was rebuilt from upstream; the live path reaches Pewter across 24 maps.
- **No ROM at runtime.** 196 committed JSON data files and a static mirror with 525 PNGs and 3 tilemaps.
  Vanilla art, local play, no distribution or push.
- The ASM-backed battle engine has been live since A5c3f checkpoint-09b, and the old engine is retired.
- **Today: A5e checkpoint-04 (note 79).** Claude planned and reviewed; Grok 4.7 implemented 04a; Grok, then Codex,
  implemented 04b.
  - Every battle now runs the cartridge's silhouette slide, with real raster timing.
  - The LCD-off span is 2 dark ticks, so the screen blinks white for about 3 frames. Music isn't updated during
    them (DECISIONS #97).
  - The battle screen inherits the transition's black palette registers.
  - The interim slide is deleted.
  - Four valid implementer stops, each from a gap in the brief, were ruled in note 79 §8.11–§8.14.
  - Claude accepted it in §10, and the user play-tested it the same night.
- **Verified baseline:** 6038/6038 ROM; no-ROM 5781 pass / 257 skip; 239 files; default workers.
  - Bundle `index-JN4Ut5jo.js`, 659,202 bytes.
  - Typecheck, build and the marker check pass.
- **Next:** Grok implements A5e checkpoint-05 (poof data, data only; briefed in note 80 on 2026-11-05, #98), then Claude reviews.
  After that: 06 the OAM sub-animation player, 07 the live poof, 08 the remaining cues, 09 the closeout, then A5f.
- **O-50 answered 2026-11-04 (DECISIONS #94):** attack move animations are a separate future slice; A5e keeps
  them on the OFF path and plays only the traced presentation IDs (poof).
- The user ended the day. Keep all commits local and the existing data/art protected. After A5e: A5f's catch/demo
  integration, then V3 Gym/Museum, V4 and V5. Full detail: [STATUS](STATUS.md), notes75–77 and battle architecture.

### 2026-11-17 (opening checkpoint-05 closed; checkpoint-06 is next) — Claude

- Grok's PASS (`96c51ba5`, on Codex's `c8de03ec`) recorded; the user's play-test of the title's build passed
  (note 114 §11, DECISIONS #145 closed). Context files updated for handoff. Next: plan checkpoint-06 (*In progress*).

## Archived PROJECT state (moved 2026-11-08 when V3 closed)

## State as of 2026-11-07 (end of day) - V3 in progress

- **R1, V1, A6, A1, V2 and A5 are done (6/36 milestones).** The playable path reaches Pewter across 27 maps. The
  ASM-backed battle engine is live and the old engine and the old catch-demo renderer are retired.
- **No ROM at runtime.** 203 committed JSON files and their static mirror, 527 PNGs and 3 tilemaps. Vanilla art,
  local play, no remote and no push.
- **V3 (note 88):** Pewter Gym, the Museum and the first badge, in five checkpoints. Route 3 moves in as 04, before
  Brock's win (05), so the east edge is never open without its connection (#106). Done: 01, the three maps,
  walkable with their texts (plus a fix: farcalled printed texts talk). 02a, the Museum ticket (map trigger, ¥50 with
  the MONEY box, the refusal step), is reviewed and awaits the user's play-test. Next: 02b (the Old Amber, the hiker),
  02c (the fossil pop-ups), 03 the Gym.
- **Unscheduled:** attack move animations (#94), the evolution screen's port (no tests pin its drawing; note 57).
- **Tests:** ROM **6182/6182**; no-ROM **5896 pass / 286 skip**; 246 files. Bundle `index-BDiKPiKT.js`.
- Full handoff: STATUS.md; V3's record is note 88 (§15 the 02 split, §16 the last brief, §18 the last review).

## Archived STATUS rows (moved 2026-11-17)

The *Setup* table's two generated-file rows as they stood before the trim:

| Committed generated files | `game/data/` (218 JSON) + `game/static/` (533 PNG, 3 tilemaps, 218 JSON), 972 generated files total. Opening checkpoint-03 adds four clips and their mirrors; prior generated files are unchanged. Opening checkpoint-02 adds six PNGs; prior generated files are unchanged. Opening checkpoint-01 adds three sounds and their mirrors; all prior generated files are unchanged. V5g3 checkpoint-02 adds `ledge.json` and its static mirror; the checker passes and all prior generated files are unchanged. V5g1 checkpoint-01 adds the three Audio 3 SFX bodies and their mirrors (six files); all prior generated files are unchanged. V5c checkpoint-06 regenerated `game_text.json` and BluesHouse, OaksLab, RedsHouse1F, RedsHouse2F, ViridianSchoolHouse, each with its static mirror (12 files). Checkpoint-01 added `toggleable_objects.json` and its mirror; the runtime has used them since checkpoint-03b. Checkpoint-04 regenerated six map JSON files and their six mirrors for ROM object order and facing. V4 checkpoint-01 added the two Diglett's Cave maps; V3 checkpoint-04 added Route3. Regenerate, never hand-edit |
| `npm run setup` | 218 JSON → `data/`; static 533 PNG + 3 tilemaps + 218 JSON mirror (972 generated files). Opening checkpoint-03 checker: `PASS 8 generated files`; prior generated files unchanged. Opening checkpoint-02 checker: `PASS 6 generated files`; prior generated files unchanged. Opening checkpoint-01 checker: `PASS 6 generated files`; prior generated files unchanged. V5g3 checkpoint-02 setup writes only `ledge.json` and its mirror; checker: `PASS 2 generated files`; prior generated files unchanged. |

### 2026-11-18 (opening checkpoint-12b1 planned) — Codex

- Note 124, #156: resumable OAM writes before visible 12b2. Native observer matches 37 streams / 433080 stores
  and the kick's 111-store pause; old complete-update traces unchanged. Spike gates passed (6920; 6552 / 368),
  C1–C10 detected; 97-case round-trip passed, source restored, bundle/assets/snapshots unchanged. Grok implements,
  Nemotron reviews; no play-test for this unit. Live baseline stays 12a. Oldest log entries archived verbatim.

### 2026-11-18 (opening checkpoint-12b1 review passed) — Nemotron

- Re-ran verify-files.py spike (PASS), native write oracle (PASS 37 streams / 433080 stores; 36 old traces
  unchanged; kick 111-store prefix matches movie OAM), run-gates.py --prefix review- (all gates match §4:
  typecheck/build exit 0, ROM 6920/6920, no-ROM 6552/368, bundle name/size/hash exact), run-mutations.py
  --prefix review- (C1–C10 at frozen counts 39/40/35/8/5/12/5/1/38/38). Added independent mutation
  REVIEW-TAIL-SKIP (skip tail zero yields when already zero): detected 37 AssertionError failures in
  intro_object_writes.test.ts, restored. Non-equivalent to C4 (whole tail cleared early) — targets already-zero
  bytes specifically. No runtime imports, no generated/snapshot/bundle changes, bundle identical to 12a.
  PASS. 12b1 closes; queue → 12b2 planning.

### 2026-11-18 (opening checkpoint-12a implemented) — Grok

- Applied note 123's frozen patch on `5881b295`. The native counted-audio probe matched §2.1. Gates match §4
  (ROM 6876/6876, no-ROM 6508 / 368, `index-DSqCF7ZE.js`). B1–B10 match the frozen counts. No generated file or
  snapshot changed. Nemotron reviews. 12b was not started. 07b and 08b reviews remain owed. No play-test.

## Archived STATUS handoff — 2026-11-21 closeout

Historical implementation and review details below predate the current handoff in STATUS.md.

**2026-11-22: Nemotron 136 review PASS.** Sonnet `bd242f1e`. All gates match plan 136:
- Lifecycle ordering verified: setup→seed→poll/branch→stage/work/wait/commit per iteration; cleanup(reason) on both exits; no poll after final wait; local progress per run
- Cleanup on both exits verified: shared cleanup path with explicit reason; single `finish`; further steps leave trace untouched
- VBlank predictor selector: `selectVblankPredictor` evaluated at handler entry; predictor/cost/version captured; predictor-checked forecasts; stale-version rejected
- Readiness witness: store at 65,656 (effect 65,664, end 65,668); service dispatched 65,668 uses ready predictor; filler-first swap uses old predictor
- Predictor isolation: equal-cost swap (setup=100, movie=100) rejects cross-predictor update; stale forecast rejected; partial publication handled correctly
- DMA regressions intact: note 135 exact-dot completion still passes (completion 70,206, scan 70,221, instruction 70,224); lookahead/fork/HALT unchanged
- Typecheck clean; build `index-11CGaehg.js` 694660 bytes SHA256 `24e822d619fca5da5003e6025c1c9290d8f1411c6879b075371310f309bb1562` (unchanged)
- ROM 7786/7786; no-ROM 7418 pass / 368 skip across 298 files
- 4 plan mutations KILLED (3,1,2,1 failures): poll-behind-stage, skip-bypasses-cleanup, predictor-fixed, wrong-predictor-same-cost
- The independent mutation moved the read event beyond the instruction's advance and initially survived. The closeout
  test now catches the lost read at 70,208 when the DMA guard faults at 70,210. The mutation was restored.
- The review and closeout change no runtime code. The program and cutscene remain outside production imports.

**Note 136 closed.** Note 137 specifies the next implementation for Sonnet, a Vite development preview that exercises
browser host integration with an original cutscene. The original opening scope and combined audit remain open.

**Unit 4 preparation done** in `9333c12c` (branch `audit/unit4-preparation`). With the audit worktree linked to the
same pinned local refs, its no-ROM baseline passed 7401 with 368 skips. The audit prep needs to reference note 135
for the fixed DMA boundary issue. An unchanged bundle is the note 136 gate. Unit 3 integration establishes its own
reviewed bundle baseline. The combined unit 4 verdict waits for that integration.

**2026-11-21: 07b review PASS** (Claude Sonnet `9cd699ce`, integrated as `75c4d05a`, note 117 §10).
The review added a witness for leaking `BIT_NO_TEXT_DELAY` after menu text placement. The user play-test had already passed.

**2026-11-21: 08b review PASS** (Codex, note 119 §10). The historical patch and timing records reproduced, all
14 planned mutations matched, and the additional OBJ-palette mutation failed its assertion. Both historical full
suites and the current focused suite passed.

**2026-11-21: Codex plans and Claude implements today. On 2026-11-22 Claude plans and Codex implements.**
Note 134 specifies two checkpoints for reusable foreground timing and an original synthetic cutscene. The original
2c3 scope remains open. The native synthetic CPU-control probe reproduced.

**2026-11-22: Nemotron 137 review PASS (with pacing fix).** Sonnet `63917e68`. All gates match implementation, with one pacing fix applied:
- **Pacing issue fixed**: at 3fps, Start at 200ms and first callback at 340ms — the deadline now correctly stays at PREVIEW_PHASE (4 dots) instead of advancing to 70,228. Fixed by adding `TickClock.reset(now)` and calling it in `ForegroundPreviewController.start()` to prime the clock's timebase at Start.
- Pacing verified: at 3fps (333ms/frame), Start at 200ms, first callback at 340ms (140ms elapsed) correctly returns 0 due ticks; deadline stays at PREVIEW_PHASE (4 dots).
- Exact-dot DMA presentation verified: render before latch shows old object, after latch shows captured bytes; snapshot at exact completion dot (70,206) with lookahead/fork/HALT unchanged from note 135.
- Stale callback isolation verified: callbacks of replaced/finished sessions are inert (generation check); unmount cancels chain and releases once.
- Production isolation verified: dev page not in production bundle; no `src/` imports; `index.html`/`vite.config.ts` untouched.
- Typecheck clean; build `index-CkYsZcLD.js` 694,68kB SHA256 `345ddd59...fa8a` (only TickClock change); ROM **7800/7800**; no-ROM **7432 pass / 368 skip** across 299 files.
- Three mutations all killed and restored: presentation from shadow OAM (2); deadline reset to elapsed + frame (2; `expected 276336 to be 210676`); stale callback advancing replay (1; `expected 346560 to be 4`).
- Browser smoke at `?fps=3` verified: idle (Start, Skip disabled); Start -> running with Skip enabled; mid-run L at x=2, later x=8; natural end `completed`; Replay then Skip -> `skipped`; Replay again -> `completed` from scratch.

**2026-11-21: Note 136 foreground program implemented (Claude Sonnet).** Unused
`menus/intro_foreground_program.ts` drives the geometric fixture's lifecycle (poll before stage entry; cleanup(reason) on both exits;
locals only); runner gains `selectVblankPredictor` with captured predictor/cost/version and predictor-checked forecasts. 17 new tests
(12 program, 5 cutscene); the four brief mutations killed; note 135 DMA regressions intact. Details and the literal readiness witness
(65,656 -> effect 65,664 -> dispatch 65,668-65,688) are in note 136's results section. Gates: typecheck clean; bundle
`index-11CGaehg.js` 694660 bytes unchanged; ROM **7786/7786**, no-ROM **7418 pass / 368 skip**, 298 files. Nemotron's audit preparation
(note 136) is separate and not part of this commit.

**2026-11-21: Note 135 (exact-dot OAM DMA completion) implemented (Claude Sonnet).** The passing review is below.
- `IntroDisplayClock` now owns the running DMA: `startOamDma(bytes)` copies at the rDMA store effect and schedules the latch at
  start + 642 absolute dots; `advance()` processes the completion in chronological order with display actions (a due completion goes
  before a same-dot scan, through the unchanged 12-dot guard, with the clock at the completion dot). `latchOam` is unchanged and
  synchronous. New reads: `oamDma`, `oam`, `takeOamCompletions()`. `fork()` carries the pending transfer (copied bytes), so
  `dotsUntilRequest`/HALT see the future OAM and a lookahead leaves the live clock and transfer untouched.
- Runner: `startDma` delegates to the clock; the boundary `settleDma` and its mirrored arrays are gone (`visibleOam`, `dmaInFlight`,
  `observe()` read the clock; the `visibleOam` option is now ignored). `flush(limit)` traces clock completions as `oam-latch`
  with `completion` and `dot` both the true deadline, before any read/store effect or event that follows the completion in the same
  step, and after earlier ones; instructions/aggregates stay single runner steps. A refused latch is never traced (fault is last).
- New `intro_oam_dma_completion.test.ts` (9 tests): DMA effect 69,564, completion 70,206, scan 70,221, instruction ends 70,224;
  STAT clear at 70,484 and set at 70,485 (blank control 70,474); lookahead 285 / 274, repeated lookahead leaves everything unchanged;
  HALT on the object case ends 70,488 (blank 70,476), latch traced before the HALT; completion at scan-12 (70,209) accepted, scan-11
  (70,210) and the scan dot throw (scheduled and direct) and through the runner no latch event precedes the fault; a completion
  inside a store instruction is traced before that store's effect and the store starts the next DMA in the same step; a GDMA stall
  spanning completion gives one latch and one step; LCD off: latches on the absolute clock, IF unchanged, the line-1 object adds 11 dots
  after enable. Existing latch-dot expectations moved from 66,366 to 66,348 (CPU boundary 66,366 unchanged); raster expectations unchanged.
- Mutations (all killed, restored): scheduled latch disabled (11 failures; note this is the "no clock latch" mutant, not a literal
  next-boundary variant); pending DMA dropped from the fork (2; `expected 274 to be 285`); margin 12 -> 8 (3; the 70,210 throw
  disappears); snapshot by reference instead of copy (3; `[16,16,0]` vs `[16,12,0]`).
- Limitations kept: no new hardware claims for scan-overlapping DMA, individual bytes, or power transitions near a scan; the guard
  and unsupported domains are unchanged. Production bundle byte-identical; nothing in production imports the clock changes.
- Gates: typecheck clean; build `index-11CGaehg.js` 694660 bytes SHA256 `24e822d6...b1562`; ROM **7768/7768** (297 files);
  no-ROM **7400 pass / 368 skip** (297 files). Untracked `notes/134-opening-foreground-timing-plan/` (review logs) left alone.

**2026-11-22: Nemotron 135 review PASS.** Claude `0dcd109f`. All gates match plan 135:
- Regression reproduced and fixed: DMA effect 69,564, completion 70,206, scan 70,221, instruction ends 70,224; scan sees new OAM
- STAT at 70,485 with object vs 70,474 blank (11-dot difference); lookahead 285/274 dots; HALT ends 70,488 (blank 70,476)
- Safe completion at scan-12 (70,209) accepted; scan-11 (70,210) and scan dot (70,221) throw; runner no latch precedes fault
- Completion inside store instruction: latch before store effect; store starts next DMA in same step
- GDMA spanning completion: one latch, one step; LCD off latches on absolute clock, line-1 object adds 11 dots
- Lookahead/fork: pending DMA carried, lookahead 285/274; repeated lookahead leaves live state untouched
- VisibleOam option ignored (compat); runner reads clock's OAM directly
- Typecheck clean; build `index-11CGaehg.js` 694660 bytes SHA256 `24e822d619fca5da5003e6025c1c9290d8f1411c6879b075371310f309bb1562` (unchanged)
- ROM 7768/7768; no-ROM 7400 pass / 368 skip across 297 files
- 5 mutations KILLED: defer by 4 dots (5), drop pending from fork (2), margin 12->11 (2), snapshot at completion (9), independent defer (2)
- Limitations kept: no new hardware claims for scan-overlapping DMA, individual bytes, or power transitions near a scan

**2026-11-21: Note 134 checkpoint 2 implemented (Claude Sonnet).** Test-only
`menus/intro_foreground_cutscene.test.ts` (55 tests); no runner or production code changed; nothing imports it.
- Original scene on the reviewed runner: 16x8 indexed raster, one BG tile with a marker at (1,1) (index 1), a three-pixel L
  sprite (offsets (0,0),(0,1),(1,1); index 2; empty corner (1,0)), stages entered after 0/2/5 completed iterations, natural exit
  after 6. Anchor X 2,2,4,6,8,8, Y 2; shadow OAM gets X+8 / Y+16. `render()` reads only `visibleOam` + events and never advances.
- Lifecycle: save IE, enable VBlank, request one tile copy (consumed by the handler's `consume-copy`), init once (zeroes all
  fixture counters), seed previous input from the held byte, poll -> skip check -> stage entry -> wait (`introDelayFrameSteps`) ->
  one completed iteration. Skip returns before the wait and suppresses the would-be transition. Cleanup (one frame, copy and audio
  released, IE restored, one `finish`) is shared by both exits; a further `step()` leaves the trace untouched.
- Derived checks: service starts 70,224 apart; the joypad sample sits 520 dots later in the first service (it also runs the tile
  copy); polls read the byte latched by the previous sample against an independent raw-input schedule; a press in wait k skips at
  poll k+1 (k=0..4), a press in the last wait is too late, a press just after a sample is seen one sample later, held-on-entry,
  release/re-press, repeated presses during cleanup, early skip then a fresh run over the same state/CPU/display (no leak),
  phases 4 and 80, a STAT-before-VBlank case (>600 STAT services, input still the VBlank-latched byte, a glitch press between samples
  never seen), an IF VBlank supplied at entry (staged at 65,700, inside VBlank, because a service in a visible line is refused by
  the display clock), LCD off/on over >1 frame (no request while off, new epoch at the enabling store, first request 65,662 later).
- Equal-cost witness (LCD on, IE=1, clear input, raw press at 65,656): poll-then-filler reads 0 at 65,660 (dispatch 65,664-65,684);
  filler-then-poll reads the press after the handler, read dot = RETI end + 8; both 24 foreground dots.
- Scan-safe DMA witness (reviewer's 65,690-66,366 timeline): shadow X 12 captured at start 65,706, X 16 written at 65,714 stays
  shadow-only; at 66,366 visible X is 12 and the raster has the L at x=4, nothing at x=8. A shadow update that straddles the next
  snapshot (visible 10, shadow 12) draws the old position until the service latches it. The near-scan boundary-latch limitation
  (70,206 vs 70,218) is NOT covered and stays open for a separate change.
- Chunking: one-step, `run(n)` and `runUntil` give identical events/state/raster for phases 4 and 80, natural and with a skip.
  Setup note: the scene's `hWY` is 144 because the handler's WY copy of 0 would trigger the unmeasured window-with-objects case.
- Mutations (all killed, file restored): poll/filler order flipped (2 tests, read value assertion); stage entry before the skip
  check (7; `expected [1,2] to deeply equal [1]`); render from shadow OAM (2; `[0,2]` vs `[2,0]`); previous input not seeded (4);
  cleanup without the IE restore (25).
- Gates: typecheck clean; build `index-11CGaehg.js` 694660 bytes SHA256 `24e822d6...b1562` (byte-identical); ROM **7759/7759**
  (296 files); no-ROM **7391 pass / 368 skip** (296 files). The untracked `notes/134-opening-foreground-timing-plan/` directory
  (review mutation logs) was not touched or committed.

**2026-11-22: Nemotron 134 checkpoint 2 review PASS.** Claude `46c7bca0`. All gates match plan 134:
- 55 focused tests pass; stage entries after 0/2/5 completed iterations, natural exit after 6, skip before wait suppresses transition
- Lifecycle verified: save IE, VBlank enable, tile copy request, init zeroes counters, seed prev input, poll->skip check->stage->wait
- Skip logic: press in wait k skips at poll k+1 (k=0..4); press in wait 5 too late; press after sample seen one later; held-on-entry no skip
- Cleanup: IE restored exactly once; release copy/audio; `finish` event; further step leaves trace untouched
- Equal-cost witness: poll-then-filler reads old input (dot 65,660), filler-then-poll reads new press (after RETI + 8); both 24 dots
- VBlank sample offset: first sample 520 dots after service end (includes tile copy loop), subsequent samples consistent
- DMA: snapshot captures shadow X=12 at start 65,706; shadow X=16 at 65,714 stays shadow-only; raster at 66,366 shows x=4 (not 8)
- Chunking: one-step, run(n), runUntil produce identical events/state/raster
- Typecheck clean; build `index-11CGaehg.js` 694660 bytes SHA256 `24e822d619fca5da5003e6025c1c9290d8f1411c6879b075371310f309bb1562` (unchanged)
- ROM 7759/7759; no-ROM 7391 pass / 368 skip across 296 files
- 5 plan mutations KILLED (2,7,2,4,25); 1 equivalent mutant replaced
- Independent mutation (total-preserving swap of shadowOam.1/shadowOam.0 write order, preserves 4 cycles/iteration) caught by event-order assertion `expect(originalOrder).toBe(false)` in ad-hoc test
- Runner and production code unchanged; fixture is test-only (no imports)

**2026-11-21: Note 134 checkpoint 1 implemented (Claude).** Nemotron's passing review is recorded below.
Unused `menus/intro_foreground_runner.ts` + `intro_foreground_runner.test.ts` (46 tests); nothing in the game imports it.
- `IntroForegroundRunner.step()` is the unit: owed handler instruction, else `IntroCpu.interrupt()` at the boundary (a dispatch
  is one step, the selected handler runs one instruction per step through its RETI, then the boundary is sampled again), else
  the foreground generator resumes with the completed reply of its previous step. The generator is never resumed while a
  handler is owed. Pause/resume state is only the runner + generator: one-step, `run(n)` chunks and `runUntil` agree.
- Reads/stores go inside the instruction at the descriptor's trailing dot (`IntroCpu.exec`); IF via `storeIf` (3 dots), IE via
  `storeIe`; LY/STAT via the display clock. HALT via `cpu.halt()` with the retry/woke reply. Aggregates (GDMA, audio callee) are
  one step each, advance the display once (audio cycles x4 once), need IME effectively off, run their effect once, and an audio
  call must carry the owner's forecast for its own state (`IntroAudioOwner.version` catches a stale or reused forecast).
- `IntroSharedState` is the one owner of the shared fields (undeclared read/write refused). `intro_handler_timing.ts` gained an
  optional `effect` marker (`clear-vblank-occurred`, `decrement-frame-counter`, `consume-copy`, `sample-joypad`) on the existing
  store steps; costs unchanged. The VBlank copy source/dest and auto-BG portion are NOT owner state (not used by this checkpoint).
- OAM: shadow writes, the snapshot taken at the DMA's start effect, and the OAM the display scans are three arrays. The latch
  (`display.latchOam`) runs at the first boundary at/after start+642 with the real span; a scan in that gap makes the clock throw.
  Faults append a `fault` event and rethrow; the runner stays failed.
- Existing "unused" guards (`intro_cpu/handler_timing/helper_timing.test.ts`) now allow the runner as the one extra importer.
- Gates: typecheck clean; build `index-11CGaehg.js` 694660 bytes SHA256 `24e822d6...b1562` (unchanged); ROM **7703/7703**
  (295 files); no-ROM **7335 pass / 368 skip** (295 files); the native probe `run-cpu-control-research.py` reproduces (PASS).
- Witnesses: all 16 saved native vector rows (dispatch/RETI dots, IF after, other request stays pending); DelayFrame retry
  (HALT 65,660) vs idle wake (HALT 65,640) vs STAT-only wake then VBlank; IF read/modify/write both sides of the write point
  (65,665 / 65,661); IE restored then dispatch at 65,680; EI+RET; the literal GDMA/audio/EI timeline 65,656 -> 67,708 -> 67,736 ->
  67,780 -> 67,784 -> 67,788 -> 67,808; VBlank effects at their marked dots incl. zero paths; shadow/snapshot/visible OAM across
  a DMA (start 65,706, completion 66,348, latch 66,366); LCD off/on; pause after dispatch, after a returned read, after an aggregate.
- Mutations (all killed, files restored): read sampled at instruction start (2); both IF bits acknowledged (15); IRQ right after EI
  (39); STAT clears the wait flag (1); GDMA dots x2 (5); audio dots x2 (2); GDMA effect twice (2); audio update twice (3); DMA
  snapshot at completion (1); swapped hVBlankOccurred/hFrameCounter effects, same total cost (6); eager generator resume (35); IE
  store dropped (1); IF store at instruction start (1) and at its end (1). One equivalent mutant (a stale early IF write overwritten
  by the real one) was replaced by those two. Caveat: the DMA latch is boundary-granular, not at the exact completion dot.

**2026-11-21: Nemotron 12b2c2-2c2 review PASS.** Grok `74827fcd`. All gates match plan 133:
- 85-history SameBoy sweep reproduced: `PASS 85 histories`, callee classes [165, 296, 730, 1386], PlayMusic 6284 dots in every history
- HALT retry/woke ordering verified: STAT wake yields another HALT, retry revisits same HALT before flag read
- LY/STAT reads at 4 trailing dots; both rVDMA_LEN=$3f writes stall 2052 dots with zero IRQ inside helper
- IF clear preserves STAT bit (pending & ~1); every EI in helpers followed by RET (no DI/HALT/RETI in delay slot)
- PlayMusic publishes setup-sfx-cleared (CHAN5–8) before music-channel; active and idle setup sounds take same stream
- Helper streams have no runtime callers (only intro_helper_timing.test.ts imports it)
- Typecheck clean; build produces `index-11CGaehg.js` 694660 bytes SHA256 `24e822d619fca5da5003e6025c1c9290d8f1411c6879b075371310f309bb1562`
- ROM 7657/7657; no-ROM 7289 pass / 368 skip across 294 files
- 10 plan mutations KILLED by AssertionError at exact counts (2,1,1,1,1,2,1,1,1,3)
- Independent mutation (swapping DelayFrame's read and 'and a' order, preserving 4 cycles) caught by specific assertion

**2026-11-22: Nemotron 134 checkpoint 1 review PASS.** Claude `29f2c7a1`. All gates match plan 134:
- 16 native vector witnesses reproduced (dispatch/RETI dots, IF after, other request pending); the CPU probe `run-cpu-control-research.py` PASS
- DelayFrame: retry at HALT 65,660 (VBlank in HALT) vs idle wake at 65,640 (VBlank after HALT) vs STAT-only wake then VBlank progress
- IF RMW: request before write point cleared by stale value (65,665); request in last 3 dots survives (65,661)
- IE restoration: IE cleared at 65,640, VBlank 65,662 pending, dispatch at 65,680 after IE restored
- EI delay slot: RET is full delay slot; pending IRQ runs after RET
- GDMA + 2 audio + EI + NOP timeline: 65,656 -> 67,708 (stall) -> 67,736 (audio) -> 67,780 (audio) -> 67,784 (EI) -> 67,788 (NOP) -> 67,808 (VBlank dispatch)
- VBlank effects at marked dots: consume-copy, sample-joypad, clear-vblank-occurred, decrement-frame-counter; zero paths work
- OAM DMA: shadow writes kept out of snapshot; latch at boundary 66,366 (completion 66,348); scan in gap throws
- LCD off/on: absolute dots advance through off span; new epoch at enabling write
- Pause/resume: after dispatch, after read effect, after aggregate — one-step, chunked, runUntil agree
- Typecheck clean; build `index-11CGaehg.js` 694660 bytes SHA256 `24e822d619fca5da5003e6025c1c9290d8f1411c6879b075371310f309bb1562` (unchanged)
- ROM 7704/7704; no-ROM 7336 pass / 368 skip across 295 files
- 14 plan mutations KILLED by AssertionError (2,15,39,1,5,2,2,3,1,1,1,1,5,1)
- Independent mutation (read effect at instruction end instead of trailing dots, preserves 12 cycles) caught by new test assertion `reads[0].dot < insns[0].end`
- DMA latch witness: synthetic case with completion at 70,206 (VBlank end), boundary at 70,218 (line 0 scan) — exact model accepts, boundary model rejects. The review commit's permanent test covers the independent read-order mutation.

**Carry forward:** Scene0 does not write LCDC=$E3 (`PrepareNextScenePalette` does, after hWY=$90; stale WY remains open).
No universal 200-dot STAT gap. EI's delay slot stays refused; these helpers do not use it. Four trailing dots is the
measured single-write LCDC path only. Window+objects, BG/OBJ disabled, guarded register changes and near-scan DMA stay refused.
Note 135 fixed the boundary-granular DMA latch. The existing scan margin still applies.

**Baseline (after note 137 preview):** ROM 7799/7799 and no-ROM 7431 pass / 368 skip, 299 files. Bundle unchanged `index-11CGaehg.js`, 694660 bytes,
SHA256 `24e822d619fca5da5003e6025c1c9290d8f1411c6879b075371310f309bb1562`.

**Note 134 is closed.** Both checkpoints passed independent review (`873dff8d`, `4ab2554c`). The near-scan DMA
finding remains open. Note 135 specifies the exact-dot latch fix for Claude Sonnet. The planning probe reproduced the
false refusal when the CPU instruction ends at 70,224, after DMA completes safely at 70,206.

**Restart list:**

1. **Claude Sonnet: implement note 137** (browser host integration for the original preview). Notes 134–136 are closed.
   The original 2c3 scope (#165) remains open. Unit 4 preparation is separate from the combined verdict.
2. **O-59:** direction approved; general audio-domain/clip corrections remain required before checkpoint15.
3. After visible c2: 13–15; PCM crackle (#146), cries (#141), battle audit (#70), A2–A4, B.

**Carry forward these review corrections:**

- Scene0 does not write LCDC=$E3. `YellowIntro_PrepareNextScenePalette` does, after hWY=$90. Hardware rWY is
  latched later, so stale-WY/window plus selected objects reachability is still open for units2/3.
- A natural line143 gap is204−extra dots; a STAT-select write can request one dot before VBlank. No universal
  200-dot separation. The display clock's `takeInterrupt` still samples once. `IntroCpu` (2a, reviewed) advances
  to the +14 vector sample and models HALT, EI, DI, RETI, and the 20-dot dispatch. EI's delay slot
  (`di`/`halt`/`reti` immediately after `ei`) stays refused; 2c confirms the movie helpers do not use it.
- Four trailing dots applies to the measured single-write LCDC paths, not arbitrary I/O/tile-select glitches.
  STAT's first effect and the probe's second write callback are distinct. Respect the report's precise scope.
- Unsupported window+objects, BG/OBJ disabled, guarded register changes and near-scan DMA remain refused;
  future live callers must prove reachability or extend with native evidence. No fixed profile/remainder shortcut.

**Workflow (V5):** The assigned planner traces, spikes, captures the spike as `notes/NN-.../NN-spike.diff`, restores the source and
briefs exact gates, mutations and stops; the implementer applies, verifies, writes the report section and commits;
The named reviewer reviews (re-runs gates, adds a mutation; a surviving mutation that is a planning gap gets a witness test in
the review commit); visible checkpoints end with the user's play-test. Generated-data checkpoints carry a hash
manifest and checker (note 93 checkpoint-02).

**Tooling notes:** `game/src` files are LF in this checkout (checked 2026-11-18); edit with the Edit tool or byte-exact scripts.
Long bash heredocs containing quotes can break the shell; write scripts to files instead. Pret's symbol file:
`git -C refs/pokeyellow show origin/symbols:pokeyellow.sym` into the scratchpad, from bash. PowerShell `>` logs are
UTF-16 (git shows them as binary; harmless). One 30 s suite timeout; a timeout in a full run is a real failure (#90).

## Archived STATUS sections (moved 2026-11-23)

The *In progress* section as it stood before checkpoint-05, minus its cries paragraph.

### In progress (opening handoff)

**Note 137 reviewed PASS with the pacing fix** (`c018e7ce`, implementation `63917e68`). The opt-in page is
`/dev/foreground-preview.html?fps=3` on the local Vite dev server. Nemotron reported a browser smoke pass for
Start, Skip, and Replay. The closeout checked Start at 200 ms and Replay at 1,000 ms. Their first callbacks
140 ms later left the deadline at 4 dots. After a full 3 fps interval it moved to 70,228 dots.
`TickClock.reset(now)` anchors the preview. The game's existing loop does not call it.

**Verified on the committed tree (`c018e7ce`):** ROM 7,799/7,799 and no-ROM 7,431 pass / 368 skip, 299 files.
Build and typecheck passed. Bundle `index-CkYsZcLD.js`, 694,681 bytes, SHA256
`345ddd5969e7b1cbd7286f69705d04bf63b4c4adb3cc423c5eadea1dd3a8fa8a`. The shared clock method explains
the bundle change. The preview is absent from `dist/`. Nemotron reported one extra test in each run.
The permanent pacing regression below establishes the new baseline.

**Reviewed today:** 07b and 08b are closed (`75c4d05a` / `0ee0d7d0`, and `e307804a`). Note 134 covers
the runner and original geometric fixture (`873dff8d`, `4ab2554c`). Note 135 latches DMA at the actual
completion dot and keeps the 12-dot scan guard (`fa2dd0f7`). Note 136 added the program, VBlank audio
predictor selection, and the read-before-DMA-fault witness (`d342f8a8`, `9e1ec182`). Note 137 hosts it on
a standalone development route. The game still boots through the copyright and star to the title.

**Worktree evidence:** the 07b review and witness are already on master. Commit `f17df0a0` copied the 08b
gate and mutation logs into `notes/119-opening-checkpoint-08b/`, and audit preparation from `9333c12c` into
`notes/136-unit4-audit-prep/`. These files can be used from the main repo. Recheck the draft matrix against
the selected integration revision before running the combined audit.

**2026-11-22: opening 12b2c2 parked until the end of the game (DECISIONS #171).** Done and reviewed: units 1–2,
2c3a, 2c3b1 (Grok PASS, merged `853a0985`) and 2c3b2a (applied `f707af7d`, Claude-verified). All of it is unused by the
game. Parked to J2: 2c3b2b, 2c3b3, unit 3 and unit 4 (`notes/57-findings-backlog.md`). The resume bar is frame-exact.
The live opening (`OpeningScreen`) is what the game plays.

**Timing limits:** preserve note 135's scan margin. The clock still refuses window starts with selected
objects, unmeasured register cases, and DMA near scans. Actual WY can be stale until the handler latches
the shadow WY. Keep the reviewed CPU's vector sampling and EI delay rules. See notes 129-135 and the
archived handoff in `HISTORY.md`.

### Completed (one line per slice, as of 2026-11-23)

Milestones and sub-slices, one line each. The full per-slice table (results, commit hashes, test counts) moved
to `HISTORY.md` → _Archived STATUS sections_ on 2026-10-16. Plans and reviews are in `notes/`.

| Work | Result |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **R1** (R1a–c) ✅ | Phase R: the game runs from committed `data/` + `static/`, no ROM, no setup (2026-09-22) |
| **V1** (V1a–e) ✅ | Route 2, Viridian Forest, trainer battles, the catch demo, the real Viridian old men (2026-09-25) |
| **A6** (A6a–e) ✅ | The overworld at Game Boy pace: the 2-frame pass, NPC wandering, Pikachu idle and follow buffer, ledge hops, scripted Pikachu movement (2026-10-05) |
| **A1** (A1a–c) ✅ | Item jingles and the music engine; item balls, hidden items, bag rules; trainer sight (2026-10-06) |
| **A5a** ✅ | The text printer (2026-10-06) |
| **A5b** (A5b1–A5b7) ✅ | Script and menu texts on the cartridge's programs: text data, sprite sets, SFX, the text runner and exact close (A5b1–4); story handlers and the nurse (A5b5); school, Town Map sign, Oak's speech (A5b6); number printing, the Mart, bag/medicine/HP bar, item and Pokécenter PCs, Bill's PC, START and SAVE (A5b7a–f); legacy retirement, hidden events and bookshelves as programs (A5b7g). **A5b7 user-verified complete 2026-10-16**; reviews `notes/40…56` |
| **StatusScreen** ✅ | The stats pages (`StatusScreen`/`StatusScreen2`) for START, Bill's PC and battle, plus the shared `DisplayPartyMenu` opening and corrected medicine timing (F-1/F-2). CP1–CP5 by Sol, reviewed by Claude, **user-verified 2026-10-16**; note 58, DECISIONS #62 |
| **V2** (V2a–c) ✅ | Pewter City: the five maps and the Route 2 connection, the Marts from the ROM (V2a); the museum and gym guides on the cartridge's simulated joypad, the east block (V2b); Jigglypuff's song and the sleeping Pikachu with its readers, emotion 26, the party-menu rules (V2c). **User-verified 2026-10-17**; notes 60–62, DECISIONS #64–#66 |
| **Healing machine** ✅ | The Pokécenter's `AnimateHealingMachine`: the music fade-out engine, NR50 (n+1)/8, `SFX_HEALING_MACHINE`, the balls, OBP1 flashes and jingle wait, then `HealParty` and the map music in the return tick; note 56 N-2's TV test. CP1–CP4 by Sol, reviewed by Claude, **user-verified 2026-10-16**; note 59, DECISIONS #50/#63 |
| **Map-music fade-out** ✅ | `PlayDefaultMusicFadeOutCurrent` for warps, connections, battle returns, the blackout and CONTINUE; the shared PlaySound state; the Pallet/Lab "follow me" theme; the warp waits for the door sound. CP1–CP4 by Codex/Sonnet, checked by Claude, **user-verified 2026-10-18**; note 63, DECISIONS #67/#68 |
| **A5d** ✅ | All 8 battle transitions and the cartridge's 3-bit choice, the dungeon lists, the prologue and OAM clear (the source sprite survives), the flash on BGP only, `PlayBattleMusic`'s one-frame gap, the tail, black held until the battle is ready; every battle start routed through it. CP1 Sonnet, CP2–CP4 Codex, CP5 Codex + Sonnet, each checked by Claude, **user-verified 2026-10-18**; note 65, DECISIONS #70 |
| **A5c1** ✅ | Battle foundations, unused until A5c3: 360 battle text programs extracted (633 → 993) with op-and-address bindings; `BattleScreen` and its pure renderer (32 × 32 BG, the CGB attribute map, 8 OBJ palettes, `SET_PAL_BATTLE`'s 2 held + 3 frames); the HUD writers and `UpdateHPBar` both ways; the low-health alarm on its own pulse-1 voice. CP1 Codex, CP2 Codex + Grok, CP3–CP5 Grok, each checked by Claude (2026-10-19); note 66, DECISIONS #72 |
| **A5c2** ✅ | The battle's menus, unused until A5c3: `DisplayBattleMenu` (normal, Safari, the catch demos' simulated input), the bag on `DisplayListMenuID`, RUN with `SFX_RUN`, the party hand-off (SWITCH/STATS/CANCEL), `MoveSelectionMenu` (all three types, SELECT swap); `TileSurface` shared with the field menus. CP1–CP5 Codex, each checked by Claude (2026-10-19); note 67, DECISIONS #74 |
| **A5c3a** ✅ | The battle's state and plumbing, unused until A5c3f: the text runner's battle features, `BattleState` (one cell per WRAM address, A5c2's contexts as views), the loaders, the stat routines, the math ports and `BattleRandom`, the program host. Checkpoints 01–05, Grok and Codex, each checked by Claude (2026-10-20); note 68 §11.13 |
| **A5c3b** ✅ | The turn, unused: `MainInBattleLoop`, `SelectEnemyMove`, both `ExecuteMove` programs, the status checks, disobedience, the damage, hit and crit routines from the ASM (#77), residual damage. Checkpoints 01–07, Codex and Grok, each checked by Claude (2026-10-20); note 68 §11.34 |
| **A5c3c** ✅ | Every move effect from `effects.asm` and `move_effects/*.asm`, unused: 86 ids through one registry, the bug pins, the 139-row retirement manifest for `effects.test.ts`. Ten checkpoints, Codex and Grok, each checked by Claude (2026-10-22); note 69 §10.20 |
| **A5c3d** ✅ | Faint, EXP, switching and the end, unused: send-out and SHIFT, EXP and level-up, `LearnMove`, both faint handlers, victory and blackout, `EndOfBattle` and the loop driver, whole-battle ledgers and the 26/17 retirement manifests; stat experience in the save (the one live change, no behaviour change, #80). Thirteen checkpoints, Codex, each checked by Claude (2026-10-24); note 70 §9.30 |
| **A5c3e** ✅ | Items in battle and the trainer AI, unused until A5c3f: every battle item body, the 47 trainer-class AI rows, switching. Checkpoints 01–10b, Codex then Grok, each checked by Claude (2026-10-26); note 71, DECISIONS #82 |
| **A5c3f** ✅ | The switch-over: the live game on the new battle engine (09b), the user's play-test (passed 2026-11-01 after 10c–10f), then the old engine retired (11a–11f: RUN on `BattleRandom`, manifests, 7,651 lines deleted, carries, test helpers). Codex, Grok and Codex, each checked by Claude (2026-11-02); note 72, DECISIONS #83–#89 |
| **Timing tests** ✅ | One 30 s suite timeout, no per-test overrides (a guard pins it), the 1 ms render case best-of-10; the re-run-alone rule retired. Codex, checked by Claude (2026-11-02); note 73, DECISIONS #90 |
| **Overworld RNG** ✅ | The cartridge's `Random` outside battle: VBlank's per-frame call, the encounter's two bytes, NPC / Pikachu / gift carries, no `Math.random`. Codex, checked by Claude (+1 pin) (2026-11-02); note 74, DECISIONS #91 |
| **A5e through checkpoint-05** ✅ | 05 poof animation data + `SFX_BALL_POOF`, data only (`eb9bd6e`, Grok; accepted by Claude, note80 §6, #98); 04 live silhouette intro (04a `2bb547d`, 04b `090e05b`; review `d19ca04`; user play-test passed 2026-11-04; note79, #96/#97); 01 source inventory/trace;02 LCD-off staging (`115b59d`, review `6c9a822`);03a default-disabled third scroll band (`67e14ee`, review `7f5ddb4`);03b unused Program/raster contract (`6dc2536`+`3c201d9`, review `8861a58`). Sonnet implemented; Codex independently checked. Notes75–77,35 new cases; **A5e itself remains open** |
| **V3** (01–05) ✅ | Pewter Gym, the Museum, Route 3 and the first badge: the three maps, the ticket, the Old Amber, the hiker and fossil pop-ups, the Gym's guide, statues, Jr. Trainer and Brock, Route 3 and Pewter's east connection (#106), then Brock's reward. Codex and Grok implemented, Claude and Codex reviewed, **user-verified 2026-11-08**; note 88 |
| **V4** (01–04) ✅ | Diglett's Cave and its Route11 entrance, runtime integration, hop-midpoint map scripts and trainer interruption. Grok and Sonnet implemented, Codex reviewed; Route 3 and cave play-tests **user-verified 2026-11-10**; note89 §21 |
| **V5a** ✅ | Type-chart closure: #10's fix withdrawn (#111), the four Psychic-defender rows and Ground vs Fire/Rock pinned through the real loaders and the AI, stale docs corrected. Codex implemented, Claude reviewed (2026-11-11); note 91 |
| **V5b** ✅ | The battle return blocks as the cartridge's: `.battleOccurred`'s 10 white frames, `GBFadeInFromWhite`'s three 8-frame steps, the map song inside `LoadMapData`, `UpdateSprites` at D+34, the first pass and any owning script at D+36. Codex implemented, Claude reviewed, **user-verified 2026-11-11**; note 92 |
| **V5c** (01–06) ✅ | Map-object audit: ROM object order and toggle model, OAK2 and walking Daisy, hidden-event facing, Red's first facing, and three dead text keys removed. All checkpoints reviewed; user play-tests passed 2026-11-13 (note 93 §29). Final baseline ROM 6388/6388; no-ROM 6093 pass / 295 skip, 263 files |
| **V5d** ✅ | Overworld leftovers: `TilePairCollisionsLand` as one table with all eleven rows (no FOREST row fires in Viridian Forest), the cartridge routine's pointer slip pinned against the ROM; the two "!" bubbles were already done in A5b5b. One checkpoint, Sol implemented, Claude reviewed (2026-11-13); nothing visible, no play-test; note 94, DECISIONS #121. ROM 6424/6424; no-ROM 6126 pass / 298 skip, 264 files |
| **V5e** ✅ | Species display names and nicknames: `speciesDisplayName` from `MonsterNames` in the Pokédex, status page 2 and Oak's gift (01); the nickname is the record's name, printed as stored, #86's mappings retired, `RenameEvolvedMon` exact, version-1 saves migrated (02). Sol and Codex implemented, Claude and Grok reviewed, **user-verified 2026-11-14**; note 95, DECISIONS #122, #123. ROM 6473/6473; no-ROM 6175 pass / 298 skip, 265 files |
| **A5f** ✅ | The wild catch and the catch demos: ball animation data, the toss/shake effects, live ball animations, the demos as real battles, the old renderer retired. Checkpoints 01–05, Grok and Codex, each checked by Claude, **user-verified 2026-11-07**; note 87, DECISIONS #105 |
| **Intro animation** ✅ | Oak's speech frame for frame: BGP/OBP0 palette fades (the silhouette, the white fades), the window slide, the tile slides with the BG-thirds tear, the 7-frame pic copies and the shrink wipe, little Red, `SFX_SHRINK`, the intro music's fade-to-stop, the 20-frame entry and 40-frame white exit. CP1–CP5 by Codex, checked by Claude, **user-verified 2026-10-18**; note 64, DECISIONS #51/#69 |
| **V5f** (01, 02, 03a–c) ✅ | The CGB palette command's two held frames outside battle and in the shared party screens: START's returns, field medicine, Bill's PC (01); the bag's `ItemMenuLoop` (02); the full party opening (03a), the battle redraw (03b) and StatusScreen (03c) in every host. Codex and Grok implemented, Grok and Nemotron reviewed, **user-verified 2026-11-15**; notes 96–100, DECISIONS #124–#128. ROM 6526/6526; no-ROM 6228 pass / 298 skip, 266 files |
| **V5g** (g1 01–03, g2, g3 01–04) ✅ | The SFX catch-up: Audio 3's copies and the bank-aware `SFX_FILES` lookup, the battle's text sound on the same table (g1); the field's `Audio1_PlaySound` priority, two SFX at once (g2); the door sound by tile, `SFX_LEDGE`, the Town Map's tinks, the field's text sounds (g3). Codex implemented, Grok reviewed, **user-verified 2026-11-15**; notes 101–109, DECISIONS #129–#139. ROM 6590/6590; no-ROM 6274 pass / 316 skip, 268 files |
| **V5** ✅ | **Milestone complete 2026-11-15** (#139): V5a–V5g. **Phase V is done** |
| **Opening 01–12b2c2-2c1** ✅ | Title, copyright, star, and the unused movie pieces through the setup-audio forecast. Notes 110–132. **12b2c2-2c2 is implemented and awaiting review** (note 133). Parent 12b2c stays open |
| **Opening Boot handoff** ✅ | Sonnet `0227ff70`, Grok PASS 2026-11-22. Optional segment runs in a test fixture. Live boot uses the default path. |
