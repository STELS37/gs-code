# IMAP4rev2 (RFC 9051) Parser & Security Guard (Pure-GS, Zero-Libc)

Standalone deterministic pure-GS zero-libc subsystem implementing RFC 9051 IMAP4rev2 response framing (tagged/untagged/continuation, `OK`/`NO`/`BAD`), state machine (`NOT_AUTH -> AUTH -> SELECTED -> LOGOUT`) with `STARTTLS`/`LOGINDISABLED` downgrade protection, `{N}\r\n` literal bounds checking, `UID`/`UIDVALIDITY`/`FLAGS` metadata validation, and fail-closed security guards (bare CR/LF, CRLF/command injection, unmatched quotes/parens, control bytes, and modified UTF-7 rejection).

Uses pure `iterate(...)` loops (zero recursion) and strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`. Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/imap4-guard-pure-gs/imap4_guard_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/imap4-guard-pure-gs/imap4_guard_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed with `env -i PATH=""` and stdin `struct.pack("<Q", 8192) + b"\x00" * 32768`.

- ELF64 size: `20,586 B`
- ELF64 SHA-256: `b3c2c9b2728da09addd0a424cd0b1e5ac5606fd667bcfe28cfbe9ac1c4daff57`
- `DET=true` (`51 ms` compile; `1.2 ms` / `1.2 ms` runtime), `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run output SHA-256 parity: `3c0609d07069e61a4355e7d82ce80d54c320e33b7d46b6e74480038f390cb684`
- Summary tuple `s[7936..7943]`: `(1, 40, 40, 0, 1, 1, 1, 1229799732)` (`abi_ver=1`, magic `0x494D4134` `"IMA4"`)
- Checks `s[7944..7983]`: `40/40 PASS` (10 framing/tags, 12 state-machine/STARTTLS, 8 literal/UID/FLAGS, 10 CRLF/quotes/parens/UTF-7/ctrl)
