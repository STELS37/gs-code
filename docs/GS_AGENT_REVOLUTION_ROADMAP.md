# GS Agent-Native Revolution Roadmap

Audit date: 2026-12-25 (`origin/main` base `8038cf9e`).

## Closed in `GS-AGENT-ERGONOMICS-SINGLE-SOURCE-AND-ANTI-COPY-FULL-CLOSURE`
- **Retired `scripts/dev-js-tests/*.mjs` (`2 -> 0`)**: `run-tests.mjs` and `stdio-fixture.mjs` removed from the working tree (preserved in git history); 100% behavioral parity is carried by zero-libc pure-GS `integration/dev-js-tests-gs/gs_dev_test_runner.elf --selftest` (`discovered=352`, `fixture=3/3`, `neg=4/4`).
- **Single-source-of-truth & anti-copy gate (`scripts/gs-anticopy-gate.sh`)**: pure-POSIX gate wired into both `scripts/gs anticopy` and `scripts/gs-doctor.sh`. Enforces `stray=0` (`.bak`/`.tmp`/`.orig`/`.copy`/`*~`), `scripts_mjs=0`, `dup_gs=0` inside canonical trees, `mirror_drift=0` across `selfhost-pure-gs/src/*.gs <-> src/selfhost/*.gs`, and `sums=3/3` (`tools/gs-symbol-store`, `tools/gs-arena`, `evolution/reports/arena-latest.SHA256SUMS`).
- **Compact machine-readable compiler diagnostics**: `scripts/gs-selfhost-compile.sh` now emits single-line `GS_ERR|<code>|<target>|<hint>` diagnostics on stderr for missing files/deps and Stage 1/2/3 failures, reducing agent parse/retry cost.

## Next Breakthrough Agent-Native Priorities
1. **Unify `selfhost-pure-gs/src/*.gs` and `src/selfhost/*.gs` into a single canonical directory**: eliminate the mirrored pair so no agent ever edits one side and forgets the other.
2. **Direct `import std/*` resolution inside `gs_driver_p3.elf`**: remove the manual `gs-build.sh --list-deps` concatenation step so compiling any app is a single zero-shell call.
3. **Structured line/column error spans from Stage 1–3**: extend `GS_ERR|<code>|<file:line:col>|<hint>` directly from `record-projector` / `source-inventory-builder` without shell translation.
4. **Pure-GS migration of remaining `examples/*.mjs`, `examples/*.py`, and `benchmarks/agentic-arena/*.py`**: leave non-GS reference code strictly in git history, keeping active disk trees 100% pure-GS zero-libc.
5. **Semantic deduplication gate on function bodies**: flag identical or near-identical top-level GS function bodies across `apps/pure-gs/*` before commit so size stays at the structural minimum.
