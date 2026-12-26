# systemd-networkd-sit-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for `systemd.netdev(5)` `[NetDev]`/`[Tunnel]` `Kind=sit` IPv6-in-IPv4 tunnel INI files.

## Validated Rules
- Sections: `[NetDev]` (required, at least 1 directive) and `[Tunnel]` (optional).
- Rejects unknown/malformed/duplicate sections, keys before section, unknown/duplicate keys, missing `=`, empty key/value, control bytes, bare `CR`, empty inputs, and inputs exceeding 256 bytes.
- `[NetDev]` keys: `Name` (`1..15` chars), `Kind` (`sit`), `MTUBytes` (`68..65535`), `Description` (printable ASCII).
- `[Tunnel]` keys: `Local`, `Remote` (host/IP token without whitespace), `TOS` (`0..255` or `inherit`), `TTL` (`0..255`), `DiscoverPathMTU`, `CopyDSCP`, `Independent`, `AssignToLoopback` (bool), `IPv6FlowLabel` (`0..1048575` or `inherit`), `EncapsulationLimit` (`0..255` or `none`).
- Syntax: `#` and `;` comments, blank lines, `LF` and `CRLF` line endings, optional whitespace around `=`.

## Build & Output
- Built deterministically with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`.
- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Output header words (`<5i`): `[magic=0x53495454 ("SITT"), pass=56, total=56, ok=1, err=0]`.
