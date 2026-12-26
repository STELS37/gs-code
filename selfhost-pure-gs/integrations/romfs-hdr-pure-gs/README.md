# romfs-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc Linux ROMFS filesystem header parser and security verifier gate (`GS-CODE-PURE-GS-ROMFS-HDR-GUARD-CLOSURE`).

## Guarantees
- Strict linear `s:ints` (`ints_get`/`ints_set`), zero recursion, zero nested `iterate`, no bit-31 signed shifts.
- Superblock validation: exact 8-byte BE magic `"-rom1fs-"`, `full_size >= 32`, `full_size <= buf_len`, 16-byte aligned, 32-bit BE checksum mod `2^32` over first `min(full_size, 512)` bytes (hi/lo 16-bit split arithmetic), NUL-terminated printable ASCII volume name padded with `0x00` to 16-byte boundary.
- File header chain walker (`<= 32` entries): 16-byte aligned `next` offset (`type` bits `0..2`, `exec` bit `3`), strictly forward `next` (rejects self-loop, backward, out-of-bounds, and high-word/bit-31 `next_raw`), `spec_info` bounds & alignment guard for dir/hardlink, `size` overflow and next-header overlap guards, filename security guards (rejects empty, `..` traversal, `/`, `\`, control/non-ASCII bytes, unterminated, non-zero padding).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/romfs-hdr-pure-gs/romfs_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/romfs-hdr-pure-gs/romfs_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI & Results
- Input/Output: `8192` `i32` LE words (`32768` B)
- `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1380795987)` (`magic = "RMFS"`)
- `s[7944..7985]`: `42/42 PASS`
- ELF64: `26666` B, SHA-256 `4a69ad1d73aaafdeadc6795066ac1ed64ecdb0ecb3a928c94c95840e738e7174`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run `env -i PATH=""` output SHA-256 parity: `97ee5a10a23c1c0749888a4fb600c9f438e5741c88eaea850a1b0595cae47b1b`
