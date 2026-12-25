# GS Agentic Arena v2 — Scorecard (900 Tasks Milestone)

- **Batch:** `891..900` (10 deterministic zero-libc cross-module pure-GS tasks)
- **Total tasks (`tasks-v2.tsv`):** `900`
- **Legacy `std/` migration (S1-native pure GS):**
  - Converted `std/crc8.gs`, `std/crc16_ccitt.gs`, and `std/dns_wire.gs` from legacy `#`/`use "std/math"` syntax to S1-native `//`/`-> int` syntax.
  - Refreshed `std/SHA256SUMS` (`STD_SHA256SUMS_OK`).
  - Updated `std/manifest.tsv`: `std/dns_rr_parse` deps `std/dns_wire` → `std/dns_wire,std/hdr_status`; `std/crc8`, `std/crc16_ccitt`, `std/dns_wire` deps `std/math` → `-`.
- **Build path:** `./scripts/gs-build.sh <task.gs> <out.elf> --regions 0 --scalars 2 --scalar-result` (direct, zero workaround flags or extra imports)
- **Verification:** `ARENA900_GS_BUILD_VERIFY=PASS 10/10` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, binary `<QQ`/`<q`)
- **Regression:** `STDLIB_SUITE_DEFAULT 1622/1622` (`RC=0`)
- **Modules exercised (11):** `std/crc8` (migrated), `std/crc16_ccitt` (migrated), `std/dns_wire` (migrated), `std/dns_rr_parse` (previously 0-use), `std/ipv4_hdr`, `std/json_rpc2_hdr`, `std/kafka_api_hdr`, `std/l2tp_hdr`, `std/ldap_ber_hdr`, `std/lz4`, `std/mpls_label`.

## Batch 891..900 Receipts

| Task | Tag | a | b | Expected | Actual | Det | Zero-libc | ELF Bytes | SHA256-16 |
|---|---|---|---|---:|---:|---|---|---:|---|
| `891_crc8_crc16_v2_combo` | `CRC816` | 244 | 10673 | 4375 | 4375 | true | true | 2435 | `e4cda343f842c199` |
| `892_dns_wire_rr_v2_combo` | `DNSWRR` | 12 | 32 | 16 | 16 | true | true | 4099 | `a3ee805144b9e6f5` |
| `893_ipv4_jrpc2_v2_combo` | `IP4JRP` | 69 | 64 | 84 | 84 | true | true | 3955 | `86e0adc26b7a5aea` |
| `894_kafka_l2tp_v2_combo` | `KAFL2T` | 16 | 2 | 22 | 22 | true | true | 3603 | `518a588174432fc6` |
| `895_ldap_lz4_v2_combo` | `LDPLZ4` | 48 | 32 | 37 | 37 | true | true | 2883 | `37ebf444840987d0` |
| `896_mpls_crc8_v2_combo` | `MPLSC8` | 65600 | 16 | 81 | 81 | true | true | 2739 | `044a8fb3351863f7` |
| `897_crc16_dns_rr_v2_combo` | `C16DRR` | 64 | 16 | 81 | 81 | true | true | 3395 | `391665ab33093349` |
| `898_ipv4_l2tp_mpls_v2_combo` | `I4LMPL` | 69 | 16386 | 28 | 28 | true | true | 3507 | `2736e4b268ea4467` |
| `899_jrpc2_kafka_ldap_v2_combo` | `J2KLDP` | 32 | 64 | 96 | 96 | true | true | 3715 | `a48009f932e3427e` |
| `900_milestone_quad_v2_combo` | `MS900Q` | 64 | 128 | 200 | 200 | true | true | 4195 | `11458d43f677d901` |

Receipts TSV: `benchmarks/agentic-arena/arena900_receipts.tsv`.
