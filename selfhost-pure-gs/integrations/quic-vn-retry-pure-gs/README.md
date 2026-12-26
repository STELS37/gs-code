# quic-vn-retry-pure-gs

Standalone deterministic **Pure-GS zero-libc** RFC 9000 / RFC 9369 QUIC packet header framing and security verifier:
- **Long Header**: Header Form = `1`, Fixed Bit = `1` (except Version Negotiation `0x00000000`), DCID/SCID lengths `<= 20`, version allowlist (`0x00000001` QUICv1, `0x6B3343CF` QUICv2, rejects unknown downgrade in strict mode), QUICv1/v2 packet type mapping (`Initial`, `0-RTT`, `Handshake`, `Retry`).
- **RFC 9000 Varints**: 1/2/4/8-byte bounds checks with strict minimal-encoding enforcement.
- **Security Guards**: Initial packet minimum `1200 B` (RFC 9000 §14.1 anti-amplification), Retry non-empty token + exact 16-byte Retry Integrity Tag presence, Version Negotiation non-empty / multiple-of-4 / duplicate-free list, Short Header Fixed Bit = `1`.

Zero recursion, strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, no signed `i32` bit-31 shifts, zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/quic-vn-retry-pure-gs/quic_vn_retry_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/quic-vn-retry-pure-gs/quic_vn_retry_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/quic-vn-retry-pure-gs/SHA256SUMS
```

## Region ABI (`s`: 8192 `i32` words, 32768 B LE)
- `s[0..1499]`: input QUIC packet buffer (1 byte per `i32` word, masked `& 255`)
- `s[2048..2068]`: error code, packet header fields, CID lengths, token/packet lengths, varint outputs
- `s[7936..7943]`: summary tuple `(overall_ok, passed, total, last_fail, long_ok, sec_ok, abi_ver=1, magic=0x51554943 "QUIC")`
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags (`1..42`)

## Checks Breakdown (`42/42 PASS`)
- `1–15`: Long Header QUICv1/v2 framing, Fixed Bit, version allowlist/downgrade guard & DCID/SCID `<= 20` bounds
- `16–27`: Initial `>= 1200 B` anti-amplification, token/packet lengths, Retry token + 16B tag & 2B varint minimal encoding
- `28–35`: Version Negotiation empty / alignment / duplicate-version guards
- `36–42`: Short Header Fixed Bit & CID/truncation guards, direct varint edge cases
