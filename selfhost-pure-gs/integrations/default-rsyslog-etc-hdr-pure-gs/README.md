# default-rsyslog-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/rsyslog`.

- **Source**: `default_rsyslog_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_rsyslog_etc_hdr_pure_gs_gate.elf` (`68378` B, SHA-256 `64ce46774f32b8b32f477d819029603fb220d15a5ab354402fa51885471ada3a`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1146245977` / `"DRSY"`)
- **Rules**:
  - Allowlisted keys: `RSYSLOGD_OPTIONS`, `SYSLOGD_OPTIONS`, `KLOGD_OPTIONS`, `ENABLE_KERNEL_LOG`, `CONFFILE`, `PIDFILE`, `WORKINGDIR`, `UMASK`, `MAXOPENFILES`, `START_TIMEOUT`, `LOG_LEVEL`, `RUN_USER`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
