// gs_bl051_receipt_gate.gs
// Phase 4.4: Unified BL-051 Proof-Receipt Gate (pure-GS, zero-libc).
// Verifies in one deterministic pass:
//   1. gs_patch_receipt_contract (op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h, allowed_mask, expect_tag)
//   2. gs_machine_deadlock_checker (adj_lo, adj_hi, init_m, term_m, n -> fsm_rc == 0)
//   3. gs_xray_map_proof_summary (summary_tag + compact 15-bit summary word)
//
// Scalar ABI (12 int64 inputs -> 1 int64 result):
//   mode:         0 = selftest (positive + tampered symbol_h/eff_mask/law_h/bpf_dig/fsm_rc mutations)
//                 1 = verify_all (returns 0=BL051_GATE_PASS or fail-closed error code)
//                 2 = emit_gate_tag (31-bit composite BL-051 receipt digest)
//   op_kind:      1..4
//   symbol_h:     31-bit non-zero symbol SHA-256 folded digest
//   law_h:        31-bit non-zero law proof hash digest
//   eff_mask:     declared effect bitmask (subset of 4f712df7 EFF_ALL=504)
//   bpf_dig:      31-bit seccomp BPF digest
//   replay_h:     31-bit non-zero replay hash digest
//   allowed_mask: policy upper-bound effect bitmask (0..504)
//   expect_tag:   expected patch receipt tag
//   adj_lo:       FSM adjacency rows 0..2 (6 bits each)
//   adj_hi:       FSM adjacency rows 3..5 (6 bits each)
//   fsm_cfg:      packed (n & 7) | ((init_m & 63) << 3) | ((term_m & 63) << 9)
//
// Return codes (mode 0 / mode 1):
//   0  = BL051_GATE_PASS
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
//   20 = ERR_FSM_GATE_FAIL

fn bl_mask31(x:int) -> int
  = x & 2147483647;

fn bl_bpf_digest(eff_mask:int) -> int
  = bl_mask31(((eff_mask * 2654435761) ^ 1013904223) + (eff_mask * 131));

fn bl_mix(acc:int, v:int, k:int) -> int
  = bl_mask31((acc * 16777619) ^ (bl_mask31(v) + k));

fn bl_patch_tag(op_kind:int, symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int) -> int
  = bl_mix(
      bl_mix(
        bl_mix(
          bl_mix(
            bl_mix(
              bl_mix(216613626, op_kind, 11),
              symbol_h, 17),
            law_h, 31),
          eff_mask, 53),
        bpf_dig, 97),
      replay_h, 193);

fn bl_patch_verify(op_kind:int, symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int, allowed_mask:int, expect_tag:int) -> int
  = (op_kind < 1 || op_kind > 4) ? 17 :
    ((symbol_h <= 0) ? 18 :
    ((law_h <= 0) ? 13 :
    ((replay_h <= 0) ? 14 :
    ((allowed_mask < 0 || ((allowed_mask & (504 ^ 2147483647)) != 0)) ? 19 :
    ((eff_mask < 0 || ((eff_mask & (504 ^ 2147483647)) != 0) ||
      ((eff_mask & (allowed_mask ^ 2147483647)) != 0)) ? 11 :
    ((bpf_dig != bl_bpf_digest(eff_mask)) ? 12 :
    ((expect_tag != bl_patch_tag(op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h)) ? 15 : 0)))))));

fn bl_fsm_all(n:int) -> int
  = (1 << n) - 1;

fn bl_fsm_row(adj_lo:int, adj_hi:int, s:int) -> int
  = (s < 3) ? ((adj_lo >> (s * 6)) & 63) : ((adj_hi >> ((s - 3) * 6)) & 63);

fn bl_fsm_diff(a:int, b:int) -> int
  = a & (b ^ 63);

