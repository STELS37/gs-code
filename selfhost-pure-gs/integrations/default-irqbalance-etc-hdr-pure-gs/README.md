# default-irqbalance-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/irqbalance`.

- **Source**: `default_irqbalance_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_irqbalance_etc_hdr_pure_gs_gate.elf` (`67754` B, SHA-256 `404f5fd334908b1393015c2239ffd122c7b8b3b0e12a5e2fb097aecb88775641`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1364347204` / `"DIRQ"`)
- **Rules**:
  - Allowlisted keys: `ENABLED`, `ONESHOT`, `IRQBALANCE_BANNED_CPUS`, `IRQBALANCE_BANNED_CPULIST`, `IRQBALANCE_ARGS`, `IRQBALANCE_ONESHOT`, `PIDFILE`, `LOG_LEVEL`, `START_TIMEOUT`, `STOP_TIMEOUT`, `RUN_USER`, `UMASK`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
