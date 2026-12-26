# systemd-networkd-skbprio-hdr-pure-gs

Pure-GS static zero-libc ELF64 `systemd.network(5)` / `tc` `[SKBPrio]` INI validator gate.

- Pivoted from already-existing `systemd-networkd-choke-hdr-pure-gs` and `systemd-networkd-red-hdr-pure-gs` at HEAD `d7c1fdaa6e8cbecfc25307952b6be35040c442c1`.
- Allowlisted keys: `Parent`, `Handle`, `PacketLimit`.
- Magic: `0x534B4250` (`"SKBP"`).
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` parity SHA-256: `4302751c46e0df3dd1036772b624df4a0bd89e05f474b6b95445c8670deda0cc`.
- Binary: `71306` bytes, SHA-256: `5be4e3d5f7ec0a5750fea74565ef11e78517827887abc92c726fb7b179de3982`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`.
