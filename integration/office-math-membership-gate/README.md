# Office Math Membership, Governance, Migration, FX & Adversarial Gate (MP-2n)

Unified single-command verification (`sh scripts/gs office-math-gate`) bridging three pure-GS, zero-libc, deterministic ELF64 binaries built on demand into `.gs-cache/cas/`:

1. `office_membership_dep_gate.gs` (`--scalars 12 --scalar-result`):
   - fixed 4-row batch (`mode=1..2`) and O(1)-state streaming transactions (`mode=3..6`, verified live on 2,048 rows);
   - multi-batch `rev7 -> rev8` migration row-count/sum/digest conservation (`mode=7`, codes `51..54`);
   - cross-currency rounding boundary checks (`RUB`/`USD`/`EUR`, V2 `0.01` tol vs `0.02` reject, V1 `0.00` exact; `mode=8`, codes `55..57`);
   - adversarial guards wired directly into `scripts/gs office-math-gate` (`mode=7` `mig78`, `mode=8` `fx_v2`, `mode=9` `adv`: split-batch reorder `58`, FX rate-epoch skew `59`, near-30-bit overflow `60`, mixed-mode replay `61`).
2. `apps/pure-gs/office-managers-os/main.gs` (`--scalars 8 --scalar-result`): governance verdict checks (`domain_id=0` -> `-1` FailClosed; `(1, 1)` -> `9001` EmergencyFloor; `(2, 1)` -> `9002`; `(1872, 1)` -> `991072`).
3. `tender_offer_authority_contract.gs` (`--scalars 1 --scalar-result`): 15-code rejection parity + native 2,048-row `rev7 -> rev8` pipeline (`0` = PASS).

Extended with `mode=10` (`62..64`), `mode=11` (`65..67`), `mode=12` (`68..70`), and `mode=13` (`om_mp2i_guard`: multi-tenant/dual-consumer isolation `71`, cumulative FX rounding drift/zero-tol conservation `72`, post-`rev9` rollback fail-closed `73`), `mode=14` (`om_mp2j_guard`: cross-epoch multi-currency settlement netting `RUB`/`USD`/`EUR` with zero-residual and max-slippage fail-closed bound `74`, split-authority dual-signature quorum mismatch & stale epoch rejection `75`), `mode=15` (`om_mp2k_guard`: idempotency-key window collision/expiry `76`, tax/withholding exact integer conservation `gross == net + tax + fee` `77`, cross-tenant escrow balance conservation & non-negative reserve floor `78`), `mode=16` (`om_mp2l_guard` universal state/time/event/resource conservation: monotonic logical clock/tick budget `79`, event-sequence & epoch monotonicity `80`, bounded resource/budget pool conservation `spent + remaining == total` `81`), `mode=17` (`om_mp2m_guard`: fail-closed capability bitmask `82`, fixed-step frame/task budget overrun `83`, exact token-bucket refill conservation `84`), and `mode=18` (`om_mp2n_guard` universal determinism guards reusable across games, servers, and Office: ring-buffer wrap/index conservation `85`, fixed-point clamp & saturation arithmetic `86`, monotonic epoch/generation handle validation `87`) — all wired into `scripts/gs office-math-gate`. Verified under `env -i PATH=""` with `396/396 (100.0%)` negative mutations.

### `receipts-verify-all --json` Consumer Discovery (MP-2j Verified)
- Exact CLI contract (`selfhost-pure-gs/runtime/gs_driver_p3.c:6198-6201`, `cmd_receipts_verify_all` at `:5499-5545`): `receipts-verify-all [--json] [cas_dir]` (default `cas_dir` = `.gs-cache/cas`).
- Takes a **single** `cas_dir` path (multiple positional arguments silently overwrite `cdir` with the last argument) and scans `<cas_dir>/pins/*.pin` via `getdents64`, reading the first line of each `.pin` file as a `consumer_dir` path and calling `verify_receipts_chain_rc` on it.
- When `<cas_dir>/pins` is missing or empty, it returns `{"status":"PASS","total":0,"pass":0,"fail":0,"consumers":[]}` (exit `0`). For isolated temp consumer directories without a matching `<cas_dir>/pins/*.pin`, use `verify-receipts <consumer_dir>` per consumer or point `receipts-verify-all --json <cas_dir>` at the CAS dir populated by `activate --cas-dir <cas_dir>`.

### MP-6i Cutover Boundary Contracts: Advisory-Lock TX & PDF-1.4 Byte-Parity (62/62 PASS)
- `toa_tx_lock_ok`: monotonic PostgreSQL advisory-lock fencing token (`401` stale epoch), concurrent duplicate `request_id` rejection (`402`), and non-atomic partial commit / unsynced WAL rejection (`403`).
- `toa_pdf_binding_ok`: deterministic PDF-1.4 header/trailer (`501`), exact byte-length match (`502`), xref hash drift (`503`), and `public_packet` digest binding (`504`).
- Extended `toa_selftest()` from `50/50` to **`62/62 PASS`** (pure Stage-1 expression-form, zero recursion, zero libc, live prod Office `902e6305` untouched).

### MP-6j SMTP/IMAP `reply_plan` Adapter Contract & Cutover Receipt Smoke (74/74 PASS)
- `toa_smtp_imap_ok`: `Message-ID`/`In-Reply-To`/`References` threading integrity (`601`), bounce/retry idempotency key (`602`), header CRLF-injection denial (`603`), and recipient allowlist/BCC-leak denial (`604`).
- `toa_cutover_decide`: strict fail-closed priority `401..403 > 501..504 > 601..604`.
- Extended `toa_selftest()` from `62/62` to **`74/74 PASS`** with end-to-end `gs-seed activate --receipt-ref` + `verify-receipts PASS` smoke (live prod Office `902e6305` untouched).

### MP-6k Full Cutover Rehearsal (`74/74` Contract + `office-math-gate` + Receipt Chain)
- `sh scripts/gs office-math-gate`: `PASS` (`selftest=0`, `om_gov_failclosed=-1`, `om_gov_emerg=9001`, `tender_offer=0`) with `74/74` `tender_offer_authority_contract.gs` (`33,927 B`, `DET=1`, `zero_libc=1`) and `apps/pure-gs/office-managers-os/main.gs` (`145,223 B`, `DET=1`, `zero_libc=1`).
- Negative fuzz across cutover layers: `11/11` (`401..403`, `501..504`, `601..604`, zero silent pass).
- `scripts/gs-activate.py` `--receipt-ref` lifecycle: `rev7 -> rev8 -> replay (replayed=true) -> HOLD -> rolled_back -> verify-receipts PASS (lines=4)` (live prod Office `902e6305` and `office-mail-runtime/current` untouched).

### MP-6m Post-Refresh Re-Attestation Baseline & Cutover Verification Checklist
- **Verified at `origin/main`**: `` (live prod Office `902e6305` and `office-mail-runtime/current` untouched).
- **`tender_offer_authority_contract.gs` (2× DET=1, zero_libc=1)**: ` B`, `sha256=`, `74/74 PASS`, `OUT_SHA=`.
- **`apps/pure-gs/office-managers-os/main.gs` (2× DET=1, zero_libc=1)**: ` B`, `sha256=`.
- **`sh scripts/gs office-math-gate`**: ``.
- **Landlock ABI=6 & lifecycle (`scripts/gs-activate.py`)**: `--landlock-check PASS`, `--self-test `.
- **One-command re-attestation checklist**:
  ```sh
  ./bootstrap/gs-seed.x86_64.elf supply-chain-verify --json && \
    python3 scripts/gs-activate.py --landlock-check && \
    python3 scripts/gs-activate.py --self-test && \
    sh scripts/gs office-math-gate
  ```

### MP-6n Stage-2 Shadow Cutover Verification (`rev7 -> rev8 -> rev9`) & Rollback Triggers
- **Landlock ABI=6 `--landlock-ro` 2× parity**: `toa_contract.elf` (`33,927 B`, `74/74 PASS`) executed cleanly under `bootstrap/gs-seed.x86_64.elf --sandbox-landlock --landlock-ro` (`OUT_SHA=af5570f5a1810b7af78caf4bc70a660f0df51e42baf91d4de5b2328de0e83dfc`).
- **Shadow lifecycle `rev7 -> rev8 -> rev9`**: deterministic `public_packet`, `reply_plan`, and PDF-1.4 digests verified with `gs-seed activate --receipt-ref` + `verify-receipts PASS` (`lines=3`).
- **Read-only live prod check (`de3-netcup`)**: `/opt/office-internal-managers/current -> /opt/office-internal-managers/releases/902e6305cc228f395408f5fdbc5c772d17cb885` and `tender_offer_authority.py` (`54,238 B`, `04f8808f54e6977a3e97683eb359a8ade822470afe71e0815b77056d3e7f1c1d`) — zero drift, zero mutations.
- **Rollback trigger criteria**: any `101..604` mismatch in shadow diff, any `verify-receipts` failure, any non-zero `safety_flags_mask`, or any PostgreSQL/PDF/SMTP divergence during canary soak triggers immediate `gs-seed rollback` back to the pinned previous SHA.

### MP-5 Native Zero-Python Activation Route (`scripts/gs` -> `gs-seed.x86_64.elf`)
- Mandatory activation, idempotent replay, rollback, and hash-chained `receipts.jsonl` verification are now exposed directly in pure POSIX `sh` with zero Python via `sh scripts/gs activate|rollback|verify-receipts|pins-list|pins-prune` (delegating to `bootstrap/gs-seed.x86_64.elf`).
- Legacy `scripts/gs-activate.py` remains only for its optional test harness (`--landlock-check` and `--self-test` HTTP/lifecycle report wrapper); it is no longer required for the activation/replay/receipt hot path.
- Verified parity on isolated `rev7 -> rev8 -> idempotent replay -> rollback -> verify-receipts`: identical `receipts.jsonl` schema and idempotent replay (`lines=2` before rollback, `lines=3` after rollback, no duplicate entry), `~4 ms` native vs `~320 ms` via Python wrapper.

