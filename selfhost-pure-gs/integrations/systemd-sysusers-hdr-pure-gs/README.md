# systemd-sysusers-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `sysusers.d(5)` files. Pivoted from `systemd-crypttab-hdr-pure-gs/` because `crypttab-linux-hdr-pure-gs/` already exists on `origin/main`.

## Rules Verified

- Supported types:
  - `u <name> <id|-|uid:gid> [gecos] [home] [shell]`
  - `g <name> <id|->`
  - `m <user> <group>`
  - `r - <from>-<to>`
- Supports `#` and `;` comments, blank lines, and `LF`/`CRLF` line endings (bare `CR` rejected).
- Rejects unknown record types, missing/extra fields, invalid names/IDs/ranges, control bytes, and empty/oversized (`> 256` bytes) inputs.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/systemd-sysusers-hdr-pure-gs/systemd_sysusers_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-sysusers-hdr-pure-gs/systemd_sysusers_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x53595355` (`"SYSU"`)
- Output slots: `s[0]=MAGIC`, `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK`, `s[100+i]=vec_ok`
- Self-test: `48/48 PASS` (`18` valid, `30` invalid)
- Binary: `` bytes, `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- 2-run SHA-256 parity under `env -i PATH=""`: ``
