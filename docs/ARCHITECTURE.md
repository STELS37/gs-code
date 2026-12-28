# GS Core v2 Architecture

**Status:** Live production architecture (salt block `138560..138579`)  
**Repository:** `STELS37/gs-code` (`origin/main`)  
**Runtime Policy:** Zero-libc static ELF64 binaries, deterministic builds (`DET=2/2`), strict moratorium on new `*_gate.gs`, `*_policy.gs`, `*_soak.gs`, `*_verify.gs`, and `*_harness.gs` modules inside `std/`.

## 1. Repository Footprint (Current `origin/main`)

- `std/`: 92 pure `.gs` modules (93 files total; under the `<120` pure-module target)
- `tools/`: 41 pure-GS tool directories
- Tracked files: 838 (excluding `docs/ARCHITECTURE.md` prior to this revision)
- Bootstrap seed: `bootstrap/gs-seed.x86_64.elf` (323,053 B, pinned by `bootstrap/gs-seed.x86_64.elf.sha256`)

## 2. Live Resident Daemons (`systemd` on `de3`)

GS separates the write-path daemon from the read-only RAM symbol atlas sidecar, both running as zero-libc static ELF64 binaries with strict systemd sandboxing:

### `gsd.service` (Write-Path Swarm Daemon)
- **Binary:** `/usr/local/libexec/gs/gsd.elf --xnode`
- **Socket:** `/run/gsd/gsd.sock` (`RuntimeDirectory=gsd`, `RuntimeDirectoryPreserve=yes`, `StateDirectory=gsd`)
- **Hardening:** `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp=true`, `ReadWritePaths=/var/lib/gsd /run/gsd`, `LimitNOFILE=65536`, `MemoryMax=512M`
- **Control CLI:** `/usr/local/bin/gsd-ctl` (symlink to `/usr/local/libexec/gs/gs_gsd_ctl.elf`, 26 KB; also exposed as `gs-mcp-v2` and `gs-code-mcp`)

### `gsd-ipc.service` & `gsd-ipc.socket` (RAM Symbol Atlas Sidecar)
- **Binary:** `/usr/local/libexec/gs/gsd_resident.elf`
- **Preflight:** `ExecStartPre=/usr/local/libexec/gs/gsd_resident.elf --audit-wal`
- **Socket:** `/run/gsd/gsd-ipc.sock` (`SocketMode=0660`, `Backlog=4096`, `RemoveOnStop=no`)
- **Hardening:** `PrivateNetwork=yes`, `MemoryDenyWriteExecute=yes`, `RestrictAddressFamilies=AF_UNIX`, `CapabilityBoundingSet=`, `IPAddressDeny=any`, `ProtectKernelTunables=yes`, `ProtectKernelModules=yes`, `ProtectControlGroups=yes`, `ProtectProc=invisible`, `ProcSubset=pid`, `UMask=0077`, `LockPersonality=yes`

### Supporting Periodic Units
- `gsd-cas-sync.timer` / `gsd-cas-sync.service`: periodic pure-GS PQC CAS pull sync (60s)
- `gs-entrypoint-guard-sweep.timer`, `gs-unit-drift-check.timer`, `gs-wg-keepalive-check.timer`, `gs-worktree-hygiene-gate.timer`, `gs-om-fleet-preflight.timer`, `gs-tmp-sanitize.timer`, `gs-revolution-cleanup.timer`

## 3. Monolithic `gs` CLI