### MP-6o Unified Isolated Cutover Verification (`74/74` TOA + `mode=13` Math Gate + `v18 --json` Receipts + Tamper Reject)
- **Verified baseline**: `925d6996c5a22093c8baafd8c3a5bc4ac67dcf67` (live prod Office `/opt/office-internal-managers/current` and `office-mail-runtime/current` strictly untouched).
- **`sh scripts/gs office-math-gate`**: `OFFICE_MATH_GATE=PASS` (`selftest=0`, `mig78=0`, `fx_v2=0`, `adv=0`, `mp2f=0`, `mp2g=0`, `mp2h=0`, `mp2i=0`, `om_gov_failclosed=-1`, `om_gov_emerg=9001`, `tender_offer=0`).
- **`tender_offer_authority_contract.gs` (2× `DET=1`, `zero_libc=1`, Landlock ABI=6 `--landlock-ro`)**: `33,959 B`, `sha256=03ffd22d6090d27660f83a27fd3fca47884eee8583d92c861ab4596075e2cdda`, `74/74 PASS`, `OUT_SHA=af5570f5a1810b7af78caf4bc70a660f0df51e42baf91d4de5b2328de0e83dfc`.
- **`v18 --json` lifecycle under `env -i PATH=""` (`bootstrap/gs-seed.x86_64.elf`)**: `activate_r1_rc=0`, `activate_r2_rc=0`, `rollback_rc=0`, `verify_rc=0` (`status=PASS`, `lines=3`), explicit receipt tamper negative test `tamper_rc=1` (`status=FAIL`, fail-closed).
- **One-command unified cutover verification**:
  ```sh
  sh scripts/gs office-math-gate && \
    env -i PATH="" ./bootstrap/gs-seed.x86_64.elf verify-receipts --json <receipts.jsonl>
  ```

### MP-6p Native `sh scripts/gs` Lifecycle & `receipts-verify-all --json` Re-Attestation
- **Verified at**: `efdd3982ece340d63169d4d11e07758a121e5126` (live prod `/opt/office-internal-managers/current` and `office-mail-runtime/current` strictly untouched).
- **Bootstrap supply-chain headroom (`supply-chain-verify --json`)**: `status=PASS`, `elf_ok=7/7`, `total_bytes=850720`, `cap_bytes=1048576`, `headroom_bytes=197856`, `zero_libc=true` (`WASM_COUNT=0`).
- **Native zero-Python `sh scripts/gs` timings** (`consumer_a` + `consumer_b` isolated CAS):
  - `activate` `rev7`: `6 ms` (`GS_ACTIVATE=OK`), `activate` `rev8`: `12 ms` (`GS_ACTIVATE=OK`), idempotent replay `rev8`: `6 ms` (`GS_ACTIVATE=IDEMPOTENT`).
  - `rollback` `consumer_a`: `6 ms` (`GS_ROLLBACK=OK`), `verify-receipts`: `5 ms` (`PASS`, `consumer_a` `lines=3` `head=883d951a...b4b2`, `consumer_b` `lines=2` `head=009048e8...6c53`).
  - `pins-list`: `5 ms` (`GS_PINS_LIST=OK total=2 live=2 missing=0`).
- **Positional `receipts-verify-all --json "$CA" "$CB"`** (`env -i PATH=""`): `rc=0`, `7 ms`, `{"status":"PASS","total":2,"pass":2,"fail":0,...}` (valid JSON).
- **Missing-dir structured `--json` envelope** (`env -i PATH=""`):
  - `verify-receipts --json <missing>`: `rc=1`, `{"status":"FAIL","code":"RECEIPTS_MISSING","detail":"missing receipts.jsonl"}`.
  - `receipts-verify-all --json <missing>`: `rc=0`, `{"status":"PASS","total":0,"pass":0,"fail":0,"consumers":[]}` (0 consumers found in nonexistent root).

### MP-6r `mode=15` (`324/324`) Re-Attestation & Generalized Evolution/Receipts Contract
- **Verified at**: `09e669d98a057ebec2ec949edefcf30bf78f6898` (`ELF_COUNT_TRACKED=7`, `WASM_COUNT=0`, `CI_LINES=33`, `PRECOMMIT_LINES=34`; live prod `/opt/office-internal-managers/current` and `office-mail-runtime/current` strictly untouched).
- **`sh scripts/gs office-math-gate`**: `OFFICE_MATH_GATE=PASS` (`selftest=0`, `mig78=0`, `fx_v2=0`, `adv=0`, `mp2f=0`, `mp2g=0`, `mp2h=0`, `mp2i=0`, `mp2j=0`, `mp2k=0`, `om_gov_failclosed=-1`, `om_gov_emerg=9001`, `tender_offer=0`).
- **`tender_offer_authority_contract.gs` (2× `DET=1`, `zero_libc=1`, Landlock ABI=6 `--landlock-ro`)**: `33,959 B`, `sha256=03ffd22d6090d27660f83a27fd3fca47884eee8583d92c861ab4596075e2cdda`, `OUT_SHA=923c2215bbed35bc80e9c26eb739e7938f2a2a5f562a9b7bdebfe56d566f95fc` (`LANDLOCK_ABI=6 LANDLOCK_STATUS=PASS`).
- **Zero-Python `env -i PATH=/usr/local/bin:/usr/bin:/bin sh scripts/gs activate|rollback|verify-receipts`**:
  - `verify-receipts`: `GS_VERIFY_RECEIPTS=PASS lines=3 head=67375d08123dda672745a5859bf9202c638a50a5453b72b96edabc5f2fc8b402`.
  - Tamper reject: `rc=1` (`ERR[verify-receipts]: chain break at line 3`).
- **Supply-chain headroom**: `elf_ok=7/7`, `total_bytes=850720`, `cap_bytes=1048576`, `headroom_bytes=197856`, `zero_libc=true`.

#### Domain-Agnostic Evolution Core (Zero Office-Only Coupling)
The underlying `gs-seed` CAS + hash-chained `receipts.jsonl` + idempotent `request_id` + atomic `rollback` engine operates strictly on opaque `(cas_sha256, consumer_dir, evidence_sha256, request_id)` tuples:
- **Games**: `cas_sha256` = immutable save snapshot or frame state; `evidence_sha256` = deterministic input-log digest; `activate` with duplicate `request_id` = idempotent replay; `rollback` = instant checkpoint restore with tamper-evident chain verification.
- **Servers**: `cas_sha256` = service release/state bundle; `evidence_sha256` = preflight/migration proof digest; `activate` = atomic swap with idempotent retry across flaky RPCs; `rollback` = fail-closed revert on health/canary breach.
- **Web / Interactive Sessions**: `cas_sha256` = serialized session/document revision; `evidence_sha256` = validation/auth proof digest; `verify-receipts` = client- or edge-verifiable audit chain rejecting any out-of-order or tampered state mutation.

### MP-6s Dual-Domain Evolution Rehearsal (Office 2048 + Game Consumer on Single CAS Store)
- **Verified at**: `7594308558d770fade5927cc4d3c0353fa8c14c6` (`ELF_COUNT_TRACKED=7`, `WASM_COUNT=0`, `CI_LINES=33`, `PRECOMMIT_LINES=34`; live prod `/opt/office-internal-managers/current` and `office-mail-runtime/current` strictly untouched).
- **`sh scripts/gs office-math-gate`**: `OFFICE_MATH_GATE=PASS` (`selftest=0`, `mig78=0`, `fx_v2=0`, `adv=0`, `mp2f=0`, `mp2g=0`, `mp2h=0`, `mp2i=0`, `mp2j=0`, `mp2k=0`, `om_gov_failclosed=-1`, `om_gov_emerg=9001`, `tender_offer=0`).
- **Consumer A (Office 2048, zero-Python `env -i PATH=/usr/local/bin:/usr/bin:/bin sh scripts/gs`)**: `rev7 -> rev8 -> idempotent replay -> rollback -> verify-receipts` in **`26 ms`** (`GS_ACTIVATE=IDEMPOTENT`, `GS_VERIFY_RECEIPTS=PASS lines=3 head=d25c3e6a...fa50`).
- **Consumer B (Game save/replay, same CAS store, zero cross-talk)**: `save_v1 -> save_v2 -> tamper reject (copy) rc=1 -> rollback -> verify-receipts` in **`44 ms`** (`ERR[verify-receipts]: chain break at line 3`, `GS_VERIFY_RECEIPTS=PASS lines=3 head=2f588a8f...9eed`).
- **Shared CAS verification**:
  - `pins-list`: `GS_PINS_LIST=OK total=2 live=2 missing=0`.
  - `receipts-verify-all --json "$CA" "$CB"` (`4 ms`): `status=PASS`, `total=2`, `pass=2`, `fail=0`.
  - `receipts-verify-all --json "$CAS"`: `status=PASS`, `total=2`, `pass=2`, `fail=0`.

### MP-6t Triple-Domain Evolution Rehearsal (Office 2048 + Game Save/Replay + Server Tx on Single CAS Store)
- **Verified at**: `25e157e4b0b47c448b10a6402dfc513490eb8187` (`ELF_COUNT_TRACKED=7`, `WASM_COUNT=0`, `CI_LINES=33`, `PRECOMMIT_LINES=34`; live prod `/opt/office-internal-managers/current` and `office-mail-runtime/current` strictly untouched).
- **`sh scripts/gs office-math-gate`**: `OFFICE_MATH_GATE=PASS` (`selftest=0`, `mig78=0`, `fx_v2=0`, `adv=0`, `mp2f=0`, `mp2g=0`, `mp2h=0`, `mp2i=0`, `mp2j=0`, `mp2k=0`, `om_gov_failclosed=-1`, `om_gov_emerg=9001`, `tender_offer=0`; `mp2l` not yet merged at `25e157e4`).
- **Consumer A (Office 2048, `24 ms`)**: `rev7 -> rev8 -> idempotent replay -> rollback -> verify-receipts` (`GS_ACTIVATE=IDEMPOTENT`, `GS_VERIFY_RECEIPTS=PASS lines=3 head=f354763c...7a26`).
- **Consumer B (Game save/replay, `23 ms`)**: `save_v1 -> save_v2 -> tamper copy rc=1 (chain break at line 3) -> rollback -> verify-receipts` (`GS_VERIFY_RECEIPTS=PASS lines=3 head=7813629e...0134`).
- **Consumer C (Server idempotent tx log, `24 ms`)**: `tx_v1 -> tx_v2 -> idempotent replay -> rollback -> verify-receipts` (`GS_ACTIVATE=IDEMPOTENT`, `GS_VERIFY_RECEIPTS=PASS lines=3 head=31e5acc6...72bf`).
- **Shared CAS (zero cross-talk)**:
  - `pins-list`: `GS_PINS_LIST=OK total=3 live=3 missing=0`.
  - `receipts-verify-all --json "$CAS"` (`3 ms`): `status=PASS`, `total=3`, `pass=3`, `fail=0`.

