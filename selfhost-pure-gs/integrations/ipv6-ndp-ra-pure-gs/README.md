# IPv6 NDP & RA Guard Pure-GS Zero-Libc Verifier

Standalone deterministic zero-libc Pure-GS subsystem verifying RFC 4861 / RFC 6105 / RFC 8106 IPv6 Neighbor Discovery and RA Guard (RS/RA/NS/NA/Redirect `133..137`, `code == 0`, 8-byte aligned options `len >= 1`, SLLA/TLLA/PrefixInfo/RedirectedHdr/MTU/RDNSS, rogue-RA guard).

Does not modify `std/` and does not duplicate `dhcpv4-v6-guard-pure-gs/`.

## Checks (42/42)

- **Group 1 (1..14):** Base NDP headers (`133..137`, `code == 0`, fixed lengths), RA reserved flags, RFC 6105 unauthorized rogue-RA rejection.
- **Group 2 (15..28):** Strict RA `router_lifetime <= 9000`, NA/Redirect bounds & reserved flags, SLLA/TLLA `len=1`, Prefix Info `len=4`, `prefix_len <= 128`, reserved flags, `preferred <= valid`, Redirected Header reserved bytes.
- **Group 3 (29..42):** MTU `len=1` & `>= 1280`, RDNSS odd `len >= 3`, multi-option RA, zero-length anti-loop, truncation/overflow/trailing bytes, `<= 32` option cap.

## Latest Verification

- `DET=true` (` B`, `sha256: `)
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- `env -i PATH=""` 2-run SHA-256 parity: ``
- `42/42 PASS` (`overall=1`, `first_fail=0`, `g1=1 g2=1 g3=1`)
