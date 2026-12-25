// Pillar 5 Unified Law + Witness + Patch + Query Integration Gate (Pure-GS, Zero-Libc)
//
// Integrates `p5_law_witness_gate` (df6b5650, magic 55005, codes 5001..5301) and
// Pillar 5 `law` contract clauses (`binds:`, `when:`, `must:`, `forbid:`, `witness:`,
// codes 5401..5405) into a single deterministic query/patch invariant verifier.
//
// Build (zero-libc static ELF64, DET=true, INTERP=0 DYNAMIC=0 NEEDED=0):
//   selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
//     p5_law_patch_query_gate.gs p5_law_patch_query_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --region-result
//
// ABI: stdin = u64(16) + 16 x i32 LE (72 bytes); stdout = 16 x i32 LE (64 bytes).
//
// Input words (16 x i32 via ints_get):
//   [0]  region          : 0=GLOBAL, 1=RU, 2=EU, 3=US
//   [1]  transport       : 1=Direct, 2=QUIC, 3=DPI_BYPASS (matches mvpn_v326_transport)
//   [2]  edge_src        : 1=Ingress, 2=Policy, 3=Tunnel, 4=Egress
//   [3]  edge_dst        : 1=Ingress, 2=Policy, 3=Tunnel, 4=Egress
//   [4]  pick            : relay pick (1 or 2)
//   [5]  rtt_a           : relay A RTT ms
//   [6]  rtt_b           : relay B RTT ms
//   [7]  quic_ok         : 0=blocked, 1=healthy
//   [8]  loss_pct        : packet loss % (0..100)
//   [9]  flags           : bit0=enforce_mvpn_match, bit1=strict_topo
//   [10] clauses_mask    : bit0=binds, bit1=when, bit2=must, bit3=forbid, bit4=witness (31=all)
//   [11] bound_fn_id     : symbol id declared in `binds:`
//   [12] expected_fn_id  : target function symbol id for query/patch
//   [13] pre_patch_hash  : deterministic hash before patch
//   [14] post_patch_hash : deterministic hash proposed by patch
//   [15] mode            : 0=QUERY_CHECK, 1=PATCH_VERIFY, 2=DIFF_PARITY, 99=E2E_SELFTEST
//
// Output words (16 x i32 via ints_set):
//   [0]  decision                    : 0=ALLOW/PASS, 1=REJECT_ROLLBACK
//   [1]  violation_code              : 0=OK, else exact code 5001..5405
//   [2]  law_id                      : 0=OK, 1=ru_dpi_bypass_mandatory, 2=ingress_forbid_tunnel, 3=domain_bounds, 4=mvpn_transport_drift, 5=contract_clauses
//   [3]  clauses_mask                : echoed 5-bit mask (31=complete)
//   [4]  rollback_action             : 0=NONE, 1=RESTORE_PRE_PATCH_HASH
//   [5]  effective_hash              : pre_patch_hash on reject/query, post_patch_hash on patch allow
//   [6]  obs_region                  : observed region
//   [7]  obs_transport               : observed transport
//   [8]  exp_transport               : expected transport (3 for RU; model output if enforce_mvpn_match)
//   [9]  obs_edge_src                : observed source node
//   [10] obs_edge_dst                : observed target node
//   [11] checks_passed               : 5 on QUERY_CHECK/DIFF_PARITY pass, 6 on PATCH_VERIFY pass
//   [12] patch_rejected_before_commit: 1 on patch reject, 0 otherwise
//   [13] selftest_passed             : passed count (20 when mode==99 passes)
//   [14] selftest_total              : 20 when mode==99, else 0
//   [15] integration_magic           : 55025 (or 55005 when mode==2 parity matches p5_law_witness_gate)

fn p5i_mvpn_v326_transport(pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int) -> int =
  let rtt = pick == 2 ? rtt_b : rtt_a in
  quic_ok == 1 && loss_pct <= 5 && rtt <= 200 ? 2 :
  (quic_ok == 0 || loss_pct >= 15 ? 3 : 1);

fn p5i_law_ru_dpi_bypass(region:int, transport:int) -> int =
  region == 1 ?
    (transport == 1 ? 5101 :
    (transport == 2 ? 5102 : 0)) :
  0;

fn p5i_topo_invariant(src:int, dst:int, strict_topo:int) -> int =
  src < 1 || src > 4 || dst < 1 || dst > 4 ? 5202 :
  (src == 1 && dst == 3 ? 5201 :
  (strict_topo == 1 && src == 1 && dst == 4 ? 5203 : 0));

