# Agentic Arena 60-Task Empirical Scorecard

Measured live on `de3:/srv/projects/gs-code` (2026-12-25) under **C-FREEZE** (zero new `.c` files, zero edits to `std/*.gs` or `src/selfhost/*.gs`, zero fabricated values).

## Suite Validation
- **Structural validator**: `bash benchmarks/agentic-arena/validate-arena.sh`
  - `AGENTIC_ARENA_ALL_PASS passed=30/30 o_nofollow=true`
  - `AGENTIC_ARENA_V2_VALIDATE=PASS total=60 baseline=30 extended=30 legacy_virtual_imports=2`
- **Live semantic index**: `evolution/std-semantic-index.tsv` (`STD_INDEX_CHECK=PASS rows=1082`)

## Live Compile + Execute Parity (`tasks-v2.tsv`, 60/60 PASS)
Command used per task:
```sh
sh scripts/gs build "benchmarks/agentic-arena/<id>.gs" "<out.elf>" --regions 0 --scalars 2 --scalar-result
(selfhost-pure-gs/bin/gs_pack_le.elf u64 "<a>"; selfhost-pure-gs/bin/gs_pack_le.elf u64 "<b>") \
  | selfhost-pure-gs/bin/gs_env_exec.elf "<out.elf>" \
  | selfhost-pure-gs/bin/gs_od_read.elf i64 | cut -d' ' -f1
```
Full per-task measurements: `benchmarks/agentic-arena/arena60_empirical.tsv`.

| Slice | Passed | Total | Total ELF64 Bytes |
| --- | ---: | ---: | ---: |
| Baseline (`01`..`30`) | **30** | 30 | 70,874 B |
| Extended (`31`..`52`) | **22** | 22 | 50,034 B |
| Systems/Protocol Expansion (`53`..`60`) | **8** | 8 | 17,032 B |
| **Combined (`tasks-v2.tsv`)** | **60** | **60** | **137,940 B** |

### Latency & Size Distribution (60/60 PASS)
- **Compile time (`build_ms`)**: min **79 ms**, median **142.0 ms**, p95 **272 ms**, max **344 ms**, sum **9,585 ms**.
- **ELF64 binary size (`elf_bytes`)**: min **1,891 B**, median **2,235.0 B**, max **3,571 B**, sum **137,940 B**.
- **Runtime**: zero-libc static ELF64 executed under `gs_env_exec.elf` (`env -i`).

### New Tasks (`53`..`60`)
| ID | Domain | Inputs (`a`, `b`) | Expected / Got | Status |
| --- | --- | --- | ---: | --- |
| `53_seccomp_bpf_insn_bytes` | SeccompBPF | `10, 0` | `80` | `PASS` |
| `54_netlink_msg_align` | Netlink | `13, 16` | `32` | `PASS` |
| `55_pcap_packet_record_bytes` | PCAP | `128, 1` | `168` | `PASS` |
| `56_ssh_binary_packet_bytes` | SSH | `50, 32` | `96` | `PASS` |
| `57_smtp_tag_reply_class` | SMTP | `250, 40` | `42` | `PASS` |
| `58_imap_tag_seq_budget` | IMAP | `999, 64` | `70` | `PASS` |
| `59_toml_key_entry_bytes` | TOML | `12, 24` | `40` | `PASS` |
| `60_pe_coff_frame_bytes` | PECOFF | `4, 13` | `192` | `PASS` |

## Cross-Language Baseline (from `origin/main` `b8f5b678` `llm_arena_baseline.tsv`)
| Language | Runtime | Status | Time to Green (ms) | p50 (us) | p95 (us) | Peak RSS (KB) | Approx. Src Tokens |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| **GS** | `zero-libc-elf64` | `PASS` | **0.606** | **2,187.7** | **2,777.6** | **0** | 1,722 (30 tasks) |
| **Python** | `Python 3.13.5` | `PASS` | 30.576 | 32,659.5 | 95,447.3 | 11,824 | 69 (single kernel) |
| **TypeScript** | `node v22.23.5 (native strip-types)` | `PASS` | 105.507 | 106,258.6 | 133,183.4 | 65,792 | 103 (single kernel) |
| **Rust** | `rustc` | `SKIPPED_NO_DEFAULT_TOOLCHAIN` | - | - | - | - | - |

*Honesty note*: External LLM API metrics (`first_try_pass_rate`, `total_tokens_including_retries`, `mean_retries_to_green`) remain `null` (`UNCONFIGURED_NO_API_KEY`) until live API keys are configured.
