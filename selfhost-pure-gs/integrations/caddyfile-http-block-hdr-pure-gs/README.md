# `caddyfile-http-block-hdr-pure-gs`

Standalone Pure-GS zero-libc ELF64 validator for ASCII Caddyfile HTTP site-block framing and directives.

## Scope

- Requires at least one site block (`<host_or_port> { ... }`) with optional `:port` in `1..65535` (supports IPv4, hostnames, bracketed IPv6 `[::1]:8443`, and `http://`/`https://` schemes).
- Enforces balanced `{}` nesting up to depth `16`.
- Allowlists directives inside site blocks: `reverse_proxy`, `file_server`, `root`, `encode`, `tls`, `redir`, `respond`, `header`, `handle`, `route`, `log`.
- Enforces required arguments on `reverse_proxy`, `root`, `redir`, `encode`, `respond`, and `header`.
- Validates `reverse_proxy` upstream `<host>:<port>` syntax with port bounds `1..65535` (including IPv6 bracketed upstreams and optional `http://` scheme).
- Handles `LF`/`CRLF` line endings, `#` comments, quoted strings `"..."` with `\"` escapes, and rejects control bytes (`< 32` except tab/LF/CR) and `>= 127`.

## Self-Test & Build

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Geometry: `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: stdin `uint64(8192)` + `8192 * 4` zero bytes; stdout `8192` little-endian `i32` slots (`[0..43]` per-test flags, `[60]=passed`, `[61]=total=44`).
- Verification: `44/44 PASS` under `env -i PATH=""`, 2x deterministic build (`DET=1`), `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
