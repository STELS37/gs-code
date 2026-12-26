# sysctl-conf-kv-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Linux `/etc/sysctl.conf` kernel parameter `key = value` validator.

## Validation Scope

- ASCII line framing (`LF` / `CRLF`), blank lines, `#` and `;` comment lines, and at least 1 parameter line.
- Optional leading `-` ignore-error prefix immediately before the parameter key.
- Dotted MIB keys with `>= 2` segments matching `[a-z0-9_][a-z0-9_-]*` (rejects single-segment keys, leading/trailing `.`, `..`, uppercase/invalid chars, and spaces after `-`).
- `=` separator with optional horizontal whitespace (`space` / `tab`).
- Non-empty printable ASCII value (max `128` chars after trimming surrounding whitespace; supports signed/unsigned integers, space/tab-separated vectors, and symbol-bearing strings).
- Disallowed control-byte rejection (`NUL`, `0x01..0x08`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F`, bare `CR`).
- Duplicate parameter key rejection after normalizing away optional leading `-` (3 independent 31-bit polynomial hashes + key length, up to 32 keys).

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/sysctl-conf-kv-hdr-pure-gs/sysctl_conf_kv_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sysctl-conf-kv-hdr-pure-gs/sysctl_conf_kv_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Region ABI

- Geometry: `8192` `i32` words (`32768` bytes LE), stdin `u64(8192) + 32768B`.
- `s[7936..7943]`: `(overall_ok, passed=44, total=44, last_fail=999, hdr_ok=1, fmt_ok=1, abi_ver=1, magic=0x53595343)`.
- `s[7944..7987]`: 44 per-check PASS(1)/FAIL(0) flags.
