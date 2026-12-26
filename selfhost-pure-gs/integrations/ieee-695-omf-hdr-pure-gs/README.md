# ieee-695-omf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for the **IEEE-695 Universal Microprocessor Object Module Format** `MB` (`0xE0`), `AD` (`0xEC`), optional `SB` (`0xE2`), and `ME` (`0xE1`) terminator.

## Build

```sh
env -i PATH="" ../../bin/gs_driver_p3.elf --det-compile \
  ieee_695_omf_hdr_pure_gs_gate.gs ieee_695_omf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- **ELF size**:  bytes (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- **Self-tests**: `44/44 PASS` (`MAGIC=0x49363935`, `DET_SUM=990`)
- **Source**: `ieee_695_omf_hdr_pure_gs_gate.gs` ( lines)

## Validation Rules

1. Bounds-checked stream parsing (`offset <= buf_len`, `err=1` on truncation).
2. `MB` tag `0xE0` (`err=2`).
3. Length-prefixed printable ASCII `processor` string (`1..31`, `0x20..0x7E`, `err=3`).
4. Length-prefixed printable ASCII `module_name` string (`1..63`, `0x20..0x7E`, `err=4`).
5. `AD` (`0xEC`) tag (`err=5`).
6. `bits_per_mau` in `{8, 16, 32}` and `maus_per_addr` in `{1, 2, 4}` (`err=6`).
7. Optional `SB` (`0xE2`) section descriptor (`1..31` printable ASCII) followed by `ME` (`0xE1`) terminator (`err=7`).
