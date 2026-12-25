# Agentic Arena Benchmark Results (Pure-GS zero-libc vs Python 3)

Measured on `de3-netcup` via `sh scripts/gs-arena-bench.sh`.

- Tasks: **10/10** functional parity (`100%`)
- Zero-libc ELF64: **10/10** (`0` dynamic dependencies)
- Average ELF64 size: **2,238 B**
- Average latency: GS **`1.93 ms/op`** vs Python 3 **`18.05 ms/op`** (**`9.4x`** faster startup+exec)
- Average peak RSS: GS **`11869 KB`** vs Python 3 **`11920 KB`**

| Task | Domain | GS src (B / tok) | Py src (B / tok) | ELF64 (B) | GS RSS (KB) | Py RSS (KB) | GS ms/op | Py ms/op | Speedup | Parity |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `01_myvpn_handoff_score` | MyVPN | 220 / 55.0 | 191 / 47.8 | 2,115 | 11888 | 11920 | 1.74 | 20.52 | 11.8x | PASS (`147`) |
| `02_myvpn_mtu_clamp` | MyVPN | 156 / 39.0 | 168 / 42.0 | 2,035 | 11908 | 11884 | 3.74 | 20.37 | 5.4x | PASS (`1412`) |
| `03_greenchat_escrow_fee` | GreenChat | 199 / 49.8 | 187 / 46.8 | 2,243 | 11940 | 11916 | 3.28 | 19.31 | 5.9x | PASS (`250`) |
| `04_greenchat_risk_score` | GreenChat | 179 / 44.8 | 186 / 46.5 | 2,083 | 11908 | 11920 | 2.95 | 20.99 | 7.1x | PASS (`185`) |
| `05_ledger_balance_check` | Ledger | 151 / 37.8 | 92 / 23.0 | 2,067 | 11720 | 11884 | 3.84 | 15.25 | 4.0x | PASS (`3150`) |
| `06_ledger_checksum_pair` | Ledger | 106 / 26.5 | 228 / 57.0 | 2,515 | 11668 | 11940 | 1.14 | 16.09 | 14.1x | PASS (`1807456`) |
| `07_office_http_gate` | Office | 157 / 39.2 | 133 / 33.2 | 2,787 | 12004 | 11908 | 0.64 | 16.63 | 26.2x | PASS (`200`) |
| `08_office_retry_backoff` | Office | 249 / 62.2 | 173 / 43.2 | 2,499 | 11876 | 12052 | 0.71 | 15.6 | 22.0x | PASS (`1600`) |
| `09_sls_invoice_round` | SLS/Policy | 204 / 51.0 | 182 / 45.5 | 2,211 | 11916 | 11876 | 0.66 | 18.28 | 27.8x | PASS (`148147`) |
| `10_policy_quota_guard` | SLS/Policy | 108 / 27.0 | 95 / 23.8 | 1,827 | 11864 | 11908 | 0.6 | 17.5 | 29.0x | PASS (`50`) |