fn p5i_check_clauses(clauses_mask:int, bound_fn_id:int, expected_fn_id:int) -> int =
  (clauses_mask & 1) == 0 ? 5401 :
  (bound_fn_id != expected_fn_id ? 5402 :
  ((clauses_mask & 16) == 0 ? 5403 :
  ((clauses_mask & 2) == 0 ? 5404 :
  (((clauses_mask & 4) == 0 || (clauses_mask & 8) == 0) ? 5405 : 0))));

fn p5i_eval_verdict(
  region:int, transport:int, src:int, dst:int,
  pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int,
  flags:int, clauses_mask:int, bound_fn_id:int, expected_fn_id:int,
  is_patch:int
) -> int =
  let enforce_match = flags & 1 in
  let strict_topo = (flags >> 1) & 1 in
  let model_tr = p5i_mvpn_v326_transport(pick, rtt_a, rtt_b, quic_ok, loss_pct) in
  let reg_err = region < 0 || region > 3 ? 5001 : 0 in
  let tr_err = transport < 1 || transport > 3 ? 5002 : 0 in
  let law_err = reg_err == 0 && tr_err == 0 ? p5i_law_ru_dpi_bypass(region, transport) : 0 in
  let topo_err = p5i_topo_invariant(src, dst, strict_topo) in
  let wit_err = enforce_match == 1 && transport != model_tr ? 5301 : 0 in
  let cl_err = is_patch == 1 ? p5i_check_clauses(clauses_mask, bound_fn_id, expected_fn_id) : 0 in
  reg_err != 0 ? reg_err :
  (tr_err != 0 ? tr_err :
  (law_err != 0 ? law_err :
  (topo_err != 0 ? topo_err :
  (wit_err != 0 ? wit_err :
  (cl_err != 0 ? cl_err : 0)))));

fn p5i_law_id_for_code(code:int) -> int =
  code == 0 ? 0 :
  (code == 5001 || code == 5002 ? 3 :
  (code == 5101 || code == 5102 ? 1 :
  (code == 5201 || code == 5202 || code == 5203 ? 2 :
  (code == 5301 ? 4 : 5))));

fn p5i_selftest_count() -> int =
  // 1-4: Positive cases across regions + modes
  let c1 = p5i_eval_verdict(0, 1, 1, 2, 1, 50, 80, 1, 10, 0, 31, 101, 101, 1) == 0 ? 1 : 0 in
  let c2 = p5i_eval_verdict(1, 3, 2, 3, 1, 50, 80, 0, 20, 1, 31, 101, 101, 1) == 0 ? 1 : 0 in
  let c3 = p5i_eval_verdict(2, 2, 2, 4, 1, 40, 90, 1, 2, 1, 31, 101, 101, 1) == 0 ? 1 : 0 in
  let c4 = p5i_eval_verdict(3, 1, 3, 4, 2, 50, 80, 1, 10, 1, 31, 101, 101, 0) == 0 ? 1 : 0 in
  // 5-6: Bounds errors 5001, 5002
  let c5 = p5i_eval_verdict(4, 1, 1, 2, 1, 50, 80, 1, 10, 0, 31, 101, 101, 1) == 5001 ? 1 : 0 in
  let c6 = p5i_eval_verdict(0, 9, 1, 2, 1, 50, 80, 1, 10, 0, 31, 101, 101, 1) == 5002 ? 1 : 0 in
  // 7-8: RU law violations 5101 (Direct), 5102 (QUIC)
  let c7 = p5i_eval_verdict(1, 1, 2, 3, 1, 50, 80, 1, 10, 0, 31, 101, 101, 1) == 5101 ? 1 : 0 in
  let c8 = p5i_eval_verdict(1, 2, 2, 3, 1, 40, 80, 1, 2, 0, 31, 101, 101, 1) == 5102 ? 1 : 0 in
  // 9-11: Topology violations 5201, 5202, 5203
  let c9 = p5i_eval_verdict(0, 1, 1, 3, 1, 50, 80, 1, 10, 0, 31, 101, 101, 1) == 5201 ? 1 : 0 in
  let c10 = p5i_eval_verdict(0, 1, 0, 2, 1, 50, 80, 1, 10, 0, 31, 101, 101, 1) == 5202 ? 1 : 0 in
  let c11 = p5i_eval_verdict(0, 1, 1, 4, 1, 50, 80, 1, 10, 2, 31, 101, 101, 1) == 5203 ? 1 : 0 in
  // 12: Witness drift 5301
  let c12 = p5i_eval_verdict(2, 1, 2, 3, 1, 40, 80, 1, 2, 1, 31, 101, 101, 1) == 5301 ? 1 : 0 in
  // 13-17: Contract clauses 5401..5405
  let c13 = p5i_eval_verdict(0, 1, 1, 2, 1, 50, 80, 1, 10, 0, 30, 101, 101, 1) == 5401 ? 1 : 0 in
  let c14 = p5i_eval_verdict(0, 1, 1, 2, 1, 50, 80, 1, 10, 0, 31, 101, 202, 1) == 5402 ? 1 : 0 in
  let c15 = p5i_eval_verdict(0, 1, 1, 2, 1, 50, 80, 1, 10, 0, 15, 101, 101, 1) == 5403 ? 1 : 0 in
  let c16 = p5i_eval_verdict(0, 1, 1, 2, 1, 50, 80, 1, 10, 0, 29, 101, 101, 1) == 5404 ? 1 : 0 in
  let c17 = p5i_eval_verdict(0, 1, 1, 2, 1, 50, 80, 1, 10, 0, 27, 101, 101, 1) == 5405 ? 1 : 0 in
  // 18-19: Query mode ignores missing patch clauses, still enforces RU law
  let c18 = p5i_eval_verdict(0, 1, 1, 2, 1, 50, 80, 1, 10, 0, 0, 1, 2, 0) == 0 ? 1 : 0 in
  let c19 = p5i_eval_verdict(1, 1, 2, 3, 1, 50, 80, 1, 10, 0, 0, 1, 2, 0) == 5101 ? 1 : 0 in
  // 20: Pick=2 secondary RTT triggers DPI_BYPASS parity on high loss
  let c20 = p5i_eval_verdict(2, 3, 2, 3, 2, 10, 300, 1, 15, 1, 31, 101, 101, 1) == 0 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 +
  c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20;

