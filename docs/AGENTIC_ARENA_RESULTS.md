# Agentic Arena Benchmark Results (Pure-GS zero-libc vs Python 3)

Measured on `de3-netcup` via `sh scripts/gs-arena-bench.sh`.

- Tasks: **10/10** functional parity (`100%`)
- Zero-libc ELF64: **10/10** (`0` dynamic dependencies)
- Average ELF64 size: **2,236 B**
- Average latency: GS **`2.73 ms/op`** vs Python 3 **`23.57 ms/op`** (**`8.6x`** faster startup+exec)
- Average peak RSS: GS **`11931 KB`** vs Python 3 **`11920 KB`**

| Task | Domain | GS src (B / tok) | Py src (B / tok) | ELF64 (B) | GS RSS (KB) | Py RSS (KB) | GS ms/op | Py ms/op | Speedup | Parity |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `01_myvpn_handoff_score` | MyVPN | 220 / 55.0 | 191 / 47.8 | 2,115 | 11884 | 11996 | 0.59 | 17.05 | 29.0x | PASS (`147`) |
| `02_myvpn_mtu_clamp` | MyVPN | 156 / 39.0 | 168 / 42.0 | 2,035 | 11940 | 11988 | 2.32 | 15.58 | 6.7x | PASS (`1412`) |
| `03_greenchat_escrow_fee` | GreenChat | 199 / 49.8 | 187 / 46.8 | 2,243 | 11900 | 11920 | 1.51 | 27.25 | 18.0x | PASS (`250`) |
| `04_greenchat_risk_score` | GreenChat | 179 / 44.8 | 186 / 46.5 | 2,083 | 11968 | 11916 | 1.14 | 21.61 | 18.9x | PASS (`185`) |
| `05_ledger_balance_check` | Ledger | 151 / 37.8 | 92 / 23.0 | 2,067 | 11876 | 11888 | 3.71 | 39.67 | 10.7x | PASS (`3150`) |
| `06_ledger_checksum_pair` | Ledger | 106 / 26.5 | 228 / 57.0 | 2,515 | 12004 | 11920 | 4.2 | 18.24 | 4.3x | PASS (`1807456`) |
| `07_office_http_gate` | Office | 157 / 39.2 | 133 / 33.2 | 2,771 | 11940 | 11916 | 6.15 | 36.62 | 6.0x | PASS (`200`) |
| `08_office_retry_backoff` | Office | 249 / 62.2 | 173 / 43.2 | 2,499 | 11920 | 11664 | 2.12 | 17.13 | 8.1x | PASS (`1600`) |
| `09_sls_invoice_round` | SLS/Policy | 204 / 51.0 | 182 / 45.5 | 2,211 | 11884 | 12004 | 2.34 | 24.45 | 10.5x | PASS (`148147`) |
| `10_policy_quota_guard` | SLS/Policy | 108 / 27.0 | 95 / 23.8 | 1,827 | 11996 | 11988 | 3.19 | 18.11 | 5.7x | PASS (`50`) |
