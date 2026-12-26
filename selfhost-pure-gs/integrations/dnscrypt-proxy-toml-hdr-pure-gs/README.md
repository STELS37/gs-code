# dnscrypt-proxy-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for DNSCrypt-Proxy v2 `dnscrypt-proxy.toml` encrypted DNS resolver configuration files.

## Validated Rules
- **Allowlisted singleton top-level keys** (duplicate rejected): `listen_addresses`, `max_clients`, `ipv4_servers`, `ipv6_servers`, `dnscrypt_servers`, `doh_servers`, `require_dnssec`, `require_nolog`, `require_nofilter`, `cache`, `cache_size`, `log_level`
- **Allowlisted singleton sections** (duplicate rejected): `[query_log]`, `[nx_log]`, `[local_doh]`, `[sources]`
- **Syntax & hygiene**: `#` full-line and inline comments, `LF` / `CRLF` line endings, bare `CR` rejection, tab (`0x09`) and ASCII control-byte (`0x00..0x08`, `0x0b..0x0c`, `0x0e..0x1f`, `0x7f`) rejection, unknown key/section rejection, missing `=` or value rejection, unclosed `[` rejection, trailing junk after `]` rejection, empty/comment-only config rejection.

## Build & Self-Test
Compiled deterministically via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --region-result`:
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Single flat `iterate(...)` state machine with strict linear `s: ints`
- 44/44 deterministic self-test cases (22 positive, 22 negative) under `env -i PATH=""`
- Result header words: `s[0]=0x444e4550` (`"DNEP"`), `s[1]=pass_cnt`, `s[2]=fail_cnt`, `s[3]=44`, `s[4]=all_ok`, `s[5]=vsum`
