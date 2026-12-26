# systemd-networkd-red-hdr-pure-gs

Pure-GS static zero-libc ELF64 `systemd.network(5)` `[RED]` INI validator gate.

- Pivoted from already-existing `systemd-networkd-pie-hdr-pure-gs` at HEAD `4bb0cbd7f0980d81dd2efd44aaf4b8d1addbe29a`.
- Allowlisted keys: `Parent`, `Handle`, `PacketLimit`, `TargetSec`, `IntervalSec`, `ECN`.
- Magic: `0x52454451` (`"REDQ"`).
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` parity SHA-256: `183b30255243171646f78fb4392517d2d9e8eb23453f70cb92cb0a1661fe3cd6`.
- Binary: `61786` bytes, SHA-256: `d3000161fb563ce657883dc2f37f5bf1e64fcdd10040880dd2a0478c50d2e4ae`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`.
