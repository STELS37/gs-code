# Agentic & LLM Arena Benchmark Harness

Reproducible evaluation suite comparing **GS (zero-libc ELF64)** against **Python 3**, **TypeScript (Node 22 native strip-types)**, and **Rust**.

## Task Suites
- `tasks.tsv` — 30 baseline domain tasks.
- `tasks-v2.tsv` — 52 extended tasks (30 baseline + 22 systems tasks).
- `validate-arena.sh` — pure-POSIX structural & zero-libc parity validator.

## Reproducible Local Run
```sh
bash benchmarks/agentic-arena/validate-arena.sh
python3 benchmarks/agentic-arena/llm_arena_runner.py --iters 1000
```

Outputs:
- `benchmarks/agentic-arena/llm_arena_baseline.json`
- `benchmarks/agentic-arena/llm_arena_baseline.tsv`

## Metrics & Honesty Policy
- **Local baseline (always measured live)**: `status`, `time_to_green_ms`, `p50_us`, `p95_us`, `peak_rss_kb`, `source_bytes`, and `approx_source_tokens_heuristic = ceil(chars / 4)`.
- **Rust**: checked via `rustc --version`; if rustup has no default toolchain configured, recorded as `SKIPPED_NO_DEFAULT_TOOLCHAIN`.
- **External LLM scores**: `first_try_pass_rate`, `total_tokens_including_retries`, and `mean_retries_to_green` are **only** populated when a live provider API key is configured. When absent, `llm_mode` is recorded as `UNCONFIGURED_NO_API_KEY` with `null` values (no fabrication).
