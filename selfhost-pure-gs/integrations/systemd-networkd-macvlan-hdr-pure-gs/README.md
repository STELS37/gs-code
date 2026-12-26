# systemd-networkd-macvlan-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for `systemd.netdev(5)` `[NetDev]`/`[MACVLAN]` virtual MACVLAN INI configuration files.

## Validated Rules
- Sections: `[NetDev]` (required, at least 1 directive) and `[MACVLAN]` (optional).
- Rejects unknown/malformed/duplicate sections, keys before section, unknown/duplicate keys, missing `=`, empty key/value, control bytes, bare `CR`, empty inputs, and inputs exceeding 256 bytes.
- `[NetDev]` keys: `Name` (`1..15` chars), `Kind` (`macvlan`), `MTUBytes` (`68..65535`), `MACAddress` (`xx:xx:xx:xx:xx:xx`).
- `[MACVLAN]` keys: `Mode` (`private|vepa|bridge|passthru|source`), `SourceMACAddress` (`xx:xx:xx:xx:xx:xx`), `BroadcastMulticastQueueLength` (`0..65535`).
- Syntax: `#` and `;` comments, blank lines, `LF` and `CRLF` line endings, optional whitespace around `=`.

## Build & Output
- Built deterministically with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`.
- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Output header words (`<5i`): `[magic=0x4D43564C ("MCVL"), pass=50, total=50, ok=1, err=0]`.
