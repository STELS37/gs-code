# `default-apache2-etc-hdr-pure-gs`

Standalone pure-GS zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/apache2` defaults files.

## Contract
- Syntax: strict `KEY=VALUE` and `KEY="VALUE"` lines, `#` comments, blank/whitespace-only lines, `LF`/`CRLF`.
- Allowlisted keys (12): `APACHE_CONFDIR`, `APACHE_PID_FILE`, `APACHE_RUN_USER`, `APACHE_RUN_GROUP`, `APACHE_RUN_DIR`, `APACHE_LOCK_DIR`, `APACHE_LOG_DIR`, `ENABLED`, `VERBOSE`, `DEBUG`, `OPTIONS`, `MODE`.
- Rejects: unknown keys, duplicate keys (staged pending slot flushed into `seen_mask` on valid EOL), empty unquoted values (`KEY=`), missing `=`, unclosed/trailing quoted values, bare `CR`, `NUL`, and control bytes.
- Binary magic: `DAP2` (`1145131058`, slot `16006`).
- Self-tests: `44/44 PASS` (slots `3000..3043`, summary in `16000..16001`).

## Build
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/default-apache2-etc-hdr-pure-gs/default_apache2_etc_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/default-apache2-etc-hdr-pure-gs/default_apache2_etc_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

## Verification
- `DET=true` (2x identical SHA-256: `3d1e4e31d06039e68bbd6b1745a83fafa1e995ecfc2540285ff611f2400b608b`)
- `ELF_SIZE=82234` bytes
- `INTERP=0 DYNAMIC=0 NEEDED=0` (`ZERO_LIBC=1`)
- `PASS=44/44`, `PARITY_SHA256=fa0dd3aafca9c41957828149db4bbdbfef9ab41b56a236ca88bdd27d35c07426` (`timeout 3s env -i PATH=""`)
