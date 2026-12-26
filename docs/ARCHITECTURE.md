# GS Code Architecture (Pure-GS Zero-Libc Core v2)

Single canonical architecture view synced with `evolution/atlas-summary.tsv` and `gs-atlas`.
For compact LLM syntax/ABI rules, use [`docs/LLM_SPEC.md`](LLM_SPEC.md).

## 1. Execution & Bootstrap Stack
- **Unified Seed Driver:** `bootstrap/gs-seed.x86_64.elf` (`/usr/local/bin/gs`, `/usr/local/bin/gs-seed`).
- **Immutable Stages:** 6 pinned zero-libc ELFs in `bootstrap/stages/` (`REPO_ELF_COUNT=7`, sole `SHA256SUMS` at `bootstrap/stages/SHA256SUMS`).
- **Resident Control Plane:** `gsd.service` + `gsd-ipc.service` (`/run/gsd/gsd.sock`) via zero-libc `/usr/local/bin/gsd-ctl` and `/usr/local/bin/gs-mcp-v2`.
- **Pre-Commit Fast Gate:** `/usr/local/bin/gs-pre-commit` + `/usr/local/bin/gs-atlas check` in `.githooks/pre-commit`.

## 2. Living Atlas (Zero-Drift Truth Layer)
- **CLI:** `/usr/local/bin/gs-atlas` (`tools/gs-atlas/gs_atlas.gs`, zero-libc, `DET=2/2`).
- **Data:** `evolution/atlas-{boot.txt,roadmap.tsv,debt.tsv,summary.tsv,symbols.tsv}`.

## 3. Live Baseline
- `tracked=789` | `gs_files=657` | `std/*.gs=92` (`STD_DOCS=2665/2665`) | `ELFS=7`
- `FOREIGN=0` (enforced by `tools/gs-spec-gen/gs_zero_foreign_guard.gs` empty allowlist)
- `*-parts/=0` | `.o32` CAS default | `ATLAS_PATCH` O(1) RAM hash index | `cas-run` | promote order: `bootstrap/` → `gs_multicall.elf`
- **Multicall Route SSOT:** `gs_multicall.elf --list-routes` (`tools/gs-cli/gs_multicall_router.gs`, verified by `gs-multicall-routes-gate`).
