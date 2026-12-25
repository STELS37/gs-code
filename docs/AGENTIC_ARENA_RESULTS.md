# Agentic Arena Benchmark Results (Pure-GS zero-libc vs Python 3)

Measured on `de3-netcup` via `sh scripts/gs-arena-bench.sh`.

- Tasks: **10/10** functional parity (`100%`)
- Zero-libc ELF64: **10/10** (`0` dynamic dependencies)
- Average ELF64 size: **2,236 B**
- Average latency: GS **`1.24 ms/op`** vs Python 3 **`17.4 ms/op`** (**`14.0x`** faster startup+exec)
- Average peak RSS: GS **`11921 KB`** vs Python 3 **`11908 KB`**

| Task | Domain | GS src (B / tok) | Py src (B / tok) | ELF64 (B) | GS RSS (KB) | Py RSS (KB) | GS ms/op | Py ms/op | Speedup | Parity |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `01_myvpn_handoff_score` | MyVPN | 220 / 55.0 | 191 / 47.8 | 2,115 | 11884 | 11940 | 1.93 | 16.15 | 8.4x | PASS (`147`) |
| `02_myvpn_mtu_clamp` | MyVPN | 156 / 39.0 | 168 / 42.0 | 2,035 | 12052 | 11996 | 0.96 | 15.5 | 16.2x | PASS (`1412`) |
| `03_greenchat_escrow_fee` | GreenChat | 199 / 49.8 | 187 / 46.8 | 2,243 | 11996 | 11884 | 1.66 | 21.55 | 13.0x | PASS (`250`) |
| `04_greenchat_risk_score` | GreenChat | 179 / 44.8 | 186 / 46.5 | 2,083 | 11816 | 11900 | 0.83 | 16.49 | 19.9x | PASS (`185`) |
| `05_ledger_balance_check` | Ledger | 151 / 37.8 | 92 / 23.0 | 2,067 | 11888 | 11788 | 1.41 | 20.25 | 14.4x | PASS (`3150`) |
| `06_ledger_checksum_pair` | Ledger | 106 / 26.5 | 228 / 57.0 | 2,515 | 11888 | 11872 | 1.49 | 16.29 | 10.9x | PASS (`1807456`) |
| `07_office_http_gate` | Office | 157 / 39.2 | 133 / 33.2 | 2,771 | 11920 | 11908 | 0.64 | 15.11 | 23.5x | PASS (`200`) |
| `08_office_retry_backoff` | Office | 249 / 62.2 | 173 / 43.2 | 2,499 | 11888 | 12052 | 1.25 | 14.23 | 11.4x | PASS (`1600`) |
| `09_sls_invoice_round` | SLS/Policy | 204 / 51.0 | 182 / 45.5 | 2,211 | 11876 | 11856 | 1.17 | 16.62 | 14.2x | PASS (`148147`) |
| `10_policy_quota_guard` | SLS/Policy | 108 / 27.0 | 95 / 23.8 | 1,827 | 12004 | 11884 | 1.11 | 21.84 | 19.7x | PASS (`50`) |
