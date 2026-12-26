# sgi-irix-vh-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for the **SGI IRIX Volume Header** (`0x0BE5A941`, 512-byte big-endian disk label and 16-entry partition table).

## Build

```sh
env -i PATH="" ../../bin/gs_driver_p3.elf --det-compile \
  sgi_irix_vh_hdr_pure_gs_gate.gs sgi_irix_vh_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- **ELF size**:  bytes (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- **Self-tests**: `44/44 PASS` (`MAGIC=0x49524958`, `DET_SUM=990`)
- **Source**: `sgi_irix_vh_hdr_pure_gs_gate.gs` ( lines)

## Validation Rules

1. Length >= 512 bytes (`err=1` on truncation).
2. BE32 `vh_magic == 0x0BE5A941` (`err=2`).
3. BE16 `vh_rootpt` and `vh_swappt` in `0..15` (`err=3`).
4. 16-byte `vh_bootfile` printable ASCII (`0x20..0x7E`) with strict trailing NUL padding (`err=4`).
5. All 16 partition entries `vh_pt[0..15]`: canonical IRIX `pt_type` in `0..13` (`err=5`); no 32-bit unsigned `pt_firstlbn + pt_nblks` overflow and `pt_firstlbn == 0` when `pt_nblks == 0` (`err=6`).
6. Two's-complement BE32 checksum across all 128 words (`0x000..0x1FF`) summing to `0 mod 2^32` using 16-bit split arithmetic (`err=7`).
