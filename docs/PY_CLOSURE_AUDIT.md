# Python Closure Audit (`GS-CODE-RETIRE-39-REMAINING-PY`)

Verified live on `de3:/srv/projects/gs-code/` (`2026-12-25`).

## Summary Counts

| Category | Count | Action | Notes |
|---|---:|---|---|
| **(a) Pinned / Protected** | **26** | Keep (pinned) | 2 safety-fenced `docs/provenance/{cold,verify}.py` (`selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS` **9/9 OK**) + 24 untracked `test/zero-libc-core-suites/phase88..111/verify_parity.py` (all 24 pinned in local `SHA256SUMS` and invoked by local `build.sh`) |
| **(b) Blocked by Fenced Callers** | **13** | Keep (blocked) | Active callers in fenced `src/*.mjs`, `src/selfhost/bootstrap-targets.mjs`, `test/native-*.test.mjs`, and `integration/native-app/*.mjs` |
| **(c) Zero-Caller Dead `.py`** | **0** | None to delete | Every remaining non-venv `.py` file on disk has an active caller or checksum pin |
| **(d) Unblocked Replaceable `.py`** | **0** | None to delete | Pure-GS parity gates already exist in `selfhost-pure-gs/src/gs_py_{ast,flow,http}_gate_w6.gs`, `gs_integ_desktop_gate_w7.gs`, and `gs_native_{affine_layout,motion_vector,visual_desktop}_gate_w8.gs` |
| **Total Non-Venv `.py` on Disk** | **39** | **39 -> 39** | `15` git-tracked on disk + `24` untracked (`phase88..111/verify_parity.py`) |
| *Tracked, Absent on Disk* | *1* | *Fenced* | `benchmarks/agentic-arena/llm_arena_runner.py` (owned by sibling `c_64b88c70a0033b6c`) |

## Exact Blocker Matrix (13 Fenced-Caller `.py` Files)

| `.py` File | Active Callers / Pins | Pure-GS Parity Gate |
|---|---|---|
| `src/adapters/python_ast.py` | `src/adapters/python.mjs` | `selfhost-pure-gs/src/gs_py_ast_gate_w6.gs` |
| `src/adapters/python_flow.py` | `src/adapters/python.mjs` | `selfhost-pure-gs/src/gs_py_flow_gate_w6.gs` |
| `src/adapters/python_http.py` | `src/adapters/python.mjs` | `selfhost-pure-gs/src/gs_py_http_gate_w6.gs` |
| `src/generated/native_affine.py` | `src/selfhost/bootstrap-targets.mjs`, `test/native-affine.test.mjs` | `selfhost-pure-gs/src/gs_native_affine_layout_gate_w8.gs` |
| `src/generated/native_layout.py` | `src/selfhost/bootstrap-targets.mjs`, `test/native-layout.test.mjs` | `selfhost-pure-gs/src/gs_native_affine_layout_gate_w8.gs` |
| `src/generated/native_motion.py` | `src/selfhost/bootstrap-targets.mjs`, `test/native-motion.test.mjs` | `selfhost-pure-gs/src/gs_native_motion_vector_gate_w8.gs` |
| `src/generated/native_vector.py` | `src/selfhost/bootstrap-targets.mjs`, `test/native-vector.test.mjs` | `selfhost-pure-gs/src/gs_native_motion_vector_gate_w8.gs` |
| `src/native_affine.py` | `src/selfhost/bootstrap-targets.mjs`, `test/native-affine.test.mjs` | `selfhost-pure-gs/src/gs_native_affine_layout_gate_w8.gs` |
| `src/native_layout.py` | `src/selfhost/bootstrap-targets.mjs`, `test/native-layout.test.mjs` | `selfhost-pure-gs/src/gs_native_affine_layout_gate_w8.gs` |
| `src/native_motion.py` | `src/selfhost/bootstrap-targets.mjs`, `test/native-motion.test.mjs` | `selfhost-pure-gs/src/gs_native_motion_vector_gate_w8.gs` |
| `src/native_vector.py` | `src/selfhost/bootstrap-targets.mjs`, `test/native-vector.test.mjs` | `selfhost-pure-gs/src/gs_native_motion_vector_gate_w8.gs` |
| `src/native-app-desktop.py` | `src/native-app-desktop.mjs`, `integration/native-app/desktop.py` | `selfhost-pure-gs/src/gs_native_visual_desktop_gate_w8.gs` |
| `integration/native-app/desktop.py` | `integration/native-app/{desktop,keyed,viewport}.mjs`, `src/native-app-desktop.mjs` | `selfhost-pure-gs/src/gs_integ_desktop_gate_w7.gs` |

## Minimal Unblock Path to Reach `0` Unpinned `.py`