- **Entrypoint:** `/usr/local/bin/gs` -> `/usr/local/libexec/gs/gs.elf`
- **Source:** `tools/gs-cli/gs_main.gs` (compiled via `./bootstrap/gs-seed.x86_64.elf --det-compile tools/gs-cli/gs_main.gs <out> --cli --regions 0 --scalars 0`)
- **Aux Modules in `tools/gs-cli/`:**
  - `gs_main.gs`: top-level zero-libc multicall dispatcher (`brief`, `status`, `doctor`, `build`, `run`, `test`, `check`, `verify`, `land`, `query`, `patch`, `graph`, `replay`, `help`, plus unified/evolution/sandbox routes)
  - `gs_aux.gs`: auxiliary command implementations (`check`, `lint`, `audit-tree`, `audit-tmp`, `exec-det`)
  - `gs_dep_resolver.gs`: dependency graph resolution for incremental builds
  - `gs_o32_cas_build.gs`: `.o32` CAS incremental build driver
  - `gs_multicall_router.gs`: multicall dispatch tables
  - `gs_surface_lower.gs`: surface syntax lowering (`build-graph`, `dep-hash`)
  - `gs_unified_cli.gs`: numeric contract CLI mode

## 4. `.o32` CAS Incremental Linker

Modular compilation replaces monolithic rebuilds and eliminates legacy `*-parts/` layouts:

- **Backend emitter:** `/usr/local/bin/gs-o32-emit` -> `/usr/local/libexec/gs/gs_o32_backend.elf` (230 KB)
- **CAS build driver:** `/usr/local/libexec/gs/gs_o32_cas_build.elf` (78 KB, built from `tools/gs-cli/gs_o32_cas_build.gs`)
- **Chunk cache & linker:** `/usr/local/bin/gs-o32-link` -> `/usr/local/libexec/gs/gs_chunk_cache.elf` (185 KB)
- **Atlas tool:** `/usr/local/bin/gs-atlas` -> `/usr/local/libexec/gs/gs_atlas.elf` (398 KB)
- **Contract:** Deterministic object emission into content-addressed storage keyed by source and dependency hash; warm link skips recompilation when transitive dependencies are unchanged.

## 5. Structured JSON Diagnostics (`--diag=json` / `--diag-json`)

`tools/gs-cli/gs_main.gs` implements schema v1 structured JSON diagnostics on stderr (`fd 2`), aligned with `src/selfhost/compiler-command.gs` (`cc_diag_json_schema_ver() == 1`):

- **Flags:** `--diag=json` or `--diag-json` accepted in leading (`gs --diag=json <cmd> ...`) or trailing (`gs <cmd> ... --diag=json`) position.
- **Default behavior:** Without either flag, existing plain-text diagnostics (`WHAT/WHY/FIX` and `Unknown command: ...`) are preserved verbatim.
- **Schema v1 payload (unknown option):**
  ```json
  {"schema":1,"severity":"error","code":"E_UNKNOWN_OPTION","exit_code":2,"command":"doctor","arg":"--bogus-flag","what":"unknown doctor option '--bogus-flag'","why":"fail-closed CLI flag check (Invariant #4, rc=2)","fix":"gs doctor --help | gs brief <symbol_or_file>"}
  ```
- **Schema v1 payload (unknown command / subcommand):**
  ```json
  {"schema":1,"severity":"error","code":"E_UNKNOWN_COMMAND","exit_code":2,"what":"unknown command","arg":"--nonexistent","why":"fail-closed CLI routing (Invariant #4, rc=2)","fix":"gs help | gs brief <symbol_or_file>"}
  ```
