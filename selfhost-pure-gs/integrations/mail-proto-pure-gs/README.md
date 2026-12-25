# mail-proto-pure-gs

Deterministic Pure-GS zero-libc state machines for SMTP (RFC 5321), IMAP4rev2 (RFC 9051), and MIME (RFC 2045/2046), complementing `mail-tls13-pure-gs` (`9c3f877f`) without modifying `std/`.

## Files
- `mail_proto_smtp.gs` — RFC 5321 SMTP state machine (`EHLO`, `AUTH PLAIN`, `MAIL FROM`, `RCPT TO`, `DATA`, dot-stuffing/destuffing, `QUIT`, reply-code and multiline continuation parser, CRLF injection guard).
- `mail_proto_imap.gs` — RFC 9051 IMAP4rev2 state machine (`TAGGED`/`UNTAGGED`/`CONTINUATION` response classifier, `LOGIN`, `SELECT`, `FETCH`, `STORE`, `LOGOUT`, tag and literal bounds validation, CRLF injection guard).
- `mail_proto_mime.gs` — RFC 2045/2046 MIME subsystem (boundary validation, 2-part multipart builder/parser, strict Base64 validator reusing `std/base64`, strict Quoted-Printable validator reusing `std/quoted_printable`).
- `mail_proto_pure_gs_gate.gs` — Deterministic self-test & negative-tamper gate (36 checks).
- `mail_proto_pure_gs_gate.elf` — Zero-libc static ELF64 gate (`81770` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, SHA-256 `bd6cabd526c8e029cb1edafdf3268d33b306e786813af5b1c4e9063c05e39f1f`).

## Read-only Reused Modules
- `std/smtp_line_parse`
- `std/imap_tag_parse`
- `std/base64`
- `std/quoted_printable`

## Build & Verify
```text
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mail-proto-pure-gs/mail_proto_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mail-proto-pure-gs/mail_proto_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
```

## Wire ABI (`--region-result`)
- Stdin: 8-byte header (`[16384 u32 LE, 0 u32 LE]`) + `16384` signed 32-bit LE ints (`65536` bytes).
- Stdout: raw `16384` signed 32-bit LE ints (`65536` bytes).
- Summary `s[10240..10247]`: `[ok=1, passed=36, total=36, first_fail=0, smtp_ok=1, imap_ok=1, mime_ok=1, neg_ok=1]`.
- 2-run SHA-256 output parity (`env -i PATH=""`): `4f707f90d55caa2b8efe92f874909a92edf7fda29746897e23efbcb6e7c4ced1` (`PASS`).

## Verification Coverage (36/36)
1. **SMTP (1–12)**: `EHLO` multiline `250-`/`250 `, `AUTH PLAIN` `334`/`235`, `MAIL FROM`, `RCPT TO` (`250`/`251`), `DATA` `354`, dot-stuffing/destuffing, EOD `\r\n.\r\n`, `QUIT` `221`; negative: CRLF injection, invalid codes (`199`, `600`) & separator (`:`), multiline mismatch & out-of-order transitions.
2. **IMAP4rev2 (13–24)**: `TAGGED`/`UNTAGGED`/`CONTINUATION` classification, `LOGIN`, `SELECT`, `FETCH` + literal bounds, `STORE`, `LOGOUT`; negative: invalid tag chars (`*`, `(`), oversized/empty tags, literal overflow/negative, out-of-order `SELECT`/`FETCH`/`STORE`, CRLF injection.
3. **MIME (25–36)**: boundary validation, 2-part multipart build/parse, `std/base64` roundtrip (`"Hello"` -> `"SGVsbG8="`), strict Base64 & QP validators; negative: empty/oversized/space boundary, truncated multipart, Base64 bad byte/len & non-canonical padding (`TR==`, `ABB=`), QP lowercase hex/truncated/control byte.
