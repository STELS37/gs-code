# Bootstrap ELF Provenance & Redundancy Audit (`GS-MASTER-BOOTSTRAP-STAGES-ELF-AUDIT`)

- **Audited ref:** `origin/main` (`de41c1e7d`)
- **Audit date:** 2026-12-26
- **Policy:** Phase 0 Moratorium (strictly **7** tracked `.elf` files in Git; zero new `.elf`, zero new `.c`, zero `.bak*`)
- **Total tracked bootstrap footprint (7 `.elf` + atlas):** **764,552 B** (`756,248 B` ELF64 + `8,304 B` atlas)

## Decision Summary

**Verdict: KEEP all 7 `.elf` binaries (+ `native-record-instruction-atlas.s32`) pinned in Git.**

Zero binaries were untracked or deleted because:
1. All 6 binaries under `bootstrap/stages/` are **active hard fallback callers** for clean-clone self-hosting (`env -i PATH=""` when `.gs-cache/cas/` is empty) in `scripts/gs-selfhost-compile.sh`, `scripts/gs-selfhost-bootstrap.sh`, `scripts/test-effect-seccomp-bpf.sh`, and `selfhost-pure-gs/runtime/gs_driver_p3.c`.
2. Rebuilding S1–S5 from tracked `.gs` sources requires `gs_launcher_p2.elf` + S1–S5 themselves (bootstrap cycle if removed).
3. Stage 5 (`native-record-elf-linker-linux.elf`) currently exhibits a **5,552 B drift** vs its tracked `.gs` source HEAD (`281,951 B` rebuilt vs `287,503 B` pinned), and `gs_launcher_p2.gs` does not compile under the standard S1–S5 launcher flags (`rc=1`, `ERR S1`), so the prompt's 2x bit-exact pinned-match deletion bar is **not met** for removing any binary.

## Tracked ELF Provenance & Verification Table