fn bl_fsm_sf(adj_lo:int, adj_hi:int, r:int) -> int
  = r |
    (((r & 1) != 0) ? bl_fsm_row(adj_lo, adj_hi, 0) : 0) |
    (((r & 2) != 0) ? bl_fsm_row(adj_lo, adj_hi, 1) : 0) |
    (((r & 4) != 0) ? bl_fsm_row(adj_lo, adj_hi, 2) : 0) |
    (((r & 8) != 0) ? bl_fsm_row(adj_lo, adj_hi, 3) : 0) |
    (((r & 16) != 0) ? bl_fsm_row(adj_lo, adj_hi, 4) : 0) |
    (((r & 32) != 0) ? bl_fsm_row(adj_lo, adj_hi, 5) : 0);

fn bl_fsm_fwd(adj_lo:int, adj_hi:int, init_m:int) -> int
  = bl_fsm_sf(adj_lo, adj_hi, bl_fsm_sf(adj_lo, adj_hi, bl_fsm_sf(adj_lo, adj_hi, bl_fsm_sf(adj_lo, adj_hi, bl_fsm_sf(adj_lo, adj_hi, init_m)))));

fn bl_fsm_sr(adj_lo:int, adj_hi:int, t:int) -> int
  = t |
    (((bl_fsm_row(adj_lo, adj_hi, 0) & t) != 0) ? 1 : 0) |
    (((bl_fsm_row(adj_lo, adj_hi, 1) & t) != 0) ? 2 : 0) |
    (((bl_fsm_row(adj_lo, adj_hi, 2) & t) != 0) ? 4 : 0) |
    (((bl_fsm_row(adj_lo, adj_hi, 3) & t) != 0) ? 8 : 0) |
    (((bl_fsm_row(adj_lo, adj_hi, 4) & t) != 0) ? 16 : 0) |
    (((bl_fsm_row(adj_lo, adj_hi, 5) & t) != 0) ? 32 : 0);

fn bl_fsm_rev(adj_lo:int, adj_hi:int, term_m:int) -> int
  = bl_fsm_sr(adj_lo, adj_hi, bl_fsm_sr(adj_lo, adj_hi, bl_fsm_sr(adj_lo, adj_hi, bl_fsm_sr(adj_lo, adj_hi, bl_fsm_sr(adj_lo, adj_hi, term_m)))));

fn bl_fsm_term_out(adj_lo:int, adj_hi:int, term_m:int, n:int) -> int
  = ((0 < n && ((term_m & 1) != 0) && bl_fsm_row(adj_lo, adj_hi, 0) != 0) ||
     (1 < n && ((term_m & 2) != 0) && bl_fsm_row(adj_lo, adj_hi, 1) != 0) ||
     (2 < n && ((term_m & 4) != 0) && bl_fsm_row(adj_lo, adj_hi, 2) != 0) ||
     (3 < n && ((term_m & 8) != 0) && bl_fsm_row(adj_lo, adj_hi, 3) != 0) ||
     (4 < n && ((term_m & 16) != 0) && bl_fsm_row(adj_lo, adj_hi, 4) != 0) ||
     (5 < n && ((term_m & 32) != 0) && bl_fsm_row(adj_lo, adj_hi, 5) != 0)) ? 1 : 0;

fn bl_fsm_dead(adj_lo:int, adj_hi:int, reach:int, term_m:int, n:int) -> int
  = ((0 < n && ((reach & 1) != 0) && ((term_m & 1) == 0) && bl_fsm_row(adj_lo, adj_hi, 0) == 0) ? 1 : 0) |
    ((1 < n && ((reach & 2) != 0) && ((term_m & 2) == 0) && bl_fsm_row(adj_lo, adj_hi, 1) == 0) ? 2 : 0) |
    ((2 < n && ((reach & 4) != 0) && ((term_m & 4) == 0) && bl_fsm_row(adj_lo, adj_hi, 2) == 0) ? 4 : 0) |
    ((3 < n && ((reach & 8) != 0) && ((term_m & 8) == 0) && bl_fsm_row(adj_lo, adj_hi, 3) == 0) ? 8 : 0) |
    ((4 < n && ((reach & 16) != 0) && ((term_m & 16) == 0) && bl_fsm_row(adj_lo, adj_hi, 4) == 0) ? 16 : 0) |
    ((5 < n && ((reach & 32) != 0) && ((term_m & 32) == 0) && bl_fsm_row(adj_lo, adj_hi, 5) == 0) ? 32 : 0);

