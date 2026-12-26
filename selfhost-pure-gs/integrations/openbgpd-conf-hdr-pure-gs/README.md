# openbgpd-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for OpenBGPD `bgpd.conf` routing daemon configuration headers.

## Scope

- Allowlisted directives: `AS`, `router-id`, `holdtime`, `fib-update`, `listen`, `network`, `group`, `neighbor`, `prefix-set`, `as-set`, `allow`, `deny`.
- Supports `#` comments and `LF`/`CRLF` line endings.
- Rejects duplicate scalar directives (`AS`, `router-id`) via staged pending-bit flush (`s[8009]` -> `s[8002]`).
- Rejects control bytes and unknown directives.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile openbgpd_conf_hdr_pure_gs_gate.gs openbgpd_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `1329743665` (`0x4F424731`, `"OBG1"`)
- Self-test: `44/44 PASS` under `timeout 3s env -i PATH=""`
