fn ccs_step(st:int, _k:int) -> int =
  let sp_p = st + 8 in let sp = rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  (let g = rd64le(st, 0) in let stk = g_stk(g) + 131072 in
   let nsp = sp - 1 in let _us = wr64le(sp_p, 0, nsp) in
   let ep = stk + nsp * 88 in
   let id = rd64le(ep, 0) in let depth = rd64le(ep, 8) in let pcnt = rd64le(ep, 16) in
   (id < 0 || depth > 48) ? (st + (_us & 0)) :
   (let ptmp = g_scr(g) + 3700 in
    let _pt = (pcnt > 0) ? copy_bytes(ep + 24, ptmp, pcnt * 8, g_scr(g) + 2048) : 0 in
    let op = nd_op(g, id) in let na = nd_na(g, id) in
    (op == 20) ? (
      let cc = g_call_cnt(g + ((_us + _pt) & 0)) in
      let _rec = (cc < 64) ? (
        let cp = cs_p(g, cc) in
        let _c0 = copy_str_clamp(cp, 64, g_pool(g) + nd_so(g, id), nd_sl(g, id), cp + 64, g_scr(g) + 2048) in
        let _c1 = wr64le(cp, 72, na) in
        let _c2 = wr64le(cp, 80, (pcnt < 8) ? pcnt : 8) in
        let _ca = (na > 0) ? copy_bytes(nd_p(g, id) + 48, cp + 88, na * 8, g_scr(g) + 2048) : 0 in
        let _cp = (pcnt > 0) ? copy_bytes(ptmp, cp + 216, ((pcnt < 8) ? pcnt : 8) * 8, g_scr(g) + 2048) : 0 in
        wr64le(g, 112, cc + 1) + ((_c0 + _c1 + _c2 + _ca + _cp) & 0)) : 0 in
      let _pu = (na > 0) ? iterate(ccs_push_children_step, na, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, na - 1), 8, g + (_rec & 0)), 16, id), 24, depth), 32, stk), 40, sp_p), 48, ptmp), 56, pcnt)) : 0 in
      st + ((_rec + _pu) & 0)) :
    (op == 19 && na == 3) ? (
      let _p1 = ccs_push(stk + ((_us + _pt) & 0), sp_p, nd_a(g, id, 2), depth + 1, ptmp, pcnt, make_unary(g, 7, nd_a(g, id, 0)), g_scr(g) + 2048) in
      let _p2 = ccs_push(stk + (_p1 & 0), sp_p, nd_a(g, id, 1), depth + 1, ptmp, pcnt, nd_a(g, id, 0), g_scr(g) + 2048) in
      let _p3 = ccs_push(stk + (_p2 & 0), sp_p, nd_a(g, id, 0), depth + 1, ptmp, pcnt, 0 - 1, g_scr(g) + 2048) in
      st + ((_p1 + _p2 + _p3) & 0)) :
    (op == 17 && na == 2) ? (
      let _p1 = ccs_push(stk + ((_us + _pt) & 0), sp_p, nd_a(g, id, 1), depth + 1, ptmp, pcnt, nd_a(g, id, 0), g_scr(g) + 2048) in
      let _p2 = ccs_push(stk + (_p1 & 0), sp_p, nd_a(g, id, 0), depth + 1, ptmp, pcnt, 0 - 1, g_scr(g) + 2048) in
      st + ((_p1 + _p2) & 0)) :
    (op == 18 && na == 2) ? (
      let _p1 = ccs_push(stk + ((_us + _pt) & 0), sp_p, nd_a(g, id, 1), depth + 1, ptmp, pcnt, make_unary(g, 7, nd_a(g, id, 0)), g_scr(g) + 2048) in
      let _p2 = ccs_push(stk + (_p1 & 0), sp_p, nd_a(g, id, 0), depth + 1, ptmp, pcnt, 0 - 1, g_scr(g) + 2048) in
      st + ((_p1 + _p2) & 0)) :
    (let _pu = (na > 0) ? iterate(ccs_push_children_step, na, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, na - 1), 8, g + ((_us + _pt) & 0)), 16, id), 24, depth), 32, stk), 40, sp_p), 48, ptmp), 56, pcnt)) : 0 in
     st + (_pu & 0))));
fn collect_call_sites(g:int, id:int) -> int =
  let stk = g_stk(g) + 131072 in
  let _w0 = wr64le(stk, 0, id) in let _w1 = wr64le(stk, 8, 0) in let _w2 = wr64le(stk, 16, 0) in
  let st = g_scr(g) + 3328 in
  let _s0 = wr64le(st, 0, g) in let _s1 = wr64le(st, 8, 1) in
  let _rf = iterate(ccs_step, 1024, st + ((_w0 + _w1 + _w2 + _s0 + _s1) & 0)) in
  0 + (_rf & 0);

// ---------- Topological Sort (iterative) ----------
fn fn_is_tgt_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 24) in let g = rd64le(st, 8) in
   (i >= g_filter_cnt(g)) ? wr64le(st, 0, 2) :
   (let fp = g_filters(g) + i * 64 in
    (str_eq(rd64le(st, 16), rd64le(st, 32), fp, cstr_len(fp, g_scr(g) + 2048), g_scr(g) + 2048) != 0) ?
      wr64le(st, 0, 1) : wr64le(st, 24, i + 1)));
fn fn_is_targeted(g:int, name:int, nlen:int) -> int =
  (g_filter_cnt(g) == 0) ? 1 :
  ((rd64le(iterate(fn_is_tgt_step, 65, wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, 0), 8, g), 16, name), 24, 0), 32, nlen)), 0) == 1) ? 1 : 0);

fn topo_zero_step(st:int, _k:int) -> int =
  let i = rd64le(st, 8) in let g = rd64le(st, 0) in
  (i >= g_fn_cnt(g)) ? st : (let _w = wr64le(g_topo_vis(g), i * 8, 0) in wr64le(st, 8, i + 1) + (_w & 0));

// Simple iterative post-order DFS using g_stk (frame 16 B at g_stk+253952: [idx, state(0=enter,1=exit)])
fn topo_push_callees_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let n = rd64le(st, 8) in
  (i >= n) ? st :
  (let g = rd64le(st, 16) in let idx = rd64le(st, 24) in let sp_p = rd64le(st, 32) in
   let cp = g_work(g) + 7040 + i * 288 in
   let ci = find_fn_idx(g, cp, rd64le(cp, 64)) in
   let _pu = (ci >= 0 && ci != idx && rd64le(g_topo_vis(g), ci * 8) == 0 && fn_is_targeted(g, fn_p(g, ci), rd64le(fn_p(g, ci), 64)) != 0) ? (
     let sp = rd64le(sp_p, 0) in let stk = g_stk(g) + 253952 in
     (sp < 256) ? (let _w0 = wr64le(stk + sp * 16, 0, ci) in let _w1 = wr64le(stk + sp * 16, 8, 0) in (st + (wr64le(sp_p, 0, sp + 1) & 0)) + ((_w0 + _w1) & 0)) : 0) : 0 in
   wr64le(st, 0, i + 1) + (_pu & 0));

fn topo_dfs_step(st:int, _k:int) -> int =
  let sp_p = st + 8 in let sp = rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  (let g = rd64le(st, 0) in let stk = g_stk(g) + 253952 in
   let ep = stk + (sp - 1) * 16 in
   let idx = rd64le(ep, 0) in let phase = rd64le(ep, 8) in
   (phase == 1) ? (
     let v = rd64le(g_topo_vis(g), idx * 8) in
     let _emit = (v != 2) ? (
       let _wv = wr64le(g_topo_vis(g), idx * 8, 2) in
       let tc = g_topo_cnt(g) in
       let _wo = wr64le(g_topo_ord(g), tc * 8, idx) in
       wr64le(g, 176, tc + 1) + ((_wv + _wo) & 0)) : 0 in
     (st + (wr64le(sp_p, 0, sp - 1) & 0)) + (_emit & 0)) :
   ((rd64le(g_topo_vis(g), idx * 8) != 0) ? (st + (wr64le(sp_p, 0, sp - 1) & 0)) :
    (let _wv = wr64le(g_topo_vis(g), idx * 8, 1) in
     let _wp = wr64le(ep, 8, 1) in
     let _cc = wr64le(g, 112, 0) in
     let body = rd64le(fn_p(g, idx), 112) in
     let _cl = (body >= 0) ? collect_call_sites(g + ((_wv + _wp + _cc) & 0), body) : 0 in
     let ncalls = g_call_cnt(g + (_cl & 0)) in
     let _cp = (ncalls > 0) ? copy_bytes(g_calls(g), g_work(g) + 7040, ncalls * 288, g_scr(g) + 2048) : 0 in
     let _pu = (ncalls > 0) ? iterate(topo_push_callees_step, ncalls, wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3328, 0, 0), 8, ncalls), 16, g + (_cp & 0)), 24, idx), 32, sp_p)) : 0 in
     st + ((_wv + _wp + _cl + _cp + _pu) & 0))));

