# Pure-GS Zero-Libc RFC 4511 LDAPv3 BER & Filter Security Guard

Standalone deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/ldapv3-ber-pure-gs/` (zero changes to `std/`).

## Scope
- **Linear `s:ints`**: strict single-use bindings, zero recursion, bounded `iterate(...)`, no signed `i32` bit-31 shifts.
- **RFC 4511 BER Framing**: outer `SEQUENCE` (`0x30`), definite canonical length (reject indefinite `0x80`, non-minimal long form, truncation, trailing bytes), positive `messageID` (`1..2147483647`), `protocolOp` allowlist (`0x60` BindRequest, `0x61` BindResponse, `0x63` SearchRequest, `0x64` SearchResultEntry, `0x65` SearchResultDone, `0x42` UnbindRequest, `0x68` AddRequest, `0x4A` DelRequest).
- **Security Guards**: BindRequest version=`3` and non-empty simple-bind password (unauthenticated bind CVE guard), SearchRequest `scope` (`0..2`), `derefAliases` (`0..3`), `sizeLimit` (`0..10000`), `timeLimit` (`0..3600`), `typesOnly` canonical bool, iterative filter parser with explicit stack and depth cap (`<= 6`), null/control byte rejection across DN and filter strings.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`DET=true`, `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64: `106858` bytes, `sha256: 328c52c75bf3115d4546fbc761e070dbafa98d9496f58a32ab8477eea7400b53`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Runtime: `env -i PATH=""`, stdin `<Q 8192 + 32768 zero bytes`, stdout `32768` LE bytes
- Result: `43/43 PASS`, 2-run SHA-256 parity: `aad0116ecdb1c0c8e2423a1611ae5ef50fa7f21881cb39013a92dd9d06297c3b`
- Summary ABI: `s[7936..7943] = (overall_ok, passed, 43, last_fail, framing_ok, sec_ok, filter_ok, 1279541584)` (`0x4C444150 "LDAP"`)
