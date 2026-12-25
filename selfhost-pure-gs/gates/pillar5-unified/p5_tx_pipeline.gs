// Pillar 5 Unified Transaction Orchestrator / Dispatcher (Pure-GS, Zero-Libc)
// Combines all 4 Pillar 5 gate contracts into a single deterministic fail-closed
// transaction verdict (COMMIT_ALLOW=0 vs ROLLBACK=1 with pre-patch hash restoration):
//   Stage 1: Law + Witness + Topology Invariants (codes 5001..5301)
//   Stage 2: Law Patch Contract Clauses (binds/when/must/forbid/witness, codes 5401..5405)
//   Stage 3: Machine / Protocol FSM Static Verifier (<=8 states, codes 6001..6005)
//   Stage 4: Deterministic Replay Trace Verifier (golden model + digests, codes 7001..7005)
//
// Zero-libc Region ABI (stdin: u64(48) + 48 x i32 LE = 200 B; stdout: 48 x i32 LE = 192 B):
//   gs_driver_p3.elf --det-compile p5_tx_pipeline.gs p5_tx_pipeline.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 48,0,0 --region-result
//
// Input frame slots mirror the 3 underlying gate ABIs 1:1:
//   [0..15]  Stage 1+2 (p5_law_patch_guard / p5_law_witness_gate frame):
//     [0]  region          : 0=GLOBAL, 1=RU, 2=EU, 3=US
//     [1]  transport       : 1=Direct, 2=QUIC, 3=DPI_BYPASS
//     [2]  edge_src        : 1=Ingress, 2=Policy, 3=Tunnel, 4=Egress
//     [3]  edge_dst        : 1=Ingress, 2=Policy, 3=Tunnel, 4=Egress
//     [4]  pick            : 1=PrimaryA, 2=SecondaryB
//     [5]  rtt_a           : primary RTT ms
//     [6]  rtt_b           : secondary RTT ms
//     [7]  quic_ok         : 0=blocked, 1=healthy
//     [8]  loss_pct        : packet loss percent (0..100)
//     [9]  law_flags       : bit0=enforce_mvpn_match, bit1=strict_topo
//     [10] clauses_mask    : bit0=binds, bit1=when, bit2=must, bit3=forbid, bit4=witness (31=all)
//     [11] bound_fn_id     : declared function id in binds:
//     [12] expected_fn_id  : target function id being patched
//     [13] pre_patch_hash  : deterministic hash before patch
//     [14] post_patch_hash : deterministic hash proposed by patch
//     [15] reserved        : 0
//   [16..31] Stage 3 (p5_fsm_protocol_gate frame):
//     [16] state_count     : 1..8
//     [17] init_state      : 0..state_count-1
//     [18] terminal_mask   : bitmask of terminal states
//     [19..26] adj_row0..adj_row7 : outgoing transition bitmasks
//     [27] check_edge_src  : optional static edge src (-1 to skip)
//     [28] check_edge_dst  : optional static edge dst
//     [29] fsm_flags       : bit0=enforce_closed_alphabet
//     [30..31] reserved    : 0
//   [32..47] Stage 4 (p5_replay_trace_gate frame):
//     [32] trace_id        : unique positive trace id (> 0)
//     [33] law_hash_exp    : expected law-set hash tag
//     [34] law_hash_obs    : observed law-set hash tag
//     [35] elf_hash_exp    : expected reference ELF64 hash tag
//     [36] elf_hash_obs    : observed candidate ELF64 hash tag
//     [37..40] obs_w0..w3  : observed output words
//     [41..44] exp_w0..w3  : golden expected output words
//     [45] replay_flags    : bit0=enforce_law_hash, bit1=enforce_elf_hash, bit2=check_mvpn_golden
//     [46] mvpn_packed     : pick(0..3) | (quic_ok<<4) | (loss_pct<<8) | (rtt<<16)
//     [47] reserved        : 0
//
// Output frame words:
//   [0]  tx_decision          : 0=COMMIT_ALLOW, 1=ROLLBACK
//   [1]  failed_stage         : 0=NONE, 1=LAW_WITNESS, 2=PATCH_CONTRACT, 3=FSM_PROTOCOL, 4=REPLAY_TRACE
//   [2]  error_code           : 0=OK, else exact failing code (5001..5405, 6001..6005, 7001..7005)
//   [3]  rollback_action      : 0=NONE, 1=RESTORE_PRE_PATCH_HASH
//   [4]  active_hash          : post_patch_hash on COMMIT_ALLOW, pre_patch_hash on ROLLBACK
//   [5]  stages_passed        : 0..4 (4 on COMMIT_ALLOW)
//   [6]  stages_mask          : bit0=law_witness, bit1=patch_contract, bit2=fsm_protocol, bit3=replay_trace (15=all)
//   [7]  stage1_code          : 0 or 5001..5301
//   [8]  stage2_code          : 0 or 5401..5405
//   [9]  stage3_code          : 0 or 6001..6005
//   [10] stage4_code          : 0 or 7001..7005
//   [11] fsm_reachable_mask   : bitmask of reachable FSM states
//   [12] fsm_deadlock_mask    : bitmask of non-terminal deadlock states
//   [13] replay_mismatch_mask : bitmask of divergent replay words (bit0..bit3)
//   [14] replay_obs_digest    : 31-bit FNV-style mix of obs_w0..obs_w3
//   [15] tx_magic             : 55050
//   [16] replay_exp_digest    : 31-bit FNV-style mix of exp_w0..exp_w3
//   [17] clauses_mask         : echoed 5-bit patch contract clauses mask
//   [18] pre_patch_hash       : echoed pre_patch_hash
//   [19] post_patch_hash      : echoed post_patch_hash
//   [20] tx_version           : 1
//   [21] fail_closed          : 0 on COMMIT_ALLOW, 1 on ROLLBACK
//   [22] abi_words            : 48

