// gs_diff_receipt_engine.gs
// Deterministic zero-libc pure-GS Proof-Carrying Diff Receipt generator & verifier.
// Unified effect lattice (4f712df7):
//   EF_TIME=8, EF_FS_RO=16, EF_FS_RW=32, EF_NET_TCP=64, EF_MEM=128, EF_PROC=256
//   EFF_ALL = 504
//
// Scalar ABI (8 int64 inputs -> 1 int64 result):
//   mode:         0 = selftest (positive + mutation checks)
//                 1 = gen_receipt_tag
//                 2 = verify receipt
//                 3 = gen_bpf_digest
//   symbol_h:     31-bit non-zero symbol SHA-256 folded digest
//   law_h:        31-bit non-zero law proof hash digest
//   eff_mask:     declared effect bitmask (subset of EFF_ALL=504)
//   bpf_dig:      31-bit seccomp BPF digest
//   replay_h:     31-bit non-zero deterministic replay hash digest
//   allowed_mask: policy upper-bound effect bitmask
//   expect_tag:   expected receipt tag for verify mode
//
// Return codes (mode 0 / mode 2):
//   0  = PASS
//   10 = ERR_SELFTEST_FAIL
//   11 = ERR_EFFECT_LEAK
//   12 = ERR_SECCOMP_MISMATCH
//   13 = ERR_LAW_PROOF_INVALID
//   14 = ERR_REPLAY_MISMATCH
//   15 = ERR_RECEIPT_TAG_TAMPER
//   16 = ERR_INVALID_MODE

fn dr_mask31(x:int) -> int
  = x & 2147483647;

fn dr_eff_all() -> int
  = 504;

fn dr_bpf_digest(eff_mask:int) -> int
  = dr_mask31(((eff_mask * 2654435761) ^ 1013904223) + (eff_mask * 131));

fn dr_mix(acc:int, v:int, k:int) -> int
  = dr_mask31((acc * 16777619) ^ (dr_mask31(v) + k));

fn dr_tag(symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int) -> int
  = dr_mix(
      dr_mix(
        dr_mix(
          dr_mix(
            dr_mix(216613626, symbol_h, 17),
            law_h, 31),
          eff_mask, 53),
        bpf_dig, 97),
      replay_h, 193);

fn dr_verify(symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int, allowed_mask:int, expect_tag:int) -> int
  = (symbol_h <= 0 || law_h <= 0) ? 13 :
    ((replay_h <= 0) ? 14 :
    ((eff_mask < 0 || ((eff_mask & (dr_eff_all() ^ 2147483647)) != 0) ||
      allowed_mask < 0 || ((eff_mask & (allowed_mask ^ 2147483647)) != 0)) ? 11 :
    ((bpf_dig != dr_bpf_digest(eff_mask)) ? 12 :
    ((expect_tag != dr_tag(symbol_h, law_h, eff_mask, bpf_dig, replay_h)) ? 15 : 0))));

fn dr_selftest() -> int
  = (dr_verify(101, 202, 24, dr_bpf_digest(24), 303, 504, dr_tag(101, 202, 24, dr_bpf_digest(24), 303)) != 0) ? 10 :
    ((dr_verify(101, 202, 64, dr_bpf_digest(64), 303, 24, dr_tag(101, 202, 64, dr_bpf_digest(64), 303)) != 11) ? 10 :
    ((dr_verify(101, 202, 512, dr_bpf_digest(512), 303, 1023, dr_tag(101, 202, 512, dr_bpf_digest(512), 303)) != 11) ? 10 :
    ((dr_verify(101, 202, 24, dr_bpf_digest(24) ^ 1, 303, 504, dr_tag(101, 202, 24, dr_bpf_digest(24) ^ 1, 303)) != 12) ? 10 :
    ((dr_verify(101, 0, 24, dr_bpf_digest(24), 303, 504, dr_tag(101, 0, 24, dr_bpf_digest(24), 303)) != 13) ? 10 :
    ((dr_verify(101, 202, 24, dr_bpf_digest(24), 0, 504, dr_tag(101, 202, 24, dr_bpf_digest(24), 0)) != 14) ? 10 :
    ((dr_verify(101, 202, 24, dr_bpf_digest(24), 303, 504, dr_tag(101, 202, 24, dr_bpf_digest(24), 303) ^ 7) != 15) ? 10 : 0))))));

fn gs_diff_receipt_engine_eval(mode:int, symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int, allowed_mask:int, expect_tag:int) -> int
  = (mode == 0) ? dr_selftest() :
    ((mode == 1) ? dr_tag(symbol_h, law_h, eff_mask, bpf_dig, replay_h) :
    ((mode == 2) ? dr_verify(symbol_h, law_h, eff_mask, bpf_dig, replay_h, allowed_mask, expect_tag) :
    ((mode == 3) ? dr_bpf_digest(eff_mask) : 16)));
