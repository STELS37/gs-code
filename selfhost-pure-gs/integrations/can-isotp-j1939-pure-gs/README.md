# ISO 15765-2 ISO-TP, SAE J1939 & CANopen SDO Pure-GS Zero-Libc Guard (`BL-051`)

Standalone deterministic Pure-GS zero-libc parser and security verifier under `selfhost-pure-gs/integrations/can-isotp-j1939-pure-gs/` (no `std/` imports or modifications, strict linear `s:ints`, no recursion, no signed i32 bit-31 shifts).

## Build
```sh
gs_driver_p3.elf --det-compile can_isotp_j1939_pure_gs_gate.gs can_isotp_j1939_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## ABI
Single region `s` (4096 `i32` words, 16384 bytes LE; stdin prefixed with `u64(4096)`):
- `s[2048]`: magic `1128353354` (`"CANJ"`)
- `s[2049]`: `op` (`1` ISO-TP verify, `2` J1939 29-bit ID verify/PGN, `3` CANopen SDO verify, `99` selftest)
- `s[2050..2052]`: `frame_len`/`can_id`, `expected_sn`, `fd_mode`
- `s[2064..2127]`: frame bytes (`0..255`)
- `s[4080..4084]`: `ok`, `err_code`, `out_val`, `selftest_passed`, `selftest_total`

## Coverage (44/44 selftest checks)
- **ISO 15765-2 ISO-TP**: PCI nibble `0..3` (SF/FF/CF/FC), CAN 2.0 SF `1..7`, CAN-FD SF escape `0` + len `8..62`, FF 12-bit/32-bit anti-DoS cap `8..4095`, CF `SN 0..15` rollover check, FC `FS` allowlist (`0..2`) & valid `STmin`, reserved PCI (`>=4`) and truncation rejection.
- **SAE J1939**: 29-bit ID bounds (`<=0x1FFFFFFF`), rejects `EDP=1`, PGN extraction for PDU1 (`PF<240`) vs PDU2 (`PF>=240`), rejects `SA=0xFE` (null) and `SA=0xFF` (global).
- **CANopen SDO**: exact 8-byte frame check, `cs` allowlist (rejects reserved `cs=7`), abort code class validation (`b0=0x80`).

## Verification
- `ELF64`: ` B`, sha256 `` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `env -i PATH=""` selftest (`op=99`): ``
