# haproxy-cfg-block-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for ASCII HAProxy configuration (`haproxy.cfg`).

## Checks
- Section headers: `global`, `defaults [name]`, `frontend <name>`, `backend <name>`, `listen <name>`.
- Requires at least one of `global`, `frontend`, `backend`, or `listen` (rejects empty or `defaults`-only configs).
- `mode` validated in `{http, tcp, health}` inside `defaults`/`frontend`/`backend`/`listen` (rejected in `global`).
- `bind <addr>:<port>` validated with port in `1..65535` (supports IPv6 `[::1]:8080`, `*:80`, trailing options) only in `frontend`/`listen`.
- `server <name> <host>:<port>` validated with port in `1..65535` only in `backend`/`listen`.
- Supports `#` line comments and `LF`/`CRLF` line endings; rejects directives before the first section, missing section names, invalid modes, out-of-range/non-numeric ports, control bytes, and non-ASCII bytes.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/haproxy-cfg-block-hdr-pure-gs/haproxy_cfg_block_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/haproxy-cfg-block-hdr-pure-gs/haproxy_cfg_block_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Runtime ABI: `stdin` = `u64(8192)` + `8192 * i32` zero words; `stdout` = `8192 * i32`.
- Output slots: `[0..43]` per-test pass flags (`1` = PASS), `[60]` = passed (`44`), `[61]` = total (`44`).
- Static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`.
- Self-test coverage: `44/44 PASS` (12 positive, 32 negative) under `env -i PATH=""`.
