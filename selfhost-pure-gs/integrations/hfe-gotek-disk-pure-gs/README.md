# hfe-gotek-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for HxC Floppy Emulator / Gotek `.hfe` 512-byte headers:

- Magic: `"HXCPICFE"` (v1) or `"HXCHFEV3"` (v3)
- `format_revision == 0`, `num_tracks` (`1..84`), `num_sides` (`1..2`), `track_encoding` (`0..11`)
- LE16 `bitrate` (`50..1000` kbps), LE16 `floppy_rpm` (`0..600`), `floppy_interface_mode` (`0..13`)
- `reserved` (`0/1`), LE16 `track_list_offset >= 1`, `write_allowed` in `{0, 1, 0xFF}`

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hfe-gotek-disk-pure-gs/hfe_gotek_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hfe-gotek-disk-pure-gs/hfe_gotek_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Self-tests: `44/44 PASS` (14 positive + 30 negative), magic `0x48464531` (`"HFE1"`)
- Static ELF64: `14602` bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- 2-run stdout SHA-256 parity (`env -i PATH=""`): `d08a93215a498751a77e8d188947ac9c91ba47168ce8d81b6203dd805cb89d34`
