# trojan-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Trojan TLS proxy JSON configuration headers (`RFC 8259` root object).

- **Magic:** `0x54524f4a` (`1414680394`, `"TROJ"`)
- **Allowlisted top-level keys (12):** `run_type`, `local_addr`, `local_port`, `remote_addr`, `remote_port`, `password`, `log_level`, `ssl`, `tcp`, `router`, `mysql`, `api`
- **Checks:** strict root object framing, staged pending-slot duplicate top-level key rejection (slot `7` -> committed mask slot `6` on `:`), unknown-key rejection (including `inbounds`/`outbounds`), trailing-comma rejection, control-byte rejection (`< 0x20` or `0x7f`), empty object and truncated input rejection.
- **Self-tests:** 44 deterministic cases compiled directly into `trojan_json_cfg_hdr_pure_gs_gate.gs` (`STREAM=1416` bytes across 12 chunks).
- **ABI:** `--det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result` (`u64` length header + `8192 * i32` stdin, `32768` bytes stdout).
- **Dependencies:** zero libc, zero `.sh/.py/.mjs/.c` helper scripts.