- **Escaping:** Zero-libc byte escaper (`gm_write_json_esc`) escapes `"`, `\`, `\n`, `\r`, `\t`, and maps control bytes `< 0x20` to `.` in a single bounded `sys_write(2, ...)` call.
- **Seed compiler diagnostics:** `bootstrap/gs-seed.x86_64.elf --det-compile` emits structured JSON status on stdout (`{"mode":"det-compile","status":"PASS|FAIL","bytes":...,"det":...,"zero_libc":...,"sha256":"..."}`) and structured error codes on stderr (e.g., `E_S2_RESOLVE`).

## 6. Stage 2 State (GS Core v2 4-Week Plan)

- **Done / Active in Production:**
  - Resident zero-libc `gsd.service` (`/run/gsd/gsd.sock`) and `gsd-ipc.service` (`/run/gsd/gsd-ipc.sock`) live on `de3`
  - Monolithic zero-libc `gs.elf` CLI live at `/usr/local/bin/gs`
  - `.o32` CAS incremental build and chunk-cache linker binaries deployed under `/usr/local/libexec/gs/`
  - `std/` consolidated below 120 modules (92 `.gs` modules currently) with strict moratorium enforced on new gate/policy/soak/verify/harness files
  - Structured JSON diagnostic schema v1 (`--diag=json` / `--diag-json`) wired into `gs_main.gs` CLI error paths (`E_UNKNOWN_OPTION`, `E_UNKNOWN_COMMAND`)
  - Canonical `docs/ARCHITECTURE.md` established from live state
- **In Flight (Separate Parallel Worktrees):**
  - `record-emitter.gs` and compiler `i64` / calling-convention work
  - `spec/multiarch` execution paths
  - Further `std/` cleanup and `*-parts/` consolidation
  - Expanding `--diag=json` emission into lower compiler stages (S1/S2/S3) as those modules converge

## 7. Build & Verification Contract

All binaries are built locally from git source only using the pinned bootstrap seed:

```sh
./bootstrap/gs-seed.x86_64.elf --det-compile <entry.gs> <out.elf> --cli --regions 0 --scalars 0
```

Verification requirements before landing on `origin/main`:
1. `DET=2/2` (two independent compiles yield identical SHA-256)
2. Zero-libc (`zero_libc: 1`, no `PT_INTERP` / `PT_DYNAMIC`)
3. Clean execution under `env -i PATH=""`
4. No new `*_gate.gs` / `*_policy.gs` / `*_soak.gs` / `*_verify.gs` / `*_harness.gs` in `std/`

## Native Inventory Publication Contract

Successful S1 and S2 stage results use the same bounded frame at owner capacities 1M,
2M, and 4M words. State word 0 is success, word 1 is the payload word count,
word 2047 is the GSIP receipt (0x50495347), and word 2048 begins inventory
magic 61423 (S1) or 61101 (S2). The exact transport length is
8192 + 4 * payload words. S1 also repeats that count in its raw inventory header.
The native wrapper validates a marked frame against its actual owner extent;
the launcher verifies receipt, magic, and exact byte length before consuming it.
Invalid stage statuses retain their unmarked diagnostic headers and never
publish an ELF. Unmarked generic region results preserve the legacy ABI.

Raw S1 inventory version 3 uses the v2 operation tag (low 8 bits opcode,
remaining bits authored byte offset + 1; zero means unmapped). Authored
direct, iterate, and fold call argument words use a 14-bit local row ref
and a 17-bit relative occurrence delta + 1 from the call origin; an upper
field of zero explicitly means unmapped. The resolver validates the
nonnegative word, ref, and bounded absolute position before type lookup;
on a first argument mismatch it reports that value-producing occurrence,
including aliases and reused parameters, or an explicit unmapped coordinate.
Non-call operands retain their original layout. V1 (plain rows; including
the source-link producer) and v2 (row provenance only) are still admitted,
with unchanged typed payloads and legacy diagnostic semantics. Unknown
versions and malformed packed words fail closed. Static semantic projection
binds exact raw evidence but excludes provenance bits from semantic exec
identity; its extended evidence envelopes remain distinct from canonical GSIP.

## Native Record Label Identity

The native S3 projector keeps three disjoint label namespaces. Positive
dynamic labels retain the original 53000 ceiling and start at 1001 (52,000
allocations). Function labels are negative ordinals, and trap labels are
negative ordinals offset by 8192. Physical slots for these negative labels
are bounded by the actual 1M/2M/4M owner mode, disjoint from the legacy
branch map and all frame/index scratch arrays. A label stores its record
index plus one, so record zero is valid and zero means absent; duplicate
definitions at different records, undefined targets and out-of-range
references fail before publishing a 91001 record stream.

The corrected stack rebuilds the native driver seed and launcher
deterministically from their own source; the seed's exact source-derived
ELF and passport are updated atomically with the projector.

### Compact primitive record descriptors

S3 shares a bounded arity descriptor for the 108 existing typed primitive
record recipes. The tree emitter retains the same queued operands and arity
guard, compacting 100 regular branches; seven immediate/text-special
branches and the existing guard-pinned opcode 148 route remain explicit.
The cached DAG emitter compacts 107 branches through the existing zero-
through five-operand lowerers, retaining its explicit opcode 148 route.
Unknown opcodes remain outside the descriptor domain. No S1 effect admission,
S4 recipe, region geometry check, or label contract is changed by this
structural compaction.

### Compact S4 CLI span descriptors

The 111 existing CLI and geometry record span lengths are immutable,
including the four larger length encodings (28, 32, 45 and 85 bytes).
S4 reads a bounded five-bit descriptor from ten packed 60-bit words;
out-of-domain opcodes remain outside this table. The existing span
validation, instruction recipe emission, branch planning, region frame
checks and effect admission are unchanged. Full raw state parity is
checked against the prior emitter in both supported owner capacities.

### Compact immutable CLI byte tape

The existing CLI emitter recipes share one deduplicated printable
hexadecimal tape with bounded immutable base-32 offsets, lengths and
nibble decoding. The 13 guard-pinned opcode routes 395 through 407
remain explicit original recipes. The dispatch domain and historical
fallback recipe are unchanged, including direct raw probe behavior
at the edge of an owner buffer. No effect admission, checked-trap planning
or recipe selection policy is moved into the data. Full raw state
and both source-derived seed generations remain exactly identical.

### Extended iterate and fold capture frames

The native tree lowerer reserves two frame words for each logical capture,
including borrowed-region descriptors and two-word text values. The
accumulator starts after that strip, retaining the historical minimum
of six captures for iterate and four for fold. Fold element, scratch
offset, depth and base follow its accumulator in disjoint slots.

Before emitting a tree prologue, S3 computes the largest required local
extent over the function's bounded postorder typed rows (minimum twenty
locals), rejects invalid arity or frame geometry and preserves the 1M/2M/4M
frame limits. The existing DAG iterate route for up to six captures is
unchanged. Neither source call arity nor the 24-physical-word formal bound
is enlarged. Existing region owner and effect geometry guards remain in
force; this correction does not extend owner-result or fold-scratch
semantics.

### Exact checked-array trap relocation

For S4's zero-offset checked-array helper calls, the planned span and
emitted carry branch agree: the near branch uses a signed 32-bit
displacement and may relax to a signed eight-bit displacement only
within its exact target range. The optional load-result push is
counted once. Store and load branches resolve to the published trap
record, never to an operand or the middle of another instruction.

The repaired emitter rebuilds all five shipped stages atomically
under the unchanged 1 MiB stack ceiling. Four historical compiler gates keep
all 59 original ELF identities and separately bind the 33 artifacts
whose prior trap instructions were malformed; 26 retain their exact
original bytes. Each changed identity has an old and new branch
receipt; original fixture tables are unchanged. Frozen historical invalid owner-scratch records
trap with ordinary status three, not silent success or a crash. This
does not change S3 owner-fold or scratch-region semantics.

## Entry-Point Effect Contract

The native raw region ABI preserves the owner base and physical byte extent
across actually reachable effect recipes (not unused effect declarations).
S3 reserves two disjoint frame-tail slots, and S4 admits the internal save
and restore records only for that function's declared frame, with one save
before restore. Region descriptors retain their existing width and extent
checks. Direct region lengths and indexed reads, including direct scalar
helper calls receiving region parameters, use the cached value graph so a
reused authored effect runs once; an unproven computed-region effect sequence
fails closed instead of replaying and duplicating the effect. This does not
widen writable owner/loan geometry or admit arbitrary region-result chains.


Standalone executables built with `gs-seed --det-compile` without `--cli` must declare an `effect(...)` annotation on `fn main` (for example `effect(write)` or `effect(mmap, write)`). Without `--cli`, an effectless (pure) `fn main` compiles as an 8-byte stdin/stdout numeric filter binary that exits with code `2` on EOF or short read (whereas `gs build` passes `--cli --regions 0 --scalars 0` and emits a 1-line stderr warning on effectless `fn main`).
