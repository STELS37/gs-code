# default-avahi-daemon-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/avahi-daemon`.

- **Source**: `default_avahi_daemon_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_avahi_daemon_etc_hdr_pure_gs_gate.elf` (`104634` B, SHA-256 `a855fe06481d7260d73fa8cfa6238fd21979a3008e2e597e2e4874e270e52b49`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145132612` / `"DAVD"`)
- **Rules**:
  - Allowlisted uppercase keys: `AVAHI_DAEMON_DETECT_LOCAL`, `AVAHI_DAEMON_START`, `AVAHI_DAEMON_USER`, `AVAHI_DAEMON_GROUP`, `AVAHI_DAEMON_OPTS`, `AVAHI_DAEMON_PIDFILE`, `AVAHI_DAEMON_CONFIG`, `AVAHI_DAEMON_DEBUG`, `AVAHI_DAEMON_CHROOT`, `AVAHI_DAEMON_RLIMIT`, `AVAHI_DAEMON_SYSLOG`, `AVAHI_DAEMON_LOGLEVEL`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
