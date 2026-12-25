# GS Agentic Arena v2 — Scorecard (850 Tasks)

- **Batch:** `841..850` (10 deterministic zero-libc cross-module pure-GS tasks)
- **Total tasks (`tasks-v2.tsv`):** `850`
- **Build path:** `./scripts/gs-build.sh <task.gs> <out.elf> --regions 0 --scalars 2 --scalar-result` (direct, zero workaround flags)
- **Verification:** `ARENA850_GS_BUILD_VERIFY=PASS 10/10` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`)
- **Zero-use `std/` modules newly covered (14):**
  - `std/aes-gcm`, `std/row-page`, `std/ordered-page`, `std/storage-ownership`
  - `std/storage-rotate`, `std/storage-tree`, `std/elf-http`, `std/elf-stream`
  - `std/elf-websocket`, `std/net-address`, `std/http-response`, `std/http-server`
  - `std/json-integer`, `std/json-query`

## Batch 841..850 Receipts

| Task | Tag | a | b | Expected | Actual | Det | Zero-libc | ELF Bytes | SHA256-16 |
|---|---|---|---|---:|---:|---|---|---:|---|
| `841_aes_gcm_row_page_v2_combo` | `GCMROW` | 100 | 257 | 139 | 139 | true | true | 2659 | `544e7bfd8c9fbdc3` |
| `842_ordered_page_sown_v2_combo` | `ORDSOW` | 10 | 4 | 144 | 144 | true | true | 2515 | `82b07f34084390db` |
| `843_srot_avl_tree_v2_combo` | `SROTAV` | 3 | 8 | 184 | 184 | true | true | 2739 | `a37c1880481797e9` |
| `844_elf_http_stream_v2_combo` | `ELFHST` | 256 | 4 | 25096 | 25096 | true | true | 2611 | `42294141330e7b95` |
| `845_elf_ws_net_addr_v2_combo` | `WSNETA` | 192 | 443 | 685 | 685 | true | true | 2931 | `d16fb8aed7173491` |
| `846_http_resp_srv_v2_combo` | `HRPSRV` | 201 | 17 | 546 | 546 | true | true | 3107 | `22305bb412256cb0` |
| `847_jint_jquery_v2_combo` | `JINTJQ` | 18 | 12 | 83 | 83 | true | true | 3139 | `271b3fad7764ec83` |
| `848_aes_gcm_elf_ws_v2_combo` | `GCMWSF` | 512 | 64 | 770 | 770 | true | true | 2387 | `9f596be23b470055` |
| `849_storage_row_ord_v2_combo` | `STGORD` | 300 | 5 | 145 | 145 | true | true | 2771 | `62993e9062eb7c72` |
| `850_net_http_json_quad_v2_combo` | `NHJQUA` | 204 | 16 | 12508 | 12508 | true | true | 3571 | `eb17f58bfbdcb21d` |

Receipts TSV: `benchmarks/agentic-arena/arena850_receipts.tsv`.
