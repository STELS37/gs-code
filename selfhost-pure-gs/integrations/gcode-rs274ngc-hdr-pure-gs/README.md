# Pure-GS Zero-Libc CNC G-code RS-274NGC Validator

Standalone deterministic zero-libc Pure-GS subsystem under `selfhost-pure-gs/integrations/gcode-rs274ngc-hdr-pure-gs/`.
Zero edits to `std/`.

## Artifacts
- `gcode_rs274ngc_hdr_pure_gs_gate.gs` — strict linear `s:ints` S1 source (flat `iterate(...)`, zero recursion, no bit-31 signed shifts).
- `gcode_rs274ngc_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`19386` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — SHA-256 digests for all files in this directory.

## Validation Rules
- ASCII RS-274NGC blocks (`LF`/`CR+LF`, printable ASCII `0x20..0x7E`, max line length `<= 80`).
- Optional `%` program delimiters, `;` end-of-line comments, balanced non-nested `(...)` comments.
- Word syntax `<letter><signed decimal>` for allowlisted letters `N O G M X Y Z A B C I J K R F S T P H D`.
- Requires at least one command word (excluding `N`/`O`) and `M02`/`M2`/`M30` terminator.

## Verification
- Compile: `env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/gcode-rs274ngc-hdr-pure-gs/gcode_rs274ngc_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/gcode-rs274ngc-hdr-pure-gs/gcode_rs274ngc_hdr_pure_gs_gate.elf --geo 8192,0,0 --region-result`
- Runtime (`env -i PATH=""`): `44/44 PASS` (`overall_ok=1, total=44, pass=44, fail=0, grpA=16, grpB=14, grpC=14, magic=0x47434431`)
- ELF64 SHA-256 (2x det-compile): `8ad522dd3f40f898f0c054f552dce9d9401c8bf5b1fc294f46a03bc610d12ffa`
- 2-run output SHA-256 parity (`32,768 B`): `94f50a58c9df1bbb8dfd5e904a678a770e2af7814c36b18b0ab274f27ad7aa91`
