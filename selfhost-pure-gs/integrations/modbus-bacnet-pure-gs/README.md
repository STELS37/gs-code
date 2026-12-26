# Modbus TCP/RTU & BACnet/IP Pure-GS Zero-Libc Guard (`BL-051`)

Standalone deterministic Pure-GS zero-libc parser and security verifier under `selfhost-pure-gs/integrations/modbus-bacnet-pure-gs/` (no `std/` imports or modifications, strict linear `s:ints`, no recursion).

## Build
```sh
gs_driver_p3.elf --det-compile modbus_bacnet_pure_gs_gate.gs modbus_bacnet_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## ABI
Single region `s` (4096 `i32` words, 16384 bytes LE; stdin prefixed with `u64(4096)`):
- `s[2048]`: magic `1296187970` (`"MBBN"`)
- `s[2049]`: `op` (`1` Modbus TCP verify, `2` Modbus RTU verify, `3` BACnet/IP verify, `4` CRC-16/Modbus, `99` selftest)
- `s[2050]`: `frame_len`
- `s[2064..2575]`: frame bytes (`0..255`)
- `s[4080..4084]`: `ok`, `err_code`, `out_val`, `selftest_passed`, `selftest_total`

## Coverage (44/44 selftest checks)
- **Modbus TCP**: MBAP 7-byte header (`protocol_id=0`, `len 2..254`, exact length match, `unit_id 0..247`), strict FC allowlist (`1,2,3,4,5,6,15,16`, denies FC8/FC17/FC43), register/coil quantity bounds & address overflow guard, FC5 coil-value check (`0x0000`/`0xFF00`), FC15/FC16 exact `byte_count` consistency, truncated frame rejection.
- **Modbus RTU**: CRC-16/Modbus (`0xA001` reflected, known vector `01 03 00 00 00 0A -> 0xCDC5`), CRC mismatch, unit_id bounds, FC allowlist, truncated frame rejection.
- **BACnet/IP**: BVLC type `0x81`, allowed functions (`0x0A, 0x0B, 0x04, 0x05`), exact 16-bit length match, NPDU version `0x01`, DNET/SNET & DLEN/SLEN bounds, hop count `1..255`, truncated/oversized frame rejection.

## Verification
- `ELF64`: ` B`, sha256 `` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `env -i PATH=""` selftest (`op=99`): ``
