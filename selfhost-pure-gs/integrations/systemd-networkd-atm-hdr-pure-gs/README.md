# systemd-networkd-atm-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-atm` / `systemd.network(5)` `[ATM]` scheduler INI configuration.

- **Source**: `systemd_networkd_atm_hdr_pure_gs_gate.gs` (`sha256: 34678787fbb3871e93a847179fb17672018e165009c81ddad7425e2d02ea0643`)
- **Binary**: `systemd_networkd_atm_hdr_pure_gs_gate.elf` (`66906` bytes, `sha256: 956589743c96c3b69ff2c7f1c3cbeaa96034fdbdc819a354eb0a0790607f0272`)
- **Determinism**: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`
- **Allowlisted keys**: `Parent`, `Handle`, `Excess`, `Header`, `Bandwidth`
- **Tests**: `48/48 PASS` (magic `0x41544D51` `"ATMQ"`), `LF`/`CRLF`, `#`/`;` full-line comments, duplicate section/key rejection via staged pending slot, control-byte/DEL/non-ASCII/bare-CR/trailing-CR rejection.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/systemd-networkd-atm-hdr-pure-gs/systemd_networkd_atm_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/systemd-networkd-atm-hdr-pure-gs/systemd_networkd_atm_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/systemd-networkd-atm-hdr-pure-gs/SHA256SUMS
```
