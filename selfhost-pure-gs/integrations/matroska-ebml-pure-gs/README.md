# Matroska / WebM EBML Guard (Pure-GS, zero-libc)

Autonomous deterministic Pure-GS zero-libc subsystem implementing a strict RFC 8794 Matroska / WebM EBML parser and security verifier.

## Files
- `matroska_ebml_pure_gs_gate.gs` — strict linear `s:ints` implementation (zero recursion, zero nested `iterate`, zero multi-use linear bindings, 4-byte big-endian Element IDs avoiding signed `i32` bit-31 shifts).
- `matroska_ebml_pure_gs_gate.elf` — deterministic static zero-libc ELF64 built with `gs_driver_p3.elf --det-compile`.
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Checks Covered (44/44)
- **VINT & Framing (RFC 8794)**: canonical VINT Element ID & Data Size width `1..4` bytes, reject leading `0x00`, reject width `> 4`, reject unknown/indefinite all-1s sizes in strict mode, reject non-canonical shortest-length Data Size, require EBML Header (`0x1A45DFA3`) first, enforce parent/buffer bounds, reject truncation and trailing garbage.
- **EBML Header**: enforce `EBMLVersion == 1`, `EBMLReadVersion == 1`, `EBMLMaxIDLength == 4`, `1 <= EBMLMaxSizeLength <= 8`, `DocType` allowlist (`"matroska"` or `"webm"`), require all mandatory header fields.
- **Security & Containers**: `Segment` (`0x18538067`), `Info` (`0x1549A966`), `Tracks` (`0x1654AE6B`) container placement and bounds, iterative nesting depth cap `<= 8`, element count cap `<= 32`, duplicate root EBML header rejection.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Runtime: `env -i PATH=""` with 32,776-byte LE stdin (`8192` header + zeros), `RC=0`, 2-run SHA-256 parity
- Output summary word magic: `1161973068` (`0x45424D4C`, `EBML`), `overall_ok=1`, `vint_ok=1`, `hdr_ok=1`, `sec_ok=1`, `44/44 PASS`
- ELF64 size:  B
- ELF64 SHA-256: ``
