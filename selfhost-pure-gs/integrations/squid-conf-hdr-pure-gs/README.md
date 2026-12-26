# squid-conf-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Squid `/etc/squid/squid.conf` directives.

## Allowlisted Directives (12)
- `http_port <1..65535>`
- `acl <name> <type> ...` (requires >=2 tokens)
- `http_access <allow|deny> <acl> ...`
- `cache_dir <ufs|aufs|diskd> <dir> ...`
- `cache_mem <size>` (`<digits>[B|KB|MB|GB|k|m|g]?`, value >= 1)
- `maximum_object_size <size>` (`<digits>[B|KB|MB|GB|k|m|g]?`, value >= 1)
- `coredump_dir </abs>`
- `access_log </abs|none>`
- `cache_log </abs|none>`
- `pid_filename </abs|none>`
- `visible_hostname <host>` (`[a-zA-Z0-9._-]+`, len 1..64)
- `dns_nameservers <IPv4>` (strict packed scalar FSM, `0..255` per octet)

## Framing & Rejections
- Supports `#` comments (line-start and trailing), blank lines, `LF`/`CRLF`, strict ASCII safety (`\t`, `\n`, `\r`, `32..126`), input bounds `1..4096`.
- Rejects empty/comment-only/oversized inputs, unknown directives, missing args, invalid ports/sizes/enums/paths/IPv4, stray `\r`, and control/non-ASCII bytes.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/squid-conf-hdr-pure-gs/squid_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/squid-conf-hdr-pure-gs/squid_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Output tuple (`vals[7936..7943]`): magic `0x53515544` (`"SQUD"` = `1397839172`), `passed=47`, `total=47`, `failed=0`.
