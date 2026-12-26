# default-multipath-tools-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/multipath-tools` (`KEY=VALUE`).

- Allowlisted keys: `MULTIPATHD_OPTS`, `MULTIPATH_CONFIG`, `PIDFILE`, `LOG_LEVEL`, `VERBOSITY`, `QUEUE_WITHOUT_DAEMON`, `START_DAEMON`, `POLLING_INTERVAL`, `FIND_MULTIPATHS`, `USER_FRIENDLY_NAMES`, `BINDINGS_FILE`, `DEBUG`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1145917524` (`"DMPT"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `76058` bytes (`sha256: 1d0bde6b2cb065bfe6e05b981def5dbf1ee0aadf85297026a0026abe1718cd2a`).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): `628160b6d4d4543875d340e2d05ed93a3ea3ec2b436b8f85d669190c2997c825`.
