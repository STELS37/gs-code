# systemd-networkd-etf-hdr-pure-gs

Pure-GS static zero-libc ELF64 `systemd.network(5)` `[ETF]` Earliest TxTime First INI validator gate.

- Allowlisted keys: `Parent`, `Handle`, `ClockID`, `DeltaUSec`, `DeadlineMode`, `SkipSockCheck`.
- Magic: `0x45544631` (`"ETF1"`).
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` parity SHA-256: `fd0b263e59fb0a81812cabdb0bb81956ae770de66be5a103e2f0f9c698b6b281`.
- Binary: `69114` bytes, SHA-256: `58f8d446c97f6ea5dd8d2157419e7601cce777623e89d8b6d1271c8372a2fbb6`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`.
