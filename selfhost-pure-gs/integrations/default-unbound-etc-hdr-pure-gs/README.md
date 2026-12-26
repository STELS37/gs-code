# `default-unbound-etc-hdr-pure-gs`

Standalone pure-GS zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/unbound` defaults files.

## Contract
- Syntax: strict `KEY=VALUE` and `KEY="VALUE"` lines, `#` comments, blank/whitespace-only lines, `LF`/`CRLF`.
- Allowlisted keys (12): `DAEMON_OPTS`, `UNBOUND_ENABLE`, `ROOT_TRUST_ANCHOR_UPDATE`, `RESOLVCONF`, `UNBOUND_CONF`, `UNBOUND_USER`, `PIDFILE`, `LOGFILE`, `VERBOSE`, `DEBUG`, `OPTIONS`, `MODE`.
- Rejects: unknown keys, duplicate keys (staged pending slot flushed into `seen_mask` on valid EOL), empty unquoted values (`KEY=`), missing `=`, unclosed/trailing quoted values, bare `CR`, `NUL`, and control bytes.
- Binary magic: `DUNB` (`1146441282`, slot `16006`).
- Self-tests: `44/44 PASS` (slots `3000..3043`, summary in `16000..16001`).

## Build
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/default-unbound-etc-hdr-pure-gs/default_unbound_etc_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/default-unbound-etc-hdr-pure-gs/default_unbound_etc_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

## Verification
- `DET=true` (2x identical SHA-256: `d9003828177e9852281b63dcb1d4f33aa04eb0b2e8ddf6bf463dad28d090f19e`)
- `ELF_SIZE=89354` bytes
- `INTERP=0 DYNAMIC=0 NEEDED=0` (`ZERO_LIBC=1`)
- `PASS=44/44`, `PARITY_SHA256=6a9cf76df3d80f5337bc8530935e537b2984e2744fa95b24269beaecdc3e8990` (`timeout 3s env -i PATH=""`)