fn topo_outer_step(st:int, _k:int) -> int =
  let i = rd64le(st, 8) in let g = rd64le(st, 0) in
  (i >= g_fn_cnt(g)) ? st :
  (let _d = (rd64le(g_topo_vis(g), i * 8) == 0 && fn_is_targeted(g, fn_p(g, i), rd64le(fn_p(g, i), 64)) != 0) ? (
     let stk = g_stk(g) + 253952 in
     let _e0 = wr64le(stk, 0, i) in let _e1 = wr64le(stk, 8, 0) in
     iterate(topo_dfs_step, 256, wr64le(wr64le(g_scr(g) + 3840, 0, g + ((_e0 + _e1) & 0)), 8, 1))) : 0 in
   wr64le(st, 8, i + 1) + (_d & 0));

fn build_topo_order(g:int) -> int =
  let _t0 = wr64le(g, 176, 0) in
  let _z = iterate(topo_zero_step, 64, wr64le(wr64le(g_scr(g) + 3840, 0, g + (_t0 & 0)), 8, 0)) in
  let _o = iterate(topo_outer_step, 64, wr64le(wr64le(g_scr(g) + 3904, 0, g + (_z & 0)), 8, 0)) in
  0 + (_o & 0);

// ---------- Stage 4: Atoms, Linear Implication, Guard Synthesis, Pruning ----------
fn has_atom_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 24) in let g = rd64le(st, 8) in
   (i >= g_atom_cnt(g)) ? wr64le(st, 0, 2) :
   (let ap = g_atoms(g) + i * 384 in let al = rd64le(g_atom_lens(g), i * 8) in
    (str_eq(ap, al, rd64le(st, 16), rd64le(st, 32), g_scr(g) + 2048) != 0) ?
      wr64le(st, 0, 1) : wr64le(st, 24, i + 1)));
fn existing_has_str(g:int, s:int, slen:int) -> int =
  (rd64le(iterate(has_atom_step, 65, wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, 0), 8, g), 16, s), 24, 0), 32, slen)), 0) == 1) ? 1 : 0;

fn add_existing_atom(g:int, ast:int) -> int =
  let rt = g_work(g) in
  let len = render_expr_str(g, ast, rt, 384) in
  (len == 0 || str_eq_lit(rt, len, (g_sp(g) + 112), 4, g_scr(g)) != 0) ? 0 :
  ((existing_has_str(g, rt, len) != 0) ? 0 :
   (let ac = g_atom_cnt(g) in
    (ac >= 64) ? 0 :
    (let _c = copy_str_clamp(g_atoms(g) + ac * 384, 384, rt, len, g_atom_lens(g) + ac * 8, g_scr(g)) in
     let _a = wr64le(g_atom_asts(g), ac * 8, ast) in
     wr64le(g, 224, ac + 1) + ((_c + _a) & 0))));

// LinearAtom layout (128 B): 0:var(64), 64:var_len, 72:op, 80:c
fn parse_linear_atom(g:int, id:int, out:int) -> int =
  (id < 0) ? 0 :
  (let op = nd_op(g, id) in let na = nd_na(g, id) in
   (is_cmp_op(op) == 0 || na != 2) ? 0 :
   (let l = nd_a(g, id, 0) in let r = nd_a(g, id, 1) in
    (l >= 0 && nd_op(g, l) == 4 && r >= 0 && nd_op(g, r) == 1) ? (
      let _c = copy_str_clamp(out, 64, g_pool(g) + nd_so(g, l), nd_sl(g, l), out + 64, g_scr(g) + 2048) in
      let _o = wr64le(out, 72, op) in let _v = wr64le(out, 80, nd_iv(g, r)) in
      1 + ((_c + _o + _v) & 0)) :
    (r >= 0 && nd_op(g, r) == 4 && l >= 0 && nd_op(g, l) == 1) ? (
      let _c = copy_str_clamp(out, 64, g_pool(g) + nd_so(g, r), nd_sl(g, r), out + 64, g_scr(g) + 2048) in
      let nop = (op == 13) ? 15 : (op == 14) ? 16 : (op == 15) ? 13 : (op == 16) ? 14 : op in
      let _o = wr64le(out, 72, nop) in let _v = wr64le(out, 80, nd_iv(g, l)) in
      1 + ((_c + _o + _v) & 0)) : 0));

fn linear_atom_implies(g:int, a:int, b:int) -> int =
  (str_eq(a, rd64le(a, 64), b, rd64le(b, 64), g_scr(g) + 2048) == 0) ? 0 :
  (let ao = rd64le(a, 72) in let ac = rd64le(a, 80) in
   let bo = rd64le(b, 72) in let bc = rd64le(b, 80) in
   (ao == bo && ac == bc) ? 1 :
   (bo == 16) ? (((ao == 16 && ac >= bc) || (ao == 15 && ac >= bc - 1) || (ao == 11 && ac >= bc)) ? 1 : 0) :
   (bo == 15) ? (((ao == 15 && ac >= bc) || (ao == 16 && ac > bc) || (ao == 11 && ac > bc)) ? 1 : 0) :
   (bo == 14) ? (((ao == 14 && ac <= bc) || (ao == 13 && ac <= bc + 1) || (ao == 11 && ac <= bc)) ? 1 : 0) :
   (bo == 13) ? (((ao == 13 && ac <= bc) || (ao == 14 && ac < bc) || (ao == 11 && ac < bc)) ? 1 : 0) :
   (bo == 12) ? (((ao == 15 && ac >= bc) || (ao == 16 && ac > bc) || (ao == 13 && ac <= bc) || (ao == 14 && ac < bc) || (ao == 11 && ac != bc)) ? 1 : 0) :
   0);

fn ent_ctx_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 8) in let cc = rd64le(st, 16) in
   (i >= cc) ? wr64le(st, 0, 2) :
   (let g = rd64le(st, 24) in let ctx = rd64le(st, 32) in
    let tbuf = g_work(g) + 1536 in let tlen = rd64le(st, 40) in
    let has_tb = rd64le(st, 48) in let la = g_work(g) + 3712 in let lb = g_work(g) + 3840 in
    let cbuf = g_work(g) + 2048 in
    let ci = rd64le(ctx, i * 8) in
    let clen = render_expr_str(g, ci, cbuf, 384) in
    (str_eq(tbuf, tlen, cbuf, clen, g_scr(g) + 2048) != 0) ? wr64le(st, 0, 1) :
    ((has_tb != 0 && parse_linear_atom(g, ci, la) != 0 && linear_atom_implies(g, la, lb) != 0) ?
      wr64le(st, 0, 1) : wr64le(st, 8, i + 1))));

fn atom_entailed_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let sp_p = st + 32 in let sp = rd64le(sp_p, 0) in
   (sp <= 0) ? wr64le(st, 0, 2) :
   (let g = rd64le(st, 8) in let ctx = rd64le(st, 16) in let cc = rd64le(st, 24) in
    let stk = g_stk(g) + 258048 in
    let nsp = sp - 1 in let _us = wr64le(sp_p, 0, nsp) in
    let ast = rd64le(stk, nsp * 8) in
    let tbuf = g_work(g) + 1536 in let tlen = render_expr_str(g, ast, tbuf, 384) in
    (str_eq_lit(tbuf, tlen, (g_sp(g) + 112), 4, g_scr(g) + 2048) != 0) ? (wr64le(st, 0, 1) + (_us & 0)) :
    (let lb = g_work(g) + 3840 in
     let has_tb = parse_linear_atom(g + ((_us + tlen) & 0), ast, lb) in
     let rf = iterate(ent_ctx_step, cc + 1, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, 0), 8, 0), 16, cc), 24, g), 32, ctx), 40, tlen), 48, has_tb)) in
     (rd64le(rf, 0) == 1) ? wr64le(st, 0, 1) :
     ((ast >= 0 && nd_op(g, ast) == 18 && nd_na(g, ast) == 2 && nsp + 2 < 64) ? (
       let _w0 = wr64le(stk, nsp * 8, nd_a(g, ast, 1)) in
       let _w1 = wr64le(stk, (nsp + 1) * 8, nd_a(g, ast, 0)) in
       (st + (wr64le(sp_p, 0, nsp + 2) & 0)) + ((_w0 + _w1) & 0)) : (st + (_us & 0))))));

