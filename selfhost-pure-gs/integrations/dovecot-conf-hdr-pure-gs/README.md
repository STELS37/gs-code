# dovecot-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Dovecot `dovecot.conf` configuration files.

## Supported Directives & Features

- `protocols` (space-separated enum: `imap`, `pop3`, `lmtp`, `sieve`, `submission`, `none`)
- `listen` (IPv4/IPv6/`*`/comma/space list)
- `ssl` (`yes` | `no` | `required`)
- `mail_location` (`maildir:<...>`, `mbox:<...>`, `mdbox:<...>`, `sdbox:<...>`)
- `auth_mechanisms` (space-separated enum: `plain`, `login`, `ntlm`, `gssapi`, `xoauth2`, `cram-md5`, `digest-md5`, `anonymous`, `scram-sha-1`, `scram-sha-256`)
- `disable_plaintext_auth` (`yes` | `no`)
- `log_path` (absolute `/...` path, `syslog`, or `stderr`)
- `login_greeting` (non-empty printable ASCII)
- Nested `{ ... }` block balance (depth up to 4)
- Duplicate top-level directive rejection (8-bit mask)
- `#` comments, empty lines, `LF` / `CRLF` line endings, optional trailing newline
- Control-byte, bare-CR, empty, and oversized (`>256` B) rejection

## Output Layout (`8192 x int32 LE`, `32768` B)

- Slot `0`: magic `0x444f5643` (`"DOVC"`)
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
  selfhost-pure-gs/integrations/dovecot-conf-hdr-pure-gs/dovecot_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dovecot-conf-hdr-pure-gs/dovecot_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Verified with:
- `bytes=26266`, `det=1`, `zero_libc=1`
- `sha256=d36c263f8eca9743bb1e9449acbe1938eff14de9cd84725f2b29960dcfe5cc37`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run stdout parity under `env -i PATH=""`: `20f1541bfbb38ccd44774acb1434e32cecc1b7a8f6d9e2ee86827917113c4c8c`
- `MAGIC=0x444f5643 PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 V300_SUM=44`