| File | Bytes | SHA-256 (pinned on `origin/main`) | ELF64 Zero-Libc | Tracked `.gs` Source | Repo Caller Hits (`origin/main`) | 2x Rebuild Result (`/tmp/`) | Decision |
|---|---:|---|---|---|---|---|---|
| `bootstrap/gs-seed.x86_64.elf` | 79,264 | `f5dc3298227a7cf64f400716a27c44c6e27ef6644c6e2734bcbbf8c379516e3fd0` | `class=2 type=2 mach=62 ph=5 INTERP=0 DYN=0` | Matches `bootstrap/gs-seed.x86_64.elf.sha256` | Canonical seed | N/A (root seed) | **KEEP (pinned)** |
| `bootstrap/stages/gs_launcher_p2.elf` | 79,069 | `5867847aa59288e4f1f06ad4a1e64093f84aecadbf8c8676301292b7ce804747` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `selfhost-pure-gs/runtime/gs_launcher_p2.gs` | 36 | `rc=1/1` (`ERR S1` under `--regions 0 --scalars 0`) | **KEEP (pinned)** |
| `bootstrap/stages/native-source-inventory-builder-linux.elf` (S1) | 105,823 | `b355ad726962c7f46b161463c7654eac6b84f1a3a59e934aa3b4cc4becf09f9d` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `selfhost-pure-gs/src/source-inventory-builder.gs` | 30 | `DET_2X=True`, **`PINNED_MATCH=True`** | **KEEP (required bootstrap)** |
| `bootstrap/stages/native-source-inventory-resolver-linux.elf` (S2) | 34,063 | `d4121e1c5ef879ee28d60daf13c759e4bf69d6b9d16143d8751ed99a4de581d3` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `selfhost-pure-gs/src/source-inventory-resolver.gs` | 22 | `DET_2X=True`, **`PINNED_MATCH=True`** | **KEEP (required bootstrap)** |
| `bootstrap/stages/native-record-projector-linux.elf` (S3) | 90,335 | `56e3c004f605ccc8552d7f5fd4e65450c5f0908f65dfaeaa90a23bbfda32cd69` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `selfhost-pure-gs/src/record-projector.gs` | 24 | `DET_2X=True`, **`PINNED_MATCH=True`** | **KEEP (required bootstrap)** |
| `bootstrap/stages/native-record-emitter-linux.elf` (S4) | 80,191 | `6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `selfhost-pure-gs/src/record-emitter.gs` | 33 | `DET_2X=True`, **`PINNED_MATCH=True`** | **KEEP (required bootstrap)** |
| `bootstrap/stages/native-record-elf-linker-linux.elf` (S5) | 287,503 | `55a1bb83b1e72686d37f11a8835b195ee2ca5690584fa95a4634e6159a0f1261` | `class=2 type=2 mach=62 ph=2 INTERP=0 DYN=0` | `selfhost-pure-gs/src/record-elf-linker.gs` | 27 | `DET_2X=True` (`281,951 B`, `22575945ac7875aed1acfd37afc2b46e59967ce6a4ee85395fc7d13f8a49be70`), `PINNED_MATCH=False` | **KEEP (pinned; reconcile S5 drift)** |
| `bootstrap/stages/native-record-instruction-atlas.s32` (data) | 8,304 | `ff29b9cf1912422c78a2e1abc978e7ba34af092b3897f5d90164e019499ccde1` | N/A (data table) | Tracked in `bootstrap/stages/SHA256SUMS` | Used by S4/S5 | N/A | **KEEP (pinned)** |

All 7 entries in `bootstrap/stages/SHA256SUMS` match the committed blobs on `origin/main`, and `bootstrap/gs-seed.x86_64.elf` matches `bootstrap/gs-seed.x86_64.elf.sha256`.

## Hard Fallback Callers for `bootstrap/stages/`

- `scripts/gs-selfhost-compile.sh:110-111,130` — resolves `GEN_DIR` and helper ELFs from `bootstrap/stages/` when `.gs-cache/cas/` is absent.
- `scripts/gs-selfhost-bootstrap.sh:5-6` — passes `bootstrap/stages` as default `GS_SELFHOST_SEED_DIR`.
- `scripts/test-effect-seccomp-bpf.sh:12` — falls back to `bootstrap/stages/gs_launcher_p2.elf`.
- `selfhost-pure-gs/runtime/gs_driver_p3.c:3536,3542,3556,3559` — hard-coded fallback search path for `gs_launcher_p2.elf` and `GEN_DIR`.
- `scripts/gs-anticopy-gate.sh:67,69,120` — fallback lookup in `bootstrap/stages/`.
- `scripts/gs-contracts.sh:4` — documents `.gs-cache/cas/` → `bootstrap/stages/` resolution order.

## Drift Findings (Follow-up Recommendations)

1. **`bootstrap/README.md` metadata drift:** currently documents `bootstrap/gs-seed.x86_64.elf` as `72,864 B` (`88f19273...`) and total footprint as `758,152 B`. Actual `origin/main` blob and `bootstrap/gs-seed.x86_64.elf.sha256` are `79,264 B` (`f5dc3298...`) and total footprint is `764,552 B`. Update `bootstrap/README.md` in a dedicated docs sync.
2. **S5 source-to-pin drift:** rebuilding `selfhost-pure-gs/src/record-elf-linker.gs` with the pinned `bootstrap/stages/` toolchain deterministically emits `281,951 B` (`22575945...`), whereas the pinned `bootstrap/stages/native-record-elf-linker-linux.elf` is `287,503 B` (`55a1bb83...`). Investigate why the pinned S5 differs by `5,552 B` before any future refresh.
3. **`gs_launcher_p2.gs` build recipe:** document/pin the exact standalone compile command and flags for `gs_launcher_p2.elf` from `selfhost-pure-gs/runtime/gs_launcher_p2.gs`.

## Reproducibility Command

Tested in an isolated `/tmp/` directory extracted via `git archive origin/main` with `env -i PATH="" GS_SELFHOST_GEN_DIR=<stages>` and `finally:` cleanup:
- S1–S4 reproduced **2/2 bit-exact** matching `bootstrap/stages/SHA256SUMS`.
- S5 reproduced **2/2 deterministic** (`281,951 B`), differing from pinned (`287,503 B`).
