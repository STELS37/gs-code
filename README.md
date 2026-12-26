# GS Code

**GlobalSystem Code** is a self-hosted, deterministic, zero-libc systems language and agent-native execution platform. Every production binary compiles to a static Linux ELF64 executable (`PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0`) with reproducible bit-exact builds (`DET=2/2`).

Upstream: [STELS37/gs-code](https://github.com/STELS37/gs-code) · License: [LICENSE](LICENSE) · Origin: [docs/ORIGIN.md](docs/ORIGIN.md)

## Quick Start for Agents & Engineers

Do not read historical prose dumps. Enter through the live **Living Atlas**:

```bash
gs-atlas boot          # compact <1K-token Boot Capsule (metrics, debt, roadmap)
gs-atlas roadmap       # live code-bound roadmap
gs-atlas debt          # live computed technical debt
gs-atlas find <query>  # search all 13,500+ live GS functions
gs-atlas check         # fail-closed verifier (enforced by .githooks/pre-commit)
gs-spec                # compiler-extracted <2K-token language spec
gsd-ctl status         # resident zero-libc daemon (/run/gsd/gsd.sock)
```

## Canonical Documents (Single Source of Truth)

- [AGENTS.md](AGENTS.md) — compact agent entry point & non-negotiable rules (`CLAUDE.md` / `GEMINI.md` symlink here)
- [docs/LLM_SPEC.md](docs/LLM_SPEC.md) — compact language grammar, register ABI, and live CLI surface
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — live Pure-GS Zero-Libc Core v2 architecture
- [docs/ROADMAP.md](docs/ROADMAP.md) — live code-bound roadmap (`evolution/atlas-roadmap.tsv`)
- [docs/vision.json](docs/vision.json) — engineering constitution & long-term vision

## Build & Verify

```bash
gs --det-compile <src.gs> <out.elf>
gs --check-elf64 <out.elf>
gs --bootstrap bootstrap/stages
```

Historical evolution logs and earlier README revisions remain preserved in Git history (`git log README.md`).
