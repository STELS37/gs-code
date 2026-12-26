# zstd-frame-pure-gs

Autonomous deterministic Pure-GS zero-libc RFC 8878 Zstandard frame format parser & anti-bomb security verifier.

## Scope & Guarantees

- **Strict linear `s:ints`**: no recursion, `iterate` loops only, single-use bindings, zero signed bit-31 shifts; zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- **RFC 8878 framing**:
  - Exact `0xFD2FB528` frame magic (LE `28 B5 2F FD`) and skippable frames (`0x184D2A50..0x184D2A5F`).
  - Frame Header Descriptor validation: reserved bit `== 0`, exact header size from `Single_Segment` / `FCS` / `DID` flags.
  - Block header parsing: `last_block`, `block_type` allowlist (`0` Raw, `1` RLE, `2` Compressed; rejects reserved `3`).
- **Anti-bomb & bounds**:
  - `Window_Size <= 8 MB`, `Frame_Content_Size <= 16 MB`, `block_size <= 128 KB` (`131072 B`).
  - Enforces final `last_block == 1`, optional 4-byte trailing XXH64 checksum length, and rejects truncation/trailing garbage.
- **Zero-libc deterministic ELF64**: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
../../runtime/gs_driver_p3.elf --det-compile \
  zstd_frame_pure_gs_gate.gs \
  zstd_frame_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` followed by `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok, passed, total=44, first_fail, magic_hdr_ok, bomb_cap_ok, block_csum_ok, magic=1515409476)` (`0x5A535444`, `"ZSTD"`).
- `s[7944..7987]`: per-check pass flags (`1..44`).

## Latest Verification

- Binary: `zstd_frame_pure_gs_gate.elf` (`` bytes, SHA-256 ``)
- Headers: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Gate result (`env -i PATH=""`): `44/44 PASS`, ` ms`
- 2-run stdout SHA-256 parity: ``
