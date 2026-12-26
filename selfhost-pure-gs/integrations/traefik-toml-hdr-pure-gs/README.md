# traefik-toml-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Traefik static `traefik.toml` TOML configurations.

- Allowlisted sections: `[global]`, `[serversTransport]`, `[entryPoints]`, `[providers]`, `[api]`, `[ping]`, `[metrics]`, `[tracing]`, `[log]`, `[accessLog]`, `[certificatesResolvers]`.
- Enforces `#` comments (`LF`/`CRLF`), duplicate singleton section rejection, malformed header and key-value rejection, and control-byte/tab/bare-CR rejection.
- Rolling hash modulo `65521` (overflow-safe in 32-bit integers).
- Pure unconditional-write per-byte state transition (zero side-effecting `wr()` inside ternaries).
- Compiled deterministically via `gs_driver_p3.elf --det-compile --region-result` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`, `DET=true`).
- Self-tests: `48/48 PASS` (`T00..T47`), 2-run `timeout 3s env -i PATH=""` stdout parity SHA-256 `2f48e3576079f1a41310301fce46a5b1e6eab99f01b773f777e3179cc105c9f6`.
- Artifact: `traefik_toml_hdr_pure_gs_gate.elf` (`81018` bytes, SHA-256 `15abf6f8f0a9b7efe9d4689c99c8477771b01f675c36da736d7bef140a29db6c`).
