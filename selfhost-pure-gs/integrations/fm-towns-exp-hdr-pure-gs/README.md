# fm-towns-exp-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Fujitsu FM Towns PharLap `.EXP` (`"MP"` / `"P3"`) 32-bit DOS extender executable headers.

## Artifact
- Source: `fm_towns_exp_hdr_pure_gs_gate.gs`
- Binary: `fm_towns_exp_hdr_pure_gs_gate.elf` (12538 bytes, SHA-256 `4f5345c8539a0791a60e01c28a7a009e53b202d1436037a235a6e8de6a010b2c`)
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`
- Properties: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`

## Verification
- Self-test: `44/44 PASS` (summary `(1, 44, 44, 0, 16, 14, 14, 0x50334558)` at slots `7936..7943`)
- 2-run execution parity under `env -i PATH=""`: `f76b8fa9778dfa20a7b0a18b8c34ff148e64faf90293ccadd19b6d5c182bc26e`
