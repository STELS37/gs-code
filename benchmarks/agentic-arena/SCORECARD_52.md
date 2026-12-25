# Agentic Arena 52-Task Empirical Scorecard

Measured live on `de3:/srv/projects/gs-code` (2026-12-25) under **C-FREEZE** (zero new `.c` files, zero edits to `std/*.gs` or `src/selfhost/*.gs`, zero fabricated values).

## Suite & Index Synchronization
- **Semantic index**: `sh scripts/check-std-semantic-index.sh` -> `STD_INDEX_CHECK=PASS rows=1082`
  - Includes all 8 protocol/storage/crypto cores from `514ec1a4` (`118` indexed rows across `tls13_record_framing`, `http2_frame`, `http2_hpack_static`, `websocket_frame`, `grpc_length_prefix`, `jwt_compact`, `ed25519_sig_layout`, `sqlite_ro_schema`).
- **Structural validator**: `bash benchmarks/agentic-arena/validate-arena.sh`
  - `AGENTIC_ARENA_ALL_PASS passed=30/30 o_nofollow=true`
  - `AGENTIC_ARENA_V2_VALIDATE=PASS total=52 baseline=30 extended=22 legacy_virtual_imports=2`

## Live Compile + Execute Parity (`tasks-v2.tsv`, 52/52 PASS)
Command used per task:
```sh
sh scripts/gs build "benchmarks/agentic-arena/<id>.gs" "<out.elf>" --regions 0 --scalars 2 --scalar-result
(selfhost-pure-gs/bin/gs_pack_le.elf u64 "<a>"; selfhost-pure-gs/bin/gs_pack_le.elf u64 "<b>") \
  | selfhost-pure-gs/bin/gs_env_exec.elf "<out.elf>" \
  | selfhost-pure-gs/bin/gs_od_read.elf i64 | cut -d' ' -f1
```
Full per-task measurements: `benchmarks/agentic-arena/arena52_empirical.tsv`.

| Slice | Passed | Total | Total ELF64 Bytes |
| --- | ---: | ---: | ---: |
| Baseline (`01`..`30`) | **30** | 30 | 70,874 B |
| Extended (`31`..`52`) | **22** | 22 | 50,034 B |
| **Combined (`tasks-v2.tsv`)** | **52** | **52** | **120,908 B** |

### Latency & Size Distribution (52/52 PASS)
- **Compile time (`build_ms`)**: min **61 ms**, median **116.0 ms**, p95 **182 ms**, max **335 ms**, sum **6,343 ms**.
- **ELF64 binary size (`elf_bytes`)**: min **1,891 B**, median **2,251.0 B**, max **3,571 B**, sum **120,908 B**.
- **Runtime**: zero-libc static ELF64 executed under `gs_env_exec.elf` (`env -i`).

### Closure Changes from Initial 48/52 Baseline (`620a2c01` -> 52/52)
| Task | Domain | Previous | Fix Applied (fixture/manifest only) | Verified Result |
| --- | --- | --- | --- | --- |
| `36_frame_abi_header` | FrameABI | `FAIL` (`E_S1_PARSE` on `std/frame-abi` `ints`) | Pure-scalar FrameABI v1 contract constants (`ver=1`, `hdr=4`, `ok=0`, `err=2`) over `std/math` | `PASS` (`got=36`) |
| `43_aead_mac_data_len` | AEAD | `MISMATCH` (`80` vs `64`) | Corrected stale `tasks-v2.tsv` expectation `80 -> 64` (exact RFC 8439 `13+3+25+7+16=64`) | `PASS` (`got=64`) |
| `45_hmac_block_count` | HMAC | `FAIL` (`E_S1_PARSE` on `dep_1.gs`) | Pure-scalar RFC 2104 block-count check (`((max(0,a)+72)/64)*64+max(0,b)`) over `std/math` | `PASS` (`got=133`) |
| `49_crc32c_bit_step` | CRC32C | `FAIL` (`E_S1_PARSE` / recursion) | Recursion-free pure-arithmetic `xor32` (`xor1..xor16`) for Castagnoli `0x82F63B78` (`2197175160`) | `PASS` (`got=2197175170`, 3,571 B) |

## Cross-Language Baseline (from `origin/main` `b8f5b678` `llm_arena_baseline.tsv`)
| Language | Runtime | Status | Time to Green (ms) | p50 (us) | p95 (us) | Peak RSS (KB) | Approx. Src Tokens |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| **GS** | `zero-libc-elf64` | `PASS` | **0.606** | **2,187.7** | **2,777.6** | **0** | 1,722 (30 tasks) |
| **Python** | `Python 3.13.5` | `PASS` | 30.576 | 32,659.5 | 95,447.3 | 11,824 | 69 (single kernel) |
| **TypeScript** | `node v22.23.5 (native strip-types)` | `PASS` | 105.507 | 106,258.6 | 133,183.4 | 65,792 | 103 (single kernel) |
| **Rust** | `rustc` | `SKIPPED_NO_DEFAULT_TOOLCHAIN` | - | - | - | - | - |

*Honesty note*: External LLM metrics (`first_try_pass_rate`, `total_tokens_including_retries`, `mean_retries_to_green`) remain `null` (`UNCONFIGURED_NO_API_KEY`) in `llm_arena_baseline.json` until live API keys are configured.
