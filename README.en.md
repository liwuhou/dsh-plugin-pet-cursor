<p align="center"><img src="Assets/AppIcon.png" width="136" alt="dsh-plugin-pet-cursor icon: a black cat pushing a golden yarn ball"></p>
<h1 align="center">dsh-plugin-pet-cursor</h1>
<p align="center">Desktop Pet Cursor for DeepSeek Harness &amp; Orca — Dual-Mode (On Duty &amp; Play), 10 Pets, Cross-Host Single-Pet 7-State Sync</p>
<p align="center">
  <a href="./README.md">中文</a> ·
  <a href="https://github.com/liwuhou/dsh-plugin-pet-cursor/releases/latest">Latest Release</a> ·
  <a href="#installation--usage">Installation & Usage</a> ·
  <a href="#build-from-source">Build from Source</a> ·
  <a href="LICENSE">MIT License</a>
</p>

## Preview

<p align="center">
  <img src="Assets/screenshots/01-popover-panel.png" width="49%" alt="DeepSeek Harness Quick Popover: mode, 9 pets (3×3 grid), size, and range settings">
  <img src="Assets/screenshots/02-pet-companion.png" width="49%" alt="On Duty mode pet companion with sidebar quick entry">
</p>
<p align="center">
  <img src="Assets/screenshots/03-nine-pets.png" width="99%" alt="9 built-in pets: Black, Orange, Dog, Pug, Dachshund, Hamster, Rabbit, Cola, Yuanbao">
</p>

## Installation & Usage

### Compatibility

| Environment | Support | Notes |
| --- | --- | --- |
| DeepSeek Harness Desktop `>= 0.2.0` (macOS 14+ Universal `arm64`/`x64`) | Full-screen native + in-window canvas | Uses native companion (`scope: "screen"`) by default |
| Orca Desktop `>= 1.4.300` (macOS 14+ / Windows 10/11 `x64`) | Full-screen native + native sidebar panel | Co-located `orca-plugin.json` (Manifest v2) tracks all local workspaces/agents and updates the status bar |
| DeepSeek Harness Desktop `>= 0.2.0` (Windows 10/11 `x64`) | Full-screen native + in-window canvas | No WebView2 or .NET required; switches to click-through overlay inside restricted nested Job Objects |
| macOS `< 14` / Linux / non-x64 Windows / Web | In-window canvas fallback | Disables native full-screen mode and switches smoothly to `scope: "window"` |

### Install

