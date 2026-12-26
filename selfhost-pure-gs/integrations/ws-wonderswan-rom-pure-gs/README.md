# ws-wonderswan-rom-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Bandai WonderSwan / WonderSwan Color (`.ws` / `.wsc`) 16-byte ROM footer headers (`BL-051`).

## Checks Enforced
- Minimum buffer length `buf_len >= 16` (error `1`)
- Reset vector far jump opcode `0xEA` at offset `0x00` (error `2`)
- Reserved byte `0x05 == 0x00` (error `3`)
- `color_flag` (`0x07`) in `{0x00, 0x01}` (error `4`)
- `rom_size` (`0x0A`) in `[0x00, 0x09]` (error `5`)
- `save_type` (`0x0B`) in `{0x00..0x05, 0x10, 0x20, 0x50}` (error `6`)
- `flags` (`0x0C`) in `[0x00, 0x0F]` (error `7`)
- `mapper` (`0x0D`) in `{0x00, 0x01}` (error `8`)
- Extracts LE16 `checksum` (`0x0E..0x0F`) into `VAL`

## ABI (Region 0, 4096 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot)
- Output: `[0]=1465078099` (`"WSRM"`), `[1]=OK`, `[2]=ERR`, `[3]=VAL` (`checksum`), `[4]=PASS`, `[5]=TOTAL`

## Build & Verify
```sh
gs_driver_p3.elf --det-compile ws_wonderswan_rom_pure_gs_gate.gs ws_wonderswan_rom_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
