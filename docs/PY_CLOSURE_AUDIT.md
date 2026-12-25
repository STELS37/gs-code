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
