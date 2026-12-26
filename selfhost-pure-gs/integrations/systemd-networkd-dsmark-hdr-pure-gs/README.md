# systemd-networkd-dsmark-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-dsmark` / `systemd.network(5)` `[DSMARK]` scheduler INI configuration.

- **Source**: `systemd_networkd_dsmark_hdr_pure_gs_gate.gs` (`sha256: 0cf65ac1d6e107f44f0fa057b18f6456e47ddc1ef69a837a0514bff05f0438aa`)
- **Binary**: `systemd_networkd_dsmark_hdr_pure_gs_gate.elf` (`71914` bytes, `sha256: 764c5a26f783707b8a4674798594620b6ea76b4d83584c818b06ff57b3d4f607`)
- **Determinism**: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`
- **Allowlisted keys**: `Parent`, `Handle`, `Indices`, `DefaultIndex`, `SetTcIndex`
- **Tests**: `48/48 PASS` (magic `0x44534D4B` `"DSMK"`), `LF`/`CRLF`, `#`/`;` full-line comments, duplicate section/key rejection via staged pending slot, control-byte/DEL/non-ASCII/bare-CR/trailing-CR rejection.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/systemd-networkd-dsmark-hdr-pure-gs/systemd_networkd_dsmark_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/systemd-networkd-dsmark-hdr-pure-gs/systemd_networkd_dsmark_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/systemd-networkd-dsmark-hdr-pure-gs/SHA256SUMS
```
