# systemd-networkd-cbq-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-cbq` / `systemd.network(5)` `[CBQ]` scheduler INI configuration.

- **Source**: `systemd_networkd_cbq_hdr_pure_gs_gate.gs` (`sha256: 2bc177dad714eec8bc1ec088d56557c1c513e45784269ee67314c2465dae184f`)
- **Binary**: `systemd_networkd_cbq_hdr_pure_gs_gate.elf` (`65850` bytes, `sha256: 385742602b0876f20b523937cca310790e56d7289a68d0472541dfa25f205916`)
- **Determinism**: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`
- **Allowlisted keys**: `Parent`, `Handle`, `Bandwidth`, `Avpkt`, `MPU`
- **Tests**: `48/48 PASS` (magic `0x43425131` `"CBQ1"`), `LF`/`CRLF`, `#`/`;` full-line comments, duplicate section/key rejection via staged pending slot, control-byte/DEL/non-ASCII/bare-CR/trailing-CR rejection.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/systemd-networkd-cbq-hdr-pure-gs/systemd_networkd_cbq_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/systemd-networkd-cbq-hdr-pure-gs/systemd_networkd_cbq_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/systemd-networkd-cbq-hdr-pure-gs/SHA256SUMS
```
