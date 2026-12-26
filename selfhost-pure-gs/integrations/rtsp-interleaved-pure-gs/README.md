# rtsp-interleaved-pure-gs

Standalone deterministic Pure-GS zero-libc subsystem implementing a strict **RFC 2326 / RFC 7826 RTSP** request/status parser and **TCP interleaved binary frame** security verifier (single flat FSM, zero nested `iterate`):

- **RTSP framing**:
  - Exact `RTSP/1.0` or `RTSP/2.0` version enforcement (rejects HTTP/1.1, unknown versions).
  - Method allowlist: `OPTIONS`, `DESCRIBE`, `SETUP`, `PLAY`, `PAUSE`, `TEARDOWN`.
  - Status code range `100..599`.
  - Strict `\r\n` terminator (rejects bare `\n` and `\r` smuggling).
  - Mandatory numeric `CSeq`, duplicate `Content-Length` rejection, exact body length match, header count cap (`<= 32`).
  - URI/header control-byte & NUL rejection, `../` path traversal rejection in `rtsp://` URIs.
- **Interleaved TCP binary frame**:
  - Magic `$` (`0x24`), 1-byte `channel` (`0..255`, even/odd RTP/RTCP parity extracted), BE16 `length <= 16384` anti-DoS cap, exact buffer length match.

## Verification

Compiled with:
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rtsp-interleaved-pure-gs/rtsp_interleaved_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rtsp-interleaved-pure-gs/rtsp_interleaved_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
```

Runs 42 self-checks under `env -i PATH=""` with stdin `struct.pack("<Q", 8192) + bytes(32768)` and reports summary `<8i` at byte offset `31744` (word index `7936`) and per-check flags at word indices `7944..7985`.
