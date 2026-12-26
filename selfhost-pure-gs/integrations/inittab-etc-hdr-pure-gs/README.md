# inittab-etc-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Linux/SysVinit `inittab(5)` (`/etc/inittab`). Pivoted after confirming `hosts-allow-deny-hdr-pure-gs` and `securetty-etc-hdr-pure-gs` already exist on `origin/main`.

## Specification
- Colon-separated 4-field entries: `<id>:<runlevels>:<action>:<process>`
- `id`: 1..4 chars `[A-Za-z0-9_]`, unique across all entries (up to 64)
- `runlevels`: 0..8 chars, each in `[0123456Ss]`
- `action`: 15 standard SysVinit actions (`respawn`, `wait`, `once`, `boot`, `bootwait`, `off`, `ondemand`, `initdefault`, `sysinit`, `powerwait`, `powerfail`, `powerokwait`, `powerfailnow`, `ctrlaltdel`, `kbrequest`)
- `process`: printable ASCII (empty permitted only for `initdefault`)
- Rejects duplicate `id`, bare `CR`, control bytes, empty/blank-only/comment-only, and oversized (`>4096`) inputs; permits `#` comments and `LF`/`CRLF` line endings

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile inittab_etc_hdr_pure_gs_gate.gs inittab_etc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./inittab_etc_hdr_pure_gs_gate.elf
```

- Output ABI: `MAGIC=0x494E4954` (`INIT`), `PASS=48`, `FAIL=0`, `TOTAL=48`, `ALL_OK=1`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Size: `` bytes
