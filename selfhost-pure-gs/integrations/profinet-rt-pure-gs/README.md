# profinet-rt-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for **PROFINET RT / DCP (Ethertype `0x8892` payload)**:

- **FrameID allowlist & RT framing**: `RT_CLASS_3` (`0x0100..0x0FFF`), `RT_CLASS_1` (`0xC000..0xF7FF`), Alarm High/Low (`0xFC01`/`0xFE01`), DCP (`0xFEFC..0xFEFF`). Rejects reserved/undefined FrameIDs. Verifies trailing 4-byte `APDUStatus` (`CycleCounter`, `DataStatus` reserved bits `0x08`/`0x40` == 0, `TransferStatus == 0x00`).
- **DCP header & Block TLV guards**: `ServiceID` allowlist (`3` Get, `4` Set, `5` Identify), `ServiceType` (`0` Request, `1` ResponseOK, `5` ResponseNotSupported), exact `12 + DCPDataLength == buf_len`, 2-byte block padding alignment, `block_len <= DCPDataLength`, anti-DoS block count cap (`<= 16`), and `ro_mode=1` anti-Set guard (`ServiceID == 4` rejected).

Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/profinet-rt-pure-gs/profinet_rt_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/profinet-rt-pure-gs/profinet_rt_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

ABI: stdin `u64_le(16384)` + `16384 * 8` zero bytes; stdout `65536` bytes (`16384` `i32_le`).

- `s[16000]` = `overall_ok` (`1` = ALL PASS)
- `s[16001]` = `checks_passed` (`42`)
- `s[16002]` = `checks_total` (`42`)
- `s[16003]` = `first_fail_id` (`0`)
- `s[16004]` = `rt_ok` (`1`, checks `1..21`)
- `s[16005]` = `dcp_ok` (`1`, checks `22..42`)
- `s[16006]` = magic `1347309617` (`0x504e5031` `"PNP1"`)
- `s[4096..4137]` = per-check PASS (`1`) / FAIL (`0`) flags

## Verified Artifacts

- `profinet_rt_pure_gs_gate.elf`: `19,322` bytes, SHA-256 `4694b9cf0adda6311c31842103ccd8e9527469f77b34a49fcb5231e636fb0c21`
- `DET_BUILD=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- `env -i PATH=""` self-test: `42/42 PASS`, 2-run stdout SHA-256 parity `c4d8a2831de6e67039dc44fefcad91134080835de6d9f96c79539bb6bd215737`
