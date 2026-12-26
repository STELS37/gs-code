# naiveproxy-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for NaiveProxy HTTPS proxy JSON configuration headers (`RFC 8259` root object).

- **Magic:** `0x4e414956` (`1312901462`, `"NAIV"`)
- **Allowlisted top-level keys (12):** `listen`, `proxy`, `log`, `host-resolver-rules`, `insecure-concurrency`, `extra-headers`, `padding`, `no-post-quantum`, `resolver-range`, `tls-verify`, `timeout`, `flags`
- **Checks:** strict root object framing, staged pending-slot duplicate top-level key rejection (slot `7` -> committed mask slot `6` on `:`), unknown-key rejection (including `inbounds`/`server`), trailing-comma rejection, control-byte rejection (`< 0x20` or `0x7f`), empty object and truncated input rejection.
- **Self-tests:** 44 deterministic cases compiled directly into `naiveproxy_json_cfg_hdr_pure_gs_gate.gs` (`STREAM=1558` bytes across 13 chunks).
- **ABI:** `--det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result` (`u64` length header + `8192 * i32` stdin, `32768` bytes stdout).
- **Dependencies:** zero libc, zero `.sh/.py/.mjs/.c` helper scripts.
