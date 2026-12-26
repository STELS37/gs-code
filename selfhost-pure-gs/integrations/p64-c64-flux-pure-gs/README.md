# p64-c64-flux-pure-gs

Standalone pure-GS zero-libc ELF64 parser and security validator for Commodore 64 `.p64` (`P64-1541`) flux disk image headers and chunk framing.

## Scope & Checks

- **Header validation** (`>= 20` bytes for full header, rejects `< 12` and `12..19` byte truncations, caps test buffer at `256` bytes):
  - Exact 8-byte ASCII magic `"P64-1541"` (`0x50 0x36 0x34 0x2d 0x31 0x35 0x34 0x31`).
  - LE32 `version == 0` (rejects non-zero and bit-31 values).
  - LE32 `flags` restricted to bit mask `0x01` (write-protect); any reserved bit rejected.
  - LE32 `data_size` with bit-31 overflow guard and exact match `data_size == buf_len - 20`.
- **Flat iterative chunk framing walk** (cap `<= 16` chunks, no recursion, no nested `iterate`):
  - 8-byte chunk header `{4-byte ASCII id, LE32 size}`.
  - Allowed chunk IDs: `"HTP\x00"`..`"HTP\x54"` (half-tracks `0..84`) and `"DONE"`.
  - Bit-31 overflow and exact bounds check: `pos + 8 <= buf_len` and `size <= buf_len - (pos + 8)`.
  - Requires terminating `"DONE"` chunk with `size == 0` and exact EOF (`pos + 8 == buf_len`).
  - Rejects truncation, bad magic, bad version, invalid flags, data-size mismatch/overflow, unknown chunk IDs (including `HTP\x55`), non-zero `"DONE"` size, trailing bytes after `"DONE"`, missing `"DONE"`, >16 chunks, and out-of-range byte values.

## Artifacts

- `p64_c64_flux_pure_gs_gate.gs` — Pure-GS S1 linear `s:ints` source (`44` self-test vectors, magic `0x50363447` `"P64G"`).
- `p64_c64_flux_pure_gs_gate.elf` — Deterministic static zero-libc ELF64 built with `gs_driver_p3.elf --det-compile`.
- `SHA256SUMS` — Integrity manifest for `README.md`, `.gs`, and `.elf`.

## Verification

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  p64_c64_flux_pure_gs_gate.gs p64_c64_flux_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
# Stdin: uint64 LE(8192) + 32768 zero bytes -> Stdout: 32768 bytes (8192 x int32 LE)
env -i PATH="" ./p64_c64_flux_pure_gs_gate.elf < in.bin > out.bin
sha256sum -c SHA256SUMS
```
