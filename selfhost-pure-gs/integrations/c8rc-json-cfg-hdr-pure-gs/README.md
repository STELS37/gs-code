# c8rc-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for c8 (`.c8rc.json`) coverage configuration files.

## Rules Enforced
- Strict RFC 8259 JSON root object (`{ ... }`), rejecting empty/whitespace-only inputs and non-object roots.
- 15 allowlisted top-level keys (15-bit duplicate mask, staged slot `572` -> committed mask slot `560`):
  `$schema`, `all`, `check-coverage`, `branches`, `lines`, `functions`, `statements`, `per-file`, `include`, `exclude`, `reporter`, `reports-dir`, `extension`, `clean`, `skip-full`.
- Rejects unknown top-level keys (`rc=4`), duplicate top-level keys (`rc=5`), trailing commas (`rc=6`), disallowed control bytes / DEL (`rc=7`), unquoted keys (`rc=8`), and malformed JSON syntax (`rc=3`).

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile c8rc_json_cfg_hdr_pure_gs_gate.gs c8rc_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `c8rc_json_cfg_hdr_pure_gs_gate.elf` ( B, SHA-256 ``, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS` (22 valid + 22 invalid), magic `0x43385243` (`C8RC`), version `1`.
- 2-run `env -i PATH=""` stdout parity SHA-256: ``.
