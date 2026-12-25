# Deterministic / Canonical CBOR & DAG-CBOR Pure-GS Gate

Standalone, deterministic, zero-libc Pure-GS subsystem implementing RFC 8949 §4.2.1 Core Deterministic Encoding and DAG-CBOR CID (tag 42) structural validation over major types 0–7.

All code follows strict single-use linear `s:ints` parameter threading (zero recursion, zero nested `iterate`, zero multi-use `let` bindings on `ints`) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md` and does not modify `std/`.

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/cbor-dag-pure-gs/cbor_dag_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cbor-dag-pure-gs/cbor_dag_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verified Artifacts

| File | Size | SHA-256 |
| --- | ---: | --- |
| `cbor_dag_pure_gs_gate.gs` | 23,800 B | `45a48aede56c2e01595ee92a0b1b99d8f69b78b1c75ce041725f4fd2f31f7f25` |
| `cbor_dag_pure_gs_gate.elf` | 23,514 B | `0596ff6ea0bae9cf342ed057081ae971f51467b6d1345e13b11ab935460d4275` |

- Deterministic compile (`DET`): `true` (2x `--det-compile` identical SHA-256)
- Zero-libc ELF64 check: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Execution environment: `env -i PATH=""` (frame: 8-byte LE word count `8192` + `8192 × 8` zero bytes on stdin)
- Result: `40/40 PASS` (`rc=0`, `first_fail=0`)
- 2-run stdout parity (`32,768 B`): `true` (`db3d200a8d510f7d6891eed6e8ce396047d2fa34171a876e9535e7fb53322127`)

## Summary ABI (`s[7936..7983]`)

- `s[7936]`: `overall_ok` (`1`)
- `s[7937]`: `passed` (`40`)
- `s[7938]`: `total` (`40`)
- `s[7939]`: `first_fail` (`0`)
- `s[7940]`: `rt_ok` (`1`, checks 1–14)
- `s[7941]`: `canon_ok` (`1`, checks 15–28)
- `s[7942]`: `adv_ok` (`1`, checks 29–40)
- `s[7943]`: `magic` (`0x43424447` = `1128416327`, `"CBDG"`)
- `s[7944..7983]`: per-check flags (`1` = PASS)

## Coverage (40 Checks)

- **Checks 1–14 (Canonical Round-Trip, Major Types 0–7)**: minimal-length `uint` (`0`, `23`, `24`, `256`, `65536`), `nint` (`-1`, `-100`), `bstr` (empty & 3-byte), `tstr` (ASCII + 2/3/4-byte strict UTF-8), nested arrays, canonically sorted maps (`length-first`, then lexicographic byte order), and simple values (`false`, `true`, `null`).
- **Checks 15–28 (RFC 8949 §4.2.1 Canonical Rejects)**: non-canonical 1/2/4-byte `uint`, non-canonical `nint`, non-canonical `tstr` length, indefinite-length `bstr`/`tstr`/`array`/`map`, `undefined` (`0xf7`), non-canonical simple (`f8 14`), invalid UTF-8 (lone continuation, overlong, surrogate), map key ordering violations (length-2 before length-1, `"b"` before `"a"`), and duplicate map keys.
- **Checks 29–40 (DAG-CBOR Tag 42 & Adversarial Guards)**: valid tag 42 CID (`d8 2a 45 00 01 71 12 20`), missing `0x00` multibase prefix, empty/prefix-only `bstr`, tag 42 wrapping `tstr`, non-canonical tag 42 encoding, trailing bytes, truncated `uint`/`bstr`, reserved additional info (`28`/`29`/`30`), exact depth boundary (`8` accepted, `9` rejected with `ERR_DEPTH_EXCEEDED`), nested map-in-array duplicate key, and huge `bstr` length overflow.
