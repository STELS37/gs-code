# AI Cloud Orders — Read-Only Shadow Handshake v46 Gate (Pure-GS Zero-Libc)

Unifies `pg_boss_pg_wire_dispatcher` (`72e74df6`: PG v3 + RFC 5802/7677 `SCRAM-SHA-256`) and `pg_boss_v46_cloud_jobs_gate` (`f5e1df69`: `G1..G8` live `cloud_jobs` alignment) into a single strictly read-only shadow handshake harness for PostgreSQL 16.16 (`127.0.0.1:55432`).

- **Zero mutations**: enforces `SET default_transaction_read_only=on;` immediately after `ReadyForQuery('I')` and fails closed on any probe before RO guard is active, any write (`INSERT`/`UPDATE`/`DELETE`), any DDL (`CREATE`/`DROP`), any non-SCRAM auth mode (`trust`/`md5`/`password`/`cleartext`), or any `EF_FS_RW` capability mask.
- **Zero-libc static ELF64**: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0 --region-result`.
- **Gate matrix (`36/36 PASS`, `20/20` positive + `16/16` negative fail-closed)**:
  - `s[7936]=1` `ok`, `s[7937]=36` `passed`, `s[7938]=36` `total`, `s[7939]=0` `first_fail_id`
  - `s[7940..7946]=1`: `wire_scram`, `ro_guard`, `ro_probes`, `v46_g1_g7`, `g8_auth_ef`, `neg_failclosed`, `shutdown`
  - Counters: `writes_blocked=4`, `sent=10`, `recv=5`, `shutdown_clean=1`
