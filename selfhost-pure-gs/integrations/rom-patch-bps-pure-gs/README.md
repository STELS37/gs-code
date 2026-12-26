# rom-patch-bps-pure-gs

Standalone pure-GS zero-libc ELF64 validator for BPS binary patches (`"BPS1"` header, bijective base-128 VLQ sizes & action stream, and 12-byte CRC32 footer).

## Artifact
- Source: `rom_patch_bps_pure_gs_gate.gs`
- Binary: `rom_patch_bps_pure_gs_gate.elf` (19802 bytes, SHA-256 `04f8f1ce92fc175e2a1274bcfbef8aab1beccd3bd3951a8451c92b275250ce76`)
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`
- Properties: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`

## Verification
- Self-test: `44/44 PASS` (summary `(1, 44, 44, 0, 16, 14, 14, 0x42505331)` at slots `7936..7943`)
- 2-run execution parity under `env -i PATH=""`: `97048baa9aaeda2156b54ace812dd46a5c1ee55df0def8002864fe882e7dbfec`
