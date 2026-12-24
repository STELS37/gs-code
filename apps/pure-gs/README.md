# Canonical Pure-GS Zero-Dependency System (`apps/pure-gs/`)

Event-driven, content-addressed, auto-ABI Pure-GS system (`stack64`, 253,542 B S1–S5, 5/5 self-hosting fixed-point under `env -i PATH=""`, **0 `.js`/`.mjs`, 0 Node.js, 0 libc, 0 polling timers**).

Any new app placed under `apps/pure-gs/<name>/<app>.gs` is automatically discovered, ABI-introspected from its `.gs` source, compiled 2× deterministically with CAS caching (`.gs-cache/`), and verified.

| App | Source | Auto-ABI | Scope |
|---|---|---|---|
| **GreenChat v56** | `greenchat/greenchat_unified_core_v56.gs` | 10-scalar (`gc26_unified_core_step`) | Unified messaging & governance core (auto-ABI raw i64) |
| **Office Managers OS v94** | `office-managers-os/om_gs_governance_v94.gs` | 8-scalar (`om_gs_governance_v94`) | Multi-domain governance engine (auto-ABI raw i64) |
| **MyVPN v97** | `myvpn/mvpn_unified_migration_v97.gs` | 15-scalar (`mvpn_unified_migration_v97_decide`) | VPN routing, relay_mask & QUIC/HTTP3 guards (auto-ABI raw i64) |
| **Slteshka v78** | `slteshka/slteshka_security_engine_v78.gs` | 15-scalar (`slteshka_security_engine_v78`) | Multi-domain security & quorum policy engine (auto-ABI raw i64) |
| **AI Collective Ledger v196** | `ledger/ledger_gs_verifier_v196.gs` | 15-scalar (`verify_ledger_record_v74`) | Ledger/DAG invariant & protocol verifier (auto-ABI raw i64) |
| **Tender Specialist v141** | `tender/tender_validation_engine_v141.gs` | 6-scalar (`ts_engine_v28`) | Extended-category tender validation engine (auto-ABI raw i64) |

## System Commands

```bash
# Instant CAS-accelerated parallel verification (zero wasted rebuilds)
python3 scripts/verify-pure-gs-revolution.py

# Full cold verification (bypass CAS)
python3 scripts/verify-pure-gs-revolution.py --no-cas

# Event-driven promotion (also triggered automatically by Linux inotify systemd.path)
python3 scripts/promote-pure-gs-revolution.py --commit --push
```
