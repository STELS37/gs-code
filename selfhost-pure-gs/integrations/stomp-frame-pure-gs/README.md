# stomp-frame-pure-gs

Standalone deterministic Pure-GS zero-libc subsystem implementing a strict **STOMP 1.2** wire protocol parser and security verifier:

- Strict 15-command allowlist (`CONNECT`, `STOMP`, `SEND`, `SUBSCRIBE`, `UNSUBSCRIBE`, `ACK`, `NACK`, `BEGIN`, `COMMIT`, `ABORT`, `DISCONNECT`, `CONNECTED`, `MESSAGE`, `RECEIPT`, `ERROR`), rejecting unknown and lowercase commands.
- Consistent `LF` or `CRLF` line endings (rejects bare `CR` and mixed EOL smuggling).
- Strict `key:value` header parser: non-empty key, mandatory `:`, allowed escapes only (`\r`, `\n`, `\c`, `\\`), rejects raw control bytes (`< 0x20`, `0x7F`), rejects duplicate header keys, enforces `<= 32` header cap.
- Security guards: exact `content-length` matching (`0..65536`, digits only), mandatory trailing `\x00` terminator, rejects interior NUL/trailing non-NUL garbage without `content-length`, requires `destination` on `SEND` and `SUBSCRIBE`.

## Verification

Compiled with:
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/stomp-frame-pure-gs/stomp_frame_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/stomp-frame-pure-gs/stomp_frame_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
```

Runs 42 self-checks under `env -i PATH=""` with stdin `struct.pack("<Q", 8192) + bytes(32768)` and reports summary `<8i` at byte offset `31744` (word index `7936`) and per-check flags at word indices `7944..7985`.
