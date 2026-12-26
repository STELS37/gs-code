# `virtualboy-vb-hdr-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for Nintendo Virtual Boy `.vb` 544-byte ROM tail headers (`0x000..0x21F`, mapped from `buf_len - 544`) and V810 reset/interrupt vector jump tables.

## Validated Rules
- Buffer length in `544..16777216`.
- 20-byte printable ASCII/space `title` (`0x000..0x013`, `32..126`).
- 5 reserved zero bytes (`0x014..0x018`).
- 2-byte printable ASCII `maker_code` (`0x019..0x01A`).
- 4-byte printable ASCII `game_code` (`0x01B..0x01E`), starting with `'V'`.
- V810 interrupt/reset vector jump table (`0x210..0x21F`, 4 x 4-byte slots):
  - Reset slot (`0x210`): valid V810 `JR` (`hi6 == 40`), `JAL` (`hi6 == 41`), or `JMP [reg]` (`b1 == 3`, `b0 / 32 == 6`).
  - Secondary slots (`0x214`, `0x218`, `0x21C`): valid V810 jump opcode or unused `0x0000`.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/virtualboy-vb-hdr-pure-gs/virtualboy_vb_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/virtualboy-vb-hdr-pure-gs/virtualboy_vb_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/virtualboy-vb-hdr-pure-gs/virtualboy_vb_hdr_pure_gs_gate.elf > out.bin
```

## Self-Test Summary
- `48/48 PASS` (`magic_tag = 0x56424821` `"VBH!"` / `1447184417`, `all_ok = 1`).
- Static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- Deterministic 2x build & runtime SHA-256 parity under `env -i PATH=""`.
