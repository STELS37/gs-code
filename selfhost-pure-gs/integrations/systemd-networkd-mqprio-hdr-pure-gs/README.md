# systemd-networkd-mqprio-hdr-pure-gs

Pure-GS static zero-libc ELF64 `systemd.network(5)` `[MQPRIO]` Multiqueue Priority INI validator gate.

- Allowlisted keys: `Parent`, `Handle`, `TrafficClasses`, `PriorityMap`, `QueueCount`, `QueueOffset`.
- Magic: `0x4D515052` (`"MQPR"`).
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` parity SHA-256: `b861f18c26b213270fecc0edafc374168c5e8fc447335fe3cf1502bc4f05e3d1`.
- Binary: `73594` bytes, SHA-256: `0555c85a6a643975f7fdce844fce55016dee3c38386516c16d9a556fd7a05440`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`.
