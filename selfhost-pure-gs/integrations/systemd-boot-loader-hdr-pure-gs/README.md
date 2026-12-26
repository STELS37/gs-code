# systemd-boot-loader-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd-boot `loader.conf(5)` (`/boot/efi/loader/loader.conf`).

## Rules Verified

- Allowlisted directives (10-bit duplicate-directive mask):
  - `default`: non-empty pattern/entry identifier
  - `timeout`: non-negative integer or `menu-force|menu-hidden|menu-disabled`
  - `console-mode`: `0|1|2|auto|max|keep`
  - `editor`, `auto-entries`, `auto-firmware`, `beep`, `reboot-for-bitlocker`: `yes|no|true|false|0|1`
  - `random-seed-mode`: `off|with-system-token|always`
  - `secure-boot-enroll`: `off|manual|if-safe|force`
- Supports `#` comments, blank lines, and `LF`/`CRLF` line endings (bare `CR` rejected).
- Rejects unknown/duplicate directives, missing/extra values, invalid enums/booleans/timeouts, control bytes, and empty/oversized (`> 256` bytes) inputs.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/systemd-boot-loader-hdr-pure-gs/systemd_boot_loader_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-boot-loader-hdr-pure-gs/systemd_boot_loader_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x4C445243` (`"LDRC"`)
- Output slots: `s[0]=MAGIC`, `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK`, `s[100+i]=vec_ok`
- Self-test: `48/48 PASS` (`18` valid, `30` invalid)
- Binary: `` bytes, `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- 2-run SHA-256 parity under `env -i PATH=""`: ``
