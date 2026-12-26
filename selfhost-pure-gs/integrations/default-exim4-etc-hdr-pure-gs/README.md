# default-exim4-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/exim4`.

- **Source**: `default_exim4_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_exim4_etc_hdr_pure_gs_gate.elf` (`85978` B, SHA-256 `186fcac55f35f1a0ecb1f1168ccf494059d57d9eaa39d5edf8bc86412dc41486`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145395252` / `"DEX4"`)
- **Rules**:
  - Allowlisted uppercase keys: `EX4DEF_VERSION`, `COMMONOPTIONS`, `QUEUERUNNER`, `QUEUEINTERVAL`, `QUEUERUNNEROPTIONS`, `QFLAGS`, `SMTPLISTENEROPTIONS`, `SMTPD_PORT`, `LISTEN_ADDR`, `START_EXIM`, `MAX_INSTANCES`, `LOG_LEVEL`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
