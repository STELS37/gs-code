# pen-lb-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Pen TCP/HTTP load balancer `pen.conf` configurations.

- Allowlisted directives: `acl`, `allow`, `deny`, `client_acl`, `control`, `control_acl`, `debug`, `log`, `pid`, `roundrobin`, `server`, `timeout`, `user`, `group`, `weight`.
- Enforces `#` comments (`LF`/`CRLF`), duplicate singleton directive rejection (`client_acl`, `control`, `control_acl`, `debug`, `log`, `pid`, `roundrobin`, `timeout`, `user`, `group`), and control-byte/tab/bare-CR rejection.
- Rolling hash modulo `65521` (overflow-safe in 32-bit integers).
- Pure unconditional-write per-byte state transition (zero side-effecting `wr()` inside ternaries).
- Compiled deterministically via `gs_driver_p3.elf --det-compile --region-result` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`, `DET=true`).
- Self-tests: `48/48 PASS` (`T00..T47`), 2-run `timeout 3s env -i PATH=""` stdout parity SHA-256 `2917676d175d0df50cdf04fc7d9a67f22220cb4e48e2862ad275a1858956e385`.
- Artifact: `pen_lb_conf_hdr_pure_gs_gate.elf` (`78714` bytes, SHA-256 `7679455191cb7ad79b028241d396865ea9ce4f612ad11bbfb38baf0922cc9a69`).
