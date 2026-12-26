# Office Math Membership & Dependency DAG Gate (MP-2b)

Pure-GS, zero-libc, deterministic ELF64 gate (`--scalars 12 --scalar-result`) enforcing:
- fixed 4-row batch verification (`mode=1`, tag `mode=2`);
- arbitrary-length O(1)-state streaming transactions (`mode=3` hash step, `mode=4` row check, `mode=5` finalize, `mode=6` composite tag), verified live on 2,048-row batches;
- row-level membership & source identity hash (catches single-row swaps preserving total sum);
- currency, unit, and tax-rate agreement (`31`, `32`, `33`);
- dependency DAG prerequisites (`34`), forbidden edges (`35`), duplicate steps (`36`), and fail-closed unknown dependencies (`37`);
- context revision (`41`, `42`), WAL/audit atomicity (`43`, `44`), lock/phase (`45`), and cross-module tag integrity (`46`).

Run via: `sh scripts/gs office-math-gate` (cold-cache auto-build into `.gs-cache/cas/office_membership_dep_gate.elf`).

## Tender Offer Authority Contract & Office 2048 Pipeline (MP-6c / MP-6d / MP-6e)

`tender_offer_authority_contract.gs` is a pure-GS, zero-libc Stage-1/Stage-2 contract (`20,631 B`, `DET=1`, `zero_libc=1`, `sha256: 675ba215d4147e10e7b7141a20490b791329a8d81acd36c241b1e450a25e21e6`) mirroring the live `de3-netcup` `tender_offer_authority.py` (`54,238 B`, `sha256: 04f8808f54e6977a3e97683eb359a8ade822470afe71e0815b77056d3e7f1c1d`, strictly read-only):
- All 15 explicit rejection codes (`check_price`: `101..108`, `validate_send`: `201..207`), `tax_mode ∈ {1,2,3}` (`VAT_EXCLUDED`, `VAT_PLUS`, `+ НДС`), V2 `RUB_TON` + `0.01` tolerance vs V1 `0`, and 4 safety flags strictly `0`.
- Non-recursive 4-level roll-up (`toa_eval_8` -> `toa_eval_64` -> `toa_eval_512` -> `toa_eval_2048`) over 2,048 rows, 31-bit FNV-1a swap detector (`toa_pair_digest`), and atomic idempotency guard (`toa_activate_once`).
- Verified `32/32 PASS` under `env -i PATH=""` with 8-byte LE stdin across 2 clean runs (`4.85 ms` / `2.53 ms`, `OUT_SHA=af5570f5a1810b7af78caf4bc70a660f0df51e42baf91d4de5b2328de0e83dfc`).

### MP-6e Real Receipt Activation & Deterministic Export Parity (Local Isolated Contour)
- **Export parity (2 clean runs, 2,048 rows)**: `csv_sha256=2b50b9ad...202a`, `pdf_sha256=63d191d0...037a`, `manifest_sha256=5989e4ee...9cae`, `total_kopecks=30705000000`; same-sum source swap caught at export boundary (`digest_normal=985634427` vs `digest_swapped=1189174551`).
- **Real `scripts/gs-activate.py` / `bootstrap/gs-seed.x86_64.elf` chain**: `rev7` (`7e5788021c23`) -> `rev8` (`5989e4ee1deb`, `usage_confirmed`), `rev7` byte-immutable, lost-response replay `replayed=true` (`rev8_receipt_lines=1`), invalid policy -> `HOLD`, bad probe -> `rolled_back`, `verify-receipts` `PASS` (`lines=4`, `head=342b162df3b9c2b3f1254f21fefdb41d1383dc3ea86c0dd9030d322a952110d9`).
- **`apps/pure-gs/office-managers-os/main.gs` alignment**: compiles cleanly via `--det-compile` after MP-1c Pillar 5 lowering (`145,223 B`, `DET=1`, `zero_libc=1`, `sha256: 02f876b9...5ea7`).

### Remaining Delta vs Official Live Office (`902e6305`, Read-Only)
- Local training contour executes in an isolated temp CAS/consumer directory with synthetic 2,048-row inputs and minimal deterministic PDF-1.4 payload.
- Official live Office (`/opt/office-internal-managers/current -> releases/902e6305...`) remains untouched on Python/PostgreSQL/prod PDF renderer and has not been cut over to `toa_contract.elf` or `office_managers_os.elf`.
