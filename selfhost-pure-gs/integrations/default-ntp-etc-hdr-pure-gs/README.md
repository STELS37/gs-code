# default-ntp-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/ntp`.

- **Source**: `default_ntp_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_ntp_etc_hdr_pure_gs_gate.elf` (`66922` B, SHA-256 `0ebb471a7eaf9ccb605583e7324f42573623ebef6d60a120da389891b7e2931d`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1347702340` / `"DNTP"`)
- **Rules**:
  - Allowlisted keys: `NTPD_OPTS`, `NTPD_CONFIG`, `PIDFILE`, `RUNASUSER`, `RUNASGROUP`, `IGNORE_DHCP`, `LOGFILE`, `LOG_LEVEL`, `START_TIMEOUT`, `STOP_TIMEOUT`, `DRIFTFILE`, `UMASK`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
