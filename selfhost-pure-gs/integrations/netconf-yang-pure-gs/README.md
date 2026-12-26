# netconf-yang-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 6242 / RFC 6241 NETCONF 1.1 chunked framing parser, RPC/datastore operation allowlist, and anti-XXE security guard gate.

## Artifacts

- `netconf_yang_pure_gs_gate.gs` — strict single-use linear `s:ints` source (pure `iterate(...)`, zero recursion, no `std/` modifications).
- `netconf_yang_pure_gs_gate.elf` — deterministic static ELF64 gate (`89626` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **RFC 6242 §4.2 chunked framing**: exact `\n#<decimal-len>\n` chunks (`1..4294967295`, buffer cap `512`, max `16` chunks), leading-zero / non-digit / overflow / oversized rejection, mandatory `\n##\n` terminator, truncated chunk and trailing garbage rejection, empty payload rejection.
- **RFC 6241 RPC & datastore allowlist**: `get`, `get-config`, `edit-config`, `copy-config`, `delete-config`, `lock`, `unlock`, `close-session`, plus `kill-session` rejected in strict mode and allowed when `strict=0`.
- **XML & security guards**: mandatory non-empty `message-id` attribute, anti-XXE (`<!DOCTYPE`, `<!ENTITY`), control/CRLF smuggling rejection (rejects `< 0x20` except `\n`/`\t` and `0x7f`), nesting depth cap `<= 8`, root `<rpc>` and balanced tag check.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/netconf-yang-pure-gs/netconf_yang_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/netconf-yang-pure-gs/netconf_yang_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `89626` bytes
- ELF64 SHA-256: `cf69a9c06948404f06b40216cab38c1a08b15ce00fa554bc378637b7f62e7aac`
- Checks: `42/42 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: `f980db5b265cc658df3aa0c5d8bf909ec48da5023307755bf9fc0cbd01c72f0d`
- Summary ABI `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1313166403)` (magic `0x4e434631` = `NCF1`)
