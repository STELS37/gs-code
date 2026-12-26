# PTP IEEE 1588-2019 Pure-GS Zero-Libc Security Verifier Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for IEEE 1588-2019 PTPv2 (`selfhost-pure-gs/integrations/ptp-ieee1588-pure-gs/`). Zero edits to `std/`.

## Scope
- **34-byte common header**: `versionPTP == 2` enforcement, `messageType` allowlist (`0x0` Sync, `0x1` Delay_Req, `0x2` Pdelay_Req, `0x3` Pdelay_Resp, `0x8` Follow_Up, `0x9` Delay_Resp, `0xB` Announce), exact `messageLength == buf_len` check, `domainNumber <= 127`, `controlField` consistency.
- **Announce & time-jump guards**: `originTimestamp` nanoseconds `< 1000000000`, `correctionField` 48-bit scaled-ns jump guard (positive/negative bounds, no signed i32 bit-31 shifts), `priority1`/`priority2` bounds (`1..254`), `clockClass` validity (`!= 0`, `!= 255`, `<= 248`), non-zero/non-`0xFF` `grandmasterIdentity`, `stepsRemoved <= 255`, Announce reserved byte `== 0`.
- **Trailing TLV extension guard**: header bounds (`pos + 4 <= end_off`), reject zero-length TLV, reject odd-length TLV, value truncation/overflow guard, max TLV count cap (`<= 8`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ptp-ieee1588-pure-gs/ptp_ieee1588_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ptp-ieee1588-pure-gs/ptp_ieee1588_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Results
- Binary: `ptp_ieee1588_pure_gs_gate.elf` (`18,938 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- ELF SHA-256: `d481ac5dc8c44655fd0df52aba8395faad2102e014cf82cb45538fa40e4c48bb`
- Summary ABI (`env -i PATH=""`): `overall=1 passed=44 total=44 first_fail=0 hdr=1 ann=1 tlv=1 magic=0x50545032`
- 2-run output parity (`32,768 B`): `b8137f2492ffe35266d5037dbd4d8170dc1c7a0e107e8d7180d39be2214c3b55`
