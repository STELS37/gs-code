# systemd-networkd-hsr-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.netdev(5)` HSR/PRP (`Kind=hsr`) High-availability Seamless Redundancy virtual network device INI configurations (`[NetDev]` required, `[HSR]` optional).

## Files

- `systemd_networkd_hsr_hdr_pure_gs_gate.gs` — pure-GS source (linear `s:ints` state, flat `iterate(...)`, zero libc)
- `systemd_networkd_hsr_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Validated Contract

- Sections: `[NetDev]` (required), `[HSR]` (optional); duplicate or unknown sections rejected
- `[NetDev]` keys: `Name` (required, `1..15` chars `[A-Za-z0-9_.-]`), `Kind` (required, `hsr`), `MTUBytes` (`68..65535`), `Description` (printable ASCII)
- `[HSR]` keys: `Ports` (2 space-separated interface names, `[A-Za-z0-9_.-]`), `Supervision` (`0..255`), `Protocol` (`hsr-2010|hsr-2012|prp-2012`), `MulticastSpec` (`0..255`)
- Comments (`#`/`;`), blank lines, `LF`/`CRLF` line endings supported
- Strict rejection of duplicate sections/keys, unknown sections/keys, missing `=`, empty keys/values, keys before sections, and control bytes

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-hsr-hdr-pure-gs/systemd_networkd_hsr_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-hsr-hdr-pure-gs/systemd_networkd_hsr_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

ABI output header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x48535231)`.
