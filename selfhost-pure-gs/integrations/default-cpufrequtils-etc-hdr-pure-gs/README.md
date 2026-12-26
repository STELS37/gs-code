# default-cpufrequtils-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/cpufrequtils` (`KEY=VALUE`).

- Allowlisted keys: `ENABLE`, `GOVERNOR`, `MAX_SPEED`, `MIN_SPEED`, `UP_THRESHOLD`, `SAMPLING_RATE`, `IGNORE_NICE_LOAD`, `POWERSAVE_BIAS`, `CPU_LIST`, `LOG_LEVEL`, `VERBOSE`, `DEBUG`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1145262165` (`"DCPU"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `65562` bytes (`sha256: fc67f6b1f8a2f7adba2f58a9c3d84ed04c90980f00f9f1e9b5d989c350c5fe2f`).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): `0bbcd08f09e91d380f30b280743b3209ccb70d0d313cc223029b37556e8f2e81`.
