# IEC 62386 DALI-2 Frame Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for IEC 62386 DALI-2 8-bit backward frames and 16-bit/24-bit forward frames (`dali2_frame_pure_gs_gate.{gs,elf}`).

## Verified Scope
- Exact frame length validation: `1 B` backward, `2 B` forward-16, `3 B` forward-24 (rejects `0`, `4`, `5`, etc., and non-byte values outside `0..255`).
- Addressing: short `0..63`, group `0..15`, broadcast `0xFE/0xFF`, selector bit `S` (`S=0` DAPC on forward-16; `S=0` rejected on forward-24), and IEC 62386-102/103 special command prefix allowlist.
- Strict opcode allowlist distinguishing query/read, DAPC, indirect arc / scene recall, reset, config writes, and scene writes; rejects reserved/undefined opcodes.
- `ro_mode=1` guard rejecting DAPC, indirect arc, `GO TO SCENE`, `RESET`, config/scene writes, and write-side special commands while allowing query/read opcodes and read-only special commands.
- Strict linear `s:ints` (zero recursion, zero nested `iterate`, single-use `fn __l_*` helpers, no signed i32 bit-31 shifts).

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dali2-frame-pure-gs/dali2_frame_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dali2-frame-pure-gs/dali2_frame_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed under `env -i PATH=""` with 8192-word region framing (`struct.pack("<Q", 8192) + bytes(8192 * 8)` -> `32,768 B` stdout).
Checks: `44/44 PASS` (22 positive, 22 negative/fail-closed).
