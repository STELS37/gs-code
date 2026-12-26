# lvm-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux LVM2 `/etc/lvm/lvm.conf` block configuration files.

## Rules Verified
- Allowlisted singleton top-level sections: `config`, `devices`, `allocation`, `log`, `backup`, `shell`, `global`, `activation`, `metadata`, `report`, `dmeventd`
- Balanced `{ }` braces including nested sub-blocks
- `#` comments (full-line and inline)
- `LF` and `CRLF` line endings (bare `CR` rejected)
- Duplicate singleton section rejection
- Control-byte rejection (`0x00..0x08`, `0x0B`, `0x0C`, `0x0E..0x1F`, `0x7F`)
- Quoted string and `[...]` array balance checks

## Build & Verification
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/lvm-conf-hdr-pure-gs/lvm_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/lvm-conf-hdr-pure-gs/lvm_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- SHA-256: ``
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `46/46 PASS` (`MAGIC=0x4C564D32`)
- 2-run `env -i PATH=""` parity: ``
