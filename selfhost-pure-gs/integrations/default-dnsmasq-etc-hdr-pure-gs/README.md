# `default-dnsmasq-etc-hdr-pure-gs`

Standalone pure-GS zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/dnsmasq` defaults files.

## Contract
- Syntax: strict `KEY=VALUE` and `KEY="VALUE"` lines, `#` comments, blank/whitespace-only lines, `LF`/`CRLF`.
- Allowlisted keys (12): `ENABLED`, `CONFIG_DIR`, `DNSMASQ_OPTS`, `DNSMASQ_USER`, `IGNORE_RESOLVCONF`, `DNSMASQ_EXCEPT`, `VERBOSE`, `DEBUG`, `LOGFILE`, `PIDFILE`, `OPTIONS`, `MODE`.
- Rejects: unknown keys, duplicate keys (staged pending slot flushed into `seen_mask` on valid EOL), empty unquoted values (`KEY=`), missing `=`, unclosed/trailing quoted values, bare `CR`, `NUL`, and control bytes.
- Binary magic: `DDNS` (`1145327187`, slot `16006`).
- Self-tests: `44/44 PASS` (slots `3000..3043`, summary in `16000..16001`).

## Build
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/default-dnsmasq-etc-hdr-pure-gs/default_dnsmasq_etc_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/default-dnsmasq-etc-hdr-pure-gs/default_dnsmasq_etc_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

## Verification
- `DET=true` (2x identical SHA-256: `1ccbdef692b7cd0ff27d8dde4280105ae9187306c27168ca2edcc3698db6f1b6`)
- `ELF_SIZE=75946` bytes
- `INTERP=0 DYNAMIC=0 NEEDED=0` (`ZERO_LIBC=1`)
- `PASS=44/44`, `PARITY_SHA256=5c4850037874f6423715086055055b137b219d15b7c881fceb6db96dd4cb5741` (`timeout 3s env -i PATH=""`)
