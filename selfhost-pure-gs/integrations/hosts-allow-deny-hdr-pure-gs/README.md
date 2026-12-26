# hosts-allow-deny-hdr-pure-gs

Pure-GS zero-libc static ELF64 TCP Wrappers (`/etc/hosts.allow` and `/etc/hosts.deny`) rule validator.

## Format & Rules
- Rule syntax: `<daemon_list> : <client_list> [: <shell_cmd_or_option>...]`
- Blank lines and `#`-prefixed comment lines allowed; `LF` and `CRLF` line endings.
- Daemon tokens: service names (`[A-Za-z0-9_.-@/+*]`), `ALL`, `EXCEPT` (non-bare, non-trailing, non-consecutive).
- Client tokens: `ALL`, `LOCAL`, `UNKNOWN`, `KNOWN`, `PARANOID`, `EXCEPT`, IPv4 (`a.b.c.d`), IPv4 prefix (`10.`, `192.168.`), CIDR (`/0..32`), netmask (`/255.255.255.0`), `.domain` suffix, and hostnames.
- Rejects missing `:`, empty daemon/client/option sections, invalid IPv4/CIDR/netmask octets, bare `EXCEPT`, bare `.`, `..`, control bytes, empty input, and oversized input (`> 512` B).
- Output magic: `0x48414444` (`"HADD"` = `1212236868`).

## Deterministic Build & Verification
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hosts-allow-deny-hdr-pure-gs/hosts_allow_deny_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hosts-allow-deny-hdr-pure-gs/hosts_allow_deny_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- `ELF_SIZE`: `41498` bytes
- `ELF_SHA256`: `846ee5581d8560d87980c84fadcc0e636218eb4482f0a725d59fe67ab68bb5cc`
- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test vectors: `44/44 PASS` (22 valid, 22 invalid)
- 2-run stdout SHA-256 parity (`env -i PATH=""`): `cd0bcb8be2368ceb1e4aabe49af1b8099906db98ad80765a472148aa489efdd8`

## Region ABI (`8192` i32 words = `32768` B LE)
- `s[0..511]`: input ASCII bytes (max `512` bytes)
- `s[1024..1059]`: parser state and token validation scratch
- `s[2048..2175]`: current token buffer (max `128` bytes)
- `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok=1, fmt_ok=1, abi_ver=1, magic=1212236868)`
- `s[7944..7987]`: 44 per-check PASS(`1`)/FAIL(`0`) flags
