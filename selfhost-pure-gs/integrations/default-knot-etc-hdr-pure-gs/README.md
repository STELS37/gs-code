# `default-knot-etc-hdr-pure-gs`

Standalone pure-GS zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/knot` defaults files.

## Contract
- Syntax: strict `KEY=VALUE` and `KEY="VALUE"` lines, `#` comments, blank/whitespace-only lines, `LF`/`CRLF`.
- Allowlisted keys (12): `KNOTD_ARGS`, `ENABLED`, `KNOT_CONF`, `KNOT_USER`, `KNOT_GROUP`, `PIDFILE`, `LOGFILE`, `VERBOSE`, `DEBUG`, `OPTIONS`, `CHROOT`, `MODE`.
- Rejects: unknown keys, duplicate keys (staged pending slot flushed into `seen_mask` on valid EOL), empty unquoted values (`KEY=`), missing `=`, unclosed/trailing quoted values, bare `CR`, `NUL`, and control bytes.
- Binary magic: `DKNT` (`1145785940`, slot `16006`).
- Self-tests: `44/44 PASS` (slots `3000..3043`, summary in `16000..16001`).

## Build
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/default-knot-etc-hdr-pure-gs/default_knot_etc_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/default-knot-etc-hdr-pure-gs/default_knot_etc_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

## Verification
- `DET=true` (2x identical SHA-256: `929b48e66a9430681eabc8d95a90c511583716016d67a9406770fa3275baaeb9`)
- `ELF_SIZE=74986` bytes
- `INTERP=0 DYNAMIC=0 NEEDED=0` (`ZERO_LIBC=1`)
- `PASS=44/44`, `PARITY_SHA256=ee8b3d62a014a87de9bd251d5172e43691c0b4141ad246046976b9eedc05d1b5` (`timeout 3s env -i PATH=""`)
