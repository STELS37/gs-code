# xr-lb-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Crossroads (`xr`) HTTP/TCP load balancer configurations.

- Allowlisted directives: `server`, `backend`, `listen`, `dispatch`, `balance`, `weight`, `timeout`, `maxconn`, `log`, `pid`, `user`, `group`, `health`, `retry`, `ssl`.
- Enforces `#` comments (`LF`/`CRLF`), duplicate singleton directive rejection (`listen`, `dispatch`, `balance`, `timeout`, `maxconn`, `log`, `pid`, `user`, `group`, `retry`), and control-byte/tab/bare-CR rejection.
- Rolling hash modulo `65521` (overflow-safe in 32-bit integers).
- Pure unconditional-write per-byte state transition (zero side-effecting `wr()` inside ternaries).
- Compiled deterministically via `gs_driver_p3.elf --det-compile --region-result` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`, `DET=true`).
- Self-tests: `48/48 PASS` (`T00..T47`), 2-run `timeout 3s env -i PATH=""` stdout parity SHA-256 `e6f2f20161f30a470cb28fd2e144c6e9c32667949a29ec8710d09685f2424e56`.
- Artifact: `xr_lb_conf_hdr_pure_gs_gate.elf` (`75386` bytes, SHA-256 `8063d4c8b90abfb20c0863ce30b98198caa0457823e3176cc3cfd4204d1fd30e`).
