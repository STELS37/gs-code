# proxy-proto-pure-gs

Standalone Pure-GS zero-libc HAProxy PROXY protocol v1/v2 parser/security verifier and RFC 7239 `Forwarded` header anti-spoofing guard.

## Files
- `proxy_proto_pure_gs_gate.gs` — strict single-use linear `s:ints` source (`iterate(...)`, zero recursion, does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`).
- `proxy_proto_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary (`36122` bytes, `sha256: 3e1996e4af0d3bb603a0f010edf3e2fbff9fb251fd62fb03cc74a9a1995e0f08`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksum manifest for source, ELF64 binary, and README.

## Coverage (40/40 PASS)
- **Checks 1–12**: HAProxy PROXY v1 (`PROXY TCP4|TCP6|UNKNOWN ... \r\n`, max line 107 bytes, IPv4 octet `0..255`, IPv6 hex/colon, ports `1..65535`, reject trailing bytes, missing CRLF, bare LF, control chars, bad prefix/proto, bad IPv4, port 0).
- **Checks 13–28**: HAProxy PROXY v2 (exact 12-byte signature `\x0D\x0A\x0D\x0A\x00\x0D\x0AQUIT\x0A`, version=2, command `LOCAL(0)`/`PROXY(1)`, family/proto bounds, exact payload length match, TLV extension bounds for `NOOP`/`ALPN`/`AUTHORITY`/`SSL`, reject truncated header, bad signature, wrong version, invalid command/family, payload mismatch, TLV truncation/overrun).
- **Checks 29–40**: RFC 7239 `Forwarded` (`for=`/`by=`/`host=`/`proto=`, quoted IPv6 `[::1]`, `http`/`https` proto allowlist, reject CRLF injection, unclosed quotes, invalid IPv6 brackets, oversized chain `> 8`, unknown key, invalid proto).

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/proxy-proto-pure-gs/proxy_proto_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/proxy-proto-pure-gs/proxy_proto_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
Executed under `env -i PATH=""` with `struct.pack("<Q", 8192) + b"\x00" * 32768`:
- `PASS=40/40`, `magic=0x50525838` (`"PRX8"`), `abi_ver=1`
- 2-run SHA-256 parity: `2dd571b99cf994e61dd57f217bb51f8c47fde94e565047de27b507684ab24fad`
