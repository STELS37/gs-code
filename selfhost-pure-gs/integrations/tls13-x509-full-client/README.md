# tls13-x509-full-client

Unified deterministic zero-libc Pure-GS client gate (`tls13_x509_full_gate.{gs,elf}`) combining full TLS 1.3 1-RTT handshake with mandatory fail-closed X.509 v3 DER certificate-chain validation before transitioning to `CONNECTED` and sending application data.

## Read-only Reused Modules
- `selfhost-pure-gs/integrations/x509-der-pure-gs/x509_der_verifier_gate.gs` (`432c3112`, lines 1..779 extracted verbatim into `x509_der_verifier_lib.gs`)
- `selfhost-pure-gs/integrations/tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs`
- `selfhost-pure-gs/integrations/tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs` (`1cf96682`)
- `selfhost-pure-gs/gates/effect-seccomp/effect_seccomp_plan.gs` (`7ec15ad`)
- `std/{binary,sha256,hmac,hkdf,chacha20,poly1305}`

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tls13-x509-full-client/tls13_x509_full_gate.gs \
  selfhost-pure-gs/integrations/tls13-x509-full-client/tls13_x509_full_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 12288,0,0 --bool-mask 0 --region-result
```

- Binary: `tls13_x509_full_gate.elf` (`` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Runtime (`env -i PATH=""`, `geo=12288` region-result ABI):
  - `s[10240..10251] = [1, 24, 24, 0, 1, 1, 1, 1, 72, 1415071033, 1, 77]`
  - 2-run output SHA-256 parity: `` (`PASS`)

## Coverage (24/24 Checks, Fail-Closed)
1. Seccomp-BPF (`EF_NET_TCP | EF_TIME = 72`, checks 1–6): `socket(SOCK_STREAM)` & `clock_gettime` allowed (77 BPF insns); `execve`, `openat`, `SOCK_DGRAM`, unknown bit `512` denied.
2. Positive full-chain X.509 + TLS 1.3 1-RTT (checks 7–13): valid 3-cert chain with exact SAN (`api.example.com`) and wildcard SAN (`*.example.com`) -> `CONNECTED` (`keys_mode=2`) -> ChaCha20-Poly1305 AEAD app-data roundtrip -> `CLOSED`.
3. Negative fail-closed X.509 inside handshake (checks 14–20): expired cert (`x_err=8`), not-yet-valid (`x_err=9`), SAN mismatch (`x_err=15`), non-CA intermediate (`x_err=11`), non-canonical DER boolean (`x_err=10`), tampered leaf byte (`x_err=4`), chain depth limit exceeded (`x_err=17`) — all abort handshake fail-closed (`state=8=CLOSED, ok=0, err=7`) before `CONNECTED`.
4. Negative fail-closed TLS 1.3 & AEAD (checks 21–24): downgrade sentinel `DOWNGRD\x01`, wrong cipher suite `0x1301`, bad Server Finished `verify_data`, bad AEAD tag.
