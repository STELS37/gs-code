# win-ne-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **Windows 16-bit New Executable (`"NE"`) 64-byte headers and segment/entry table bounds** (`0x00..0x3F`).

## Validated Fields
- `0x00..0x01`: exact 2-byte ASCII magic `"NE"` (`0x4E 0x45`)
- `0x02..0x03`: `linker_ver`, `linker_rev`
- `0x04..0x07`: LE16 `entry_table_off` & `entry_table_len` (`entry_table_off + entry_table_len <= buf_len`, `entry_table_off >= 64` when `entry_table_len > 0`)
- `0x1C..0x1D`: LE16 `num_segments` (`0..64`)
- `0x22..0x23`: LE16 `seg_table_off` (`>= 64`, `seg_table_off + num_segments * 8 <= buf_len`)
- `0x32..0x33`: LE16 `align_shift` (`0..15`, default `9`)
- `0x36`: `target_os` (`1` OS/2, `2` Windows, `3` EuroDOS, `4` Win386, `5` Boss)

## Build & Properties
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Static zero-libc ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Binary size: `` bytes
- Build / ELF SHA-256 (2x parity under `env -i PATH=""`): ``
- Runtime stdout SHA-256 (2x parity under `env -i PATH=""`, 32,768 B): ``
- Self-tests: `44/44 PASS` (`MAGIC=0x4e453136`, `DET_SUM=990`)

## Files
- `win_ne_hdr_pure_gs_gate.gs`
- `win_ne_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