fn atom_entailed_by(g:int, target:int, ctx:int, cc:int) -> int =
  let stk = g_stk(g) + 258048 in
  let _e0 = wr64le(stk, 0, target) in
  let rf = iterate(atom_entailed_step, 128, wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3328, 0, 0), 8, g + (_e0 & 0)), 16, ctx), 24, cc), 32, 1)) in
  (rd64le(rf, 0) == 1) ? 1 : 0;

fn dup_guard_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 8) in let g = rd64le(st, 16) in
   (i >= g_guard_cnt(g)) ? wr64le(st, 0, 2) :
   (let ge = gd_p(g, i) in
    (rd64le(ge, 0) == rd64le(st, 24) && str_eq(ge + 112, rd64le(ge, 16), rd64le(st, 32), rd64le(st, 40), g_scr(g) + 2048) != 0) ?
      wr64le(st, 0, 1) : wr64le(st, 8, i + 1)));

fn push_guard(g:int, fi:int, raw_expr:int, origin:int, olen:int) -> int =
  let fp = fn_p(g, fi) in
  let e0 = simplify_pure_expr(g, raw_expr) in
  let expr = (e0 >= 0 && nd_op(g, e0) == 18 && nd_na(g, e0) == 2) ? (
    let neg_a = simplify_pure_expr(g, make_unary(g, 7, nd_a(g, e0, 0))) in
    let nbuf = g_work(g) + 1024 in
    let nlen = render_expr_str(g, neg_a, nbuf, 384) in
    (existing_has_str(g, nbuf, nlen) != 0 || atom_entailed_by(g, neg_a, g_atom_asts(g), g_atom_cnt(g)) != 0) ?
      simplify_pure_expr(g, nd_a(g, e0, 1)) : e0) : e0 in
  (expr_uses_only_params(g, expr, fp) == 0) ? 0 :
  (let rbuf = g_work(g) + 512 in
   let rlen = render_expr_str(g, expr, rbuf, 384) in
   (rlen == 0 || str_eq_lit(rbuf, rlen, (g_sp(g) + 112), 4, g_scr(g)) != 0) ? 0 :
   ((existing_has_str(g, rbuf, rlen) != 0) ? 0 :
    ((rd64le(iterate(dup_guard_step, 65, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3328, 0, 0), 8, 0), 16, g), 24, fi), 32, rbuf), 40, rlen)), 0) == 1) ? 0 :
     (let gc = g_guard_cnt(g) in
      (gc >= 64) ? 0 :
      (let ge = gd_p(g, gc) in
       let _w0 = wr64le(ge, 0, fi) in
       let _c1 = copy_str_clamp(ge + 48, 64, fp, rd64le(fp, 64), ge + 8, g_scr(g)) in
       let _c2 = copy_str_clamp(ge + 112, 384, rbuf, rlen, ge + 16, g_scr(g)) in
       let _c3 = copy_str_clamp(ge + 496, 96, origin, olen, ge + 24, g_scr(g)) in
       let _w1 = wr64le(ge, 32, expr) in
       let _w2 = wr64le(ge, 40, 1) in
       let _u = wr64le(g, 128, gc + 1) in
       1 + ((_w0 + _c1 + _c2 + _c3 + _w1 + _w2 + _u) & 0))))));

// Synthesize helpers
fn syn_exist_inner_step(st:int, _k:int) -> int =
  let j = rd64le(st, 0) in let cc = rd64le(st, 8) in
  (j >= cc) ? st :
  (let g = rd64le(st, 16) in let _a = add_existing_atom(g, rd64le(g_work(g) + 5184, j * 8)) in
   wr64le(st, 0, j + 1) + (_a & 0));
fn syn_exist_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let fi = rd64le(st, 8) in let g = rd64le(st, 16) in
  let rc = rd64le(g_eff_req_cnt(g), fi * 8) in
  (i >= rc) ? st :
  (let er = rd64le(g_eff_reqs(g) + fi * 256, i * 8) in
   let s = simplify_pure_expr(g, er) in
   let cnt_p = g_scr(g) + 3968 in let _z = wr64le(cnt_p, 0, 0) in
   let _c = collect_split_conjuncts(g + (_z & 0), s, g_work(g) + 5184, cnt_p, 16) in
   let cc = rd64le(cnt_p + (_c & 0), 0) in
   let _l = (cc > 0) ? iterate(syn_exist_inner_step, cc, wr64le(wr64le(wr64le(g_scr(g) + 3840, 0, 0), 8, cc), 16, g)) : 0 in
   wr64le(st, 0, i + 1) + (_l & 0));

fn syn_path_fold_step(st:int, _k:int) -> int =
  let k = rd64le(st, 0) in
  (k < 0) ? st :
  (let g = rd64le(st, 8) in let cp = rd64le(st, 16) in let cand = rd64le(st, 24) in
   let neg_p = simplify_pure_expr(g, make_unary(g, 7, rd64le(cp, 216 + k * 8))) in
   let nc = simplify_pure_expr(g, make_bin(g, 18, neg_p, cand)) in
   wr64le(wr64le(st, 0, k - 1), 24, nc));

fn syn_parts_push_step(st:int, _k:int) -> int =
  let pi = rd64le(st, 0) in let pc = rd64le(st, 8) in
  (pi >= pc) ? st :
  (let g = rd64le(st, 16) in let fi = rd64le(st, 24) in
   let cp = rd64le(st, 32) in let orig = rd64le(st, 40) in let olen = rd64le(st, 48) in
   let raw = rd64le(g_work(g) + 5440, pi * 8) in
   let pcnt = (cp != 0) ? rd64le(cp, 80) : 0 in
   let cand = (pcnt > 0) ? rd64le(iterate(syn_path_fold_step, pcnt, wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3904, 0, pcnt - 1), 8, g), 16, cp), 24, raw)), 24) : raw in
   let _pg = push_guard(g, fi, cand, orig, olen) in
   wr64le(st, 0, pi + 1) + (_pg & 0));

fn syn_callee_conj_step(st:int, _k:int) -> int =
  let cj = rd64le(st, 0) in let cc = rd64le(st, 8) in
  (cj >= cc) ? st :
  (let g = rd64le(st, 16) in let fi = rd64le(st, 24) in let ci = rd64le(st, 32) in
   let cp = rd64le(st, 40) in let orig = rd64le(st, 48) in let olen = rd64le(st, 56) in
   let cfp = fn_p(g, ci) in
   let _lm = iterate(load_sm_from_args_step, rd64le(cfp, 88), wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, 0), 8, rd64le(cfp, 88)), 16, g), 24, cfp), 32, cp + 88)) in
   let wp_raw = inline_pure_calls(g + (_lm & 0), subst_expr(g, rd64le(g_work(g) + 5184, cj * 8), rd64le(cfp, 88)), 6) in
   let pc_p = g_scr(g) + 3976 in let _z = wr64le(pc_p, 0, 0) in
   let _sp = split_conditional_wp(g + (_z & 0), wp_raw, 4, g_work(g) + 5440, pc_p, 32) in
   let pc = rd64le(pc_p + (_sp & 0), 0) in
   let _pp = (pc > 0) ? iterate(syn_parts_push_step, pc, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3776, 0, 0), 8, pc), 16, g), 24, fi), 32, cp), 40, orig), 48, olen)) : 0 in
   wr64le(st, 0, cj + 1) + (_pp & 0));

fn syn_callee_req_step(st:int, _k:int) -> int =
  let ri = rd64le(st, 0) in let g = rd64le(st, 8) in let fi = rd64le(st, 16) in let ci = rd64le(st, 24) in
  (ri >= rd64le(g_eff_req_cnt(g), ci * 8)) ? st :
  (let cp = rd64le(st, 32) in let orig = rd64le(st, 40) in let olen = rd64le(st, 48) in
   let er = rd64le(g_eff_reqs(g) + ci * 256, ri * 8) in
   let cc_p = g_scr(g) + 3984 in let _z = wr64le(cc_p, 0, 0) in
   let _c = collect_split_conjuncts(g + (_z & 0), er, g_work(g) + 5184, cc_p, 16) in
   let cc = rd64le(cc_p + (_c & 0), 0) in
   let _l = (cc > 0) ? iterate(syn_callee_conj_step, cc, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3712, 0, 0), 8, cc), 16, g), 24, fi), 32, ci), 40, cp), 48, orig), 56, olen)) : 0 in
   wr64le(st, 0, ri + 1) + (_l & 0));

