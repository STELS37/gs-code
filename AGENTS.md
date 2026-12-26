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
6. **Post-Quantum Cryptography (PQC-Only, mandatory since `2026-12-26 19:51 MSK`)**: zero pre-quantum vulnerable asymmetric schemes (`RSA`, `DH`, `ECDH`, `X25519`, `ECDSA`, `Ed25519`, `DSA`) in any new work (no permanent hybrid fallback). Allowed stack (strictly pure-GS, `DET=2/2`, `zero_libc=1`, 3-way multi-arch parity `x86_64 == aarch64 == wasm32`):
   - **KEM (key exchange):** `ML-KEM-768` / `ML-KEM-1024` (FIPS 203).
   - **Signatures:** `ML-DSA-65` / `ML-DSA-87` (FIPS 204) and/or `SLH-DSA` (FIPS 205) for releases, passports, commands, and node auth.
   - **Hash / XOF foundation:** `SHA-3` / `SHAKE128` / `SHAKE256` (FIPS 202), `SHA-256` / `SHA-512`.
   - **Symmetric:** `ChaCha20-Poly1305` (256-bit) / `AES-256`.
   - Existing classical asymmetric modules (`X25519`, `Ed25519`, etc.) are **legacy / slated for full replacement** once pure-GS FIPS 202/203/204 are complete; no new development on them.
