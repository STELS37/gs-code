# `atari-st-prg-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for Atari ST/TT TOS `.prg`/`.tos`/`.ttp` 28-byte GEMDOS executable headers (`0x00..0x1B`).

## Validated Rules
- Buffer length in `28..65536`.
- BE16 `ph_branch == 0x601A` (`0x00..0x01`).
- BE32 `ph_tlen >= 2` (`0x02..0x05`), BE32 `ph_dlen` (`0x06..0x09`), BE32 `ph_blen` (`0x0A..0x0D`, anti-bomb cap `hi16 <= 1024`).
- BE32 `ph_slen` (`0x0E..0x11`): multiple of `14` when non-zero.
- BE32 `ph_res1 == 0` (`0x12..0x15`).
- BE32 `ph_prgflags` (`0x16..0x19`): valid mask (`b22 == 0`, `b23 == 0`, `b24 in {0, 16}`, `b25 in 0..63`).
- BE16 `ph_absflag` (`0x1A..0x1B`): `0` or `1`.
- Overflow-safe bounds: `t_hi == 0`, `d_hi == 0`, `s_hi == 0`, and `28 + t_lo + d_lo + s_lo <= buf_len`.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/atari-st-prg-pure-gs/atari_st_prg_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/atari-st-prg-pure-gs/atari_st_prg_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/atari-st-prg-pure-gs/atari_st_prg_pure_gs_gate.elf > out.bin
```

## Self-Test Summary
- `48/48 PASS` (`magic_tag = 0x50524721` `"PRG!"` / `1347569441`, `all_ok = 1`).
- Static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- Deterministic 2x build & runtime SHA-256 parity under `env -i PATH=""`.