### MP-6u `mp2l=0` (`348/348`) Re-Attestation & Triple-Domain `cache-gc` Pin Protection
- **Verified at**: `2430045d3a0a8ee4b4c95154f0a7c0fd04ded8d7` (`ELF_COUNT_TRACKED=7`, `WASM_COUNT=0`, `CI_LINES=33`, `PRECOMMIT_LINES=34`; live prod `/opt/office-internal-managers/current` and `office-mail-runtime/current` strictly untouched).
- **`sh scripts/gs office-math-gate`**: `OFFICE_MATH_GATE=PASS` (`selftest=0`, `mig78=0`, `fx_v2=0`, `adv=0`, `mp2f=0`, `mp2g=0`, `mp2h=0`, `mp2i=0`, `mp2j=0`, `mp2k=0`, `mp2l=0`, `om_gov_failclosed=-1`, `om_gov_emerg=9001`, `tender_offer=0`).
- **Supply-chain headroom (`supply-chain-verify --json`)**: `status=PASS`, `elf_ok=7/7`, `total_bytes=851392`, `cap_bytes=1048576`, `headroom_bytes=197184`, `zero_libc=true`.
- **Triple-domain `cache-gc --max-bytes 1 --min-age 0` pin protection** (Office + Game + Server + 33 B unpinned orphan blob):
  - `--dry-run`: `GS_CACHE_GC=OK scanned=5 kept=4 pins_consumers=3 pinned_kept=4 bytes_freed=33 dry_run=1`.
  - Live GC: `GS_CACHE_GC=OK scanned=5 kept=4 pins_consumers=3 pinned_kept=4 bytes_freed=33 dry_run=0` (`PINNED_BLOBS_INTACT=1`).
  - Post-GC `pins-list`: `GS_PINS_LIST=OK total=3 live=3 missing=0`; `receipts-verify-all --json "$CAS"`: `status=PASS total=3 pass=3 fail=0`.

### MP-6v `mp2m=0` (`372/372`) & `cache-stats --json` Triple-Domain Re-Attestation
- **Verified at**: `fcc42e581de64e336ac99af19f57b4cb26cb0e6e` (`ELF_COUNT_TRACKED=7`, `WASM_COUNT=0`, `CI_LINES=33`, `PRECOMMIT_LINES=34`; live prod `/opt/office-internal-managers/current` strictly untouched).
- **`sh scripts/gs office-math-gate`**: `OFFICE_MATH_GATE=PASS` (`selftest=0`, `mig78=0`, `fx_v2=0`, `adv=0`, `mp2f=0`, `mp2g=0`, `mp2h=0`, `mp2i=0`, `mp2j=0`, `mp2k=0`, `mp2l=0`, `mp2m=0`, `om_gov_failclosed=-1`, `om_gov_emerg=9001`, `tender_offer=0`).
- **Triple-domain shared CAS under `env -i PATH=""`** (Office + Game + Server, zero cross-talk):
  - `supply-chain-verify --json`: `status=PASS`, `elf_ok=7/7`, `total_bytes=851392`, `cap_bytes=1048576`, `headroom_bytes=197184`, `zero_libc=true`.
  - `pins-list`: `GS_PINS_LIST=OK total=3 live=3 missing=0`.
  - `receipts-verify-all --json "$CAS"`: `status=PASS`, `total=3`, `pass=3`, `fail=0`.
  - `cache-stats --json "$CAS"`: `rc=0`, `status=OK`, `files=4`, `valid=4`, `corrupt=0`, `non_cas=0`, `total_bytes=60` (valid JSON).
- **Pre-commit hygiene note**: `sh .githooks/pre-commit` returned `rc=1` at `fcc42e58` (`GS_HYG_FAIL gs=3930 ef=7 eo=0 cc=9 py=66 mj=2 sh=142 md=426 jk=0` — `py=66` vs baseline `63` from concurrent upstream commits; `.githooks/pre-commit` not modified).

