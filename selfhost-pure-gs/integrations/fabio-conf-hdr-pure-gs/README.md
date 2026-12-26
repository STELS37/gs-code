# fabio-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Fabio HTTP/TCP/TLS load balancer `fabio.properties` configurations.

- Allowlisted keys: `proxy.addr`, `proxy.strategy`, `proxy.matcher`, `proxy.cs`, `proxy.dialtimeout`, `proxy.readtimeout`, `proxy.writetimeout`, `registry.backend`, `registry.consul.addr`, `ui.addr`, `log.level`, `metrics.target`.
- Enforces `#` comments (`LF`/`CRLF`), duplicate key rejection, missing `=` / empty key rejection, and control-byte/tab/bare-CR rejection.
- Rolling hash modulo `65521` (overflow-safe in 32-bit integers).
- Pure unconditional-write per-byte state transition (zero side-effecting `wr()` inside ternaries).
- Compiled deterministically via `gs_driver_p3.elf --det-compile --region-result` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`, `DET=true`).
- Self-tests: `48/48 PASS` (`T00..T47`), 2-run `timeout 3s env -i PATH=""` stdout parity SHA-256 `52433701d93b7c72ae3bd92ec45bb4ff18dc27a0a9ce6fd421092cb0ef02e202`.
- Artifact: `fabio_conf_hdr_pure_gs_gate.elf` (`88170` bytes, SHA-256 `7701ebbdd6f8b0fdd2e03c598aa85b6466eabb92ace3df7f38a43bc4b7f1fa62`).