1. **Adapters (3 files)**: Retarget `src/adapters/python.mjs` away from `python_{ast,flow,http}.py` to the `w6` pure-GS ELFs (once `src/*.mjs` fence lifts).
2. **Native Codegen/Runtime (8 files)**: Remove `native_{affine,layout,motion,vector}.py` entries from `src/selfhost/bootstrap-targets.mjs` and update `test/native-*.test.mjs` to assert against the `w8` pure-GS ELFs.
3. **Desktop Integration (2 files)**: Retarget `src/native-app-desktop.mjs` and `integration/native-app/{desktop,keyed,viewport}.mjs` to `gs_integ_desktop_gate_w7.gs` / `gs_native_visual_desktop_gate_w8.gs`.
4. **Provenance (2 files)**: Keep `docs/provenance/{cold,verify}.py` immutable unless `selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS` is formally re-issued.
5. **Phase 88..111 Parity Scripts (24 untracked files)**: Keep until sibling owner of `test/zero-libc-core-suites/` migrates `phase88..111/build.sh` and local `SHA256SUMS` to pure-GS ELFs.

## Verification

- `sha256sum -c selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS` -> **9/9 OK**
- `GS_ZERO_LIBC_SEC_GATE=PASS files=399 violations=0 sock_fail=0 wx_fail=0 openat_fail=0 o_nofollow=0400000 env=empty`
- Zero `.py` files deleted or modified; zero `.c` files added; zero `.bak*`/`.mcpbackup*` clutter.
- Backlog status: `GS-CODE-RETIRE-39-REMAINING-PY` was already marked `DONE` on line 2301 of `/srv/projects/AGENT_BACKLOG.md` (no duplicate entry added).

## 2026-12-25 Pure-GS Conversion & Live `origin/main` Audit (`GS-PY-CLOSURE-AND-PURE-GS-CONVERSION`)

- **Live `.py` count on `origin/main` (`f221a06e`)**: **16** tracked files (`3,444` total lines; `0` `.py` files deleted under zero-`.mjs`/zero-`.py`/zero-`.sh`/zero-new-`.c` mandate).
- **New Pure-GS Zero-Libc Computation Kernels (`integration/py-native-kernels-pure-gs/`)**:
  Compiled with `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --ordinal -1 --regions 0 --scalars N --bool-mask 0 --scalar-result` (all double-compile `DET=true`, `ELF64_ZERO_LIBC=PASS`, `INTERP=0 DYNAMIC=0 NEEDED=0`, signed `int64` ABI `<op, sign_mask, |a_0|, ...>` LE64 stdin -> `<q>` LE64 stdout, fail-closed sentinel `-9000000000000001`):

| Pure-GS Binary | Bytes | SHA-256 | Python Modules Covered | Functions | CPython Parity (`env={}`) |
|---|---:|---|---|---:|---|
| `py_native_vector_core.elf` | 3,139 | `8468a9ec67dcc86973971f395bceca1a35899c1639630b7de824d9a8188f4dc0` | `src/generated/native_vector.py`, `src/native_vector.py` | 3 | **20/20** bit-exact |
| `py_native_motion_core.elf` | 3,443 | `32982a2a41d23e7ea31ba6cab4c964578de0c24695b9359719f88147e5f6b6a2` | `src/generated/native_motion.py`, `src/native_motion.py` | 3 | **19/19** bit-exact |
| `py_native_layout_core.elf` | 3,971 | `620c03d1e286fd8d5d83243845906730ff61733edc6fcb38efa2a87b70ac5531` | `src/generated/native_layout.py`, `src/native_layout.py` | 5 | **21/21** bit-exact |
| `py_native_affine_core.elf` | 4,403 | `d150edeaf490de2f9f39c19db89d7f14470b166a6d48c24f1832190edbf58d1f` | `src/generated/native_affine.py`, `src/native_affine.py` | 6 | **18/18** bit-exact |

- **Total CPython Differential Parity**: **`78/78` bit-exact** (including negative signed integers, boundary inputs, precondition rejections, and invalid opcodes).
- **Manifest Verification**: `integration/py-native-kernels-pure-gs/SHA256SUMS` (`8/8 OK`: 4 `.gs` + 4 `.elf`).

### Complete Remaining `.py` Blocker Classification (16 tracked files)

| Category | Count | Files | Lines | Blocker |
|---|---:|---|---:|---|
| Native math/layout/motion/vector (pure-GS cores shipped) | 8 | `src/{,generated/}native_{affine,layout,motion,vector}.py` | 569 | Live callers in `src/selfhost/bootstrap-targets.mjs` and `test/native-{affine,layout,motion,vector}.test.mjs` (cutover requires `.mjs` edits). |
| Python adapter frontends | 3 | `src/adapters/python_{ast,flow,http}.py` | 744 | Require CPython `ast`, `tokenize` (PEP 263), and `symtable` (`gs_py_*_gate_w6.elf` already covers post-parse invariants). |
| Desktop integration runtime | 2 | `src/native-app-desktop.py`, `integration/native-app/desktop.py` | 1,669 | Live callers in `src/native-app-desktop.mjs` and `integration/native-app/{desktop,keyed,viewport}.mjs`. |
| Provenance receipts (immutable) | 2 | `docs/provenance/{cold,verify}.py` | 172 | Pinned by `selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS` (do not delete without re-issuing receipts). |
| Benchmark runner | 1 | `benchmarks/agentic-arena/llm_arena_runner.py` | 290 | Multi-runtime benchmark harness (`subprocess`, `tempfile`, `statistics`, `json`); docs ref in `benchmarks/agentic-arena/README.md`. |
