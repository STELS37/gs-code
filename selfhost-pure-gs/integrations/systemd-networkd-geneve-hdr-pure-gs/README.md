# systemd-networkd-geneve-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for `systemd.netdev(5)` `[NetDev]`/`[GENEVE]` virtual tunnel INI configuration files.

## Validated Rules
- Sections: `[NetDev]` (required, at least 1 directive) and `[GENEVE]` (optional).
- Rejects unknown/malformed/duplicate sections, keys before section, unknown/duplicate keys, missing `=`, empty key/value, control bytes, bare `CR`, empty inputs, and inputs exceeding 256 bytes.
- `[NetDev]` keys: `Name` (`1..15` chars), `Kind` (`geneve`), `MTUBytes` (`68..65535`), `Description` (printable ASCII).
- `[GENEVE]` keys: `Id` (`0..16777215`), `Remote` (host/IP token without whitespace), `TOS` (`0..255`), `TTL` (`0..255`), `UDPChecksum`, `UDP6ZeroChecksumTx`, `UDP6ZeroChecksumRx` (bool), `DestinationPort` (`1..65535`).
- Syntax: `#` and `;` comments, blank lines, `LF` and `CRLF` line endings, optional whitespace around `=`.

## Build & Output
- Built deterministically with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`.
- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Output header words (`<5i`): `[magic=0x474E4556 ("GNEV"), pass=54, total=54, ok=1, err=0]`.
