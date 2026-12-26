# reality-json-cfg-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Xray REALITY TLS camouflage proxy JSON configuration files.

- **Format**: Strict RFC 8259 JSON root object
- **Allowlisted top-level keys (12)**: `dest`, `serverNames`, `privateKey`, `shortIds`, `show`, `ver`, `xver`, `fingerprint`, `publicKey`, `spiderX`, `timeout`, `flags`
- **Security & syntax checks**:
  - `LF`/`CRLF` line endings with bare-`CR` rejection (`prev_cr` slot `4`)
  - Duplicate top-level key rejection via staged pending slot `7` flushed into seen mask slot `6` on `:`
  - Trailing-comma rejection
  - Control-byte rejection (`0x00`..`0x1F`, `0x7F` inside strings)
  - Strict escape validation
- **Deterministic self-tests**: 44 cases (22 valid, 22 invalid), `MAGIC=0x5245544a`
- **Build**: `gs_driver_p3.elf --det-compile --region-result` (`zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- **Files**: `README.md`, `reality_json_cfg_hdr_pure_gs_gate.gs`, `reality_json_cfg_hdr_pure_gs_gate.elf`, `SHA256SUMS`
