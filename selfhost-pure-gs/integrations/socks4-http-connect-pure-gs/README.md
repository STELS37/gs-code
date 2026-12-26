# Pure-GS Zero-Libc SOCKS4/4a & HTTP CONNECT Security Guard

Autonomous deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/socks4-http-connect-pure-gs/` (no edits to `std/`, no duplication of `socks5-proxy-pure-gs/`).

## Components
- **SOCKS4/4a Guard**: Validates `VN=4`, `CD=1` (`CONNECT`) / `CD=2` (`BIND`), non-zero port, strict external SSRF blocklist (`0.0.0.0`, `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `>=224.0.0.0`), null-terminated `USERID` bounds/control-byte checks, and SOCKS4a `0.0.0.1..255` DNS hostname validation (non-empty, `<=253`, valid LDH/dot chars, no leading/trailing dot/dash or `..`, no trailing bytes).
- **HTTP CONNECT Guard**: Strict `CONNECT host:port HTTP/1.1\r\n` authority-form validation, rejects bare CR/LF and control bytes, rejects absolute-URI/path/query/fragment/userinfo injection, enforces port `1..65535`, applies SSRF blocklist to IPv4 literals in strict mode, requires a single case-insensitive matching `Host:` header, and rejects `Transfer-Encoding:`, `Content-Length:`, and trailing body bytes.

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/socks4-http-connect-pure-gs/socks4_http_connect_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/socks4-http-connect-pure-gs/socks4_http_connect_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Gate suite: **48/48 PASS**, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic 2-run SHA-256 parity under `env -i PATH=""`.
