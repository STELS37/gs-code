# udev-rules-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `/etc/udev/rules.d/*.rules`.

## Validated Rules
- ASCII only; supports `LF`/`CRLF`, blank lines, `#` comments, and backslash line continuations.
- Comma-separated `KEY[{SUBKEY}] OP "VALUE"` clauses with escaped quotes/backslashes inside values (max value length 128 bytes).
- Operators: `==`, `!=`, `=`, `+=`, `:=`, `-=`.
- Keys:
  - Match-only (`==`, `!=`, no subkey): `ACTION`, `KERNEL`, `KERNELS`, `SUBSYSTEM`, `SUBSYSTEMS`, `DRIVER`, `DRIVERS`, `DEVPATH`
  - Match/assign (no subkey): `SYMLINK`, `OWNER`, `GROUP`, `MODE`, `TAG`, `OPTIONS`, `NAME`, `PROGRAM`, `RESULT`
  - Assign-only (`=`, no subkey): `LABEL`, `GOTO`
  - Parameterized (subkey required): `ATTR`, `ATTRS`, `ENV`, `SYSCTL`, `IMPORT`, `TEST`
  - Optional subkey: `RUN`, `CONST`
- Rejects empty/comment-only files, unknown keys, invalid operators, missing/invalid subkeys, unterminated/unquoted values, trailing garbage, malformed commas, bare `CR`, control bytes, and oversized values.

## Build & Verification
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/udev-rules-hdr-pure-gs/udev_rules_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/udev-rules-hdr-pure-gs/udev_rules_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- **ELF64**: `udev_rules_hdr_pure_gs_gate.elf` (`` bytes, SHA-256 ``)
- **Zero-libc**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- **Self-test**: `MAGIC=0x55444556` (`"UDEV"`), `48/48 PASS` (`20` valid, `28` invalid, `FAIL=0`, `ALL_OK=1`)
- **2-run runtime parity** (`env -i PATH=""`): ``
