# `ABI_V2_CUTOVER_MATRIX.md` — Factual `src/*.mjs` (`34`) Audit & Minimal Compiler Delta

Snapshot: `2026-12-25`, `de3:/srv/projects/gs-code/` (`src/*.mjs`: `34 = 33 root + 1 adapter`; plus `3` in `src/selfhost/*.mjs` = `37` total `.mjs` under `src/`).

## 1. Immediate Deletion Audit (`ZERO_LIVE_CALLERS = 0`)
Every single one of the `34` tracked `src/*.mjs` files has >= 1 live import/caller in active repository code (excluding `docs/`, `receipts/`, `artifacts/`, `preport/`, and `scripts/legacy-archive/`). **0 files can be deleted right now without breaking live callers.**

Closest-to-removal leaves (single live caller in `src/selfhost/bootstrap-targets.mjs`):
- `src/native-physical-buffer.mjs` -> `src/selfhost/bootstrap-targets.mjs:9`
- `src/native-python-codegen.mjs` -> `src/selfhost/bootstrap-targets.mjs:7`

## 2. Already Live in `ABI v2` (Post-W16/W17)
Verified in `selfhost-pure-gs/gates/abi-v2-live-e2e/`:
- `sys_read(fd,p,n)` (`nr=0`)
- `sys_write(fd,p,n)` (`nr=1`)
- `sys_openat(dfd,p,f,m)` (`nr=257`, forced `O_NOFOLLOW | O_CLOEXEC = 0xA0000`)
- `sys_fstat(fd,buf)` (`nr=5`)
- `sys_write_byte(fd,b)`, `sys_write_i64(fd,v)`
- `.rodata` string-literal pool + text-slice pointer drop (`w17_rodata_literal_emit.gs`)

## 3. Minimal Missing Compiler Primitives for Bulk Deletion

| Primitive / Limit | Linux `nr` / Scope | Unlocks Directly |
| --- | --- | --- |
| `sys_getdents64` | `nr=217` | `src/adapters/typescript.mjs` (2,556 L), `src/evolution.mjs`, `src/cli.mjs`, `src/mcp-stdio.mjs` |
| `sys_mkdirat` / `sys_unlinkat` / `sys_renameat2` | `nr=258 / 263 / 316` | `src/cli.mjs` (40,741 L), `src/mcp-stdio.mjs` (24,529 L) |
| `sys_fork`/`sys_clone` + `sys_execve` + `sys_wait4` + `sys_pipe2` | `nr=57/56, 59, 61, 293` | `src/graph.mjs` (106 L), `src/snapshot.mjs` (1,307 L), `src/native-machine-linux.mjs` (1,444 L), `src/native-language.mjs` (3,073 L, owner `c_e1cfd53cb433cfe4`), `src/evolution.mjs`, `src/cli.mjs`, `src/mcp-stdio.mjs` |
| Expanded `.rodata` pool / multi-chunk string table | compiler capacity (W16 headroom was `5,253 B` before W17) | Bulk cutover of `src/cli.mjs` (40,741 L), `src/evolution.mjs` (35,214 L), `src/mcp-stdio.mjs` (24,529 L) |
| Optional socket/net (`socket`, `connect`, `bind`, `listen`, `accept4`) | `nr=41/42/49/50/288` | Only `node:http`/`node:net` paths inside `src/evolution.mjs`, `src/cli.mjs`, `src/mcp-stdio.mjs` |

## 4. Exact Grouping of All `34` `src/*.mjs`

### A. Pure Zero-Node (`21/34` — `node=[]`, `fs=[]`, `proc=[]`, blocked ONLY by JS callers)
`src/native-affine.mjs`, `src/native-codegen.mjs`, `src/native-curve.mjs`, `src/native-layout.mjs`, `src/native-linear.mjs`, `src/native-material.mjs`, `src/native-module-index.mjs`, `src/native-motion.mjs`, `src/native-ordered-page.mjs`, `src/native-parser-graph.mjs`, `src/native-parser.mjs`, `src/native-path.mjs`, `src/native-physical-buffer.mjs`, `src/native-primary-directory.mjs`, `src/native-python-codegen.mjs`, `src/native-raster-geometry.mjs`, `src/native-raster-pixels.mjs`, `src/native-raster.mjs`, `src/native-semantics.mjs`, `src/native-vector.mjs`, `src/zero-dep-schema.mjs`.

### B. Pure Crypto / Util Only (`3/34` — SHA-256 already exists in `src/selfhost/sha256.gs`)
- `src/native-machine-linux-frontend.mjs` (`node:crypto`) — 4 callers
- `src/native-record-buffer.mjs` (`node:crypto`) — 12 callers
- `src/native-source-view.mjs` (`node:util`) — 4 callers

### C. OS-Syscall Dependent (`10/34`)
| File | Lines | `fs` / `proc` / `net` | Live Callers |
| --- | ---: | --- | ---: |
| `src/native-index-search.mjs` | 136 | `openSync` (`openat` already live) | 2 (`cli.mjs:36`, `bootstrap-targets.mjs:81`) |
| `src/native-proof.mjs` | 7,064 | `readFileSync` (`openat+read` live), `crypto`, `os`, `path` | 8 (`evolution.mjs:4`, `cli.mjs:9`, `mcp-stdio.mjs:34`, ...) |
| `src/adapters/typescript.mjs` | 2,556 | `exists/read/readdir/stat` (`+getdents64`) | 2 (`graph.mjs:3`, `mcp-stdio.mjs:243`) |
| `src/graph.mjs` | 106 | `readFileSync`, `spawnSync` (`+fork/execve`) | 15 |
| `src/snapshot.mjs` | 1,307 | `execFileSync` (`+fork/execve`), `crypto` | 15 (`legacy=2`) |
| `src/native-machine-linux.mjs` | 1,444 | `readFileSync`, `spawnSync` (`+fork/execve`), `crypto` | 9 |
| `src/native-language.mjs` | 3,073 | `fork`, `crypto` (owner: `c_e1cfd53cb433cfe4`) | 18 |
| `src/evolution.mjs` | 35,214 | `fs` (`+getdents64`), `execFileSync`, `http/net/crypto` | 15 |
| `src/cli.mjs` | 40,741 | full `fs` (`+getdents64/mkdir/unlink/rename`), `spawn/fork/exec`, `http/sqlite/zlib/vm/worker_threads` | 13 |
| `src/mcp-stdio.mjs` | 24,529 | full `fs` (`+getdents64/mkdir/unlink/rename`), `spawn/fork/exec`, `http/net/stream` | 12 |

## 5. Fast-Path Bulk Deletion Order
1. **Now (no new syscalls)**: Replace `src/selfhost/bootstrap-targets.mjs` dispatch for leaves (`native-python-codegen.mjs`, `native-physical-buffer.mjs`, `native-index-search.mjs`) to delete **2–3 files** immediately.
2. **After `getdents64`**: Retire `src/adapters/typescript.mjs` (2,556 L).
3. **After `fork/execve/wait4/pipe2`**: Retire `src/graph.mjs`, `src/snapshot.mjs`, `src/native-machine-linux.mjs`, `src/native-proof.mjs`.
4. **After expanded `.rodata` + `mkdirat/unlinkat/renameat2`**: Cut over `src/cli.mjs`, `src/mcp-stdio.mjs`, `src/evolution.mjs` (`100,484` L total) — unlocks bulk deletion of all **21 zero-Node** + **3 crypto/util** modules in one sweep.
