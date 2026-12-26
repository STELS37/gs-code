# DHCPv6 & IPv6 NDP Pure-GS Zero-Libc Guard

Standalone deterministic zero-libc Pure-GS subsystem verifying RFC 8415 DHCPv6 (4-byte header, option TLVs, duplicate ID guard, DUID LLT/EN/LL/UUID validation) and RFC 4861 IPv6 Neighbor Discovery (RS/RA/NS/NA/Redirect `133..137`, RA Guard, 8-byte option alignment).

Does not modify `std/`.

## Checks (42/42)

- **Group 1 (1..14):** DHCPv6 header (`msg_type 1..11`), option TLV bounds, duplicate `ClientID`/`ServerID` rejection.
- **Group 2 (15..28):** DHCPv6 DUID types `1..4` & minimal length checks, `<= 32` option cap, valid NDP RS/RA/NS/NA.
- **Group 3 (29..42):** NDP Redirect, `code == 0`, strict RA `router_lifetime <= 9000`, reserved flag checks, zero-length option anti-loop, truncation & trailing byte rejection.

## Latest Verification

- `DET=true` (` B`, `sha256: `)
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- `env -i PATH=""` 2-run SHA-256 parity: ``
- `42/42 PASS` (`overall=1`, `first_fail=0`, `g1=1 g2=1 g3=1`)
