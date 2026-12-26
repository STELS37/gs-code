# redis-acl-rules-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Redis `users.acl` ACL rule files.

## Checks
- Rule lines: `user <name> [on|off|nopass|resetpass|resetkeys|allkeys|allcommands|nocommands|><pass>|#<sha256>|~<pattern>|+<cmd>|-<cmd>|+@<cat>|-@<cat>]*`.
- Username bounds: length `1..32`, ASCII `[A-Za-z0-9._-]`; rejects duplicate usernames across lines via 3-lane prime polynomial fingerprint `(len, h1 mod 65521, h2 mod 65519, h3 mod 65497)`.
- SHA-256 password hash: exact 65-byte `#<64-hex>` (`[0-9a-fA-F]`).
- Commands & categories: `+<cmd>`/`-<cmd>` (`[A-Za-z0-9_|:-]`) and `+@<cat>`/`-@<cat>` (`[a-z0-9_]`).
- Line endings & hygiene: `#` line comments, blank lines, `LF`/`CRLF` line endings, tab/space separators, max 256 bytes, max 80-byte token; rejects empty, oversized, comment-only (0 users), missing/wrong `user` keyword, invalid username, duplicate user, invalid rule token, bad hex hash, control bytes, bare `CR`, and non-ASCII bytes.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/redis-acl-rules-hdr-pure-gs/redis_acl_rules_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/redis-acl-rules-hdr-pure-gs/redis_acl_rules_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Runtime ABI: `stdin` = `u64(8192)` + `8192 * i32` zero words; `stdout` = `8192 * i32` (`32768` B).
- Output slots: `[0]` magic `0x5241434c` (`"RACL"`), `[1]` PASS (`44`), `[2]` FAIL (`0`), `[3]` TOTAL (`44`), `[4]` ALL_OK (`1`), `[300..343]` per-test pass flags, `[400..443]` error codes.
- Static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`.
- Self-test coverage: `44/44 PASS` (18 positive, 26 negative) under `env -i PATH=""`.
