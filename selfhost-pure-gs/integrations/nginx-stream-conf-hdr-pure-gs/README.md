# nginx-stream-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Nginx `stream {}` L4 TCP/UDP proxy configurations.

## What it validates
- Strict block nesting: top-level `stream {}`, nested `upstream <name> {}` and `server {}` (balanced braces, no nested `stream {}`)
- Allowlisted directives: `upstream`, `server`, `listen`, `proxy_pass`, `proxy_timeout`, `proxy_connect_timeout`, `ssl_certificate`, `ssl_certificate_key`, `resolver`, `zone`, `least_conn`, `hash`
- Semicolon termination on all leaf directives
- Streaming port bounds `1..65535` on `listen` (required; bare port, `host:port`, or `[::]:port`) and on `upstream` `server` / `proxy_pass` when a port is present
- `#` comments (`LF`/`CRLF`) and control-byte rejection (`< 0x20` except tab/LF/CR)

## Deterministic build & verification
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/nginx-stream-conf-hdr-pure-gs/nginx_stream_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nginx-stream-conf-hdr-pure-gs/nginx_stream_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- ELF SHA-256: ``
- Hardening: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Built-in self-tests: `48/48 PASS` (`T0..T47`)
- Runtime ABI: stdin = LE64 word count `8192` + `32768` zero bytes; stdout = `32768` bytes (`8192` LE32 words), summary at `vals[7936..7943]` (magic `0x4e475354` = `"NGST"`), per-test flags at `vals[8000..8047]`
