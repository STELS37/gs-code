# Pure-GS Src Bundle 2 (`/tmp/gs-staging-src-bundle-2/`)

Compiled on `stack101-s3-unblock/gen4` (`zero-libc`, static ELF64, `DYN_SEC=0`, `DYN_INTERP=0`, `DET=true`, `env -i PATH=""`).

| Kernel | Source module | Size (ELF) | ELF SHA-256 | ABI | Parity (vs Node.js) | Speedup vs cold Node.js |
|---|---|---:|---|---|---|---|
| `native_state_kernel.elf` | `src/native-state.mjs` (66,227 B, 1,097 L) | 17,632 B | `8750743ea0c9f0c1c94ba07571c1312eace580a2f1406810f0355d7c13ea2a11` | `16×i64 → i64` (`op=1..4`) | `186/186 PASS` | `33.57×` (100.01 ms vs 3,357.69 ms / 100×) |
| `native_proof_kernel.elf` | `src/native-proof.mjs` (310,624 B, 5,669 L) | 4,832 B | `0cd62cd2f6717021c9a09f420b922cfd9db6e8911b86846b26235eb7a2fa97ff` | `16×i64 → i64` (`op=1..4`) | `220/220 PASS` | `30.72×` (96.89 ms vs 2,976.30 ms / 100×) |
| `native_seq_demand_kernel.elf` | `src/native-sequence-demand.mjs` (204,693 B, 3,639 L) | 9,216 B | `565c1c4e9b588918e6ed802aa9a1c9fbd78e4631baa3fd2cba5c0ce073d90126` | `16×i64 → i64` (`op=1..4`) | `335/335 PASS` | `26.07×` (171.75 ms vs 4,478.19 ms / 100×) |

## Remaining I/O & Runtime Dependencies
- `native-state.mjs`: expression parsing/translation (`compileNativeState`, `translate`), `WeakMap` caches (`plans`, `verifiedPlans`, `admissibleStates`, `typedStates`), `hashObject`/SHA-256, `structuredClone`, `evaluateNative`, async `verifyNativeStateEvolution`.
- `native-proof.mjs`: AST/graph normalization (`buildPlans`, `semanticInterfaceView`, `normalizeCollection`), `WeakMap`/`Map` caches, `hashObject`/SHA-256, external SMT solver (`z3`), witness decoding/evaluation (`decodeNativeValue`, `evaluateNativeGraph`), certificate I/O.
- `native-sequence-demand.mjs`: persistent sequence trees (`native-persistent-sequence.mjs`), observation packing/repair (`native-read-observation.mjs`), `WeakMap` caches (`observedScalarExecutors`), planners (`additivePlan`, `relativePlan`, `orderedPlan`), execution/metrics wrappers (`createNativeSequenceExecution`, `runNativeSequenceDemand`).

## Source `.gs` Files
- `src/native_state_kernel.gs` (7,092 B): `a9b53471c745ed8ca6d1db646329c42d6d04d44ee1c9cfb0e0a9c8ace489f9be`
- `src/native_proof_kernel.gs` (2,681 B): `b77f3638597065ba0d1b0c31ef7e083ed868f06d31b1a4ea73eff4a1a0b975b3`
- `src/native_seq_demand_kernel.gs` (4,246 B): `fde94edb97227d866cef5eba1ea972e187ee8a170df0fbcb63fa3138d4d33a34`
