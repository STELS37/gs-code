# nvme-cli-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `nvme-cli` `/etc/nvme/discovery.conf` NVMe-oF discovery configuration files.

## Scope

- Allowlisted flags (short & long): `-t`/`--transport` (`tcp|rdma|fc|loop`), `-a`/`--traddr`, `-s`/`--trsvcid`, `-n`/`--nqn`, `-w`/`--host-traddr`, `-i`/`--host-iface`, `-q`/`--hostnqn`, `-I`/`--hostid`, `-p`/`--persistent`
- Per-line duplicate flag rejection (including short+long aliases)
- `#` full-line and inline comments
- `LF` and `CRLF` line endings (stray `CR` rejected)
- Control-byte and tab (`0x09`) rejection (`< 0x20` except LF/CR, plus `>= 0x7F`)
- Requires at least one valid directive line

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/nvme-cli-conf-hdr-pure-gs/nvme_cli_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nvme-cli-conf-hdr-pure-gs/nvme_cli_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- SHA-256: ``
- Self-tests: `48/48 PASS` (`MAGIC=0x4E564D45`)
- Runtime parity (`env -i PATH=""`): ``