1. Download `dsh-plugin-pet-cursor-<version>.tgz` (currently `dsh-plugin-pet-cursor-1.7.0.tgz`) from [Releases](https://github.com/liwuhou/dsh-plugin-pet-cursor/releases/latest).
2. Install it in DeepSeek Harness Desktop via local plugin import / marketplace, or through the CLI:

```sh
dsh plugin add ./dsh-plugin-pet-cursor-1.7.0.tgz
```

3. For Orca Desktop, load/install this repository directly using the root `orca-plugin.json` and `Assets/orca-icon.png`. Both hosts can run side by side.

### Cross-Host Single-Pet Broker (v1.4.0)

When **Orca** and **DeepSeek Harness** run simultaneously, `src/shared/companion-broker.mjs` coordinates them over local IPC (a `0o600` UNIX socket on macOS/Linux, Named Pipe on Windows) using Leader/Follower election so **only one desktop pet** appears on screen:

- **7-state priority aggregation**: `src/shared/state-aggregator.mjs` merges all live host states (`waiting_approval > error > tool_running > thinking > streaming > completed > idle`), prunes stale slots after a `15s` heartbeat timeout, and broadcasts `ack_alert` across hosts.
- **Seamless failover**: When the Leader host closes, a surviving Follower waits `120-220ms` jitter, promotes itself to Leader, and restarts the native companion with the latest config. When the last host exits, the companion restores the cursor on stdin EOF with zero orphaned processes.
- **Shared SSOT config**: Persists atomically to `~/.pet-cursor/config.json` and automatically migrates legacy `$DSH_HOME/pet-cursor.json` or Orca storage on first run.
- **Per-host scope**: Setting `scope: "window"` in one host only affects that host window and does not stop the native companion for other `scope: "screen"` hosts.

### Three-vital care, shop and quick care (v1.7.0)

Open the DSH footer popover or the Orca sidebar. The status header displays compact **Stamina / Hunger / Clean** bars with status badges (`✨ Vibrant +20%` / `Hungry` / `Needs bath`). Use **Interact** to switch modes or pets, feed snacks, or apply care supplies. **Shop** organizes items into three groups (Permanent Outfits, Tasty Food, Care Supplies), **Outfits** lets you equip or remove purchases, and **Settings** shows lifetime earnings. All 10 pets keep independent coins, fractional carries, outfits, supplies, vitals, and stats. Only the active pet decays over time; the other 9 resting pets freeze automatically.

- **Gentle decay (zero death, zero anxiety)**: Online On Duty / Play mode decays hunger by `-4.5/h` and cleanliness by `-3.0/h`. Offline gaps (`> 120s`) or Paused mode decay at `1/4` rate with a hard floor of `20`.
- **Positive Vibrant buff (lossless carry)**: When both hunger and cleanliness are `≥ 70`, base pay, DSH weighted tokens, Orca token deltas, and Orca activity pay receive a lossless **`×1.2` (+20%)** boost. Below `30`, base earnings stay at `1.0×` with gentle idle-only reminders.
- **On Duty right-click quick care**: macOS and Windows context menus add **快捷喂食** (quick feed) and **快捷护理** (quick care), automatically picking the best stocked item for the current deficit.

| Slot or use | Items and prices in coins | How it works |
| --- | --- | --- |
| Head | Santa Hat 150, Mini Crown 225 | Keep both and wear one at a time |
| Eyes | Cool Shades 125 | Combine freely with head and neck accessories |
| Neck | Bow Tie 100, Cozy Scarf 188 | Keep both and wear one at a time (788 total for all 5) |
| Food | Crispy Treat 25, Freeze-Dried Snack 50, Gourmet Can 60 | Spend one serving to restore stamina `+35/+75/+90` and hunger `+30/+65/+95` |
| Care supplies | Soft Brush 25, Bubble Bath 55 | Spend one serving to restore cleanliness `+40/+95`; Bubble Bath also adds `+15` stamina and wakes `bellyPant` |

Feeding triggers a 3.2-second happy reaction, while Freeze-Dried Snack and Gourmet Can wake a resting pet early. Gourmet Can adds a golden halo, bouncing hearts, star sparkles, and a steaming miniature can off to the side. Soft Brush plays 3.2s warm-gold ribbons, a wooden brush, and purring eyes; Bubble Bath adds 3.6s rainbow soap bubbles and clean sparkles. Hungry/dirty reminders appear only during On Duty `idle` state and yield to busy Agent states, approvals, errors, and `bellyPant`. Native Windows reuses pre-baked sit/roll/purr frames with zero growth in `frames.bin` or `accessories.bin`.

- **Base pay** accrues once across both hosts. Every 300 seconds (5 minutes) on duty earns 1 coin (12/hour; `×1.2` effective rate when vibrant). A single update counts at most 60 seconds.
- **DSH usage** weights input, output, reasoning, cache writes and cache reads by 1, 3, 2, 0.5 and 0.1 respectively. Each 10,000 weighted tokens earns 1 coin, capped at 5 per step. The ledger remembers the last 512 event keys.
- **Orca usage** checks the latest 50 sessions every 15 seconds and on completion or idle. The first observation sets a baseline. Each additional 100,000 tokens earns 1 coin, capped at 8 per poll. The latest 200 watermarks survive restarts. If the workspace had no token increase in the last 30 seconds, a completed tool call or a session transitioning from `working` to `done`/`idle` earns 1 coin (`1.2` with vibrant carry) on a 60-second global cooldown.

Orca's `history:read` permission allows access to local session metadata including titles, which can contain part of the first message. Only session IDs, workspace IDs and token totals are used for accounting. Titles and conversations are never stored by this plugin. When history access is unavailable or denied, base pay and tool activity still work. The leader atomically saves the ledger to `~/.pet-cursor/economy.json` (100% compatible with v1.6.0 saves; override with `PET_CURSOR_ECONOMY_PATH` for tests). Shopping, outfit changes, feeding and care save immediately. For testing, tap the `v1.7.0` version label 5 times within 3 seconds in Settings (or set `PET_CURSOR_DEV_MODE=1`) to enter Dev Sandbox Mode (adds `+3` all supplies including care items, simulate low care `20`, and refill vitals `100`), with automatic backup and lossless restore on exit.

### Quick Popover & Orca Panel Settings

A **Pet** button (`sidebar.footer.action`) appears at the bottom-left of the DeepSeek Harness sidebar, and Orca adds a native **桌面萌宠** sidebar panel plus a live status bar pill (`pet-status`). Settings persist in `~/.pet-cursor/config.json` (migrating and mirroring `$DSH_HOME/pet-cursor.json`):

| Setting | Key | Values (Default in bold) | Description |
| --- | --- | --- | --- |
| Mode | `mode` | **`work`** / `play` / `paused` | On Duty companion, Play interactive mode, or Paused (stops rendering and companion process) |
| Pet character | `coat` | **`black`** / `orange` / `dog` / `pug` / `dachshund` / `hamster` / `rabbit` / `cola` / `yuanbao` / `wubai` | Switches between 10 built-in pets (2×5 grid) and syncs rig + sound bubble |
| Size | `scale` | `0.55` (Small) / **`0.78` (Medium)** / `1.16` (Large) | Adjusts pet sprite and hitbox scale |
| Range | `scope` | **`screen`** / `window` | Native full-screen companion (disabled automatically when unsupported) or inside-window canvas |
| Low power mode | `lowPower` | **`false`** / `true` | Reduces frame rate (for example, `thinking` drops from 45 FPS to 30 FPS) |
| Keep system pointer | `keepPointer` | **`false`** / `true` | Forces native OS cursor in Play mode for unrecognized remote software |
| Sound bubble alerts | `soundBubble` | **`true`** / `false` | When off, `waiting_approval` keeps sitting and paw taps without popping the speech bubble |

---

## Highlights

### Dual Modes

| Feature | On Duty Mode (`work`, default) | Play Mode (`play`) |
| --- | --- | --- |
| OS cursor | Restores and keeps native system pointer | Red laser dot cursor by default; hides dot while dragging yarn, restores on release |
| Interaction | Left-drag to pick up & dangle, click to pet with hearts (acknowledges approval alerts), right-click menu | Laser dot chase, left/middle/right paw taps, left-drag 3D yarn ball, scroll wheel roll, shake spin |
| Click-through & focus | ~99.9% click-through without stealing focus | Full click-through overlay; underlying apps keep text selection and file drag |
| Agent sync | Live 7-state reactions when busy; autonomous roaming and 10 FPS sleep when idle | Focuses on cursor play (sits after 1s idle, sleeps after 2.2s) |
| Remote software | Native pointer always visible | Auto-detects UU Remote / Sunlogin / RustDesk on macOS; manual toggle also available |
| Safety & recovery | Stops native companion cleanly on pause/exit | Switches to a click-through topmost red-dot overlay under restricted Windows `KILL_ON_JOB_CLOSE` Job Objects; unexpected Play crash downgrades to `work` and triggers `--restore` on Windows |

### 10 Built-in Pets

| ID | Name | Bubble | Highlights |
| --- | --- | --- | --- |
| `black` | Black cat | `MEOW!` | Default pet, classic amber-eyed black cat |
| `orange` | Orange cat | `MEOW!` | Warm striped tabby cat |
| `dog` | Brown dog | `WOOF!` | Floppy ears, wags tail when picked up |
| `pug` | Pug | `ARF!` | Curled tail and pug-specific paw/roll clips |
| `dachshund` | Dachshund | `WOOF!` | Long body and short-legged gait clips |
| `hamster` | Syrian hamster | `SQUEAK!` | Puffs cheeks while thinking |
| `rabbit` | Gray rabbit | `THUMP!` | Two-foot hop and foot-thump animations |
| `cola` | Silver Tabby (Cola) | `MEOW!` | Slender silver tabby with classic bullseye blotches, sage-green eyes, and black-outlined brick nose |
| `yuanbao` | British Blue (Yuanbao) | `MEOW!` | Plush chubby British Blue with amber eyes, true-cat micro-expressions, and lazy dual-mode behavior (On Duty: 5% run, frequent `lieDown`/`roll` pauses, 16s sleep after idle for 150-260s; Play: walk-only chase; 0–100 stamina pool at `4.5x` drain / `0.85x` recovery, exhausting after ~7.9s walk or ~1.9s run into gentle belly-up `bellyPant` rest instead of `sleep`/`Zzz`) |
| `wubai` | Silver Shaded (Wubai) | `MEOW!` | Silver-shaded British Shorthair (smoky silver mantle, creamy belly, pink paw pads, lime-green eyes) with high-frequency micro-expressions and playful dual-mode pacing (On Duty: 35% run, 36s sleep delay; Play: can run during chase; 0–100 stamina pool at `2.6x` drain / `1.0x` recovery, exhausting after ~13.7s walk or ~3.2s run into gentle belly-up `bellyPant` rest) |

### True-Cat Expression System, Gentle Panting & Stamina Pool (v1.5.0)

- **6 Expression Presets (`CatExpressions`)**: Adds `squint`, `grumpy`, `wide`, `happy`, `pant`, and `blank` presets with mirrored ear-pose offsets; eyelids cant naturally with zero floating eyebrows, paired with vector `steam`, `sweat`, and `question` FX.
- **Runtime Expression Scheduler (`ExpressionController`)**: Maps On Duty Agent states (`thinking` → `squint`, `tool_running` → `wide`, `waiting_approval` → `grumpy`, `completed` → `happy`), schedules frequent spontaneous micro-expressions for Wubai, and stays clear of protected clips (`sleep`, `lieDown`, `wake`, `spinFall`, `dangling`, `bellyPant`).
- **Gentle Belly-Up Panting (`bellyPant`)**: Slowed to `1.15 Hz` (~0.87s/cycle, matched on Windows) with belly/chest, body squash, limb, jaw, and tongue amplitudes softened to ~30–35% of the initial draft; zero sweat, zero steam, zero floating eyebrows, baked only for `yuanbao` and `wubai` as 12-frame high-color atlas strips, never slipping into `sleep`/`Zzz`.
- **Unified 0–100 Stamina Pool (`StaminaPool`, Play & On Duty)**: Running drains rapidly (base `-12.0/s`), walking and active gestures drain lightly (`-2.8/s` / `-3.5/s`), idle/sit (`+16.0/s`) and sleep/rest (`+22.0/s`) recover quickly; multipliers `yuanbao` (`4.5x / 0.85x`) > `wubai` (`2.6x / 1.0x`) > other 8 pets (`1.0x / 1.2x`). Pets wake automatically once stamina recovers to `92` after at least `2.5s` rest, and active Agent states or dragging preempt exhaustion immediately.
- **Raw-Pointer Dizzy `spinFall` & Laser Look-At (All 10 Pets)**: Play mode evaluates shakes and rapid circular orbits against the raw pointer trajectory (never swallowed by `PlayPacer` speed caps), so Yuanbao, Wubai, and all other pets spin dizzy into `spinFall` without premature exhaustion interrupts. Eye-tracking offsets are expanded (`3.0 / 2.4` on fine cats, `0.17 / 0.14` on standard 7 pets) and paired with a real-time eye + subtle head look-at layer aimed at the actual laser dot (suppressed during `sleep`, `lieDown`, `bellyPant`, `spinFall`, and `dangling`).

### Agent 7-State Mapping (Priority P1 to P7)

`src/host/agent-tracker.mjs` aggregates multi-session events and drives pet animations in On Duty mode (`Resources/desktop.js` and `Resources/roam.js`):

| Priority | State | Trigger Events | Action & Target FPS |
| --- | --- | --- | --- |
| P1 | `waiting_approval` | `approval/asked` or `user-questions/request` | Pet-specific bubble (`sit` if `soundBubble=false`) + alternating paw tap every 10s until petted or resolved (60 FPS) |
| P2 | `error` | `agent/error` or `turn/end (reason: error)` (3.6s) | `spinFall` dizzy tumble (60 FPS) |
| P3 | `tool_running` | `tool/call` (ref-counted by `callId`) | Spawns 3D yarn ball and alternates grabbing/tapping (60 FPS) |
| P4 | `thinking` | `turn/start`, `reasoning-delta`, or running non-streaming turn | `loading` pose; hamster puffs cheeks (45 FPS, 30 FPS in low power) |
| P5 | `streaming` | `text-delta` chunks (300ms sliding window) | `sit` calm companion pose (20 FPS) |
| P6 | `completed` | `turn/end (reason: completed)` (2.6s) | `purr360` celebration with hearts (60 FPS) |
| P7 | `idle` | All sessions idle | Autonomous roaming (`walk`/`run` + `look`/`sit`/`stretch`/`roll`/`lick`), sleeping at 10 FPS after ~45s idle |

---

## Build from Source

### Plugin Tests & Packaging

```sh
# Run unit tests
npm test
# or
node --test test/*.test.mjs

# Pack tarball (npm pack also works)
pnpm pack

# Validate archive limits (< 8 MiB compressed, < 64 MiB unpacked, < 100 B paths, no links/lifecycle scripts)
node scripts/verify-pack.mjs ./dsh-plugin-pet-cursor-1.7.0.tgz

# Orca plugin read-only validation gates
orca plugin validate . --json
orca plugin check . --json
orca plugin test . --json
```

### macOS Native Companion & Standalone App

Requires macOS 14+ and Xcode / Swift Command Line Tools:

```sh
zsh build.sh                    # Builds bin/darwin/catcursor + dist/ app and zip
zsh build.sh --universal-only   # Companion binary only
./bin/darwin/catcursor --self-test --resources ./Resources
```

### Windows Native Companion & Standalone App

Requires Visual Studio 2022 (C++ tooling + Windows SDK) and Node.js:

```powershell
Windows\native\build.cmd        # Outputs dist\native\CatCursor.exe (add "quick" to reuse baked frames)
.\Windows\build.ps1             # Builds and packages dist\CatCursor-Windows-x64.zip with SHA-256
```

Standalone notes:
- Run `.\CatCursor.exe --restore` (or reapply scheme in `main.cpl`) if both processes were force-killed together.
- Run `Start-Process .\dist\native\CatCursor.exe -ArgumentList '--benchmark' -Wait` to write a 10s frame report to `benchmark.txt`.
- On macOS, if `bin/darwin/catcursor` loses `+x`, the host auto-heals via `chmod 0755` or copies it to `$DSH_HOME/.pet-cursor/bin/<version>/catcursor` when the plugin directory is read-only.

---

## Privacy & Credits

### Privacy

Everything runs 100% locally. Pointer coordinates, clicks, and scroll events are used solely to render animations in memory — **no trajectories are written to disk and nothing is uploaded**.

### Credits

Built on top of [SpaceX-Vision/CatCursor](https://github.com/SpaceX-Vision/CatCursor) (MIT License), retaining the original copyright notice in [LICENSE](./LICENSE). Key extensions in this repository include:
- 10 built-in pets with synced rigs and full pre-baked directional strips (including hamster cheek puffs, rabbit hops/thumps, Silver Tabby Cola, lazy dual-mode British Blue Yuanbao, and Silver Shaded Wubai with true-cat micro-expressions and `bellyPant` fatigue animation).
- Dual On Duty/Play modes and 7-state multi-session Agent tracking.
- DeepSeek Harness plugin integration (`cordis.patch.yml`, Host SSE/REST API, sidebar Quick Popover with adaptive contrast tokens).
- Windows Job-Object-aware click-through overlay fallback, crash downgrade + `--restore` recovery, macOS execute-bit self-healing, and in-window canvas fallback.
