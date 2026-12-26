# default-watchdog-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/watchdog`.

- **Source**: `default_watchdog_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_watchdog_etc_hdr_pure_gs_gate.elf` (`72746` B, SHA-256 `1df01ffc2542771f1e3904a3d9643057c6483822e922aa47f16b803181eb8d21`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1413568324` / `"DWAT"`)
- **Rules**:
  - Allowlisted lowercase keys: `run_watchdog`, `run_wd_keepalive`, `watchdog_options`, `watchdog_module`, `wd_keepalive_options`, `watchdog_pidfile`, `wd_keepalive_pidfile`, `max_load_1`, `max_load_5`, `max_load_15`, `min_memory`, `verbose`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
