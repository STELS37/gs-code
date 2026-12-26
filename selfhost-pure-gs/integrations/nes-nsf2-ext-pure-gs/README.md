# nes-nsf2-ext-pure-gs

Pure-GS zero-libc static ELF64 validator gate for the NES Sound Format 2 (NSF2) 128-byte extended header and metadata length framing.

## Validated Rules
- Buffer length >= 128 bytes (`0x80`)
- Exact 5-byte magic `"NESM\x1A"` (`0x4E 0x45 0x53 0x4D 0x1A`) at `0x00..0x04`
- `version == 2` at `0x05`
- `total_songs >= 1` at `0x06`
- `starting_song` in `1..total_songs` at `0x07`
- LE16 `load_addr` (`0x08..0x09`) in `0x8000..0xFFFF`
- LE16 `init_addr` (`0x0A..0x0B`) in `0x8000..0xFFFF`
- LE16 `play_addr` (`0x0C..0x0D`) equal to `0x0000` (IRQ-driven) or in `0x8000..0xFFFF`
- 32-byte ASCII NUL-padded strings (`title` `0x0E..0x2D`, `artist` `0x2E..0x4D`, `copyright` `0x4E..0x6D`): printable ASCII `0x20..0x7E` only, with strict all-zero padding after the first NUL byte
- `ntsc_pal_bits` at `0x7A` in `0..3`
- `nsf2_flags` at `0x7C` bits `0..6` only (`<= 0x7F`, bit 7 clear)
- 24-bit LE `data_length` at `0x7D..0x7F` fitting within `buf_len` (`128 + data_length <= buf_len`)

## Build & Run
Built deterministically via `selfhost-pure-gs/bin/gs_driver_p3.elf`:
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  nes_nsf2_ext_pure_gs_gate.gs nes_nsf2_ext_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs `s[0]=0x4E534632` (`"NSF2"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK` (`1`), with per-vector status flags in `s[16..61]`.

## Self-Test Coverage
- `46` built-in self-test vectors (`16` valid, `30` invalid) covering truncation, magic, version, song counts/ranges, CPU window addresses, ASCII/NUL-padding rules across all 3 metadata strings, `ntsc_pal_bits`, reserved `nsf2_flags` bit 7, and 24-bit `data_length` bounds.
