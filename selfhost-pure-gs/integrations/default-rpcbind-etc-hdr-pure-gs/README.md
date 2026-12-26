# default-rpcbind-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/rpcbind` (`KEY=VALUE`).

- Allowlisted keys: `OPTIONS`, `RPCBIND_OPTIONS`, `RPCBIND_OPTS`, `PORTMAP_ARGS`, `RPCBIND_USER`, `RPCBIND_GROUP`, `RPCBIND_RUNDIR`, `RPCBIND_PIDFILE`, `RPCBIND_WARMSTART`, `RPCBIND_LISTEN`, `VERBOSE`, `DEBUG`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1146245187` (`"DRPC"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `70266` bytes (`sha256: dc11c0c87de918aeffa87ddcf0cccb0ac56a85f82e8fbebb4e763f556ef6debb`).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): `2f69e06ad50481862e3afc943fa1f9ff4a948949f654fb465a40f25595fd731a`.
