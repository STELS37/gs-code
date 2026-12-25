// Pure-GS decision/validation/bitmask-fact kernel extracted from:
//   /srv/projects/gs-code/src/native-state.mjs (66,227 B, 1,097 lines)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc, seccomp-BPF).
// Uses zero division/modulo (MSB-down subtraction) for 100% stack101 compatibility.
//
// op == 1: transportStateFacts(plan, known) on 8-bit fact masks (0..255)
//   a1=has_plan(0/1), a2=known, a3=killed, a4=produced,
//   a5..a12 = from0,to0, from1,to1, from2,to2, from3,to3
//   Returns: next fact mask.
//
// op == 2: admitStateGuards(op, plan, known) for 3 guards
//   a1=has_plan(0/1), a2=known,
//   a3..a5 = g0_complete, g0_mask, g0_eval_ok,
//   a6..a8 = g1_complete, g1_mask, g1_eval_ok,
//   a9..a11 = g2_complete, g2_mask, g2_eval_ok
//   Returns: blocked_mask*1000000000000 + reused*10000000000 + evaluated*100000000 + next_known
//
// op == 3: stateGuardChain single step induction (1 guard + 2 atoms + transport)
//   a1=known, a2=guard_complete(0/1), a3=guard_mask,
//   a4=atom0_mask, a5=atom1_mask, a6=killed, a7=produced,
//   a8=t0_from, a9=t0_to
//   Returns: proven*1000000000000 + checked*10000000000 + atoms*100000000 + next_known
//
// op == 4: validateNativeStateEvolutionOrigin
//   a1=physical(0/1), a2=schema_v1_ok(0/1), a3=plan_hash_ok(0/1),
//   a4=id_eq(0/1), a5=src_hash_ok(0/1), a6=src_rev, a7=src_tree_ok(0/1),
//   a8=tgt_hash_ok(0/1), a9=tgt_rev, a10=tgt_tree_ok(0/1),
//   a11=tgt_model_eq(0/1), a12=tgt_rev_eq(0/1),
//   a13=tree_present_and_eq(0/1), a14=logical_eq_or_undef(0/1)
//   Returns: 0=OK, 201=INVALID_SNAPSHOT_IDENTITY, 202=INVALID_EVOLUTION_ORIGIN

// mode: 0=AND, 1=OR, 2=ANDNOT (8-bit mask, zero div/mod)
fn ns_bw8(x: int, y: int, mode: int) -> int =
  let x7 = x >= 128 ? 1 : 0, xr7 = x7 == 1 ? x - 128 : x,
      y7 = y >= 128 ? 1 : 0, yr7 = y7 == 1 ? y - 128 : y,
      x6 = xr7 >= 64 ? 1 : 0, xr6 = x6 == 1 ? xr7 - 64 : xr7,
      y6 = yr7 >= 64 ? 1 : 0, yr6 = y6 == 1 ? yr7 - 64 : yr7,
      x5 = xr6 >= 32 ? 1 : 0, xr5 = x5 == 1 ? xr6 - 32 : xr6,
      y5 = yr6 >= 32 ? 1 : 0, yr5 = y5 == 1 ? yr6 - 32 : yr6,
      x4 = xr5 >= 16 ? 1 : 0, xr4 = x4 == 1 ? xr5 - 16 : xr5,
      y4 = yr5 >= 16 ? 1 : 0, yr4 = y4 == 1 ? yr5 - 16 : yr5,
      x3 = xr4 >= 8 ? 1 : 0, xr3 = x3 == 1 ? xr4 - 8 : xr4,
      y3 = yr4 >= 8 ? 1 : 0, yr3 = y3 == 1 ? yr4 - 8 : yr4,
      x2 = xr3 >= 4 ? 1 : 0, xr2 = x2 == 1 ? xr3 - 4 : xr3,
      y2 = yr3 >= 4 ? 1 : 0, yr2 = y2 == 1 ? yr3 - 4 : yr3,
      x1 = xr2 >= 2 ? 1 : 0, xr1 = x1 == 1 ? xr2 - 2 : xr2,
      y1 = yr2 >= 2 ? 1 : 0, yr1 = y1 == 1 ? yr2 - 2 : yr2,
      x0 = xr1 >= 1 ? 1 : 0,
      y0 = yr1 >= 1 ? 1 : 0,
      b7 = mode == 0 ? (x7 == 1 && y7 == 1 ? 128 : 0) : mode == 1 ? (x7 == 1 || y7 == 1 ? 128 : 0) : (x7 == 1 && y7 == 0 ? 128 : 0),
      b6 = mode == 0 ? (x6 == 1 && y6 == 1 ? 64 : 0) : mode == 1 ? (x6 == 1 || y6 == 1 ? 64 : 0) : (x6 == 1 && y6 == 0 ? 64 : 0),
      b5 = mode == 0 ? (x5 == 1 && y5 == 1 ? 32 : 0) : mode == 1 ? (x5 == 1 || y5 == 1 ? 32 : 0) : (x5 == 1 && y5 == 0 ? 32 : 0),
      b4 = mode == 0 ? (x4 == 1 && y4 == 1 ? 16 : 0) : mode == 1 ? (x4 == 1 || y4 == 1 ? 16 : 0) : (x4 == 1 && y4 == 0 ? 16 : 0),
      b3 = mode == 0 ? (x3 == 1 && y3 == 1 ? 8 : 0) : mode == 1 ? (x3 == 1 || y3 == 1 ? 8 : 0) : (x3 == 1 && y3 == 0 ? 8 : 0),
      b2 = mode == 0 ? (x2 == 1 && y2 == 1 ? 4 : 0) : mode == 1 ? (x2 == 1 || y2 == 1 ? 4 : 0) : (x2 == 1 && y2 == 0 ? 4 : 0),
      b1 = mode == 0 ? (x1 == 1 && y1 == 1 ? 2 : 0) : mode == 1 ? (x1 == 1 || y1 == 1 ? 2 : 0) : (x1 == 1 && y1 == 0 ? 2 : 0),
      b0 = mode == 0 ? (x0 == 1 && y0 == 1 ? 1 : 0) : mode == 1 ? (x0 == 1 || y0 == 1 ? 1 : 0) : (x0 == 1 && y0 == 0 ? 1 : 0) in
  b7 + b6 + b5 + b4 + b3 + b2 + b1 + b0;

