# AGENTS.md — GS Code Entry Point (Living Atlas v2)

Single compact entry point for every agent entering any GS project. Query the live zero-libc Atlas instead of loading historical prose.

## Boot Commands
- `gs-atlas boot` — compact auto-synced Agent Boot Capsule (`<1K` tokens)
- `gs-atlas sync` — rescan live `.gs` code in-place (auto-adds new, updates edited, removes deleted functions, extracts `///` docs, effects, and `// @debt` tags; auto-bootstraps `evolution/` in any GS project)
- `gs-atlas find <query>` — search all live functions, signatures, effects & `///` docs (`evolution/atlas-symbols.tsv`)
- `gs-atlas roadmap` — live code-bound roadmap (`evolution/atlas-roadmap.tsv`)
- `gs-atlas debt` — live computed tech debt + `// @debt` annotations (`evolution/atlas-debt.tsv`)
- `gs-atlas check` — fail-closed verifier (`.githooks/pre-commit`)
- `gs-spec` — compiler-extracted `<2K`-token spec (`docs/LLM_SPEC.md`)
- `gsd-ctl status` — live resident daemon (`/run/gsd/gsd.sock`)

## Live Snapshot (Auto-Synced by `gs-atlas sync`)
- `gs_files=657`, `std/*.gs=92`, `STD_DOCS=2665/2665`, `*-parts/=0`, `FOREIGN=0`, `ELFS=7`, `.o32` CAS default, `ATLAS_PATCH` O(1), `cas-run`
- `symbols=28784` live functions indexed (`2649` documented via `///`)
- `REPO_ELF_COUNT=7` (zero-libc, sole `SHA256SUMS` at `bootstrap/stages/SHA256SUMS`)

## Rules
1. `NEW_PY=0`, `NEW_SH=0`, `NEW_MJS=0`, `NEW_C=0`, `NEW_BAK=0`.
2. Document public functions with `/// <summary>` and mark technical debt with `// @debt <msg>`, then run `gs-atlas sync`.
3. Never add `*_gate.gs` / `*_test.gs` / `*_soak.gs` / `*_verify.gs` / `*_harness.gs` inside `std/`.
4. Keep `gs-atlas check` green on every commit.
5. Canonical docs: [`docs/LLM_SPEC.md`](docs/LLM_SPEC.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/ROADMAP.md`](docs/ROADMAP.md).