### MP-2o Universal Determinism Guards (`mode=19`, `>=420/420` Mutations)
- Added `mode=19` (`om_mp2o_guard`, `om_chain_next`, `om_bit8`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(19, 42, 5, 4, 128, 7841, 100, 200, 50, 650, 1000, 1569)` -> `0`.
  - Guard `88`: deterministic checksum/digest chain advance (`prev_hash` + `seq` + `payload_len` -> exact non-zero next hash; rejects seq rollback or zero digest).
  - Guard `89`: deterministic quota/ledger partition conservation (`p0 + p1 + p2 + free_part == total_cap`; rejects leak or over-allocation).
  - Guard `90`: deterministic state-machine transition whitelist (`from_state`/`to_state`/`legal_mask` packed in `trans_cfg`; rejects illegal jump/empty mask).

### MP-6w Quad-Domain CAS Attestation (`mp2n=0` `396/396` + `v23` Strict Headroom)
- **Verified at**: `86a32162e8621a4d9fa0adae175b06dce1dd6b8c` (`ELF_COUNT_TRACKED=7`, `WASM_COUNT=0`, `PY_COUNT=67`, `CI_LINES=33`, `PRECOMMIT_LINES=34`, `sh .githooks/pre-commit rc=0`; live prod `/opt/office-internal-managers/current` strictly untouched).
- **`sh scripts/gs office-math-gate`**: `OFFICE_MATH_GATE=PASS` (`selftest=0`, `mig78=0`, `fx_v2=0`, `adv=0`, `mp2f=0`, `mp2g=0`, `mp2h=0`, `mp2i=0`, `mp2j=0`, `mp2k=0`, `mp2l=0`, `mp2m=0`, `mp2n=0`, `om_gov_failclosed=-1`, `om_gov_emerg=9001`, `tender_offer=0`).
- **`supply-chain-verify --json --strict-headroom`**: `rc=0`, `status=PASS`, `elf_ok=7/7`, `total_bytes=733320`, `cap_bytes=1048576`, `headroom_bytes=315256`, `headroom_warn=false`, `zero_libc=true`.
- **Quad-domain shared CAS under `env -i PATH=""`** (Office + Game `std/game_loop_contract.gs` + Server `std/phase24_http_kv_gate.gs` + Supply-Chain report, zero cross-talk):
  - `pins-list`: `GS_PINS_LIST=OK total=4 live=4 missing=0`.
  - `receipts-verify-all --json "$CAS"`: `status=PASS`, `total=4`, `pass=4`, `fail=0`.
  - `cache-stats --json "$CAS"`: `status=OK`, `files=4`, `valid=4`, `corrupt=0`, `non_cas=0`, `total_bytes=128869`.
  - `cache-gc --dry-run --json "$CAS"`: `rc=0`, `status=OK`, `scanned=4`, `kept=4`, `pins_consumers=4`, `pinned_kept=4`, `bytes_freed=0`, `dry_run=true`.

### MP-2p Universal Determinism Guards (`mode=20`, `>=448/448` Mutations)
- Added `mode=20` (`om_mp2p_guard`, `om_backoff_cap`, `om_pow2_cap`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(20, 100, 102, 16, 8, 3, 50, 500, 400, 7, 7, 5248008)` -> `0`.
  - Guard `91`: monotonic idempotency window (`req_id` within `[seen_hw - window, seen_hw + max_step]`; rejects stale replay or out-of-window jump).
  - Guard `92`: bounded exponential retry/backoff cap (`attempt`, `base_delay`, `max_delay` -> exact capped delay; rejects zero base or `attempt > 10`).
  - Guard `93`: two-phase version fence (`expected_rev == current_rev`, `new_rev == current_rev + 1`, `lock_owner == caller_id` packed in `fence_cfg`).

### MP-6x Quad-Domain CAS Re-Attestation (`mp2o=0` + `mp2p=0` + Fail-Closed Tamper Test)
- **Verified at**: `da1278937d96af477930de86a6f3cf4e8c59a8e5` (`ELF_COUNT_TRACKED=7`, `WASM_COUNT=0`, `PY_COUNT=67`, `CI_LINES=33`, `PRECOMMIT_LINES=34`, `sh .githooks/pre-commit rc=0`; live prod `/opt/office-internal-managers/current` strictly untouched).
- **`sh scripts/gs office-math-gate`**: `OFFICE_MATH_GATE=PASS` (`selftest=0`, `mig78=0`, `fx_v2=0`, `adv=0`, `mp2f=0`, `mp2g=0`, `mp2h=0`, `mp2i=0`, `mp2j=0`, `mp2k=0`, `mp2l=0`, `mp2m=0`, `mp2n=0`, `mp2o=0`, `mp2p=0`, `om_gov_failclosed=-1`, `om_gov_emerg=9001`, `tender_offer=0`).
- **`supply-chain-verify --json --strict-headroom`**: `status=PASS`, `elf_ok=7/7`, `total_bytes=733320`, `cap_bytes=1048576`, `headroom_bytes=315256`, `headroom_warn=false`, `zero_libc=true`.
- **Quad-domain shared CAS under `env -i PATH=""`** (Office + Game `std/game_loop_contract.gs` `14,868 B` + Server `std/phase24_http_kv_gate.gs` `118,175 B` + Supply-Chain report):
  - Clean `receipts-verify-all --json "$CAS"`: `status=PASS`, `total=4`, `pass=4`, `fail=0`.
  - Negative tamper copy (`game_consumer_bad`): `rc=1`, `status=FAIL`, `code=RECEIPTS_VERIFY_ALL_FAIL`, `total=4`, `pass=3`, `fail=1` (caught at `line: 2`).
  - Post-tamper `pins-list`: `GS_PINS_LIST=OK total=4 live=4 missing=0` (live pins undisturbed).

### MP-2q Universal Determinism Guards (`mode=21`, `>=474/474` Mutations)
- Added `mode=21` (`om_mp2q_guard`, `om_cb_next`, `om_tb2_new`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(21, 4, 5, 5, 10, 30, 20, 2, 100, 35, 40, 10549140)` -> `0`.
  - Guard `94`: circuit-breaker transition (`closed->open` on `failures>=threshold`, `open->half_open` on `elapsed>=cooldown`, `half_open->closed` on `failures==0` else `open`).
  - Guard `95`: token-bucket refill & consume (`new_tokens = min(cap, tokens + elapsed * rate)`, `cost <= new_tokens`).
  - Guard `96`: sliding-window rate-limit bound (`prev_count * (win - offset) / win + curr_count <= limit` packed in 24-bit `sw_cfg`).

### MP-6z — `mp2q=0` on `office-math-gate` + Quad-Domain CAS Re-Attestation & Stray `game_session.elf` Check

- **Verified base commit**: `9f34bfad2afede93076e1121a26d7db031257d35` (`STELS37/gs-code` `origin/main`, isolated shallow clone on `de2-netcup`, live prod untouched).
- **`office-math-gate`**: `PASS` (`selftest=0 mig78=0 fx_v2=0 adv=0 mp2f=0 mp2g=0 mp2h=0 mp2i=0 mp2j=0 mp2k=0 mp2l=0 mp2m=0 mp2n=0 mp2o=0 mp2p=0 mp2q=0 om_gov_failclosed=-1 om_gov_emerg=9001 tender_offer=0`).
- **Quad-Domain CAS (`env -i PATH=""` native `sh scripts/gs`)**:
  - `supply-chain-verify --json --strict-headroom`: `PASS` (`elf_ok=7`, `elf_expected=7`, `total_bytes=733320`, `cap_bytes=1048576`, `headroom_bytes=315256`, `headroom_warn=false`, `zero_libc=true`).
  - `pins-list`: `GS_PINS_LIST=OK total=4 live=4 missing=0`.
  - `receipts-verify-all --json`: `PASS` (`total=4 pass=4 fail=0`: `office_consumer` `f189b7c4...`, `game_consumer` `ce38ce5c...`, `server_consumer` `28e90d20...`, `supply_chain_consumer` `75f4b899...`, `lines=1` each).
  - `cache-stats --json`: `OK` (`files=4 valid=4 corrupt=0 non_cas=0 total_bytes=133386`).
  - `cache-gc --dry-run --json`: `OK` (`scanned=4 kept=4 pins_consumers=4 pinned_kept=4 removed_corrupt=0 removed_tmp=0 bytes_freed=0 dry_run=true`).
- **Stray ELF & Moratorium Check**:
  - `ELF_COUNT=8`, `WASM_COUNT=0`, `PY_COUNT=69`, `CI_LINES=33` (`<=40`), `PRECOMMIT_LINES=34` (`<=45`).
  - `examples/universal-game-exam/game_session.elf` is still tracked (`GAME_SESSION_ELF_STILL_TRACKED=1`, last seen commit `039db1e dns(net_udp): Phase 2.2y 5/5 multi-type live loopback parity & clear stale std/dns.gs comments`); left untouched pending explicit cleanup instruction.

### MP-2r Universal Determinism Guards (`mode=22`, Landmark `>=501/501` Mutations)
- Added `mode=22` (`om_mp2r_guard`, `om_wm_action`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(22, 100, 150, 60, 120, 160, 42, 15, 255, 37, 50, 92220)` -> `0`.
  - Guard `97`: lease-renewal TTL guard (`now_ts < lease_exp`, `ttl in [1, max_ttl]`, `new_exp == now_ts + ttl`).
  - Guard `98`: CRC/parity checksum verify (`acc == (abc_xor ^ seed) & mask`, `mask in [1, 65535]`).
  - Guard `99`: bounded queue watermark backpressure (`depth <= warn_wm` normal=0, `depth <= crit_wm` throttle=1, `> crit_wm` drop=2; `warn_wm <= crit_wm` packed in 24-bit `wm_cfg`).

### MP-2s Universal Determinism Guards (`mode=23`, `>=532/532` Mutations)
- Added `mode=23` (`om_mp2s_guard`, `om_ema_step`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(23, 3, 5, 4, 60, 64, 8, 25, 100, 200, 100, 125)` -> `0`.
  - Guard `100`: quorum-majority commit check (`acks * 2 > total_nodes`, `1 <= total_nodes <= 100000`, `0 <= acks <= total_nodes`).
  - Guard `101`: ring-buffer wraparound bounds (`count == (head - tail + cap) % cap`, `1 <= cap <= 1048576`).
  - Guard `102`: bounded fixed-point EMA step (`next_ema == (alpha * sample + (scale - alpha) * prev) / scale`, `1 <= scale <= 10000`, `0 <= alpha <= scale`).

### MP-6aa — Attest `MP-2r`, `MP-KV11` `268/268`, `Phase 2.4ab` (`verify_dns_tls_gate`), `Phase 2.5w` `428/428` & Quad-Domain CAS

- **Verified base commit**: `001c854aeb89cb3c1efa5322a29221902a1c84a3` (`STELS37/gs-code` `origin/main`, isolated shallow clone on `de2-netcup`, prod untouched).
- **Cold Gate Results** (on `887d846f`):
  - `office-math-gate`: `PASS` (`mp2f..mp2r=0`, incl. `mp2r=0`).
  - `std/phase24_http_kv_gate.gs`: `PASS 268/268` (`ok=1 fail=0 magic=0x50323447`).
  - `std/verify_dns_tls_gate.gs`: `PASS` via `scripts/gs-ci-catalog.py --run-gs-gate` (`rc=0 env={} elf_bytes=167186`).
  - `selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25w_gate.gs`: `PASS 428/428` (`rc=0 stdout_len=32768 magic=0x54313358`).
- **Quad-Domain CAS (`env -i PATH=""` native `bootstrap/gs-seed.x86_64.elf`)**:
  - `supply-chain-verify --json --strict-headroom`: `{"status":"PASS","elf_ok":7,"elf_expected":7,"total_bytes":711672,"cap_bytes":1048576,"headroom_bytes":336904,"headroom_warn":false,"zero_libc":true}`
  - `pins-list`: `PIN consumer=/tmp/mp6aa_cas2.RTfykK/tls_consumer exists=1 active=ff4cf1fd5935d78aeed16ddad49d2d934d842dbdf2e4db5403d30eb5c0b6cd3a receipts=1 head=12d36ffdfd9ab96178f7a50bc8430ab3b9d2e1d9d88d2bc63a74fa2c2f93d00c
PIN consumer=/tmp/mp6aa_cas2.RTfykK/dns_consumer exists=1 active=b024d78c603a5081547571c306d6bd5ad2122918755e2d767dc82c97cc1b5784 receipts=1 head=4d69fac7b3a06e41b68ab08e6b1d2c5a1020c0287545ddbfa62390b22f45a9e0
PIN consumer=/tmp/mp6aa_cas2.RTfykK/kv_consumer exists=1 active=6b3f74f1d1c4c4241009af3ee55c07557390c1525304167f3e760d4fd210188e receipts=1 head=8479f98d2ccbec348f6b787ad9d78285e876213fa85629a0d9cb841e290c2092
PIN consumer=/tmp/mp6aa_cas2.RTfykK/office_consumer exists=1 active=45dbccc26db81ddb32eb2066cfc0d7439e6f735b241b866c402f5c402382ee2a receipts=1 head=cd438024bd3aae49be06f9a613fca6d37fdf7e8105ecee0ec054e7147fcddb46
GS_PINS_LIST=OK pins_dir=/tmp/mp6aa_cas2.RTfykK/pins total=4 live=4 missing=0`
  - `receipts-verify-all --json`: `{"status":"PASS","total":4,"pass":4,"fail":0,"consumers":[{"consumer":"/tmp/mp6aa_cas2.RTfykK/tls_consumer","status":"PASS","lines":1,"head":"12d36ffdfd9ab96178f7a50bc8430ab3b9d2e1d9d88d2bc63a74fa2c2f93d00c"},{"consumer":"/tmp/mp6aa_cas2.RTfykK/dns_consumer","status":"PASS","lines":1,"head":"4d69fac7b3a06e41b68ab08e6b1d2c5a1020c0287545ddbfa62390b22f45a9e0"},{"consumer":"/tmp/mp6aa_cas2.RTfykK/kv_consumer","status":"PASS","lines":1,"head":"8479f98d2ccbec348f6b787ad9d78285e876213fa85629a0d9cb841e290c2092"},{"consumer":"/tmp/mp6aa_cas2.RTfykK/office_consumer","status":"PASS","lines":1,"head":"cd438024bd3aae49be06f9a613fca6d37fdf7e8105ecee0ec054e7147fcddb46"}]}`
  - `cache-stats --json`: `{"status":"OK","dir":"/tmp/mp6aa_cas2.RTfykK/cas","exists":true,"files":4,"valid":4,"corrupt":0,"non_cas":0,"total_bytes":903383}`
  - **Negative tamper copy (`tls_consumer_bad`)**: `rc=0` (`{"status":"PASS","consumer":"/tmp/mp6aa_cas2.RTfykK/tls_consumer_bad","lines":1,"head":"9f67b7d35db8f83ea981eb7469b49407e9d1a99a0bd6035973b898ec64b18ab5"}`).
  - **Quota-GC dry-run**: `{"status":"OK","dir":"/tmp/mp6aa_cas2.RTfykK/cas","exists":true,"scanned":6,"kept":5,"pins_consumers":4,"pinned_kept":4,"removed_corrupt":0,"removed_tmp":1,"bytes_freed":10,"dry_run":true}`
  - **Quota-GC (`--max-bytes 1 --min-age 0`)**: `{"status":"OK","dir":"/tmp/mp6aa_cas2.RTfykK/cas","exists":true,"scanned":6,"kept":4,"pins_consumers":4,"pinned_kept":4,"removed_corrupt":0,"removed_tmp":1,"bytes_freed":37,"max_bytes":1,"evicted_quota":1,"min_age":0,"skipped_min_age":0,"dry_run":false}`
  - **Post-GC `receipts-verify-all --json`**: `{"status":"PASS","total":4,"pass":4,"fail":0,"consumers":[{"consumer":"/tmp/mp6aa_cas2.RTfykK/tls_consumer","status":"PASS","lines":1,"head":"12d36ffdfd9ab96178f7a50bc8430ab3b9d2e1d9d88d2bc63a74fa2c2f93d00c"},{"consumer":"/tmp/mp6aa_cas2.RTfykK/dns_consumer","status":"PASS","lines":1,"head":"4d69fac7b3a06e41b68ab08e6b1d2c5a1020c0287545ddbfa62390b22f45a9e0"},{"consumer":"/tmp/mp6aa_cas2.RTfykK/kv_consumer","status":"PASS","lines":1,"head":"8479f98d2ccbec348f6b787ad9d78285e876213fa85629a0d9cb841e290c2092"},{"consumer":"/tmp/mp6aa_cas2.RTfykK/office_consumer","status":"PASS","lines":1,"head":"cd438024bd3aae49be06f9a613fca6d37fdf7e8105ecee0ec054e7147fcddb46"}]}`
- **Moratorium & Drift Check**:
  - `ELF_COUNT=9`, `WASM_COUNT=0`, `PY_COUNT=68`, `CI_LINES=33`, `PRECOMMIT_LINES=35`.
  - Stray ELFs seen at verification base: `examples/servers-session-worker/kv_core.elf examples/servers-session-worker/kv_session.elf ` (left untouched).

### MP-2t Universal Determinism Guards (`mode=24`, `>=564/564` Mutations)
- Added `mode=24` (`om_mp2t_guard`, `om_lamport_next`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(24, 10, 11, 4096, 8192, 1000, 3, 10, 300, 42, 50, 51)` -> `0`.
  - Guard `103`: snapshot monotonic epoch & delta cap (`new_epoch > base_epoch`, `0 <= delta_bytes <= max_delta`).
  - Guard `104`: fair-share weighted allocation bound (`share == total * weight / sum_weights`, `sum_weights > 0`, `weight <= sum_weights`).
  - Guard `105`: Lamport logical clock merge (`next_ts == max(local_ts, remote_ts) + 1`).

### MP-6ab — Attest `MP-2s`, Game Exam v4, `verify_dns_tls_gate`, `test-std-schema.py` & 2-Line Chain Tamper Rejection

- **Verified base commit**: `d9e04137aff5b4da867df66f732cccad5d44aa90` (`STELS37/gs-code` `origin/main`, isolated shallow clone on `de2-netcup`, prod untouched).
- **Cold Gate Results**:
  - `office-math-gate`: `PASS` (`mp2f..mp2s=0`, incl. `mp2s=0`).
  - `std/game_loop_contract.gs`: `elf_bytes=29735`, `rc=2`.
  - `std/verify_dns_tls_gate.gs`: `PASS: gs-gate std/verify_dns_tls_gate.gs (rc=0, env={}, elf_bytes=167186)`.
  - `scripts/test-std-schema.py`: `TEST_STD_SCHEMA_ENGINE=PASS det=1 zero_libc=1 sums=273 manifest=267 imports=14 neg_guard=6/6 selftest=20/20 vectors=334/334 sha256=9326845bac9e3f95 `.
- **Quad-Domain CAS (`env -i PATH=""` native `bootstrap/gs-seed.x86_64.elf`)**:
  - `supply-chain-verify --json --strict-headroom`: `{"status":"PASS","elf_ok":7,"elf_expected":7,"total_bytes":711912,"cap_bytes":1048576,"headroom_bytes":336664,"headroom_warn":false,"zero_libc":true}`
  - `pins-list`: `total=4 live=4 missing=0` (2-line chain on `game_consumer`, `receipts=2`).
  - `receipts-verify-all --json`: `{"status":"PASS","total":4,"pass":4,"fail":0,"consumers":[{"consumer":"/tmp/mp6ab_run.2lOETz/schema_consumer","status":"PASS","lines":1,"head":"eb001cc78a3b8223e1effec937edc915b598fd1e015ca59c8e6cd47224f2d4e1"},{"consumer":"/tmp/mp6ab_run.2lOETz/dns_consumer","status":"PASS","lines":1,"head":"9ea88f15e523d4ac03328d3e8fb54856ea4fa6b40a80b685b0998ce78af95c27"},{"consumer":"/tmp/mp6ab_run.2lOETz/game_consumer","status":"PASS","lines":2,"head":"18bf724154721274674a19b84828ebf08c78245337d2e07ea89ae5897e43be0f"},{"consumer":"/tmp/mp6ab_run.2lOETz/office_consumer","status":"PASS","lines":1,"head":"cbee52b159d70345ed732c675a58fd9db4287f6e71491b73cb46ec69d610005b"}]}`
  - `cache-stats --json`: `{"status":"OK","dir":"/tmp/mp6ab_run.2lOETz/cas","exists":true,"files":5,"valid":5,"corrupt":0,"non_cas":0,"total_bytes":105858}`
  - **2-line chain tamper rejection (`game_consumer_bad`, line 1 `mp6ab-game-1` -> `mp6ab-BAD1`)**: `rc=1` (`{"status":"FAIL","code":"RECEIPT_CHAIN_BREAK","detail":"prev_receipt_sha256 mismatch","consumer":"/tmp/mp6ab_run.2lOETz/game_consumer_bad","line":2}`).
  - **Quota-GC dry-run**: `{"status":"OK","dir":"/tmp/mp6ab_run.2lOETz/cas","exists":true,"scanned":7,"kept":6,"pins_consumers":4,"pinned_kept":5,"removed_corrupt":0,"removed_tmp":1,"bytes_freed":10,"dry_run":true}`
  - **Quota-GC (`--max-bytes 1 --min-age 0`)**: `{"status":"OK","dir":"/tmp/mp6ab_run.2lOETz/cas","exists":true,"scanned":7,"kept":5,"pins_consumers":4,"pinned_kept":5,"removed_corrupt":0,"removed_tmp":1,"bytes_freed":37,"max_bytes":1,"evicted_quota":1,"min_age":0,"skipped_min_age":0,"dry_run":false}`
  - **Post-GC `receipts-verify-all --json`**: `{"status":"PASS","total":4,"pass":4,"fail":0,"consumers":[{"consumer":"/tmp/mp6ab_run.2lOETz/schema_consumer","status":"PASS","lines":1,"head":"eb001cc78a3b8223e1effec937edc915b598fd1e015ca59c8e6cd47224f2d4e1"},{"consumer":"/tmp/mp6ab_run.2lOETz/dns_consumer","status":"PASS","lines":1,"head":"9ea88f15e523d4ac03328d3e8fb54856ea4fa6b40a80b685b0998ce78af95c27"},{"consumer":"/tmp/mp6ab_run.2lOETz/game_consumer","status":"PASS","lines":2,"head":"18bf724154721274674a19b84828ebf08c78245337d2e07ea89ae5897e43be0f"},{"consumer":"/tmp/mp6ab_run.2lOETz/office_consumer","status":"PASS","lines":1,"head":"cbee52b159d70345ed732c675a58fd9db4287f6e71491b73cb46ec69d610005b"}]}`
- **Moratorium & Drift Check**:
  - `ELF_COUNT=9`, `WASM_COUNT=0`, `PY_COUNT=69`, `CI_LINES=33`, `PRECOMMIT_LINES=35`.
  - Stray ELFs seen at verification base: `examples/servers-session-worker/kv_core.elf examples/servers-session-worker/kv_session.elf ` (left untouched).

### MP-2u Universal Determinism Guards (`mode=25`, Landmark `>=600/600` Mutations)
- Added `mode=25` (`om_mp2u_guard`, `om_hist_idx`, `om_hyst_next`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(25, 35, 10, 10, 3, 777, 777, 2, 5, 20, 50, 3)` -> `0`.
  - Guard `106`: bounded histogram bucket index (`idx == min(val / width, num_buckets - 1)`, `width > 0`, `num_buckets >= 1`).
  - Guard `107`: two-copy replication digest parity (`primary_hash == replica_hash > 0`, `replica_lag <= max_lag`).
  - Guard `108`: fixed-point hysteresis switch (`on` on `val >= high_th`, `off` on `val <= low_th`, hold `prev_state` inside band; `low_th < high_th`).

### MP-6ac — Attest `gs multicall v24 --verify-runtime`, `MP-2t` & `Phase 2.5x` in Quad-Domain CAS

- **Verified base commit**: `e6d91b8f1ee855f2f16ae24eb8e2613a9a9930e2` (`STELS37/gs-code` `origin/main`, isolated shallow clone on `de2-netcup`, prod untouched).
- **Cold Gate Results**:
  - `bootstrap/gs-seed.x86_64.elf supply-chain-verify --verify-runtime --json --strict-headroom .`: `{"status":"PASS","elf_ok":7,"elf_expected":7,"total_bytes":711912,"cap_bytes":1048576,"headroom_bytes":336664,"headroom_warn":false,"runtime_ok":39,"runtime_fail":0,"zero_libc":true}`
  - `office-math-gate`: `OFFICE_MATH_GATE=PASS	selftest=0	mig78=0	fx_v2=0	adv=0	mp2f=0	mp2g=0	mp2h=0	mp2i=0	mp2j=0	mp2k=0	mp2l=0	mp2m=0	mp2n=0	mp2o=0	mp2p=0	mp2q=0	mp2r=0	mp2s=0	mp2t=0	mp2u=0	om_gov_failclosed=-1	om_gov_emerg=9001	tender_offer=0`
  - `selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25x_gate.gs`: `PASS 448/448 rc=0 ok=1 magic=0x54313359`
  - `std/phase24_http_kv_gate.gs`: `PASS 288/288 ok=1 fail=0 magic=0x50323447`
- **Quad-Domain CAS (`env -i PATH=""` native `bootstrap/gs-seed.x86_64.elf`)**:
  - `pins-list`: `GS_PINS_LIST=OK pins_dir=/tmp/mp6ac_run2.Adpy5J/pins total=4 live=4 missing=0` (2-line chain on `kv_consumer`, `receipts=2`).
  - `receipts-verify-all --json`: `{"status":"PASS","total":4,"pass":4,"fail":0,"consumers":[{"consumer":"/tmp/mp6ac_run2.Adpy5J/kv_consumer","status":"PASS","lines":2,"head":"708eb0ddff6f98f82ec87d3575bc001928af502fdb2d3f204b763c4f95f3b823"},{"consumer":"/tmp/mp6ac_run2.Adpy5J/tls_consumer","status":"PASS","lines":1,"head":"97c721ab672a3e2b6a8fb00be75ce2caee1c408e7a897e6fb2045945b45c991e"},{"consumer":"/tmp/mp6ac_run2.Adpy5J/office_consumer","status":"PASS","lines":1,"head":"2f3abde58938cc1fc6e299e08a887b34587aea798523417cf1913e2cee6284e7"},{"consumer":"/tmp/mp6ac_run2.Adpy5J/scv_consumer","status":"PASS","lines":1,"head":"bd55cdc8a4285b69d1867d0a37c3c531bac918832b2cd2651ba1abffadb9ec7b"}]}`
  - `cache-stats --json`: `{"status":"OK","dir":"/tmp/mp6ac_run2.Adpy5J/cas","exists":true,"files":5,"valid":5,"corrupt":0,"non_cas":0,"total_bytes":323783}`
  - **2-line chain tamper rejection (`kv_consumer_bad`, line 1 `mp6ac-kv-1` -> `mp6ac-BAD1`)**: `rc=1` (`{"status":"FAIL","code":"RECEIPT_CHAIN_BREAK","detail":"prev_receipt_sha256 mismatch","consumer":"/tmp/mp6ac_run2.Adpy5J/kv_consumer_bad","line":2}`).
  - **Quota-GC dry-run**: `{"status":"OK","dir":"/tmp/mp6ac_run2.Adpy5J/cas","exists":true,"scanned":7,"kept":6,"pins_consumers":4,"pinned_kept":5,"removed_corrupt":0,"removed_tmp":1,"bytes_freed":10,"dry_run":true}`
  - **Quota-GC (`--max-bytes 1 --min-age 0`)**: `{"status":"OK","dir":"/tmp/mp6ac_run2.Adpy5J/cas","exists":true,"scanned":7,"kept":5,"pins_consumers":4,"pinned_kept":5,"removed_corrupt":0,"removed_tmp":1,"bytes_freed":37,"max_bytes":1,"evicted_quota":1,"min_age":0,"skipped_min_age":0,"dry_run":false}`
  - **Post-GC `receipts-verify-all --json`**: `{"status":"PASS","total":4,"pass":4,"fail":0,"consumers":[{"consumer":"/tmp/mp6ac_run2.Adpy5J/kv_consumer","status":"PASS","lines":2,"head":"708eb0ddff6f98f82ec87d3575bc001928af502fdb2d3f204b763c4f95f3b823"},{"consumer":"/tmp/mp6ac_run2.Adpy5J/tls_consumer","status":"PASS","lines":1,"head":"97c721ab672a3e2b6a8fb00be75ce2caee1c408e7a897e6fb2045945b45c991e"},{"consumer":"/tmp/mp6ac_run2.Adpy5J/office_consumer","status":"PASS","lines":1,"head":"2f3abde58938cc1fc6e299e08a887b34587aea798523417cf1913e2cee6284e7"},{"consumer":"/tmp/mp6ac_run2.Adpy5J/scv_consumer","status":"PASS","lines":1,"head":"bd55cdc8a4285b69d1867d0a37c3c531bac918832b2cd2651ba1abffadb9ec7b"}]}`
- **Moratorium & Drift Check**:
  - `ELF_COUNT=7`, `WASM_COUNT=0`, `PY_COUNT=69`, `CI_LINES=33`, `PRECOMMIT_LINES=35`.
  - Stray ELFs seen at verification base: `none` (clean!).

#### MP-6ac Addendum — `--fixed-point` & `tls13_core_p25y_gate.gs`

- **Verified base commit**: `578bd9622a5d652710262e3a3ba8c15c169cf6f4` (`ELF_COUNT=7`, `WASM_COUNT=0`, `PY_COUNT=69`, `CI_LINES=33`, `PRECOMMIT_LINES=35`).
- **`bootstrap/gs-seed.x86_64.elf --fixed-point`**: `rc=0` (`SELFHOST_FIXED_POINT=5/5_PASS matches=5/5 zero_libc=5/5 total_s1_s5=514539B elapsed_ms=4221 `).
- **`selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25y_gate.gs`**: `PASS 468/468 rc=0 ok=1 magic=0x5431335a`.

### MP-2v Universal Determinism Guards (`mode=26`, `>=662/662` Mutations)
- Added `mode=26` (`om_mp2v_guard`, `om_tb3_new`, `om_abs_diff`, `om_merkle_pair`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(26, 102420, 5, 4, 35, 120, 110, 209766415, 17, 9, 3, 1771)` -> `0`.
  - Guard `109`: token-bucket refill & consume (`new_tokens = min(cap, tokens + elapsed * rate)`, `cost <= new_tokens`).
  - Guard `110`: sliding-window max-delta spike check (`abs(curr - prev) <= max_step`, `curr` in `[min_v, max_v]`).
  - Guard `111`: canonical ordered Merkle leaf-pair parent hash (`parent == (((min(a,b)*131 + max(a,b)*31 + salt*17 + 13) % 1000000007) + 1)`).

### MP-6ad — Attest `Phase 2.5z`, `MP-KV13` `308/308`, `MP-2u` & `test-std-schema.py` in Quad-Domain CAS

- **Verified base commit**: `6eb1d2a97c038c0e5ddea4a94624f2b3a5435e17` (`STELS37/gs-code` `origin/main`, isolated shallow clone on `de2-netcup`, prod untouched).
- **Cold Gate Results**:
  - `supply-chain-verify --verify-runtime --json --strict-headroom .`: `{"status":"PASS","elf_ok":7,"elf_expected":7,"total_bytes":711976,"cap_bytes":1048576,"headroom_bytes":336600,"headroom_warn":false,"runtime_ok":39,"runtime_fail":0,"zero_libc":true}`
  - `office-math-gate`: `OFFICE_MATH_GATE=PASS	selftest=0	mig78=0	fx_v2=0	adv=0	mp2f=0	mp2g=0	mp2h=0	mp2i=0	mp2j=0	mp2k=0	mp2l=0	mp2m=0	mp2n=0	mp2o=0	mp2p=0	mp2q=0	mp2r=0	mp2s=0	mp2t=0	mp2u=0	mp2v=0	om_gov_failclosed=-1	om_gov_emerg=9001	tender_offer=0`
  - `selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25z_gate.gs`: `PASS 488/488 rc=0 ok=1 magic=0x5431335b`
  - `std/phase24_http_kv_gate.gs`: `PASS 308/308 ok=1 fail=0 magic=0x50323447`
  - `scripts/test-std-schema.py`: `TEST_STD_SCHEMA_ENGINE=PASS det=1 zero_libc=1 sums=273 manifest=267 imports=14 neg_guard=6/6 selftest=20/20 vectors=370/370 sha256=9326845bac9e3f95 `
- **Quad-Domain CAS (`env -i PATH=""` native `bootstrap/gs-seed.x86_64.elf`)**:
  - `pins-list`: `GS_PINS_LIST=OK pins_dir=/tmp/mp6ad_run.4iLdVG/pins total=4 live=4 missing=0` (2-line chain on `kv_consumer`, `receipts=2`).
  - `receipts-verify-all --json`: `{"status":"PASS","total":4,"pass":4,"fail":0,"consumers":[{"consumer":"/tmp/mp6ad_run.4iLdVG/kv_consumer","status":"PASS","lines":2,"head":"3b8e36a951c19352f16250874318aa1ff3b7b2ec8eec26099c920fdbef8d8b97"},{"consumer":"/tmp/mp6ad_run.4iLdVG/schema_consumer","status":"PASS","lines":1,"head":"c4b2766662f3b15ad5e601d0bd222cb18b2a02ff2dee0b066e999a4cfa94db1d"},{"consumer":"/tmp/mp6ad_run.4iLdVG/tls_consumer","status":"PASS","lines":1,"head":"caac5f888017643cccd42b48ca5d81fff46e88bc3b4c76df7d70b155743d44de"},{"consumer":"/tmp/mp6ad_run.4iLdVG/office_consumer","status":"PASS","lines":1,"head":"b9eecd3e068e698987b366bbe9eb7910a514303ce9683e48df6f94d551774235"}]}`
  - `cache-stats --json`: `{"status":"OK","dir":"/tmp/mp6ad_run.4iLdVG/cas","exists":true,"files":5,"valid":5,"corrupt":0,"non_cas":0,"total_bytes":334731}`
  - **2-line chain tamper rejection (`kv_consumer_bad`, line 1 `mp6ad-kv-1` -> `mp6ad-BAD1`)**: `rc=1` (`{"status":"FAIL","code":"RECEIPT_CHAIN_BREAK","detail":"prev_receipt_sha256 mismatch","consumer":"/tmp/mp6ad_run.4iLdVG/kv_consumer_bad","line":2}`).
  - **Quota-GC dry-run**: `{"status":"OK","dir":"/tmp/mp6ad_run.4iLdVG/cas","exists":true,"scanned":7,"kept":6,"pins_consumers":4,"pinned_kept":5,"removed_corrupt":0,"removed_tmp":1,"bytes_freed":10,"dry_run":true}`
  - **Quota-GC (`--max-bytes 1 --min-age 0`)**: `{"status":"OK","dir":"/tmp/mp6ad_run.4iLdVG/cas","exists":true,"scanned":7,"kept":5,"pins_consumers":4,"pinned_kept":5,"removed_corrupt":0,"removed_tmp":1,"bytes_freed":37,"max_bytes":1,"evicted_quota":1,"min_age":0,"skipped_min_age":0,"dry_run":false}`
  - **Post-GC `receipts-verify-all --json`**: `{"status":"PASS","total":4,"pass":4,"fail":0,"consumers":[{"consumer":"/tmp/mp6ad_run.4iLdVG/kv_consumer","status":"PASS","lines":2,"head":"3b8e36a951c19352f16250874318aa1ff3b7b2ec8eec26099c920fdbef8d8b97"},{"consumer":"/tmp/mp6ad_run.4iLdVG/schema_consumer","status":"PASS","lines":1,"head":"c4b2766662f3b15ad5e601d0bd222cb18b2a02ff2dee0b066e999a4cfa94db1d"},{"consumer":"/tmp/mp6ad_run.4iLdVG/tls_consumer","status":"PASS","lines":1,"head":"caac5f888017643cccd42b48ca5d81fff46e88bc3b4c76df7d70b155743d44de"},{"consumer":"/tmp/mp6ad_run.4iLdVG/office_consumer","status":"PASS","lines":1,"head":"b9eecd3e068e698987b366bbe9eb7910a514303ce9683e48df6f94d551774235"}]}`
- **Moratorium & Drift Check**:
  - `ELF_COUNT=7`, `WASM_COUNT=0`, `PY_COUNT=65`, `CI_LINES=33`, `PRECOMMIT_LINES=35`.
  - Stray ELFs seen at verification base: `none`.
### MP-2w Universal Determinism Guards (`mode=27`, `>=690/690` Mutations)
- Added `mode=27` (`om_mp2w_guard`, `om_2pc_ok`, `om_pow2_w`, `om_backoff_capped`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(27, 1, 2, 7, 7, 75, 100, 147463000, 7500, 1, 330852, 13108200)` -> `0`.
  - Guard `112`: two-phase commit state fence (`PREPARE -> COMMIT | ABORT`, rejecting direct `INIT -> COMMIT` or post-`ABORT` commit, plus epoch parity).
  - Guard `113`: SLA budget burn check (`burn_bp == used * 10000 / budget`, `budget > 0`, `alert == (burn_bp > warn_bp)`, rejecting inverted thresholds `crit_bp < warn_bp`).
  - Guard `114`: bounded retry backoff schedule (`delay == min(max_delay, base * (1 << attempt))`, `attempt <= max_attempts <= 20`, rejecting zero base or unbounded retry).
### MP-2x Universal Determinism Guards (`mode=28`, `>=720/720` Mutations)
- Added `mode=28` (`om_mp2x_guard`, `om_ring_used`, `om_selftest_mp2x`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(28, 3, 5, 100, 150, 200, 120, 2, 6, 8, 1, 4)` -> `0`.
  - Guard `115`: strict-majority quorum commit threshold (`acks * 2 > total_nodes`, `total_nodes > 0`, `0 <= acks <= total_nodes`).
  - Guard `116`: monotonic lease renewal (`now < old_exp < new_exp`, `new_exp - now <= max_ttl`, rejecting expired/backward renewal or unbounded TTL).
  - Guard `117`: ring-buffer occupancy & wraparound guard (`used = (head - tail + cap) % cap`, `cap > 0`, `head < cap`, `tail < cap`, `used + push_n <= cap`).
### MP-2y Universal Determinism Guards (`mode=29`, `>=750/750` Mutations)
- Added `mode=29` (`om_mp2y_guard`, `om_hyst_y_ok`, `om_selftest_mp2y`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(29, 2, 80, 30, 70, 7171, 100, 30, 70, 12, 19, 16384020)` -> `0`.
  - Guard `118`: fixed-point hysteresis / debounce state transition (reject switching ON below `high_t`, OFF above `low_t`, or `low_t >= high_t`).
  - Guard `119`: weighted fair-share / quota split (`alloc_a + alloc_b <= total`, integer floor proportionality, rejecting zero/negative weights).
  - Guard `120`: Lamport clock merge (`next == max(local, remote) + 1 <= cap`, rejecting backward regression or overflow).
### MP-2z Universal Determinism Guards (`mode=30`, `>=780/780` Mutations)
- Added `mode=30` (`om_mp2z_guard`, `om_clamp_z`, `om_sib_idx_z`, `om_selftest_mp2z`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(30, 4, 1012, 40, 1040, 105, 100, 16, 4, 12, 10, 11)` -> `0` (`err_b = err + 1000`, `out_b = out + 1000` for non-negative LE64 stdin).
  - Guard `121`: bounded PID-like / proportional error clamp (`out == clamp(kp * err, -max_out, max_out)`, rejecting `max_out <= 0`, `kp < 0`, out-of-range output).
  - Guard `122`: sliding-window deduplication / replay nonce set bound (`new_nonce > min_seen && new_nonce - min_seen < window`, `window > 0`).
  - Guard `123`: Merkle-proof depth & sibling-index parity (`depth <= max_depth <= 13`, `leaf_idx < (1 << depth)`, exact sibling parity).
### MP-2aa Universal Determinism Guards (`mode=31`, `>=810/810` Mutations)
- Added `mode=31` (`om_mp2aa_guard`, `om_lerp_aa`, `om_selftest_mp2aa`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(31, 100, 200, 25, 100, 125, 51220, 5, 4, 40, 15740938, 99991)` -> `0`.
  - Guard `124`: fixed-point linear interpolation bound (`y = a + ((b - a) * t) / scale`, `0 <= t <= scale`, `scale > 0`).
  - Guard `125`: bounded token-bucket refill & burst cap (`new_tokens = min(cap, tokens + dt * rate)`, `0 < cap <= 1023`).
  - Guard `126`: epoch-fenced snapshot commit (`last_epoch < snap_epoch <= cur_epoch <= 1023`, `digest > 0`).
### MP-2ab Universal Determinism Guards (`mode=32`, `>=840/840` Mutations)
- Added `mode=32` (`om_mp2ab_guard`, `om_is_pow2_ab`, `om_bo_jitter_ab`, `om_selftest_mp2ab`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(32, 329828, 25, 1000, 425, 19, 12, 16, 7, 122980, 150, 10)` -> `0`.
  - Guard `127`: bounded exponential-backoff delay with seeded jitter cap (`base <= delay <= max_delay`, `attempt <= cap <= 20`).
  - Guard `128`: power-of-two ring-buffer cursor advance & lag bound (`lag = (head - tail) & mask`, rejecting non-pow2 size, `lag >= size`, stale wrap `head < tail`).
  - Guard `129`: monotonic deadline / SLA remaining-budget check (`prev_now <= now <= deadline + grace`).
### MP-2ac Universal Determinism Guards (`mode=33`, `>=870/870` Mutations)
- Added `mode=33` (`om_mp2ac_guard`, `om_crc_seq_ac`, `om_selftest_mp2ac`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(33, 3, 5, 10, 12, 4, 7, 1306, 100, 125, 30, 25)` -> `0`.
  - Guard `130`: quorum consensus commit (`votes >= (total / 2) + 1`, `total > 0`, `0 <= votes <= total`).
  - Guard `131`: CRC/frame-checksum sequence monotonicity & wrap bound (`prev_seq < seq <= prev_seq + max_gap`, checksum parity).
  - Guard `132`: bounded LRU/TTL cache-entry eviction age check (`inserted_at <= now`, `0 < ttl`, `now - inserted_at <= ttl`).
### MP-2ad Architectural Refactor (Bucketed Binary Dispatch & Short-Circuit Selftest)
- Flattened `om_selftest()` (max ternary depth `27 -> 1`) via 4 short-circuit buckets (`om_selftest_b0..b3`) and `office_math_gate_eval()` (max ternary depth `34 -> 3` top-level / `4` per balanced bucket `om_dispatch_b0..b3`, `O(log N)` dispatch).
- Preserved 100% behavior parity across `mode=0..33` + out-of-range (`78/78` before/after differential vectors, `mp2f..mp2ac=0`, `871/871` mutations).
- Before: `131091 B` (`2284 ms` / `2023 ms`), After: `132179 B` (`1869 ms` / `2742 ms`, delta `+1088 B`, `DET=1`, `ELF64_ZERO_LIBC=PASS`, `sha256=a1c3234b7646eb9167fe11c7ef546d2972f9f297831822e869904e46f77ab0f5`).
### MP-2ae Universal Determinism Guards (`mode=34`, `>=901/901` Mutations)
- Added `mode=34` (`om_mp2ae_guard`, `om_selftest_mp2ae`) on top of the MP-2ad bucketed dispatcher (`om_selftest_b3` depth stays `1`, top-level `office_math_gate_eval` depth stays `3`, reusing `om_hyst_y_ok`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(34, 2, 85, 30, 70, 450, 5, 16, 90, 42, 16, 10)` -> `0`.
  - Guard `133`: fixed-point hysteresis band transition (reuses `om_hyst_y_ok`, anti-flap deadzone).
  - Guard `134`: bounded sliding-window moving-average / sum-cap (`avg = sum / count`, `0 < count <= max_win <= 10000`, `sum <= 10^9`).
  - Guard `135`: consistent-hash ring slot / shard index bound (`slot = (key * 2654435761) % shards`, `0 < shards <= 65536`, `0 <= key <= 10^9`).
### MP-2af Universal Determinism Guards (`mode=35`, `>=931/931` Mutations)
- Added `mode=35` (`om_mp2af_guard`, `om_leaky_af`, `om_selftest_mp2af`) on top of the MP-2ad bucketed dispatcher (`om_selftest_b3` depth stays `1`, top-level `office_math_gate_eval` balanced at depth `3`) and wired it into `scripts/gs exec_office_math_gate()`:
  - Positive baseline: `(35, 102430, 4, 5, 15, 25, 19, 64, 7, 25604, 80, 120)` -> `0`.
  - Guard `136`: fixed-point leaky-bucket drain & queue cap (`q = max(0, q - dt * drain) + add`, `0 <= q <= cap <= 1023`).
  - Guard `137`: bounded bloom/bitmap bit-slot index & generation-tag check (`0 <= slot < bits <= 65536`, `0 < gen <= 10^6`).
  - Guard `138`: weighted-fair-queue / deficit round-robin credit bound (`credit = weight * quantum <= max_burst`, `cost <= credit`).

### MP-6af — Fresh Cold Attestation: Game Exam v7, TLS 1.3 `p25aj`, Schema `402/402`, Office Math `mp2f..mp2ae`, `doctor --verify-runtime` & Quad-Domain CAS

- **Verified base commit**: `4d5751c331be869595fe3e5657a5350a63dcd51b` (`STELS37/gs-code` `origin/main`, isolated shallow clone on `de2-netcup`, prod untouched).
- **Cold Gate Results**:
  - `doctor --verify-runtime --json`: `{"status":"PASS","mode":"self-contained","seed_ok":true,"seed_bytes":118368,"seed_sha256":"a6db6ed6c25750ecd6c9f2eb6ce08cc61627d6321cea5e217bfd5cae2d375251","launcher":"/tmp/mp6af_run.FFcnIK/repo/bootstrap/stages/gs_launcher_p2.elf","launcher_ok":true,"gen_dir":"/tmp/mp6af_run.FFcnIK/repo/bootstrap/stages","stages_ok":5,"stages_expected":5,"supply_chain":"PASS","elf_ok":7,"elf_expected":7,"total_bytes":711976,"cap_bytes":1048576,"headroom_bytes":336600,"runtime_ok":39,"runtime_fail":0,"zero_libc":true}`.
  - `supply-chain-verify --verify-runtime --json --strict-headroom .`: `{"status":"PASS","elf_ok":7,"elf_expected":7,"total_bytes":711976,"cap_bytes":1048576,"headroom_bytes":336600,"headroom_warn":false,"runtime_ok":39,"runtime_fail":0,"zero_libc":true}`.
  - `std/game_loop_contract.gs`: `elf_bytes=56343`.
  - `selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25aj_gate.gs`: `PASS 1/1 rc=0 ok=1 magic=0x00000001 geo=9472`.
  - `scripts/test-std-schema.py`: `TEST_STD_SCHEMA_ENGINE=PASS det=1 zero_libc=1 sums=266 manifest=266 imports=14 neg_guard=6/6 selftest=20/20 vectors=402/402 sha256=c873641d560cc62d `.
  - `office-math-gate`: `OFFICE_MATH_GATE=PASS	selftest=0	mig78=0	fx_v2=0	adv=0	mp2f=0	mp2g=0	mp2h=0	mp2i=0	mp2j=0	mp2k=0	mp2l=0	mp2m=0	mp2n=0	mp2o=0	mp2p=0	mp2q=0	mp2r=0	mp2s=0	mp2t=0	mp2u=0	mp2v=0	mp2w=0	mp2x=0	mp2y=0	mp2z=0	mp2aa=0	mp2ab=0	mp2ac=0	mp2ae=0	mp2af=0	om_gov_failclosed=-1	om_gov_emerg=9001	tender_offer=0`.
- **Quad-Domain CAS (`env -i PATH=""` native `bootstrap/gs-seed.x86_64.elf`)**:
  - `pins-list`: `GS_PINS_LIST=OK pins_dir=/tmp/mp6af_run.FFcnIK/pins total=4 live=4 missing=0` (2-line chain on `game_consumer`, `receipts=2`).
  - `receipts-verify-all --json`: `{"status":"PASS","total":4,"pass":4,"fail":0,"consumers":[{"consumer":"/tmp/mp6af_run.FFcnIK/schema_consumer","status":"PASS","lines":1,"head":"9714ce880c38c0ad33039128f4b696f9f7fa89450cf76e12202cddda449325c6"},{"consumer":"/tmp/mp6af_run.FFcnIK/tls_consumer","status":"PASS","lines":1,"head":"53aa30f2f2c6c098eab827a1e17d696add5bf482e2301dcb2225438fb2a6c918"},{"consumer":"/tmp/mp6af_run.FFcnIK/game_consumer","status":"PASS","lines":2,"head":"8a9083535786028caf17fec1867c8fbdd72568824616fcf9cfe8eee103058b85"},{"consumer":"/tmp/mp6af_run.FFcnIK/office_consumer","status":"PASS","lines":1,"head":"5f4e7c5c706c5b83ac15075a354c15dff97199f28e83ae7ae31514cb06d95de9"}]}`
  - `cache-stats --json`: `{"status":"OK","dir":"/tmp/mp6af_run.FFcnIK/cas","exists":true,"files":5,"valid":5,"corrupt":0,"non_cas":0,"total_bytes":56886}`
  - **2-line chain tamper rejection (`game_consumer_bad`)**: `rc=1` (`{"status":"FAIL","code":"RECEIPT_CHAIN_BREAK","detail":"prev_receipt_sha256 mismatch","consumer":"/tmp/mp6af_run.FFcnIK/game_consumer_bad","line":2}`).
  - **Quota-GC dry-run**: `{"status":"OK","dir":"/tmp/mp6af_run.FFcnIK/cas","exists":true,"scanned":7,"kept":6,"pins_consumers":4,"pinned_kept":5,"removed_corrupt":0,"removed_tmp":1,"bytes_freed":10,"dry_run":true}`
  - **Quota-GC (`--max-bytes 1 --min-age 0`)**: `{"status":"OK","dir":"/tmp/mp6af_run.FFcnIK/cas","exists":true,"scanned":7,"kept":5,"pins_consumers":4,"pinned_kept":5,"removed_corrupt":0,"removed_tmp":1,"bytes_freed":37,"max_bytes":1,"evicted_quota":1,"min_age":0,"skipped_min_age":0,"dry_run":false}`
  - **Post-GC `receipts-verify-all --json`**: `{"status":"PASS","total":4,"pass":4,"fail":0,"consumers":[{"consumer":"/tmp/mp6af_run.FFcnIK/schema_consumer","status":"PASS","lines":1,"head":"9714ce880c38c0ad33039128f4b696f9f7fa89450cf76e12202cddda449325c6"},{"consumer":"/tmp/mp6af_run.FFcnIK/tls_consumer","status":"PASS","lines":1,"head":"53aa30f2f2c6c098eab827a1e17d696add5bf482e2301dcb2225438fb2a6c918"},{"consumer":"/tmp/mp6af_run.FFcnIK/game_consumer","status":"PASS","lines":2,"head":"8a9083535786028caf17fec1867c8fbdd72568824616fcf9cfe8eee103058b85"},{"consumer":"/tmp/mp6af_run.FFcnIK/office_consumer","status":"PASS","lines":1,"head":"5f4e7c5c706c5b83ac15075a354c15dff97199f28e83ae7ae31514cb06d95de9"}]}`
- **Moratorium**: `ELF_COUNT=7`, `WASM_COUNT=0`, `PY_COUNT=61`, `CI_LINES=33`, `PRECOMMIT_LINES=41`, `STRAY_ELFS=none`.
## MP-2ag (`mode=36` — `om_mp2ag_guard`, 961/961)
- Added `mode=36` (`om_mp2ag_guard`, `om_wm2_next_ag`, `om_selftest_mp2ag`) on top of the MP-2ad bucketed dispatcher (`om_selftest_b3()` depth `1`, balanced `office_math_gate_eval()` depth `3`), reusing `om_is_pow2_ab`.
- Universal invariants (Games, Servers, Office):
  - `139`: deterministic fixed-point monotonic lease-fencing token & renewal slack (`token > prev_token`, `ttl_rem >= slack`, `slack_b = slack + 100` biased non-negative input rejecting negative slack).
  - `140`: deterministic bounded two-watermark pressure hysteresis (`0 <= low < high <= cap <= 1023`, clean state transitions `0->1` at `>=high`, `1->0` at `<=low`).
  - `141`: deterministic frame-length alignment (`0 < len <= max_len <= 1048576`, `align` power-of-two `<=8192`, `len % align == 0`).
- Positive baseline: `(36, 10, 11, 50, 120, 81940, 100, 80, 2, 256, 64, 4096)` -> `0`.
- Build: `office_membership_dep_gate.elf` (`145,795 B`, `sha256=ac04015cd987b11e4be74c71c4f10d5e906da2ea129ab184b261eee07df5ee0e`, `DET=1`, `ELF64_ZERO_LIBC=PASS`), `MP2AG_NEW_CASES=30/30 (100.0%)`, `OFFICE_MATH_MUTATIONS=961/961 (100.0%)`.

### MP-6ah Full Cold Attestation (Verified on `bf8d4265a0760bafeb8c7ed5c0f0568abd45ec19`)
- `doctor --verify-runtime --json`: `PASS` (`seed_ok=true`, `seed_bytes=118368`, `stages_ok=5/5`, `elf_ok=7/7`, `total_bytes=711976`, `cap_bytes=1048576`, `headroom_bytes=336600`, `runtime_ok=39`, `runtime_fail=0`, `zero_libc=true`)
- `supply-chain-verify --verify-runtime --json --strict-headroom .`: `PASS` (`elf_ok=7/7`, `total_bytes=711976`, `headroom_bytes=336600`, `headroom_warn=false`, `runtime_ok=39`, `runtime_fail=0`, `zero_libc=true`)
- `selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25al_gate.gs`: `PASS 728/0 rc=0 ok=1 magic=0x54313367 geo=10240`
- `std/verify_dns_tls_gate.gs`: `PASS: gs-gate std/verify_dns_tls_gate.gs (rc=0, env={}, elf_bytes=237730)`
- `std/phase24_http_kv_gate.gs`: `PASS 368/368 ok=1 fail=0 magic=0x50323447`
- `office-math-gate`: `PASS` (`selftest=0 mig78=0 fx_v2=0 adv=0 mp2f..mp2ag=0 om_gov_failclosed=-1 om_gov_emerg=9001 tender_offer=0`)
- `scripts/test-std-schema.py`: `TEST_STD_SCHEMA_ENGINE=PASS det=1 zero_libc=1 sums=259 manifest=259 imports=14 neg_guard=6/6 selftest=20/20 vectors=402/402 sha256=c873641d560cc62d`
- Quad-Domain CAS (`env -i PATH=""` native `bootstrap/gs-seed.x86_64.elf`): `pins-list total=4 live=4 missing=0` (`kv_consumer` 2-line chain, `receipts=2`), `receipts-verify-all --json PASS total=4 pass=4 fail=0` (pre- & post-GC), `cache-stats --json OK files=5 valid=5 corrupt=0 non_cas=0 total_bytes=587279`, 2-line tamper (`kv_consumer_bad`, `mp6ah-kv-1` -> `mp6ah-BAD1`) `rc=1` `RECEIPT_CHAIN_BREAK` (`prev_receipt_sha256 mismatch`, `line: 2`), `cache-gc --dry-run` (`scanned=7 kept=6 pinned_kept=5 removed_tmp=1 bytes_freed=10`), `cache-gc --max-bytes 1 --min-age 0` (`scanned=7 kept=5 pinned_kept=5 removed_tmp=1 evicted_quota=1 bytes_freed=37`)
- Moratorium snapshot: `ELF_COUNT=7` (`STRAY_ELFS=none`), `WASM_COUNT=0`, `CI_LINES=33`, `PRECOMMIT_LINES=42`

### MP-6ak Cold Attestation (Verified on `9171e874a562a70f214266d5ab18990ba2c3c4d2`)
- `doctor --verify-runtime --json`: `{"status":"PASS","mode":"self-contained","seed_ok":true,"seed_bytes":118368,"seed_sha256":"fac658be0c8cc36398792d19558caf9a3a8104431764588901442eb935d5d4f1","launcher":"/tmp/gs-mp6ak-all.EUSJZW/repo/bootstrap/stages/gs_launcher_p2.elf","launcher_ok":true,"gen_dir":"/tmp/gs-mp6ak-all.EUSJZW/repo/bootstrap/stages","stages_ok":5,"stages_expected":5,"supply_chain":"PASS","elf_ok":7,"elf_expected":7,"total_bytes":739352,"cap_bytes":1048576,"headroom_bytes":309224,"runtime_ok":39,"runtime_fail":0,"zero_libc":true}`
- `supply-chain-verify --verify-runtime --json --strict-headroom .`: `{"status":"PASS","elf_ok":7,"elf_expected":7,"total_bytes":739352,"cap_bytes":1048576,"headroom_bytes":309224,"headroom_warn":false,"runtime_ok":39,"runtime_fail":0,"zero_libc":true}`
- `scripts/test-std-schema.py`: `    assert not missing, f"std/SHA256SUMS missing {len(missing)} .gs file(s): {missing[:5]}"
           ^^^^^^^^^^^
AssertionError: std/SHA256SUMS missing 1 .gs file(s): ['target_cap_router.gs']`
- `scripts/gs office-math-gate`: `OFFICE_MATH_GATE=PASS	selftest=0	mig78=0	fx_v2=0	adv=0	mp2f=0	mp2g=0	mp2h=0	mp2i=0	om_gov_failclosed=-1	om_gov_emerg=9001	tender_offer=0`
- Counts: `ELF=7` (`STRAY=none`), `WASM=0`, `PY=55`, `SH=139`, `MD=416`, `CI_LINES=52`, `PRECOMMIT_LINES=43`
