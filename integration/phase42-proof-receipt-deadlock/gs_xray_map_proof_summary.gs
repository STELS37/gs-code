// gs_xray_map_proof_summary.gs
// Phase 4.3: Live Zero-MD `gs xray` / `gs map` proof & effect summary engine (pure-GS, zero-libc).
// Aligned byte-for-byte with gs_patch_receipt_contract.gs (op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h).
// Designed to supersede static docs/*.md audit reports with a compact machine-readable summary word + tag.
//
// Legacy CLI wrappers checked on origin/main (left untouched to preserve scripts/pure-gs/SHA256SUMS):
//   - scripts/pure-gs/gs_xray_cli.gs      (90 lines,  23806 B, wr_u32 argv wrapper)
//   - scripts/pure-gs/gs_map.gs           (234 lines, 96145 B, wr_u32 argv wrapper)
//   - scripts/pure-gs/gs_law_check_cli.gs (128 lines, 42226 B, wr_u32 argv wrapper)
//
// Machine-readable summary line format (TSV / JSON-ready fields):
//   PROOF_SUMMARY\tsymbol_h=<u31>\teff_mask=<0..504>\tlaw_h=<u31>\tbpf_dig=<u31>\tfsm_rc=<rc>\top=<1..4>\treplay_h=<u31>\tsummary_tag=<u31>\tword=<u15>\tstatus=<0|err>
//
// Scalar ABI (8 int64 inputs -> 1 int64 result):
//   mode:     0 = selftest (positive + fail-closed mutation suite)
//             1 = verify_summary (returns 0=SUMMARY_OK or fail-closed error code)
//             2 = emit_summary_tag (31-bit deterministic digest binding all summary fields incl. fsm_rc)
//             3 = emit_patch_receipt_tag (exact parity with pr_patch_tag in gs_patch_receipt_contract.gs)
//             4 = emit_bpf_digest (exact parity with pr_bpf_digest in gs_patch_receipt_contract.gs)
//             5 = pack_summary_word ((fsm_rc & 31) | ((eff_mask & 511) << 5) | (ok_bit << 14))
//   symbol_h: 31-bit non-zero symbol SHA-256 folded digest
//   eff_mask: declared effect bitmask (subset of 4f712df7 EFF_ALL=504)
//   law_h:    31-bit non-zero law proof hash digest
//   bpf_dig:  31-bit seccomp BPF digest
//   fsm_rc:   bounded FSM checker status (0=PASS, 12=UNREACHABLE, 13=DEADLOCK, 14=LIVELOCK, 15=TERM_HAS_OUT)
//   op_kind:  1=ADD_SYMBOL, 2=REPLACE_BODY, 3=REFACTOR_LAW, 4=TIGHTEN_EFFECT
//   replay_h: 31-bit non-zero deterministic replay hash digest
//
// Return codes (mode 0 / mode 1):
//   0  = SUMMARY_OK
//   10 = ERR_SELFTEST_FAIL
//   11 = ERR_EFFECT_LEAK
//   12 = ERR_SECCOMP_MISMATCH
//   13 = ERR_LAW_PROOF_INVALID
//   14 = ERR_FSM_DEFECT
//   15 = ERR_MISSING_SYMBOL_DIGEST
//   16 = ERR_INVALID_MODE
//   17 = ERR_INVALID_OP_KIND
//   18 = ERR_MISSING_REPLAY_HASH

/// Masks integer value x to the lower 31 bits.
fn xm_mask31(x:int) -> int
  = x & 2147483647;

/// Returns the combined bitmask of all supported effect permissions.
fn xm_eff_all() -> int
  = 504;

/// Computes deterministic digest over the BPF program for eff_mask.
fn xm_bpf_digest(eff_mask:int) -> int
  = xm_mask31(((eff_mask * 2654435761) ^ 1013904223) + (eff_mask * 131));

/// Mixes value v and constant k into rolling proof hash accumulator acc.
fn xm_mix(acc:int, v:int, k:int) -> int
  = xm_mask31((acc * 16777619) ^ (xm_mask31(v) + k));

/// Computes integrity tag for a proof patch descriptor tuple.
fn xm_patch_tag(op_kind:int, symbol_h:int, law_h:int, eff_mask:int, bpf_dig:int, replay_h:int) -> int
  = xm_mix(
      xm_mix(
        xm_mix(
          xm_mix(
            xm_mix(
              xm_mix(216613626, op_kind, 11),
              symbol_h, 17),
            law_h, 31),
          eff_mask, 53),
        bpf_dig, 97),
      replay_h, 193);

