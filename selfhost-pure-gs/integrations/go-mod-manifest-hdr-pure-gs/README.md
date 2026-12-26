# go-mod-manifest-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Go `go.mod` module manifests: single `module <path>`, optional single `go X.Y[.Z]`, single-line and parenthesized `(...)` blocks for `require`/`replace`/`exclude`/`retract`, SemVer `vX.Y.Z` validation, `=>` separator on `replace`, `//` comments, and `LF`/`CRLF`.

## Build & Verify

- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `go_mod_manifest_hdr_pure_gs_gate.elf` (`` bytes, static zero-libc ELF64, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-tests: `44/44 PASS` (12 valid manifests, 16 structural/module/go rejections, 16 require/exclude/replace/retract/paren rejections)
- Result ABI (`--region-result`, int32 slots): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(1196379460 / 0x474F4D44 "GOMD")`
