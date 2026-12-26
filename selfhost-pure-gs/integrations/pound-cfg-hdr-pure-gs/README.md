# pound-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Pound reverse proxy `pound.cfg` configurations.

- Allowlisted directives/blocks: `User`, `Group`, `Daemon`, `LogLevel`, `Alive`, `Client`, `TimeOut`, `Control`, `ListenHTTP`, `ListenHTTPS`, `Service`, `BackEnd`, `End`.
- Enforces `#` comments (`LF`/`CRLF`), balanced block nesting (max depth `3`, `ListenHTTP`/`ListenHTTPS` top-level only), duplicate singleton directive rejection, and control-byte/tab/bare-CR rejection.
- Rolling hash modulo `65521` (overflow-safe in 32-bit integers).
- Pure unconditional-write per-byte state transition (zero side-effecting `wr()` inside ternaries).
- Compiled deterministically via `gs_driver_p3.elf --det-compile --region-result` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`, `DET=true`).
- Self-tests: `48/48 PASS` (`T00..T47`), 2-run `timeout 3s env -i PATH=""` stdout parity SHA-256 `f9756fcde7eabb09f7fa31f7dda23ecdb74aa3c4ee5930f84ad360d55e9ab84f`.
- Artifact: `pound_cfg_hdr_pure_gs_gate.elf` (`95978` bytes, SHA-256 `b37ca8ee4386d9b0fdb780553d096810b9c31b881ea3c73a38879f30d92d57d1`).
