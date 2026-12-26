# tls-sni-alpn-pure-gs

Standalone deterministic **Pure-GS zero-libc** subsystem implementing a strict **TLS ClientHello** parser and downgrade guard:
- **ClientHello framing**: record type `0x16`, handshake type `0x01`, strict length chain (`record -> handshake -> session_id -> cipher_suites -> compression_methods -> extensions`), rejects truncated/trailing bytes, odd/empty cipher lists, empty compression, `session_id > 32`, duplicate extensions.
- **Cipher-suite downgrade guard**: rejects weak/NULL/EXPORT/RC4/3DES suites (`0x0000`..`0x000A`, `0x0011`..`0x001B`, `0x002F`, `0x0035`); allows modern TLS 1.2/1.3 suites.
- **SNI (`0x0000`)**: strict DNS validation (`host_name=0`, rejects IPv4/IPv6 literals, control bytes, empty labels, leading dot, empty/oversize `>253`).
- **ALPN (`0x0010`)**: strict allowlist (`h2`, `http/1.1`), rejects empty list, zero-length entry, and disallowed protocols.
- **`supported_versions` (`0x002B`)**: allows `0x0303`/`0x0304`, rejects SSLv3 (`0x0300`), TLS 1.0 (`0x0301`), TLS 1.1 (`0x0302`).

Zero recursion, strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, no signed `i32` shifts, zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tls-sni-alpn-pure-gs/tls_sni_alpn_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tls-sni-alpn-pure-gs/tls_sni_alpn_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/tls-sni-alpn-pure-gs/SHA256SUMS
```

## Region ABI (`s`: 8192 `i32` words, 32768 bytes LE)
- `s[0..511]`: input TLS ClientHello record bytes (1 byte per `i32` word, masked `& 255`)
- `s[1024..1043]`: error code, `rec_ver`, `ch_ver`, `cipher_count`, `ext_count`, SNI/ALPN/`supported_versions` flags
- `s[2048..2079]`: seen extension type IDs (duplicate guard)
- `s[7936..7943]`: summary tuple `(overall_ok, passed, total, last_fail, ch_ok, sec_ok, abi_ver=1, magic=0x544C5349 "TLSI")`
- `s[7944..7983]`: per-check `PASS(1)/FAIL(0)` flags (`1..40`)

## Checks Breakdown (`40/40 PASS`)
- `1–14`: ClientHello framing, length chain & duplicate-extension guards
- `15–20`: Cipher-suite downgrade guards
- `21–29`: SNI (`0x0000`) strict DNS validation
- `30–40`: ALPN (`0x0010`) allowlist & `supported_versions` (`0x002B`) downgrade guard
