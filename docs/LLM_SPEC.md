# GS Core v2 Language Spec (LLM Compact Edition)

## Core Contract
- Pure expression language with static 64-bit signed `int` and deterministic zero-libc ELF64 output.
- Empty-env invocation fails closed (exit code 2 on empty, truncated, or malformed binary input).

## Register ABI & Grammar
- Function signature: `fn name(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int) -> int = expr;`
- Branching: `(cond) ? true_branch : false_branch` (pure expression, no imperative blocks).
- Direct stdin/stdout wire format: `<6q` input returning `<q` output (zero heap allocation).
- Avoid computed arithmetic inside comparison operands in direct machine-word mode; compare inputs directly.

## Live Native CLI Surface (85 native commands)
native-app-checkpoint, native-app-checkpoint-query, native-app-desktop, native-app-init, native-app-ir, native-app-raster, native-app-serve, native-app-terminal, native-certificate, native-certificate-check, native-check, native-check-ir, native-converge, native-deployment, native-directory, native-emit-js, native-emit-thumb, native-emit-x86, native-firmware, native-firmware-check, native-gguf-generate, native-gguf-info, native-gguf-moe, native-gguf-project, native-gguf-qwen4-prefix, native-gguf-recurrent, native-http-linux, native-http-linux-check, native-ir, native-linux, native-linux-check, native-linux-frontend, native-linux-frontend-check, native-linux-sign, native-linux-signature-check, native-llama2c, native-machine, native-machine-check, native-machine-region-check, native-optimization, native-physical, native-physical-batch-check, native-physical-batch-plan, native-physical-batch-run, native-physical-check, native-physical-emit, native-physical-ir, native-physical-run, native-relation-certificate-check, native-relations-checkpoint, native-relations-init, native-relations-ir, native-render, native-repair, native-run, native-source-import, native-source-knowledge, native-source-switch, native-source-translation, native-source-view, native-state-apply, native-state-check, native-state-checkpoint, native-state-evolve, native-state-init, native-state-migrate, native-state-preview, native-state-prune, native-state-run, native-state-status, native-store-compact, native-store-export, native-store-init, native-store-migrate, native-store-stats, native-store-storage, native-submit, native-tensor-batch, native-tensor-calibrate, native-tensor-compare, native-tensor-decoder, native-tensor-ir, native-tensor-pack, native-tensor-placement-profile, native-tensor-run

## Verification Workflow
1. Build: `gs-code native-linux <src> <entry> <out>`
2. Proof check: `gs-code native-linux-check <src> <entry> <out>`
3. Determinism: two independent builds produce byte-identical outputs.
4. Hygiene: empty-env fail-closed probes return exit code 2; zero file-descriptor leaks.

## Monolithic `gs` CLI Flags (Live on `gs`, Not `gs-code`)
- `gs --det-compile <src.gs> <out.elf> [flags...]`: deterministic standalone compilation.
- `gs --bootstrap`: runs two-generation fixed-point bootstrap verification.
