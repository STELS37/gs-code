# systemd-networkd-blackhole-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `sch_blackhole` / `systemd.network(5)` `[Blackhole]` scheduler INI configuration.

- **Source**: `systemd_networkd_blackhole_hdr_pure_gs_gate.gs` (`sha256: 1b3552627b6eb02202346f613957f618538e43111a37d2c4df34f8a087440dad`)
- **Binary**: `systemd_networkd_blackhole_hdr_pure_gs_gate.elf` (`78506` bytes, `sha256: 1df758eb6a7dd418e813249de29932fb8842ba4fff5c34d6c033af63084d03c3`)
- **Determinism**: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`
- **Allowlisted keys**: `Parent`, `Handle`, `PacketLimit`
- **Tests**: `48/48 PASS` (magic `0x424C4B48` `"BLKH"`), `LF`/`CRLF`, `#`/`;` full-line comments, duplicate section/key rejection via staged pending slot, control-byte/DEL/non-ASCII/bare-CR/trailing-CR rejection.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/systemd-networkd-blackhole-hdr-pure-gs/systemd_networkd_blackhole_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/systemd-networkd-blackhole-hdr-pure-gs/systemd_networkd_blackhole_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/systemd-networkd-blackhole-hdr-pure-gs/SHA256SUMS
```