fn syn_call_step(st:int, _k:int) -> int =
  let si = rd64le(st, 0) in let g = rd64le(st, 8) in let fi = rd64le(st, 16) in
  (si >= g_call_cnt(g)) ? st :
  (let cp = cs_p(g, si) in
   let ci = find_fn_idx(g, cp, rd64le(cp, 64)) in
   let _do = (ci >= 0 && rd64le(g_eff_req_cnt(g), ci * 8) > 0 && rd64le(fn_p(g, ci), 88) == rd64le(cp, 72)) ? (
     let orig = g_work(g) + 3584 in let op_p = g_scr(g) + 3992 in
     let _z = wr64le(op_p, 0, 0) in
     let _p1 = b_put(orig, 96, op_p + (_z & 0), (g_sp(g) + 448), 7, g_scr(g) + 2048) in
     let _p2 = b_put(orig + (_p1 & 0), 96, op_p, fn_p(g, ci), rd64le(fn_p(g, ci), 64), g_scr(g) + 2048) in
     let olen = rd64le(op_p + (_p2 & 0), 0) in
     iterate(syn_callee_req_step, rd64le(g_eff_req_cnt(g), ci * 8), wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3648, 0, 0), 8, g), 16, fi), 24, ci), 32, cp), 40, orig), 48, olen))) : 0 in
   wr64le(st, 0, si + 1) + (_do & 0));

fn syn_ens_conj_step(st:int, _k:int) -> int =
  let cj = rd64le(st, 0) in let cc = rd64le(st, 8) in
  (cj >= cc) ? st :
  (let g = rd64le(st, 16) in let fi = rd64le(st, 24) in
   let wp_raw = subst_expr(g, rd64le(g_work(g) + 5184, cj * 8), 1) in
   let pc_p = g_scr(g) + 3976 in let _z = wr64le(pc_p, 0, 0) in
   let _sp = split_conditional_wp(g + (_z & 0), wp_raw, 4, g_work(g) + 5440, pc_p, 32) in
   let pc = rd64le(pc_p + (_sp & 0), 0) in
   let _pp = (pc > 0) ? iterate(syn_parts_push_step, pc, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3776, 0, 0), 8, pc), 16, g), 24, fi), 32, 0), 40, (g_sp(g) + 456)), 48, 10)) : 0 in
   wr64le(st, 0, cj + 1) + (_pp & 0));

fn syn_ens_step(st:int, _k:int) -> int =
  let ei = rd64le(st, 0) in let g = rd64le(st, 8) in let fi = rd64le(st, 16) in let fp = fn_p(g, fi) in
  (ei >= rd64le(fp, 104)) ? st :
  (let ec = rd64le(fp, 1528 + ei * 8) in
   let cc_p = g_scr(g) + 3984 in let _z = wr64le(cc_p, 0, 0) in
   let _c = collect_split_conjuncts(g + (_z & 0), ec, g_work(g) + 5184, cc_p, 16) in
   let cc = rd64le(cc_p + (_c & 0), 0) in
   let _l = (cc > 0) ? iterate(syn_ens_conj_step, cc, wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3712, 0, 0), 8, cc), 16, g), 24, fi)) : 0 in
   wr64le(st, 0, ei + 1) + (_l & 0));

fn syn_add_eff_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let g = rd64le(st, 8) in let fi = rd64le(st, 16) in
  (i >= g_guard_cnt(g)) ? st :
  (let rc = rd64le(g_eff_req_cnt(g), fi * 8) in
   let _w = (rc < 32) ? (let _x = wr64le(g_eff_reqs(g) + fi * 256, rc * 8, rd64le(gd_p(g, i), 32)) in wr64le(g_eff_req_cnt(g), fi * 8, rc + 1) + (_x & 0)) : 0 in
   wr64le(st, 0, i + 1) + (_w & 0));

fn synthesize_for_fn(g:int, fi:int, mode:int) -> int =
  let fp = fn_p(g, fi) in
  let _a0 = wr64le(g, 224, 0) in
  let rc = rd64le(g_eff_req_cnt(g + (_a0 & 0)), fi * 8) in
  let _ex = (rc > 0) ? iterate(syn_exist_step, rc, wr64le(wr64le(wr64le(g_scr(g) + 3584, 0, 0), 8, fi), 16, g)) : 0 in
  let before = g_guard_cnt(g + (_ex & 0)) in
  let _m1 = (mode == 1 || mode == 3) ? (
    let _c0 = wr64le(g, 112, 0) in
    let body = rd64le(fp, 112) in
    let _cl = (body >= 0) ? collect_call_sites(g + (_c0 & 0), body) : 0 in
    let nc = g_call_cnt(g + (_cl & 0)) in
    (nc > 0) ? iterate(syn_call_step, nc, wr64le(wr64le(wr64le(g_scr(g) + 3584, 0, 0), 8, g), 16, fi)) : 0) : 0 in
  let _m2 = (mode == 2 || mode == 3) ? (
    let body = rd64le(fp, 112) in let ec = rd64le(fp, 104) in
    (body >= 0 && ec > 0) ? (
      let ib = inline_pure_calls(g + (_m1 & 0), body, 6) in
      (expr_uses_only_params(g, ib, fp) != 0) ? (
        let w = g_work(g) in
        let _s0 = wr64le(w + 6464, 0, (g_sp(g) + 192)) in
        let _s1 = wr64le(w + 6592, 0, 6) in
        let _s2 = wr64le(w + 6720, 0, ib) in
        iterate(syn_ens_step, ec, wr64le(wr64le(wr64le(g_scr(g) + 3584, 0, 0), 8, g + ((_s0 + _s1 + _s2) & 0)), 16, fi))) : 0) : 0) : 0 in
  let after = g_guard_cnt(g + ((_m1 + _m2) & 0)) in
  let _ae = (after > before) ? iterate(syn_add_eff_step, after - before, wr64le(wr64le(wr64le(g_scr(g) + 3584, 0, before), 8, g), 16, fi)) : 0 in
  (after - before) + (_ae & 0);

// ---------- Stage 5: Greedy Backward Minimal Guard Pruning ----------
fn prune_ctx_conj_step(st:int, _k:int) -> int =
  let j = rd64le(st, 0) in let nc = rd64le(st, 8) in let cc_p = rd64le(st, 16) in
  (j >= nc || rd64le(cc_p, 0) >= 96) ? st :
  (let g = rd64le(st, 24) in let cc = rd64le(cc_p, 0) in
   let _w0 = wr64le(g_work(g) + 4160, cc * 8, rd64le(g_work(g) + 5184, j * 8)) in
   let _w1 = wr64le(cc_p, 0, cc + 1) in
   wr64le(st, 0, j + 1) + ((_w0 + _w1) & 0));
fn prune_ctx_req_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let g = rd64le(st, 8) in let fi = rd64le(st, 16) in let cc_p = rd64le(st, 24) in
  let fp = fn_p(g, fi) in
  (i >= rd64le(fp, 96) || rd64le(cc_p, 0) >= 96) ? st :
  (let s = simplify_pure_expr(g, rd64le(fp, 1272 + i * 8)) in
   let nc_p = g_scr(g) + 3984 in let _z = wr64le(nc_p, 0, 0) in
   let _c = collect_split_conjuncts(g + (_z & 0), s, g_work(g) + 5184, nc_p, 16) in
   let nc = rd64le(nc_p + (_c & 0), 0) in
   let _l = (nc > 0) ? iterate(prune_ctx_conj_step, nc, wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3712, 0, 0), 8, nc), 16, cc_p), 24, g)) : 0 in
   wr64le(st, 0, i + 1) + (_l & 0));
fn prune_ctx_g_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let g = rd64le(st, 8) in let idx = rd64le(st, 16) in
  let fi = rd64le(st, 24) in let cc_p = rd64le(st, 32) in
  (i >= g_guard_cnt(g) || rd64le(cc_p, 0) >= 96) ? st :
  (let ge = gd_p(g, i) in
   let _w = (i != idx && rd64le(ge, 40) != 0 && rd64le(ge, 0) == fi) ? (
     let cc = rd64le(cc_p, 0) in
     let _x = wr64le(g_work(g) + 4160, cc * 8, rd64le(ge, 32)) in
     wr64le(cc_p, 0, cc + 1) + (_x & 0)) : 0 in
   wr64le(st, 0, i + 1) + (_w & 0));
fn prune_step(st:int, _k:int) -> int =
  let idx = rd64le(st, 0) in
  (idx < 0) ? st :
  (let g = rd64le(st, 8) in let ge = gd_p(g, idx) in
   (rd64le(ge, 40) == 0) ? wr64le(st, 0, idx - 1) :
   (let fi = rd64le(ge, 0) in
    let cc_p = g_scr(g) + 3976 in let _z = wr64le(cc_p, 0, 0) in
    let _r = iterate(prune_ctx_req_step, 32, wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3584, 0, 0), 8, g + (_z & 0)), 16, fi), 24, cc_p)) in
    let _cg = iterate(prune_ctx_g_step, 64, wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3584, 0, 0), 8, g + (_r & 0)), 16, idx), 24, fi), 32, cc_p)) in
    let cc = rd64le(cc_p + (_cg & 0), 0) in
    let _pr = (atom_entailed_by(g, rd64le(ge, 32), g_work(g) + 4160, cc) != 0) ? (
      let _wa = wr64le(ge, 40, 0) in
      let pc = g_pruned_cnt(g) in
      let _cp = (pc < 64) ? (let _x = copy_bytes(ge, pr_p(g, pc), 640, g_scr(g) + 2048) in wr64le(g, 144, pc + 1) + (_x & 0)) : 0 in
      (_wa + _cp) & 0) : 0 in
    wr64le(st, 0, idx - 1) + (_pr & 0)));
