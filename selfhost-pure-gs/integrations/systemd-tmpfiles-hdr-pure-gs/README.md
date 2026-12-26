# systemd-tmpfiles-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `tmpfiles.d/*.conf` configuration files.

## Scope

Validates ASCII `tmpfiles.d` input (`LF`/`CRLF` line endings, blank lines, `#` comments, at least one entry, max `256` bytes):

- Entry syntax: `<type> <path> [mode] [user] [group] [age] [argument]`
- Allowed `<type>` values (single char): `f`, `F`, `d`, `D`, `L`, `c`, `b`, `p`, `r`, `R`, `z`, `Z`, `t`, `T`, `x`, `X`
- `<path>`: required absolute POSIX path starting with `/`, valid `[A-Za-z0-9._-/]`, rejects `..` traversal segments and duplicate paths across entries
- `<mode>`: optional `-` or 3–4 octal digits (`0..7`)
- `<user>` / `<group>`: optional `-` or `[A-Za-z0-9_-]+`
- `<age>`: optional `-`, digits, or digits with unit (`s`/`m`/`h`/`d`/`w`/`y`)
- `<argument>`: optional printable ASCII token; rejects extra fields (`>7` tokens)

Rejects invalid type characters, missing/relative/`..` paths, invalid octal modes, duplicate paths, invalid user/group/age tokens, extra fields, empty/comment-only configs, oversized inputs (`>256` B), and control bytes (`<0x20` except `TAB`/`LF`/`CR`, plus `0x7F` and non-ASCII `>=0x80`).

## Build & Verify

```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-tmpfiles-hdr-pure-gs/systemd_tmpfiles_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-tmpfiles-hdr-pure-gs/systemd_tmpfiles_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input ABI: `struct.pack('<Q', 8192) + b'\x00' * 32768`.
Output ABI: `32768` bytes (`8192 x int32 LE`):
- `[0]` = `0x544d5046` (`"TMPF"`)
- `[1]` = `PASS`
- `[2]` = `FAIL`
- `[3]` = `TOTAL`
- `[4]` = `ALL_OK` (`1` iff `PASS == TOTAL && FAIL == 0`)
- `[300..300+TOTAL-1]` = per-vector pass flags (`1`/`0`)
