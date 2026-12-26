# gcn-dol-hdr-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for **Nintendo GameCube / Wii (`.dol`) 256-byte executable headers**.

## Scope
- **Header Layout (`0x00..0xFF`, BE32)**:
  - `0x00..0x1B`: 7 text section file offsets.
  - `0x1C..0x47`: 11 data section file offsets.
  - `0x48..0x8F`: 7 text + 11 data load addresses.
  - `0x90..0xD7`: 7 text + 11 data section sizes.
  - `0xD8`: `bss_addr`, `0xDC`: `bss_size` (bit-31 overflow guarded).
  - `0xE0`: `entry_point` (non-zero, word-aligned `entry_point % 4 == 0`).
  - `0xE4..0xFF`: 28 reserved zero bytes.
- **Security Guards**:
  - `256 <= buf_len <= 134217728` (128 MiB cap), header byte range `0..255`.
  - No bit-31 signed `i32` overflow on offsets, sizes, or `bss_size`.
  - Every non-empty section satisfies `offset >= 256` and overflow-safe `size <= buf_len - offset`.
  - Empty sections (`size == 0`) require `offset == 0`.
  - At least one non-empty text section (`0..6`).
- **Strict Pure-GS**: linear `s: ints`, flat `iterate()`, no recursion, no bit-31 shifts, zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`).

## Build
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gcn-dol-hdr-pure-gs/gcn_dol_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gcn-dol-hdr-pure-gs/gcn_dol_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI
- Stdin: `uint64 LE(8192)` + `32768` zero bytes (runs under `env -i PATH=""`).
- Stdout: `32768` bytes (`8192 x int32 LE`):
  - `s[0]`: magic `0x444F4C47` (`"DOLG"`)
  - `s[1]`: `PASS` (`44`)
  - `s[2]`: `FAIL` (`0`)
  - `s[3]`: `TOTAL` (`44`)
  - `s[4]`: `ALL_OK` (`1`)
  - `s[10 + idx*3 .. +2]`: `(ok, expected, got)` for all 44 self-test vectors.
