# `sgi-inventor-ascii-hdr-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for SGI Open Inventor `#Inventor V2.1 ascii` / `V2.0 ascii` 3D scene graph headers and balanced braces/brackets/strings.

## Validated Rules
- Buffer length in `20..256`.
- Exact leading line `#Inventor V2.1 ascii` or `#Inventor V2.0 ascii` followed by EOF, `LF`, or `CRLF`.
- Body character allowlist: printable ASCII `0x20..0x7E`, tab (`0x09`), `LF` (`0x0A`), `CR` (`0x0D`).
- Flat state-machine scanner ignoring `#` comments to `LF`, tracking string literals `"..."` with `\` escapes, brace `{`/`}` depth (`0..16`, must end at `0`), and bracket `[`/`]` balance (`0..16`, must end at `0`).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sgi-inventor-ascii-hdr-pure-gs/sgi_inventor_ascii_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sgi-inventor-ascii-hdr-pure-gs/sgi_inventor_ascii_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test Summary
- `44/44 PASS` (`g=(16,14,14)`, `first_fail=-1`, `magic=0x494e5641` `"INVA"`).
- Static zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- ELF64 SHA-256: ``
- 2-run runtime parity stdout SHA-256 (`env -i PATH=""`): ``
