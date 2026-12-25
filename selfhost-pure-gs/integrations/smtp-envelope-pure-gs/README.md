# smtp-envelope-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 5321 SMTP command/state machine, SMTP smuggling & email validation guard, dot-stuffing/un-stuffing codec, and DMARC alignment policy evaluator.

## Files

- `smtp_envelope_pure_gs_gate.gs` — Pure-GS source (zero recursion, strict single-use linear `s:ints` passing, zero edits to `std/`).
- `smtp_envelope_pure_gs_gate.elf` — Deterministic zero-libc ELF64 gate (`15,274` B, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest for `README.md`, `smtp_envelope_pure_gs_gate.gs`, and `smtp_envelope_pure_gs_gate.elf`.

## Scope & Checks (`40/40 PASS`)

1. **SMTP State Machine RFC 5321 (1–10)**: full `INIT -> EHLO -> MAIL -> RCPT -> DATA -> QUIT` flow, reject out-of-order commands (`MAIL` before `EHLO`, `RCPT` before `MAIL`, `DATA` before `RCPT`, `EHLO` after `QUIT`), enforce recipient limit (4 OK / 5th rejected), `RSET` recovery, `QUIT` from `INIT`, unknown command rejection.
2. **SMTP Smuggling & Line Length Guards (11–18)**: valid CRLF-terminated command, reject bare `\n`, bare `\r`, `\n.\n`, `\r.\r\n`, empty command, and `>512` byte line; accept boundary `len=512`.
3. **Email Address Validation (19–26)**: accept `a@b.com`, reject empty, missing `@`, double `@`, CRLF injection, control byte `0x07`, empty local part, empty domain.
4. **Dot-Stuffing / Un-Stuffing (27–30)**: RFC 5321 §4.5.2 `.hi` -> `..hi`, `..hi` -> `.hi`, unchanged `abc`, multiline `a\r\n..b` -> `a\r\n.b`.
5. **DMARC Alignment Policy Evaluator (31–40)**: strict/relaxed organizational domain alignment (including dot-boundary rejection of `notexample.com` vs `example.com`), `PASS` on aligned SPF or DKIM, `p=none|quarantine|reject` decisions.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/smtp-envelope-pure-gs/smtp_envelope_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/smtp-envelope-pure-gs/smtp_envelope_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed with `env -i PATH=""` and stdin `struct.pack("<Q", 8192) + b"\x00" * 32768`.

- ELF64 SHA-256: `5b4811c5eb1a6a5c82bd540963ba29a29e67a828ba50ad4ee966a240040f73ad`
- `DET=true` (`43 ms` / `52 ms`), `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run output SHA-256 parity: `84d37b2ff0f60a9d38481089539f7036d0bb867bd8bd5e6575c3cb2dd5a1daff`
- Summary tuple `s[7936..7943]`: `(1, 40, 40, 0, 1, 1, 1, 1397576784)` (`abi_ver=1`, magic `0x534D5450` `"SMTP"`)
