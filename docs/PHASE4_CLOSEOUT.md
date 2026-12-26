# Phase 4 Closeout (`GS-REV-PHASE4-PRC1-CLOSEOUT`)

Date: 2026-12-26
Target: `de3:/srv/projects/gs-code/`
Baseline commit: `61dbe841079f`
Safety posture: Phase 0 Moratorium (`elf_files=0` in commit), C-FREEZE (`0` new `.c`), `0` `.bak*`, `0` `git worktree`, direct landing on `origin/main` under `flock -x .git/gs-land.lock`.

## Summary

Phase 4 delivers the pure-GS zero-libc Proof-Carrying Diff Receipt contract (`PRC1`), a 100% mutation-killed test runner wired into the unified test gate, completed zero-MD pruning across `selfhost-pure-gs/` and `integration/`, and a minimal CLI emitter/verifier.

## Deliverables

1. **`std/proof_receipt.gs`** (`PRC1` v1 contract):
   - Zero-libc pure-GS contract with all functions `<= 6` arguments (SysV ABI compliant).
   - Validates magic (`1347568433`, ASCII `"PRC1"`), version (`1`), `law_code` (`1..999`), `machine_code` (`1..999`), effect bitmask (`(used & allowed) == used`), strict mutation threshold (`total >= 100` and `caught * 100 > total * 95`), `witness_tag`, and `sig_tag`.
   - Returns exact fail-closed error codes `0..8` (`ok`, `bad_magic`, `bad_version`, `law_code`, `machine_code`, `effect_mask`, `mutation_pct`, `witness_tag`, `sig_tag`).

2. **`scripts/test-phase4-mutation-runner.py`** (`100/100` mutation catch, commit `61dbe841079f`):
   - Generates 100 deterministic single-site mutants in `/tmp/gs_p4_mut_<pid>/` (removed in `finally:`), compiles with `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile`, executes under `env={}`.
   - Kills all 100/100 mutants (`100.0%`, `0` survived), verifies `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `15,426 B`.
   - Wired into `scripts/gs-test-all.sh` (`--dry-run`: `SUMMARY: PASS=15 FAIL=0`).

3. **Zero-MD Pruning**:
   - Historical pruning reduced the repository's `.md` footprint from `2,558 -> 396` across the pruning campaign; Wave 2 audit confirmed `UNPINNED=0` remaining unpinned non-`README.md` files in `selfhost-pure-gs/` and `integration/` (all 96 remaining pinned in `SHA256SUMS`/`.sh`).

4. **`scripts/gs-proof-receipt.py`** (`PRC1` CLI emitter & fail-closed verifier):
   - Compiles `std/proof_receipt.gs` into `/tmp/gs_prc_cli_<pid>/` (cleaned in `finally:`), checks `INTERP=0 DYN_SEC=0 NEEDED=0`, executes under `env={}`.
   - Supports `--emit` (Git commit + diff SHA-256 bound receipt JSON), `--verify <receipt.json>` (fail-closed verification with `std_sha256` and `diff_sha256` binding), and `--self-test` (`10/10` pass: 1 valid emit+verify + 9 tamper cases covering `rc=1..8` and diff SHA tampering).

## Verification

- `python3 scripts/gs-proof-receipt.py --self-test`: `PRC1_SELFTEST_OK pass=10 fail=0`
- `sh scripts/check-phase0-moratorium.sh --check-list`: `PHASE0_MORATORIUM_OK` (`elf_files=0`)
- Clean `/tmp/gs_prc_cli_*` and zero untracked `.elf` artifacts introduced in Git.
