# GS Agentic Arena v2 — Scorecard (870 Tasks)

- **Batch:** `861..870` (10 deterministic zero-libc cross-module pure-GS tasks)
- **Total tasks (`tasks-v2.tsv`):** `870`
- **Manifest fix (`std/manifest.tsv`):**
  - Line 199: `std/amqp_frame_hdr` deps `-` → `std/hdr_status`
  - Line 201: `std/grpc_frame_hdr` deps `-` → `std/grpc_length_prefix`
- **Build path:** `./scripts/gs-build.sh <task.gs> <out.elf> --regions 0 --scalars 2 --scalar-result` (direct, zero workaround flags or extra imports)
- **Verification:** `ARENA870_GS_BUILD_VERIFY=PASS 10/10` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`)
- **Regression:** `STDLIB_SUITE_DEFAULT 1622/1622` (`RC=0`)
- **Modules exercised (10):** `std/amqp_frame_hdr`, `std/grpc_frame_hdr`, `std/base64-url`, `std/binary`, `std/bloom`, `std/cbor`, `std/datetime`, `std/dns`, `std/durable-queue`, `std/elf`.

## Batch 861..870 Receipts

| Task | Tag | a | b | Expected | Actual | Det | Zero-libc | ELF Bytes | SHA256-16 |
|---|---|---|---|---:|---:|---|---|---:|---|
| `861_amqp_hdr_base64_v2_combo` | `AMQB64` | 16 | 12 | 241 | 241 | true | true | 4531 | `fe4763052af2b322` |
| `862_grpc_hdr_binary_v2_combo` | `GRPBIN` | 100 | 70000 | 123 | 123 | true | true | 2739 | `7f2bb63ee437d3e0` |
| `863_bloom_cbor_v2_combo` | `BLMCBR` | 256 | 4 | 63 | 63 | true | true | 4035 | `1b42982a926481e1` |
| `864_datetime_dns_v2_combo` | `DTDNS` | 2024 | 64 | 3839 | 3839 | true | true | 3123 | `ad0f1e1750866d3c` |
| `865_durable_queue_elf_v2_combo` | `DQELF` | 128 | 2048 | 3704 | 3704 | true | true | 2675 | `736627606c8b9806` |
| `866_binary_phys_b64_v2_combo` | `BINB64` | 10 | 18 | 65696 | 65696 | true | true | 3075 | `096cda5a091369e6` |
| `867_amqp_grpc_dual_v2_combo` | `AGDUAL` | 32 | 5 | 250 | 250 | true | true | 3827 | `b562549159fa539a` |
| `868_bloom_dt_leap_v2_combo` | `BLMDTL` | 512 | 2028 | 88492 | 88492 | true | true | 2771 | `90893da51426a5d6` |
| `869_cbor_dns_dq_v2_combo` | `CBDDQ` | 96 | 244 | 742 | 742 | true | true | 2595 | `e7d540814758c335` |
| `870_manifest_quad_v2_combo` | `MNFQ87` | 200 | 100 | 677 | 677 | true | true | 5331 | `ffcdd8d0f78f812f` |

Receipts TSV: `benchmarks/agentic-arena/arena870_receipts.tsv`.
