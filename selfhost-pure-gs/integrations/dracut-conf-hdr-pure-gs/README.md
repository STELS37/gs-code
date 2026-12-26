# dracut-conf-hdr-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for `dracut.conf(5)` (`/etc/dracut.conf` and `/etc/dracut.conf.d/*.conf`).

## Supported Syntax & Policy Rules
- `#` comment lines and inline `#` comments after values
- `LF` and `CRLF` line endings, blank/whitespace-only lines
- `key=value` and `key+=value` assignments with double-quoted (`\"` escapes), single-quoted, or unquoted values
- Strict allowlist of 14 keys:
  - Boolean (`yes` | `no`): `hostonly`, `hostonly_cmdline`, `early_microcode`, `use_fstab`, `uefi`
  - Compression (`cat` | `gzip` | `bzip2` | `lzma` | `xz` | `lzo` | `lz4` | `zstd`): `compress`
  - Log level (`0`..`6`): `stdloglvl`
  - Module/driver/image lists: `add_dracutmodules`, `omit_dracutmodules`, `add_drivers`, `omit_drivers`, `force_drivers`, `filesystems`, `install_items`
- Rejections:
  - Error 1: disallowed control bytes (`< 0x20` except `HT`/`LF`/`CR`, and `DEL`)
  - Error 2: unterminated single/double quote or trailing backslash escape at EOL
  - Error 3: malformed line start, missing `=`, invalid `+` without `=`, or trailing junk after value
  - Error 4: unknown key outside allowlist
  - Error 5: duplicate key
  - Error 6: invalid boolean value
  - Error 7: invalid `compress` value
  - Error 8: invalid `stdloglvl` value

## Build & Self-Test ABI
Compiled deterministically via `gs_driver_p3.elf --det-compile` with `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`.

- Output header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x44524331)`
- Per-test flags at `s[7944..7987]` (44 deterministic self-tests)
