# auditd-rules-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Linux `auditd` (`audit.rules`) rule syntax validator.

## Validation Scope

- ASCII line framing (`LF` / `CRLF`), blank lines, `#` comment lines, and at least 1 valid rule.
- Disallowed control-byte rejection (`NUL`, non-tab/LF/CRLF control bytes, `DEL`, bare `CR`).
- Supported rules:
  - `-D` (standalone delete-all; rejects extra tokens)
  - `-b <1..1048576>` (decimal buffer size)
  - `-f <0|1|2>` (failure mode)
  - `-e <0|1|2>` (enabled mode)
  - `-w <abs_path> -p <perm> [-k <key>]` (`abs_path` starts with `/` and has no `..` segment; `perm` is 1..4 unique chars from `{r,w,x,a}`; `-p` is required)
  - `-a <action,list> [-F <k=v> ...] [-S <syscall> ...] [-k <key>]` (`action` in `{always,never}`, `list` in `{exit,entry,task,user}`, non-empty `k`/`v` filters, `[A-Za-z0-9_,-]+` syscall spec, `[A-Za-z0-9_-]+` key)
- Rejects unknown flags, relative or `..` watch paths, missing/duplicate/invalid `-p` permissions, out-of-range `-b`/`-f`/`-e`, malformed `-a`/`-F`/`-S`/`-k`, empty/comments-only input, and control bytes.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/auditd-rules-hdr-pure-gs/auditd_rules_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/auditd-rules-hdr-pure-gs/auditd_rules_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Region ABI

- Geometry: `8192` `i32` words (`32768` bytes LE), stdin `u64(8192) + 32768B`.
- `s[7936..7943]`: `(overall_ok, passed=44, total=44, last_fail=999, hdr_ok=1, fmt_ok=1, abi_ver=1, magic=0x41554452)`.
- `s[7944..7987]`: 44 per-check PASS(1)/FAIL(0) flags.
