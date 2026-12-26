# smartd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `smartmontools` `/etc/smartd.conf` S.M.A.R.T. disk monitoring configuration files.

## Scope

- Device directives: `DEVICESCAN`, `/dev/sd<letter>*`, `/dev/nvme<digit>*`
- Allowlisted flags: `-a`, `-d`, `-H`, `-l`, `-t`, `-o`, `-S`, `-n`, `-s`, `-W`, `-m`, `-M` (required arguments enforced for `-d/-l/-o/-S/-n/-s/-W/-m/-M`, optional exec path after `-M`)
- `#` full-line and inline comments
- `LF` and `CRLF` line endings (stray `CR` rejected)
- Duplicate `DEVICESCAN` rejection
- Control-byte and tab (`0x09`) rejection (`< 0x20` except LF/CR, plus `>= 0x7F`)
- Requires at least one valid directive

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/smartd-conf-hdr-pure-gs/smartd_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/smartd-conf-hdr-pure-gs/smartd_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- SHA-256: ``
- Self-tests: `46/46 PASS` (`MAGIC=0x534D5254`)
- Runtime parity (`env -i PATH=""`): ``
