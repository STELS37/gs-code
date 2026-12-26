# ibm-tape-vol1-hdr1-pure-gs

Standalone pure-GS zero-libc ELF64 validator for **ANSI X3.27 / IBM Standard Label** 80-byte magnetic tape headers (`VOL1`, optional `HDR1`, optional `HDR2`).

## Build

```sh
env -i PATH="" ../../bin/gs_driver_p3.elf --det-compile \
  ibm_tape_vol1_hdr1_pure_gs_gate.gs ibm_tape_vol1_hdr1_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- **ELF size**:  bytes (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- **Self-tests**: `44/44 PASS` (`MAGIC=0x564F4C31`, `DET_SUM=990`)
- **Source**: `ibm_tape_vol1_hdr1_pure_gs_gate.gs` ( lines)

## Validation Rules

1. `buf_len >= 80`, `buf_len % 80 == 0`, `buf_len <= 240` (`err=1`).
2. Mandatory `VOL1` tag (`err=2`), 6-char uppercase alphanumeric `vol_id` & printable ASCII `owner_id` (`err=3`), `label_std_ver` in `{'1'..'4', ' '}` (`err=4`).
3. Optional `HDR1`: tag + printable ASCII `file_id` (17) / `file_set_id` (6) (`err=5`); 4-digit `file_section_num`, 4-digit `file_seq_num >= 1`, 4-digit `gen_num`, 2-digit `gen_ver`, `creation_date` `' YYDDD'` (`err=6`).
4. Optional `HDR2`: tag + `rec_fmt` in `{'F', 'D', 'S', 'U', 'V'}` (`err=7`); 5-digit `blk_len >= 1` and 5-digit `rec_len` with `1 <= rec_len <= blk_len` (`err=8`).
