# HTTP/3 & QPACK Pure-GS Zero-Libc Security Guard

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for RFC 9114 HTTP/3 framing and RFC 9204 QPACK encoded field sections (`http3_qpack_pure_gs_gate.{gs,elf}`).

- **HTTP/3 framing:** canonical RFC 9000 QUIC varint decoder (1/2/4-byte, rejects truncation, non-canonical, and 8-byte overflow), frame type allowlist (`0x00` DATA, `0x01` HEADERS, `0x03` CANCEL_PUSH, `0x04` SETTINGS, `0x05` PUSH_PROMISE, `0x07` GOAWAY, `0x0D` MAX_PUSH_ID), rejects forbidden HTTP/2 frame types (`0x02/0x06/0x08/0x09`), exact bounds inside buffer, frame count cap `<= 24`.
- **SETTINGS guard:** rejects reserved HTTP/2 SETTINGS (`0x02/0x03/0x04/0x05`), rejects duplicate SETTINGS IDs, exact varint pair bounds.
- **QPACK guard:** Required Insert Count / Delta Base prefix bounds, static table index range (`0..98`), literal header CRLF/control smuggling guard, field count cap `<= 32`.
- **ABI:** `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`; summary tuple at `s[7936..7943]` (`magic = 0x48335150` `"H3QP"`).
- **Verification:** `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `48/48 PASS`, 2-run SHA-256 parity under `env -i PATH=""`.
