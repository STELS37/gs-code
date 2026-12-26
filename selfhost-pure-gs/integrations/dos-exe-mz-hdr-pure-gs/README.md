# dos-exe-mz-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **MS-DOS MZ/ZM 28-byte executable headers and relocation tables** (`0x00..0x1B`).

## Validated Fields
- `0x00..0x01`: exact magic `"MZ"` (`0x4D 0x5A`) or `"ZM"` (`0x5A 0x4D`)
- `0x02..0x03`: LE16 `bytes_last_page` (`0..511`)
- `0x04..0x05`: LE16 `pages_512` (`>= 1`), verifying total image size `pages*512 - (last ? 512 - last : 0) <= buf_len`
- `0x06..0x07`: LE16 `reloc_count` (`0..256`)
- `0x08..0x09`: LE16 `header_paragraphs` (`>= 2`, `header_paragraphs*16 <= image_size`)
- `0x0A..0x0D`: LE16 `min_extra <= max_extra`
- `0x18..0x19`: LE16 `reloc_table_off` (`>= 28` and `reloc_table_off + reloc_count*4 <= header_paragraphs*16` when `reloc_count > 0`)
- Flat iterative relocation entry check verifying `seg*16 + off < image_size - header_paragraphs*16`

## Build & Properties
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Static zero-libc ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Binary size: `` bytes
- Build / ELF SHA-256 (2x parity under `env -i PATH=""`): ``
- Runtime stdout SHA-256 (2x parity under `env -i PATH=""`, 32,768 B): ``
- Self-tests: `44/44 PASS` (`MAGIC=0x4d5a3136`, `DET_SUM=990`)

## Files
- `dos_exe_mz_hdr_pure_gs_gate.gs`
- `dos_exe_mz_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
