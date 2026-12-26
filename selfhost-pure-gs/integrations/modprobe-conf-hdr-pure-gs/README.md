# modprobe-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `/etc/modprobe.d/*.conf` kernel module policy files.

## Validated Rules
- ASCII only; allows `LF`/`CRLF`, blank lines, and `#` comment lines; rejects control bytes and bare `CR`.
- Requires at least one valid directive.
- Supported directives:
  - `blacklist <modname>`
  - `options <modname> <k=v>...`
  - `alias <wildcard> <modname>`
  - `softdep <modname> pre:|post: <mods>...`
  - `install <modname> /bin/true|/bin/false`
  - `remove <modname> /bin/true|/bin/false`
- `<modname>` matches `[A-Za-z0-9_-]+`.
- Rejects unknown directives, missing/extra arguments, duplicate `pre:`/`post:` clauses, invalid module names, shell injection tokens (`;`, `|`, `\``, `$(`), non-allowlisted `install`/`remove` commands, empty files, and control bytes.

## Build & Verification
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/modprobe-conf-hdr-pure-gs/modprobe_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/modprobe-conf-hdr-pure-gs/modprobe_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- **ELF64**: `modprobe_conf_hdr_pure_gs_gate.elf` (`` bytes, SHA-256 ``)
- **Zero-libc**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- **Self-test**: `MAGIC=0x4D4F4450` (`"MODP"`), `49/49 PASS` (`18` valid, `31` invalid, `FAIL=0`, `ALL_OK=1`)
- **2-run runtime parity** (`env -i PATH=""`): ``
