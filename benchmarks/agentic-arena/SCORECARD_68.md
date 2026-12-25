# Agentic Arena 68-Task Pure-GS Scorecard

Measured live on `de3:/srv/projects/gs-code` (2026-12-25) under **C-FREEZE** (zero new `.c` files, zero edits to `std/*.gs`, `src/selfhost/*.gs`, or Python/Node comparison scripts).

## Suite Validation
- **Structural validator**: `bash benchmarks/agentic-arena/validate-arena.sh`
  - `AGENTIC_ARENA_ALL_PASS passed=30/30 o_nofollow=true`
  - `AGENTIC_ARENA_V2_VALIDATE=PASS total=68 baseline=30 extended=38 legacy_virtual_imports=2`

## Live Compile + Execute Parity (`tasks-v2.tsv`, 68/68 PASS)
Command used per task:
```sh
sh scripts/gs build "benchmarks/agentic-arena/<id>.gs" "<out.elf>" --regions 0 --scalars 2 --scalar-result
(selfhost-pure-gs/bin/gs_pack_le.elf u64 "<a>"; selfhost-pure-gs/bin/gs_pack_le.elf u64 "<b>") \
  | selfhost-pure-gs/bin/gs_env_exec.elf "<out.elf>" \
  | selfhost-pure-gs/bin/gs_od_read.elf i64 | cut -d' ' -f1
```
Full per-task measurements: `benchmarks/agentic-arena/arena68_empirical.tsv`.

| Slice | Passed | Total | Total ELF64 Bytes |
| --- | ---: | ---: | ---: |
| Baseline (`01`..`30`) | **30** | 30 | 71,354 B |
| Extended (`31`..`60`) | **30** | 30 | 67,546 B |
| Framing/Bounds Expansion (`61`..`68`) | **8** | 8 | 16,968 B |
| **Combined (`tasks-v2.tsv`)** | **68** | **68** | **155,868 B** |

### Latency & Size Distribution (68/68 PASS)
- **Compile time (`build_ms`)**: min **57 ms**, median **105.5 ms**, p95 **151 ms**, max **185 ms**, sum **7,331 ms**.
- **ELF64 binary size (`elf_bytes`)**: min **1,907 B**, median **2,235.0 B**, max **3,587 B**, sum **155,868 B**.
- **Runtime**: zero-libc static ELF64 executed under `gs_env_exec.elf` (`env -i`).

### New Tasks (`61`..`68`)
| ID | Domain | Inputs (`a`, `b`) | Expected / Got | Status |
| --- | --- | --- | ---: | --- |
| `61_dns_rr_wire_bytes` | DNSRR | `16, 4` | `30` | `PASS` |
| `62_ntp_pkt_bytes` | NTP | `1, 20` | `96` | `PASS` |
| `63_icmp_hdr_checksum_words` | ICMP | `56, 4` | `36` | `PASS` |
| `64_tar_ustar_blocks` | TAR | `1000, 1` | `2560` | `PASS` |
| `65_zip_lfh_bytes` | ZIP | `24, 16` | `70` | `PASS` |
| `66_gzip_hdr_trailer_bytes` | GZIP | `256, 12` | `286` | `PASS` |
| `67_wireguard_msg_bytes` | WireGuard | `1400, 0` | `1440` | `PASS` |
| `68_bencode_scan_bytes` | Bencode | `42, 1` | `47` | `PASS` |
