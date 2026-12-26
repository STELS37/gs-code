# gobetween-toml-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for gobetween TCP/UDP/TLS load balancer `gobetween.toml` configurations.

- Allowlisted sections: `[logging]`, `[api]`, `[metrics]`, `[defaults]`, `[servers]`, `[servers.discovery]`, `[servers.healthcheck]`, `[servers.tls]`, `[servers.backends]`.
- Enforces `#` comments (`LF`/`CRLF`), duplicate singleton section rejection (`[logging]`, `[api]`, `[metrics]`, `[defaults]`, `[servers]`), malformed header and key-value rejection, and control-byte/tab/bare-CR rejection.
- Rolling hash modulo `65521` (overflow-safe in 32-bit integers).
- Pure unconditional-write per-byte state transition (zero side-effecting `wr()` inside ternaries).
- Compiled deterministically via `gs_driver_p3.elf --det-compile --region-result` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`, `DET=true`).
- Self-tests: `48/48 PASS` (`T00..T47`), 2-run `timeout 3s env -i PATH=""` stdout parity SHA-256 `7758defe8059813878ea88b043aec86cc105d42c03a876f35efa954fa28e0688`.
- Artifact: `gobetween_toml_hdr_pure_gs_gate.elf` (`85770` bytes, SHA-256 `f144e7a90789844920b750aa5c1bc3638e47cd3604cd9e2a9b1d06372d38d390`).
