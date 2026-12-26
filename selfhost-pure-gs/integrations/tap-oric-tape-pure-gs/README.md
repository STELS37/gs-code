# tap-oric-tape-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for Oric-1 / Atmos (`.tap`) cassette tape images.

## What It Validates
Uses a single flat `iterate(tap_step, 256, state)` state machine over strict linear `s:ints` (no nested `iterate`, no recursion, no libc):

1. **Sync Header**: `>= 3` leading `0x16` bytes followed by the `0x24` sync marker (`err=2`).
2. **9-Byte Fixed Header**:
   - `reserved0 == 0x00`, `reserved1 == 0x00`, `reserved2 == 0x00` (`err=4`).
   - `file_type` in `{0x00 (BASIC), 0x80 (Machine Code)}` (`err=5`).
   - `autorun` in `{0x00, 0xC7}` (`err=6`).
   - Big-endian `end_addr >= start_addr` (`err=7`).
   - Truncated header check (`err=3`).
3. **Program Name**: NUL-terminated printable ASCII (`0x20..0x7E`, `<= 15` chars before NUL) (`err=8` bad char, `err=9` unterminated/overlong).
4. **Payload & Chain Bounds**: exact payload length `end_addr - start_addr + 1` fits within `buf_len` (`err=10`), clean EOF between programs, maximum 8 chained programs (`err=11`), minimum image length `>= 14` bytes (`err=1`).

## Build & Verification
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tap-oric-tape-pure-gs/tap_oric_tape_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tap-oric-tape-pure-gs/tap_oric_tape_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- **ELF64**: `tap_oric_tape_pure_gs_gate.elf` (133,290 bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`, `det=1`, `zero_libc=1`)
- **SHA-256**: `83745d94869b777951e97db259d051739576ed13abd16d610e084ce30662de15`
- **Self-tests**: `44/44 PASS` (14 positive + 30 negative vectors)
- **2-run runtime parity** (`env -i PATH=""`, stdin `<Q(8192)` + 32,768 zero bytes): `a2e61ac1d21f788863dbafd72402dc132be7b3d8f603bc1d4a47ad77446cfad3`
