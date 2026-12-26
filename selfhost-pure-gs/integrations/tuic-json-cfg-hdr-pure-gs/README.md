# tuic-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for TUIC v5 QUIC proxy JSON configuration headers (`RFC 8259` root object).

- **Magic:** `0x54554943` (`1414875459`, `"TUIC"`)
- **Allowlisted top-level keys (12):** `relay`, `local`, `log_level`, `server`, `uuid`, `password`, `congestion_control`, `alpn`, `zero_rtt_handshake`, `udp_relay_mode`, `auth_timeout`, `gc_interval`
- **Checks:** strict root object framing, staged pending-slot duplicate top-level key rejection (slot `7` -> committed mask slot `6` on `:`), unknown-key rejection (including `inbounds`/`bandwidth`), trailing-comma rejection, control-byte rejection (`< 0x20` or `0x7f`), empty object and truncated input rejection.
- **Self-tests:** 44 deterministic cases compiled directly into `tuic_json_cfg_hdr_pure_gs_gate.gs` (`STREAM=1519` bytes across 12 chunks).
- **ABI:** `--det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result` (`u64` length header + `8192 * i32` stdin, `32768` bytes stdout).
- **Dependencies:** zero libc, zero `.sh/.py/.mjs/.c` helper scripts.
