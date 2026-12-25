# rtp-srtp-pure-gs

Standalone deterministic **Pure-GS zero-libc** subsystem implementing:
- **RFC 3550 RTP** parser & security validator (`V=2`, `CC` CSRC bounds, extension header length bounds, padding validation, RTCP-colliding payload-type `72..76` guard per RFC 5761).
- **RFC 3550 RTCP** compound packet parser (32-bit word alignment, `V=2`, PT range `192..213`, packet length bounds, padding validation).
- **RFC 3711 §3.3.1 SRTP** estimated packet index `(ROC, SEQ)` rollover math.
- **SRTP 64-packet anti-replay sliding window** (rejects duplicates and too-old packets, handles forward jumps).
- **Constant-time Auth Tag verification** (no early exit, absolute-diff accumulator, rejects invalid tag lengths).

Zero recursion, strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rtp-srtp-pure-gs/rtp_srtp_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rtp-srtp-pure-gs/rtp_srtp_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/rtp-srtp-pure-gs/SHA256SUMS
```

## Region ABI (`s`: 8192 `i32` words, 32768 bytes LE)
- `s[0..511]`: input RTP/RTCP byte buffer (1 byte per `i32` word, masked `& 255`)
- `s[512..543]`: expected auth tag bytes (up to 32)
- `s[544..575]`: received auth tag bytes (up to 32)
- `s[1024..1044]`: error code, RTP/RTCP fields, SRTP `(ROC, s_l, v)`, anti-replay metadata, auth tag `(diff, ok)`
- `s[2048..2111]`: 64-packet anti-replay sliding window (`diff 0..63`)
- `s[7936..7943]`: summary tuple `(overall_ok, passed, total, last_fail, rtp_ok, srtp_ok, abi_ver=1, magic=0x52545053 "RTPS")`
- `s[7944..7983]`: per-check `PASS(1)/FAIL(0)` flags (`1..40`)

## Checks Breakdown (`40/40 PASS`)
- `1–12`: RFC 3550 RTP parser & bounds guards
- `13–20`: RFC 3550 RTCP compound packet parser
- `21–28`: RFC 3711 §3.3.1 SRTP packet index / ROC rollover math
- `29–35`: 64-packet anti-replay sliding window
- `36–40`: Constant-time auth tag verification
