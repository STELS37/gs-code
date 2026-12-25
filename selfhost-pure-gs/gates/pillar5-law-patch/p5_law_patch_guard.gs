// Pillar 5 Zero-MD Law + Witness Patch Enforcement Guard (Pure-GS, Zero-Libc)
//
// Enforces all 5 Pillar 5 `law` contract clauses (`binds:`, `when:`, `must:`,
// `forbid:`, `witness:`), topology edge invariants, mvpn_v326_transport witness
// parity, and counterexample rollback payload BEFORE commit.
//
// ABI: stdin = u64(16) + 16 x i32 LE; stdout = 16 x i32 LE (64 bytes).
//
// Input words (16 x i32 via ints_get):
//   [0]  region          : 0=GLOBAL, 1=RU, 2=EU, 3=US
//   [1]  transport       : 1=Direct, 2=QUIC, 3=DPI_BYPASS
//   [2]  edge_src        : 1=Ingress, 2=Policy, 3=Tunnel, 4=Egress
//   [3]  edge_dst        : 1=Ingress, 2=Policy, 3=Tunnel, 4=Egress
//   [4]  pick            : 1=PrimaryA, 2=SecondaryB
//   [5]  rtt_a           : RTT ms for primary
//   [6]  rtt_b           : RTT ms for secondary
//   [7]  quic_ok         : 0=blocked, 1=healthy
//   [8]  loss_pct        : packet loss percent (0..100)
//   [9]  flags           : bit0=enforce_mvpn_match, bit1=strict_topo
//   [10] clauses_mask    : bit0=binds, bit1=when, bit2=must, bit3=forbid, bit4=witness
//   [11] bound_fn_id     : bound function symbol id declared in `binds:`
//   [12] expected_fn_id  : target function symbol id being patched
//   [13] pre_patch_hash  : deterministic hash before patch
//   [14] post_patch_hash : deterministic hash proposed by patch
//   [15] mode            : 0=verify patch, 1=run built-in 16/16 positive+negative selftest
//
// Output words (16 x i32 via ints_set):
//   [0]  decision                    : 0=COMMIT_ALLOW, 1=REJECT_ROLLBACK
//   [1]  violation_code              : 0=OK, else exact code 5001..5405
//   [2]  law_id                      : 0=OK, 1=ru_dpi_bypass_mandatory, 2=ingress_forbid_tunnel, 3=domain_bounds, 4=mvpn_transport_drift, 5=contract_clauses
//   [3]  clauses_mask                : echoed 5-bit clauses mask (31=all present)
//   [4]  rollback_action             : 0=NONE, 1=RESTORE_PRE_PATCH_HASH
//   [5]  restored_hash               : pre_patch_hash on reject, post_patch_hash on allow
//   [6]  obs_region                  : observed region
//   [7]  obs_transport               : observed transport
//   [8]  exp_transport               : expected transport (3 for RU; model output if enforce_mvpn_match)
//   [9]  obs_edge_src                : observed source node
//   [10] obs_edge_dst                : observed target node
//   [11] checks_passed               : 6 on full pass
//   [12] patch_rejected_before_commit: 1 on reject, 0 on allow
//   [13] selftest_passed             : 16 when mode==1 passes
//   [14] selftest_total              : 16 when mode==1
//   [15] guard_magic                 : 55015

fn p5g_mvpn_v326_transport(pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int) -> int =
  let rtt = pick == 2 ? rtt_b : rtt_a in
  quic_ok == 1 && loss_pct <= 5 && rtt <= 200 ? 2 :
  (quic_ok == 0 || loss_pct >= 15 ? 3 : 1);

fn p5g_check_clauses(clauses_mask:int, bound_fn_id:int, expected_fn_id:int) -> int =
  (clauses_mask & 1) == 0 ? 5401 :
  (bound_fn_id != expected_fn_id ? 5402 :
  ((clauses_mask & 16) == 0 ? 5403 :
  ((clauses_mask & 2) == 0 ? 5404 :
  (((clauses_mask & 4) == 0 || (clauses_mask & 8) == 0) ? 5405 : 0))));

fn p5g_law_ru_dpi_bypass(region:int, transport:int) -> int =
  region == 1 ?
    (transport == 1 ? 5101 :
    (transport == 2 ? 5102 : 0)) :
  0;

