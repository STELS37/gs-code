# `default-bind9-etc-hdr-pure-gs`

Standalone pure-GS zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/bind9` defaults files.

## Contract
- Syntax: strict `KEY=VALUE` and `KEY="VALUE"` lines, `#` comments, blank/whitespace-only lines, `LF`/`CRLF`.
- Allowlisted keys (12): `RESOLVCONF`, `OPTIONS`, `ENABLED`, `NAMED_CONF`, `NAMED_USER`, `NAMED_GROUP`, `PIDFILE`, `LOGFILE`, `VERBOSE`, `DEBUG`, `CHROOT`, `MODE`.
- Rejects: unknown keys, duplicate keys (staged pending slot flushed into `seen_mask` on valid EOL), empty unquoted values (`KEY=`), missing `=`, unclosed/trailing quoted values, bare `CR`, `NUL`, and control bytes.
- Binary magic: `DBN9` (`1145196089`, slot `16006`).
- Self-tests: `44/44 PASS` (slots `3000..3043`, summary in `16000..16001`).

## Build
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/default-bind9-etc-hdr-pure-gs/default_bind9_etc_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/default-bind9-etc-hdr-pure-gs/default_bind9_etc_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

## Verification
- `DET=true` (2x identical SHA-256: `095f3f3cedaae0c1e2c5b1fb3b2e69e04831c3db1f249c92dcee77b4539a15bb`)
- `ELF_SIZE=77562` bytes
- `INTERP=0 DYNAMIC=0 NEEDED=0` (`ZERO_LIBC=1`)
- `PASS=44/44`, `PARITY_SHA256=d44f105f5fbfe9f5a11c6171476c87132f587f13a84f760263fdf2d649dd2b20` (`timeout 3s env -i PATH=""`)