fn ns_transport(
  has_plan: int, known: int, killed: int, produced: int,
  f0: int, t0: int, f1: int, t1: int,
  f2: int, t2: int, f3: int, t3: int
) -> int =
  has_plan != 1 || (killed == 0 && produced == 0) ? known :
  let n0 = ns_bw8(ns_bw8(known, killed, 2), produced, 1),
      n1 = ns_bw8(known, f0, 0) != 0 ? ns_bw8(n0, t0, 1) : n0,
      n2 = ns_bw8(known, f1, 0) != 0 ? ns_bw8(n1, t1, 1) : n1,
      n3 = ns_bw8(known, f2, 0) != 0 ? ns_bw8(n2, t2, 1) : n2,
      n4 = ns_bw8(known, f3, 0) != 0 ? ns_bw8(n3, t3, 1) : n3 in
  n4;

fn ns_admit(
  has_plan: int, known: int,
  c0: int, m0: int, e0: int,
  c1: int, m1: int, e1: int,
  c2: int, m2: int, e2: int
) -> int =
  has_plan != 1 ? known :
  let r0 = (c0 == 1 && ns_bw8(known, m0, 0) == m0) ? 1 : 0,
      ev0 = r0 == 1 ? 0 : 1,
      b0 = (r0 == 0 && e0 != 1) ? 1 : 0,
      k1 = (r0 == 0 && e0 == 1) ? ns_bw8(known, m0, 1) : known,
      r1 = (c1 == 1 && ns_bw8(k1, m1, 0) == m1) ? 1 : 0,
      ev1 = r1 == 1 ? 0 : 1,
      b1 = (r1 == 0 && e1 != 1) ? 2 : 0,
      k2 = (r1 == 0 && e1 == 1) ? ns_bw8(k1, m1, 1) : k1,
      r2 = (c2 == 1 && ns_bw8(k2, m2, 0) == m2) ? 1 : 0,
      ev2 = r2 == 1 ? 0 : 1,
      b2 = (r2 == 0 && e2 != 1) ? 4 : 0,
      k3 = (r2 == 0 && e2 == 1) ? ns_bw8(k2, m2, 1) : k2,
      bmask = b0 + b1 + b2,
      reused = r0 + r1 + r2,
      evaled = ev0 + ev1 + ev2 in
  bmask * 1000000000000 + reused * 10000000000 + evaled * 100000000 + k3;

fn ns_chain_step(
  known: int, gc: int, gm: int, a0: int, a1: int,
  killed: int, produced: int, t0f: int, t0t: int
) -> int =
  let is_proven = (gc == 1 && ns_bw8(known, gm, 0) == gm) ? 1 : 0,
      is_checked = is_proven == 1 ? 0 : 1,
      is_zero = ns_bw8(known, gm, 0) == 0 ? 1 : 0,
      at0 = (is_proven == 0 && is_zero == 0 && a0 != 0 && ns_bw8(known, a0, 0) != 0) ? 1 : 0,
      ka = is_proven == 1 ? known : is_zero == 1 ? ns_bw8(known, gm, 1) : ns_bw8(known, a0, 1),
      at1 = (is_proven == 0 && is_zero == 0 && a1 != 0 && ns_bw8(ka, a1, 0) != 0) ? 1 : 0,
      kb = is_proven == 1 ? known : is_zero == 1 ? ka : ns_bw8(ka, a1, 1),
      knext = ns_transport(1, kb, killed, produced, t0f, t0t, 0, 0, 0, 0, 0, 0) in
  is_proven * 1000000000000 + is_checked * 10000000000 + (at0 + at1) * 100000000 + knext;

fn ns_validate_origin(
  phys: int, schema_v1: int, plan_ok: int, id_eq: int,
  s_hash_ok: int, s_rev: int, s_tree_ok: int,
  t_hash_ok: int, t_rev: int, t_tree_ok: int,
  t_model_eq: int, t_rev_eq: int, tree_eq: int, logical_ok: int
) -> int =
  let src_ok = s_hash_ok == 1 && s_rev >= 0 && (phys != 1 || s_tree_ok == 1),
      tgt_ok = t_hash_ok == 1 && t_rev >= 0 && (phys != 1 || t_tree_ok == 1) in
  !(src_ok && tgt_ok) ? 201 :
  (phys != 1 && schema_v1 != 1) || plan_ok != 1 || id_eq != 1 ||
  t_model_eq != 1 || t_rev_eq != 1 || t_rev != s_rev + 1 ||
  (phys == 1 && tree_eq != 1) || (phys != 1 && logical_ok != 1) ? 202 :
  0;

fn native_state_kernel(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? ns_transport(a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11, a12) :
  op == 2 ? ns_admit(a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11) :
  op == 3 ? ns_chain_step(a1, a2, a3, a4, a5, a6, a7, a8, a9) :
  op == 4 ? ns_validate_origin(a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11, a12, a13, a14) :
  -2;
