# smartdns-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for SmartDNS `smartdns.conf` DNS server configuration files.

## Validated Rules
- **Allowlisted singleton directives** (duplicate rejected): `bind`, `bind-tcp`, `cache-size`, `prefetch-domain`, `serve-expired`, `rr-ttl-min`, `rr-ttl-max`, `log-level`, `log-file`, `speed-check-mode`
- **Allowlisted repeatable directives**: `server`, `server-tls`, `server-https`, `address`, `nameserver`
- **Syntax & hygiene**: `#` full-line and inline comments, `LF` / `CRLF` line endings, bare `CR` rejection, tab (`0x09`) and ASCII control-byte (`0x00..0x08`, `0x0b..0x0c`, `0x0e..0x1f`, `0x7f`) rejection, unknown directive rejection, missing value rejection, empty/comment-only config rejection.

## Build & Self-Test
Compiled deterministically via `gs_driver_p3.elf --det-compile --region-result`:
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Single flat `iterate(...)` state machine with strict linear `s: ints`
- 44/44 deterministic self-test cases (26 positive, 18 negative) under `env -i PATH=""`
- Result header words: `s[0]=0x534d444e` (`"SMDN"`), `s[1]=pass_cnt`, `s[2]=fail_cnt`, `s[3]=44`, `s[4]=all_ok`, `s[5]=vsum`