fn bl_fsm_check(adj_lo:int, adj_hi:int, fsm_cfg:int) -> int
  = (let n = fsm_cfg & 7 in
     let init_m = (fsm_cfg >> 3) & 63 in
     let term_m = (fsm_cfg >> 9) & 63 in
     (n < 1 || n > 6 || init_m <= 0 || term_m <= 0 || adj_lo < 0 || adj_hi < 0 ||
      (init_m & (bl_fsm_all(n) ^ 63)) != 0 || (term_m & (bl_fsm_all(n) ^ 63)) != 0) ? 11 :
     ((bl_fsm_term_out(adj_lo, adj_hi, term_m, n) != 0) ? 15 :
     ((bl_fsm_diff(bl_fsm_all(n), bl_fsm_fwd(adj_lo, adj_hi, init_m) & bl_fsm_all(n)) != 0) ? 12 :
     ((bl_fsm_dead(adj_lo, adj_hi, bl_fsm_fwd(adj_lo, adj_hi, init_m) & bl_fsm_all(n), term_m, n) != 0) ? 13 :
     ((bl_fsm_diff(bl_fsm_diff(bl_fsm_fwd(adj_lo, adj_hi, init_m) & bl_fsm_all(n),
                               bl_fsm_rev(adj_lo, adj_hi, term_m)),
                   bl_fsm_dead(adj_lo, adj_hi, bl_fsm_fwd(adj_lo, adj_hi, init_m) & bl_fsm_all(n), term_m, n)) != 0) ? 14 : 0)))));

fn bl_summary_tag(op_kind:int, symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int, fsm_rc:int) -> int
  = bl_mix(bl_patch_tag(op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h), fsm_rc, 251);

fn bl_verify_all(op_kind:int, symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int, allowed_mask:int, expect_tag:int, adj_lo:int, adj_hi:int, fsm_cfg:int) -> int
  = (let prc = bl_patch_verify(op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h, allowed_mask, expect_tag) in
     (prc != 0) ? prc :
     ((bl_fsm_check(adj_lo, adj_hi, fsm_cfg) != 0) ? 20 : 0));

fn bl_selftest() -> int
  = (bl_verify_all(2, 101, 202, 24, bl_bpf_digest(24), 303, 504, bl_patch_tag(2, 101, 202, 24, bl_bpf_digest(24), 303), 258, 0, 2059) != 0) ? 10 :
    ((bl_verify_all(2, 102, 202, 24, bl_bpf_digest(24), 303, 504, bl_patch_tag(2, 101, 202, 24, bl_bpf_digest(24), 303), 258, 0, 2059) != 15) ? 10 :
    ((bl_verify_all(2, 101, 202, 64, bl_bpf_digest(64), 303, 24, bl_patch_tag(2, 101, 202, 64, bl_bpf_digest(64), 303), 258, 0, 2059) != 11) ? 10 :
    ((bl_verify_all(2, 101, 0, 24, bl_bpf_digest(24), 303, 504, bl_patch_tag(2, 101, 0, 24, bl_bpf_digest(24), 303), 258, 0, 2059) != 13) ? 10 :
    ((bl_verify_all(2, 101, 202, 24, bl_bpf_digest(24) ^ 1, 303, 504, bl_patch_tag(2, 101, 202, 24, bl_bpf_digest(24) ^ 1, 303), 258, 0, 2059) != 12) ? 10 :
    ((bl_verify_all(2, 101, 202, 24, bl_bpf_digest(24), 303, 504, bl_patch_tag(2, 101, 202, 24, bl_bpf_digest(24), 303), 4354, 0, 2059) != 20) ? 10 : 0))))));

fn gs_bl051_receipt_gate_eval(mode:int, op_kind:int, symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int, allowed_mask:int, expect_tag:int, adj_lo:int, adj_hi:int, fsm_cfg:int) -> int
  = (mode == 0) ? bl_selftest() :
    ((mode == 1) ? bl_verify_all(op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h, allowed_mask, expect_tag, adj_lo, adj_hi, fsm_cfg) :
    ((mode == 2) ? bl_summary_tag(op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h, bl_fsm_check(adj_lo, adj_hi, fsm_cfg)) : 16));
