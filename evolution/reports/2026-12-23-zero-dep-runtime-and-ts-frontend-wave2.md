# Evolution Report: Zero-Dependency Runtime Core, Wave 18 Bootstrap Repair & Zero-Dep TS Frontend Wave 2

Date: 2026-12-23

## Verified Outcomes

1. **Zero-Dependency Module Identity & Runtime Sealing (`d0a962f`)**:
   - Replaced `typescript` runtime parsing in `src/native-module-identity.mjs` and `scripts/seal-native-runtime.mjs` with a zero-dependency lexical/ESM scanner (`scanModuleSource`).
   - Verified 445-module exact identity parity (`mismatchesCount: 0`), `2.98x` speedup (`4520.5ms -> 1515.8ms`), and exact seal match (`226` source files, tree `b7259292ee785c17c0cbd5736abeb7bf3a30d3a7`).

2. **Wave 18 Self-Host Bootstrap Repair (`src/generated/native-*-linux.elf`)**:
   - Diagnosed `exit 3` failure in `scripts/gs-selfhost-compile.sh` / `scripts/gs-selfhost-bootstrap.sh` caused by stale pre-Wave-18 ELFs in untracked `src/generated/` mismatched against Wave 18 `262144`/`524288` arena geometry.
   - Installed the 5 SHA-256-verified Wave 18 `g3-*.elf` bit-exact fixpoint binaries into `src/generated/`.
   - Verified `test/native-zero-dependency-audit.test.mjs`, `test/zero-dep-adapters.test.mjs`, `test/native-formula-checker-invariants.test.mjs`, `test/evolution-economy.test.mjs`: **17/17 PASS** (including full zero-Node.js `dispute-rules.gs` compilation and `Gen 1 == Gen 2` bit-exact self-hosting bootstrap).

3. **Zero-Dependency TS-Subset Frontend Wave 2 & `compileMigratedToLinuxElf` Zero-Dep Fix**:
   - Fixed a silent `node_modules/typescript` fallback leak in `src/migration-native-elf.mjs`: `compileMigratedToLinuxElf` now respects `tsFrontend` (`"zero"` / `"auto"` / `"tsc"`, `GS_TS_FRONTEND`) and uses `parseZeroTs` + `lowerZeroTsFunction` + `transpileZeroTs` without loading `typescript`.
   - Extended `src/adapters/typescript-zero-frontend.mjs` with 6 zero-proof-weakening unlocks:
     1. Top-level `const` capture (`constDeclMap`, `usedAuxDecls` in `closureSource`).
     2. Generic type argument skipping on `new Set<T>([...])`.
     3. Anchored ASCII regex `.test(x)` (`totalMax <= 20` cap to prevent prover blowup on 64-char hex regexes).
     4. `CONST_ARR.includes(x)` (`as const` / `Object.freeze`) and `CONST_SET.has(x)`.
     5. String methods: `startsWith`, `endsWith`, and dynamic `slice(a0, a1)`.
     6. `isNeverHelperCall`, leading void guard-helper inlining (`extractGuardHelperReqs`, depth <= 4), and trailing `if (ok) return x; throw ...` precondition extraction.
   - **Measured on GreenChat Core (`295` `.ts` files, `2,874` functions) in an isolated environment with ZERO `node_modules` (`GS_TS_FRONTEND=zero`)**:
     - `verifiedElf`: **`145 -> 174`** (`+29`, `+20.0%`), `residentElfs: 78`, `pureGsElfs: 22`, `zeroDependencyElfs: 174`, `proofFailed: 0`, wall time **`7.73s`**.
   - **Verified `test/zero-dep-ts-frontend.test.mjs`**: **3/3 PASS** with zero `node_modules` (`test ! -e node_modules`).
