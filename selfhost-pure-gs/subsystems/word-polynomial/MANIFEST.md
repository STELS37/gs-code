# Subsystem: `word-polynomial` (Gap Matrix Block #16)

Standalone zero-libc x86-64 ELF64 binaries covering all 6 compute entrypoints of `src/generated/native-word-polynomial.mjs` (`6,937 B`, `semanticHash=c1658baaa9d7e5b847fb0ffe95568ac7058109c78b36728b30d53aac48d93152`), built from `src/selfhost/word-polynomial.gs` (`4,351 B`) with a subsystem-local signed-`i32` wrap (`wp_i32`/`wp_set`/`wp_get`) in `/tmp/gs-word-polynomial-build/word-polynomial-i32wrap.gs` via `selfhost-pure-gs/bin/gs_launcher_p2.elf` (`env -i PATH=""`). Zero edits to `src/selfhost/word-polynomial.gs`.

(The remaining 3 WASM exports are trivial 0-arg constants: `wp_dimension=34`, `wp_workspace_words=172`, `wp_status_word=170`.)

## Binaries (`native-linux-regions-v1` wire ABI)

| Binary | Entrypoint | Ordinal | Regions | Scalars | Return | Geo | Size (B) | SHA-256 |
|---|---|---:|---:|---:|---|---|---:|---|
| `bin/wp_value.elf` | `wp_value` | 15 | 1 | 1 | `i64le` | `256,0,0` | 2,797 | `1bb4f816e108cb4f76ac766709afd121f7575d295269f78c36abaed333a00acc` |
| `bin/wp_canonical.elf` | `wp_canonical` | 27 | 1 | 0 | region | `256,0,0` | 7,962 | `54608c403b5d07c263cf796a0b4e899045d9b2999c1b66f73913a3ff7d05e213` |
| `bin/wp_compose.elf` | `wp_compose` | 30 | 1 | 0 | region | `256,0,0` | 8,616 | `071c0840afbdb3fbe1696b2926690d88b0592171cdf7c8d7cf8da8c2b2544526` |
| `bin/wp_power.elf` | `wp_power` | 33 | 1 | 1 | region | `256,0,0` | 10,147 | `135a071fbf4d4f294ac1820116945bbc42b0173cd7432980d7ab41a05cebc134` |
| `bin/wp_apply.elf` | `wp_apply` | 35 | 1 | 0 | region | `256,0,0` | 3,733 | `c342ef42ba6cfd6dbd1eda55eb577c25e8caf354fad2296ea5e0faa1857d7a20` |
| `bin/wp_transform.elf` | `wp_transform` | 37 | 1 | 1 | region | `256,0,0` | 11,090 | `5636acba8dd06c6896ee72d432588114019124f25d1ed4452e588ce9b434a3ae` |

Total: **6 ELFs, 44,345 B**. All verified `INTERP=0 DYN_SEC=0 NEEDED=0`, `DET=true`, `SHA256SUMS 6/6 OK`.

## Verification Summary

- Differential WASM parity (`src/generated/native-word-polynomial.mjs`, full unsigned `u32` coefficients & outputs):
  - `wp_value` (`0xdee4b348`)
  - `wp_canonical_permP` (`c0=0x3039 c1=0x5 status=0`)
  - `wp_compose_PQ` (`c0=0x8000303e c1=0x27 status=1`)
  - `wp_power_P5` (`c0=0x9a2d7665 c1=0xca04e1ed status=1`)
  - `wp_apply_data` (`c0=0x3039 c1=0x5 status=1`)
  - `wp_transform_P7` (`c0=0x21027ecf c1=0xdab9ec31 status=1`)
- Negative wire checks (`wp_transform.elf`): `empty` (`rc=2`), `short_hdr` (`rc=2`), `trunc_payload` (`rc=2`), `neg_len_huge` (`rc=3`)
- `ALL_PASS=10`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
