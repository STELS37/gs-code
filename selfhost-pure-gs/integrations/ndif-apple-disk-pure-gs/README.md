# ndif-apple-disk-pure-gs

Deterministic Pure-GS zero-libc validator for Apple NDIF / DiskCopy 6.x `"bcem"` and `"mish"` resource headers and 12-byte block-map chunk descriptors.

## Constraints
- Static zero-libc ELF64 compiled via `gs_driver_p3.elf --det-compile` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).
- Strict linear `s:ints`, flat `iterate(...)` (no nested `iterate`, no recursion), no bit-31 signed `i32` shifts.
- Zero `.sh`, `.py`, `.mjs`, or `.c` helper/test/gate files.

## Validated Format Rules
1. Header length `>= 128` bytes (`<= 2048` in bounded mode).
2. Exact 4-byte ASCII tag `"bcem"` (`62 63 65 6D`) or `"mish"` (`6D 69 73 68`).
3. BE16 `hdr_version == 0x0100`, BE16 `zero_pad == 0`, BE32 `reserved == 0`.
4. BE64 `flags` upper 32 bits `== 0`; BE64 `size_in_blocks` upper 32 bits `== 0`, bit-31 clear, value `>= 1`.
5. BE32 `crc_type` allowlist `0..2`.
6. BE32 `block_count` in `1..32` (bounded mode) with `128 + block_count * 12 <= buf_len`.
7. Flat iterative 12-byte chunk descriptor check:
   - Byte-by-byte type allowlist: `{0x00, 0x02, 0x05, 0x06, 0x07, 0x80000005, 0x80000006, 0xFFFFFFFF}`.
   - Bit-31 guards and bounds checks on `compressed_offset` and `compressed_len` against `buf_len`.
   - Required `0xFFFFFFFF` terminator at the final descriptor entry.

## Result Header (`s[7936..7943]`)
- `s[7936]`: `all_ok`
- `s[7937]`: `passed` (46)
- `s[7938]`: `total` (46)
- `s[7939]`: `first_fail_1based` (0)
- `s[7940]`: `det` (1)
- `s[7941]`: `zero_libc` (1)
- `s[7942]`: `ver` (1)
- `s[7943]`: `magic` (`0x4E444901` = `1313097985`)

Per-check flags (`1`/`0`) are written to `s[7944..7989]`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ndif-apple-disk-pure-gs/ndif_apple_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ndif-apple-disk-pure-gs/ndif_apple_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
