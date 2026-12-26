# systemd-networkd-nexthop-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[NextHop]` INI configuration sections.

## Validated Rules
- `[NextHop]` (required, >=1 key, no duplicates; keys before section and unknown/malformed sections rejected).
- Allowlisted keys (no duplicates): `Id` (`1..4294967295`), `Gateway` (IPv4/IPv6 `[0-9a-fA-F.:]`, 3..39 chars), `Family` (`ipv4|ipv6`), `OnLink`, `Blackhole` (`yes|no|true|false|1|0|on|off`), `Group` (weighted group list `[0-9,:]`, 1..63 chars).
- Syntax & errors: `#`/`;` comments, blank lines, `LF`/`CRLF`, whitespace around `=`, trailing whitespace trimmed, internal whitespace gap rejected, bare `CR`, trailing `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, empty / >240 B rejected.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Magic: `0x4E584850` (`"NXHP"`)
- Determinism: `DET=true`
- Binary: `systemd_networkd_nexthop_hdr_pure_gs_gate.elf` (60426 B, sha256 `0866cc2444e9557d4f38b3b5819694e3d0e50cd2434da832013bbee6aa2854f7`)
- Source: `systemd_networkd_nexthop_hdr_pure_gs_gate.gs` (sha256 `7b274798791fb52396d081c84e6c1d948a12369fc9d952cb64ff26371136f3e8`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` stdout parity `0f75eb1610e1582da31bdf764c937251c28e7fcdc79372465c489ee52c8c4656`
