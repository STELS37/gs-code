# Agentic Arena v2 Scorecard — Batch 931..950 (`TOTAL_TASKS_V2=950`)

- **Task:** `GS-ARENA-EXPANSION-931-950-TOWARD-1000`
- **Verify:** `ARENA950_GS_BUILD_VERIFY=PASS 20/20` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, `C-FREEZE`, zero new `.c` files)
- **Covered 20 under-tested `std/` modules:** `json`, `pem`, `postgres`, `redis_resp2`, `regex`, `rtp_hdr`, `sctp_chunk_hdr`, `sctp_common_hdr`, `sha256`, `sip_req_line`, `smb2_hdr`, `snmp_pdu_hdr`, `socks5_handshake`, `sqlite-ro`, `ssh_pkt_framing`, `storage`, `stun_hdr`, `syslog_pri`, `tar_ustar_hdr`, `tls13`
- **Note:** `940_sip_snmp_v2_combo` fixed from `ver_code=1` to `ver_code=20` (SIP/2.0) and re-verified (`got=72`, `det=true`, `sha=6a718463f0f7a834`).

## Batch 931..950 Receipts

| ID | Domain | a | b | Expected | Got | Det | Size (B) | SHA256 (16) | Interp/Dyn/Needed | Status |
|---|---|---:|---:|---:|---:|:---:|---:|---|:---:|:---:|
| `931_json_pem_v2_combo` | `JSNPEM` | 32 | 16 | 114 | 114 | true | 2355 | `279bfcd56818f6c4` | 0/0/0 | PASS |
| `932_pg_resp2_v2_combo` | `PGRSP2` | 10 | 1024 | 1548 | 1548 | true | 2035 | `ab3ec5b7fc52d593` | 0/0/0 | PASS |
| `933_regex_rtp_v2_combo` | `REGRTP` | 128 | 96 | 492 | 492 | true | 2099 | `3cf8803458627001` | 0/0/0 | PASS |
| `934_sctp_chk_com_v2_combo` | `SCTPCC` | 12 | 64 | 100 | 100 | true | 2003 | `0aff33ae4f228b5a` | 0/0/0 | PASS |
| `935_sha256_smb2_v2_combo` | `SHASMB` | 64 | 128 | 416 | 416 | true | 2083 | `df716bdc3b09f603` | 0/0/0 | PASS |
| `936_ssh_storage_v2_combo` | `SSHSTG` | 100 | 36 | 35201 | 35201 | true | 2387 | `f71ababb17919a08` | 0/0/0 | PASS |
| `937_stun_syslog_v2_combo` | `STNSLG` | 16 | 6 | 176 | 176 | true | 2739 | `34e17bcc37278f80` | 0/0/0 | PASS |
| `938_tar_tls13_v2_combo` | `TARTLS` | 128 | 256 | 1667 | 1667 | true | 2003 | `8c920c02e504687e` | 0/0/0 | PASS |
| `939_sqlite_pem_v2_combo` | `SQLPEM` | 32 | 64 | 266 | 266 | true | 2195 | `347cc1ee2aaa1fda` | 0/0/0 | PASS |
| `940_sip_snmp_v2_combo` | `SIPSMP` | 24 | 48 | 72 | 72 | true | 3491 | `6a718463f0f7a834` | 0/0/0 | PASS |
| `941_socks5_stun_v2_combo` | `SK5STN` | 5 | 20 | 45 | 45 | true | 2579 | `477b578cb16b7309` | 0/0/0 | PASS |
| `942_json_regex_v2_combo` | `JSNREG` | 32 | 128 | 417 | 417 | true | 2195 | `972eb3a7d23f5f11` | 0/0/0 | PASS |
| `943_pg_sha256_v2_combo` | `PGSHA2` | 64 | 32 | 258 | 258 | true | 2083 | `bc640b1786369faa` | 0/0/0 | PASS |
| `944_resp2_rtp_v2_combo` | `R2RTP1` | 128 | 40 | 692 | 692 | true | 2131 | `9515c75f41f604f6` | 0/0/0 | PASS |
| `945_sctp_chk_smb2_v2_combo` | `SCTSMB` | 12 | 64 | 152 | 152 | true | 2003 | `6ddaa880b5437f10` | 0/0/0 | PASS |
| `946_sctp_com_ssh_v2_combo` | `SCTSSH` | 12 | 100 | 35124 | 35124 | true | 2003 | `45d773f739abc9e9` | 0/0/0 | PASS |
| `947_storage_tar_v2_combo` | `STGTAR` | 512 | 128 | 1536 | 1536 | true | 2115 | `5713dfc9826a001d` | 0/0/0 | PASS |
| `948_syslog_tls13_v2_combo` | `SLGTLS` | 16 | 6 | 927 | 927 | true | 2323 | `cee683a6db7131ec` | 0/0/0 | PASS |
| `949_pem_sqlite_v2_combo` | `PEMSQL` | 16 | 64 | 250 | 250 | true | 2195 | `b351899ad7e36d8c` | 0/0/0 | PASS |
| `950_arena_950_quad_v2_combo` | `A950QD` | 64 | 128 | 1603 | 1603 | true | 2163 | `88e1550775a1886d` | 0/0/0 | PASS |
