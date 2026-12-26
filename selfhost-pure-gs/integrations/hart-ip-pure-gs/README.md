# hart-ip-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for **HART-IP**:

- **8-byte header framing**: `version == 1`, `MsgType` allowlist (`0` Request, `1` Response, `2` Publish-Notification, `15` NAK), `MsgID` allowlist (`0` SessionInit, `1` SessionClose, `2` KeepAlive, `3` PassThrough, `128` DirectPDU), reserved `Status` bits (`0x70`) == 0 (and `Status == 0` for Requests), `Sequence` BE16 extraction, `MsgLength` in `8..1024` matching exact buffer size.
- **Payload & security guards**: `SessionInit` exact length (`13`), `master_type` (`0`/`1`), inactivity timer bounds (`1..3600000` ms); exact `8`-byte length for `SessionClose`/`KeepAlive`; `PassThrough`/`DirectPDU` delimiter frame-type allowlist (`BACK`/`STX`/`ACK`), short/long address framing and `byte_count` bounds; `ro_mode=1` anti-write guard rejecting HART write commands on Request frames (`MsgType == 0`).

Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hart-ip-pure-gs/hart_ip_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hart-ip-pure-gs/hart_ip_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

ABI: stdin `u64_le(16384)` + `16384 * 8` zero bytes; stdout `65536` bytes (`16384` `i32_le`).

- `s[16000]` = `overall_ok` (`1` = ALL PASS)
- `s[16001]` = `checks_passed` (`42`)
- `s[16002]` = `checks_total` (`42`)
- `s[16003]` = `first_fail_id` (`0`)
- `s[16004]` = `hdr_ok` (`1`, checks `1..21`)
- `s[16005]` = `pay_ok` (`1`, checks `22..42`)
- `s[16006]` = magic `1212240433` (`0x48415231` `"HAR1"`)
- `s[4096..4137]` = per-check PASS (`1`) / FAIL (`0`) flags

## Verified Artifacts

- `hart_ip_pure_gs_gate.elf`: `16,890` bytes, SHA-256 `f368e852278f067cbe47109b01d696f0cfb64d1c517d40a345e76da08e01db06`
- `DET_BUILD=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- `env -i PATH=""` self-test: `42/42 PASS`, 2-run stdout SHA-256 parity `b9398c95b71a69ab6e77a13ddf6b651f55afc51b62e0ae1fcecf9fa3d5db9fd9`
