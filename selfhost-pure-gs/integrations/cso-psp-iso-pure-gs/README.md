# cso-psp-iso-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for **PSP CISO (`.cso`) 24-byte compressed ISO headers** and **sector index table monotonicity**.

## Scope
- **Header (`0x00..0x17`, LE)**:
  - `0x00..0x03`: exact ASCII magic `"CISO"`.
  - `0x04..0x07`: LE32 `header_size` (`0` or `24`, bit-31 overflow guarded).
  - `0x08..0x0F`: LE64 `total_bytes` (upper 32 bits `== 0`, lower 32 bits `>= 2048`, bit-31 overflow guarded, multiple of `block_size`).
  - `0x10..0x13`: LE32 `block_size` allowlist (`2048`, `4096`, `8192`, `16384`).
  - `0x14`: `version <= 1`.
  - `0x15`: `align <= 8`.
  - `0x16..0x17`: 2 reserved zero bytes.
- **Sector Index Table**:
  - Verifies `24 + n_idx * 4 <= buf_len` and non-decreasing offsets after masking off bit-31 uncompressed flag.
- **Bounds**: `24 <= buf_len <= 134217728` (128 MiB cap), header byte range `0..255`.
- **Strict Pure-GS**: linear `s: ints`, flat `iterate()`, no recursion, no bit-31 shifts, zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`).

## Build
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cso-psp-iso-pure-gs/cso_psp_iso_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cso-psp-iso-pure-gs/cso_psp_iso_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI
- Stdin: `uint64 LE(8192)` + `32768` zero bytes (runs under `env -i PATH=""`).
- Stdout: `32768` bytes (`8192 x int32 LE`):
  - `s[0]`: magic `0x4349534F` (`"CISO"`)
  - `s[1]`: `PASS` (`44`)
  - `s[2]`: `FAIL` (`0`)
  - `s[3]`: `TOTAL` (`44`)
  - `s[4]`: `ALL_OK` (`1`)
  - `s[10 + idx*3 .. +2]`: `(ok, expected, got)` for all 44 self-test vectors.
