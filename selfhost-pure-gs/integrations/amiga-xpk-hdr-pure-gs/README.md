# amiga-xpk-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for the Amiga XPK (`"XPKF"`) 36-byte packed-file header and chunk table.

## Build
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile amiga_xpk_hdr_pure_gs_gate.gs amiga_xpk_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Validated Rules
- Minimum length `36` bytes (`0x00..0x23`); exact 4-byte ASCII magic `"XPKF"`.
- BE32 `c_len` without bit-31 overflow (`28 <= c_len <= n - 8`).
- 4-byte printable ASCII `type_id` (`0x20..0x7E`, e.g. `"NUKE"`, `"SQSH"`, `"IMPL"`, `"BLZW"`, `"SHRI"`, `"FAST"`).
- BE32 `u_len` without bit-31 overflow.
- `h_ver` in `0..1`, `c_ver`, `flags` in `0x00..0x0F`, optional BE16 `x_len` when `(flags & 2) != 0`.
- Flat iterative walk of chunk headers (up to 16 chunks): chunk type in `{0 (raw), 1 (packed), 15 (EOF)}`, 8-byte XOR header checksum `== 0`, BE16 `c_chunk_len`/`u_chunk_len`, bounds checks, required EOF terminator.

## Self-Test
Send `struct.pack("<Q4096i", 4096, 99, *([0]*4095))` on stdin under `env -i PATH=""`.
Expected output words `[0..4]`: `[1481657158, 1, 0, 44, 44]` (`44/44 PASS`: 20 valid, 24 invalid).
