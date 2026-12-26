# systemd-network-ini-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd-networkd` `*.network` INI configuration files.

## Coverage

- Sections: `[Match]`, `[Network]`, `[Route]` (duplicate/unknown/missing sections rejected).
- `[Match]` keys: `Name` (interface/glob identifier), `MACAddress` (strict 6-octet hex colon format).
- `[Network]` keys: `DHCP` (`yes|no|ipv4|ipv6`), `Address` (strict IPv4/CIDR), `Gateway` (strict IPv4), `DNS` (strict IPv4), `Domains` (space-separated RFC labels with optional leading `~`), `IPForward` (`yes|no|ipv4|ipv6`), `VLAN` (safe interface identifier).
- `[Route]` keys: `Destination` (strict IPv4/CIDR), `Gateway` (strict IPv4).
- Comments (`#` / `;` full-line and inline), `LF`/`CRLF` line endings (bare `CR` and control bytes rejected), duplicate key / unknown key / missing `=` / empty value / oversized (>256 B) rejection.

## Build & Verify

```sh
gs_driver_p3.elf --det-compile systemd_network_ini_hdr_pure_gs_gate.gs systemd_network_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 1024,0,0,0,0,0,0,0 --region-result
```

- Self-tests: **44/44 PASS** (`magic=0x534E4549`, `pass=44`, `fail=0`, `total=44`, `all_ok=1`).
- Static zero-libc ELF64: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Binary size: `` bytes.
- SHA-256: ``.
