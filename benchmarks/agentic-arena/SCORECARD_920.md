# Agentic Arena v2 Scorecard — Batch 911..920 (`TOTAL_TASKS_V2=920`)

- **Task:** `GS-ARENA-EXPANSION-911-920-AND-STD-MATH-CLEANUP`
- **Verify:** `ARENA920_GS_BUILD_VERIFY=PASS 10/10` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, `C-FREEZE`, zero new `.c` files)
- **STDLIB regression:** `STDLIB_SUITE_DEFAULT 1622/1622`, `STD_SHA256SUMS_OK`
- **Migrated `std/` modules to S1-native (`use "std/math"` -> `-` in `std/manifest.tsv`):**
  - `std/fletcher32.gs`
  - `std/fnv1a.gs`
  - `std/hamming74.gs`
  - `std/json_patch.gs`
  - `std/luhn.gs`
  - `std/murmur3.gs`
- **Remaining `use "std/math"` modules in `std/` (6):** `quoted_printable.gs`, `siphash24.gs`, `tlv_ber.gs`, `ulid.gs`, `url_query.gs`, `xxhash64.gs`

## Batch 911..920 Receipts

| ID | Domain | a | b | Expected | Got | Det | Size (B) | SHA256 (16) | Interp/Dyn/Needed | Status |
|---|---|---:|---:|---:|---:|:---:|---:|---|:---:|:---:|
| `911_fletcher32_fnv1a_v2_combo` | `FLTFNV` | 64 | 128 | 65729 | 65729 | true | 2387 | `8e451281e4576613` | 0/0/0 | PASS |
| `912_hamming_luhn_v2_combo` | `HAMLHN` | 12 | 53 | 69 | 69 | true | 2739 | `3fe0b950abc3e616` | 0/0/0 | PASS |
| `913_jpatch_murmur3_v2_combo` | `JPMUR3` | 1 | 256 | 262 | 262 | true | 2851 | `fdada8119e7199b8` | 0/0/0 | PASS |
| `914_ntp_ospf_v2_combo` | `NTPOSP` | 48 | 24 | 144 | 144 | true | 4083 | `357814001371df2c` | 0/0/0 | PASS |
| `915_pcap_ntp_v2_combo` | `PCANTP` | 100 | 500 | 600 | 600 | true | 4995 | `67532c2f58af35fa` | 0/0/0 | PASS |
| `916_fletcher_hamming_v2_combo` | `FLTHAM` | 15 | 127 | 145 | 145 | true | 2531 | `344bb580f3b85f89` | 0/0/0 | PASS |
| `917_fnv1a_jpatch_v2_combo` | `FNVJPT` | 5 | 16 | 25 | 25 | true | 2643 | `b9361ffebca5eae3` | 0/0/0 | PASS |
| `918_luhn_ospf_v2_combo` | `LHNOSP` | 16 | 57 | 99 | 99 | true | 3395 | `c853941043cb1b17` | 0/0/0 | PASS |
| `919_murmur3_pcap_v2_combo` | `MURPCA` | 256 | 512 | 262401 | 262401 | true | 2899 | `f1361d656537ef19` | 0/0/0 | PASS |
| `920_math_clean_quad_v2_combo` | `MC920Q` | 32 | 64 | 100 | 100 | true | 2707 | `f7a9aac4b0bd6c4f` | 0/0/0 | PASS |
