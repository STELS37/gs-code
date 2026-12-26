# fstab-linux-mount-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `/etc/fstab` 6-field mount tables.

## Validated Rules
- ASCII `LF`/`CRLF` lines, blank lines, and `#` comment lines; rejects control bytes (`< 32` except `HT`/`LF`/`CR`, plus `DEL` `127` and non-ASCII `> 127`).
- Requires `>= 1` entry line with exactly 6 whitespace-separated fields:
  - `fs_spec`: `/dev/...`, `UUID=...`, `LABEL=...`, `PARTUUID=...`, `tmpfs`, `proc`, `sysfs`, `overlay`, or `none`.
  - `fs_file`: `none`, `swap`, or absolute path starting with `/` without `..` path segments; rejects duplicate non-`none`/non-`swap` mountpoints (dual-modulus rolling hash table).
  - `fs_vfstype`: non-empty `[a-z0-9._-]+`.
  - `fs_mntops`: non-empty comma-separated options with no empty segments.
  - `fs_freq`: `0` or `1`.
  - `fs_passno`: `0`, `1`, or `2`.

## Artifacts & Verification
- Source: `fstab_linux_mount_hdr_pure_gs_gate.gs`
- Binary: `fstab_linux_mount_hdr_pure_gs_gate.elf` (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- SHA-256: ``
- Self-test: `44/44 PASS` (22 valid + 22 invalid vectors, magic `0x46535442` `"FSTB"`)
- 2-run output parity under `env -i PATH=""`: ``

## Build & Run
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/fstab-linux-mount-hdr-pure-gs/fstab_linux_mount_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/fstab-linux-mount-hdr-pure-gs/fstab_linux_mount_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } \
  | env -i PATH="" ./selfhost-pure-gs/integrations/fstab-linux-mount-hdr-pure-gs/fstab_linux_mount_hdr_pure_gs_gate.elf
```
