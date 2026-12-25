# Pure-GS Large Subsystems Matrix (`src/selfhost/*.gs` -> Standalone Zero-Libc ELF64)

Compiled with `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, zero libc, zero Node, zero Python).

## Verified & Landed

| Subsystem | Source | ELF64 Size | SHA-256 | Status |
|---|---|---:|---|---|
| `search-kernel` | `src/selfhost/search.gs` (`35,261 B`, 69 fns) | `68,016 B` | `2da8a729515eaffe4e48c5050d78a208a9118ddf5bc05b6c2b2a6a5ae84e1f9f` | **VERIFIED** (`24/24` WASM parity, `DET=true`, `p50=2.18ms`) |

## Compiled Deterministically (Pending Harness / Entrypoint Selection)

| Subsystem | Source | ELF64 Size | SHA-256 | Note |
|---|---|---:|---|---|
| `storage-tree` | `src/selfhost/storage-tree.gs` (`9,631 B`, 59 fns) | `14,730 B` | `30ad3cd8e60b6d7e2ae1b856649bbb796f42aba2db66cacd114e45d5109fb2f0` | `DET=true`, `interp=0`, `dyn=0`, `needed=0` (`avl_region`) |
| `row-page` | `src/selfhost/row-page.gs` (`25,560 B`, 94 fns) | `12,208 B` | `48922d5b72ef4fcb6524603025e17ff4468f37b8933ebfca9cde4b70e2ea73b2` | `DET=true`, `interp=0`, `dyn=0`, `needed=0` (`row_span_directory_lookup`) |
| `unicode` | `src/selfhost/unicode.gs` (`35,104 B`, 40 fns) | `4,704 B` | `651a909ef4eb4963d66e765e6c26a53ef68d7014672c42ac556f634d2d9faa39` | `DET=true`, `interp=0`, `dyn=0`, `needed=0` (`unicode_identifier_key` returns `text`) |
| `unicode-nfc` | `src/selfhost/unicode-nfc.gs` (`143,255 B`, 90 fns) | `799,920 B` | `ad92946ef8a20e9b99b0480c4f5bfdf5ef4c85838edc91ecc6001e7105d3090b` | `DET=true`, `interp=0`, `dyn=0`, `needed=0` (`unicode_nfc` uses dynamic `ints_concat`) |
| `symbols` | `module-index.gs` + `symbols.gs` (`11,885 B`, 41 fns) | `1,764 B` | `1ff1c6a82dd942accaee95cc45a4a6e840f0cfaaa3271073583790d2c96def83` | `DET=true`; `--ordinal -1` selected `si_output_words(n:int)->int` |
| `x86-crypto` | `src/selfhost/x86-crypto.gs` (`20,539 B`, 55 fns) | `1,748 B` | `6324b536d6b6ea896edd53aede729c25e239c574b29dd8c69dd02dd455baac20` | `DET=true`; `--ordinal -1` selected `crypto_internal_return()->ints` |

## Blocked by Current S1/S2 Compiler Chain Limits (Root Causes Diagnosed)

| Subsystem | Stage | Exact Diagnostic |
|---|---|---|
| `x86-codegen` | S2 | `status=0 w2=18628 w3=68` (`max_ar=10`, fails regardless of `--geo`) |
| `x86-control` | S2 | `status=0 w2=30046 w3=101` (`max_ar=17`, fails regardless of `--geo`) |
| `mlkem-protocol` | S1 | `status=0 w2=8399`; `fn kem_g` fails standalone (`let m=iterate(pq_copy,8,s,1032,976) in m`) |
| `mldsa-protocol` | S1 | `status=0 w2=11078`; first fail at `fn dsa_key_finish` (`iterate(pq_copy,...)`) |
| `source-arithmetic` | S1 | `status=0 w2=33329`; first fail at `fn sa_scalar_type` (complex contract/body limit) |
| `source-link` | S1 | `status=0 w2=56215`; **hard S1 limit `FN_MAX=512`** (`512` dummy fns PASS, `513` FAIL; `source-link.gs` has `537` fns) |
