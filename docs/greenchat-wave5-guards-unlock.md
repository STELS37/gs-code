# GreenChat Zero-Rewrite Wave 5B Unlock (`180 → 214` standalone, `180 → 219` merged with Wave 5A regex)

**Prototype location**: `/tmp/gs-gc-wave5-guards/` (merged cleanly with concurrent Wave 5A `parseSimpleAnchoredRegex` into live `/srv/projects/gs-code`)
**Patch**: `docs/greenchat-wave5-guards-unlock.patch` (`src/adapters/typescript-migration.mjs`, `src/migration-native-elf.mjs`)

## Summary

| Metric | Baseline (`7de2d04` / `98be73a`) | Wave 5B Standalone | Merged Live (5A + 5B) | Total Delta |
| --- | ---: | ---: | ---: | ---: |
| `totalFunctions` | 3,348 | 3,348 | 3,348 | 0 |
| `verifiedElf` | **180** | **214** (+34) | **219** | **+39 (+21.7%)** |
| `zeroDependencyElfs` | **180** | **214** (+34) | **219** | **+39** |
| `residentElfs` | 75 | **90** (+15) | **94** | **+19** |
| `pureGsElfs` | 25 | 25 | 25 | 0 |
| `candidateGsIr` | 5 | 7 | 6 | +1 |
| `proofFailed` | 1 | 3 | 3 | +2 |
| `retainedHost` | 3,162 | **3,124** (-38) | **3,120** | **-42** |
| `elfCoveragePct` | 5.4% | **6.4%** | **6.5%** | **+1.1 pp** |
| `gsIrCoveragePct` | 5.5% | **6.6%** | **6.7%** | **+1.2 pp** |
| `totalElfBytes` | 379,666 | 435,067 | **451,604** | **+71,938 B** |

## Minimal Zero-Proof-Weakening Changes (2 Files)

1. **`src/adapters/typescript-migration.mjs`**:
   - **Always-throwing guard helpers (`fail(...)`, `configError(...)`, `quoteError(...)`, `allowanceFail(...)`)**: `isAlwaysThrowingFn` + `isSingleThrow` recognize pure always-throwing helpers (including `if (bad) fail(...)` and `if (bad) return fail(...)`), adding them to `scope.dependencies` for exact differential JS closure parity.
   - **Leading pure validator call hoisting (`hoistValidatorCall` + `lowerVoidValidator`)**: Standalone leading validator calls (e.g., `assertAssetScale(scale);`, `validatePolicy(...)`) hoist callee `requires` into caller `guardReqs` with exact parameter substitution.
   - **Trailing-throw after guarded-return chain**: `if (c1) return e1; ...; throw ...;` lowers to `requires (c1 || ...)` + exact conditional expression, unlocking `evm_fee_components.ts::evmFeeModel` and `btc_rpc.ts::expectedGenesisHash`.
   - **Exact integer division & BigInt constant folding**:
     - Recognizes `BigInt(x) / BigInt(y)` as exact `BigInt` division (`dispute_jury.ts::candidateLostDisputeBp`).
     - Folds bounded exact BigInt `**`, `<<`, `>>` constants (`exact_amount.ts::assertSqliteInt64` with `2n ** 63n`).
     - Lowers exact `Math.floor(a / b)` and `Math.ceil(a / b)` on integer operands (`price_marks.ts::markBucket`, `webhooks.ts::webhookAddressAttemptBudget`).
   - **Type predicate return types**: Non-asserting TypeScript type predicates (`x is T`) lower to `bool`.
   - **Precondition callee reachability**: `lower()` traverses `[t.body, ...(t.requires ?? [])]` so any callee referenced in `requires` receives a canonical `nativeNames` allocation.
   - **Clean 3-way merge with concurrent Wave 5A (`parseSimpleAnchoredRegex`)**: Preserves anchored regex `.test()` lowering with zero lost edits.