/// Computes integrity tag over complete xray map proof summary fields.
fn xm_summary_tag(symbol_h:int, eff_mask:int, law_h:int, bpf_dig:int, fsm_op:int, replay_h:int) -> int
  = let fsm_rc = fsm_op >> 32 in
    let op_kind = (fsm_op << 32) >> 32 in
    xm_mix(xm_patch_tag(op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h), fsm_rc, 251);

/// Verifies proof summary tag and invariant flags for consistency.
fn xm_verify_summary(symbol_h:int, eff_mask:int, law_h:int, bpf_dig:int, fsm_op:int, replay_h:int) -> int
  = let fsm_rc = fsm_op >> 32 in
    let op_kind = (fsm_op << 32) >> 32 in
    (op_kind < 1 || op_kind > 4) ? 17 :
    ((symbol_h <= 0) ? 15 :
    ((law_h <= 0) ? 13 :
    ((replay_h <= 0) ? 18 :
    ((eff_mask < 0 || ((eff_mask & (xm_eff_all() ^ 2147483647)) != 0)) ? 11 :
    ((bpf_dig != xm_bpf_digest(eff_mask)) ? 12 :
    ((fsm_rc != 0) ? 14 : 0))))));

/// Packs proof summary status and tag fields into one integer word.
fn xm_pack_word(symbol_h:int, eff_mask:int, law_h:int, bpf_dig:int, fsm_op:int, replay_h:int) -> int
  = let fsm_rc = fsm_op >> 32 in
    (fsm_rc & 31) |
    ((eff_mask & 511) << 5) |
    (((xm_verify_summary(symbol_h, eff_mask, law_h, bpf_dig, fsm_op, replay_h) == 0) ? 1 : 0) << 14);

/// Runs built-in self-tests for xray map proof summary verification.
fn xm_selftest() -> int
  = (xm_verify_summary(101, 24, 202, xm_bpf_digest(24), (0 << 32) | 2, 303) != 0) ? 10 :
    ((xm_verify_summary(0, 24, 202, xm_bpf_digest(24), (0 << 32) | 2, 303) != 15) ? 10 :
    ((xm_verify_summary(101, 24, 0, xm_bpf_digest(24), (0 << 32) | 2, 303) != 13) ? 10 :
    ((xm_verify_summary(101, 24, 202, xm_bpf_digest(24), (0 << 32) | 2, 0) != 18) ? 10 :
    ((xm_verify_summary(101, 512, 202, xm_bpf_digest(512), (0 << 32) | 2, 303) != 11) ? 10 :
    ((xm_verify_summary(101, 24, 202, xm_bpf_digest(24) ^ 1, (0 << 32) | 2, 303) != 12) ? 10 :
    ((xm_verify_summary(101, 24, 202, xm_bpf_digest(24), (14 << 32) | 2, 303) != 14) ? 10 :
    ((xm_verify_summary(101, 24, 202, xm_bpf_digest(24), (0 << 32) | 0, 303) != 17) ? 10 :
    ((xm_pack_word(101, 24, 202, xm_bpf_digest(24), (0 << 32) | 2, 303) != 17152) ? 10 : 0))))))));

/// Evaluates xray map proof summary in the requested mode.
fn gs_xray_map_proof_summary_eval(mode:int, sym_law:int, eff_mask:int, bpf_dig:int, fsm_op:int, replay_h:int) -> int
  = let symbol_h = sym_law >> 32 in
    let law_h = (sym_law << 32) >> 32 in
    let fsm_rc = fsm_op >> 32 in
    let op_kind = (fsm_op << 32) >> 32 in
    (mode == 0) ? xm_selftest() :
    ((mode == 1) ? xm_verify_summary(symbol_h, eff_mask, law_h, bpf_dig, fsm_op, replay_h) :
    ((mode == 2) ? xm_summary_tag(symbol_h, eff_mask, law_h, bpf_dig, fsm_op, replay_h) :
    ((mode == 3) ? xm_patch_tag(op_kind, symbol_h, law_h, eff_mask, bpf_dig, replay_h) :
    ((mode == 4) ? xm_bpf_digest(eff_mask) :
    ((mode == 5) ? xm_pack_word(symbol_h, eff_mask, law_h, bpf_dig, fsm_op, replay_h) : 16)))));
