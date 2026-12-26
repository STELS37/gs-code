# systemd-networkd-dummy-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for `systemd.netdev(5)` `[NetDev]` `Kind=dummy` virtual network device INI files.

## Validated Rules
- Required section: `[NetDev]` (at least 1 directive).
- Rejects unknown/malformed/duplicate sections, keys before section, unknown/duplicate keys, missing `=`, empty key/value, control bytes, bare `CR`, empty inputs, and inputs exceeding 256 bytes.
- Allowlisted keys: `Name` (`1..15` chars, alnum/`_`/`.`/`-`), `Kind` (`dummy`), `MTUBytes` (`68..65535`), `MACAddress` (`xx:xx:xx:xx:xx:xx`), `Description` (printable ASCII).
- Syntax: `#` and `;` comments, blank lines, `LF` and `CRLF` line endings, optional whitespace around `=`.

## Build & Output
- Built deterministically with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`.
- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Output header words (`<5i`): `[magic=0x44554D59 ("DUMY"), pass=48, total=48, ok=1, err=0]`.
