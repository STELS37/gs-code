# amqps-unified-client-pure-gs

Unified deterministic Pure-GS zero-libc AMQPS client gate (`amqps_unified_client_gate.{gs,elf}`) combining AMQP 0-9-1 wire frame codec & connection/channel state machine with TLS 1.3 1-RTT (`X25519` + `ChaCha20-Poly1305`) and mandatory fail-closed X.509 v3 DER 3-cert chain validation.

## Read-only Reused Modules
- `selfhost-pure-gs/integrations/tls13-x509-full-client/x509_der_verifier_lib.gs` (`d0018d35`)
- `selfhost-pure-gs/integrations/tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs`
- `selfhost-pure-gs/integrations/tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs`
- `selfhost-pure-gs/gates/effect-seccomp/effect_seccomp_plan.gs` (`7ec15ad` / unified `4f712df7`)
- `std/{binary,sha256,hmac,hkdf,chacha20,poly1305}`

## Build & Verify
```text
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/amqps-unified-client-pure-gs/amqps_unified_client_gate.gs \
  selfhost-pure-gs/integrations/amqps-unified-client-pure-gs/amqps_unified_client_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
```

- Binary: `amqps_unified_client_gate.elf` (`378,042` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, compile `651 ms`)
- ELF64 SHA-256: `ea6cd1fdbf6bb2d373812ce6a0386712a58ed5a1941fc666d55bab0d265a3fce`
- Runtime (`env -i PATH=""`, `stdin = struct.pack('<Q', 16384) + bytes(65536)`):
  - `s[12800..12813] = (1, 32, 32, 0, 1, 1, 1, 1, 1, 72, 1095586131, 1, 77, 4096)` (**32/32 PASS**)
  - 2-run output SHA-256 parity: `802b411826f2982edbaeb423fb2d8d1cd35de439e09b2e0914b17ad784017420` (`65,536` B, `PASS`)

## Coverage (32/32 Checks, Fail-Closed)
1. Seccomp-BPF (`EF_NET_TCP | EF_TIME = 72`, checks 1–6): `socket(SOCK_STREAM)` & `clock_gettime` allowed (`77` BPF insns); `execve`, `openat`, `SOCK_DGRAM`, unknown bit `512` denied.
2. Positive TLS 1.3 1-RTT + X.509 v3 DER (checks 7–9): valid 3-cert chain exact SAN (`api.example.com`) -> `CONNECTED` (`keys_mode=2`, `tls_can_send=1`).
3. Full E2E AMQPS over ChaCha20-Poly1305 sealed TLS 1.3 records (checks 10–20): AMQP `0-9-1` header -> `Connection.Start/StartOk` -> `Tune/TuneOk` -> `Open/OpenOk` -> `Channel.Open/OpenOk` -> `Queue.Declare/DeclareOk` -> `Basic.Publish` + `ContentHeader` + `ContentBody` (`"hello amqps!"`) -> `Basic.Consume/ConsumeOk` -> `Basic.Ack` -> `Channel.Close/CloseOk` -> `Connection.Close/CloseOk` -> TLS close.
4. Fail-closed TLS 1.3 & X.509 negatives (checks 21–25): AMQP header before TLS `CONNECTED` (`-13`), `Connection.Start` before TLS `CONNECTED` (`-13`), expired cert (`x_err=8`, TLS aborted `err=7`), SAN mismatch (`x_err=15`, TLS aborted `err=7`), tampered AEAD tag (`ok=0`).
5. Fail-closed AMQP wire/SM negatives (checks 26–32): bad `0xCE` frame-end octet (`-2`), heartbeat on non-zero channel (`-5`), heartbeat with non-zero payload (`-5`), `frame_max` overflow (`-4`), invalid frame type (`-3`), out-of-order `Channel.Open` on closed connection (`-8`), trailing garbage (`-12`).