fn prune_guards_backward(g:int) -> int =
  let _z = wr64le(g, 144, 0) in
  let gc = g_guard_cnt(g + (_z & 0)) in
  let _r = (gc > 0) ? iterate(prune_step, gc, wr64le(wr64le(g_scr(g) + 3904, 0, gc - 1), 8, g)) : 0 in
  0 + (_r & 0);

// ---------- inject_requires_into_fn ----------
fn skip_parens_step(st:int, _k:int) -> int =
  let p = rd64le(st, 0) in let pd = rd64le(st, 8) in let pos = p_pos(p) in let len = rd64le(p, 8) in
  (pos >= len || pd <= 0) ? st :
  (let c = ub(rd64le(p, 0), pos) in
   let npd = (c == 40) ? (pd + 1) : ((c == 41) ? (pd - 1) : pd) in
   let _u = p_set(p, pos + 1) in
   wr64le(st, 8, npd) + (_u & 0));
fn skip_req_body_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let p = rd64le(st, 8) in let scr = rd64le(st, 16) in let bs = rd64le(st, 24) in let g = rd64le(st, 32) in
   let pos = p_pos(p) in let len = rd64le(p, 8) in let s = rd64le(p, 0) in
   (pos >= len) ? wr64le(st, 0, 1) :
   ((peek_kw(p, (g_sp(g) + 168), 8, scr) != 0 || peek_kw(p, (g_sp(g) + 184), 7, scr) != 0) ? wr64le(st, 0, 1) :
    (let c = ub(s, pos) in
     (c == 61 && (pos + 1 >= len || ub(s, pos + 1) != 61) && (pos <= bs || (ub(s, pos - 1) != 33 && ub(s, pos - 1) != 60 && ub(s, pos - 1) != 62 && ub(s, pos - 1) != 61))) ?
       wr64le(st, 0, 1) : (let _u = p_set(p, pos + 1) in st + (_u & 0)))));
fn scan_nl_step(st:int, _k:int) -> int =
  let k = rd64le(st, 0) in let end_k = rd64le(st, 8) in
  (k >= end_k) ? st :
  (let s = rd64le(st, 16) in
   let _u = (ub(s, k) == 10) ? (let _a = wr64le(st, 24, 1) in let _b = wr64le(st, 32, 1) in wr64le(st, 40, k + 1) + ((_a + _b) & 0)) : 0 in
   wr64le(st, 0, k + 1) + (_u & 0));
fn scan_ind_step(st:int, _k:int) -> int =
  let il = rd64le(st, 0) in let line_nl = rd64le(st, 8) in let end_p = rd64le(st, 16) in
  (line_nl + il >= end_p || il >= 31) ? st :
  (let c = ub(rd64le(st, 24), line_nl + il) in
   (c == 32 || c == 9) ? (let _w = wr_b(rd64le(st, 32), il, c) in wr64le(st, 0, il + 1) + (_w & 0)) : st);
fn scan_inj_pos_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let g = rd64le(st, 8) in let p = rd64le(st, 16) in let bs = rd64le(st, 24) in
   let scr = g_scr(g) in let s = rd64le(p, 0) in let len = rd64le(p, 8) in
   (p_pos(p) >= len) ? wr64le(st, 0, 1) :
   (let ws_s = p_pos(p) in
    let _ws = skip_ws_comments(p, scr) in
    let ep = p_pos(p + (_ws & 0)) in
    let nls = iterate(scan_nl_step, ep - ws_s, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 2048, 0, ws_s), 8, ep), 16, s), 24, rd64le(st, 40)), 32, 0), 40, ws_s)) in
    let is_ml = rd64le(nls, 24) in let fnl = rd64le(nls, 32) in let lnl = rd64le(nls, 40) in
    let _um = wr64le(st, 40, is_ml) in
    let _ui = (fnl != 0) ? (
      let ind = g_work(g) + 4096 in
      let ir = iterate(scan_ind_step, 32, wr64le(wr64le(wr64le(wr64le(wr64le(scr + 2560, 0, 0), 8, lnl), 16, ep), 24, s), 32, ind)) in
      let il = rd64le(ir, 0) in let _z = wr_b(ind, il, 0) in
      wr64le(st, 48, il) + ((_ir_dep(_z)) & 0)) : 0 in
    ((peek_kw(p, (g_sp(g) + 184), 7, scr) != 0 || (ep < len && ub(s, ep) == 61)) ?
      (let ip = (fnl != 0) ? (lnl - 1) : ws_s in wr64le(wr64le(st, 32, ip), 0, 1) + ((_um + _ui) & 0)) :
     ((match_kw(p, (g_sp(g) + 168), 8, scr) != 0) ? (
        let _sr = iterate(skip_req_body_step, 2048, wr64le(wr64le(wr64le(wr64le(wr64le(scr + 2048, 0, 0), 8, p), 16, scr), 24, bs), 32, g)) in
        st + ((_um + _ui + _sr) & 0)) :
      wr64le(wr64le(st, 32, ws_s), 0, 1) + ((_um + _ui) & 0)))));

fn inj_emit_guards_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let g_cnt = rd64le(st, 8) in
  (i >= g_cnt) ? st :
  (let g = rd64le(st, 16) in let dst = rd64le(st, 24) in let op_p = rd64le(st, 32) in
   let is_ml = rd64le(st, 40) in let il = rd64le(st, 48) in
   let gi = rd64le(g_work(g) + 5952, i * 8) in
   let ge = gd_p(g, gi) in
   let _p1 = (is_ml != 0) ? (
     let _a = b_putc(dst, 65536, op_p, 10) in
     let _b = b_put(dst + (_a & 0), 65536, op_p, g_work(g) + 4096, il, g_scr(g) + 2048) in
     b_put(dst + (_b & 0), 65536, op_p, (g_sp(g) + 416), 9, g_scr(g) + 2048)) :
     b_put(dst, 65536, op_p, (g_sp(g) + 432), 10, g_scr(g) + 2048) in
   let _p2 = b_put(dst + (_p1 & 0), 65536, op_p, ge + 112, rd64le(ge, 16), g_scr(g) + 2048) in
   wr64le(st, 0, i + 1) + ((_p1 + _p2) & 0));

fn inj_find_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let g = rd64le(st, 8) in let p = rd64le(st, 16) in let scr = g_scr(g) in
   let len = rd64le(p, 8) in
   (p_pos(p) >= len) ? wr64le(st, 0, 2) :
   (let _ws = skip_ws_comments(p, scr) in
    (match_kw(p + (_ws & 0), (g_sp(g) + 104), 2, scr) == 0) ? (
      let _sk = iterate(skip_to_semi_step, 4096, wr64le(scr + 2048, 0, p)) in
      let np = p_pos(p + (_sk & 0)) in
      let _u = (np < len) ? p_set(p, np + 1) : 0 in
      st + ((_sk + _u) & 0)) :
    (let idb = g_work(g) + 3968 in let nlp = scr + 64 in
     (parse_ident(p, idb, 64, nlp, scr) == 0) ? wr64le(st, 0, 2) :
     (let matched = str_eq(idb, rd64le(nlp, 0), rd64le(st, 24), rd64le(st, 32), scr) in
      (match_sym(p, (g_sp(g) + 200), 1, scr) == 0) ? wr64le(st, 0, 2) :
      (let _sp = iterate(skip_parens_step, 512, wr64le(wr64le(scr + 2048, 0, p), 8, 1)) in
       let _rt = (match_sym(p + (_sp & 0), (g_sp(g) + 256), 2, scr) != 0) ? skip_type_expr(g, p, scr) : 0 in
       (matched == 0) ? (
         let _sk = iterate(skip_to_semi_step, 4096, wr64le(scr + 2048, 0, p + (_rt & 0))) in
         let np = p_pos(p + (_sk & 0)) in
         let _u = (np < len) ? p_set(p, np + 1) : 0 in
         st + ((_sk + _u) & 0)) :
       wr64le(wr64le(st, 0, 1), 40, p_pos(p + (_rt & 0))))))));

