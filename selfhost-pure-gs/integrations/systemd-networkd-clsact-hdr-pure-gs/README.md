# systemd-networkd-clsact-hdr-pure-gs

Pure-GS static zero-libc ELF64 `systemd.network(5)` `[Clsact]` qdisc INI validator gate.

- Pivoted from already-existing `systemd-networkd-fq-codel-hdr-pure-gs`, `systemd-networkd-netem-hdr-pure-gs`, and `systemd-networkd-drr-hdr-pure-gs` at HEAD `a388744ca08299e4b77ca06205713029831ca3a6`.
- Allowlisted keys: `Parent`, `Handle`.
- Magic: `0x434C5341` (`"CLSA"`).
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` parity SHA-256: `0b34bb118cbf201821a242c4beb706db53e7703c0d7f503eb8f260ff1fea9f67`.
- Binary: `66314` bytes, SHA-256: `029a12d7f85a64de1fcbc4c34fe5cf7aba3c5bbb37ebc2b9577af6a5ba230bec`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`.
