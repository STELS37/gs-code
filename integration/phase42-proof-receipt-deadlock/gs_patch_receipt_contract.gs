// gs_patch_receipt_contract.gs
// Unified Proof-Carrying Diff Receipt contract for `gs patch` (pure-GS, zero-libc).
// Binds all 5 required patch-attestation fields + operation kind & policy ceiling:
//   symbol_sha256 (folded 31-bit non-zero digest)
//   law_proof_hash (folded 31-bit non-zero digest)
//   effect_mask (subset of unified 4f712df7 lattice EFF_ALL=504 AND policy allowed_mask)
//   seccomp_bpf_digest (must match deterministic BPF digest for effect_mask)
//   replay_hash (folded 31-bit non-zero digest)
//
// Scalar ABI (9 int64 inputs -> 1 int64 result):
//   mode:         0 = selftest (positive + single-field tamper/missing mutation suite)
//                 1 = emit_patch_receipt_tag
//                 2 = verify_patch_apply (fail-closed gate before `gs patch` mutates target)
//   op_kind:      1 = ADD_SYMBOL, 2 = REPLACE_BODY, 3 = REFACTOR_LAW, 4 = TIGHTEN_EFFECT
//   symbol_h:     31-bit non-zero symbol SHA-256 folded digest
//   law_h:        31-bit non-zero law proof hash digest
//   eff_mask:     declared effect bitmask (subset of EFF_ALL=504)
//   bpf_dig:      31-bit seccomp BPF digest
//   replay_h:     31-bit non-zero replay hash digest
//   allowed_mask: policy upper-bound effect bitmask (0..504)
//   expect_tag:   expected 31-bit patch receipt tag
//
// Return codes (mode 0 / mode 2):
//   0  = PATCH_ALLOW
//   10 = ERR_SELFTEST_FAIL
//   11 = ERR_EFFECT_LEAK
//   12 = ERR_SECCOMP_MISMATCH
//   13 = ERR_LAW_PROOF_INVALID
//   14 = ERR_REPLAY_MISMATCH
//   15 = ERR_RECEIPT_TAG_TAMPER
//   16 = ERR_INVALID_MODE
//   17 = ERR_INVALID_OP_KIND
//   18 = ERR_MISSING_SYMBOL_DIGEST
//   19 = ERR_INVALID_POLICY_MASK

fn pr_mask31(x:int) -> int
  = x & 2147483647;

fn pr_eff_all() -> int
  = 504;

fn pr_bpf_digest(eff_mask:int) -> int
  = pr_mask31(((eff_mask * 2654435761) ^ 1013904223) + (eff_mask * 131));

fn pr_mix(acc:int, v:int, k:int) -> int
  = pr_mask31((acc * 16777619) ^ (pr_mask31(v) + k));

fn pr_patch_tag(op_kind:int, symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int) -> int
  = pr_mix(
      pr_mix(
        pr_mix(
          pr_mix(
            pr_mix(
              pr_mix(216613626, op_kind, 11),
              symbol_h, 17),
            law_h, 31),
          eff_mask, 53),
        bpf_dig, 97),
      replay_h, 193);

fn pr_verify_patch(op_kind:int, symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int, allowed_mask:int, expect_tag:int) -> int
  = (op_kind < 1 || op_kind > 4) ? 17 :
    ((symbol_h <= 0) ? 18 :
    ((law_h <= 0) ? 13 :
    ((replay_h <= 0) ? 14 :
    ((allowed_mask < 0 || ((allowed_mask & (pr_eff_all() ^ 2147483647)) != 0)) ? 19 :
    ((eff_mask < 0 || ((eff_mask & (pr_eff_all() ^ 2147483647)) != 0) ||
      ((eff_mask & (allowed_mask ^ 2147483647)) != 0)) ? 11 :
    ((bpf_dig != pr_bpf_digest(eff_mask)) ? 12 :
    ((expect_tag != pr_patch_tag(op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h)) ? 15 : 0)))))));

fn pr_selftest() -> int
  = (pr_verify_patch(2, 101, 202, 24, pr_bpf_digest(24), 303, 504, pr_patch_tag(2, 101, 202, 24, pr_bpf_digest(24), 303)) != 0) ? 10 :
    ((pr_verify_patch(0, 101, 202, 24, pr_bpf_digest(24), 303, 504, pr_patch_tag(0, 101, 202, 24, pr_bpf_digest(24), 303)) != 17) ? 10 :
    ((pr_verify_patch(2, 0, 202, 24, pr_bpf_digest(24), 303, 504, pr_patch_tag(2, 0, 202, 24, pr_bpf_digest(24), 303)) != 18) ? 10 :
    ((pr_verify_patch(2, 101, 0, 24, pr_bpf_digest(24), 303, 504, pr_patch_tag(2, 101, 0, 24, pr_bpf_digest(24), 303)) != 13) ? 10 :
    ((pr_verify_patch(2, 101, 202, 24, pr_bpf_digest(24), 0, 504, pr_patch_tag(2, 101, 202, 24, pr_bpf_digest(24), 0)) != 14) ? 10 :
    ((pr_verify_patch(2, 101, 202, 24, pr_bpf_digest(24), 303, 512, pr_patch_tag(2, 101, 202, 24, pr_bpf_digest(24), 303)) != 19) ? 10 :
    ((pr_verify_patch(2, 101, 202, 64, pr_bpf_digest(64), 303, 24, pr_patch_tag(2, 101, 202, 64, pr_bpf_digest(64), 303)) != 11) ? 10 :
    ((pr_verify_patch(2, 101, 202, 24, pr_bpf_digest(24) ^ 1, 303, 504, pr_patch_tag(2, 101, 202, 24, pr_bpf_digest(24) ^ 1, 303)) != 12) ? 10 :
    ((pr_verify_patch(2, 101, 202, 24, pr_bpf_digest(24), 303, 504, pr_patch_tag(2, 101, 202, 24, pr_bpf_digest(24), 303) ^ 1) != 15) ? 10 : 0))))))));

fn gs_patch_receipt_contract_eval(mode:int, op_kind:int, symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int, allowed_mask:int, expect_tag:int) -> int
  = (mode == 0) ? pr_selftest() :
    ((mode == 1) ? pr_patch_tag(op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h) :
    ((mode == 2) ? pr_verify_patch(op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h, allowed_mask, expect_tag) : 16));