fn p5u_mvpn_transport(pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int) -> int =
  let rtt = pick == 2 ? rtt_b : rtt_a in
  quic_ok == 1 && loss_pct <= 5 && rtt <= 200 ? 2 :
  (quic_ok == 0 || loss_pct >= 15 ? 3 : 1);

fn p5u_stage1_law(region:int, transport:int, src:int, dst:int, pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int, flags:int) -> int =
  let enforce_match = flags & 1 in
  let strict_topo = (flags >> 1) & 1 in
  let model_tr = p5u_mvpn_transport(pick, rtt_a, rtt_b, quic_ok, loss_pct) in
  region < 0 || region > 3 ? 5001 :
  (transport < 1 || transport > 3 ? 5002 :
  (region == 1 && transport == 1 ? 5101 :
  (region == 1 && transport == 2 ? 5102 :
  (src < 1 || src > 4 || dst < 1 || dst > 4 ? 5202 :
  (src == 1 && dst == 3 ? 5201 :
  (strict_topo == 1 && src == 1 && dst == 4 ? 5203 :
  (enforce_match == 1 && transport != model_tr ? 5301 : 0)))))));

fn p5u_stage2_clauses(clauses_mask:int, bound_fn_id:int, expected_fn_id:int) -> int =
  (clauses_mask & 1) == 0 ? 5401 :
  (bound_fn_id != expected_fn_id ? 5402 :
  ((clauses_mask & 16) == 0 ? 5403 :
  ((clauses_mask & 2) == 0 ? 5404 :
  (((clauses_mask & 4) == 0 || (clauses_mask & 8) == 0) ? 5405 : 0))));

