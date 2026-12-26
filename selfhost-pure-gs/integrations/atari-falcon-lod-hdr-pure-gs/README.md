# atari-falcon-lod-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Atari Falcon DSP56001 `.LOD` ASCII loader object files (`_START`, `_DATA P|X|Y|L`, 24-bit hex words, `_END`).

## Artifact
- Source: `atari_falcon_lod_hdr_pure_gs_gate.gs`
- Binary: `atari_falcon_lod_hdr_pure_gs_gate.elf` (17994 bytes, SHA-256 `6b77086b439cf979366b0ddfd4278ed104b1302aed8cb8656c849ca8b085885d`)
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`
- Properties: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`

## Verification
- Self-test: `44/44 PASS` (summary `(1, 44, 44, 0, 16, 14, 14, 0x44535031)` at slots `7936..7943`)
- 2-run execution parity under `env -i PATH=""`: `2346d39e2166a33ff9d6420ba8f957f635910f1d5498ed82e76363f1f2ec3c6f`