fn p5g_topo_invariant(src:int, dst:int, strict_topo:int) -> int =
  src < 1 || src > 4 || dst < 1 || dst > 4 ? 5202 :
  (src == 1 && dst == 3 ? 5201 :
  (strict_topo == 1 && src == 1 && dst == 4 ? 5203 : 0));

fn p5g_eval_code(
  region:int, transport:int, src:int, dst:int,
  pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int,
  flags:int, clauses_mask:int, bound_fn_id:int, expected_fn_id:int
) -> int =
  let enforce_match = flags & 1 in
  let strict_topo = (flags >> 1) & 1 in
  let model_tr = p5g_mvpn_v326_transport(pick, rtt_a, rtt_b, quic_ok, loss_pct) in
  let clause_err = p5g_check_clauses(clauses_mask, bound_fn_id, expected_fn_id) in
  let reg_err = region < 0 || region > 3 ? 5001 : 0 in
  let tr_err = transport < 1 || transport > 3 ? 5002 : 0 in
  let law_err = reg_err == 0 && tr_err == 0 ? p5g_law_ru_dpi_bypass(region, transport) : 0 in
  let topo_err = p5g_topo_invariant(src, dst, strict_topo) in
  let wit_err = enforce_match == 1 && transport != model_tr ? 5301 : 0 in
  clause_err != 0 ? clause_err :
  (reg_err != 0 ? reg_err :
  (tr_err != 0 ? tr_err :
  (law_err != 0 ? law_err :
  (topo_err != 0 ? topo_err :
  (wit_err != 0 ? wit_err : 0)))));

fn p5g_law_id(code:int) -> int =
  code == 0 ? 0 :
  (code == 5001 || code == 5002 ? 3 :
  (code == 5101 || code == 5102 ? 1 :
  (code == 5201 || code == 5202 || code == 5203 ? 2 :
  (code == 5301 ? 4 : 5))));

fn p5g_selftest_count() -> int =
  let t01 = p5g_eval_code(1, 3, 1, 2, 1, 40, 60, 0, 0, 1, 31, 7, 7) == 0 ? 1 : 0 in
  let t02 = p5g_eval_code(2, 2, 2, 3, 1, 50, 90, 1, 2, 1, 31, 7, 7) == 0 ? 1 : 0 in
  let t03 = p5g_eval_code(3, 1, 3, 4, 1, 80, 90, 1, 10, 1, 31, 7, 7) == 0 ? 1 : 0 in
  let t04 = p5g_eval_code(1, 3, 1, 2, 2, 40, 50, 1, 20, 1, 31, 7, 7) == 0 ? 1 : 0 in
  let t05 = p5g_eval_code(1, 1, 1, 2, 1, 40, 60, 0, 0, 0, 31, 7, 7) == 5101 ? 1 : 0 in
  let t06 = p5g_eval_code(1, 2, 1, 2, 1, 40, 60, 1, 0, 0, 31, 7, 7) == 5102 ? 1 : 0 in
  let t07 = p5g_eval_code(2, 2, 1, 3, 1, 40, 60, 1, 0, 0, 31, 7, 7) == 5201 ? 1 : 0 in
  let t08 = p5g_eval_code(2, 2, 0, 2, 1, 40, 60, 1, 0, 0, 31, 7, 7) == 5202 ? 1 : 0 in
  let t09 = p5g_eval_code(2, 2, 1, 4, 1, 40, 60, 1, 0, 2, 31, 7, 7) == 5203 ? 1 : 0 in
  let t10 = p5g_eval_code(9, 2, 1, 2, 1, 40, 60, 1, 0, 0, 31, 7, 7) == 5001 ? 1 : 0 in
  let t11 = p5g_eval_code(2, 9, 1, 2, 1, 40, 60, 1, 0, 0, 31, 7, 7) == 5002 ? 1 : 0 in
  let t12 = p5g_eval_code(2, 1, 1, 2, 1, 40, 60, 1, 2, 1, 31, 7, 7) == 5301 ? 1 : 0 in
  let t13 = p5g_eval_code(1, 3, 1, 2, 1, 40, 60, 0, 0, 1, 30, 7, 7) == 5401 ? 1 : 0 in
  let t14 = p5g_eval_code(1, 3, 1, 2, 1, 40, 60, 0, 0, 1, 31, 8, 7) == 5402 ? 1 : 0 in
  let t15 = p5g_eval_code(1, 3, 1, 2, 1, 40, 60, 0, 0, 1, 15, 7, 7) == 5403 ? 1 : 0 in
  let t16 = p5g_eval_code(1, 3, 1, 2, 1, 40, 60, 0, 0, 1, 27, 7, 7) == 5405 ? 1 : 0 in
  t01 + t02 + t03 + t04 + t05 + t06 + t07 + t08 +
  t09 + t10 + t11 + t12 + t13 + t14 + t15 + t16;

