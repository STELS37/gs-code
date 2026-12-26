# lzma-xz-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for XZ (`.xz`) container Stream Header/Footer and Block/Index framing.

## Enforced Guards
- Stream Header: exact 6-byte magic `FD 37 7A 58 5A 00`, stream flags byte 0 `== 0x00`, byte 1 high nibble `== 0`, check type (`byte 1 & 0x0F`) in `{0, 1, 4, 10}`.
- Stream Footer: trailing 2-byte magic `59 5A`, exact stream flags match with header, non-zero 4-byte-aligned `backward_size` with anti-bomb cap (`raw <= 4096`).
- Index & Blocks: indicator `0x00`, canonical non-overlong XZ VLI decoder (capped at 4 bytes / i32-safe), `num_records <= 32`, non-zero `unpadded_size` and `uncompressed_size`, `0..3` zero padding bytes, exact block region size match (`12 + sum_padded == index_off`), reject truncation and trailing garbage.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/lzma-xz-hdr-pure-gs/lzma_xz_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/lzma-xz-hdr-pure-gs/lzma_xz_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
44/44 checks pass under `env -i PATH=""` with 2-run SHA-256 parity.
