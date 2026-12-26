# services-etc-iana-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 POSIX `/etc/services` service-name/port/protocol table validator.

## Validation Scope

- ASCII line framing (`LF` / `CRLF`), blank lines, full and inline `#` comments, and at least 1 valid entry.
- Oversized input rejection (`len > 512`) and disallowed control-byte rejection (`NUL`, non-tab/LF/CRLF control bytes, `DEL`, bare `CR`).
- Entry syntax: `<service-name> <port>/<proto> [aliases...] [# comment]`.
- Service name & aliases match `[A-Za-z0-9][A-Za-z0-9_.-]*` (service name max 32 chars).
- Port in `1..65535` (rejects `0`, `>= 65536`, non-digits, and missing `/`).
- Protocol allowlist: `tcp`, `udp`, `sctp`, `dccp` (case-sensitive lowercase).
- Exact duplicate `(port, proto)` rejection via packed `port * 8 + proto_id` table (up to 64 entries); distinct protocols on the same port (e.g. `80/tcp` and `80/udp`) are permitted.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/services-etc-iana-hdr-pure-gs/services_etc_iana_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/services-etc-iana-hdr-pure-gs/services_etc_iana_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Region ABI

- Geometry: `8192` `i32` words (`32768` bytes LE), stdin `u64(8192) + 32768B`.
- `s[7936..7943]`: `(overall_ok, passed=44, total=44, last_fail=999, hdr_ok=1, fmt_ok=1, abi_ver=1, magic=0x53564353)`.
- `s[7944..7987]`: 44 per-check PASS(1)/FAIL(0) flags.
