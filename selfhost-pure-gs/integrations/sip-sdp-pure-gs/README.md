# sip-sdp-pure-gs

Standalone deterministic Pure-GS zero-libc strict RFC 3261 SIP and RFC 4566 SDP session guard gate (`sip_sdp_pure_gs_gate.{gs,elf}`), compiled strictly with `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` without modifying `std/`.

## Architecture & Guarantees

- **Strict linear `s:ints` (zero recursion)**: all loops use bounded `iterate(...)`, and all 70 multi-use intermediate `ints` bindings are lifted into single-use parameter-passing helpers (`fn __l_N(...)`) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.
- **Zero-libc static ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic compilation (`DET=true`), runs cleanly under `env -i PATH=""`.
- **RFC 3261 SIP guard**:
  - Request-line (`INVITE`/`REGISTER`/`ACK`/`BYE`/`CANCEL`/`OPTIONS`, `sip:`/`sips:` URI, exact `SIP/2.0`) and status-line (`100..699`, no CTL).
  - Case-insensitive mandatory headers (`Via`, `From`, `To`, `Call-ID`, `CSeq`, plus `Max-Forwards` for requests).
  - Strict `Max-Forwards` (`0..255`, rejects `0` loop on requests), `CSeq` method match on requests, strict `Content-Length` match against body bytes.
  - Fail-closed CRLF header-injection guard (rejects bare LF, bare CR, embedded NUL, CTL chars, space before `:`) and duplicate `Call-ID`/`CSeq`/`Max-Forwards`/`Content-Length` rejection.
- **RFC 4566 SDP guard**:
  - Mandatory `v=0` required first, strict session/media section ordering (`v < o < s < i/u/e/p < c < b < t < r/z < k < a < m`, only `i/c/b/k/a/m` inside media sections).
  - Required `o=`, `s=`, `t=`, and `c=` (session-level or per-media).
  - `m=` port `0..65535` and protocol restricted to `RTP/AVP` or `RTP/SAVPF`.
  - `a=fingerprint:sha-256` exact 32 colon-separated hex byte pairs (`95` bytes), plus `a=rtpmap:` and `a=fmtp:` format checks.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/sip-sdp-pure-gs/sip_sdp_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sip-sdp-pure-gs/sip_sdp_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verified Metrics

| Metric | Value |
| --- | --- |
| ELF64 size | `103434` bytes |
| ELF64 SHA-256 | `493865653f7bf03e4c85ea2adfc88bdc5958211104b2c7c72bb6c3ced2adb5bf` |
| Determinism (`--det-compile` x2) | `DET=true` |
| Dynamic deps | `INTERP=0 DYNAMIC=0 NEEDED=0` |
| Environment | `env -i PATH=""` |
| Checks (`PASS/TOTAL`) | `40/40` (`SUMMARY: (1, 40, 40, 0, 1, 1, 1, 1397313604)`) |
| 2-run output SHA-256 parity | `True` (`b1a3ecdae3686cafe4e0977119aa46a763aae6ea164a2cc7577ec1f19b93942a`) |
| Input/output ABI | `<Q 8192` + `32768` LE zero bytes -> `32768` LE output bytes |

## Error Codes (`s[4096]`)

- **SIP**: `0`=OK, `1`=ERR_BAD_START_LINE, `2`=ERR_BAD_STATUS_CODE, `3`=ERR_BAD_HEADER, `4`=ERR_CRLF_INJECTION, `5`=ERR_MISSING_HDR, `6`=ERR_DUP_HDR, `7`=ERR_BAD_MAX_FORWARDS, `8`=ERR_MAX_FORWARDS_LOOP, `9`=ERR_CSEQ_MISMATCH, `10`=ERR_CONTENT_LEN_MISMATCH, `11`=ERR_BUF_OVERFLOW.
- **SDP**: `20`=ERR_SDP_BAD_VERSION, `21`=ERR_SDP_BAD_LINE, `22`=ERR_SDP_ORDER, `23`=ERR_SDP_MISSING_REQ, `24`=ERR_SDP_BAD_PORT, `25`=ERR_SDP_BAD_PROTO, `26`=ERR_SDP_BAD_FINGERPRINT, `27`=ERR_SDP_BAD_ATTR.
