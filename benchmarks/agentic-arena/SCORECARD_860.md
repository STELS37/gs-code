# GS Agentic Arena v2 — Scorecard (860 Tasks)

- **Batch:** `851..860` (10 deterministic zero-libc cross-module pure-GS tasks)
- **Total tasks (`tasks-v2.tsv`):** `860`
- **Build path:** `./scripts/gs-build.sh <task.gs> <out.elf> --regions 0 --scalars 2 --scalar-result` (direct, zero workaround flags)
- **Verification:** `ARENA860_GS_BUILD_VERIFY=PASS 10/10` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`)
- **Regression:** `STDLIB_SUITE_DEFAULT 1622/1622` (`RC=0`)
- **Zero-use S1-native `std/` modules newly covered (7):**
  - `std/char-class`, `std/crc32_ieee`, `std/zigzag`, `std/utf16`, `std/sha1`, `std/hmac_sha1`, `std/totp`
- **1-use protocol/framing `std/` modules raised (10):**
  - `std/ah_hdr`, `std/arp_hdr`, `std/bgp_msg_hdr`, `std/coap_hdr`, `std/dhcpv4_hdr`, `std/esp_hdr`, `std/eth_hdr`, `std/geneve_hdr`, `std/gre_hdr`, `std/grpc_length_prefix`
- **Manifest follow-up noted (untouched in this arena batch):** `std/amqp_frame_hdr` (line 199) and `std/grpc_frame_hdr` (line 201) currently list `-` deps in `std/manifest.tsv`.

## Batch 851..860 Receipts

| Task | Tag | a | b | Expected | Actual | Det | Zero-libc | ELF Bytes | SHA256-16 |
|---|---|---|---|---:|---:|---|---|---:|---|
| `851_char_class_ah_hdr_v2_combo` | `CCAHDR` | 65 | 4 | 93 | 93 | true | true | 4723 | `c6c2087215cd62e2` |
| `852_crc32_amqp_hdr_v2_combo` | `CRCAMP` | 1024 | 16 | 1140 | 1140 | true | true | 4675 | `8148cc11b2136206` |
| `853_zigzag_arp_hdr_v2_combo` | `ZZARP` | 5 | 3 | 44 | 44 | true | true | 3939 | `110d3efb0bf6d947` |
| `854_utf16_bgp_hdr_v2_combo` | `U16BGP` | 64 | 19 | 2149 | 2149 | true | true | 4131 | `667a4b86a8b22a68` |
| `855_sha1_hmac_coap_v2_combo` | `SHACOA` | 64 | 12 | 306 | 306 | true | true | 4019 | `89933b789f568246` |
| `856_totp_dhcpv4_v2_combo` | `TOTPDH` | 6 | 240 | 526 | 526 | true | true | 4163 | `13d6d37a7cf3b3aa` |
| `857_esp_eth_hdr_v2_combo` | `ESPETH` | 16 | 1500 | 1530 | 1530 | true | true | 4083 | `593a304469573d17` |
| `858_geneve_gre_hdr_v2_combo` | `GENGRE` | 2 | 20 | 44 | 44 | true | true | 5171 | `3c8193d64d04cf48` |
| `859_grpc_crc32_cc_v2_combo` | `GRPCCC` | 5 | 55 | 65 | 65 | true | true | 2499 | `9054f5196e283345` |
| `860_zero_use_quad_v2_combo` | `ZUQUAD` | 12 | 32 | 106 | 106 | true | true | 3603 | `feba577aea5394a3` |

Receipts TSV: `benchmarks/agentic-arena/arena860_receipts.tsv`.
