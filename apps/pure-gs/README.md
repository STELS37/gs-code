# Canonical Pure-GS Zero-Dependency Applications (`apps/pure-gs/`)

All applications in this directory compile directly from pure `.gs` source to static zero-libc Linux ELF64 binaries using `selfhost-pure-gs/` (`stack58`, 278,646 B S1–S5, 5/5 self-hosting fixed-point) under `env -i PATH=""` with **0 `.js`/`.mjs` files, 0 Node.js, and 0 `/tmp` dependencies**.

| App | Source | ABI | Scope |
|---|---|---|---|
| **GreenChat v51** | `greenchat/greenchat_unified_core_v51.gs` | 9-scalar raw i64 | Unified messaging/governance core (`90001..90199`) |
| **Office Managers OS v84** | `office-managers-os/om_gs_governance_v84.gs` | 8-scalar raw i64 | 344-domain governance engine (tier 85) |
| **MyVPN v88** | `myvpn/mvpn_unified_migration_v88.gs` | 15-scalar raw i64 | VPN routing, relay mask & QUIC/HTTP3 guards |
| **Slteshka v71** | `slteshka/slteshka_security_engine_v71.gs` | 15-scalar raw i64 | 142-domain security & quorum policy engine |
| **AI Collective Ledger v171** | `ledger/ledger_gs_verifier_v171.gs` | 15-scalar raw i64 | Ledger/DAG invariant & protocol verifier |
| **Tender Specialist v126** | `tender/tender_validation_engine_v126.gs` | 6-scalar raw i64 | 255-category tender validation engine |

## Build & Verify

```bash
# Verify entire zero-dependency stack (5/5 S1-S5 fixpoint + all 6 apps 2x deterministic + runtime)
python3 scripts/verify-pure-gs-revolution.py

# Build any single app directly to a zero-libc static ELF64
bash scripts/build-pure-gs.sh apps/pure-gs/greenchat/greenchat_unified_core_v51.gs /tmp/gc.elf --ordinal -1 --regions 0 --scalars 9 --bool-mask 0 --scalar-result
```