2. **`src/migration-native-elf.mjs`**:
   - **Fingerprint fix on `inlineRegionEntry`**: Replaces `renderNativeSource({...loweredProgram, functions: otherFns})` (which carried a stale `semanticHash` after dropping `entry`) with `otherFns.map(f => renderNativeDeclaration(f)).join("\n")`, eliminating all `GS native IR fingerprint mismatch` failures.
   - **Bool ABI `inlineRegionEntry` support**: Enables `inlineRegionEntry` even when `needsBoolAbi` is true via `substBools(inlinedBodyStr)`.
   - **Strictly post-proof helper inlining for ELF lowering**: Exclusively *after* `session.status()` proves all functions with helper `requires` intact (`!anyBad && targetProven`), if `compileNativeLinuxExecutable` fails with `callee preconditions need a checked physical call`, inlines proven internal helpers into `elfTarget` to build `elfProgram`, then compiles and independently verifies `elfProgram` (`verifyNativeLinuxExecutable` + determinism + `auditZeroDependencyElf`). Unproved callers (`requiredQuoteReserve`, `safeScale`, `targetRewardFromBalanceTime`) remain `proof-failed` with zero proof weakening.

## Verification Results (Live `/srv/projects/gs-code`)

- **Node regression suites** (`test/migration.test.mjs`, `test/migration-text-region-elf.test.mjs`, `test/native-rodata-segments.test.mjs`): **`23/23 PASS` (`0 fail`)**.
- **Live x86-64 CPU parity & OOD trap safety** (`/tmp/gs-gc-wave5-merged/verify_live.mjs`): **`13/13 ELFs PASS (41 CPU parity cases, 15 OOD guard traps exit=3), 0 FAIL`**:
  - `gcoins.ts::derivedUsdPriceNano` (`1,522 B`, `scalar-i64-v1`, parity `3/3`, OOD `2/2` exit `3`, `zeroDep=true`)
  - `fx_rates.ts::gusdNanoToQuoteNano` (`1,437 B`, `scalar-i64-v1`, parity `3/3`, OOD `2/2` exit `3`, `zeroDep=true`)
  - `money.ts::notional` (`1,437 B`, `scalar-i64-v1`, parity `3/3`, OOD `2/2` exit `3`, `zeroDep=true`)
  - `dispute_jury.ts::candidateLostDisputeBp` (`1,410 B`, `scalar-i64-v1`, parity `3/3`, `zeroDep=true`)
  - `evm_fee_components.ts::evmFeeModel` (`2,010 B`, `region-utf16le-v1`, parity `4/4`, OOD `1/1` exit `3`, `zeroDep=true`)
  - `btc_rpc.ts::expectedGenesisHash` (`7,070 B`, `region-utf16le-v1`, parity `2/2`, OOD `2/2` exit `3`, `zeroDep=true`)
  - `exact_amount.ts::assertSqliteInt64` (`349 B`, `scalar-i64-v1`, parity `4/4`, `zeroDep=true`)
  - `price_marks.ts::markBucket` (`1,154 B`, `scalar-i64-v1`, parity `4/4`, `zeroDep=true`)
  - `webhooks.ts::webhookAddressAttemptBudget` (`1,843 B`, `scalar-i64-v1`, parity `3/3`, `zeroDep=true`)
  - `uniswap_v3_quotes.ts::positive` (`361 B`, `scalar-i64-v1`, parity `3/3`, OOD `2/2` exit `3`, `zeroDep=true`)
  - `mexc_spot_execution_adapter.ts::timeout` (`370 B`, `scalar-i64-v1`, parity `3/3`, OOD `2/2` exit `3`, `zeroDep=true`)
  - `purchase_intent_store.ts::rowNumber` (`1,746 B`, `resident-u16-v1`, parity `3/3`, `zeroDep=true`)
  - `yield_benchmark_shadow.ts::aprBp` (`1,812 B`, `resident-u16-v1`, parity `3/3`, OOD `2/2` exit `3`, `zeroDep=true`)
- **Remaining genuine blockers (unweakened)**:
  - `proofFailed (3)`: `chain_amount_units.ts::safeScale` (`failed`), `external_market_exposure_policy.ts::requiredQuoteReserve` (`unknown`), `yield_policy.ts::targetRewardFromBalanceTime` (`unknown`).
  - `candidateGsIr (6)`: 4 functions hitting `integer expression exceeds exact i64 range` (`green_oracle.ts::deviationBps`, `money.ts::fiatMinorToNano`, `money.ts::fiatNanoToUsdNano`, `pets.ts::decay`, `swaps.ts::calculateSwapAmount`), `ton_shared.ts::uint64` (machine equivalence unproved), `utxo.ts::utxoTransactionFee` (loop/recurrence lowering).
