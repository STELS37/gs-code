# iesna-lm63-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for IESNA LM-63 photometric luminaire file headers (`IESNA91`, `IESNA:LM-63-1995`, `IESNA:LM-63-2002`), `[KEYWORD]` metadata lines (printable ASCII, up to 32), mandatory `TILT=NONE`/`TILT=INCLUDE` marker, and 7-field candela grid header framing.

## Build & Verify

- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `iesna_lm63_hdr_pure_gs_gate.elf` (`` bytes, static zero-libc ELF64, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-tests: `44/44 PASS` (12 valid header/field vectors, 16 structural/header rejections, 16 numeric field rejections)
- Result ABI (`--region-result`, int32 slots): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(1280136755 / 0x4C4D3633 "LM63")`
