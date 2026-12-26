# juicity-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Juicity QUIC proxy JSON configuration headers (`RFC 8259` root object).

- **Magic:** `0x4a554943` (`1247103299`, `"JUIC"`)
- **Allowlisted top-level keys (12):** `listen`, `users`, `certificate`, `private_key`, `congestion_control`, `log_level`, `send_through`, `disable_outbound_udp443`, `fwmark`, `server`, `uuid`, `password`
- **Checks:** strict root object framing, staged pending-slot duplicate top-level key rejection (slot `7` -> committed mask slot `6` on `:`), unknown-key rejection (including `inbounds`/`alpn`), trailing-comma rejection, control-byte rejection (`< 0x20` or `0x7f`), empty object and truncated input rejection.
- **Self-tests:** 44 deterministic cases compiled directly into `juicity_json_cfg_hdr_pure_gs_gate.gs` (`STREAM=1511` bytes across 12 chunks).
- **ABI:** `--det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result` (`u64` length header + `8192 * i32` stdin, `32768` bytes stdout).
- **Dependencies:** zero libc, zero `.sh/.py/.mjs/.c` helper scripts.