fn inject_requires_into_fn(g:int, src:int, slen:int, fname:int, flen:int, g_cnt:int, dst:int) -> int =
  (g_cnt == 0) ? (let _c = copy_bytes(src, dst, slen, g_scr(g)) in slen + (_c & 0)) :
  (let p = g_scr(g) + 3584 in
   let _p0 = wr64le(p, 0, src) in let _p1 = wr64le(p, 8, slen) in let _p2 = wr64le(p, 16, 0) in
   let fr = iterate(inj_find_step, 128, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3712, 0, 0), 8, g + ((_p0 + _p1 + _p2) & 0)), 16, p), 24, fname), 32, flen), 40, 0)) in
   (rd64le(fr, 0) != 1) ? (let _c = copy_bytes(src, dst, slen, g_scr(g)) in let _z = wr_b(dst + (_c & 0), slen, 0) in slen + ((_c + _z) & 0)) :
   (let bs = rd64le(fr, 40) in
    let ind = g_work(g) + 4096 in
    let _i0 = wr_b(ind, 0, 32) in let _i1 = wr_b(ind + (_i0 & 0), 1, 32) in let _i2 = wr_b(ind + (_i1 & 0), 2, 0) in
    let sr = iterate(scan_inj_pos_step, 128, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3712, 0, 0), 8, g + ((_i0 + _i1 + _i2) & 0)), 16, p), 24, bs), 32, bs), 40, 0), 48, 2)) in
    let ip = rd64le(sr, 32) in let is_ml = rd64le(sr, 40) in let il = rd64le(sr, 48) in
    let op_p = g_scr(g) + 3976 in
    let _c1 = (ip > 0) ? copy_bytes(src, dst, ip, g_scr(g)) : 0 in
    let _o0 = wr64le(op_p, 0, ip + (_c1 & 0)) in
    let _eg = iterate(inj_emit_guards_step, g_cnt, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3712, 0, 0), 8, g_cnt), 16, g + ((_c1 + _o0) & 0)), 24, dst), 32, op_p), 40, is_ml), 48, il)) in
    let out_pos = rd64le(op_p + (_eg & 0), 0) in
    let rem = slen - ip in
    let _c2 = (rem > 0 && out_pos + rem < 65536) ? copy_bytes(src + ip, dst + out_pos, rem, g_scr(g)) : 0 in
    let final_p = (rem > 0 && out_pos + rem < 65536) ? (out_pos + rem) : out_pos in
    let _z = wr_b(dst + (_c2 & 0), final_p, 0) in
    final_p + ((_c2 + _z) & 0)));

// ---------- run_wp_repair ----------
fn init_eff_inner_step(st:int, _k:int) -> int =
  let j = rd64le(st, 0) in let rc = rd64le(st, 8) in
  (j >= rc) ? st :
  (let g = rd64le(st, 16) in let i = rd64le(st, 24) in
   let _w = wr64le(g_eff_reqs(g) + i * 256, j * 8, rd64le(fn_p(g, i), 1272 + j * 8)) in
   wr64le(st, 0, j + 1) + (_w & 0));
fn init_eff_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let g = rd64le(st, 8) in
  (i >= g_fn_cnt(g)) ? st :
  (let rc = rd64le(fn_p(g, i), 96) in
   let _w = wr64le(g_eff_req_cnt(g), i * 8, rc) in
   let _in = (rc > 0) ? iterate(init_eff_inner_step, rc, wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3712, 0, 0), 8, rc), 16, g + (_w & 0)), 24, i)) : 0 in
   wr64le(st, 0, i + 1) + ((_w + _in) & 0));
fn syn_topo_step(st:int, _k:int) -> int =
  let ti = rd64le(st, 0) in let g = rd64le(st, 8) in
  (ti >= g_topo_cnt(g)) ? st :
  (let add = synthesize_for_fn(g, rd64le(g_topo_ord(g), ti * 8), rd64le(st, 16)) in
   wr64le(wr64le(st, 0, ti + 1), 24, rd64le(st, 24) + add));
fn gather_gidxs_step(st:int, _k:int) -> int =
  let gi = rd64le(st, 0) in let g = rd64le(st, 8) in let fi = rd64le(st, 16) in
  (gi >= g_guard_cnt(g)) ? st :
  (let ge = gd_p(g, gi) in
   let _w = (rd64le(ge, 40) != 0 && rd64le(ge, 0) == fi) ? (
     let gc = rd64le(st, 24) in
     let _x = wr64le(g_work(g) + 5952, gc * 8, gi) in
     wr64le(st, 24, gc + 1) + (_x & 0)) : 0 in
   wr64le(st, 0, gi + 1) + (_w & 0));
fn recon_fn_step(st:int, _k:int) -> int =
  let fi = rd64le(st, 0) in let g = rd64le(st, 8) in
  (fi >= g_fn_cnt(g)) ? st :
  (let gg = iterate(gather_gidxs_step, 64, wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3712, 0, 0), 8, g), 16, fi), 24, 0)) in
   let gc = rd64le(gg, 24) in
   (gc > 0) ? (
     let cur = rd64le(st, 16) in let nxt = rd64le(st, 24) in let clen = rd64le(st, 32) in
     let nlen = inject_requires_into_fn(g, cur, clen, fn_p(g, fi), rd64le(fn_p(g, fi), 64), gc, nxt) in
     wr64le(wr64le(wr64le(wr64le(st, 0, fi + 1), 16, nxt), 24, cur), 32, nlen)
   ) : wr64le(st, 0, fi + 1));

fn run_mode_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let mi = rd64le(st, 8) in let nmodes = rd64le(st, 16) in
   (mi >= nmodes) ? wr64le(st, 0, 2) :
   (let g = rd64le(st, 24) in let req_mode = rd64le(st, 32) in
    let do_prune = rd64le(st, 40) in let src = rd64le(st, 48) in
    let slen = rd64le(st, 56) in let out_src = rd64le(st, 64) in
    let m = (req_mode == 0) ? ((mi == 0) ? 1 : ((mi == 1) ? 2 : 3)) : req_mode in
    let _g0 = wr64le(g, 128, 0) in let _p0 = wr64le(g, 144, 0) in
    let _ie = iterate(init_eff_step, 64, wr64le(wr64le(g_scr(g) + 3904, 0, 0), 8, g + ((_g0 + _p0) & 0))) in
    let sr = iterate(syn_topo_step, 64, wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3904, 0, 0), 8, g + (_ie & 0)), 16, m), 24, 0)) in
    let total_added = rd64le(sr, 24) in
    (total_added > 0) ? (
      let _mu = wr64le(g, 248, m) in
      let _pr = (do_prune != 0 && g_guard_cnt(g + (_mu & 0)) > 1) ? prune_guards_backward(g) : 0 in
      let cur_len0 = (slen < 65536) ? slen : 65535 in
      let _cp = copy_bytes(src, g_work_a(g), cur_len0, g_scr(g) + (_pr & 0)) in
      let _z0 = wr_b(g_work_a(g) + (_cp & 0), cur_len0, 0) in
      let rf = iterate(recon_fn_step, 64, wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3904, 0, 0), 8, g + ((_cp + _z0) & 0)), 16, g_work_a(g)), 24, g_work_b(g)), 32, cur_len0)) in
      let flen = rd64le(rf, 32) in
      let cfl = (flen >= 65536) ? 65535 : flen in
      let _co = copy_bytes(rd64le(rf, 16), out_src, cfl, g_scr(g)) in
      let _zo = wr_b(out_src + (_co & 0), cfl, 0) in
      wr64le(wr64le(st, 0, 1), 72, cfl) + ((_co + _zo) & 0)
    ) : wr64le(st, 8, mi + 1)));

fn run_wp_repair(g:int, src:int, slen:int, req_mode:int, do_prune:int, out_src:int) -> int =
  let _g0 = wr64le(g, 128, 0) in let _p0 = wr64le(g, 144, 0) in let _m0 = wr64le(g, 248, 1) in
  (parse_program(g + ((_g0 + _p0 + _m0) & 0), src, slen) == 0) ? 0 :
  (let _bt = build_topo_order(g) in
   let nmodes = (req_mode == 0) ? 3 : 1 in
   let st = g_scr(g) + 4000 in
   let _w0 = wr64le(st, 0, 0) in let _w1 = wr64le(st, 8, 0) in
   let _w2 = wr64le(st, 16, nmodes) in let _w3 = wr64le(st, 24, g + (_bt & 0)) in
   let _w4 = wr64le(st, 32, req_mode) in let _w5 = wr64le(st, 40, do_prune) in
   let _w6 = wr64le(st, 48, src) in let _w7 = wr64le(st, 56, slen) in
   let _w8 = wr64le(st, 64, out_src) in let _w9 = wr64le(st, 72, 0) in
   let rf = iterate(run_mode_step, 4, st + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9) & 0)) in
   rd64le(rf, 72));

