# psx-exe-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc PlayStation 1 `PS-X EXE` 2048-byte executable header validator (`BL-051`).

## Scope
- Strict linear `s:ints` implementation (no recursion, no nested `iterate`, no multi-use linear bindings, no signed `i32` bit-31 shifts, no `record` keyword).
- Framing & header: `buf_len >= 2048`, exact 8-byte ASCII magic `"PS-X EXE"`, zeroed reserved bytes `0x08..0x0F`.
- Memory & vector guards: KSEG0 (`0x80000000`) / KUSEG (`0x00000000`) 2 MB RAM bounds and 4-byte word alignment for `pc0`, `gp0`, `t_addr`, `d_addr`, `b_addr`, `s_addr`; `t_size > 0`, multiple of 2048, no bit-31 overflow, `t_offset + t_size <= 0x200000`; printable ASCII/NUL license marker at `0x4C..0x7F`.
- Self-test gate: `psx_exe_hdr_pure_gs_gate.{gs,elf}` (44 tests, summary magic `1347639348` / `0x50535834` `"PSX4"`).

## Reproduce
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/psx-exe-hdr-pure-gs/psx_exe_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/psx-exe-hdr-pure-gs/psx_exe_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
