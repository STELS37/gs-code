# default-haveged-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/haveged` (`KEY=VALUE`).

- Allowlisted keys: `DAEMON_ARGS`, `HAVEGED_ARGS`, `HAVEGED_OPTS`, `WRITE_WAKEUP_THRESHOLD`, `DATA_CACHE_SIZE`, `INST_CACHE_SIZE`, `ONLINE_TESTS`, `PIDFILE`, `LOG_LEVEL`, `USER`, `VERBOSE`, `DEBUG`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1145591367` (`"DHVG"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `67834` bytes (`sha256: a8cbea34bcedc376b3c833f5117a11fcc8db84b99e0466852c3bb7b9f83cb262`).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): `b94706a02c25b3aaa13ffcb2f8329d8f99c4658ea95c294c7d5f2ea8d44cb691`.
