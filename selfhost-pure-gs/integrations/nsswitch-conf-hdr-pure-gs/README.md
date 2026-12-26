# nsswitch-conf-hdr-pure-gs

Linux `/etc/nsswitch.conf` name service switch lookup policy validator in pure GS zero-libc ELF64.

## What it validates
- ASCII `/etc/nsswitch.conf` (`LF`/`CRLF`, blank lines, `#` full-line and inline comments)
- Requires at least 1 valid `<db>: <service>...` entry
- Allowlisted databases: `passwd`, `group`, `shadow`, `gshadow`, `hosts`, `networks`, `protocols`, `services`, `ethers`, `rpc`, `netgroup`, `automount`, `initgroups`, `aliases`
- Rejects duplicate database definitions across the file
- Allowlisted services: `files`, `dns`, `myhostname`, `systemd`, `sss`, `ldap`, `nis`, `compat`, `db`, `resolve`, `mdns4_minimal`
- Optional bracket reaction clauses `[<STATUS>=<ACTION>]` with optional leading `!`, `STATUS` in `{SUCCESS, NOTFOUND, UNAVAIL, TRYAGAIN}`, `ACTION` in `{return, continue, merge}`
- Rejects missing `:`, unknown database, unknown service, malformed `[STATUS=ACTION]`, duplicate database line, empty/comment-only file, and control bytes (`< 0x20` except `\t`, `\r`, `\n`, and `>= 0x7f`)

## Output ABI
- Stdin: 8-byte LE `8192` + `8192 * 4` zero bytes (`32,776` bytes)
- Stdout: `32,768` bytes (`<8192i`)
  - `s[0]`: `0x4E535357` (`"NSSW"`)
  - `s[1]`: `PASS` (`44`)
  - `s[2]`: `FAIL` (`0`)
  - `s[3]`: `TOTAL` (`44`)
  - `s[4]`: `ALL_OK` (`1`)
  - `s[100..143]`: per-vector pass flags (`1`)

## Build
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/nsswitch-conf-hdr-pure-gs/nsswitch_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nsswitch-conf-hdr-pure-gs/nsswitch_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
