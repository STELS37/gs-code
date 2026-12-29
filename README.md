# GS Code

**GlobalSystem Code** is a self-hosted, deterministic, zero-libc systems language and agent-native execution platform. Every production binary compiles to a static Linux ELF64 executable (`PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0`) with reproducible bit-exact builds (`DET=2/2`).

Upstream: [STELS37/gs-code](https://github.com/STELS37/gs-code) · License: [LICENSE](LICENSE) · Origin: [docs/ORIGIN.md](docs/ORIGIN.md)

## Quick Start for Agents & Engineers

Do not read historical prose dumps. Enter through the live **Living Atlas**:

```bash
gs-atlas boot          # compact <1K-token Boot Capsule (metrics, debt, roadmap)
gs-atlas roadmap       # live code-bound roadmap (v10 10-col contract)
gs-atlas debt          # live computed technical debt
gs-atlas find <query>  # search all 37,900+ live GS functions, effects & /// docs
gs-atlas check         # fail-closed verifier (enforced by .githooks/pre-commit)
gs-spec                # compiler-extracted <2K-token language spec
gsd-ctl status         # resident zero-libc daemon (/run/gsd/gsd.sock)
```

## Canonical Sources (Single Source of Truth)

- [AGENTS.md](AGENTS.md) — compact agent entry point & acceptance gate (`DET=2/2`, `zero_libc=1`, `INTERP=0`, `NEEDED=0`, branchless FF without `--no-verify`, `WHAT/WHY/FIX` errors)
- [evolution/atlas-boot.txt](evolution/atlas-boot.txt) — auto-synced boot capsule, invariants #8/#9, and separate roadmap counters (`DONE | IN_PROGRESS | REVIEW | BLOCKED | OPEN`)
- [evolution/atlas-summary.tsv](evolution/atlas-summary.tsv) — live codebase symbol/doc/debt summary
- [evolution/atlas-roadmap.tsv](evolution/atlas-roadmap.tsv) — v10 10-column code-bound roadmap (`id`, `status`, `target_path`, `gate`, `title`, `metric_target`, `evidence_sha`, `verify_ref`, `depends_on`, `owner_lock`), enforced by `ROADMAP_CONVERGENCE_GUARD`
- [docs/vision.json](docs/vision.json) — engineering constitution & long-term vision

## Build & Verify

```bash
gs --det-compile <src.gs> <out.elf>
gs --check-elf64 <out.elf>
gs --bootstrap bootstrap/stages
```

For a small standalone native data transformation, try the [stable LF-record deduplication](examples/pure-gs/local_lf_record_dedup.txt) example with pinned source and exact local input/output checks.

For a small standalone native data utility with exact byte input/output and bounded numeric arguments, try the [bounded byte-window extractor](examples/pure-gs/local_byte_window.txt).

For a small standalone native data utility, try the [literal byte-pattern search](examples/pure-gs/local_byte_pattern_search.txt) example with bounded opaque input and exact overlapping byte offsets.

For a small standalone native data utility, try the [reversible byte-pair layout](examples/pure-gs/local_byte_pair_layout.txt) example with exact opaque input and inverse permutation checks.

Historical evolution logs and earlier README revisions remain preserved in Git history (`git log README.md`).
