# pihole-toml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Pi-hole v6 `pihole.toml` DNS server configuration files.

## Scope
- 9 allowlisted TOML sections: `[dns]`, `[dhcp]`, `[ntp]`, `[resolver]`, `[database]`, `[webserver]`, `[files]`, `[misc]`, `[debug]`.
- Duplicate section rejection via bitmask (no `%`, no bit-31 shifts).
- `#` comment lines, inline `#` comments, and blank lines supported; `LF` and `CRLF` accepted; bare `CR` rejected.
- Tab (`0x09`) and control-byte (`< 0x20` except LF/CR, and `0x7F`) rejection everywhere.
- Key-value entries (`[a-zA-Z0-9_-]+ = <non-empty>`) validated inside an active section; orphaned key-value lines before any section rejected.
- Unclosed `[section`, trailing garbage after `]`, missing `=`, and empty values rejected.
- Single flat `iterate(...)` with 3-arg step function, strict linear `s:ints`, zero libc, zero heap, zero `.sh`/`.py`/`.mjs`/`.c` helper scripts.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pihole-toml-cfg-hdr-pure-gs/pihole_toml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pihole-toml-cfg-hdr-pure-gs/pihole_toml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Output header (`s[0..4]`): `MAGIC=0x50494854` (`"PIHT"`), `PASS=44`, `FAIL=0`, `TOTAL=44`, `ALL_OK=1`.
- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).
