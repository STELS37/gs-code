# xpm-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for **X11 XPM3** image headers.

## Security & Framing Coverage (`42/42 PASS`)

- **Group A — Framing, Control Bytes, Quotes & Values Syntax (21 checks)**:
  - Accepts valid XPM3 headers (2x2/1x1/2x1, CRLF/tab whitespace, trailing whitespace after `};`).
  - Rejects empty/short/oversized buffers, NUL/BEL/DEL control bytes, bad/malformed `"/* XPM */"` magic, missing `static char` declaration or opening `{`, missing/malformed/duplicate closing `};`, trailing garbage, unterminated quotes, and empty braces `{}`.
- **Group B — Values Semantics, Anti-Bomb Caps & Entry Counts (21 checks)**:
  - Enforces exact 4 decimal integers (rejects 3/5 integers, non-digits, overflow > `100000`), `1 <= width <= 16384`, `1 <= height <= 16384`, `1 <= ncolors <= 64`, `cpp` in `{1, 2}`, and exact quoted string count `== 1 + ncolors + height`.
  - Accepts exact max boundary (`16384 x 1`, `ncolors=64`, `cpp=2`, 66 quoted strings), exact `width=16384`, multi-space/tab values lines; rejects extra arrays after `};`.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/xpm-hdr-pure-gs/xpm_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/xpm-hdr-pure-gs/xpm_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- **Strict linear single-use `s:ints`**: no recursion, no nested `iterate`, no signed bit-31 shifts, no reserved `record` keyword.
- **Zero-libc ELF64**: `` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **SHA-256**: ``.
- **2-run parity (`env -i PATH=""`)**: ``.
- **Region summary (`s[16000..16006]`)**: `OVERALL=1`, `PASS=42/42`, `FIRST_FAIL=0`, `A_PASS=21`, `B_OK=1`, `MAGIC=0x58504d33`.
- Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
