# mail-tls13-pure-gs

Unified deterministic zero-libc Pure-GS client gate (`mail_tls13_unified_gate.{gs,elf}`) combining SMTP STARTTLS / Submission (RFC 5321), IMAP4rev1 (RFC 9051), TLS 1.3 1-RTT (`tls13_x25519_1rtt_gate`, `1cf96682`), and the `EF_NET_TCP | EF_TIME` (`72`) `seccomp-BPF` contract (`effect_seccomp_plan.gs`, `7ec15ad`).

## Read-only Reused Modules
- `std/smtp_line_parse` (RFC 5321 line/reply validation + CRLF injection guard)
- `std/imap_tag_parse` (RFC 9051 tag/literal validation)
- `std/{binary,sha256,hmac,hkdf,chacha20,poly1305}`
- `selfhost-pure-gs/integrations/tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs`
- `selfhost-pure-gs/integrations/tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs`
- `selfhost-pure-gs/gates/effect-seccomp/effect_seccomp_plan.gs`

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mail-tls13-pure-gs/mail_tls13_unified_gate.gs \
  selfhost-pure-gs/integrations/mail-tls13-pure-gs/mail_tls13_unified_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
```

- Binary: `mail_tls13_unified_gate.elf` (`258,874` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: `8fd79187948785afc7f2d9a0885a2e0c7b7f02d6800874d5b04ec5425afa8cb9`
- Runtime (`env -i PATH=""`): `s[10240..10247] = [1, 28, 28, 0, 1, 1, 1, 72]` (`28/28 PASS`, `first_fail=0`, `smtp=1`, `imap=1`, `security=1`, `seccomp_mask=72`)
- 2-run output SHA-256 parity: `cfe52e3f4b6f2b70475dc3877db7e9169fee9516c55298845328df243d2be01c` (`PASS`)

## Verification Coverage (28/28)
1. Seccomp-BPF (`EF_NET_TCP | EF_TIME = 72`): checks 1–6 (`socket` `SOCK_STREAM` & `clock_gettime` allowed with 77 BPF insns; `execve`, `openat`, `SOCK_DGRAM`, unknown bit `512` denied).
2. TLS 1.3 1-RTT handshake (RFC 8446 + RFC 7748 §6.1): checks 7–10 (`START -> WAIT_SH -> WAIT_EE -> WAIT_CV -> WAIT_FINISHED -> CONNECTED`).
3. SMTP STARTTLS / Submission over TLS 1.3 1-RTT: checks 11–17 (`EHLO`, `STARTTLS`, `AUTH PLAIN`, `MAIL FROM`, `RCPT TO`, `DATA`, `QUIT`).
4. IMAP4rev1 over TLS 1.3 1-RTT: checks 18–22 (`CAPABILITY`, `LOGIN`, `SELECT`, `FETCH` + literal bounds, `LOGOUT` + `CLOSED`).
5. Security / fail-closed negative tests: checks 23–28 (CRLF injection, invalid SMTP code/sep, IMAP oversized/bad tag, IMAP literal > 64 MiB, AEAD ciphertext tamper, TLS 1.3 `DOWNGRD\x01` downgrade sentinel).
