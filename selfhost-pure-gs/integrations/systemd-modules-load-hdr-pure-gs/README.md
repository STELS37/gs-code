# systemd-modules-load-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `/etc/modules-load.d/*.conf` kernel module loading lists (`modules-load.d(5)`).

## Rules Verified

- ASCII LF and CRLF line endings (bare `CR` rejected).
- Blank lines (spaces/tabs only) and `#` / `;` comment lines allowed (optional leading whitespace).
- Module names match `[A-Za-z0-9_-]+` with optional leading/trailing horizontal whitespace.
- Rejects empty, whitespace-only, comment-only, oversized (`> 256` bytes), or `> 16` module lists.
- Rejects invalid characters, path separators (`/`, `\`), inline whitespace/trailing junk, control bytes (`< 0x20` / `0x7F`), and duplicate module names.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/systemd-modules-load-hdr-pure-gs/systemd_modules_load_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-modules-load-hdr-pure-gs/systemd_modules_load_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x4D4C4444` (`"MLDD"`)
- Output slots: `s[0]=MAGIC`, `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK`, `s[100+i]=vec_ok`
- Self-test: `48/48 PASS` (`18` valid, `30` invalid)
- Binary: `` bytes, `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- 2-run SHA-256 parity under `env -i PATH=""`: ``
