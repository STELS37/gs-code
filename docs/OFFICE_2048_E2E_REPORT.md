# Office 2048 Full Connected E2E Report

**Contour:** **LOCAL / TRAINING CONTOUR ONLY** — this verification run is **NOT** official production Office and must not be reported or treated as a production Office export.

**Goal ID:** `GS-MASTER-OFFICE-2048-E2E-CONTINUOUS-EVOLUTION` (Master Plan §5, §11)
**Target Host:** `de3:/srv/projects/gs-code/`
**Pure-GS Contract:** `std/office_2048_contract.gs` (`19` functions, `max_args=6`, `cross_std_dups=0`, zero-libc `INTERP=0 DYN_SEC=0 NEEDED=0`, `7,411 B` deterministic ELF64 compiled in `/tmp/` only)
**Harness:** `scripts/test-office-2048-e2e.py`
**Safety Posture:** `PHASE0_MORATORIUM_OK` (`elf_files=0` staged in Git), `C-FREEZE` (`0` new `.c`), `0` `.bak*`/`.mcpbackup*`, `0` `git worktree`/feature branches.

## Stage Matrix (2 Clean Independent Runs in `/tmp/`)

| Stage | Pipeline Step | Run 1 (ms) | Run 2 (ms) | Result |
| :--- | :--- | ---: | ---: | :--- |
| 1 | Input data & source identity (`2,048` rows, 4 currencies, 4 sources) | 9.96 | 12.78 | PASS |
| 2 | Calculation under Policy v1 (`limit=50,000,000`, `vat_bps=2000`; `134` stratified/boundary rows executed on pure-GS ELF64) | 243.32 | 284.51 | PASS |
| 3 | Screen output rendering (`screen.txt`, per-currency sums/tax, reject breakdown, SHA-256 digests) | 2.76 | 3.58 | PASS |
| 4 | Decision & negative integrity gates (identical-sum row substitution -> `rc=4`, source tamper -> `rc=5`, invalid currency -> `rc=2`) | 11.05 | 17.25 | PASS |
| 5 | Atomic PDF 1.4 export (`temp + fsync + os.replace`) & mid-write crash simulation (prior v1 PDF intact) | 9.70 | 17.92 | PASS |
| 6 | Unexpected policy change (`v1 -> v2`: `limit=35,000,000`, `vat_bps=2200`; `REJECT_LIMIT` `276 -> 787`) | 139.52 | 262.99 | PASS |
| 7 | New active version pointer switch (`active_version.json` `1 -> 2`) & linked receipt chain | 4.76 | 7.23 | PASS |
| 8 | Preserved old v1 history byte-for-byte + negative history gates (`downgrade=6`, `non_atomic=7`, `tamper=8`) | 2.42 | 6.54 | PASS |
| **Total** | **Full end-to-end user scenario latency (incl. 2× deterministic GS compile + teardown)** | **644.27** | **832.38** | **PASS** |

- **Two-run reproducibility:** `two_independent_runs_identical = true` (identical ELF SHA-256, input SHA-256, v1/v2 PDF/receipt/membership/source hashes, and negative check codes). Both `/tmp/office_2048_e2e_run*` directories removed cleanly in `finally:`.

## Policy Totals & Membership Proof

| Metric | Policy v1 (`limit=50M`, `vat=20%`) | Policy v2 (`limit=35M`, `vat=22%`) |
| :--- | ---: | ---: |
| Row count | `2,048` | `2,048` |
| Grand total (minor units) | `59,549,009,664` | `59,549,009,664` |
| Grand tax (minor units) | `11,909,801,113` | `13,100,781,122` |
| `APPROVE_STANDARD` | `1,702` | `1,191` |
| `REJECT_LIMIT` | `276` | `787` |
| `REJECT_KYC` | `49` | `49` |
| `REJECT_SANCTIONS` | `21` | `21` |

## Negative Integrity & Atomicity Proofs

- **Row substitution with identical sum:** Shifting `1,000` minor units between two same-currency rows kept `grand_total_minor` and `sums_by_currency` identical, changed `membership_sha256`, and was rejected by the pure-GS contract with `rc=4` (`o2048_err_row_membership`).
- **Source identity tamper:** Changing `source_id` on one row kept totals identical and was rejected with `rc=5` (`o2048_err_source_id`).
- **Invalid currency:** Rejected fail-closed with `rc=2` (`o2048_err_currency`).
- **Mid-write crash safety:** Simulated crash writing a partial payload to `.tmp` left the committed `export_v1.pdf` intact byte-for-byte (`sha256` unchanged), with `.tmp` cleaned up.
- **History gate negative checks:** Policy downgrade rejected (`rc=6`), non-atomic write rejected (`rc=7`), hash mismatch/tamper rejected (`rc=8`).

## Receipt Chain (SHA-256)

- `gs_elf_sha256`: `393a5c53ec9f74d4022c112510d15028b9450713157b7f80524a60edb23b7b7a` (`7,411 B`, `DET=true`)
- `input_sha256`: `4791b1d09826715a52ebd7b52fdb21790796a26f002fe36133d2c0837cb3a1cc`
- `v1.membership_sha256`: `729aaa37b45362faf90f254f1e8f6dd026396f812240cf048352b7d1907281bb`
- `v1.source_identity_sha256`: `24ced3e1dbd7354c117700cf3554ac5900551102e6d89e2e380131db0464e68a`
- `v1.pdf_sha256`: `0a9f0ab02539f855a89c8b46c860540a6362ee75cb7b5abf35019fc44c026ba8`
- `v1.receipt_sha256` (`prev=0*64`): `2693f9e42b1e1c3b36e22d4b5ce006b449ada3d5ae443ec9086b9f80eac1a939`
- `v2.membership_sha256`: `7a5b66d4504b729da3876a9b560f51ff4b44486785b5a2eb43bb6e87712ee7c0`
- `v2.source_identity_sha256`: `24ced3e1dbd7354c117700cf3554ac5900551102e6d89e2e380131db0464e68a`
- `v2.pdf_sha256`: `3d227acf1ad557b9f694dc49b36ec4994621b453e1f42b0a7f98dc137c052014`
- `v2.receipt_sha256` (`prev=v1.receipt_sha256`): `7a04b8351e164569ff09f670829cba85d368307f4795097ff00a14cd38bff5dd`

## Exact Gaps Before Authorized Real Production Export

1. **Live data ingestion:** Currently uses a deterministic synthetic 2,048-row ledger; production requires authenticated read-only connectors to live ERP/1C/bank sources with real source signatures.
2. **Full per-row pure-GS execution:** In this harness, Python evaluates all 2,048 rows for reference while executing `134` stratified/boundary rows through the standalone GS ELF64 subprocess; production should either run a single batch/Frame-ABI pure-GS invocation over all 2,048 rows to eliminate subprocess spawn overhead and cover 100% of rows natively.
3. **Production PDF template & archival storage:** Uses a minimal deterministic PDF 1.4 writer in `/tmp/`; production requires branded Cyrillic/Unicode font embedding, regulatory fields, and immutable WORM/object storage instead of local `/tmp/`.
4. **Authorized signing & approval gate:** Receipts are unsigned SHA-256 hashes; production requires hardware/KMS-backed signatures, human approval workflow for policy `v1 -> v2` cutover, and a rollback drill against live consumers.
5. **Production consumer cutover:** Not wired to any live `Office Managers` service, browser worker, or fenced systemd unit.

## Reproduce

```bash
python3 scripts/test-office-2048-e2e.py
```
