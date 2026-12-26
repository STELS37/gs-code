# amr-frame-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for **RFC 4867 AMR / AMR-WB Storage Format**.

## Security & Framing Coverage (`42/42 PASS`)

- **Group A — Storage Header & AMR Narrowband (21 checks)**:
  - Accepts exact `"#!AMR\n"` (6 B) magic with all valid FT modes (`0..8`, `15`: 12/13/15/17/19/20/26/31/5/0 packed bytes) and multi-frame concatenation.
  - Rejects empty/short buffers, missing LF or malformed magic, empty stream (0 frames), reserved padding bits (`(hdr & 0x83) != 0`), and forbidden FT modes (`9`, `14`).
- **Group B — AMR-WB & Truncation / Anti-Bomb Guards (21 checks)**:
  - Accepts exact `"#!AMR-WB\n"` (9 B) magic with all valid FT modes (`0..9`, `14`, `15`: 17/23/32/36/40/46/50/58/60/5/0/0 packed bytes) and multi-frame concatenation.
  - Rejects missing LF, empty AMR-WB stream, forbidden FT modes (`10`, `13`), truncated AMR/AMR-WB frames, and enforces frame count cap (`64` PASS, `65` rejected).

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/amr-frame-pure-gs/amr_frame_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/amr-frame-pure-gs/amr_frame_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- **Strict linear single-use `s:ints`**: no recursion, no nested `iterate`, no signed bit-31 shifts, no reserved `record` keyword.
- **Zero-libc ELF64**: `` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **SHA-256**: ``.
- **2-run parity (`env -i PATH=""`)**: ``.
- **Region summary (`s[16000..16006]`)**: `OVERALL=1`, `PASS=42/42`, `FIRST_FAIL=0`, `A_PASS=21`, `B_OK=1`, `MAGIC=0x414d5231`.
- Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
