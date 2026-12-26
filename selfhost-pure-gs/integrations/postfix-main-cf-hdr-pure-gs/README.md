# postfix-main-cf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Postfix `/etc/postfix/main.cf` configuration files.

## Supported Keys & Rules

- `myhostname` (hostname chars `[A-Za-z0-9.-]`)
- `mydomain` (hostname chars `[A-Za-z0-9.-]`)
- `myorigin` (`$myhostname`, `$mydomain`, or hostname chars `[A-Za-z0-9.$-]`)
- `inet_interfaces` (list of interfaces/IPs, `all`, `loopback-only`)
- `inet_protocols` (comma/space-separated enum: `all`, `ipv4`, `ipv6`)
- `mydestination` (comma/space-separated host/macro list)
- `mynetworks` (CIDR/IPv4/IPv6 list)
- `relayhost` (`[host]:port` or hostname chars)
- `smtpd_tls_security_level` (`none` | `may` | `encrypt`)
- `smtpd_banner` (non-empty printable ASCII)
- `home_mailbox` (safe path `[A-Za-z0-9._/-]`)
- `message_size_limit` (decimal integer `1024..2147483647`, no leading zero)
- Duplicate key rejection (12-bit mask)
- `#` comments, empty lines, `LF` / `CRLF` line endings, optional trailing newline
- Control-byte, bare-CR, missing `=`, empty, and oversized (`>256` B) rejection

## Output Layout (`8192 x int32 LE`, `32768` B)

- Slot `0`: magic `0x50464d43` (`"PFMC"`)
- Slot `1`: `PASS` (`44`)
- Slot `2`: `FAIL` (`0`)
- Slot `3`: `TOTAL` (`44`)
- Slot `4`: `ALL_OK` (`1`)
- Slots `300..343`: per-vector pass flag (`1` = PASS)
- Slots `400..443`: per-vector error code (`0` when valid)

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/postfix-main-cf-hdr-pure-gs/postfix_main_cf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/postfix-main-cf-hdr-pure-gs/postfix_main_cf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Verified with:
- `bytes=27866`, `det=1`, `zero_libc=1`
- `sha256=5ee5ece4daa64ea453cc4b69bc238b789bdcd50d65671d9309d29a09d650b87c`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run stdout parity under `env -i PATH=""`: `69040b136a28fc225f7d10943fec20cf0cdec7c40f013ad9bbc8c5ad924a52e7`
- `MAGIC=0x50464d43 PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 V300_SUM=44`
