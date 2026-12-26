# systemd-journal-gatewayd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for `systemd-journal-gatewayd(8)` HTTP journal gateway daemon INI configuration files.

## Validated Rules
- Sections: `[Gateway]` (required, at least 1 directive) and `[TLS]` (optional).
- Rejects unknown/malformed/duplicate sections, keys before section, unknown/duplicate keys, missing `=`, empty key/value, control bytes, bare `CR`, empty inputs, and inputs exceeding 256 bytes.
- `[Gateway]` keys: `ListenPort` (`1..65535`), `BindAddress` (safe host/IP/IPv6 token without whitespace), `StateFile` (absolute path rejecting `..`), `MaxEntries` (`1..1000000`), `AllowRemote` (`yes|no|true|false|0|1`).
- `[TLS]` keys: `ServerKeyFile`, `ServerCertificateFile`, `TrustedCertificateFile` (absolute paths rejecting `..`), `RequireClientCert` (`yes|no|true|false|0|1`).
- Syntax: `#` and `;` comments, blank lines, `LF` and `CRLF` line endings, optional whitespace around `=`.

## Build & Output
- Built deterministically with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`.
- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Output header words (`<5i`): `[magic=0x47574159 ("GWAY"), pass=56, total=56, ok=1, err=0]`.
