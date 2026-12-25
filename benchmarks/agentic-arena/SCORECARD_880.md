# GS Agentic Arena v2 — Scorecard (880 Tasks)

- **Batch:** `871..880` (10 deterministic zero-libc cross-module pure-GS tasks)
- **Total tasks (`tasks-v2.tsv`):** `880`
- **Build path:** `./scripts/gs-build.sh <task.gs> <out.elf> --regions 0 --scalars 2 --scalar-result` (direct, zero workaround flags or extra imports)
- **Verification:** `ARENA880_GS_BUILD_VERIFY=PASS 10/10` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`)
- **Regression:** `STDLIB_SUITE_DEFAULT 1622/1622` (`RC=0`)
- **Modules exercised (10):** `std/asn1_der`, `std/asn1_tlv_scan`, `std/bencode_scan`, `std/cidr_v6_match`, `std/cli`, `std/csv_field_scan`, `std/dns_hdr_flags`, `std/ed25519_sig_layout`, `std/elf64_shdr`, `std/frame-envelope`.

## Batch 871..880 Receipts

| Task | Tag | a | b | Expected | Actual | Det | Zero-libc | ELF Bytes | SHA256-16 |
|---|---|---|---|---:|---:|---|---|---:|---|
| `871_asn1_der_tlv_v2_combo` | `ASNDTL` | 48 | 16 | 64 | 64 | true | true | 3987 | `d59af3c0990bb4da` |
| `872_bencode_csv_scan_v2_combo` | `BCCSVS` | 8 | 1024 | 1032 | 1032 | true | true | 4307 | `214d58a9ad1d52a1` |
| `873_cidr_v6_dns_flags_v2_combo` | `C6DNSF` | 64 | 12 | 76 | 76 | true | true | 5315 | `100e37d994b60729` |
| `874_cli_ed25519_v2_combo` | `CLIED2` | 32 | 64 | 112 | 112 | true | true | 4803 | `366ad4da97bb4d57` |
| `875_elf64_shdr_fenv_v2_combo` | `ESHENV` | 4096 | 64 | 4161 | 4161 | true | true | 4147 | `3c64ea5502406730` |
| `876_asn1_der_cli_v2_combo` | `ASNCLI` | 4 | 128 | 133 | 133 | true | true | 2563 | `3c6bec244b881b49` |
| `877_bencode_cidr6_v2_combo` | `BCMC6` | 128 | 32 | 160 | 160 | true | true | 3715 | `5f25d35486faa607` |
| `878_csv_dns_flags_v2_combo` | `CSVDNS` | 5 | 256 | 261 | 261 | true | true | 4163 | `5fcec11ca5e9fc73` |
| `879_ed25519_shdr_v2_combo` | `EDSHDR` | 32 | 64 | 112 | 112 | true | true | 4387 | `b2b5e02d2f370548` |
| `880_p1_ten_mod_quad_v2_combo` | `P1Q880` | 16 | 24 | 57 | 57 | true | true | 7475 | `78b297b9edf41f62` |

Receipts TSV: `benchmarks/agentic-arena/arena880_receipts.tsv`.
