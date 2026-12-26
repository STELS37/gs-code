# mdadm-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux software RAID `mdadm.conf(5)` (`/etc/mdadm/mdadm.conf`) configuration files.

## Rules Verified
- Allowlisted directives: repeatable (`DEVICE`, `ARRAY`, `POLICY`, `PART-POLICY`) and singleton (`MAILADDR`, `MAILFROM`, `PROGRAM`, `CREATE`, `HOMEHOST`, `AUTO`)
- Duplicate singleton directive rejection
- Non-empty directive value requirement
- `#` full-line and inline comments
- `LF` and `CRLF` line endings (bare `CR` rejected)
- Control-byte rejection (`0x00..0x08`, `0x0B`, `0x0C`, `0x0E..0x1F`, `0x7F`)

## Build & Verification
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mdadm-conf-hdr-pure-gs/mdadm_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mdadm-conf-hdr-pure-gs/mdadm_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- SHA-256: ``
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `46/46 PASS` (`MAGIC=0x4D44414D`)
- 2-run `timeout 3s env -i PATH=""` parity: ``
