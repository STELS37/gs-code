# GreenChat MJS Zero-LibC Parity Upgrade Queue

Status as of `2026-12-25` (post-`cbb534a9` + W1/W2/W3 parity upgrades on `W19` `88112d15`):
- **48/51 batches upgraded to real W1/W2/W3 multi-mode pure-GS CLI parity** (29 from W1/W2 + 9 from W3 landed in `f7e5e60a`: `batch06`, `batch08`, `batch09`, `batch15`, `batch18`, `batch24`, `batch29`, `batch34`, `batch43` + 10 from W3-COMPLETE on `W19`: `batch01`, `batch02`, `batch03`, `batch04`, `batch19`, `batch20`, `batch40`, `batch47`, `batch48`, `batch49`) — real `cli_argc()`/`cli_argv_byte()`/`cli_argv_ptr()`/`sys_write()`/`sys_write_byte()`/`sys_write_i64()`/`sys_exit()`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""` verified, `SHA256SUMS` refreshed (`165` entries).
- **3/51 batches remaining** as crypto-blocked selftest kernels awaiting bitwise/hash primitives (`SHA-256` / `SHA-1` / `HMAC-SHA1`): `batch21` (`pow`), `batch50` (`solvency_merkle_sum`), `batch53` (`totp`).
- **5 remaining `.c` files** (1,214 LOC total) cannot be rewritten under current `scripts/gs-build-cli.sh --require-cli` without losing real runtime semantics:

## Upgraded in W3 / W3-COMPLETE (`88112d15`, +19 Batches -> 48/51)

| Batch | Stem | Modes Verified (`env -i PATH=""`) | ELF64 Bytes | Status |
| --- | --- | --- | ---: | --- |
| `batch01` | `gs_greenchat_mjs_purchase_router` | `--selftest` (`8/8`), `--implied-slippage`, `--min-declared-slippage` | 30,182 | `W3_REAL_CLI` |
| `batch02` | `gs_greenchat_mjs_capital_risk_gates` | `--selftest` (`6/6`), `--blocker-mask`, `--shadow-limit` | 27,734 | `W3_REAL_CLI` |
| `batch03` | `gs_greenchat_mjs_dex_spot_costs` | `--selftest` (`4/4`), `--earmarked-fee`, `--total-budget` | 22,950 | `W3_REAL_CLI` |
| `batch04` | `gs_greenchat_mjs_dex_spot_economics` | `--selftest` (`6/6`), `--reason`, `--min-contribution` | 21,398 | `W3_REAL_CLI` |
| `batch06` | `gs_greenchat_mjs_yield_benchmark_shadow` | `--selftest`, `--readiness-mask`, `--row-mask` | — | `W3_REAL_CLI` |
| `batch08` | `gs_greenchat_mjs_yield_margin_retention` | `--selftest`, `--blocker-mask`, `--residual` | — | `W3_REAL_CLI` |
| `batch09` | `gs_greenchat_mjs_capital_liquidity_stress` | `--selftest`, `--max-safe`, `--verdict-mask` | — | `W3_REAL_CLI` |
| `batch15` | `gs_greenchat_mjs_gusd_risk` | `--selftest`, `--eval` | — | `W3_REAL_CLI` |
| `batch18` | `gs_greenchat_mjs_chain_destination` | `--selftest`, `--eval` | — | `W3_REAL_CLI` |
| `batch19` | `gs_greenchat_mjs_conference_auth` | `--selftest` (`7/7`), `--url`, `--token` | 36,086 | `W3_REAL_CLI` |
| `batch20` | `gs_greenchat_mjs_util_text` | `--selftest` (`6/6`), text/url helpers | 31,526 | `W3_REAL_CLI` |
| `batch24` | `gs_greenchat_mjs_p2p_state` | `--selftest`, state transitions | 303,430 | `W3_REAL_CLI` |
| `batch29` | `gs_greenchat_mjs_address_validate` | `--selftest`, validation modes | 13,750 | `W3_REAL_CLI` |
| `batch34` | `gs_greenchat_mjs_asset_network` | `--selftest` (`7/7`), `--legacy-chain`, `--is-internal-gusd` | 25,942 | `W3_REAL_CLI` |
| `batch40` | `gs_greenchat_mjs_qr_login_link` | `--selftest` (`7/7`), `--token`, `--verified` | 50,950 | `W3_REAL_CLI` |
| `batch43` | `gs_greenchat_mjs_sticker_pack` | `--selftest`, validation modes | — | `W3_REAL_CLI` |
| `batch47` | `gs_greenchat_mjs_device_label` | `--selftest` (`7/7`), `--label` | 43,814 | `W3_REAL_CLI` |
| `batch48` | `gs_greenchat_mjs_netguard` | `--selftest` (`7/7`), `--check` (IPv4/IPv6 CIDR) | 43,222 | `W3_REAL_CLI` |
| `batch49` | `gs_greenchat_mjs_diag_redact` | `--selftest` (`7/7`), `--sanitize`, `--mask`, `--redact` | 56,150 | `W3_REAL_CLI` |

## Remaining 3 Crypto-Blocked Batches (Require Bitwise / Hash Primitives)

| Batch | Stem | Required Primitive |
| --- | --- | --- |
| `batch21` | `gs_greenchat_mjs_pow` | `gs_sha256` (PoW leading-zero-bits) |
| `batch50` | `gs_greenchat_mjs_solvency_merkle_sum` | `gs_sha256` (Merkle sum tree) |
| `batch53` | `gs_greenchat_mjs_totp` | `sha1` + `hmac_sha1` + Base32 HOTP/TOTP |

## Upgraded to Real W1/W2 Multi-Mode Pure-GS CLI Parity (29/51)

| Batch | Stem | Modes Verified (`env -i PATH=""`) | ELF64 Bytes | Status |
| --- | --- | --- | ---: | --- |
| `batch05` | `gs_greenchat_mjs_dispute_rules` | `--selftest`, `--evaluate` (20 ints) | 27,574 | `W2_REAL_CLI` |
| `batch07` | `gs_greenchat_mjs_external_market_exposure_policy` | `--selftest`, `--decision` (13 ints), `--reserve-after` (13 ints) | 18,646 | `W2_REAL_CLI` |
| `batch10` | `gs_greenchat_mjs_finance_technical_preflight` | `--selftest`, `--rail-mask`, `--all-ready` | 9,062 | `W1_REAL_CLI` |
| `batch11` | `gs_greenchat_mjs_yield_policy` | `--selftest`, `--deployable`, `--target-apr`, `--user-reward`, `--platform-rev`, `--borrow-apr` | 27,942 | `W2_REAL_CLI` |
| `batch12` | `gs_greenchat_mjs_yield_reward_shadow` | `--selftest`, `--accrued`, `--remainder` | 16,374 | `W1_REAL_CLI` |
| `batch13` | `gs_greenchat_mjs_evm_fee_components` | `--selftest`, `--eval` | 9,670 | `W1_REAL_CLI` |
| `batch14` | `gs_greenchat_mjs_privacy_policy` | `--selftest`, `--default`, `--effective` | 12,406 | `W1_REAL_CLI` |
| `batch16` | `gs_greenchat_mjs_economic_policy` | `--selftest`, `--env`, `--withdraw`, `--reserve`, `--par` | 10,966 | `W1_REAL_CLI` |
| `batch17` | `gs_greenchat_mjs_yield_eligibility` | `--selftest`, `--eval` (12 ints) | 12,182 | `W2_REAL_CLI` |
| `batch22` | `gs_greenchat_mjs_bot_scopes` | `--selftest`, `--bit` (`sys_write`), `--mask` | 14,790 | `W1_REAL_CLI` |
| `batch23` | `gs_greenchat_mjs_social_content` | `--selftest`, `--media`, `--audience`, `--ttl` | 20,246 | `W2_REAL_CLI` |
| `batch25` | `gs_greenchat_mjs_reaction_policy` | `--selftest`, `--trim`, `--bidi`, `--ctrl`, `--page-int` | 14,998 | `W2_REAL_CLI` |
| `batch26` | `gs_greenchat_mjs_message_contract` | `--selftest`, `--phys`, `--mime`, `--b64pos` | 21,174 | `W2_REAL_CLI` |
| `batch27` | `gs_greenchat_mjs_wallet_settlement` | `--selftest`, `--payout`, `--escrow`, `--tier` | 13,830 | `W2_REAL_CLI` |
| `batch28` | `gs_greenchat_mjs_geo_region` | `--selftest`, `--parse-v4`, `--match-v4` | 23,942 | `W2_REAL_CLI` |
| `batch30` | `gs_greenchat_mjs_exact_amount` | `--selftest`, `--parse-int`, `--i64`, `--scale-ok` | 16,438 | `W2_REAL_CLI` |
| `batch31` | `gs_greenchat_mjs_fee_policy` | `--selftest`, `--class`, `--split-fee`, `--wd-total` | 14,822 | `W2_REAL_CLI` |
| `batch32` | `gs_greenchat_mjs_p2p_merchant_schedule` | `--selftest`, `--tz-check`, `--window-ok`, `--in-window` | 117,702 | `W2_REAL_CLI` |
| `batch33` | `gs_greenchat_mjs_green_assets` | `--selftest`, `--mode` (`sys_write`) | 6,742 | `W1_REAL_CLI` |
| `batch35` | `gs_greenchat_mjs_client_op_id` | `--selftest`, `--exact`, `--exact-nonstring` | 10,550 | `W2_REAL_CLI` |
| `batch36` | `gs_greenchat_mjs_call_id` | `--selftest`, `--from-hex` (`sys_write`) | 5,734 | `W1_REAL_CLI` |
| `batch37` | `gs_greenchat_mjs_dispute_http_errors` | `--selftest`, `--status` | 10,118 | `W1_REAL_CLI` |
| `batch38` | `gs_greenchat_mjs_ledger_bounds` | `--selftest`, `--money-bigint`, `--money-other`, `--rowid` | 19,462 | `W2_REAL_CLI` |
| `batch39` | `gs_greenchat_mjs_telegram_compat` | `--selftest`, `--id-str` (`sys_write`), `--id-num` (`sys_write`), `--id-other` | 9,286 | `W1_REAL_CLI` |
| `batch41` | `gs_greenchat_mjs_notify_render` | `--selftest`, `--mode`, `--stored-mode`, `--render` (`sys_write`) | 8,854 | `W1_REAL_CLI` |
| `batch42` | `gs_greenchat_mjs_sticker_cutout` | `--selftest`, `--blend`, `--ratio-valid` | 10,502 | `W1_REAL_CLI` |
| `batch44` | `gs_greenchat_mjs_utxo` | `--selftest`, `--fee`, `--select` | 16,518 | `W2_REAL_CLI` |
| `batch45` | `gs_greenchat_mjs_external_market_quote_policy` | `--selftest`, `--status` | 12,806 | `W1_REAL_CLI` |
| `batch46` | `gs_greenchat_mjs_account_suspension` | `--selftest`, `--verdict`, `--reason` | 14,134 | `W2_REAL_CLI` |

## Remaining `.c` Files (ABI v2 / Syscall / Crypto Blockers)

| File | LOC | Required Modes / Contract | Exact Blocker |
| --- | ---: | --- | --- |
| `batch51/gs_greenchat_mjs_crypto_stream.c` | 91 | `--selftest` (`3/3`), `--sha256-stdin`, `--backup-sha256-stdin` | Needs streaming `SYS_read(0, buf, 4096)` loop, `gs_sha256_{init,update,final}`, and `argc/argv` dispatch |
| `batch52/gs_greenchat_mjs_http_service.c` | 270 | `--selftest`, HTTP/1.1 stdin service (image dims, fee split) | Needs `SYS_read(0, req, 16384)` / `SYS_write(1, ...)`, byte-slice HTTP parsing, and `argc/argv` dispatch |
| `batch54/gs_greenchat_mjs_guard_hub.c` | 283 | `--selftest`, HTTP/1.1 Guard Hub v2 (11 routes, PNG dims, CIDR blocklist, gas/fee) | Needs `SYS_read`/`SYS_write` arbitrary buffers, byte-slice HTTP parsing, and `argc/argv` dispatch |
| `batch55/gs_greenchat_mjs_unread.c` | 133 | `--selftest`, `--count-stdin` (unread/mention/badge dedup) | Needs `SYS_read(0, buf, 32768)`, string-table dedup (`seen_keys[MAX_SEEN][80]`), and `argc/argv` dispatch |
| `gate/greenchat_mjs_suite_gate.c` | 437 | `--verify --root <dir>` (`55/55`, `sha_entries=165`, `interp=0`, `dyn_sec=0`) | Needs `SYS_openat` (`O_NOFOLLOW`), `SYS_fstat`, `SYS_fork`, `SYS_execve` (`env=["PATH="]`), `SYS_wait4`, and `gs_sha256` |

## Multi-Mode CLI Parity Queue (51 Batches Replaced in `cbb534a9`)

To inspect any deleted reference C source before upgrading its `.gs` kernel to full multi-mode parity:

```sh
git show cbb534a9^:integration/greenchat-mjs-zero-libc/<batch>/<stem>.c
```

| Batch | Stem | LOC (`cbb534a9^`) | CLI Modes / Flags | Reference Selftest | Canonical GS Origin |
| --- | --- | ---: | --- | --- | --- |
| `batch01` | `gs_greenchat_mjs_purchase_router` | 342 | `--admit-single-hop`, `--compare-pair`, `--implied-slippage`, `--min-declared-slippage`, `--selftest` | `SELFTEST_OK=11/11` | `integration/greenchat/purchase-router.gs` |
| `batch02` | `gs_greenchat_mjs_capital_risk_gates` | 290 | `--blocker-mask`, `--selftest`, `--shadow-limit` | `SELFTEST_OK=6/6` | `integration/greenchat/capital-risk-gates.gs` |
| `batch03` | `gs_greenchat_mjs_dex_spot_costs` | 238 | `--earmarked-fee`, `--selftest`, `--total-budget` | `SELFTEST_OK=4/4` | `integration/greenchat/dex-spot-costs.gs` |
| `batch04` | `gs_greenchat_mjs_dex_spot_economics` | 243 | `--min-contribution`, `--reason`, `--selftest` | `SELFTEST_OK=6/6` | `integration/greenchat/dex-spot-economics.gs` |
| `batch05` | `gs_greenchat_mjs_dispute_rules` | 160 | `--evaluate`, `--selftest` | `SELFTEST_OK=4/4` | `integration/greenchat/dispute-rules.gs` |
| `batch06` | `gs_greenchat_mjs_yield_benchmark_shadow` | 154 | `--readiness-mask`, `--row-mask`, `--selftest` | `SELFTEST_OK=4/4` | `integration/greenchat/yield-benchmark-shadow.gs` |
| `batch07` | `gs_greenchat_mjs_external_market_exposure_policy` | 173 | `--decision`, `--reserve-after`, `--selftest` | `SELFTEST_OK=4/4` | `integration/greenchat/external-market-exposure-policy.gs` |
| `batch08` | `gs_greenchat_mjs_yield_margin_retention` | 191 | `--blocker-mask`, `--residual`, `--selftest` | `SELFTEST_OK=4/4` | `integration/greenchat/yield-margin-retention.gs` |
| `batch09` | `gs_greenchat_mjs_capital_liquidity_stress` | 143 | `--max-safe`, `--selftest`, `--verdict-mask` | `SELFTEST_OK=4/4` | `integration/greenchat/capital-liquidity-stress.gs` |
| `batch10` | `gs_greenchat_mjs_finance_technical_preflight` | 107 | `--all-ready`, `--rail-mask`, `--selftest` | `SELFTEST_OK=4/4` | `integration/greenchat/finance-technical-preflight.gs` |
| `batch11` | `gs_greenchat_mjs_yield_policy` | 127 | `--borrow-apr`, `--deployable`, `--platform-rev`, `--selftest`, `--target-apr`, `--user-reward` | `SELFTEST_OK=5/5` | `integration/greenchat/yield-policy.gs` |
| `batch12` | `gs_greenchat_mjs_yield_reward_shadow` | 96 | `--accrued`, `--remainder`, `--selftest` | `SELFTEST_OK=4/4` | `integration/greenchat/yield-reward-shadow.gs` |
| `batch13` | `gs_greenchat_mjs_evm_fee_components` | 111 | `--eval`, `--selftest` | `SELFTEST_OK=4/4` | `-` |
| `batch14` | `gs_greenchat_mjs_privacy_policy` | 98 | `--default`, `--effective`, `--selftest` | `SELFTEST_OK=8/8` | `-` |
| `batch15` | `gs_greenchat_mjs_gusd_risk` | 173 | `--eval`, `--selftest` | `SELFTEST_OK=5/5` | `-` |
| `batch16` | `gs_greenchat_mjs_economic_policy` | 131 | `--env`, `--par`, `--reserve`, `--selftest`, `--withdraw` | `SELFTEST_OK=8/8` | `-` |
| `batch17` | `gs_greenchat_mjs_yield_eligibility` | 128 | `--eval`, `--selftest` | `SELFTEST_OK=5/5` | `-` |
| `batch18` | `gs_greenchat_mjs_chain_destination` | 128 | `--eval`, `--selftest` | `SELFTEST_OK=6/6` | `-` |
| `batch19` | `gs_greenchat_mjs_conference_auth` | 151 | `--selftest`, `--token`, `--url` | `SELFTEST_OK=7/7` | `-` |
| `batch20` | `gs_greenchat_mjs_util_text` | 144 | `--selftest`, `--strip`, `--surrogate`, `--trunc` | `SELFTEST_OK=6/6` | `-` |
| `batch21` | `gs_greenchat_mjs_pow` | 121 | `--selftest`, `--verify` | `SELFTEST_OK=5/5` | `-` |
| `batch22` | `gs_greenchat_mjs_bot_scopes` | 79 | `--bit`, `--mask`, `--selftest` | `SELFTEST_OK=5/5` | `-` |
| `batch23` | `gs_greenchat_mjs_social_content` | 119 | `--audience`, `--media`, `--selftest`, `--ttl` | `SELFTEST_OK=7/7` | `-` |
| `batch24` | `gs_greenchat_mjs_offgrid_keys` | 120 | `--b64`, `--bind`, `--kid`, `--selftest` | `SELFTEST_OK=8/8` | `-` |
| `batch25` | `gs_greenchat_mjs_reaction_policy` | 117 | `--bidi`, `--ctrl`, `--page-int`, `--selftest`, `--trim` | `SELFTEST_OK=7/7` | `-` |
| `batch26` | `gs_greenchat_mjs_message_contract` | 113 | `--b64pos`, `--mime`, `--phys`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch27` | `gs_greenchat_mjs_wallet_settlement` | 125 | `--escrow`, `--payout`, `--selftest`, `--tier` | `SELFTEST_OK=7/7` | `-` |
| `batch28` | `gs_greenchat_mjs_geo_region` | 128 | `--match-v4`, `--parse-v4`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch29` | `gs_greenchat_mjs_imagesize` | 130 | `--dims`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch30` | `gs_greenchat_mjs_exact_amount` | 108 | `--i64`, `--parse-int`, `--scale-ok`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch31` | `gs_greenchat_mjs_fee_policy` | 115 | `--class`, `--selftest`, `--split-fee`, `--wd-total` | `SELFTEST_OK=7/7` | `-` |
| `batch32` | `gs_greenchat_mjs_p2p_merchant_schedule` | 107 | `--in-window`, `--selftest`, `--tz-check`, `--window-ok` | `SELFTEST_OK=7/7` | `-` |
| `batch33` | `gs_greenchat_mjs_green_assets` | 59 | `--mode`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch34` | `gs_greenchat_mjs_asset_network` | 113 | `--is-internal-gusd`, `--is-internal-gusd-null`, `--legacy-chain`, `--legacy-chain-null`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch35` | `gs_greenchat_mjs_client_op_id` | 121 | `--exact`, `--exact-nonstring`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch36` | `gs_greenchat_mjs_call_id` | 86 | `--from-hex`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch37` | `gs_greenchat_mjs_dispute_http_errors` | 87 | `--selftest`, `--status` | `SELFTEST_OK=7/7` | `-` |
| `batch38` | `gs_greenchat_mjs_ledger_bounds` | 108 | `--money-bigint`, `--money-other`, `--rowid`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch39` | `gs_greenchat_mjs_telegram_compat` | 86 | `--id-num`, `--id-other`, `--id-str`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch40` | `gs_greenchat_mjs_qr_login_link` | 153 | `--selftest`, `--token`, `--verified` | `SELFTEST_OK=7/7` | `-` |
| `batch41` | `gs_greenchat_mjs_notify_render` | 94 | `--mode`, `--render`, `--selftest`, `--stored-mode` | `SELFTEST_OK=7/7` | `-` |
| `batch42` | `gs_greenchat_mjs_sticker_cutout` | 92 | `--blend`, `--ratio-valid`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch43` | `gs_greenchat_mjs_message_request_contract` | 123 | `--draft-gen`, `--kind-mime`, `--physical`, `--pos-int`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch44` | `gs_greenchat_mjs_utxo` | 119 | `--fee`, `--select`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch45` | `gs_greenchat_mjs_external_market_quote_policy` | 108 | `--selftest`, `--status` | `SELFTEST_OK=7/7` | `-` |
| `batch46` | `gs_greenchat_mjs_account_suspension` | 137 | `--reason`, `--selftest`, `--verdict` | `SELFTEST_OK=7/7` | `-` |
| `batch47` | `gs_greenchat_mjs_device_label` | 166 | `--label`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch48` | `gs_greenchat_mjs_netguard` | 230 | `--check`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch49` | `gs_greenchat_mjs_diag_redact` | 300 | `--mask`, `--redact`, `--sanitize`, `--selftest` | `SELFTEST_OK=7/7` | `-` |
| `batch50` | `gs_greenchat_mjs_solvency_merkle_sum` | 179 | `--leaf`, `--node`, `--selftest`, `--unary` | `SELFTEST_OK=5/5` | `-` |
| `batch53` | `gs_greenchat_mjs_totp` | 194 | `--b32-enc`, `--selftest`, `--totp`, `--verify-step` | `SELFTEST_OK=5/5` | `-` |