// ---------- Built-in Selftest (6/6) ----------
fn st_find_guard_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 8) in let g = rd64le(st, 16) in
   (i >= g_guard_cnt(g)) ? wr64le(st, 0, 2) :
   (let ge = gd_p(g, i) in
    (rd64le(ge, 40) != 0 && str_eq_lit(ge + 112, rd64le(ge, 16), rd64le(st, 24), rd64le(st, 32), g_scr(g) + 2048) != 0) ?
      wr64le(st, 0, 1) : wr64le(st, 8, i + 1)));
fn st_has_active_guard(g:int, lit:int, ll:int) -> int =
  (rd64le(iterate(st_find_guard_step, 65, wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 3328, 0, 0), 8, 0), 16, g), 24, lit), 32, ll)), 0) == 1) ? 1 : 0;

effect(write)
fn run_selftest(g:int) -> int =
  let os = g_out_src(g) in
  let l1 = run_wp_repair(g, (g_sp(g) + 1144), 95, 1, 1, os) in
  let p1 = (l1 > 0 && g_guard_cnt(g) >= 2) ? 1 : 0 in
  let l2 = run_wp_repair(g, (g_sp(g) + 1240), 49, 2, 1, os) in
  let p2 = (l2 > 0 && st_has_active_guard(g, (g_sp(g) + 1296), 6) != 0) ? 1 : 0 in
  let l3 = run_wp_repair(g, (g_sp(g) + 1304), 66, 2, 1, os) in
  let p3 = (l3 > 0 && g_guard_cnt(g) >= 1) ? 1 : 0 in
  let l4 = run_wp_repair(g, (g_sp(g) + 1376), 114, 1, 1, os) in
  let p4 = (l4 > 0 && st_has_active_guard(g, (g_sp(g) + 1496), 7) != 0) ? 1 : 0 in
  let l5 = run_wp_repair(g, (g_sp(g) + 1504), 127, 1, 1, os) in
  let p5 = (l5 > 0 && g_pruned_cnt(g) >= 1) ? 1 : 0 in
  let l6 = run_wp_repair(g, (g_sp(g) + 1632), 27, 0, 1, os) in
  let p6 = (l6 == 0 && g_parse_err(g) != 0) ? 1 : 0 in
  let pass = p1 + p2 + p3 + p4 + p5 + p6 in
  let _r0 = out_reset(g) in
  let _a1 = out_put(g + (_r0 & 0), (g_sp(g) + 1104), 23) in
  let _a2 = out_put_i64(g + (_a1 & 0), pass) in
  let _a3 = out_put(g + (_a2 & 0), (g_sp(g) + 1128), 8) in
  let _w = w_all(1, g_out(g) + (_a3 & 0), g_opos(g), g_scr(g)) in
  ((pass == 6) ? 0 : 1) + (_w & 0);

// ---------- JSON Output Emitter ----------
fn emit_inj_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let g = rd64le(st, 8) in
  (i >= g_guard_cnt(g)) ? st :
  (let ge = gd_p(g, i) in
   (rd64le(ge, 40) == 0) ? wr64le(st, 0, i + 1) :
   (let first = rd64le(st, 16) in
    let _cm = (first == 0) ? out_putc(g, 44) : 0 in
    let _ob = out_putc(g + (_cm & 0), 123) in
    let _f1 = json_kv_str(g + (_ob & 0), (g_sp(g) + 856), 8, ge + 48, rd64le(ge, 8), 0) in
    let _f2 = json_kv_str(g + (_f1 & 0), (g_sp(g) + 872), 5, ge + 112, rd64le(ge, 16), 1) in
    let _f3 = json_kv_str(g + (_f2 & 0), (g_sp(g) + 880), 6, ge + 496, rd64le(ge, 24), 1) in
    let _cb = out_putc(g + (_f3 & 0), 125) in
    wr64le(wr64le(st, 0, i + 1), 16, 0) + (_cb & 0)));

fn emit_pru_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let g = rd64le(st, 8) in
  (i >= g_pruned_cnt(g)) ? st :
  (let ge = pr_p(g, i) in
   let _cm = (i > 0) ? out_putc(g, 44) : 0 in
   let _ob = out_putc(g + (_cm & 0), 123) in
   let _f1 = json_kv_str(g + (_ob & 0), (g_sp(g) + 856), 8, ge + 48, rd64le(ge, 8), 0) in
   let _f2 = json_kv_str(g + (_f1 & 0), (g_sp(g) + 872), 5, ge + 112, rd64le(ge, 16), 1) in
   let _f3 = json_kv_str(g + (_f2 & 0), (g_sp(g) + 880), 6, ge + 496, rd64le(ge, 24), 1) in
   let _cb = out_putc(g + (_f3 & 0), 125) in
   wr64le(st, 0, i + 1) + (_cb & 0));

effect(write)
fn emit_json_output(g:int, nbytes:int, rlen:int, elapsed_us:int) -> int =
  let hdata = (rlen > 0) ? g_out_src(g) : g_src_in(g) in
  let hlen = (rlen > 0) ? rlen : nbytes in
  let _sh = sha256_hex(hdata, hlen, g_hex(g), g_sha(g), g_scr(g)) in
  let _r0 = out_reset(g + (_sh & 0)) in
  let _ob = out_putc(g + (_r0 & 0), 123) in
  let _k1 = json_kv_str(g + (_ob & 0), (g_sp(g) + 592), 6, (g_sp(g) + 600), 27, 0) in
  let st_p = (rlen > 0) ? (g_sp(g) + 640) : ((g_parse_err(g) != 0) ? (g_sp(g) + 656) : (g_sp(g) + 672)) in
  let st_l = (rlen > 0) ? 8 : ((g_parse_err(g) != 0) ? 11 : 10) in
  let _k2 = json_kv_str(g + (_k1 & 0), (g_sp(g) + 632), 6, st_p, st_l, 1) in
  let _k3 = json_kv_str(g + (_k2 & 0), (g_sp(g) + 688), 8, (g_sp(g) + 704), 30, 1) in
  let _k4 = (rlen > 0) ? (
    let mu = g_mode_used(g) in
    let mp = (mu == 1) ? (g_sp(g) + 472) : ((mu == 2) ? (g_sp(g) + 512) : (g_sp(g) + 552)) in
    let ml = (mu == 1) ? 38 : ((mu == 2) ? 37 : 36) in
    json_kv_str(g + (_k3 & 0), (g_sp(g) + 736), 6, mp, ml, 1)) : 0 in
  let _k5 = json_kv_str(g + ((_k3 + _k4) & 0), (g_sp(g) + 744), 12, g_hex(g), 64, 1) in
  let _k6 = json_kv_i64(g + (_k5 & 0), (g_sp(g) + 760), 9, elapsed_us, 1) in
  let _k7 = json_kv_i64(g + (_k6 & 0), (g_sp(g) + 776), 15, g_fn_cnt(g), 1) in
  let _ip = out_put(g + (_k7 & 0), (g_sp(g) + 792), 19) in
  let _ig = iterate(emit_inj_step, 64, wr64le(wr64le(wr64le(g_scr(g) + 3904, 0, 0), 8, g + (_ip & 0)), 16, 1)) in
  let _ic = out_putc(g + (_ig & 0), 93) in
  let _pp = out_put(g + (_ic & 0), (g_sp(g) + 816), 17) in
  let _pg = iterate(emit_pru_step, 64, wr64le(wr64le(g_scr(g) + 3904, 0, 0), 8, g + (_pp & 0))) in
  let _pc = out_putc(g + (_pg & 0), 93) in
  let _sp = (rlen > 0) ? (let _a = out_put(g + (_pc & 0), (g_sp(g) + 840), 10) in json_emit_str(g + (_a & 0), g_out_src(g), rlen)) : 0 in
  let _cl = out_putc(g + ((_pc + _sp) & 0), 125) in
  let _nl = out_putc(g + (_cl & 0), 10) in
  let _w = w_all(1, g_out(g) + (_nl & 0), g_opos(g), g_scr(g)) in
  ((rlen > 0) ? 0 : ((g_parse_err(g) != 0) ? 2 : 1)) + (_w & 0);

