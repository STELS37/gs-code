# GS Agentic Arena v2 — Scorecard (910 Tasks)

- **Batch:** `901..910` (10 deterministic zero-libc cross-module pure-GS tasks)
- **Total tasks (`tasks-v2.tsv`):** `910`
- **Legacy `std/` closure (S1-native pure GS):**
  - Migrated all 6 remaining legacy modules from `#`/`use "std/math"` syntax to S1-native `//`/`-> int` syntax: `std/base32_crockford.gs`, `std/base58.gs`, `std/base85.gs`, `std/blake2b.gs`, `std/blake2s.gs`, `std/dotenv_strict.gs`.
  - Refreshed `std/SHA256SUMS` (`STD_SHA256SUMS_OK`).
  - Updated `std/manifest.tsv` deps (`std/math` → `-` for all 6 migrated modules).
- **Build path:** `./scripts/gs-build.sh <task.gs> <out.elf> --regions 0 --scalars 2 --scalar-result` (direct, zero workaround flags or extra imports)
- **Verification:** `ARENA910_GS_BUILD_VERIFY=PASS 10/10` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, binary `<QQ`/`<q`)
- **Regression:** `STDLIB_SUITE_DEFAULT 1622/1622` (`RC=0`)
- **Modules exercised (10):** `std/base32_crockford`, `std/base58`, `std/base85`, `std/blake2b`, `std/blake2s`, `std/dotenv_strict`, `std/mqtt_fixed_hdr`, `std/msgpack`, `std/netlink_hdr`, `std/nfs_rpc_hdr`.

## Batch 901..910 Receipts

| Task | Tag | a | b | Expected | Actual | Det | Zero-libc | ELF Bytes | SHA256-16 |
|---|---|---|---|---:|---:|---|---|---:|---|
| `901_b32c_b58_v2_combo` | `B32B58` | 65 | 10 | 28 | 28 | true | true | 5107 | `fc8f06ef47470ff1` |
| `902_b85_dotenv_v2_combo` | `B85ENV` | 65 | 33 | 69 | 69 | true | true | 3267 | `db5c7163fc2182f3` |
| `903_blake2b_blake2s_v2_combo` | `BL2BS` | 64 | 32 | 256 | 256 | true | true | 3827 | `d2df5f428a1fcffc` |
| `904_mqtt_msgpack_v2_combo` | `MQTMPK` | 16 | 160 | 178 | 178 | true | true | 3587 | `13daca9b88a54e05` |
| `905_netlink_nfs_rpc_v2_combo` | `NLNFS` | 20 | 24 | 64 | 64 | true | true | 3587 | `f602af06eaa07823` |
| `906_b32c_blake2b_v2_combo` | `B32B2B` | 79 | 64 | 116 | 116 | true | true | 4899 | `75d370a655bbfadf` |
| `907_b58_blake2s_v2_combo` | `B58B2S` | 100 | 32 | 113 | 113 | true | true | 2627 | `b4a51f68ef5db838` |
| `908_b85_mqtt_v2_combo` | `B85MQT` | 122 | 32 | 156 | 156 | true | true | 3683 | `f253e3f374bdf2fa` |
| `909_dotenv_msgpack_v2_combo` | `ENVMPK` | 95 | 144 | 243 | 243 | true | true | 2963 | `a86bda96672eaa5e` |
| `910_closure_quad_v2_combo` | `CL910Q` | 32 | 64 | 162 | 162 | true | true | 6019 | `08c0d645d71980dc` |

Receipts TSV: `benchmarks/agentic-arena/arena910_receipts.tsv`.
