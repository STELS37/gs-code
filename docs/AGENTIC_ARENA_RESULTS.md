# Agentic Arena Benchmark Results (Pure-GS zero-libc vs Python 3)

Measured on `de3-netcup` via `sh scripts/gs-arena-bench.sh`.

- Tasks: **10/10** functional parity (`100%`)
- Zero-libc ELF64: **10/10** (`0` dynamic dependencies)
- Average ELF64 size: **2,236 B**
- Average latency: GS **`1.22 ms/op`** vs Python 3 **`15.89 ms/op`** (**`13.0x`** faster startup+exec)
- Average peak RSS: GS **`11898 KB`** vs Python 3 **`11896 KB`**

| Task | Domain | GS src (B / tok) | Py src (B / tok) | ELF64 (B) | GS RSS (KB) | Py RSS (KB) | GS ms/op | Py ms/op | Speedup | Parity |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `01_myvpn_handoff_score` | MyVPN | 220 / 55.0 | 191 / 47.8 | 2,115 | 11916 | 11884 | 0.89 | 16.51 | 18.5x | PASS (`147`) |
| `02_myvpn_mtu_clamp` | MyVPN | 156 / 39.0 | 168 / 42.0 | 2,035 | 11916 | 11868 | 1.46 | 15.01 | 10.3x | PASS (`1412`) |
| `03_greenchat_escrow_fee` | GreenChat | 199 / 49.8 | 187 / 46.8 | 2,243 | 11908 | 12004 | 1.26 | 15.15 | 12.0x | PASS (`250`) |
| `04_greenchat_risk_score` | GreenChat | 179 / 44.8 | 186 / 46.5 | 2,083 | 11908 | 11884 | 0.89 | 14.9 | 16.7x | PASS (`185`) |
| `05_ledger_balance_check` | Ledger | 151 / 37.8 | 92 / 23.0 | 2,067 | 11860 | 11920 | 0.71 | 16.43 | 23.2x | PASS (`3150`) |
| `06_ledger_checksum_pair` | Ledger | 106 / 26.5 | 228 / 57.0 | 2,515 | 11932 | 11884 | 0.52 | 15.88 | 30.8x | PASS (`1807456`) |
| `07_office_http_gate` | Office | 157 / 39.2 | 133 / 33.2 | 2,771 | 11884 | 11816 | 1.19 | 17.23 | 14.4x | PASS (`200`) |
| `08_office_retry_backoff` | Office | 249 / 62.2 | 173 / 43.2 | 2,499 | 11868 | 11988 | 1.49 | 13.95 | 9.4x | PASS (`1600`) |
| `09_sls_invoice_round` | SLS/Policy | 204 / 51.0 | 182 / 45.5 | 2,211 | 11920 | 11884 | 2.57 | 15.63 | 6.1x | PASS (`148147`) |
| `10_policy_quota_guard` | SLS/Policy | 108 / 27.0 | 95 / 23.8 | 1,827 | 11876 | 11836 | 1.25 | 18.21 | 14.5x | PASS (`50`) |
