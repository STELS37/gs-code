# systemd-resolved-ini-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd-resolved `/etc/systemd/resolved.conf` INI configuration files.

## Scope

Validates ASCII `resolved.conf` input (`LF`/`CRLF` line endings, blank lines, `#`/`;` comments, max `256` bytes):

- Section header: must contain exactly one `[Resolve]` header before any keys; rejects missing, duplicate, or unknown section headers
- Keys (`key=value`, unique per file):
  - `DNS`: space-separated list of 1+ strict dotted-decimal IPv4 addresses
  - `FallbackDNS`: space-separated list of 1+ strict dotted-decimal IPv4 addresses
  - `Domains`: space-separated list of 1+ domain names (optional leading `~` routing prefix)
  - `DNSSEC`: `yes` | `no` | `allow-downgrade`
  - `DNSOverTLS`: `yes` | `no` | `opportunistic`
  - `MulticastDNS`: `yes` | `no` | `resolve`
  - `LLMNR`: `yes` | `no` | `resolve`
  - `Cache`: `yes` | `no` | `no-negative`
  - `DNSStubListener`: `yes` | `no` | `udp` | `tcp`

Rejects wrong/missing/duplicate section headers, unknown or duplicate keys, missing `=`, empty values, invalid IPv4 octets, invalid domains, invalid enum values, empty/comment-only configs, oversized inputs (`>256` B), and control bytes (`<0x20` except `TAB`/`LF`/`CR`, plus `0x7F` and non-ASCII `>=0x80`).

## Build & Verify

```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-resolved-ini-hdr-pure-gs/systemd_resolved_ini_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-resolved-ini-hdr-pure-gs/systemd_resolved_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input ABI: `struct.pack('<Q', 8192) + b'\x00' * 32768`.
Output ABI: `32768` bytes (`8192 x int32 LE`):
- `[0]` = `0x52534c56` (`"RSLV"`)
- `[1]` = `PASS`
- `[2]` = `FAIL`
- `[3]` = `TOTAL`
- `[4]` = `ALL_OK` (`1` iff `PASS == TOTAL && FAIL == 0`)
- `[300..300+TOTAL-1]` = per-vector pass flags (`1`/`0`)
