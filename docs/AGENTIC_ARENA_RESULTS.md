# Agentic Arena Benchmark Results (Pure-GS zero-libc vs Python 3)

Measured on `de3-netcup` via `sh scripts/gs-arena-bench.sh`.

- Tasks: **16/16** functional parity (`100%`)
- Zero-libc ELF64: **16/16** (`0` dynamic dependencies)
- Average ELF64 size: **2,374 B**
- Average latency: GS **`2.2 ms/op`** vs Python 3 **`20.56 ms/op`** (**`9.3x`** faster startup+exec)
- Average peak RSS: GS **`11921 KB`** vs Python 3 **`11914 KB`**

| Task | Domain | GS src (B / tok) | Py src (B / tok) | ELF64 (B) | GS RSS (KB) | Py RSS (KB) | GS ms/op | Py ms/op | Speedup | Parity |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `01_myvpn_handoff_score` | MyVPN | 220 / 55.0 | 191 / 47.8 | 2,115 | 11884 | 11888 | 1.44 | 19.58 | 13.6x | PASS (`147`) |
| `02_myvpn_mtu_clamp` | MyVPN | 156 / 39.0 | 168 / 42.0 | 2,035 | 12052 | 11908 | 1.66 | 20.93 | 12.6x | PASS (`1412`) |
| `03_greenchat_escrow_fee` | GreenChat | 199 / 49.8 | 187 / 46.8 | 2,243 | 11720 | 11900 | 6.2 | 28.43 | 4.6x | PASS (`250`) |
| `04_greenchat_risk_score` | GreenChat | 179 / 44.8 | 186 / 46.5 | 2,083 | 11888 | 11948 | 7.85 | 29.73 | 3.8x | PASS (`185`) |
| `05_ledger_balance_check` | Ledger | 151 / 37.8 | 92 / 23.0 | 2,067 | 12052 | 11876 | 1.36 | 17.58 | 12.9x | PASS (`3150`) |
| `06_ledger_checksum_pair` | Ledger | 106 / 26.5 | 228 / 57.0 | 2,515 | 12004 | 11876 | 2.04 | 19.74 | 9.7x | PASS (`1807456`) |
| `07_office_http_gate` | Office | 157 / 39.2 | 133 / 33.2 | 2,771 | 11888 | 11916 | 1.64 | 23.52 | 14.4x | PASS (`200`) |
| `08_office_retry_backoff` | Office | 249 / 62.2 | 173 / 43.2 | 2,499 | 11876 | 11856 | 1.77 | 19.21 | 10.9x | PASS (`1600`) |
| `09_sls_invoice_round` | SLS/Policy | 204 / 51.0 | 182 / 45.5 | 2,211 | 11904 | 11960 | 1.01 | 18.65 | 18.5x | PASS (`148147`) |
| `10_policy_quota_guard` | SLS/Policy | 108 / 27.0 | 95 / 23.8 | 1,827 | 12004 | 11916 | 2.47 | 18.17 | 7.4x | PASS (`50`) |
| `11_myvpn_bitfield_route` | MyVPN | 218 / 54.5 | 145 / 36.2 | 2,227 | 11828 | 11940 | 1.31 | 23.59 | 18.0x | PASS (`1712`) |
| `12_slteshka_rbac_quorum` | Slteshka | 253 / 63.2 | 150 / 37.5 | 2,755 | 11884 | 11980 | 0.92 | 17.86 | 19.5x | PASS (`43`) |
| `13_tender_art94_range` | Tender | 224 / 56.0 | 214 / 53.5 | 2,563 | 11940 | 11888 | 1.74 | 20.62 | 11.9x | PASS (`100142`) |
| `14_ledger_audit_tag` | Ledger | 149 / 37.2 | 153 / 38.2 | 2,675 | 11900 | 11888 | 1.06 | 15.43 | 14.5x | PASS (`18375`) |
| `15_office_grace_gate` | Office | 216 / 54.0 | 137 / 34.2 | 2,963 | 11916 | 11988 | 1.29 | 18.98 | 14.8x | PASS (`200`) |
| `16_greenchat_tier_mask` | GreenChat | 235 / 58.8 | 202 / 50.5 | 2,435 | 12004 | 11908 | 1.47 | 16.98 | 11.6x | PASS (`300`) |
