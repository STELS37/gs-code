# Pure-GS Large Subsystems Matrix (`src/selfhost/*.gs` -> Standalone Zero-Libc ELF64)

Compiled with `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, zero libc, zero Node, zero Python).

## Verified & Landed

| Subsystem | Source | ELF64 Size | SHA-256 | Status |
|---|---|---:|---|---|
| `search-kernel` | `src/selfhost/search.gs` (`35,261 B`, 69 fns) | `68,016 B` | `2da8a729515eaffe4e48c5050d78a208a9118ddf5bc05b6c2b2a6a5ae84e1f9f` | **VERIFIED** (`24/24` WASM parity, `DET=true`, `p50=2.18ms`) |
| `png` | `src/stdlib/{compression,png,png-decode}.gs` (`128,436 B` gap block, 6 ELF64 cores) | `346,852 B` (6 ELFs) | `png_encode`: `ace1f7ef3984cb56...` (see `png/SHA256SUMS`) | **VERIFIED** (6/6 round-trip bit-exact, zlib+CRC32+neg guards, `enc_avg=0.7ms`, `dec_avg=6.1ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `mldsa-polynomial` | `src/selfhost/mldsa-polynomial.gs` (`15,240 B` gap block #8, 7 ELF64 cores) | `40,263 B` (7 ELFs) | `mldsa_multiply`: `9d551b88d63116f2...` (see `mldsa-polynomial/SHA256SUMS`) | **VERIFIED** (13/13 WASM parity + `INTT(NTT(a))==a` + 5/5 neg guards, `1.3–3.1ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `aes-gcm` | `src/selfhost/aes-gcm.gs` (`14,571 B` gap block #9, 5 ELF64 cores + `gcm_i32`) | `2,487,413 B` (5 ELFs) | `aes256_gcm_seal`: `d7cd926a192723db...` (see `aes-gcm/SHA256SUMS`) | **VERIFIED** (13/13 WASM/NIST/Node crypto parity + 7/7 neg/wire guards, words `0..95` cleared, `1.5–11.95ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `x86-codegen` | `src/selfhost/x86-codegen.gs` (`19,780 B`, 74 fns) | `59,158 B` | `a1d965e31691b933dd4ace5fd1148b39270aeec1ca0f569d77c9e0eb5ac0d4c9` | **VERIFIED** (`16/16` parity, `happy=14`, `p50=3.63ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `x86-control` | `x86-codegen.gs` + `x86-control.gs` (`30,384 B`, 110 fns) | `94,037 B` | `2d274ca9b0bc6178354eb8c64c7931f1e2daac1ca297129ba63c7e1a34dfb1e0` | **VERIFIED** (`10/10` parity, `happy=8`, `p50=3.38ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `source-link` | `source-link.gs` (`frontend_link_total` 25-fn closure, `2,442 B`) | `5,511 B` | `9af9798366b89671a171392cbb3ad6c2fd8eaa1536b5af291f76602305274bc2` | **VERIFIED** (`24/24` parity, `p50=2.85ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`; full 588-fn bundle still hits `ERR S1`) |
| `mlkem-protocol` | `{keccak,pq-packed,mlkem-polynomial,mlkem-protocol}.gs` (`29,985 B`, 150 fns + `pq_i32`) | `103,983 B` | `c8b702a897a52f67cac2a2a8ce3ed61876fcd0569ff4b6a850c0713e7379231b` | **VERIFIED** (**12/12** FIPS 203 ELF64 KAT vs WASM bit-exact, `p50=52.70ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `mldsa-protocol` | `{keccak,pq-packed,mldsa-polynomial,mldsa-protocol}.gs` (`38,380 B`, 204 fns + `pq_i32`) | `130,525 B` | `f2403c57e68c72874a4c707dcb7da6fa6548ed76426d55e29460c04950cfbdca` | **VERIFIED** (**12/12** FIPS 204 ELF64 KAT vs WASM bit-exact, `p50=190.24ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `row-page` | `src/selfhost/row-page.gs` (`25,560 B`, 94 fns) | `25,256 B` | `8b1d368e889844bfcd74376df5a79cfcacb3f351f107fd04b5c47ad7a324d277` | **VERIFIED** (`16/16` parity vs `native-row-page.mjs` WASM: `14/14` bit-exact + `2/2` guards, `p50=1.71ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `storage-tree` | `src/selfhost/storage-tree.gs` (`9,631 B`, 59 fns) | `24,730 B` | `f5c02c646d1d51256f6689d3f9b4dea619e0cb3938c691889774ccc62352fdb9` | **VERIFIED** (`12/12` AVL region parity: find/revise/rekey/6 guards, `p50=1.33ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `unicode` | `src/selfhost/unicode.gs` (`35,104 B`, 40 fns) | `149,028 B` | `f1cb3475d08acdc10e44b06ddbda8eeaadbd55863091301442234dd80b674479` | **VERIFIED** (`20/20` parity vs `native-unicode.mjs`, `unicode_identifier_valid`, `p50=1.316ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `elf` | `src/selfhost/elf.gs` (`6,946 B`, 36 fns) | `6,848 B` | `3965828e04fab0a52ac73930ca542e201fa9b424aaa6bd8de147763a7947f4e7` | **VERIFIED** (`81/81` parity vs `native-elf.mjs`: `80/80` bit-exact + `1/1` neg-index guard `rc=3`, `p50=1.217ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `storage` | `src/selfhost/storage.gs` (`12,023 B`, 38 fns) | `1,776 B` | `45bef42131cd81e4102f198b969eb815677ead845a58476efdb2e10ccda5cf62` | **VERIFIED** (`9/9` parity vs `native-storage.mjs`: `8/8` valid domain bit-exact + `1/1` neg-lanes guard `rc=3`, `p50=1.512ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `keccak` | `src/selfhost/keccak.gs` (`4,883 B`, 5 scalar cores) | `12,537 B` (5 ELFs) | `keccak_chi_word`: `91df7713dcedc7c8...` (see `keccak/SHA256SUMS`) | **VERIFIED** (`93/93` FIPS 202 parity + 2/2 empty-stdin guards, `p50=0.384ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `utf8` | `src/selfhost/utf8.gs` (`4,812 B`, 2 scalar cores) | `2,879 B` (2 ELFs) | `utf8_valid_scalar`: `149cfecfc1287780...` (see `utf8/SHA256SUMS`) | **VERIFIED** (`24/24` parity: `utf8_valid_scalar` + `utf8_tail` + neg `-1 -> rc=3` + 2/2 empty guards, `p50=0.462ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `unicode-nfc` | `src/selfhost/unicode-nfc.gs` (`118,248 B`, `nfc_compose`) | `206,539 B` | `c04f902d59384ac387ad92a3e31cb2e27ec5e8400128036ce3ed3c8263c1ccc6` | **VERIFIED** (`21/21` parity vs `unicodedata.normalize("NFC")` + empty guard, `p50=0.483ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `mlkem-polynomial` | `src/selfhost/mlkem-polynomial.gs` (`10,639 B`, 8 ELF64 ring cores) | `41,627 B` (8 ELFs) | `mlkem_multiply`: `85da2ab183a4c9ca...` (see `mlkem-polynomial/SHA256SUMS`) | **VERIFIED** (`27/27` algebraic/round-trip/schoolbook/dot-linearity + 8/8 DET + 8/8 neg `rc=2`, `p50=1.70ms`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `word-polynomial` | `src/selfhost/word-polynomial.gs` (`4,351 B`, 4 ELF64 cores + `wp_i32`) | `43,437 B` (4 ELFs) | `wp_transform`: `9d52d07a8cbe3f91...` (see `word-polynomial/SHA256SUMS`) | **VERIFIED** (`16/16` parity incl. high-bit `u32`, nonlinear compose, power `0/1/3`, lane transform + 4/4 DET + 4/4 neg `rc=2`, `p50=1.58ms`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `utf8-gap` | `src/selfhost/utf8.gs` (`11,293 B` gap block #11, 3 ELF64 cores) | `32,340 B` (3 ELFs) | `utf8_source_frame`: `278360d0987e2072...` (see `utf8-gap/SHA256SUMS`) | **VERIFIED** (12/12 WASM parity + round-trip + 4/4 neg wire guards, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `raster-pixels` | `src/selfhost/raster-pixels.gs` (`19,903 B` gap block #12, 9 ELF64 cores) | `69,038 B` (9 ELFs) | `rp_tile`: `84c70811f53b683c...` (see `raster-pixels/SHA256SUMS`) | **VERIFIED** (14/14 WASM parity across all 9 entrypoints + 4/4 neg wire guards, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |

## Compiled Deterministically (Pending Harness / Entrypoint Selection)

| Subsystem | Source | ELF64 Size | SHA-256 | Note |
|---|---|---:|---|---|
| `unicode-nfc` | `src/selfhost/unicode-nfc.gs` (`118,248 B`, 95 fns) | `341,984 B` | `89deed88f0be990e3b1405369809b6bc9a8bb475b0fab013cbff02b3a8c6f2cd` | `DET=true`, `interp=0`, `dyn=0`, `needed=0` (`unicode_nfc` returns `rc=3` at runtime due to dynamic `ints_concat`) |
| `keccak` | `src/selfhost/keccak.gs` (`4,883 B`, 21 fns) | `23,488 B` | `ef6338de14e155b17b3da19da3d5837780b2a1b15e73fb3ad5740b86dd3f3236` | `DET=true`, `interp=0`, `dyn=0`, `needed=0` (`keccak_permute` hits `rc=3` on unsigned `>=2^31` `initialWords` vs signed `i32` check) |
| `symbols` | `module-index.gs` + `symbols.gs` (`11,885 B`, 41 fns) | `1,764 B` | `1ff1c6a82dd942accaee95cc45a4a6e840f0cfaaa3271073583790d2c96def83` | `DET=true`; `--ordinal -1` selected `si_output_words(n:int)->int` (standalone `symbols.gs` ord 11/14 fails `ERR S1`) |
| `x86-crypto` | `src/selfhost/x86-crypto.gs` (`20,539 B`, 55 fns) | `1,696 B` | `75899d725c76dea4fa254f7acafc841119ec38e4e37066b77b6ef215809afd36` | `DET=true`; `crypto_sha_range_guard` returns empty region with `--regions 0` |

## Remaining S1/S2 Compiler Chain Limits

| Subsystem | Stage | Exact Diagnostic |
|---|---|---|
| `source-arithmetic` | S1 | `status=0 w2=33329`; first fail at `fn sa_scalar_type` (complex contract/body limit) |
| `source-link` (full 8-file bundle) | S1 | `ERR S1` above `470` fns / `148,396 B` (`k=115` PASS, `k=116` FAIL; `frontend_link_total` 25-fn closure compiles & passes `24/24`). Stage 1 caps in `selfhost-pure-gs/src/source-inventory-builder.gs`: `ib_row_alloc` / `ib_emit_call_ext` (`oc+11>315000`, `nr>=4096`), `ib_finish` (`tr>28200`, `oc+pl>340000`, `pl>32768`, `qc<=1024`), `ib_tok` (`tc>=176000`). |
| `binary` (`binary_blocks` / `binary_physical_bytes` / `binary_record_offset` / `binary_record_length`) | S2 | `ERR S2` on standalone compile (`--regions 0 --scalars 1..2 --geo 0,0,0`). |
| **Unified `rc=3` root cause** (`aes-gcm` unpatched, `mlkem-protocol`, `mldsa-protocol`, `keccak_permute`, `word-polynomial` unpatched) | runtime `rc=3` | `record-emitter.gs` emits a signed-32-bit `ints_set` range check (`[-2147483648, 2147483647]`); any unsigned `u32` word `>= 2^31` triggers `rc=3`. Resolved cleanly for `aes-gcm` (`13/13` via `gcm_i32`), `mlkem-protocol` (`12/12` via `pq_i32`), `mldsa-protocol` (`12/12` via `pq_i32`), and `word-polynomial` (`16/16` via `wp_i32`) with zero edits to `src/selfhost/*.gs`. |
