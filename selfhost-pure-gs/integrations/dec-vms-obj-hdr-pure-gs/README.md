# dec-vms-obj-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for the **DEC OpenVMS VAX/Alpha OBJ `MHD`** module header record and optional trailing `EOM` record.

## Build

```sh
env -i PATH="" ../../bin/gs_driver_p3.elf --det-compile \
  dec_vms_obj_hdr_pure_gs_gate.gs dec_vms_obj_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- **ELF size**:  bytes (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- **Self-tests**: `44/44 PASS` (`MAGIC=0x4F424A30`, `DET_SUM=990`)
- **Source**: `dec_vms_obj_hdr_pure_gs_gate.gs` ( lines)

## Validation Rules

1. LE16 `rec_len >= 4`, `buf_len >= 9`, and `2 + rec_len <= buf_len` (`err=1`).
2. `rec_type == 0x00` (`OBJ$C_HDR`, `err=2`).
3. `hdr_type == 0x00` (`MHD$C_MHD`, `err=3`).
4. `strlvl == 0x00` (`OBJ$C_STRLVL`, `err=4`).
5. LE16 `max_rec_size` in `128..65535` (`err=5`).
6. Counted module name (`1..31`) and version (`1..31`) fit within `mhd_end = 2 + rec_len` (`err=6`).
7. All name and version bytes are printable ASCII (`0x20..0x7E`, `err=7`).
8. If trailing bytes remain after `mhd_end`, validate an in-bounds `EOM` record (`t_len >= 1`, `mhd_end + 2 + t_len <= buf_len`, `rec_type == 0x06`, `err=8`).
