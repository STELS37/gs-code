# gelf-graylog-json-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for **GELF v1.1** (Graylog Extended Log Format) JSON messages.

## Validated Rules
- Balanced JSON object `{}` / nested `[]` framing with strict JSON whitespace and no trailing garbage.
- Required `"version": "1.1"` exact string.
- Required non-empty `"host"` string.
- Required non-empty `"short_message"` string.
- Optional `"full_message"` string.
- Optional `"timestamp"` non-negative number (integer or decimal).
- Optional `"level"` integer in syslog severity range `0..7`.
- Optional custom fields matching `^_[A-Za-z0-9_.-]+$` with explicit rejection of forbidden `"_id"`.
- Rejects duplicate standard or custom keys, unknown non-underscore top-level keys, malformed JSON, unescaped control bytes (`< 0x20`), and invalid escape sequences.

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Binary: `gelf_graylog_json_hdr_pure_gs_gate.elf` (`` B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-test: `44/44 PASS` (`MAGIC=0x47454c46`, `OK=1`, `ERR=0`)
- 2-run deterministic stdout SHA-256 under `env -i PATH=""`: ``
