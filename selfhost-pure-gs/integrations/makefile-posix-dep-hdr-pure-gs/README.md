# makefile-posix-dep-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for POSIX `Makefile`: macro assignments (`=`, `:=`, `?=`, `+=`), dependency rules (`target: [prereqs...]`, `.PHONY:`), tab-indented recipe lines (rejecting orphan recipes and space-indented lines after rules), balanced `$(...)` macro references, `#` comments, and `LF`/`CRLF`.

## Build & Verify

- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `makefile_posix_dep_hdr_pure_gs_gate.elf` (`` bytes, static zero-libc ELF64, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-tests: `44/44 PASS` (12 valid Makefiles, 16 rule/recipe/indentation rejections, 16 macro/target/`$(...)`/ctrl rejections)
- Result ABI (`--region-result`, int32 slots): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(1296124741 / 0x4D414B45 "MAKE")`
