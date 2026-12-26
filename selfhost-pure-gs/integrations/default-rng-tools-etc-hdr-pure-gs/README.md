# default-rng-tools-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/rng-tools`.

- **Source**: `default_rng_tools_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_rng_tools_etc_hdr_pure_gs_gate.elf` (`66602` B, SHA-256 `b1bd0fcd0d147c99dee05eb29561f29fc0befa1d2610dc10b5d2a7d9555504d2`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1196315204` / `"DRNG"`)
- **Rules**:
  - Allowlisted keys: `HRNGDEVICE`, `RNGDOPTIONS`, `HRNGCORE`, `EXTRAOPTIONS`, `PIDFILE`, `ENTROPY_SRC`, `FILL_WATERMARK`, `FEED_INTERVAL`, `RANDOM_STEP`, `TIMEOUT`, `VERBOSE`, `ENABLE`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
