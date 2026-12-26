# RFC 8907 TACACS+ Pure-GS Security Guard (`tacacs-plus-pure-gs`)

Standalone deterministic Pure-GS zero-libc parser and security verifier for RFC 8907 TACACS+ packets.

- Source: `tacacs_plus_pure_gs_gate.gs`
- Binary: `tacacs_plus_pure_gs_gate.elf` (static zero-libc ELF64, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Checks: 46 deterministic test vectors covering 12-byte header (`0xC0`/`0xC1`, `type` `1..3`, `seq_no` `1..255` with odd/even client/server parity enforcement, reserved flag bits `== 0`, `session_id != 0`, exact `12 + length == buf_len` with `<= 65536` anti-DoS cap), strict encrypted-only policy rejecting `UNENCRYPTED` (`0x01`), AUTHEN `action` allowlist (`1,2,4`), `priv_lvl <= 15`, and exact AUTHEN/AUTHOR/ACCT body bounds.
- Strict linear `s:ints` with zero recursion, zero loops/`iterate`, and no signed i32 bit-31 shifts.
- Verified with `env -i PATH=""` and 2-run SHA-256 parity.
