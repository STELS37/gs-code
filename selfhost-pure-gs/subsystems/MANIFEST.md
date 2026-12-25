# Pure-GS Large Subsystems Matrix (`src/selfhost/*.gs` -> Standalone Zero-Libc ELF64)

Compiled with `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, zero libc, zero Node, zero Python).

## Verified & Landed

| Subsystem | Source | ELF64 Size | SHA-256 | Status |
|---|---|---:|---|---|
| `search-kernel` | `src/selfhost/search.gs` (`35,261 B`, 69 fns) | `68,016 B` | `2da8a729515eaffe4e48c5050d78a208a9118ddf5bc05b6c2b2a6a5ae84e1f9f` | **VERIFIED** (`24/24` WASM parity, `DET=true`, `p50=2.18ms`) |
| `png` | `src/stdlib/{compression,png,png-decode}.gs` (`128,436 B` gap block, 6 ELF64 cores) | `346,852 B` (6 ELFs) | `png_encode`: `ace1f7ef3984cb56...` (see `png/SHA256SUMS`) | **VERIFIED** (6/6 round-trip bit-exact, zlib+CRC32+neg guards, `enc_avg=0.7ms`, `dec_avg=6.1ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `x86-codegen` | `src/selfhost/x86-codegen.gs` (`19,780 B`, 74 fns) | `59,158 B` | `a1d965e31691b933dd4ace5fd1148b39270aeec1ca0f569d77c9e0eb5ac0d4c9` | **VERIFIED** (`16/16` parity, `happy=14`, `p50=3.63ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `x86-control` | `x86-codegen.gs` + `x86-control.gs` (`30,384 B`, 110 fns) | `94,037 B` | `2d274ca9b0bc6178354eb8c64c7931f1e2daac1ca297129ba63c7e1a34dfb1e0` | **VERIFIED** (`10/10` parity, `happy=8`, `p50=3.38ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) |
| `source-link` | `source-link.gs` (`frontend_link_total` 25-fn closure, `2,442 B`) | `5,511 B` | `9af9798366b89671a171392cbb3ad6c2fd8eaa1536b5af291f76602305274bc2` | **VERIFIED** (`24/24` parity, `p50=2.85ms`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`; full 588-fn bundle still hits `ERR S1`) |

## Packaged Deterministically (Negative Guards Verified; Full Happy-Path KAT Parity Open)

| Subsystem | Source | ELF64 Size | SHA-256 | Note |
|---|---|---:|---|---|
| `mlkem-protocol` | `{keccak,pq-packed,mlkem-polynomial,mlkem-protocol}.gs` (`29,985 B`, 150 fns) | `103,368 B` | `f31acf23818ff3147a59c0468750e0420de03c4e294b66ed7285fe45577e9f81` | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, neg guards `rc=0` (`p50=3.30ms`); WASM KAT **12/12 PASS** (`1.1–3.4ms`); ELF64 seeded keygen/encap/decap **BLOCKED (0/3)** on `gs_launcher_p2.elf` `iterate(pq_tail)` `rc=3` trap |
| `mldsa-protocol` | `{keccak,pq-packed,mldsa-polynomial,mldsa-protocol}.gs` (`38,380 B`, 204 fns) | `129,935 B` | `465660e5bb7c4de15949ba55f1e9330222dbf9d9b9cc021d3a51904f2f4f44f1` | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, neg guards `rc=0` (`p50=3.98ms`); WASM KAT **12/12 PASS** (`3.1–10.0ms`); ELF64 seeded keygen/sign/verify **BLOCKED (0/3)** on shared `iterate(pq_tail)` `rc=3` trap |

## Compiled Deterministically (Pending Harness / Entrypoint Selection)

| Subsystem | Source | ELF64 Size | SHA-256 | Note |
|---|---|---:|---|---|
| `storage-tree` | `src/selfhost/storage-tree.gs` (`9,631 B`, 59 fns) | `14,730 B` | `30ad3cd8e60b6d7e2ae1b856649bbb796f42aba2db66cacd114e45d5109fb2f0` | `DET=true`, `interp=0`, `dyn=0`, `needed=0` (`avl_region`) |
| `row-page` | `src/selfhost/row-page.gs` (`25,560 B`, 94 fns) | `12,208 B` | `48922d5b72ef4fcb6524603025e17ff4468f37b8933ebfca9cde4b70e2ea73b2` | `DET=true`, `interp=0`, `dyn=0`, `needed=0` (`row_span_directory_lookup`) |
| `unicode` | `src/selfhost/unicode.gs` (`35,104 B`, 40 fns) | `4,704 B` | `651a909ef4eb4963d66e765e6c26a53ef68d7014672c42ac556f634d2d9faa39` | `DET=true`, `interp=0`, `dyn=0`, `needed=0` (`unicode_identifier_key` returns `text`) |
| `unicode-nfc` | `src/selfhost/unicode-nfc.gs` (`143,255 B`, 90 fns) | `799,920 B` | `ad92946ef8a20e9b99b0480c4f5bfdf5ef4c85838edc91ecc6001e7105d3090b` | `DET=true`, `interp=0`, `dyn=0`, `needed=0` (`unicode_nfc` uses dynamic `ints_concat`) |
| `symbols` | `module-index.gs` + `symbols.gs` (`11,885 B`, 41 fns) | `1,764 B` | `1ff1c6a82dd942accaee95cc45a4a6e840f0cfaaa3271073583790d2c96def83` | `DET=true`; `--ordinal -1` selected `si_output_words(n:int)->int` |
| `x86-crypto` | `src/selfhost/x86-crypto.gs` (`20,539 B`, 55 fns) | `1,748 B` | `6324b536d6b6ea896edd53aede729c25e239c574b29dd8c69dd02dd455baac20` | `DET=true`; `--ordinal -1` selected `crypto_internal_return()->ints` |

## Remaining S1/S2 Compiler Chain Limits

| Subsystem | Stage | Exact Diagnostic |
|---|---|---|
| `source-arithmetic` | S1 | `status=0 w2=33329`; first fail at `fn sa_scalar_type` (complex contract/body limit) |
| `source-link` (full 8-file bundle) | S1 | `ERR S1` above `470` fns / `148,396 B` (`k=115` PASS, `k=116` FAIL; `frontend_link_total` 25-fn closure compiles & passes `24/24`). Stage 1 caps in `selfhost-pure-gs/src/source-inventory-builder.gs`: `ib_row_alloc` / `ib_emit_call_ext` (`oc+11>315000`, `nr>=4096`), `ib_finish` (`tr>28200`, `oc+pl>340000`, `pl>32768`, `qc<=1024`), `ib_tok` (`tc>=176000`). |