fn p5_query_patch_main(buf: ints) -> ints =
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
  let is_patch = mode == 1 ? 1 : 0 in
  let model_tr = p5i_mvpn_v326_transport(pick, rtt_a, rtt_b, quic_ok, loss_pct) in
  let exp_tr = region == 1 ? 3 : (enforce_match == 1 ? model_tr : transport) in
  let reg_err = region < 0 || region > 3 ? 5001 : 0 in
  let tr_err = transport < 1 || transport > 3 ? 5002 : 0 in
  let law_err = reg_err == 0 && tr_err == 0 ? p5i_law_ru_dpi_bypass(region, transport) : 0 in
  let topo_err = p5i_topo_invariant(src, dst, strict_topo) in
  let wit_err = enforce_match == 1 && transport != model_tr ? 5301 : 0 in
  let cl_err = is_patch == 1 ? p5i_check_clauses(clauses_mask, bound_fn_id, expected_fn_id) : 0 in
  let selftest_ok = mode == 99 ? p5i_selftest_count() : 0 in
  let selftest_tot = mode == 99 ? 20 : 0 in
  let verdict = mode == 99 ? (selftest_ok == 20 ? 0 : 5405) :
    p5i_eval_verdict(region, transport, src, dst, pick, rtt_a, rtt_b, quic_ok, loss_pct, flags, clauses_mask, bound_fn_id, expected_fn_id, is_patch) in
  let decision = verdict == 0 ? 0 : 1 in
  let law_id = p5i_law_id_for_code(verdict) in
  let rollback = is_patch == 1 && verdict != 0 ? 1 : 0 in
  let eff_hash = is_patch == 1 && verdict == 0 ? post_hash : pre_hash in
  let rejected = is_patch == 1 && verdict != 0 ? 1 : 0 in
  let base_passed = (reg_err == 0 ? 1 : 0) + (tr_err == 0 ? 1 : 0) + (law_err == 0 ? 1 : 0) + (topo_err == 0 ? 1 : 0) + (wit_err == 0 ? 1 : 0) in
  let passed = is_patch == 1 ? base_passed + (cl_err == 0 ? 1 : 0) : base_passed in
  let magic = mode == 2 ? 55005 : 55025 in
  let b0 = ints_set(buf, 0, decision) in
  let b1 = ints_set(b0, 1, verdict) in
  let b2 = ints_set(b1, 2, law_id) in
  let b3 = ints_set(b2, 3, clauses_mask) in
  let b4 = ints_set(b3, 4, rollback) in
  let b5 = ints_set(b4, 5, eff_hash) in
  let b6 = ints_set(b5, 6, region) in
  let b7 = ints_set(b6, 7, transport) in
  let b8 = ints_set(b7, 8, exp_tr) in
  let b9 = ints_set(b8, 9, src) in
  let b10 = ints_set(b9, 10, dst) in
  let b11 = ints_set(b10, 11, passed) in
  let b12 = ints_set(b11, 12, rejected) in
  let b13 = ints_set(b12, 13, selftest_ok) in
  let b14 = ints_set(b13, 14, selftest_tot) in
  ints_set(b14, 15, magic);