fn p5u_fsm_step(reach:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
  reach |
  ((reach & 1) != 0 ? a0 : 0) |
  ((reach & 2) != 0 ? a1 : 0) |
  ((reach & 4) != 0 ? a2 : 0) |
  ((reach & 8) != 0 ? a3 : 0) |
  ((reach & 16) != 0 ? a4 : 0) |
  ((reach & 32) != 0 ? a5 : 0) |
  ((reach & 64) != 0 ? a6 : 0) |
  ((reach & 128) != 0 ? a7 : 0);

fn p5u_fsm_pick(s:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
  s == 0 ? a0 : (s == 1 ? a1 : (s == 2 ? a2 : (s == 3 ? a3 :
  (s == 4 ? a4 : (s == 5 ? a5 : (s == 6 ? a6 : (s == 7 ? a7 : 0)))))));

fn p5u_fsm_dead(s:int, n:int, term_mask:int, row:int) -> int =
  let bit = 1 << s in
  s < n && (term_mask & bit) == 0 && row == 0 ? bit : 0;

fn p5u_fsm_unk(s:int, n:int, valid_mask:int, row:int) -> int =
  let bit = 1 << s in
  s < n && (row & (row ^ valid_mask)) != 0 ? bit : 0;

fn p5u_rep_mix(h:int, x:int) -> int =
  ((h ^ x) * 16777619) & 2147483647;

fn p5u_rep_digest(w0:int, w1:int, w2:int, w3:int) -> int =
  let h0 = 2166136261 & 2147483647 in
  p5u_rep_mix(p5u_rep_mix(p5u_rep_mix(p5u_rep_mix(h0, w0), w1), w2), w3);

fn p5u_tx_main(buf: ints) -> ints =
  // Stage 1 + 2: Law/Witness & Patch Guard
  let region = ints_get(buf, 0, 0) in
  let transport = ints_get(buf, 1, 0) in
  let src = ints_get(buf, 2, 0) in
  let dst = ints_get(buf, 3, 0) in
  let pick = ints_get(buf, 4, 0) in
  let rtt_a = ints_get(buf, 5, 0) in
  let rtt_b = ints_get(buf, 6, 0) in
  let quic_ok = ints_get(buf, 7, 0) in
  let loss_pct = ints_get(buf, 8, 0) in
  let law_flags = ints_get(buf, 9, 0) in
  let clauses_mask = ints_get(buf, 10, 0) in
  let bound_fn_id = ints_get(buf, 11, 0) in
  let expected_fn_id = ints_get(buf, 12, 0) in
  let pre_hash = ints_get(buf, 13, 0) in
  let post_hash = ints_get(buf, 14, 0) in
  let s1_code = p5u_stage1_law(region, transport, src, dst, pick, rtt_a, rtt_b, quic_ok, loss_pct, law_flags) in
  let s2_code = p5u_stage2_clauses(clauses_mask, bound_fn_id, expected_fn_id) in

  // Stage 3: Machine / Protocol FSM (<= 8 states)
  let fn_n = ints_get(buf, 16, 0) in
  let fn_init = ints_get(buf, 17, 0) in
  let fn_term = ints_get(buf, 18, 0) in
  let a0 = ints_get(buf, 19, 0) in
  let a1 = ints_get(buf, 20, 0) in
  let a2 = ints_get(buf, 21, 0) in
  let a3 = ints_get(buf, 22, 0) in
  let a4 = ints_get(buf, 23, 0) in
  let a5 = ints_get(buf, 24, 0) in
  let a6 = ints_get(buf, 25, 0) in
  let a7 = ints_get(buf, 26, 0) in
  let e_src = ints_get(buf, 27, -1) in
  let e_dst = ints_get(buf, 28, 0) in
  let f_flags = ints_get(buf, 29, 0) in
  let valid_mask = fn_n >= 1 && fn_n <= 8 ? ((1 << fn_n) - 1) : 0 in
  let cfg_ok = fn_n >= 1 && fn_n <= 8 && fn_init >= 0 && fn_init < fn_n ? 1 : 0 in
  let term_bad = cfg_ok == 1 && (fn_term & (fn_term ^ valid_mask)) != 0 ? 1 : 0 in
  let r0 = cfg_ok == 1 ? (1 << fn_init) : 0 in
  let r1 = p5u_fsm_step(r0, a0, a1, a2, a3, a4, a5, a6, a7) in
  let r2 = p5u_fsm_step(r1, a0, a1, a2, a3, a4, a5, a6, a7) in
  let r3 = p5u_fsm_step(r2, a0, a1, a2, a3, a4, a5, a6, a7) in
  let r4 = p5u_fsm_step(r3, a0, a1, a2, a3, a4, a5, a6, a7) in
  let r5 = p5u_fsm_step(r4, a0, a1, a2, a3, a4, a5, a6, a7) in
  let r6 = p5u_fsm_step(r5, a0, a1, a2, a3, a4, a5, a6, a7) in
  let r7 = p5u_fsm_step(r6, a0, a1, a2, a3, a4, a5, a6, a7) in
  let reach = r7 & valid_mask in
  let unreach = valid_mask & (valid_mask ^ reach) in
  let dead = cfg_ok == 1 ?
    (p5u_fsm_dead(0, fn_n, fn_term, a0) | p5u_fsm_dead(1, fn_n, fn_term, a1) |
     p5u_fsm_dead(2, fn_n, fn_term, a2) | p5u_fsm_dead(3, fn_n, fn_term, a3) |
     p5u_fsm_dead(4, fn_n, fn_term, a4) | p5u_fsm_dead(5, fn_n, fn_term, a5) |
     p5u_fsm_dead(6, fn_n, fn_term, a6) | p5u_fsm_dead(7, fn_n, fn_term, a7)) : 0 in
  let unk = cfg_ok == 1 && (f_flags & 1) != 0 ?
    (p5u_fsm_unk(0, fn_n, valid_mask, a0) | p5u_fsm_unk(1, fn_n, valid_mask, a1) |
     p5u_fsm_unk(2, fn_n, valid_mask, a2) | p5u_fsm_unk(3, fn_n, valid_mask, a3) |
     p5u_fsm_unk(4, fn_n, valid_mask, a4) | p5u_fsm_unk(5, fn_n, valid_mask, a5) |
     p5u_fsm_unk(6, fn_n, valid_mask, a6) | p5u_fsm_unk(7, fn_n, valid_mask, a7)) : 0 in
  let edge_ok = e_src == -1 ? 1 :
    (e_src >= 0 && e_src < fn_n && e_dst >= 0 && e_dst < fn_n &&
     ((p5u_fsm_pick(e_src, a0, a1, a2, a3, a4, a5, a6, a7) & (1 << e_dst)) != 0) ? 1 : 0) in
  let s3_code = cfg_ok == 0 ? 6001 :
    ((term_bad != 0 || unk != 0) ? 6002 :
    (unreach != 0 ? 6003 :
    (dead != 0 ? 6004 :
    (edge_ok == 0 ? 6005 : 0)))) in

  // Stage 4: Deterministic Replay Trace Verifier
  let trace_id = ints_get(buf, 32, 0) in
  let law_exp = ints_get(buf, 33, 0) in
  let law_obs = ints_get(buf, 34, 0) in
  let elf_exp = ints_get(buf, 35, 0) in
  let elf_obs = ints_get(buf, 36, 0) in
  let ow0 = ints_get(buf, 37, 0) in
  let ow1 = ints_get(buf, 38, 0) in
  let ow2 = ints_get(buf, 39, 0) in
  let ow3 = ints_get(buf, 40, 0) in
  let ew0 = ints_get(buf, 41, 0) in
  let ew1 = ints_get(buf, 42, 0) in
  let ew2 = ints_get(buf, 43, 0) in
  let ew3 = ints_get(buf, 44, 0) in
  let rp_flags = ints_get(buf, 45, 0) in
  let mp = ints_get(buf, 46, 0) in
  let m_pick = mp & 3 in
  let m_quic = (mp >> 4) & 1 in
  let m_loss = (mp >> 8) & 255 in
  let m_rtt = (mp >> 16) & 65535 in
  let m_exp = p5u_mvpn_transport(m_pick, m_rtt, m_rtt, m_quic, m_loss) in
  let mm = (ow0 != ew0 ? 1 : 0) | (ow1 != ew1 ? 2 : 0) | (ow2 != ew2 ? 4 : 0) | (ow3 != ew3 ? 8 : 0) in
  let obs_dig = p5u_rep_digest(ow0, ow1, ow2, ow3) in
  let exp_dig = p5u_rep_digest(ew0, ew1, ew2, ew3) in
  let s4_code = trace_id <= 0 ? 7001 :
    (((rp_flags & 1) != 0 && law_obs != law_exp) ? 7002 :
    (((rp_flags & 2) != 0 && elf_obs != elf_exp) ? 7003 :
    (mm != 0 ? 7004 :
    (((rp_flags & 4) != 0 && ow0 != m_exp) ? 7005 : 0)))) in

  // Aggregate fail-closed transaction verdict
  let stages_mask =
    (s1_code == 0 ? 1 : 0) |
    (s2_code == 0 ? 2 : 0) |
    (s3_code == 0 ? 4 : 0) |
    (s4_code == 0 ? 8 : 0) in
  let stages_passed =
    (s1_code == 0 ? 1 : 0) +
    (s2_code == 0 ? 1 : 0) +
    (s3_code == 0 ? 1 : 0) +
    (s4_code == 0 ? 1 : 0) in
  let failed_stage =
    s1_code != 0 ? 1 :
    (s2_code != 0 ? 2 :
    (s3_code != 0 ? 3 :
    (s4_code != 0 ? 4 : 0))) in
  let err_code =
    s1_code != 0 ? s1_code :
    (s2_code != 0 ? s2_code :
    (s3_code != 0 ? s3_code :
    (s4_code != 0 ? s4_code : 0))) in
  let decision = err_code == 0 ? 0 : 1 in
  let active_hash = decision == 0 ? post_hash : pre_hash in

  let b0 = ints_set(buf, 0, decision) in
  let b1 = ints_set(b0, 1, failed_stage) in
  let b2 = ints_set(b1, 2, err_code) in
  let b3 = ints_set(b2, 3, decision) in
  let b4 = ints_set(b3, 4, active_hash) in
  let b5 = ints_set(b4, 5, stages_passed) in
  let b6 = ints_set(b5, 6, stages_mask) in
  let b7 = ints_set(b6, 7, s1_code) in
  let b8 = ints_set(b7, 8, s2_code) in
  let b9 = ints_set(b8, 9, s3_code) in
  let b10 = ints_set(b9, 10, s4_code) in
  let b11 = ints_set(b10, 11, reach) in
  let b12 = ints_set(b11, 12, dead) in
  let b13 = ints_set(b12, 13, mm) in
  let b14 = ints_set(b13, 14, obs_dig) in
  let b15 = ints_set(b14, 15, 55050) in
  let b16 = ints_set(b15, 16, exp_dig) in
  let b17 = ints_set(b16, 17, clauses_mask) in
  let b18 = ints_set(b17, 18, pre_hash) in
  let b19 = ints_set(b18, 19, post_hash) in
  let b20 = ints_set(b19, 20, 1) in
  let b21 = ints_set(b20, 21, decision) in
  ints_set(b21, 22, 48);
