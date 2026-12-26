# balance-lb-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Balance TCP load balancer configurations.

- Allowlisted directives: `group`, `bind`, `port`, `host`, `maxc`, `hash`, `autodisable`, `disable`, `enable`, `channel`, `pid`, `user`, `foreground`, `debug`, `timeout`.
- Enforces `#` comments (`LF`/`CRLF`), duplicate singleton directive rejection (`group`, `bind`, `port`, `maxc`, `hash`, `autodisable`, `pid`, `user`, `foreground`, `debug`, `timeout`), and control-byte/tab/bare-CR rejection.
- Rolling hash modulo `65521` (overflow-safe in 32-bit integers).
- Pure unconditional-write per-byte state transition (zero side-effecting `wr()` inside ternaries).
- Compiled deterministically via `gs_driver_p3.elf --det-compile --region-result` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`, `DET=true`).
- Self-tests: `48/48 PASS` (`T00..T47`), 2-run `timeout 3s env -i PATH=""` stdout parity SHA-256 `b2bd8a7adf9b3764c96240ddf24e4db03041ce8b7cbef5b1e5853eb2fd79435b`.
- Artifact: `balance_lb_conf_hdr_pure_gs_gate.elf` (`66634` bytes, SHA-256 `f18b1c4e4fb8e14701790fc006814ec329e5bb58e10392301668c639d33e9a2a`).
