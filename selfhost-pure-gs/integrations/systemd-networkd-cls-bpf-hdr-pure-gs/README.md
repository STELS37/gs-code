# systemd-networkd-cls-bpf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-bpf(8)` / `systemd.network(5)` `[CLSBPF]` BPF classifier INI configuration.

- **Source**: `systemd_networkd_cls_bpf_hdr_pure_gs_gate.gs` (`sha256: 2d6e396feefe46ca3600c46a252bac180ebe88651fa35c3ee18bbf75a59b5b5c`)
- **Binary**: `systemd_networkd_cls_bpf_hdr_pure_gs_gate.elf` (`72826` bytes, `sha256: 758561f49643442f2e2574f3bd1e29af5d07d8361798ffc21fa471d197f988bd`)
- **Determinism**: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`
- **Allowlisted keys**: `Parent`, `Handle`, `ClassID`, `Priority`, `DirectAction`
- **Tests**: `48/48 PASS` (magic `0x43425046` `"CBPF"`), `LF`/`CRLF`, `#`/`;` full-line comments, duplicate section/key rejection via staged pending slot, control-byte/DEL/non-ASCII/bare-CR/trailing-CR rejection.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/systemd-networkd-cls-bpf-hdr-pure-gs/systemd_networkd_cls_bpf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/systemd-networkd-cls-bpf-hdr-pure-gs/systemd_networkd_cls_bpf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/systemd-networkd-cls-bpf-hdr-pure-gs/SHA256SUMS
```
