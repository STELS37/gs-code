# Pure-GS Zero-Libc HP-GL/2 Plotter Command Stream Validator

Standalone deterministic zero-libc Pure-GS subsystem under `selfhost-pure-gs/integrations/hp-gl2-plotter-hdr-pure-gs/`.
Zero edits to `std/`.

## Artifacts
- `hp_gl2_plotter_hdr_pure_gs_gate.gs` — strict linear `s:ints` S1 source (flat `iterate(...)`, zero recursion, no bit-31 signed shifts).
- `hp_gl2_plotter_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`17850` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — SHA-256 digests for all files in this directory.

## Validation Rules
- Semicolon-delimited 2-uppercase-letter opcodes: `IN`, `DF`, `IP`, `SC`, `SP`, `PW`, `PT`, `PA`, `PR`, `PU`, `PD`, `VS`, `LT`, `PG`.
- Requires leading `IN;` initialization.
- Optional whitespace (` `, `\t`, `\r`, `\n`) between commands and numeric tokens; rejects forbidden control bytes (`< 32` except HT/LF/CR, or `>= 127`).
- Numeric argument validation (optional sign, digits, optional single decimal point) with comma/space separation; tracks total command and `SP` pen-select counts.

## Verification
- Compile: `env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/hp-gl2-plotter-hdr-pure-gs/hp_gl2_plotter_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/hp-gl2-plotter-hdr-pure-gs/hp_gl2_plotter_hdr_pure_gs_gate.elf --geo 8192,0,0 --region-result`
- Runtime (`env -i PATH=""`): `44/44 PASS` (`overall_ok=1, total=44, pass=44, fail=0, grpA=16, grpB=14, grpC=14, magic=0x48504732`)
- ELF64 SHA-256 (2x det-compile): `404ffc78a70b0c2d3f087b55e1ceea9cb4f290631352ea974d92f5e9fb510f0b`
- 2-run output SHA-256 parity (`32,768 B`): `7637f8e9fdedbbfa0b1d30202c286d90d2966b763b667576c1947a011aef5362`
