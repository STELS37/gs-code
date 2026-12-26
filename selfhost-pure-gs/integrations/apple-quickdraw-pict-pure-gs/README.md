# apple-quickdraw-pict-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Classic Mac QuickDraw `.PICT` v1/v2 container headers, signed `picFrame` bounds, version opcodes, v2 `HeaderOp`, and end-of-picture opcodes.

## Validated Layout
- Optional 512-byte zeroed Mac header (`buf_len >= 522`).
- BE16 `picSize` (`0` or matching low 16 bits of `buf_len - base`).
- 8-byte `picFrame` (signed BE16 `top`, `left`, `bottom > top`, `right > left`).
- PICT v1: version opcode `0x11 0x01`, end-of-picture opcode `0xFF`.
- PICT v2: version opcode `0x0011 0x02FF`, `HeaderOp` `0x0C00` + 24-byte header, end-of-picture opcode `0x00FF`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  apple_quickdraw_pict_pure_gs_gate.gs apple_quickdraw_pict_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```
- `44/44 PASS` (`22` Group A + `22` Group B)
- Summary ABI at `s[16000..16006]`: `(1, 44, 44, 0, 22, 1, 0x504943)`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
