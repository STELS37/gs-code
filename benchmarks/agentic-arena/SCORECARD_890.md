# GS Agentic Arena v2 — Scorecard (890 Tasks)

- **Batch:** `881..890` (10 deterministic zero-libc cross-module pure-GS tasks)
- **Total tasks (`tasks-v2.tsv`):** `890`
- **Build path:** `./scripts/gs-build.sh <task.gs> <out.elf> --regions 0 --scalars 2 --scalar-result` (direct, zero workaround flags or extra imports)
- **Verification:** `ARENA890_GS_BUILD_VERIFY=PASS 10/10` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`)
- **Regression:** `STDLIB_SUITE_DEFAULT 1622/1622` (`RC=0`)
- **Modules exercised (10):** `std/protobuf_wire` (previously 0-use), `std/gtpv1_hdr`, `std/gzip_hdr_parse`, `std/hmac_tag_cmp`, `std/http`, `std/icmpv4_hdr`, `std/icmpv6_header`, `std/igmp_hdr`, `std/ikev2_hdr`, `std/imap_tag_parse`.

## Batch 881..890 Receipts

| Task | Tag | a | b | Expected | Actual | Det | Zero-libc | ELF Bytes | SHA256-16 |
|---|---|---|---|---:|---:|---|---|---:|---|
| `881_pb_wire_gtpv1_v2_combo` | `PBWGTV` | 3 | 48 | 34 | 34 | true | true | 4643 | `ad76d00310f6f615` |
| `882_gzip_hmac_cmp_v2_combo` | `GZHMAC` | 32 | 7 | 44 | 44 | true | true | 2803 | `a064520997f4a11e` |
| `883_http_icmpv4_v2_combo` | `HTIC4` | 65 | 64 | 130 | 130 | true | true | 3395 | `5adcbe7caaecab66` |
| `884_icmpv6_igmp_v2_combo` | `IC6IGM` | 135 | 24 | 1306 | 1306 | true | true | 4595 | `7f4dbe40197dab48` |
| `885_ikev2_imap_tag_v2_combo` | `IKEIMP` | 34 | 64 | 93 | 93 | true | true | 4003 | `921997574abcf2d0` |
| `886_pb_varint_http_v2_combo` | `PBVHTP` | 100 | 40 | 121 | 121 | true | true | 3571 | `bd5be846791ebb24` |
| `887_gtpv1_igmp_icmp4_v2_combo` | `GTIG4` | 51 | 16 | 29 | 29 | true | true | 5043 | `d595df4a95668372` |
| `888_gzip_ikev2_icmp6_v2_combo` | `GZIK6` | 37 | 64 | 102 | 102 | true | true | 4147 | `38205d074af7a210` |
| `889_hmac_imap_http_v2_combo` | `HMIMH` | 64 | 80 | 178 | 178 | true | true | 3875 | `bfec9a0e7ca4e101` |
| `890_p1_ten_mod_quad_v2_combo` | `P1Q890` | 4 | 48 | 117 | 117 | true | true | 6851 | `12ad1bd07a856c9a` |

Receipts TSV: `benchmarks/agentic-arena/arena890_receipts.tsv`.
