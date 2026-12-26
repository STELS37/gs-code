# ld-so-conf-etc-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Linux `ldconfig(8)` (`/etc/ld.so.conf` & `/etc/ld.so.conf.d/*.conf`). Pivoted after confirming `sysctl-conf-kv-hdr-pure-gs`, `modprobe-conf-hdr-pure-gs`, and `systemd-modules-load-hdr-pure-gs` already exist on `origin/main`.

## Specification
- Blank lines and `#` comment lines permitted
- `include <abs_path_or_glob>`: exact lowercase `include`, absolute path starting with `/`, chars `[A-Za-z0-9_./*?+-]`
- Direct library directory: absolute path starting with `/`, chars `[A-Za-z0-9_./+-]` (no wildcards)
- Rejects `//`, `..` path traversal segments, duplicate directory/include entries (up to 64), bare `CR`, control bytes, empty/blank-only/comment-only, and oversized (`>4096`) inputs
- Permits `LF` and `CRLF` line endings

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile ld_so_conf_etc_hdr_pure_gs_gate.gs ld_so_conf_etc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./ld_so_conf_etc_hdr_pure_gs_gate.elf
```

- Output ABI: `MAGIC=0x4C44534F` (`LDSO`), `PASS=48`, `FAIL=0`, `TOTAL=48`, `ALL_OK=1`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Size: `` bytes
