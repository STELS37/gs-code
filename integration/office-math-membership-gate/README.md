# Office Math Membership, Governance & Tender-Offer Gate (MP-2c)

Unified single-command verification (`sh scripts/gs office-math-gate`) bridging three pure-GS, zero-libc, deterministic ELF64 binaries built on demand into `.gs-cache/cas/`:

1. `office_membership_dep_gate.gs` (`--scalars 12 --scalar-result`): fixed 4-row batch (`mode=1..2`) and arbitrary-length O(1)-state streaming transactions (`mode=3..6`, verified live on 2,048-row batches), enforcing row membership/swap detection (`22`), source identity (`23`), bounds (`24`), count (`25`), sequence (`26`), currency/unit/tax (`31..33`), DAG deps & unknown-dep fail-closed (`34..37`), revision skew (`41..42`), atomicity/lock (`43..45`), and composite tag (`46`).
2. `apps/pure-gs/office-managers-os/main.gs` (`--scalars 8 --scalar-result`): governance verdict checks (`domain_id=0` -> `-1` FailClosed; `(1, 1)` -> `9001` EmergencyFloor).
3. `tender_offer_authority_contract.gs` (`--scalars 1 --scalar-result`): 15-code rejection parity + native 2,048-row `rev7 -> rev8` pipeline (`0` = PASS).

Verified under `env -i PATH=""` with `124/124 (100.0%)` negative mutations (incl. `rev7`/`rev8` concurrent skew, duplicate row IDs across 2,048 rows, mid-batch currency switch, and truncated/unaligned batch inputs).

### MP-6f Packet / Reply-Plan Identity & Differential Parity (50/50 PASS)
- Extended `tender_offer_authority_contract.gs` (pure Stage-1 expression-form, zero recursion, zero libc) with:
  - `toa_public_packet_ok`: exact schema keys + `size_bytes > 0` (`301`), canonical packet order/hash match (`302`), `public_offer` presence (`303`), and private-hash leak rejection (`304`).
  - `toa_reply_plan_ok`: `source_message_key` (`202`), `case_key` (`203`), provider reply-plan verification (`204`), and `to`/`cc` recipient integrity incl. empty-`to` rejection (`205`).
  - `toa_decide_full`: strict fail-closed priority `101..108` > `201..207` > `301..304`.
- Differential parity check vs Python mirror of read-only `de3-netcup` `tender_offer_authority.py` (`04f8808f...1c1d`) passed **`50/50`** (`14/14` Python mirror boundary checks + `50/50` zero-libc ELF self-test).

### MP-6g End-to-End Landlock ABI=6 Receipt Bundle & Export Tamper Checks
- **Landlock ABI=6 (`scripts/gs-activate.py`)**: `PASS` (`LANDLOCK_ABI=6`, `pinned_ro_doctor_rc=0`, `unpinned_doctor_rc=1`, `symlink_escape_denied=true`, `unauthorized_exec_denied=true`, `seccomp_4domain_sigsys=true`, `deny_write_errno=13`).
- **Real `--receipt-ref` lifecycle**: `rev7` (`3d6a6ce7898c`, `--receipt-ref` linked to `OUT_SHA=af5570f5...83dfc`) -> `rev8` (`7c5eb2125d3c`, `usage_confirmed`) -> replay (`replayed=true`) -> `HOLD` -> `rolled_back` -> `verify-receipts PASS` (`lines=4`, `head=bf860e7baddb6563f46abb6ca0f93a5216ee34118145f53d19c1c1ca2c2d9fbf`).
- **Export parity & negative tampering** (`csv_sha256=2b50b9ad...202a`, `pdf_sha256=8a774114...602d`, `manifest_sha256=7c5eb212...3547`): `public_packet` reorder -> `302`, `to` tamper -> `205`, `cc` injection -> `205`, `case_key` tamper -> `203` (zero silent pass).
- **Combined artifacts**: `tender_offer_authority_contract.gs` (`26,471 B`, `50/50 PASS`, `10.74 ms` / `3.46 ms`) + `apps/pure-gs/office-managers-os/main.gs` (`145,223 B`, `DET=1`, `zero_libc=1`). Live prod Office (`902e6305...`) untouched.
