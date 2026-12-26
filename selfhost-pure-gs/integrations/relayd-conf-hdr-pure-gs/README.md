# relayd-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for OpenBSD `relayd.conf(5)` relay/load-balancer configurations.

- Allowlisted blocks/directives: `log`, `interval`, `timeout`, `table`, `redirect`, `relay`, `protocol`, `http`, `tls`, `listen`, `forward`.
- Enforces balanced braces (depth <= 1), `#` comments (`LF`/`CRLF`), duplicate top-level directive and duplicate named-block rejection, missing block-name rejection, and tab/control-byte rejection.
- Rolling hash modulo `65521` (overflow-safe in 32-bit integers).
- Pure unconditional-write per-byte transition (zero side-effecting `wr` inside ternary branches).
- Compiled deterministically via `gs_driver_p3.elf --det-compile --region-result` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`, `DET=true`).
- Self-tests: `48/48 PASS` (`T00..T47`), 2-run `env -i PATH=""` stdout parity SHA-256 `6c4bec9cce4d72643f0faa2e7b8121bd7dc337ca0af024dd69d3272f9dcb1752`.
- Artifact: `relayd_conf_hdr_pure_gs_gate.elf` (`129498` bytes, SHA-256 `b644a411c2a9dba73782664fa16b16a3b57d83df754bb166c22d636e5c50faf2`).
