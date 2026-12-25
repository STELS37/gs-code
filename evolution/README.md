# GS Code Evolution Loop (`evolution/` + `tools/gs-arena/`)

Unified, pure-GS zero-libc benchmark and regression loop for `gs-code` (Shift #6). Runs with **zero** Node, Python, Perl, Ruby, awk, or libc runtime dependencies.

## Artifacts
- `evolution/reports/arena-shift6-latest.tsv` — sealed 16-task paired Agentic Arena baseline (`direct` GS vs `scripts/gs autofix --json`).
- `evolution/reports/arena-shift6-latest.SHA256SUMS` — cryptographic seal verified before every regression check.
- `evolution/std-semantic-index.tsv` — semantic index of standard library modules.
- `tools/gs-arena/arena_score_kernel.gs` / `gs_arena_score_kernel.elf` — standalone zero-libc ELF64 scorer (`2,307 B`, deterministic rebuild).
- `tools/gs-arena/gs-arena.sh` — pure-POSIX runner & fail-closed regression verifier.

## Commands

Run the 16-task arena and print the summary:
```sh
sh scripts/gs arena --out /tmp/arena.tsv
```

Re-record and re-seal the canonical baseline after an intentional ABI/compiler improvement:
```sh
sh scripts/gs arena --record-evolution
```

Run the fail-closed regression check against the sealed baseline:
```sh
sh scripts/gs arena --check-regression
```

Optional regression flags:
- `--baseline <tsv>` — override baseline TSV (default: `evolution/reports/arena-shift6-latest.tsv`).
- `--baseline-sums <file>` — override baseline SHA256SUMS file.
- `--candidate <tsv>` — verify an already generated report without recompiling.
- `--max-bytes-pct <n>` — maximum allowed `elf_bytes_sum` growth percentage (default: `0`).
- `--max-score-drop <n>` — maximum allowed total `score` drop (default: `0`; CI smoke uses `800` for compile-latency jitter while still failing on any single task regression `>= 1050`).
- `--allow-sha-drift` — permit deterministic cols `1-12` SHA-256 changes when explicitly testing intentional codegen updates.

## Fail-Closed Failure Reasons
- `baseline_sha256_mismatch` — baseline TSV does not match its `SHA256SUMS`.
- `task_count_mismatch` — candidate task count differs from baseline.
- `task_pass_loss` — any task failed `direct_ok`, `autofix_ok`, or `autofix_json_ok`.
- `det_match_loss` — any task lost bit-exact SHA-256 parity between direct and autofix builds.
- `sha_drift` — deterministic columns `1-12` drifted from sealed baseline.
- `elf_bytes_growth` — total emitted ELF64 bytes exceeded `--max-bytes-pct`.
- `score_drop` — total `arena_score_kernel.elf` score dropped below floor.

## Regression Gate
`sh scripts/test-arena-evolution.sh` verifies zero-libc, deterministic rebuild, `tools/gs-arena/SHA256SUMS`, zero Node/Python/awk, full `16/16` live arena run, positive regression checks, and 4 negative fail-closed tests (`score_drop`, `elf_bytes_growth`, `sha_drift`, `baseline_sha256_mismatch`).
