# environment-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Linux PAM `/etc/environment`.

- **Source**: `environment_etc_hdr_pure_gs_gate.gs`
- **Binary**: `environment_etc_hdr_pure_gs_gate.elf` (`71834` B, SHA-256 `3bba0ca4b22520146f57761adb40f938ac8e4479dc5115620f540461b0790647`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1162761795` / `"ENVC"`)
- **Rules**:
  - Strict POSIX env identifier keys `[A-Z_][A-Z0-9_]*` (max 64 B); rejects `export ` prefix.
  - Supports `KEY=VALUE` (unquoted, no spaces/quotes/backslashes/`#`), `KEY="VALUE"`, `KEY=""`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending slot (`seen_mask` + 16-slot committed key tag table).
  - Rejects missing `=`, empty unquoted value, unclosed quotes, trailing garbage, bare `CR`, control bytes, and `DEL`.
