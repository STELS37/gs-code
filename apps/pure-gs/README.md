# Canonical Pure-GS Zero-Dependency Applications (`apps/pure-gs/`)

All applications compile directly from pure `.gs` source to static zero-libc Linux ELF64 binaries using `selfhost-pure-gs/` (`stack60`, 259,206 B S1–S5, 5/5 self-hosting fixed-point) under `env -i PATH=""` with **0 `.js`/`.mjs` files, 0 Node.js, and 0 `/tmp` dependencies**.

| App | Source | ABI | Scope |
|---|---|---|---|
| **GreenChat v53** | `greenchat/greenchat_unified_core_v53.gs` | 9-scalar raw i64 | Unified messaging & governance core (9-scalar raw i64) |
| **Office Managers OS v86** | `office-managers-os/om_gs_governance_v86.gs` | 8-scalar raw i64 | Multi-domain governance engine (8-scalar raw i64) |
| **MyVPN v90** | `myvpn/mvpn_unified_migration_v90.gs` | 15-scalar raw i64 | VPN routing, 63-bit relay_mask & QUIC/HTTP3 guards (15-scalar raw i64) |
| **Slteshka v73** | `slteshka/slteshka_security_engine_v73.gs` | 15-scalar raw i64 | Multi-domain security & quorum policy engine (15-scalar raw i64) |
| **AI Collective Ledger v179** | `ledger/ledger_gs_verifier_v179.gs` | 15-scalar raw i64 | Ledger/DAG invariant & protocol verifier (15-scalar raw i64) |
| **Tender Specialist v130** | `tender/tender_validation_engine_v130.gs` | 6-scalar raw i64 | Extended-category tender validation engine (6-scalar raw i64) |

## One-Command Zero-Waste Automation

```bash
# Fast parallel verification (~8s): 5/5 S1-S5 fixpoint + all 6 apps 2x deterministic + runtime
python3 scripts/verify-pure-gs-revolution.py

# Auto-promote newest verified stack & all 6 apps directly onto main and push
python3 scripts/promote-pure-gs-revolution.py --commit --push
```
