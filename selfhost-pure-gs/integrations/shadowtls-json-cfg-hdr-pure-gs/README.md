# shadowtls-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for ShadowTLS v3 TLS handshake proxy JSON configuration headers (`RFC 8259` root object).

- **Magic:** `0x53544c53` (`1398033491`, `"STLS"`)
- **Allowlisted top-level keys (12):** `client`, `server`, `listen`, `password`, `handshake`, `wildcard_sni`, `strict_mode`, `fastopen`, `nodelay`, `timeout`, `log_level`, `flags`
- **Checks:** strict root object framing, staged pending-slot duplicate top-level key rejection (slot `7` -> committed mask slot `6` on `:`), unknown-key rejection (including `inbounds`/`proxy`), trailing-comma rejection, control-byte rejection (`< 0x20` or `0x7f`), empty object and truncated input rejection.
- **Self-tests:** 44 deterministic cases compiled directly into `shadowtls_json_cfg_hdr_pure_gs_gate.gs` (`STREAM=1464` bytes across 12 chunks).
- **ABI:** `--det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result` (`u64` length header + `8192 * i32` stdin, `32768` bytes stdout).
- **Dependencies:** zero libc, zero `.sh/.py/.mjs/.c` helper scripts.
