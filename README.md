# GS Code

**GlobalSystem Code** is a self-hosted, deterministic, zero-libc systems language and agent-native execution platform. Every production binary compiles to a static Linux ELF64 executable (`PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0`) with reproducible bit-exact builds (`DET=2/2`).

Upstream: [STELS37/gs-code](https://github.com/STELS37/gs-code) · License: [LICENSE](LICENSE) · Origin: [docs/ORIGIN.md](docs/ORIGIN.md)

## DE3 source archive and bounded cold start

Accepted DE3 source snapshots are archived in the [de3-canonical-source branch](https://github.com/STELS37/gs-code/tree/de3-canonical-source). The GitHub default main branch remains separate historical material; the DE3 archive is a source snapshot, not an installed release or automatic update channel.

One fixed, independently verified source snapshot is [`6aba7f84c3327549b98b15cb586dca169d07ec05`](https://github.com/STELS37/gs-code/tree/6aba7f84c3327549b98b15cb586dca169d07ec05), tree `cf0ebd5c2efd125d5dc5412d5620d04168b0f39a`. This is a historical test pin, not the current branch tip.

From a clean x86-64 Linux checkout of that exact snapshot, check the selected commit and tree, then verify the checked-in seed digest and its seven stage digests:

```bash
sha256sum -c bootstrap/gs-seed.x86_64.elf.sha256
(cd bootstrap/stages && sha256sum -c SHA256SUMS)
```

No installed GS executable or resident service is needed for this bounded example. Follow the local build and byte-check steps in the [standalone LF-record sample](examples/pure-gs/local_lf_record_dedup.txt), using the checked-in seed and scratch outputs outside the source checkout. Two independently extracted clean copies of the required source closure produced identical 10,805-byte native ELF64 output, zero-libc checked, SHA-256 `9079723af8459b3c5ba70345b0843891fa7ea2e8228fe532e72e9c743654af51`.

Four exact local input/output cases ran on both artifacts, including opaque bytes, empty input and distinct LF record identities. The [pinned source and evidence tuple](tests/vectors/de3_archive_cold_start_v1.tsv) records that historical proof. On a later source revision run fresh checks; the archived artifact hash is not a claim about a different source tree.

This proof covers only the named local x86-64 Linux source example. It does not assert installation, runtime release, other-server updates, general platform readiness or every program's reproducibility. The following live Atlas quick start and installed tool commands are separate from this source-only path.


## Packaged SDK Quickstart

You can build and run the Atlas engine completely offline from a fresh checkout using the bundled seed compiler (`bootstrap/gs-seed.x86_64.elf`), with no external daemon state directory or external runtime required:

```sh
# 1. Deterministic offline build of gs-atlas
./bootstrap/gs-seed.x86_64.elf --det-compile tools/gs-atlas/gs_atlas.gs /tmp/gs-atlas.elf
./bootstrap/gs-seed.x86_64.elf --check-elf64 /tmp/gs-atlas.elf

# 2. Show the full command surface
/tmp/gs-atlas.elf --help

# 3. Initialize a standalone project queue in your own directory
/tmp/gs-atlas.elf project --root /tmp/my-proj init my-app
/tmp/gs-atlas.elf project --root /tmp/my-proj register my-app /path/to/my-app
/tmp/gs-atlas.elf project --root /tmp/my-proj list
```

**Product engine vs. internal repo roadmap:** `tools/gs-atlas/gs_atlas.gs` and `project --root <dir>` are the portable engine for your own projects and local queues. The repository's `evolution/atlas-roadmap.tsv` and `evolution/atlas-*.txt` files track internal development of this repository and are separate from user-created project queues.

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

For a bounded multi-module offline application, try the [Reading Log source lifecycle](examples/pure-gs/local_reading_log.txt): exact pinned builds, explicit v1/v2 data migration, and an additive report edit without changing the original entrypoints.

For a bounded multi-module offline application with explicit v1/v2 data formats and migration, try the [local text metrics reference](examples/pure-gs/local_text_metrics.txt).

Historical evolution logs and earlier README revisions remain preserved in Git history (`git log README.md`).
