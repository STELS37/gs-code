# maradns-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for MaraDNS `mararc` DNS server configuration files.

## Scope & Validation Rules
- Allowlisted `key = value` (and `key=value`) directives (duplicate key rejected for all 12):
  - `ipv4_bind_addresses`, `chroot_dir`, `csv2`, `recursive_acl`, `upstream_servers`, `random_seed_file` (non-empty string)
  - `maradns_uid`, `maradns_gid` (integer `1..65535`)
  - `max_ar_chain` (integer `1..100`)
  - `max_total` (integer `1..1000`)
  - `verbose_level` (integer `0..5`)
  - `hide_disclaimer` (`YES|NO|"YES"|"NO"`)
- `#` full-line comments and blank lines accepted.
- `LF` and `CRLF` line endings accepted; bare `CR` and ASCII control bytes rejected.
- Trailing spaces/tabs on values trimmed prior to enum/range validation.

## Build & Determinism
Compiled with `gs_driver_p3.elf --det-compile --region-result`:

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/maradns-conf-hdr-pure-gs/maradns_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/maradns-conf-hdr-pure-gs/maradns_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary: `maradns_conf_hdr_pure_gs_gate.elf`
- Size: `23194` bytes
- ELF64 SHA-256 (`DET=true`): `2b389209e89caa7360c0985f10fc303af976dddff6e5d083f2c9096d8e102831`
- Linkage: static zero-libc (`zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)

## Verification
- Embedded test suite: `MAGIC=0x4d415241` `PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 VSUM=44`
- 2-run runtime parity under `env -i PATH=""` (`32768` B stdout, `RC=0,0`): `0543396cc788365a77c800ba60cfc4b8f511b48852787625ffe3ff1ebaa1e8ac`
