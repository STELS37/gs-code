# AGENTS.md — GS Code Entry Point (Living Atlas)

Single compact entry point for every agent entering `gs-code`. Query the live zero-libc Atlas instead of loading historical prose.

## Boot Commands
- `gs-atlas boot` — compact Agent Boot Capsule (`<1K` tokens)
- `gs-atlas roadmap` — live code-bound roadmap (`evolution/atlas-roadmap.tsv`)
- `gs-atlas debt` — live computed tech debt (`evolution/atlas-debt.tsv`)
- `gs-atlas find <query>` — search 13492 live functions (`evolution/atlas-symbols.tsv`)
- `gs-atlas check` — fail-closed verifier (`.githooks/pre-commit`)
- `gs-spec` — compiler-extracted `<2K`-token spec (`docs/LLM_SPEC.md`)
- `gsd-ctl status` — live resident daemon (`/run/gsd/gsd.sock`)

## Live Snapshot
- `tracked=992`, `std/*.gs=141` (`std/manifest.tsv` synced 1:1, `0` test/gate files)
- `REPO_ELF_COUNT=7` (zero-libc, sole `SHA256SUMS` at `bootstrap/stages/SHA256SUMS`)
- `FOREIGN=2` (`src/native-tensor-cpu.c, tools/common/gs_tool_rt.h`)
- `*-parts/=18` remaining directories

## Rules
1. `NEW_PY=0`, `NEW_SH=0`, `NEW_MJS=0`, `NEW_C=0`, `NEW_BAK=0`.
2. Never add `*_gate.gs` / `*_test.gs` / `*_soak.gs` / `*_verify.gs` / `*_harness.gs` inside `std/`.
3. Keep `gs-atlas check` green on every commit.
4. Canonical docs: [`docs/LLM_SPEC.md`](docs/LLM_SPEC.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/ROADMAP.md`](docs/ROADMAP.md).
