# systemd-networkd-srr-hdr-pure-gs

Pure-GS static zero-libc ELF64 `systemd.network(5)` / `tc` `[SRR]` INI validator gate.

- Pivoted from already-existing `systemd-networkd-fq-pie-hdr-pure-gs` and `systemd-networkd-qfq-hdr-pure-gs` at HEAD `22c0b724d7253ad9477ac2907cc0b2be55cd2218`.
- Allowlisted keys: `Parent`, `Handle`, `PacketLimit`, `QuantumBytes`, `Weight`.
- Magic: `0x53525231` (`"SRR1"`).
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` parity SHA-256: `399bd1b22009d2239b7c9515639a4cf585435896af4757cb386cbf03f7f886f9`.
- Binary: `63082` bytes, SHA-256: `f3e5a4dbc0bc02cb5ba3436772e63cfd254223732c51cd0be0188cf392e50616`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`.