// ---------- CLI Arg Parser & main ----------
// State in scr+3584: [i, argc, req_mode, do_prune, emit_source, path, status(0=ok,1=selftest,2=err3), g]
fn parse_args_step(st:int, _k:int) -> int =
  (rd64le(st, 48) != 0) ? st :
  (let i = rd64le(st, 0) in let argc = rd64le(st, 8) in
   (i >= argc) ? st :
   (let g = rd64le(st, 56) in let scr = g_scr(g) in
    let a = cli_argv_ptr(i) in
    (cstr_eq_lit(a, (g_sp(g) + 0), 10, scr) != 0) ? wr64le(st, 48, 1) :
    (cstr_eq_lit(a, (g_sp(g) + 32), 10, scr) != 0) ? wr64le(wr64le(st, 24, 0), 0, i + 1) :
    (cstr_eq_lit(a, (g_sp(g) + 48), 13, scr) != 0) ? wr64le(wr64le(st, 32, 1), 0, i + 1) :
    (cstr_eq_lit(a, (g_sp(g) + 64), 6, scr) != 0) ? wr64le(wr64le(st, 32, 0), 0, i + 1) :
    (cstr_eq_lit(a, (g_sp(g) + 16), 6, scr) != 0) ? (
      (i + 1 >= argc) ? wr64le(st, 48, 2) :
      (let m = cli_argv_ptr(i + 1) in
       (cstr_eq_lit(m, (g_sp(g) + 72), 4, scr) != 0) ? wr64le(wr64le(st, 16, 0), 0, i + 2) :
       (cstr_eq_lit(m, (g_sp(g) + 80), 6, scr) != 0) ? wr64le(wr64le(st, 16, 1), 0, i + 2) :
       (cstr_eq_lit(m, (g_sp(g) + 88), 7, scr) != 0) ? wr64le(wr64le(st, 16, 2), 0, i + 2) :
       (cstr_eq_lit(m, (g_sp(g) + 96), 4, scr) != 0) ? wr64le(wr64le(st, 16, 3), 0, i + 2) :
       wr64le(st, 48, 2))) :
    (cstr_eq_lit(a, (g_sp(g) + 24), 4, scr) != 0) ? (
      (i + 1 >= argc) ? wr64le(st, 48, 2) :
      (let fn_a = cli_argv_ptr(i + 1) in
       let fc = g_filter_cnt(g) in
       let _cp = (fc < 64) ? (
         let _c = copy_str_clamp(g_filters(g) + fc * 64, 64, fn_a, cstr_len(fn_a, scr), 0, scr) in
         wr64le(g, 160, fc + 1) + (_c & 0)) : 0 in
       wr64le(st, 0, i + 2) + (_cp & 0))) :
    ((ub(a, 0) == 45) ? wr64le(st, 48, 3) :
     ((rd64le(st, 40) != 0) ? wr64le(st, 48, 2) :
      wr64le(wr64le(st, 40, a), 0, i + 1)))));

fn init_g_a(g:int, mem:int) -> int =
  let _g00 = wr64le(g, 0, mem) in
  let _g01 = wr64le(g, 8, mem + 66048) in
  let _g02 = wr64le(g, 16, mem + 132096) in
  let _g03 = wr64le(g, 24, mem + 198144) in
  let _g04 = wr64le(g, 32, mem + 264192) in
  let _g05 = wr64le(g, 40, 0) in
  let _g06 = wr64le(g, 48, mem + 395264) in
  let _g07 = wr64le(g, 56, 0) in
  let _g08 = wr64le(g, 64, mem + 460800) in
  let _g09 = wr64le(g, 72, mem + 477184) in
  let _g10 = wr64le(g, 80, 0) in
  let _g11 = wr64le(g, 88, mem + 1263616) in
  let _g12 = wr64le(g, 96, 0) in
  let _g13 = wr64le(g, 104, mem + 1378304) in
  let _g14 = wr64le(g, 112, 0) in
  let _g15 = wr64le(g, 120, mem + 1396736) in
  let _g16 = wr64le(g, 128, 0) in
  let _g17 = wr64le(g, 136, mem + 1437696) in
  let _g18 = wr64le(g, 144, 0) in
  let _g19 = wr64le(g, 152, mem + 1478656) in
  0 + ((_g00 + _g01 + _g02 + _g03 + _g04 + _g05 + _g06 + _g07 + _g08 + _g09 + _g10 + _g11 + _g12 + _g13 + _g14 + _g15 + _g16 + _g17 + _g18 + _g19) & 0);

fn init_g_b(g:int, mem:int) -> int =
  let _g20 = wr64le(g, 160, 0) in
  let _g21 = wr64le(g, 168, mem + 1482752) in
  let _g22 = wr64le(g, 176, 0) in
  let _g23 = wr64le(g, 184, mem + 1483264) in
  let _g24 = wr64le(g, 192, mem + 1483776) in
  let _g25 = wr64le(g, 200, mem + 1500160) in
  let _g26 = wr64le(g, 208, mem + 1500672) in
  let _g27 = wr64le(g, 216, mem + 1525248) in
  let _g28 = wr64le(g, 224, 0) in
  let _g29 = wr64le(g, 232, mem + 1525760) in
  let _g30 = wr64le(g, 240, 0) in
  let _g31 = wr64le(g, 248, 1) in
  let _g32 = wr64le(g, 256, mem + 1530624) in
  let _g33 = wr64le(g, 264, mem + 1536192) in
  let _g34 = wr64le(g, 272, mem + 1798336) in
  let _g35 = wr64le(g, 280, mem + 1534720) in
  let _g36 = wr64le(g, 288, mem + 1535744) in
  let _g37 = wr64le(g, 296, mem + 1535872) in
  let _g38 = wr64le(g, 304, mem + 1536128) in
  let _g39 = wr64le(g, 312, mem + 1536160) in
  0 + ((_g20 + _g21 + _g22 + _g23 + _g24 + _g25 + _g26 + _g27 + _g28 + _g29 + _g30 + _g31 + _g32 + _g33 + _g34 + _g35 + _g36 + _g37 + _g38 + _g39) & 0);

effect(mmap, openat, read, write, close, fstat, clock_gettime, exit_group)
fn main() -> int =
  let mem = fx_mmap(2097152) in
  let g = mem + 1530112 in
  let _ga = init_g_a(g, mem) in
  let _gb = init_g_b(g + (_ga & 0), mem) in
  let _is = init_strings(g_sp(g + ((_ga + _gb) & 0))) in
  let argc = cli_argc() + (_is & 0) in
  (argc < 2) ? (
    let _w = w_all(2, (g_sp(g) + 888), 136, g_scr(g)) in
    fx_exit(3 + (_w & 0))) :
  (let ast = g_scr(g) + 3584 in
   let _a0 = wr64le(ast, 0, 1) in let _a1 = wr64le(ast, 8, argc) in
   let _a2 = wr64le(ast, 16, 0) in let _a3 = wr64le(ast, 24, 1) in
   let _a4 = wr64le(ast, 32, 0) in let _a5 = wr64le(ast, 40, 0) in
   let _a6 = wr64le(ast, 48, 0) in let _a7 = wr64le(ast, 56, g) in
   let af = iterate(parse_args_step, argc, ast + ((_a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7) & 0)) in
   let status = rd64le(af, 48) in
   (status == 1) ? fx_exit(run_selftest(g)) :
   (status == 3) ? (let _w = w_all(2, (g_sp(g) + 1032), 20, g_scr(g)) in fx_exit(3 + (_w & 0))) :
   ((status == 2 || rd64le(af, 40) == 0) ? fx_exit(3) :
    (let path = rd64le(af, 40) in
     let req_mode = rd64le(af, 16) in
     let do_prune = rd64le(af, 24) in
     let emit_source = rd64le(af, 32) in
     let len_p = g_scr(g) + 3968 in
     let nb = read_file_nofollow(path, g_src_in(g), g_stat(g), len_p, g_scr(g)) in
     (nb < 0) ? (let _w = w_all(2, (g_sp(g) + 1056), 47, g_scr(g)) in fx_exit(4 + (_w & 0))) :
     (let _ct0 = fx_clock_gettime(1, g_t0(g)) in
      let rlen = run_wp_repair(g + (_ct0 & 0), g_src_in(g), nb, req_mode, do_prune, g_out_src(g)) in
      let _ct1 = fx_clock_gettime(1, g_t1(g) + (rlen & 0)) in
      let dt = (rd64le(g_t1(g) + (_ct1 & 0), 0) - rd64le(g_t0(g), 0)) * 1000000 + (rd64le(g_t1(g), 8) - rd64le(g_t0(g), 8)) / 1000 in
      let elapsed_us = (dt < 0) ? 0 : dt in
      (emit_source != 0) ? (
        (rlen == 0) ? fx_exit((g_parse_err(g) != 0) ? 2 : 1) :
        (let _w = w_all(1, g_out_src(g), rlen, g_scr(g)) in fx_exit(0 + (_w & 0)))) :
      fx_exit(emit_json_output(g, nb, rlen, elapsed_us))))));
