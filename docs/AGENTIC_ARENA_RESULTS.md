# Agentic Arena Benchmark Results (Pure-GS zero-libc vs Python 3)

Measured on `de3-netcup` via `sh scripts/gs-arena-bench.sh`.

- Tasks: **30/30** functional parity (`100%`)
- Zero-libc ELF64: **30/30** (`0` dynamic dependencies)
- Average ELF64 size: **2,362 B**
- Average latency: GS **`0.67 ms/op`** vs Python 3 **`14.58 ms/op`** (**`21.8x`** faster startup+exec)
- Average peak RSS: GS **`11923 KB`** vs Python 3 **`11937 KB`**

| Task | Domain | GS src (B / tok) | Py src (B / tok) | ELF64 (B) | GS RSS (KB) | Py RSS (KB) | GS ms/op | Py ms/op | Speedup | Parity |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `01_myvpn_handoff_score` | MyVPN | 220 / 55.0 | 191 / 47.8 | 2,147 | 11884 | 11940 | 0.47 | 13.79 | 29.5x | PASS (`147`) |
| `02_myvpn_mtu_clamp` | MyVPN | 156 / 39.0 | 168 / 42.0 | 2,051 | 11916 | 11920 | 0.71 | 14.95 | 21.2x | PASS (`1412`) |
| `03_greenchat_escrow_fee` | GreenChat | 199 / 49.8 | 187 / 46.8 | 2,211 | 11888 | 12004 | 0.51 | 12.96 | 25.4x | PASS (`250`) |
| `04_greenchat_risk_score` | GreenChat | 179 / 44.8 | 186 / 46.5 | 2,115 | 11916 | 11916 | 0.62 | 13.22 | 21.4x | PASS (`185`) |
| `05_ledger_balance_check` | Ledger | 151 / 37.8 | 92 / 23.0 | 2,083 | 12004 | 11888 | 0.44 | 13.81 | 31.2x | PASS (`3150`) |
| `06_ledger_checksum_pair` | Ledger | 106 / 26.5 | 228 / 57.0 | 2,371 | 12052 | 11908 | 0.5 | 14.58 | 29.4x | PASS (`1807456`) |
| `07_office_http_gate` | Office | 157 / 39.2 | 133 / 33.2 | 2,803 | 11988 | 11988 | 0.64 | 15.24 | 24.0x | PASS (`200`) |
| `08_office_retry_backoff` | Office | 249 / 62.2 | 173 / 43.2 | 2,531 | 11888 | 12004 | 0.61 | 13.73 | 22.6x | PASS (`1600`) |
| `09_sls_invoice_round` | SLS/Policy | 204 / 51.0 | 182 / 45.5 | 2,179 | 11884 | 12004 | 0.42 | 14.24 | 33.6x | PASS (`148147`) |
| `10_policy_quota_guard` | SLS/Policy | 108 / 27.0 | 95 / 23.8 | 1,891 | 11908 | 11888 | 0.63 | 14.62 | 23.3x | PASS (`50`) |
| `11_myvpn_bitfield_route` | MyVPN | 218 / 54.5 | 145 / 36.2 | 2,195 | 11900 | 11884 | 0.46 | 15.57 | 34.2x | PASS (`1712`) |
| `12_slteshka_rbac_quorum` | Slteshka | 253 / 63.2 | 150 / 37.5 | 2,611 | 11996 | 11996 | 0.57 | 13.03 | 22.7x | PASS (`43`) |
| `13_tender_art94_range` | Tender | 224 / 56.0 | 214 / 53.5 | 2,467 | 11920 | 11888 | 0.53 | 13.6 | 25.7x | PASS (`100142`) |
| `14_ledger_audit_tag` | Ledger | 149 / 37.2 | 153 / 38.2 | 2,483 | 11892 | 11876 | 0.48 | 14.98 | 31.4x | PASS (`18375`) |
| `15_office_grace_gate` | Office | 216 / 54.0 | 137 / 34.2 | 2,931 | 11920 | 11940 | 1.05 | 13.86 | 13.2x | PASS (`200`) |
| `16_greenchat_tier_mask` | GreenChat | 235 / 58.8 | 202 / 50.5 | 2,355 | 11852 | 12004 | 0.44 | 12.47 | 28.3x | PASS (`300`) |
| `17_http_header_budget` | HTTP | 197 / 49.2 | 218 / 54.5 | 2,515 | 11908 | 12052 | 0.77 | 12.8 | 16.7x | PASS (`9697`) |
| `18_dns_packet_budget` | DNS | 128 / 32.0 | 102 / 25.5 | 2,163 | 11888 | 11996 | 0.46 | 13.53 | 29.4x | PASS (`1072`) |
| `19_datetime_leap_days` | DateTime | 149 / 37.2 | 162 / 40.5 | 2,451 | 11916 | 11920 | 0.76 | 14.01 | 18.4x | PASS (`31881600`) |
| `20_storage_slice_fit` | Storage | 171 / 42.8 | 171 / 42.8 | 2,339 | 11996 | 11904 | 0.47 | 14.37 | 30.6x | PASS (`2816`) |
| `21_json_hex_arena` | JSON | 146 / 36.5 | 240 / 60.0 | 2,723 | 12004 | 11916 | 0.46 | 15.08 | 32.7x | PASS (`10511`) |
| `22_net_endpoint_check` | Net | 166 / 41.5 | 130 / 32.5 | 2,371 | 12004 | 11888 | 0.78 | 15.05 | 19.4x | PASS (`12583355`) |
| `23_wire_frame_words` | Wire | 126 / 31.5 | 111 / 27.8 | 2,243 | 11916 | 11888 | 0.8 | 15.26 | 19.1x | PASS (`92`) |
| `24_http_route_backlog` | HTTP | 199 / 49.8 | 154 / 38.5 | 2,435 | 11876 | 11884 | 1.2 | 16.8 | 14.0x | PASS (`13096`) |
| `25_ws_frame_arena` | WebSocket | 177 / 44.2 | 119 / 29.8 | 2,387 | 11916 | 11988 | 1.03 | 16.76 | 16.4x | PASS (`320`) |
| `26_pg_query_arena` | Postgres | 131 / 32.8 | 104 / 26.0 | 2,243 | 11900 | 11884 | 0.5 | 15.59 | 31.0x | PASS (`272`) |
| `27_b64_token_len` | Encoding | 146 / 36.5 | 143 / 35.8 | 2,451 | 11900 | 11876 | 0.94 | 15.52 | 16.4x | PASS (`60`) |
| `28_utf8_scalar_ws` | UTF8 | 175 / 43.8 | 165 / 41.2 | 2,419 | 11876 | 11988 | 0.53 | 14.91 | 28.2x | PASS (`134`) |
| `29_sha256_pad_blocks` | Crypto | 149 / 37.2 | 124 / 31.0 | 2,227 | 11908 | 11876 | 0.95 | 17.47 | 18.4x | PASS (`6`) |
| `30_dq_slot_capacity` | Queue | 252 / 63.0 | 152 / 38.0 | 2,483 | 11888 | 12004 | 1.25 | 15.68 | 12.6x | PASS (`1224`) |
