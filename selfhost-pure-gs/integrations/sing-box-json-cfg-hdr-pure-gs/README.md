# sing-box-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for sing-box universal proxy platform JSON configuration headers (`RFC 8259` root object).

- **Magic:** `0x53424f58` (`1396854616`, `"SBOX"`)
- **Allowlisted top-level keys (12):** `log`, `dns`, `ntp`, `certificate`, `endpoints`, `inbounds`, `outbounds`, `route`, `services`, `experimental`, `providers`, `rule_sets`
- **Checks:** strict root object framing, staged pending-slot duplicate top-level key rejection (slot `7` -> committed mask slot `6` on `:`), unknown-key rejection (including `routing`/`metrics`), trailing-comma rejection, control-byte rejection (`< 0x20` or `0x7f`), empty object and truncated input rejection.
- **Self-tests:** 44 deterministic cases compiled directly into `sing_box_json_cfg_hdr_pure_gs_gate.gs` (`STREAM=1365` bytes across 11 chunks).
- **ABI:** `--det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result` (`u64` length header + `8192 * i32` stdin, `32768` bytes stdout).
- **Dependencies:** zero libc, zero `.sh/.py/.mjs/.c` helper scripts.
