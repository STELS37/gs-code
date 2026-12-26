# Phase 4: Proof-Carrying Code & Live Zero-MD Plan (2026-12-26)

Task: `GS-REV-PHASE4-PROOF-RECEIPT-AND-ZERO-MD-SPEC` (`de3:/srv/projects/gs-code/`).

## 1. Live `*.md` Audit on `origin/main`

Current tracked `*.md` count on `origin/main` is **`2,558`** (up from the earlier `1,093` baseline due to accumulated scorecard/gate documentation under `selfhost-pure-gs/`):

| Top-level Path | `*.md` Files | Share | Compression Action |
| --- | ---: | ---: | --- |
| `selfhost-pure-gs/` | `2,416` | `94.4%` | Replace static scorecards with live `gs xray` / `gs map` output; archive/prune redundant per-wave `.md` |
| `integration/` | `91` | `3.6%` | Generate suite topology directly from `integration/*` manifests via `gs map` |
| `docs/` | `21` | `0.8%` | Fold living contracts into `std/*.gs` + `gs xray`; retain only transient phase specs until closed |
| `benchmarks/` | `5` | `0.2%` | Emit structured JSON/TSV from benchmark runners |
| `<root>` | `4` | `0.2%` | Keep **`README.md`**, **`CONTRIBUTING.md`**, add **`VISION.md`**; fold `AGENTS.md` & `CLA.md` into policy/contributing |
| `pillar5/` | `4` | `0.2%` | Served live by `gs semantic-export` |
| `scripts/` | `4` | `0.2%` | Self-document via `--help` |
| `.github/` | `3` | `0.1%` | Keep templates minimal or replace with automated PR checks |
| `evolution/` | `3` | `0.1%` | Served live by `evolution/std-semantic-index.tsv` + `gs xray` |
| `apps/`, `test/`, `examples/`, `std/`, `tools/` | `7` | `0.3%` | Replace with executable tests and `std/` contracts |
| **Total** | **`2,558`** | **`100.0%`** | **Target: `3` root docs (`README.md`, `VISION.md`, `CONTRIBUTING.md`)** |

## 2. Compression Strategy (`2,558 -> 3` Docs)

1. **Freeze new `.md` churn**: No new per-wave `SCORECARD_*.md` or duplicate READMEs; emit machine-readable TSV/JSON verified on demand.
2. **Replace static inventory with `gs xray` / `gs map`**:
   - Module counts, exports, `dup_of`, SHA-256 digests, and gate matrices are computed live from source and `evolution/std-semantic-index.tsv`.
   - Keep only human narrative & architectural intent in `README.md`, `VISION.md`, and `CONTRIBUTING.md`.
3. **Prune in reversible batches**: Remove `selfhost-pure-gs/` scorecard `.md` files first (`-2,416` files, `-94.4%` immediately), then `integration/` (`-91`), then obsolete `docs/` specs (`-21`) as each phase lands.

## 3. Proof-Carrying Diff Receipt (`std/proof_receipt.gs`)

- Zero-libc pure-GS module (`25` functions, all `<= 6` args, `0` intra-file and `0` cross-file duplicates).
- Binary frame header: `prc_magic() = 1347568433` (`"PRC1"`), `prc_version() = 1`, `prc_header_words() = 8`.
- Strict fail-closed error codes (`0..8`):
  - `0` OK, `1` bad magic, `2` bad version, `3` invalid `law` code (`1..999`), `4` invalid `machine` code (`1..999`), `5` `effect` mask escape (`(used & allowed) != used`), `6` mutation threshold miss, `7` invalid/zero witness tag, `8` invalid/zero signature tag.
- Strict mutation catch threshold: `total >= 100`, `0 <= caught <= total`, and `caught * 100 > total * 95` (`95/100` fails; `96/100..100/100` pass).
- Verified via temporary `/tmp/gs_proof_receipt.elf` (`9,630 B`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `ELF64_ZERO_LIBC=PASS`, `5/5` positive + `13/13` fail-closed negative tests under `env -i PATH=""`, deleted in `finally:`; **0 `.elf` committed**).

## 4. Mutation Runner Specification (`100` Mutations, `>95%` Catch)

1. **Input**: Target `.gs` module + test suite + seed (for deterministic mutation selection).
2. **Mutation operators** (`100` total deterministic single-site mutants):
   - Relational boundary flips (`<` <-> `<=`, `>` <-> `>=`, `==` <-> `!=`) — `35` mutants
   - Arithmetic operator swaps (`+` <-> `-`, `*` <-> `+`) — `20` mutants
   - Constant Off-by-One (`N` -> `N-1`, `N+1`, `0`) — `20` mutants
   - Boolean / mask perturbations (`&&` <-> `||`, `&` <-> `|`, bit-flip) — `15` mutants
   - Return-code swaps (return `0` / error code + 1) — `10` mutants
3. **Execution**: Compile each mutant to `/tmp/mut_<id>.elf` (never committed), run test harness under `env -i PATH=""`, record `caught = 1` if mutant fails to compile or exits non-zero. Clean `/tmp/mut_*` immediately after each run.
4. **Acceptance gate**: Pass `caught` and `total` into `prc_verify_proof(caught, total, wit_ok, sig_ok)`. CI/landing rejects any receipt where `prc_mutation_ok(caught, total) == 0` (`<= 95%` caught or `< 100` mutants).
