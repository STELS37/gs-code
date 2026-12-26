# default-kdump-tools-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/kdump-tools` (`KEY=VALUE`).

- Allowlisted keys: `USE_KDUMP`, `KDUMP_KERNEL`, `KDUMP_INITRD`, `KDUMP_COREDIR`, `KDUMP_FAIL_CMD`, `KDUMP_DUMP_DMESG`, `KDUMP_NUM_DUMPS`, `MAKEDUMP_ARGS`, `KDUMP_KEXEC_ARGS`, `KDUMP_CMDLINE`, `KDUMP_CMDLINE_APPEND`, `DEBUG_KERNEL`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1145783380` (`"DKDT"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `83866` bytes (`sha256: 83c89c923fcec025599273afe002bc46732865224059460c630e0bc05320ded3`).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): `db1ecdf0787333da4f0b130baf1f3ad02934af32dae944f994e37c273f9938dc`.
