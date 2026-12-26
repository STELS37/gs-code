# hp-ux-som-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for HP-UX PA-RISC SOM executable 128-byte headers (`system_id`, `a_magic`, `version_id`, space/subspace table bounds, 16-bit split XOR checksum).

## Artifact
- Source: `hp_ux_som_hdr_pure_gs_gate.gs`
- Binary: `hp_ux_som_hdr_pure_gs_gate.elf` (15882 bytes, SHA-256 `f0358476d5c20af9df07ea70b9be072698ddda3ebb7333c853298e5edf2be60b`)
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`
- Properties: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`

## Verification
- Self-test: `44/44 PASS` (summary `(1, 44, 44, 0, 16, 14, 14, 0x534F4D31)` at slots `7936..7943`)
- 2-run execution parity under `env -i PATH=""`: `b078a9835b714324649260e463b852f62105e7410b771e018997ea1707161a25`
