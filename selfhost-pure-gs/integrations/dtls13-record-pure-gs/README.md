# DTLS 1.3 Record Framing & Anti-Replay Guard (Pure-GS zero-libc)

Autonomous deterministic Pure-GS zero-libc parser and security verifier for RFC 9147 DTLS 1.3 record framing.

## Scope
- `DTLSPlaintext` (13-byte header): `content_type` allowlist (`20` CCS, `21` Alert, `22` Handshake, `24` Heartbeat, `25` ACK; rejects `23` `application_data` in strict mode), `legacy_record_version == 0xFEFD` (DTLS 1.2), max fragment length cap `<= 16384 B`, exact length match (rejects truncation & trailing garbage).
- `DTLSCiphertext` Unified Header (`001CSLEE`): fixed top bits `001`, `C` (negotiated Connection ID cap `<= 20 B`), `S` (8-bit vs 16-bit sequence number), `L` (optional 16-bit length field), `E` (2-bit epoch `0..3`), max ciphertext length cap `<= 16384 B`, rejects empty payload, truncation & trailing garbage.
- O(1) 64-packet sliding window anti-replay per epoch (`0..3`), storing `seq + 1` to avoid wraparound collisions, rejecting duplicates and packets older than 63 behind `max_seq`.

## Build & Gate
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dtls13-record-pure-gs/dtls13_record_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dtls13-record-pure-gs/dtls13_record_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
```

## Summary ABI
- Input: `u64_le(8192)` + 32,768 zero bytes.
- Output: 32,768 bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok, passed, total=44, first_fail, pt_ok, uf_ok, rp_ok, magic=0x44544C33 "DTL3")`.
- `s[7944..7987]`: per-check PASS flags (`0..43`).
