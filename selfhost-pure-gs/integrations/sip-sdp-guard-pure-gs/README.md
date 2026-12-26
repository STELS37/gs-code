# SIP & SDP Invite Guard (`sip-sdp-guard-pure-gs`)

Standalone deterministic Pure-GS zero-libc RFC 3261 SIP request/response framing guard and RFC 8866 SDP session descriptor verifier.

## Guarantees
- Strict linear `s:ints`, zero recursion, zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- **SIP RFC 3261**: method allowlist (`INVITE`, `ACK`, `BYE`, `CANCEL`, `REGISTER`, `OPTIONS`), strict `SIP/2.0` version (and 100..699 response codes), CRLF-only line endings (rejects bare CR/LF header smuggling), control-byte rejection, mandatory headers (`Via`, `From`, `To`, `Call-ID`, `CSeq`, `Content-Length`), duplicate `Content-Length` rejection, exact body length match, and `Max-Forwards <= 70`.
- **SDP RFC 8866**: requires `v=0` first line, strict ordered `o=`, `s=`, `c=`, `t=`, `m=` lines, port bounds (`1..65535`), media count cap (`<= 4`), control-byte rejection, and strict `a=rtpmap:<pt> <enc>/<rate>` validation.
- **ABI**: `region=8192` int32 words (`32768 B`), summary tuple at `s[7936..7943]` (`magic=0x53495053` `"SIPS"`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sip-sdp-guard-pure-gs/sip_sdp_guard_pure_gs_gate.gs \
  /tmp/sip_sdp_guard_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/sip-sdp-guard-pure-gs/SHA256SUMS
```
