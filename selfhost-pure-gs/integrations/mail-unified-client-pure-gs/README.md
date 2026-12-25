# mail-unified-client-pure-gs

Unified Pure-GS zero-libc end-to-end mail client gate combining `mail-proto-pure-gs` (`d1e7d65a`), `mail-tls13-pure-gs` (`9c3f877f`), and `effect_seccomp_plan.gs` (`EF_NET_TCP | EF_TIME = 72`) without modifying any upstream directories.

## Files
- `mail_unified_client_gate.gs` — Deterministic E2E SMTP/IMAP4rev2/MIME over TLS 1.3 1-RTT client gate with fail-closed security and seccomp-BPF contract checks (34 checks).
- `mail_unified_client_gate.elf` — Zero-libc static ELF64 binary (`287,258` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — SHA-256 checksums for all files in this directory.

## Read-only Reused Modules
- `../mail-proto-pure-gs/{mail_proto_smtp,mail_proto_imap,mail_proto_mime}.gs`
- `std/{binary,sha256,hmac,hkdf,chacha20,poly1305,smtp_line_parse,imap_tag_parse,base64,quoted_printable}`
- `../tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs`
- `../tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs`
- `../../gates/effect-seccomp/effect_seccomp_plan.gs`

## Build & Verify
```text
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mail-unified-client-pure-gs/mail_unified_client_gate.gs \
  selfhost-pure-gs/integrations/mail-unified-client-pure-gs/mail_unified_client_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
```

## Runtime Summary (`env -i PATH=""`)
- Wire ABI: stdin `[16384 u32 LE, 0 u32 LE]` + `16384` i32 LE (`65,536` B); stdout `16384` i32 LE (`65,536` B).
- `s[10240..10247] = [1, 34, 34, 0, 1, 1, 1, 72]` (`ok=1`, `34/34 PASS`, `first_fail=0`, `smtp=1`, `imap=1`, `sec=1`, `seccomp_mask=72`).
- 2-run SHA-256 output parity: `826503c359581b23443f816e3a8f38704405aad0b82e9cf3fb53698bede3a72c` (`PASS`).

## Verification Coverage (34/34)
1. **Seccomp-BPF (`EF_NET_TCP | EF_TIME = 72`, 1–6)**: `socket(SOCK_STREAM)` and `clock_gettime` allowed (77 BPF insns); `execve`, `openat`, `SOCK_DGRAM`, unknown bit `512` denied.
2. **TLS 1.3 1-RTT handshake (7–10)**: `ClientHello` -> `ServerHello` -> `EncryptedExtensions`/`Certificate`/`CertificateVerify` -> `ServerFinished` -> `CONNECTED`.
3. **E2E SMTP + MIME over TLS 1.3 1-RTT (11–20)**: `EHLO` (`250-`/`250 `), `STARTTLS` + TLS 1.3 precondition, `AUTH PLAIN` (`334`), creds (`235`), `MAIL FROM`, `RCPT TO`, `DATA`, 2-part MIME build/parse + strict Base64, dot-stuff -> TLS 1.3 seal/open -> dot-destuff + EOD `\r\n.\r\n`, `QUIT`.
4. **E2E IMAP4rev2 over TLS 1.3 1-RTT (21–26)**: `CAPABILITY` untagged, `LOGIN`, `SELECT INBOX`, `FETCH` + literal bounds, `STORE` + tagged classify, `LOGOUT`.
5. **Fail-closed negative scenarios (27–34)**: `AUTH PLAIN` before TLS rejected, AEAD ciphertext/tag tamper rejected, TLS 1.3 `DOWNGRD\x01` downgrade rejected, SMTP & IMAP CRLF injection rejected (`-3`), truncated MIME multipart missing closing boundary rejected, invalid SMTP reply/IMAP tag/literal overflow rejected, forbidden syscalls (`execve`, `openat`, `SOCK_DGRAM`, `pipe2`) rejected by seccomp plan.
