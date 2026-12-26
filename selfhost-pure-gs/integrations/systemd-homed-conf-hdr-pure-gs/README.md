# systemd-homed-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `homed.conf(5)` (`/etc/systemd/homed.conf`).

## Scope

- Required section: `[Home]`
- Supported keys inside `[Home]`:
  - `DefaultStorage`: `luks | subvolume | directory | fscrypt | cifs`
  - `DefaultFileSystemType`: `ext4 | btrfs | xfs`
- Supports `#` and `;` comments, blank lines, leading/trailing spaces and tabs, spaces around `=`, and `LF`/`CRLF` line endings.
- Rejects empty or oversized (`> 512` B) input, missing `[Home]` section, unknown/empty/unclosed sections, trailing garbage after `]`, keys before section, unknown keys, duplicate keys, missing `=`, empty key/value, invalid enum values (case-sensitive), bare `CR`, and control bytes (`< 32` except `\t`/`\n`/`\r`, or `>= 127`).

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-homed-conf-hdr-pure-gs/systemd_homed_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-homed-conf-hdr-pure-gs/systemd_homed_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x484F4D44` (`"HOMD"` / `1213156676`)
- Self-tests: `44/44 PASS` (22 valid + 22 invalid)
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
