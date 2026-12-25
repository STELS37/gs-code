# Index Search Subsystem — Standalone Zero-Libc ELF64 Binary

Covers the single WASM entry point of gap matrix block **#20 `src/generated/native-index-search.mjs`** (`4,575 B`, `semanticHash=0f512165ccbfc388131e80342190e2af7918e0b459d40df76758d64b1e7e62a9`), compiled from unmodified `src/selfhost/index-search.gs` via `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""` (`--geo 64,64,0 --region-result`).

## Binary (`10,655 B` total)

| Binary | Ordinal | Signature | Size | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `index_lookup_batch.elf` | `8` | `--regions 2 --scalars 2 --region-result` | `10,655 B` | `084353b740096f203fa7ef49c02284c4e3d8dc5b7beb60abb3c4b7929c8910b1` |

## Verification

- Determinism: `DET=true` (double-build byte-for-byte `cmp`).
- Zero-libc static ELF64: `INTERP=0 DYN_SEC=0 NEEDED=0`.
- Differential WASM parity against `src/generated/native-index-search.mjs` (`index_lookup_batch$word`): `7/7 PASS` (hit first/middle/last row, miss, single-row window hit & miss, batch of 4 mixed queries, OOB `stride=8` & `count=0` guards).
- Fail-closed negative wire checks: `4/4 PASS` (`empty` `rc=2`, `short_hdr` `rc=2`, `trunc_payload` `rc=2`, `neg_len_huge` `rc=3`).
- Total: `ALL_PASS=11`, `SHA256SUMS 1/1 OK`.
