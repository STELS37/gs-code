# systemd-socket-ini-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for systemd `.socket` unit INI files.

## Validated Sections & Keys
- `[Unit]`: `Description`, `After`, `Requires`
- `[Socket]`: `ListenStream`, `ListenDatagram`, `ListenSequentialPacket`, `ListenFIFO`, `Accept`, `MaxConnections` (`1..65536`), `SocketMode` / `DirectoryMode` (3-4 octal digits), `SocketUser`, `SocketGroup`, `ReusePort`, `NoDelay`, `KeepAlive`, `Service`
- `[Install]`: `WantedBy`
- `#` and `;` comments, blank lines, `LF` / `CRLF` line endings
- Rejects missing `[Socket]`, unknown sections/keys, keys before section, malformed section headers, missing `=` / empty values, invalid booleans (`yes/no/true/false/on/off/1/0`), invalid octal modes, out-of-range `MaxConnections` / numeric `Listen*` ports, control bytes / bare CR, empty / comments-only / oversized (`>256` B) inputs

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  systemd_socket_ini_hdr_pure_gs_gate.gs systemd_socket_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Self-Test ABI
- Magic: `0x534f4b31` (`1397705521`, `"SOK1"`), ABI version: `1`
- Header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic)`
- Per-test flags at `s[7944..7987]` (`44/44 PASS`)
