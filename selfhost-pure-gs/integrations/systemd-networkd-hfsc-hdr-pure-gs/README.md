# systemd-networkd-hfsc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-hfsc` / `systemd.network(5)` `[HFSC]` scheduler INI configuration.

- **Source**: `systemd_networkd_hfsc_hdr_pure_gs_gate.gs` (`sha256: a304b2e39af4164501ca4034262eff1cbc7e7957e6cf3ea86dcd43e58ebadba0`)
- **Binary**: `systemd_networkd_hfsc_hdr_pure_gs_gate.elf` (`73770` bytes, `sha256: 39ca1ac4b3d3b926fa2cf14c964ca6fb5bd43d12086dca9138da62465d2623dc`)
- **Determinism**: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`
- **Allowlisted keys**: `Parent`, `Handle`, `DefaultClass`, `PacketLimit`
- **Tests**: `48/48 PASS` (magic `0x48465343` `"HFSC"`), `LF`/`CRLF`, `#`/`;` full-line comments, duplicate section/key rejection via staged pending slot, control-byte/DEL/non-ASCII/bare-CR/trailing-CR rejection.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/systemd-networkd-hfsc-hdr-pure-gs/systemd_networkd_hfsc_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/systemd-networkd-hfsc-hdr-pure-gs/systemd_networkd_hfsc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/systemd-networkd-hfsc-hdr-pure-gs/SHA256SUMS
```