fn p5_law_patch_main(buf: ints) -> ints =
  let region = ints_get(buf, 0, 0) in
  let transport = ints_get(buf, 1, 0) in
  let src = ints_get(buf, 2, 0) in
  let dst = ints_get(buf, 3, 0) in
  let pick = ints_get(buf, 4, 0) in
  let rtt_a = ints_get(buf, 5, 0) in
  let rtt_b = ints_get(buf, 6, 0) in
  let quic_ok = ints_get(buf, 7, 0) in
  let loss_pct = ints_get(buf, 8, 0) in
  let flags = ints_get(buf, 9, 0) in
  let clauses_mask = ints_get(buf, 10, 0) in
  let bound_fn_id = ints_get(buf, 11, 0) in
  let expected_fn_id = ints_get(buf, 12, 0) in
  let pre_hash = ints_get(buf, 13, 0) in
  let post_hash = ints_get(buf, 14, 0) in
  let mode = ints_get(buf, 15, 0) in
  let enforce_match = flags & 1 in
  let strict_topo = (flags >> 1) & 1 in
  let model_tr = p5g_mvpn_v326_transport(pick, rtt_a, rtt_b, quic_ok, loss_pct) in
  let exp_tr = region == 1 ? 3 : (enforce_match == 1 ? model_tr : transport) in
  let clause_err = p5g_check_clauses(clauses_mask, bound_fn_id, expected_fn_id) in
  let reg_err = region < 0 || region > 3 ? 5001 : 0 in
  let tr_err = transport < 1 || transport > 3 ? 5002 : 0 in
  let law_err = reg_err == 0 && tr_err == 0 ? p5g_law_ru_dpi_bypass(region, transport) : 0 in
  let topo_err = p5g_topo_invariant(src, dst, strict_topo) in
  let wit_err = enforce_match == 1 && transport != model_tr ? 5301 : 0 in
  let code = p5g_eval_code(region, transport, src, dst, pick, rtt_a, rtt_b, quic_ok, loss_pct, flags, clauses_mask, bound_fn_id, expected_fn_id) in
  let passed =
    (clause_err == 0 ? 1 : 0) +
    (reg_err == 0 ? 1 : 0) +
    (tr_err == 0 ? 1 : 0) +
    (law_err == 0 ? 1 : 0) +
    (topo_err == 0 ? 1 : 0) +
    (wit_err == 0 ? 1 : 0) in
  let st_pass = mode == 1 ? p5g_selftest_count() : 0 in
  let st_tot = mode == 1 ? 16 : 0 in
  let decision = code == 0 ? 0 : 1 in
  let rb_action = code == 0 ? 0 : 1 in
  let restored = code == 0 ? post_hash : pre_hash in
  let b0 = ints_set(buf, 0, decision) in
  let b1 = ints_set(b0, 1, code) in
  let b2 = ints_set(b1, 2, p5g_law_id(code)) in
  let b3 = ints_set(b2, 3, clauses_mask) in
  let b4 = ints_set(b3, 4, rb_action) in
  let b5 = ints_set(b4, 5, restored) in
  let b6 = ints_set(b5, 6, region) in
  let b7 = ints_set(b6, 7, transport) in
  let b8 = ints_set(b7, 8, exp_tr) in
  let b9 = ints_set(b8, 9, src) in
  let b10 = ints_set(b9, 10, dst) in
  let b11 = ints_set(b10, 11, passed) in
  let b12 = ints_set(b11, 12, decision) in
  let b13 = ints_set(b12, 13, st_pass) in
  let b14 = ints_set(b13, 14, st_tot) in
  ints_set(b14, 15, 55015);
