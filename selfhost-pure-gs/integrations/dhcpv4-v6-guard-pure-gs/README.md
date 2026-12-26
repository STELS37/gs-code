# Pure-GS Zero-Libc RFC 2131 DHCPv4 & RFC 8415 DHCPv6 Security Guard

Standalone deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/dhcpv4-v6-guard-pure-gs/` (zero changes to `std/`).

## Scope
- **Linear `s:ints`**: strict single-use bindings, zero recursion, bounded `iterate(...)`, no signed `i32` bit-31 shifts.
- **RFC 2131 DHCPv4**: fixed 236-byte header + magic cookie `0x63825363`, `op` (`1|2`), `htype=1`/`hlen=6`, `hops <= 16`, strict TLV options loop (`0x00` pad, `0xFF` end required), duplicate/invalid option 53 (msg type `1..8`) reject, bogon/zero server-id (`0.0.0.0`, `255.255.255.255`, `127.0.0.0/8`, `224.0.0.0/4`) reject, `lease-time=0` reject, truncated/overflow option length reject.
- **RFC 8415 DHCPv6**: 4-byte header (`msg-type 1..13` + 24-bit transaction-id) or 34-byte relay header (`hop-count <= 8`), strict 16-bit option code/len TLV bounds, mandatory ClientID/ServerID checks (and Option 9 RelayMsg for relay messages), reject truncated/oversized (`> 128` DUID)/empty/duplicate DUID options.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`DET=true`, `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64: `26458` bytes, `sha256: 995158bcf173054e5ef5c05bbdc95b31e5755f781a0487426635fc1f4e79b559`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Runtime: `env -i PATH=""`, stdin `<Q 8192 + 32768 zero bytes`, stdout `32768` LE bytes
- Result: `44/44 PASS`, 2-run SHA-256 parity: `f58c80d1bfc857b74a2f8c742486a3215a0e0bcb1d8ab60e0cfb631545c09997`
- Summary ABI: `s[7936..7943] = (overall_ok, passed, 44, last_fail, v4_ok, v6_ok, sec_ok, 1145586484)` (`0x44484334 "DHC4"`)
