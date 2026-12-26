# RTP/RTCP & SRTP Header Guard (Pure-GS, Zero-Libc)

Standalone deterministic RFC 3550 RTP/RTCP framing validator and RFC 3711 SRTP bounds/anti-replay guard under `selfhost-pure-gs/integrations/rtcp-srtp-pure-gs/`, compiled with `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` without modifying `std/`.

## Artifacts
- `rtcp_srtp_pure_gs_gate.gs` — strict linear `s:ints` (`iterate(...)`, zero recursion, zero ternaries returning `ints`, zero signed i32 bit-31 shifts).
- `rtcp_srtp_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`405,770` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — SHA-256 manifest for `README.md`, `rtcp_srtp_pure_gs_gate.elf`, `rtcp_srtp_pure_gs_gate.gs`.

## Scope
- **RFC 3550 RTP**: exact `V=2`, `CC` bounds (`12 + 4*CC <= pkt_len`), extension header (`X=1`) truncation/overrun checks, payload-type allowlist (`{0, 8, 9, 14, 18, 26, 31, 32, 33, 34, 96..127}`, separate from RTCP `200..204`), RFC 3550 padding length (`1..payload_avail`), strict `SSRC != 0`.
- **RFC 3550 RTCP compound**: iterative exact 32-bit word length framing for `SR`/`RR`/`SDES`/`BYE`/`APP` (`200..204`), padding checks, strict `SSRC != 0`, reject empty/truncated/unknown PT/overrun/trailing garbage.
- **RFC 3711 SRTP bounds & anti-replay**: remaining buffer check for `MKI` (`0..128` B) + `auth_tag` (`>= 10` B strict mode) without underflow/truncation, strict `SSRC != 0`, forward delta (`<= 64`) and stale replay window (`<= 64`) bounds.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rtcp-srtp-pure-gs/rtcp_srtp_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rtcp-srtp-pure-gs/rtcp_srtp_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack("<Q", 8192) + b"\x00" * 32768`; stdout is `32,768` bytes (`<8192i`):
- Summary `s[7936..7943]` = `(1, 42, 42, 0, 1, 1, 1, 1381254000)` (magic `0x52544350` `"RTCP"`, `abi_ver=1`).
- Per-check flags `s[7944..7985]`: `42/42 PASS`.
- 2-run compile SHA-256: `4b08fd03d5794bc0c7dad3290fe97b432bfbd155487a8eb2db8d1e7dc2f25200`.
- 2-run execution output SHA-256: `0a55ed7c3bc3e4655f2e2d21bd1126b1545a593e108bc529b01d87d47795c10f`.
