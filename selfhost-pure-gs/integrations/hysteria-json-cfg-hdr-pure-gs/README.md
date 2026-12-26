# hysteria-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Hysteria2 QUIC proxy JSON configuration headers (`RFC 8259` root object).

- **Magic:** `0x48595332` (`1213813554`, `"HYS2"`)
- **Allowlisted top-level keys (12):** `server`, `auth`, `tls`, `bandwidth`, `ignoreClientBandwidth`, `quic`, `socks5`, `http`, `tcpForwarding`, `udpForwarding`, `masquerade`, `outbounds`
- **Checks:** strict root object framing, staged pending-slot duplicate top-level key rejection (slot `7` -> committed mask slot `6` on `:`), unknown-key rejection (including `inbounds`/`listen`), trailing-comma rejection, control-byte rejection (`< 0x20` or `0x7f`), empty object and truncated input rejection.
- **Self-tests:** 44 deterministic cases compiled directly into `hysteria_json_cfg_hdr_pure_gs_gate.gs` (`STREAM=1405` bytes across 11 chunks).
- **ABI:** `--det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result` (`u64` length header + `8192 * i32` stdin, `32768` bytes stdout).
- **Dependencies:** zero libc, zero `.sh/.py/.mjs/.c` helper scripts.
