# hosts-etc-table-hdr-pure-gs

POSIX `/etc/hosts` static IPv4/IPv6-to-hostname mapping table parser & RFC 1123 hostname validator in pure GS zero-libc ELF64.

## What it validates
- ASCII `/etc/hosts` (`LF` and `CRLF`, full-line and inline `#` comments)
- Requires at least 1 valid `<ip> <canonical_hostname> [aliases...]` entry
- IPv4 dotted-quad (4 octets, `0..255`, no leading zeros)
- IPv6 literal (`::`, `::1`, compressed and full 8-group hex literals, rejecting `:::` / double `::` / >4 hex digits / wrong group counts / single leading or trailing `:`)
- RFC 1123 hostnames and aliases (`[A-Za-z0-9]`, internal `-`, `.` labels, `1..63` chars/label, `1..253` chars total, no leading/trailing `-` or `.`, no `..`)
- Rejects empty files, comment-only files, IP without hostname, malformed IPv4/IPv6, invalid hostname characters, and control bytes (`< 0x20` except `\t`, `\r`, `\n`, and `>= 0x7f`)

## Output ABI
- Stdin: 8-byte LE `8192` + `8192 * 4` zero bytes (`32,776` bytes)
- Stdout: `32,768` bytes (`<8192i`)
  - `s[0]`: `0x484F5354` (`"HOST"`)
  - `s[1]`: `PASS` (`44`)
  - `s[2]`: `FAIL` (`0`)
  - `s[3]`: `TOTAL` (`44`)
  - `s[4]`: `ALL_OK` (`1`)
  - `s[100..143]`: per-vector pass flags (`1`)

## Build
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/hosts-etc-table-hdr-pure-gs/hosts_etc_table_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hosts-etc-table-hdr-pure-gs/hosts_etc_table_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
