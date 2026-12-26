# IEEE 1815 DNP3 & IEC 60870-5-104 SCADA Pure-GS Zero-Libc Guard (`BL-051`)

Standalone deterministic Pure-GS zero-libc parser and security verifier under `selfhost-pure-gs/integrations/dnp3-iec104-pure-gs/` (no `std/` imports or modifications, no duplication of `modbus-bacnet-pure-gs/`, strict linear `s:ints`, no recursion, no signed i32 bit-31 shifts).

## Build
```sh
gs_driver_p3.elf --det-compile dnp3_iec104_pure_gs_gate.gs dnp3_iec104_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## ABI
Single region `s` (4096 `i32` words, 16384 bytes LE; stdin prefixed with `u64(4096)`):
- `s[2048]`: magic `1145981251` (`"DNIC"`)
- `s[2049]`: `op` (`1` DNP3 verify, `2` IEC 104 verify, `3` CRC-16/DNP3, `99` selftest)
- `s[2050]`: `frame_len`
- `s[2064..2575]`: frame bytes (`0..255`)
- `s[4080..4084]`: `ok`, `err_code`, `out_val`, `selftest_passed`, `selftest_total`

## Coverage (44/44 selftest checks)
- **IEEE 1815 DNP3**: exact `0x05 0x64` sync, `len 5..255`, exact wire-length formula across 16-byte payload blocks, strict read-only `ctrl` DIR/PRM/FCV/FC allowlist (rejects deprecated FC=1, reserved FC, invalid FCV, secondary RES=1, broadcast source `0xFFFF`), real CRC-16/DNP3 (`0xA6BC` reflected, init `0x0000`, xorout `0xFFFF`, check vector `"123456789" -> 0xEA82`) on 8-byte header & all payload blocks.
- **IEC 60870-5-104 APCI**: exact `0x68` start byte, `len 4..253` exact match, I-frame (even LSB Tx/Rx seq), S-frame (`0x01`, `len=4`, even Rx LSB), U-frame allowlist (`STARTDT`/`STOPDT`/`TESTFR`, zero reserved bytes), malformed control & truncation rejection.

## Verification
- `ELF64`: ` B`, sha256 `` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `env -i PATH=""` selftest (`op=99`): ``
