fn render_op_let(g:int, rst:int, sp_p:int, a:int, depth:int) -> int =
  let _p1 = rs_push(rst, sp_p, 1, nd_a(g, a, 1), depth + 1) in
  let _p2 = rs_push(rst + (_p1 & 0), sp_p, 2, (g_sp(g) + 376), 4) in
  let _p3 = rs_push(rst + (_p2 & 0), sp_p, 1, nd_a(g, a, 0), depth + 1) in
  let _p4 = rs_push(rst + (_p3 & 0), sp_p, 2, (g_sp(g) + 368), 3) in
  let _p5 = rs_push(rst + (_p4 & 0), sp_p, 4, nd_so(g, a), nd_sl(g, a)) in
  let _p6 = rs_push(rst + (_p5 & 0), sp_p, 2, (g_sp(g) + 384), 4) in
  (_p1 + _p2 + _p3 + _p4 + _p5 + _p6) & 0;

fn render_op_bin(g:int, rst:int, sp_p:int, a:int, op:int, na:int, pp:int, depth:int) -> int =
  let lhs = nd_a(g, a, 0) in let rhs = nd_a(g, a, 1) in
  ((op == 16 || op == 15) && na == 2 && lhs >= 0 && nd_op(g, lhs) == 9 && nd_na(g, lhs) == 2 && rhs >= 0 && nd_op(g, rhs) == 1 && nd_iv(g, rhs) == 0) ? (
    let _p0 = (pp > 3) ? rs_push(rst, sp_p, 0, 41, 0) : 0 in
    let _p1 = rs_push(rst + (_p0 & 0), sp_p, 1, nd_a(g, lhs, 1), 4 * 256 + depth + 1) in
    let _p2 = (op == 16) ? rs_push(rst + (_p1 & 0), sp_p, 2, (g_sp(g) + 400), 4) : rs_push(rst + (_p1 & 0), sp_p, 2, (g_sp(g) + 408), 3) in
    let _p3 = rs_push(rst + (_p2 & 0), sp_p, 1, nd_a(g, lhs, 0), 4 * 256 + depth + 1) in
    let _p4 = (pp > 3) ? rs_push(rst + (_p3 & 0), sp_p, 0, 40, 0) : 0 in
    (_p0 + _p1 + _p2 + _p3 + _p4) & 0
  ) : (
    let prec = bin_op_prec(op) in
    let _p0 = (pp > prec) ? rs_push(rst, sp_p, 0, 41, 0) : 0 in
    let _p1 = rs_push(rst + (_p0 & 0), sp_p, 1, rhs, (prec + 1) * 256 + depth + 1) in
    let _p2 = rs_push(rst + (_p1 & 0), sp_p, 0, 32, 0) in
    let _p3 = rs_push(rst + (_p2 & 0), sp_p, 2, bin_op_sym_p(g, op), bin_op_sym_l(op)) in
    let _p4 = rs_push(rst + (_p3 & 0), sp_p, 0, 32, 0) in
    let _p5 = rs_push(rst + (_p4 & 0), sp_p, 1, lhs, prec * 256 + depth + 1) in
    let _p6 = (pp > prec) ? rs_push(rst + (_p5 & 0), sp_p, 0, 40, 0) : 0 in
    (_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6) & 0
  );

fn render_node_step(g:int, buf:int, cap:int, pos_p:int, rst:int, sp_p:int, a:int, b:int) -> int =
  let pp = b / 256 in let depth = b % 256 in
  (a < 0 || depth > 48) ? b_put(buf, cap, pos_p, (g_sp(g) + 112), 4, g_scr(g) + 2048) :
  let op = nd_op(g, a) in let na = nd_na(g, a) in
  (op == 1) ? b_put_i64(buf, cap, pos_p, nd_iv(g, a), g_scr(g) + 2048) :
  (op == 2) ? ((nd_bv(g, a) != 0) ? b_put(buf, cap, pos_p, (g_sp(g) + 112), 4, g_scr(g) + 2048) : b_put(buf, cap, pos_p, (g_sp(g) + 120), 5, g_scr(g) + 2048)) :
  (op == 3 || op == 4) ? b_put(buf, cap, pos_p, g_pool(g) + nd_so(g, a), nd_sl(g, a), g_scr(g) + 2048) :
  (op == 7) ? render_op_not(g, rst, sp_p, a, pp, depth) :
  (op == 6) ? (let _p1 = rs_push(rst, sp_p, 1, nd_a(g, a, 0), 7 * 256 + depth + 1) in let _p2 = rs_push(rst + (_p1 & 0), sp_p, 0, 45, 0) in (_p1 + _p2) & 0) :
  (op == 19) ? render_op_if(g, rst, sp_p, a, pp, depth) :
  (op == 20) ? render_op_call(g, rst, sp_p, a, na, depth) :
  (op == 5) ? render_op_let(g, rst, sp_p, a, depth) :
  render_op_bin(g, rst, sp_p, a, op, na, pp, depth);

fn render_step(st:int, _k:int) -> int =
  let sp_p = rd64le(st, 32) in
  let sp = rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  let g = rd64le(st, 0) in
  let buf = rd64le(st, 8) in let cap = rd64le(st, 16) in let pos_p = rd64le(st, 24) in
  let rst = rd64le(st, 40) in
  let nsp = sp - 1 in
  let _us = wr64le(sp_p, 0, nsp) in
  let ep = rst + nsp * 24 in
  let kind = rd64le(ep, 0) in let a = rd64le(ep, 8) in let b = rd64le(ep, 16) in
  let _x = (kind == 0) ? b_putc(buf, cap, pos_p, a) :
           (kind == 2) ? b_put(buf, cap, pos_p, a, b, g_scr(g) + 2048) :
           (kind == 3) ? b_put_i64(buf, cap, pos_p, a, g_scr(g) + 2048) :
           (kind == 4) ? b_put(buf, cap, pos_p, g_pool(g) + a, b, g_scr(g) + 2048) :
           render_node_step(g, buf, cap, pos_p, rst, sp_p, a, b) in
  st + ((_us + _x) & 0);

fn buf_id_pass(p:int, dep:int) -> int = p + (dep & 0);
fn _ir_dep(x:int) -> int = x & 0;

fn render_expr_str(g:int, id:int, out:int, cap:int) -> int =
  let rst = g_work(g) + 25472 in
  let scr = g_scr(g) + 1536 in
  let pos_p = scr + 64 in
  let sp_p = scr + 72 in
  let _z0 = wr_b(out, 0, 0) in
  let _p0 = wr64le(pos_p, 0, 0) in
  let _s0 = wr64le(sp_p, 0, 0) in
  let _pu = rs_push(rst + ((_z0 + _p0 + _s0) & 0), sp_p, 1, id, 0) in
  let _st0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, g), 8, buf_id_pass(out, _pu)), 16, cap), 24, pos_p), 32, sp_p), 40, rst) in
  let _rf = iterate(render_step, 4096, _st0) in
  rd64le(pos_p + (_rf & 0), 0);

fn expr_eq_rendered(g:int, a:int, b:int) -> int =
  let ba = g_work(g) + 2560 in
  let bb = g_work(g) + 3072 in
  let la = render_expr_str(g, a, ba, 384) in
  let lb = render_expr_str(g, b, bb + (la & 0), 384) in
  str_eq(ba + (lb & 0), la, bb, lb, g_scr(g));

// ---------- Lexer Helpers (Parser state p: [src, len, pos]) ----------
fn p_pos(p:int) -> int = rd64le(p, 16);
fn p_set(p:int, v:int) -> int = wr64le(p, 16, v);

fn skip_ln_cmt_step(st:int, _k:int) -> int =
  let p = rd64le(st, 0) in let len = rd64le(p, 8) in let pos = p_pos(p) in
  (pos >= len || ub(rd64le(p, 0), pos) == 10) ? st : (let _u = p_set(p, pos + 1) in st + (_u & 0));
fn skip_bl_cmt_step(st:int, _k:int) -> int =
  let p = rd64le(st, 0) in let len = rd64le(p, 8) in let pos = p_pos(p) in let s = rd64le(p, 0) in
  (pos + 1 >= len || (ub(s, pos) == 42 && ub(s, pos + 1) == 47)) ? st : (let _u = p_set(p, pos + 1) in st + (_u & 0));
fn skip_ws_step(st:int, _k:int) -> int =
  let p = rd64le(st, 0) in let len = rd64le(p, 8) in let pos = p_pos(p) in let s = rd64le(p, 0) in
  (pos >= len) ? st :
  (let c = ub(s, pos) in
   (is_space(c) != 0) ? (let _u = p_set(p, pos + 1) in st + (_u & 0)) :
   (c == 47 && pos + 1 < len && ub(s, pos + 1) == 47) ? (
     let _u1 = p_set(p, pos + 2) in
     let _l = iterate(skip_ln_cmt_step, 4096, wr64le(st + 64, 0, p + (_u1 & 0))) in
     st + ((_u1 + _l) & 0)) :
   (c == 47 && pos + 1 < len && ub(s, pos + 1) == 42) ? (
     let _u1 = p_set(p, pos + 2) in
     let _l = iterate(skip_bl_cmt_step, 4096, wr64le(st + 64, 0, p + (_u1 & 0))) in
     let np = p_pos(p + (_l & 0)) in
     let _u2 = (np + 1 < len) ? p_set(p, np + 2) : 0 in
     st + ((_u1 + _l + _u2) & 0)) :
   st);
fn skip_ws_comments(p:int, scr:int) -> int =
  let _r = iterate(skip_ws_step, 512, wr64le(scr, 0, p)) in 0 + (_r & 0);

fn match_kw(p:int, kw:int, klen:int, scr:int) -> int =
  let _w = skip_ws_comments(p, scr) in
  let pos = p_pos(p + (_w & 0)) in let len = rd64le(p, 8) in let s = rd64le(p, 0) in
  (pos + klen > len) ? 0 :
  ((mem_eq(s + pos, kw, klen, scr) == 0) ? 0 :
   ((pos + klen < len && is_alnum(ub(s, pos + klen)) != 0) ? 0 :
    (let _u = p_set(p, pos + klen) in 1 + (_u & 0))));
fn peek_kw(p:int, kw:int, klen:int, scr:int) -> int =
  let saved = p_pos(p) in
  let ok = match_kw(p, kw, klen, scr) in
  let _r = p_set(p, saved + (ok & 0)) in
  ok + (_r & 0);
fn match_sym(p:int, sym:int, slen:int, scr:int) -> int =
  let _w = skip_ws_comments(p, scr) in
  let pos = p_pos(p + (_w & 0)) in let len = rd64le(p, 8) in let s = rd64le(p, 0) in
  (pos + slen > len) ? 0 :
  ((mem_eq(s + pos, sym, slen, scr) == 0) ? 0 :
   (let _u = p_set(p, pos + slen) in 1 + (_u & 0)));

fn ident_scan_step(st:int, _k:int) -> int =
  let p = rd64le(st, 0) in let len = rd64le(p, 8) in let pos = p_pos(p) in
  (pos < len && is_alnum(ub(rd64le(p, 0), pos)) != 0) ? (let _u = p_set(p, pos + 1) in st + (_u & 0)) : st;
fn parse_ident(p:int, out:int, cap:int, out_len_p:int, scr:int) -> int =
  let _w = skip_ws_comments(p, scr) in
  let pos = p_pos(p + (_w & 0)) in let len = rd64le(p, 8) in let s = rd64le(p, 0) in
  (pos >= len || is_alpha(ub(s, pos)) == 0) ? 0 :
  (let _sc = iterate(ident_scan_step, 256, wr64le(scr, 0, p)) in
   let n = p_pos(p + (_sc & 0)) - pos in
   let _cp = copy_str_clamp(out, cap, s + pos, n, out_len_p, scr) in
   1 + (_cp & 0));

// ---------- Iterative Continuation-Stack Expression Parser ----------
// Frame (48 B) in g_stk (cap 256 frames = 12288 B):
//   0: kind
//      1 = EXPR_T (after ? expect :, parse tbr)
//      2 = EXPR_E (after :, parse ebr, aux1=cond, aux2=tbr)
//      3 = EXPR_COND (after parse_or, check ?)
//      4 = OR_LOOP (aux1=lhs)
//      5 = AND_LOOP (aux1=lhs)
//      6 = CMP_LOOP (aux1=lhs, aux2=op)
//      7 = ADD_LOOP (aux1=lhs, aux2=op)
//      8 = MUL_LOOP (aux1=lhs, aux2=op)
//      9 = UNARY_NOT
//     10 = UNARY_NEG
//     11 = PAREN_END
//     12 = IF_COND
//     13 = IF_TBR (aux1=cond)
//     14 = IF_EBR (aux1=cond, aux2=tbr)
//     15 = LET_VAL (aux1=name_off, aux2=name_len)
//     16 = LET_BODY (aux1=name_off, aux2=name_len, aux3=val)
//     17 = CALL_ARG (aux1=call_node_id)
//   8: aux1
//  16: aux2
//  24: aux3
//  32: depth

// Parser engine state `ps`:
//   0: g
//   8: p
//  16: sp (frame stack pointer)
//  24: mode (0=want_expr, 1=have_val, 2=done, 3=error)
//  32: entry (0=expr, 1=or, 2=and, 3=cmp, 4=add, 5=mul, 6=unary, 7=primary)
//  40: cur_val
//  48: depth
fn ps_push(g:int, ps:int, kind:int, a1:int, a2:int, a3:int, depth:int) -> int =
  let sp = rd64le(ps, 16) in
  (sp >= 256) ? wr64le(g, 240, 1) :
  (let ep = g_stk(g) + sp * 48 in
   let _w0 = wr64le(ep, 0, kind) in
   let _w1 = wr64le(ep, 8, a1) in
   let _w2 = wr64le(ep, 16, a2) in
   let _w3 = wr64le(ep, 24, a3) in
   let _w4 = wr64le(ep, 32, depth) in
   wr64le(ps, 16, sp + 1) + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0));

fn ps_ret(ps:int, val:int) -> int =
  let _w0 = wr64le(ps, 40, val) in
  wr64le(ps, 24, 1) + (_w0 & 0);
fn ps_call(ps:int, entry:int, depth:int) -> int =
  let _w0 = wr64le(ps, 32, entry) in
  let _w1 = wr64le(ps, 48, depth) in
  wr64le(ps, 24, 0) + ((_w0 + _w1) & 0);
fn ps_err(g:int, ps:int) -> int =
  let _e = wr64le(g, 240, 1) in
  let _w0 = wr64le(ps, 40, 0 - 1) in
  wr64le(ps, 24, 1) + ((_e + _w0) & 0);

fn scan_str_step(st:int, _k:int) -> int =
  (rd64le(st, 8) != 0) ? st :
  (let p = rd64le(st, 0) in let pos = p_pos(p) in let len = rd64le(p, 8) in let s = rd64le(p, 0) in
   (pos >= len) ? wr64le(st, 8, 1) :
   ((ub(s, pos) == 92 && pos + 1 < len) ? (let _u = p_set(p, pos + 2) in st + (_u & 0)) :
    ((ub(s, pos) == 34) ? (let _u = p_set(p, pos + 1) in wr64le(st, 8, 1) + (_u & 0)) :
     (let _u = p_set(p, pos + 1) in st + (_u & 0)))));

fn scan_int_step(st:int, _k:int) -> int =
  let p = rd64le(st, 0) in let pos = p_pos(p) in let len = rd64le(p, 8) in let s = rd64le(p, 0) in
  (pos < len && is_digit(ub(s, pos)) != 0) ?
  (let nv = rd64le(st, 8) * 10 + (ub(s, pos) - 48) in
   let _u = p_set(p, pos + 1) in
   wr64le(st, 8, nv) + (_u & 0)) : st;

fn pe_want_primary(g:int, ps:int, p:int, depth:int) -> int =
  let scr = g_scr(g) in
  (depth > 40) ? ps_err(g, ps) :
  (let _w = skip_ws_comments(p, scr) in
   let pos = p_pos(p + (_w & 0)) in let len = rd64le(p, 8) in let s = rd64le(p, 0) in
   (pos >= len) ? ps_err(g, ps) :
   (let c = ub(s, pos) in
    (c == 40) ? (
      let _u = p_set(p, pos + 1) in
      let _pu = ps_push(g, ps + (_u & 0), 11, 0, 0, 0, depth) in
      ps_call(ps + (_pu & 0), 0, depth + 1)) :
    (c == 34) ? (
      let _u = p_set(p, pos + 1) in
      let _sc = iterate(scan_str_step, 4096, wr64le(wr64le(scr, 0, p + (_u & 0)), 8, 0)) in
      let slen = p_pos(p + (_sc & 0)) - pos in
      let id = node_alloc(g, 3) in
      (id < 0) ? ps_ret(ps, id) :
      (let off = pool_add(g, s + pos, slen) in
       let _w0 = wr64le(nd_p(g, id), 32, off) in
       let _w1 = wr64le(nd_p(g, id), 40, slen) in
       ps_ret(ps + ((_w0 + _w1) & 0), id))) :
    (is_digit(c) != 0) ? (
      let rf = iterate(scan_int_step, 64, wr64le(wr64le(scr, 0, p), 8, 0)) in
      let v = rd64le(rf, 8) in
      ps_ret(ps, make_int(g, v))) :
    (match_kw(p, (g_sp(g) + 112), 4, scr) != 0) ? ps_ret(ps, make_bool(g, 1)) :
    (match_kw(p, (g_sp(g) + 120), 5, scr) != 0) ? ps_ret(ps, make_bool(g, 0)) :
    (match_kw(p, (g_sp(g) + 128), 2, scr) != 0) ? (
      let _pu = ps_push(g, ps, 12, 0, 0, 0, depth) in
      ps_call(ps + (_pu & 0), 0, depth + 1)) :
    (match_kw(p, (g_sp(g) + 152), 3, scr) != 0) ? (
      let idb = g_work(g) + 3968 in let nlp = scr + 64 in
      (parse_ident(p, idb, 64, nlp, scr) == 0) ? ps_err(g, ps) :
      ((match_sym(p, (g_sp(g) + 240), 1, scr) == 0) ? ps_err(g, ps) :
       (let nl = rd64le(nlp, 0) in
        let off = pool_add(g, idb, nl) in
        let _pu = ps_push(g, ps, 15, off, nl, 0, depth) in
        ps_call(ps + (_pu & 0), 0, depth + 1)))) :
    (is_alpha(c) != 0) ? (
      let idb = g_work(g) + 3968 in let nlp = scr + 64 in
      let _pi = parse_ident(p, idb, 64, nlp, scr) in
      let nl = rd64le(nlp + (_pi & 0), 0) in
      let _ws = skip_ws_comments(p, scr) in
      let p2 = p_pos(p + (_ws & 0)) in
      (p2 < len && ub(s, p2) == 40) ? (
        let _u = p_set(p, p2 + 1) in
        let id = node_alloc(g, 20) in
        (id < 0) ? ps_ret(ps + (_u & 0), id) :
        (let off = pool_add(g, idb, nl) in
         let _w0 = wr64le(nd_p(g, id), 32, off) in
         let _w1 = wr64le(nd_p(g, id), 40, nl) in
         let _ws2 = skip_ws_comments(p, scr) in
         let p3 = p_pos(p + ((_u + _w0 + _w1 + _ws2) & 0)) in
         (p3 < len && ub(s, p3) != 41) ? (
           let _pu = ps_push(g, ps, 17, id, 0, 0, depth) in
           ps_call(ps + (_pu & 0), 0, depth + 1)
         ) : (
           let _m = match_sym(p, (g_sp(g) + 208), 1, scr) in
           let _e = (_m == 0) ? wr64le(g, 240, 1) : 0 in
           ps_ret(ps + ((_m + _e) & 0), id)))) :
      (let id = node_alloc(g, 4) in
       (id < 0) ? ps_ret(ps, id) :
       (let off = pool_add(g, idb, nl) in
        let _w0 = wr64le(nd_p(g, id), 32, off) in
        let _w1 = wr64le(nd_p(g, id), 40, nl) in
        ps_ret(ps + ((_w0 + _w1) & 0), id)))) :
    ps_err(g, ps)));

fn pe_want(g:int, ps:int) -> int =
  let p = rd64le(ps, 8) in let entry = rd64le(ps, 32) in let d = rd64le(ps, 48) in let scr = g_scr(g) in
  (entry == 0) ? (let _pu = ps_push(g, ps, 3, 0, 0, 0, d) in ps_call(ps + (_pu & 0), 1, d + 1)) :
  (entry == 1) ? (let _pu = ps_push(g, ps, 4, 0 - 1, 0, 0, d) in ps_call(ps + (_pu & 0), 2, d + 1)) :
  (entry == 2) ? (let _pu = ps_push(g, ps, 5, 0 - 1, 0, 0, d) in ps_call(ps + (_pu & 0), 3, d + 1)) :
  (entry == 3) ? (let _pu = ps_push(g, ps, 6, 0 - 1, 0, 0, d) in ps_call(ps + (_pu & 0), 4, d + 1)) :
  (entry == 4) ? (let _pu = ps_push(g, ps, 7, 0 - 1, 0, 0, d) in ps_call(ps + (_pu & 0), 5, d + 1)) :
  (entry == 5) ? (let _pu = ps_push(g, ps, 8, 0 - 1, 0, 0, d) in ps_call(ps + (_pu & 0), 6, d + 1)) :
  (entry == 6) ? (
    let _w = skip_ws_comments(p, scr) in
    let pos = p_pos(p + (_w & 0)) in let len = rd64le(p, 8) in let s = rd64le(p, 0) in
    (pos < len && ub(s, pos) == 33 && (pos + 1 >= len || ub(s, pos + 1) != 61)) ? (
      let _u = p_set(p, pos + 1) in
      let _pu = ps_push(g, ps + (_u & 0), 9, 0, 0, 0, d) in
      ps_call(ps + (_pu & 0), 6, d + 1)) :
    (pos < len && ub(s, pos) == 45) ? (
      let _u = p_set(p, pos + 1) in
      let _pu = ps_push(g, ps + (_u & 0), 10, 0, 0, 0, d) in
      ps_call(ps + (_pu & 0), 6, d + 1)) :
    ps_call(ps, 7, d + 1)) :
  pe_want_primary(g, ps, p, d);

fn match_cmp_op(g:int, p:int, scr:int) -> int =
  let _w = skip_ws_comments(p, scr) in
  (match_sym(p + (_w & 0), (g_sp(g) + 312), 2, scr) != 0) ? 14 :
  (match_sym(p, (g_sp(g) + 328), 2, scr) != 0) ? 16 :
  (match_sym(p, (g_sp(g) + 288), 2, scr) != 0) ? 11 :
  (match_sym(p, (g_sp(g) + 296), 2, scr) != 0) ? 12 :
  (match_sym(p, (g_sp(g) + 304), 1, scr) != 0) ? 13 :
  (match_sym(p, (g_sp(g) + 320), 1, scr) != 0) ? 15 : 0;

fn pe_have(g:int, ps:int) -> int =
  let sp = rd64le(ps, 16) in
  (sp <= 0) ? wr64le(ps, 24, 2) :
  (let p = rd64le(ps, 8) in let scr = g_scr(g) in
   let nsp = sp - 1 in
   let _us = wr64le(ps, 16, nsp) in
   let ep = g_stk(g) + nsp * 48 in
   let kind = rd64le(ep, 0) in
   let a1 = rd64le(ep, 8) in let a2 = rd64le(ep, 16) in let a3 = rd64le(ep, 24) in
   let d = rd64le(ep, 32) in
   let val = rd64le(ps, 40) in
   (kind == 3) ? ( // EXPR_COND
     (match_sym(p, (g_sp(g) + 248), 1, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), 1, val, 0, 0, d) in
       ps_call(ps + (_pu & 0), 0, d + 1)) :
     ps_ret(ps + (_us & 0), val)) :
   (kind == 1) ? ( // EXPR_T
     (match_sym(p, (g_sp(g) + 224), 1, scr) == 0) ? ps_err(g, ps + (_us & 0)) :
     (let _pu = ps_push(g, ps + (_us & 0), 2, a1, val, 0, d) in
      ps_call(ps + (_pu & 0), 0, d + 1))) :
   (kind == 2) ? ps_ret(ps + (_us & 0), make_if(g, a1, a2, val)) :
   (kind == 4) ? ( // OR_LOOP
     let lhs = (a1 < 0) ? val : make_bin(g, 18, a1, val) in
     (match_sym(p, (g_sp(g) + 344), 2, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), 4, lhs, 0, 0, d) in
       ps_call(ps + (_pu & 0), 2, d + 1)) :
     ps_ret(ps + (_us & 0), lhs)) :
   (kind == 5) ? ( // AND_LOOP
     let lhs = (a1 < 0) ? val : make_bin(g, 17, a1, val) in
     (match_sym(p, (g_sp(g) + 336), 2, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), 5, lhs, 0, 0, d) in
       ps_call(ps + (_pu & 0), 3, d + 1)) :
     ps_ret(ps + (_us & 0), lhs)) :
   (kind == 6) ? ( // CMP_LOOP
     let lhs = (a1 < 0) ? val : make_bin(g, a2, a1, val) in
     let op = match_cmp_op(g, p, scr) in
     (op != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), 6, lhs, op, 0, d) in
       ps_call(ps + (_pu & 0), 4, d + 1)) :
     ps_ret(ps + (_us & 0), lhs)) :
   (kind == 7) ? ( // ADD_LOOP
     let lhs = (a1 < 0) ? val : make_bin(g, a2, a1, val) in
     let _w = skip_ws_comments(p, scr) in
     (match_sym(p + (_w & 0), (g_sp(g) + 264), 1, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), 7, lhs, 8, 0, d) in
       ps_call(ps + (_pu & 0), 5, d + 1)) :
     (match_sym(p, (g_sp(g) + 272), 1, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), 7, lhs, 9, 0, d) in
       ps_call(ps + (_pu & 0), 5, d + 1)) :
     ps_ret(ps + (_us & 0), lhs)) :
   (kind == 8) ? ( // MUL_LOOP
     let lhs = (a1 < 0) ? val : make_bin(g, a2, a1, val) in
     (match_sym(p, (g_sp(g) + 280), 1, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), 8, lhs, 10, 0, d) in
       ps_call(ps + (_pu & 0), 6, d + 1)) :
     ps_ret(ps + (_us & 0), lhs)) :
   (kind == 9) ? ps_ret(ps + (_us & 0), make_unary(g, 7, val)) :
   (kind == 10) ? (
     (val >= 0 && nd_op(g, val) == 1) ? ps_ret(ps + (_us & 0), make_int(g, 0 - nd_iv(g, val))) :
     ps_ret(ps + (_us & 0), make_unary(g, 6, val))) :
   (kind == 11) ? (
     let _m = match_sym(p, (g_sp(g) + 208), 1, scr) in
     let _e = (_m == 0) ? wr64le(g, 240, 1) : 0 in
     ps_ret(ps + ((_us + _m + _e) & 0), val)) :
   (kind == 12) ? (
     (match_kw(p, (g_sp(g) + 136), 4, scr) == 0) ? ps_err(g, ps + (_us & 0)) :
     (let _pu = ps_push(g, ps + (_us & 0), 13, val, 0, 0, d) in
      ps_call(ps + (_pu & 0), 0, d + 1))) :
   (kind == 13) ? (
     (match_kw(p, (g_sp(g) + 144), 4, scr) == 0) ? ps_err(g, ps + (_us & 0)) :
     (let _pu = ps_push(g, ps + (_us & 0), 14, a1, val, 0, d) in
      ps_call(ps + (_pu & 0), 0, d + 1))) :
   (kind == 14) ? ps_ret(ps + (_us & 0), make_if(g, a1, a2, val)) :
   (kind == 15) ? (
     (match_kw(p, (g_sp(g) + 160), 2, scr) == 0) ? ps_err(g, ps + (_us & 0)) :
     (let _pu = ps_push(g, ps + (_us & 0), 16, a1, a2, val, d) in
      ps_call(ps + (_pu & 0), 0, d + 1))) :
   (kind == 16) ? (
     let id = node_alloc(g, 5) in
     (id < 0) ? ps_ret(ps + (_us & 0), id) :
     (let np = nd_p(g, id) in
      let _w0 = wr64le(np, 32, a1) in let _w1 = wr64le(np, 40, a2) in
      let _w2 = wr64le(np, 8, 2) in let _w3 = wr64le(np, 48, a3) in
      let _w4 = wr64le(np, 56, val) in
      ps_ret(ps + ((_us + _w0 + _w1 + _w2 + _w3 + _w4) & 0), id))) :
   (kind == 17) ? ( // CALL_ARG
     let np = nd_p(g, a1) in
     let na = rd64le(np, 8) in
     let _wa = (na < 16) ? (let _x = wr64le(np, 48 + na * 8, val) in wr64le(np, 8, na + 1) + (_x & 0)) : 0 in
     let _w = skip_ws_comments(p, scr) in
     (match_sym(p + ((_us + _wa + _w) & 0), (g_sp(g) + 216), 1, scr) != 0) ? (
       let _pu = ps_push(g, ps, 17, a1, 0, 0, d) in
       ps_call(ps + (_pu & 0), 0, d + 1)) :
     (let _m = match_sym(p, (g_sp(g) + 208), 1, scr) in
      let _e = (_m == 0) ? wr64le(g, 240, 1) : 0 in
      ps_ret(ps + ((_m + _e) & 0), a1))) :
   wr64le(ps, 24, 2));

fn parse_expr_step(st:int, _k:int) -> int =
  let ps = rd64le(st, 0) in
  let mode = rd64le(ps, 24) in
  (mode == 2 || mode == 3) ? st :
  (let g = rd64le(ps, 0) in
   let _r = (mode == 0) ? pe_want(g, ps) : pe_have(g, ps) in
   st + (_r & 0));

fn parse_expr(g:int, p:int) -> int =
  let ps = g_scr(g) + 3072 in
  let _w0 = wr64le(ps, 0, g) in
  let _w1 = wr64le(ps, 8, p) in
  let _w2 = wr64le(ps, 16, 0) in
  let _w3 = wr64le(ps, 24, 0) in
  let _w4 = wr64le(ps, 32, 0) in
  let _w5 = wr64le(ps, 40, 0 - 1) in
  let _w6 = wr64le(ps, 48, 0) in
  let _rf = iterate(parse_expr_step, 4096, wr64le(g_scr(g) + 3200, 0, ps + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0))) in
  rd64le(ps + (_rf & 0), 40);

// ---------- Program Parser ----------
fn skip_type_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let p = rd64le(st, 8) in let scr = rd64le(st, 16) in let g = rd64le(st, 40) in
   let _w = skip_ws_comments(p, scr) in
   let pos = p_pos(p + (_w & 0)) in let len = rd64le(p, 8) in let s = rd64le(p, 0) in
   (pos >= len) ? wr64le(st, 0, 1) :
   (let paren = rd64le(st, 24) in let angle = rd64le(st, 32) in
    (paren == 0 && angle == 0 && (peek_kw(p, (g_sp(g) + 168), 8, scr) != 0 || peek_kw(p, (g_sp(g) + 184), 7, scr) != 0 || ub(s, pos) == 61 || ub(s, pos) == 59)) ?
      wr64le(st, 0, 1) :
    (let c = ub(s, pos) in
     let _u = p_set(p, pos + 1) in
     let _p = (c == 40) ? wr64le(st, 24, paren + 1) : ((c == 41 && paren > 0) ? wr64le(st, 24, paren - 1) : 0) in
     let _a = (c == 60) ? wr64le(st, 32, angle + 1) : ((c == 62 && angle > 0) ? wr64le(st, 32, angle - 1) : 0) in
     st + ((_u + _p + _a) & 0))));
fn skip_type_expr(g:int, p:int, scr:int) -> int =
  let _r = iterate(skip_type_step, 512, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 2048, 0, 0), 8, p), 16, scr), 24, 0), 32, 0), 40, g)) in
  0 + (_r & 0);

fn skip_to_semi_step(st:int, _k:int) -> int =
  let p = rd64le(st, 0) in let pos = p_pos(p) in let len = rd64le(p, 8) in
  (pos >= len || ub(rd64le(p, 0), pos) == 59) ? st : (let _u = p_set(p, pos + 1) in st + (_u & 0));
fn skip_param_type_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let p = rd64le(st, 8) in let pos = p_pos(p) in let len = rd64le(p, 8) in let s = rd64le(p, 0) in
   (pos >= len) ? wr64le(st, 0, 1) :
   (let paren = rd64le(st, 16) in let angle = rd64le(st, 24) in let tc = ub(s, pos) in
    (paren == 0 && angle == 0 && (tc == 44 || tc == 41)) ? wr64le(st, 0, 1) :
    (let _p = (tc == 40) ? wr64le(st, 16, paren + 1) : ((tc == 41 && paren > 0) ? wr64le(st, 16, paren - 1) : 0) in
     let _a = (tc == 60) ? wr64le(st, 24, angle + 1) : ((tc == 62 && angle > 0) ? wr64le(st, 24, angle - 1) : 0) in
     let _u = p_set(p, pos + 1) in
     st + ((_p + _a + _u) & 0))));

fn parse_params_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let g = rd64le(st, 8) in let p = rd64le(st, 16) in let fp = rd64le(st, 24) in let scr = g_scr(g) in
   let idb = g_work(g) + 3968 in let nlp = scr + 128 in
   (parse_ident(p, idb, 64, nlp, scr) == 0) ? (let _e = wr64le(g, 240, 1) in wr64le(st, 0, 2) + (_e & 0)) :
   (let pc = rd64le(fp, 88) in
    let _cp = (pc < 16) ? (
      let _c1 = copy_str_clamp(fp + 120 + pc * 64, 64, idb, rd64le(nlp, 0), fp + 1144 + pc * 8, scr) in
      wr64le(fp, 88, pc + 1) + (_c1 & 0)) : 0 in
    let _ct = (match_sym(p + (_cp & 0), (g_sp(g) + 224), 1, scr) != 0) ?
      iterate(skip_param_type_step, 512, wr64le(wr64le(wr64le(wr64le(scr + 2048, 0, 0), 8, p), 16, 0), 24, 0)) : 0 in
    (match_sym(p + (_ct & 0), (g_sp(g) + 216), 1, scr) != 0) ? (st + (_ct & 0)) : wr64le(st, 0, 1)));

fn parse_clauses_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let g = rd64le(st, 8) in let p = rd64le(st, 16) in let fp = rd64le(st, 24) in let scr = g_scr(g) in
   (match_kw(p, (g_sp(g) + 168), 8, scr) != 0) ? (
     let r = parse_expr(g, p) in
     let rc = rd64le(fp, 96) in
     let _w = (rc < 32) ? (let _x = wr64le(fp, 1272 + rc * 8, r) in wr64le(fp, 96, rc + 1) + (_x & 0)) : 0 in
     st + (_w & 0)) :
   (match_kw(p, (g_sp(g) + 184), 7, scr) != 0) ? (
     let e = parse_expr(g, p) in
     let ec = rd64le(fp, 104) in
     let _w = (ec < 32) ? (let _x = wr64le(fp, 1528 + ec * 8, e) in wr64le(fp, 104, ec + 1) + (_x & 0)) : 0 in
     st + (_w & 0)) :
   wr64le(st, 0, 1));

fn parse_prog_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let g = rd64le(st, 8) in let p = rd64le(st, 16) in let scr = g_scr(g) in
   let _w = skip_ws_comments(p, scr) in
   let pos = p_pos(p + (_w & 0)) in let len = rd64le(p, 8) in
   (pos >= len) ? wr64le(st, 0, 1) :
   ((match_kw(p, (g_sp(g) + 104), 2, scr) == 0) ? (
      let _sk = iterate(skip_to_semi_step, 4096, wr64le(scr + 2048, 0, p)) in
      let np = p_pos(p + (_sk & 0)) in
      let _u = (np < len) ? p_set(p, np + 1) : 0 in
      st + ((_sk + _u) & 0)) :
    (let fc = g_fn_cnt(g) in
     (fc >= 64) ? (let _e = wr64le(g, 240, 1) in wr64le(st, 0, 2) + (_e & 0)) :
     (let fp = fn_p(g, fc) in
      let _f0 = wr64le(fp, 72, pos) in
      let _f1 = wr64le(fp, 88, 0) in
      let _f2 = wr64le(fp, 96, 0) in
      let _f3 = wr64le(fp, 104, 0) in
      let _f4 = wr64le(fp, 112, 0 - 1) in
      let _fi = (_f0 + _f1 + _f2 + _f3 + _f4) & 0 in
      (parse_ident(p + _fi, fp, 64, fp + 64, scr) == 0) ? (let _e = wr64le(g, 240, 1) in wr64le(st, 0, 2) + (_e & 0)) :
      ((match_sym(p, (g_sp(g) + 200), 1, scr) == 0) ? (let _e = wr64le(g, 240, 1) in wr64le(st, 0, 2) + (_e & 0)) :
       (let _wp = skip_ws_comments(p, scr) in
        let pp = p_pos(p + (_wp & 0)) in
        let _pa = (pp < len && ub(rd64le(p, 0), pp) != 41) ?
          iterate(parse_params_step, 32, wr64le(wr64le(wr64le(wr64le(scr + 2560, 0, 0), 8, g), 16, p), 24, fp)) : 0 in
        (g_parse_err(g + (_pa & 0)) != 0) ? wr64le(st, 0, 2) :
        ((match_sym(p, (g_sp(g) + 208), 1, scr) == 0) ? (let _e = wr64le(g, 240, 1) in wr64le(st, 0, 2) + (_e & 0)) :
         (let _rt = (match_sym(p, (g_sp(g) + 256), 2, scr) != 0) ? skip_type_expr(g, p, scr) : 0 in
          let _cl = iterate(parse_clauses_step, 64, wr64le(wr64le(wr64le(wr64le(scr + 2560, 0, 0), 8, g), 16, p + (_rt & 0)), 24, fp)) in
          ((match_sym(p + (_cl & 0), (g_sp(g) + 240), 1, scr) == 0) ? (let _e = wr64le(g, 240, 1) in wr64le(st, 0, 2) + (_e & 0)) :
           (let body = parse_expr(g, p) in
            let _fb = wr64le(fp, 112, body) in
            ((match_sym(p + (_fb & 0), (g_sp(g) + 232), 1, scr) == 0) ? (let _e = wr64le(g, 240, 1) in wr64le(st, 0, 2) + (_e & 0)) :
             (let _fe = wr64le(fp, 80, p_pos(p)) in
              (g_parse_err(g + (_fe & 0)) != 0) ? wr64le(st, 0, 2) :
              (let _u = wr64le(g, 96, fc + 1) in st + (_u & 0))))))))))))));

fn parse_program(g:int, src:int, len:int) -> int =
  let _r0 = wr64le(g, 80, 0) in
  let _r1 = wr64le(g, 56, 0) in
  let _r2 = wr64le(g, 96, 0) in
  let _r3 = wr64le(g, 240, 0) in
  let p = g_scr(g) + 3584 in
  let _p0 = wr64le(p, 0, src) in
  let _p1 = wr64le(p, 8, len) in
  let _p2 = wr64le(p, 16, 0) in
  let _dep = (_r0 + _r1 + _r2 + _r3 + _p0 + _p1 + _p2) & 0 in
  let _rf = iterate(parse_prog_step, 128, wr64le(wr64le(wr64le(g_scr(g) + 3712, 0, 0), 8, g + _dep), 16, p)) in
  (g_fn_cnt(g + (_rf & 0)) > 0 && g_parse_err(g) == 0) ? 1 : 0;

// ---------- Stage 2: find_fn_idx, subst_expr, inline_pure_calls, expr_uses_only_params, simplify_pure_expr ----------
fn find_fn_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 24) in let g = rd64le(st, 8) in
   (i >= g_fn_cnt(g)) ? wr64le(st, 0, 2) :
   (let fp = fn_p(g, i) in
    (str_eq(fp, rd64le(fp, 64), rd64le(st, 16), rd64le(st, 32), g_scr(g) + 2048) != 0) ?
      wr64le(wr64le(st, 0, 1), 40, i) :
      wr64le(st, 24, i + 1)));
fn find_fn_idx(g:int, name:int, nlen:int) -> int =
  let rf = iterate(find_fn_step, 65, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, 0), 8, g), 16, name), 24, 0), 32, nlen), 40, 0 - 1)) in
  rd64le(rf, 40);

// SubstMap in g_work: names_p(6464), lens_p(6592), vals_p(6720), count=sm_cnt
fn subst_lookup_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 24) in let cnt = rd64le(st, 32) in
   (i >= cnt) ? wr64le(st, 0, 2) :
   (let g = rd64le(st, 8) in let w = g_work(g) in
    let nm = rd64le(w + 6464, i * 8) in let nl = rd64le(w + 6592, i * 8) in
    (str_eq(rd64le(st, 16), rd64le(st, 40), nm, nl, g_scr(g) + 2048) != 0) ?
      wr64le(wr64le(st, 0, 1), 48, rd64le(w + 6720, i * 8)) :
      wr64le(st, 24, i + 1)));
fn subst_lookup(g:int, sm_cnt:int, vn:int, vl:int, fallback:int) -> int =
  let rf = iterate(subst_lookup_step, 17, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, 0), 8, g), 16, vn), 24, 0), 32, sm_cnt), 40, vl), 48, fallback)) in
  rd64le(rf, 48);

// Iterative subst_expr using g_stk (frame 192 B: [kind(0=enter,1=build), id, depth, idx, na, new_id, new_args...])
fn subst_step(st:int, _k:int) -> int =
  let sp_p = st + 16 in let sp = rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  (let g = rd64le(st, 0) in let sm_cnt = rd64le(st, 8) in
   let ep = g_stk(g) + (sp - 1) * 192 in
   let kind = rd64le(ep, 0) in let id = rd64le(ep, 8) in let depth = rd64le(ep, 16) in
   (kind == 0) ? (
     (id < 0 || depth > 48) ? (let _w = wr64le(st, 24, id) in (st + (wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
     (let op = nd_op(g, id) in let na = nd_na(g, id) in
      (op == 4) ? (
        let rv = subst_lookup(g, sm_cnt, g_pool(g) + nd_so(g, id), nd_sl(g, id), id) in
        let _w = wr64le(st, 24, rv) in (st + (wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
      (na == 0) ? (let _w = wr64le(st, 24, id) in (st + (wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
      (let _w0 = wr64le(ep, 0, 1) in
       let _w1 = wr64le(ep, 24, 0) in
       let _w2 = wr64le(ep, 32, na) in
       let ch = nd_a(g, id, 0) in
       let ne = g_stk(g) + sp * 192 in
       let _n0 = wr64le(ne, 0, 0) in
       let _n1 = wr64le(ne, 8, ch) in
       let _n2 = wr64le(ne, 16, depth + 1) in
       (st + (wr64le(sp_p, 0, sp + 1) & 0)) + ((_w0 + _w1 + _w2 + _n0 + _n1 + _n2) & 0)))) :
   (let idx = rd64le(ep, 24) in let na = rd64le(ep, 32) in let rv = rd64le(st, 24) in
    let _sa = wr64le(ep, 48 + idx * 8, rv) in
    let nidx = idx + 1 in
    (nidx < na) ? (
      let _wi = wr64le(ep + (_sa & 0), 24, nidx) in
      let ch = nd_a(g, id, nidx) in
      let ne = g_stk(g) + sp * 192 in
      let _n0 = wr64le(ne, 0, 0) in let _n1 = wr64le(ne, 8, ch) in let _n2 = wr64le(ne, 16, depth + 1) in
      (st + (wr64le(sp_p, 0, sp + 1) & 0)) + ((_sa + _wi + _n0 + _n1 + _n2) & 0)) :
    (let np_o = nd_p(g, id) in
     let nid = node_alloc(g, rd64le(np_o, 0)) in
     (nid < 0) ? (let _w = wr64le(st, 24, id) in (st + (wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _w) & 0)) :
     (let np_n = nd_p(g, nid) in
      let _c0 = wr64le(np_n, 8, na) in
      let _c1 = wr64le(np_n, 16, rd64le(np_o, 16)) in
      let _c2 = wr64le(np_n, 24, rd64le(np_o, 24)) in
      let _c3 = wr64le(np_n, 32, rd64le(np_o, 32)) in
      let _c4 = wr64le(np_n, 40, rd64le(np_o, 40)) in
      let _ca = copy_bytes(ep + 48 + (_sa & 0), np_n + 48, na * 8, g_scr(g) + 2048) in
      let _w = wr64le(st, 24, nid) in
      (st + (wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _c0 + _c1 + _c2 + _c3 + _c4 + _ca + _w) & 0)))));

fn subst_expr(g:int, id:int, sm_cnt:int) -> int =
  let e0 = g_stk(g) in
  let _e0 = wr64le(e0, 0, 0) in let _e1 = wr64le(e0, 8, id) in let _e2 = wr64le(e0, 16, 0) in
  let st = g_scr(g) + 3072 in
  let _s0 = wr64le(st, 0, g) in let _s1 = wr64le(st, 8, sm_cnt) in
  let _s2 = wr64le(st, 16, 1) in let _s3 = wr64le(st, 24, id) in
  let rf = iterate(subst_step, 4096, st + ((_e0 + _e1 + _e2 + _s0 + _s1 + _s2 + _s3) & 0)) in
  rd64le(rf, 24);

// ---------- Iterative inline_pure_calls (single-level stack using g_stk at +163840) ----------
fn load_sm_from_args_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let cnt = rd64le(st, 8) in
  (i >= cnt) ? st :
  (let g = rd64le(st, 16) in let fp = rd64le(st, 24) in let args_p = rd64le(st, 32) in let w = g_work(g) in
   let _w0 = wr64le(w + 6464, i * 8, fp + 120 + i * 64) in
   let _w1 = wr64le(w + 6592, i * 8, rd64le(fp, 1144 + i * 8)) in
   let _w2 = wr64le(w + 6720, i * 8, rd64le(args_p, i * 8)) in
   wr64le(st, 0, i + 1) + ((_w0 + _w1 + _w2) & 0));

fn inline_step(st:int, _k:int) -> int =
  let sp_p = st + 8 in let sp = rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  (let g = rd64le(st, 0) in
   let base = g_stk(g) + 163840 in
   let ep = base + (sp - 1) * 192 in
   let kind = rd64le(ep, 0) in let id = rd64le(ep, 8) in let depth = rd64le(ep, 16) in
   (kind == 0) ? (
     (id < 0 || depth <= 0) ? (let _w = wr64le(st, 16, id) in (st + (wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
     (let na = nd_na(g, id) in
      (na == 0) ? (let _w = wr64le(st, 16, id) in (st + (wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
      (let _w0 = wr64le(ep, 0, 1) in
       let _w1 = wr64le(ep, 24, 0) in
       let _w2 = wr64le(ep, 32, na) in
       let ne = base + sp * 192 in
       let _n0 = wr64le(ne, 0, 0) in let _n1 = wr64le(ne, 8, nd_a(g, id, 0)) in let _n2 = wr64le(ne, 16, depth) in
       (st + (wr64le(sp_p, 0, sp + 1) & 0)) + ((_w0 + _w1 + _w2 + _n0 + _n1 + _n2) & 0)))) :
   (let idx = rd64le(ep, 24) in let na = rd64le(ep, 32) in let rv = rd64le(st, 16) in
    let _sa = wr64le(ep, 48 + idx * 8, rv) in
    let nidx = idx + 1 in
    (nidx < na) ? (
      let _wi = wr64le(ep + (_sa & 0), 24, nidx) in
      let ne = base + sp * 192 in
      let _n0 = wr64le(ne, 0, 0) in let _n1 = wr64le(ne, 8, nd_a(g, id, nidx)) in let _n2 = wr64le(ne, 16, depth) in
      (st + (wr64le(sp_p, 0, sp + 1) & 0)) + ((_sa + _wi + _n0 + _n1 + _n2) & 0)) :
    (let np_o = nd_p(g, id) in let op = rd64le(np_o, 0) in
     (op == 20) ? (
       let fi = find_fn_idx(g, g_pool(g) + rd64le(np_o, 32), rd64le(np_o, 40)) in
       (fi >= 0 && rd64le(fn_p(g, fi), 112) >= 0 && rd64le(fn_p(g, fi), 88) == na) ? (
         let fp = fn_p(g, fi) in
         let _lm = iterate(load_sm_from_args_step, na, wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, 0), 8, na), 16, g), 24, fp), 32, ep + 48 + (_sa & 0))) in
         let inlined = subst_expr(g + (_lm & 0), rd64le(fp, 112), na) in
         let _w0 = wr64le(ep, 0, 0) in let _w1 = wr64le(ep, 8, inlined) in let _w2 = wr64le(ep, 16, depth - 1) in
         st + ((_sa + _lm + _w0 + _w1 + _w2) & 0)
       ) : (
         let nid = node_alloc(g, op) in
         (nid < 0) ? (let _w = wr64le(st, 16, id) in (st + (wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _w) & 0)) :
         (let np_n = nd_p(g, nid) in
          let _c0 = wr64le(np_n, 8, na) in let _c1 = wr64le(np_n, 16, rd64le(np_o, 16)) in
          let _c2 = wr64le(np_n, 24, rd64le(np_o, 24)) in let _c3 = wr64le(np_n, 32, rd64le(np_o, 32)) in
          let _c4 = wr64le(np_n, 40, rd64le(np_o, 40)) in
          let _ca = copy_bytes(ep + 48 + (_sa & 0), np_n + 48, na * 8, g_scr(g) + 2048) in
          let _w = wr64le(st, 16, nid) in
          (st + (wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _c0 + _c1 + _c2 + _c3 + _c4 + _ca + _w) & 0)))
     ) : (
       let nid = node_alloc(g, op) in
       (nid < 0) ? (let _w = wr64le(st, 16, id) in (st + (wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _w) & 0)) :
       (let np_n = nd_p(g, nid) in
        let _c0 = wr64le(np_n, 8, na) in let _c1 = wr64le(np_n, 16, rd64le(np_o, 16)) in
        let _c2 = wr64le(np_n, 24, rd64le(np_o, 24)) in let _c3 = wr64le(np_n, 32, rd64le(np_o, 32)) in
        let _c4 = wr64le(np_n, 40, rd64le(np_o, 40)) in
        let _ca = copy_bytes(ep + 48 + (_sa & 0), np_n + 48, na * 8, g_scr(g) + 2048) in
        let _w = wr64le(st, 16, nid) in
        (st + (wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _c0 + _c1 + _c2 + _c3 + _c4 + _ca + _w) & 0))))));

fn inline_pure_calls(g:int, id:int, depth:int) -> int =
  let base = g_stk(g) + 163840 in
  let _e0 = wr64le(base, 0, 0) in let _e1 = wr64le(base, 8, id) in let _e2 = wr64le(base, 16, depth) in
  let st = g_scr(g) + 3328 in
  let _s0 = wr64le(st, 0, g) in let _s1 = wr64le(st, 8, 1) in let _s2 = wr64le(st, 16, id) in
  let rf = iterate(inline_step, 4096, st + ((_e0 + _e1 + _e2 + _s0 + _s1 + _s2) & 0)) in
  rd64le(rf, 16);

// ---------- expr_uses_only_params ----------
fn has_param_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 24) in let fp = rd64le(st, 8) in
   (i >= rd64le(fp, 88)) ? wr64le(st, 0, 2) :
   (let g = rd64le(st, 16) in
    (str_eq(rd64le(st, 32), rd64le(st, 40), fp + 120 + i * 64, rd64le(fp, 1144 + i * 8), g_scr(g) + 2048) != 0) ?
      wr64le(st, 0, 1) : wr64le(st, 24, i + 1)));
fn euop_push_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let na = rd64le(st, 8) in
  (i >= na) ? st :
  (let g = rd64le(st, 16) in let id = rd64le(st, 24) in let depth = rd64le(st, 32) in
   let sp_p = rd64le(st, 40) in let stk = g_stk(g) + 229376 in
   let sp = rd64le(sp_p, 0) in
   let _p = (sp < 256) ? (let _w0 = wr64le(stk + sp * 16, 0, nd_a(g, id, i)) in let _w1 = wr64le(stk + sp * 16, 8, depth + 1) in (st + (wr64le(sp_p, 0, sp + 1) & 0)) + ((_w0 + _w1) & 0)) : 0 in
   wr64le(st, 0, i + 1) + (_p & 0));
fn euop_step(st:int, _k:int) -> int =
  (rd64le(st, 24) == 0) ? st :
  (let sp_p = st + 16 in let sp = rd64le(sp_p, 0) in
   (sp <= 0) ? st :
   (let g = rd64le(st, 0) in let fp = rd64le(st, 8) in let stk = g_stk(g) + 229376 in
    let nsp = sp - 1 in let _us = wr64le(sp_p, 0, nsp) in
    let id = rd64le(stk + nsp * 16, 0) in let depth = rd64le(stk + nsp * 16, 8) in
    (id < 0 || depth > 48) ? (st + (_us & 0)) :
    (let op = nd_op(g, id) in
     (op == 5) ? (wr64le(st, 24, 0) + (_us & 0)) :
     (op == 4) ? (
       let rf = iterate(has_param_step, 17, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, 0), 8, fp), 16, g), 24, 0), 32, g_pool(g) + nd_so(g, id)), 40, nd_sl(g, id))) in
       (rd64le(rf, 0) == 1) ? (st + (_us & 0)) : (wr64le(st, 24, 0) + (_us & 0))) :
     (let na = nd_na(g, id) in
      let _pu = (na > 0) ? iterate(euop_push_step, na, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, 0), 8, na), 16, g), 24, id), 32, depth), 40, sp_p + (_us & 0))) : 0 in
      st + ((_us + _pu) & 0)))));
fn expr_uses_only_params(g:int, id:int, fp:int) -> int =
  let stk = g_stk(g) + 229376 in
  let _e0 = wr64le(stk, 0, id) in let _e1 = wr64le(stk, 8, 0) in
  let st = g_scr(g) + 3328 in
  let _s0 = wr64le(st, 0, g) in let _s1 = wr64le(st, 8, fp) in
  let _s2 = wr64le(st, 16, 1) in let _s3 = wr64le(st, 24, 1) in
  let rf = iterate(euop_step, 2048, st + ((_e0 + _e1 + _s0 + _s1 + _s2 + _s3) & 0)) in
  rd64le(rf, 24);

// ---------- simplify_pure_expr (iterative stack in work+41856) ----------
fn is_int_lit(g:int, id:int) -> int = (id >= 0 && nd_op(g, id) == 1) ? 1 : 0;
fn is_bool_lit(g:int, id:int) -> int = (id >= 0 && nd_op(g, id) == 2) ? 1 : 0;

// Returns packed: if simplified, replace current frame with (0, new_id, depth+1) or return final id directly.
// Use helper `simp_node_once` returning [action(0=done,1=resimplify), node_id] written to out_p.
fn simp_node_once(g:int, op:int, na:int, args_p:int, orig_id:int, out_p:int) -> int =
  let a = rd64le(args_p, 0) in let b = rd64le(args_p, 8) in let c = rd64le(args_p, 16) in
  (op == 6 && na == 1) ? (
    (is_int_lit(g, a) != 0) ? wr64le(wr64le(out_p, 0, 0), 8, make_int(g, 0 - nd_iv(g, a))) :
    ((a >= 0 && nd_op(g, a) == 6 && nd_na(g, a) == 1) ? wr64le(wr64le(out_p, 0, 0), 8, nd_a(g, a, 0)) :
     wr64le(wr64le(out_p, 0, 0), 8, make_unary(g, 6, a)))) :
  (op == 8 && na == 2) ? (
    let ha = is_int_lit(g, a) in let hb = is_int_lit(g, b) in
    let av = (ha != 0) ? nd_iv(g, a) : 0 in let bv = (hb != 0) ? nd_iv(g, b) : 0 in
    (ha != 0 && hb != 0) ? wr64le(wr64le(out_p, 0, 0), 8, make_int(g, av + bv)) :
    (hb != 0 && bv == 0) ? wr64le(wr64le(out_p, 0, 0), 8, a) :
    (ha != 0 && av == 0) ? wr64le(wr64le(out_p, 0, 0), 8, b) :
    (hb != 0 && bv < 0) ? wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, 9, a, make_int(g, 0 - bv))) :
    (a >= 0 && nd_op(g, a) == 8 && nd_na(g, a) == 2 && hb != 0 && is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, 8, nd_a(g, a, 0), make_int(g, nd_iv(g, nd_a(g, a, 1)) + bv))) :
    (a >= 0 && nd_op(g, a) == 9 && nd_na(g, a) == 2 && hb != 0 && is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, 8, nd_a(g, a, 0), make_int(g, bv - nd_iv(g, nd_a(g, a, 1))))) :
    wr64le(wr64le(out_p, 0, 0), 8, make_bin(g, 8, a, b))) :
  (op == 9 && na == 2) ? (
    let ha = is_int_lit(g, a) in let hb = is_int_lit(g, b) in
    let av = (ha != 0) ? nd_iv(g, a) : 0 in let bv = (hb != 0) ? nd_iv(g, b) : 0 in
    (ha != 0 && hb != 0) ? wr64le(wr64le(out_p, 0, 0), 8, make_int(g, av - bv)) :
    (hb != 0 && bv == 0) ? wr64le(wr64le(out_p, 0, 0), 8, a) :
    (ha != 0 && av == 0) ? wr64le(wr64le(out_p, 0, 1), 8, make_unary(g, 6, b)) :
    (hb != 0 && bv < 0) ? wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, 8, a, make_int(g, 0 - bv))) :
    (a >= 0 && nd_op(g, a) == 9 && nd_na(g, a) == 2 && hb != 0 && is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, 9, nd_a(g, a, 0), make_int(g, nd_iv(g, nd_a(g, a, 1)) + bv))) :
    (a >= 0 && nd_op(g, a) == 8 && nd_na(g, a) == 2 && hb != 0 && is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, 8, nd_a(g, a, 0), make_int(g, nd_iv(g, nd_a(g, a, 1)) - bv))) :
    wr64le(wr64le(out_p, 0, 0), 8, make_bin(g, 9, a, b))) :
  (op == 10 && na == 2) ? (
    let ha = is_int_lit(g, a) in let hb = is_int_lit(g, b) in
    let av = (ha != 0) ? nd_iv(g, a) : 0 in let bv = (hb != 0) ? nd_iv(g, b) : 0 in
    (ha != 0 && hb != 0) ? wr64le(wr64le(out_p, 0, 0), 8, make_int(g, av * bv)) :
    ((ha != 0 && av == 0) || (hb != 0 && bv == 0)) ? wr64le(wr64le(out_p, 0, 0), 8, make_int(g, 0)) :
    (ha != 0 && av == 1) ? wr64le(wr64le(out_p, 0, 0), 8, b) :
    (hb != 0 && bv == 1) ? wr64le(wr64le(out_p, 0, 0), 8, a) :
    wr64le(wr64le(out_p, 0, 0), 8, make_bin(g, 10, a, b))) :
  (op == 7 && na == 1) ? (
    (is_bool_lit(g, a) != 0) ? wr64le(wr64le(out_p, 0, 0), 8, make_bool(g, (nd_bv(g, a) == 0) ? 1 : 0)) :
    (a >= 0 && nd_op(g, a) == 7 && nd_na(g, a) == 1) ? wr64le(wr64le(out_p, 0, 0), 8, nd_a(g, a, 0)) :
    (a >= 0 && is_cmp_op(nd_op(g, a)) != 0 && nd_na(g, a) == 2) ?
      wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, flip_cmp_op(nd_op(g, a)), nd_a(g, a, 0), nd_a(g, a, 1))) :
    wr64le(wr64le(out_p, 0, 0), 8, make_unary(g, 7, a))) :
  (op == 17 && na == 2) ? (
    let ha = is_bool_lit(g, a) in let hb = is_bool_lit(g, b) in
    let av = (ha != 0) ? nd_bv(g, a) : 0 in let bv = (hb != 0) ? nd_bv(g, b) : 0 in
    (ha != 0 && av == 1) ? wr64le(wr64le(out_p, 0, 0), 8, b) :
    (hb != 0 && bv == 1) ? wr64le(wr64le(out_p, 0, 0), 8, a) :
    ((ha != 0 && av == 0) || (hb != 0 && bv == 0)) ? wr64le(wr64le(out_p, 0, 0), 8, make_bool(g, 0)) :
    wr64le(wr64le(out_p, 0, 0), 8, make_bin(g, 17, a, b))) :
  (op == 18 && na == 2) ? (
    let ha = is_bool_lit(g, a) in let hb = is_bool_lit(g, b) in
    let av = (ha != 0) ? nd_bv(g, a) : 0 in let bv = (hb != 0) ? nd_bv(g, b) : 0 in
    (ha != 0 && av == 0) ? wr64le(wr64le(out_p, 0, 0), 8, b) :
    (hb != 0 && bv == 0) ? wr64le(wr64le(out_p, 0, 0), 8, a) :
    ((ha != 0 && av == 1) || (hb != 0 && bv == 1)) ? wr64le(wr64le(out_p, 0, 0), 8, make_bool(g, 1)) :
    wr64le(wr64le(out_p, 0, 0), 8, make_bin(g, 18, a, b))) :
  (op == 19 && na == 3) ? (
    (is_bool_lit(g, a) != 0) ? wr64le(wr64le(out_p, 0, 0), 8, (nd_bv(g, a) != 0) ? b : c) :
    (expr_eq_rendered(g, b, c) != 0) ? wr64le(wr64le(out_p, 0, 0), 8, b) :
    wr64le(wr64le(out_p, 0, 0), 8, make_if(g, a, b, c))) :
  (is_cmp_op(op) != 0 && na == 2) ? (
    let hl = is_int_lit(g, a) in let hr = is_int_lit(g, b) in
    let lv = (hl != 0) ? nd_iv(g, a) : 0 in let rv = (hr != 0) ? nd_iv(g, b) : 0 in
    (hl != 0 && hr != 0) ? (
      let res = (op == 11) ? ((lv == rv) ? 1 : 0) : (op == 12) ? ((lv != rv) ? 1 : 0) :
                (op == 13) ? ((lv < rv) ? 1 : 0) : (op == 14) ? ((lv <= rv) ? 1 : 0) :
                (op == 15) ? ((lv > rv) ? 1 : 0) : ((lv >= rv) ? 1 : 0) in
      wr64le(wr64le(out_p, 0, 0), 8, make_bool(g, res))) :
    (expr_eq_rendered(g, a, b) != 0) ? (
      let res = (op == 11 || op == 16 || op == 14) ? 1 : 0 in
      wr64le(wr64le(out_p, 0, 0), 8, make_bool(g, res))) :
    (a >= 0 && nd_op(g, a) == 9 && nd_na(g, a) == 2 && hr != 0 && rv == 0) ? (
      let la0 = nd_a(g, a, 0) in let la1 = nd_a(g, a, 1) in
      (la0 >= 0 && nd_op(g, la0) == 9 && nd_na(g, la0) == 2) ? (
        let nrhs = make_bin(g, 8, nd_a(g, la0, 1), la1) in
        wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, op, nd_a(g, la0, 0), nrhs))
      ) : wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, op, la0, la1))) :
    (a >= 0 && nd_op(g, a) == 9 && nd_na(g, a) == 2 && hr != 0 && is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, op, nd_a(g, a, 0), make_int(g, rv + nd_iv(g, nd_a(g, a, 1))))) :
    (a >= 0 && nd_op(g, a) == 8 && nd_na(g, a) == 2 && hr != 0 && is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, op, nd_a(g, a, 0), make_int(g, rv - nd_iv(g, nd_a(g, a, 1))))) :
    (a >= 0 && nd_op(g, a) == 8 && nd_na(g, a) == 2 && hr != 0 && is_int_lit(g, nd_a(g, a, 0)) != 0) ?
      wr64le(wr64le(out_p, 0, 1), 8, make_bin(g, op, nd_a(g, a, 1), make_int(g, rv - nd_iv(g, nd_a(g, a, 0))))) :
    wr64le(wr64le(out_p, 0, 0), 8, make_bin(g, op, a, b))) :
  (na == 0) ? wr64le(wr64le(out_p, 0, 0), 8, orig_id) :
  (let nid = node_alloc(g, op) in
   (nid < 0) ? wr64le(wr64le(out_p, 0, 0), 8, orig_id) :
   (let np_o = nd_p(g, orig_id) in let np_n = nd_p(g, nid) in
    let _c0 = wr64le(np_n, 8, na) in let _c1 = wr64le(np_n, 16, rd64le(np_o, 16)) in
    let _c2 = wr64le(np_n, 24, rd64le(np_o, 24)) in let _c3 = wr64le(np_n, 32, rd64le(np_o, 32)) in
    let _c4 = wr64le(np_n, 40, rd64le(np_o, 40)) in
    let _ca = copy_bytes(args_p, np_n + 48, na * 8, g_scr(g) + 2048) in
    wr64le(wr64le(out_p, 0, 0), 8, nid) + ((_c0 + _c1 + _c2 + _c3 + _c4 + _ca) & 0)));

fn simp_step(st:int, _k:int) -> int =
  let sp_p = st + 8 in let sp = rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  (let g = rd64le(st, 0) in let base = g_work(g) + 41856 in
   let ep = base + (sp - 1) * 192 in
   let kind = rd64le(ep, 0) in let id = rd64le(ep, 8) in let depth = rd64le(ep, 16) in
   (kind == 0) ? (
     (id < 0 || depth > 48) ? (let _w = wr64le(st, 16, id) in (st + (wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
     (let na = nd_na(g, id) in
      (na == 0) ? (let _w = wr64le(st, 16, id) in (st + (wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
      (let _w0 = wr64le(ep, 0, 1) in let _w1 = wr64le(ep, 24, 0) in let _w2 = wr64le(ep, 32, na) in
       let ne = base + sp * 192 in
       let _n0 = wr64le(ne, 0, 0) in let _n1 = wr64le(ne, 8, nd_a(g, id, 0)) in let _n2 = wr64le(ne, 16, depth + 1) in
       (st + (wr64le(sp_p, 0, sp + 1) & 0)) + ((_w0 + _w1 + _w2 + _n0 + _n1 + _n2) & 0)))) :
   (let idx = rd64le(ep, 24) in let na = rd64le(ep, 32) in let rv = rd64le(st, 16) in
    let _sa = wr64le(ep, 48 + idx * 8, rv) in
    let nidx = idx + 1 in
    (nidx < na) ? (
      let _wi = wr64le(ep + (_sa & 0), 24, nidx) in
      let ne = base + sp * 192 in
      let _n0 = wr64le(ne, 0, 0) in let _n1 = wr64le(ne, 8, nd_a(g, id, nidx)) in let _n2 = wr64le(ne, 16, depth + 1) in
      (st + (wr64le(sp_p, 0, sp + 1) & 0)) + ((_sa + _wi + _n0 + _n1 + _n2) & 0)) :
    (let out_p = g_scr(g) + 3520 in
     let _sn = simp_node_once(g, nd_op(g, id), na, ep + 48 + (_sa & 0), id, out_p) in
     let act = rd64le(out_p + (_sn & 0), 0) in let nid = rd64le(out_p, 8) in
     (act == 1 && depth < 48) ? (
       let _w0 = wr64le(ep, 0, 0) in let _w1 = wr64le(ep, 8, nid) in let _w2 = wr64le(ep, 16, depth + 1) in
       st + ((_sn + _w0 + _w1 + _w2) & 0)
     ) : (let _w = wr64le(st, 16, nid) in (st + (wr64le(sp_p, 0, sp - 1) & 0)) + ((_sn + _w) & 0)))));

fn simplify_pure_expr(g:int, id:int) -> int =
  let base = g_work(g) + 41856 in
  let _e0 = wr64le(base, 0, 0) in let _e1 = wr64le(base, 8, id) in let _e2 = wr64le(base, 16, 0) in
  let st = g_scr(g) + 3456 in
  let _s0 = wr64le(st, 0, g) in let _s1 = wr64le(st, 8, 1) in let _s2 = wr64le(st, 16, id) in
  let rf = iterate(simp_step, 4096, st + ((_e0 + _e1 + _e2 + _s0 + _s1 + _s2) & 0)) in
  rd64le(rf, 16);

// ---------- Stage 3: collect_split_conjuncts, split_conditional_wp, collect_call_sites, topo_visit ----------
fn csc_step(st:int, _k:int) -> int =
  let sp_p = st + 32 in let sp = rd64le(sp_p, 0) in
  let cnt_p = rd64le(st, 16) in let cap = rd64le(st, 24) in
  (sp <= 0 || rd64le(cnt_p, 0) >= cap) ? st :
  (let g = rd64le(st, 0) in let out = rd64le(st, 8) in let stk = g_stk(g) + 245760 in
   let nsp = sp - 1 in let _us = wr64le(sp_p, 0, nsp) in
   let id = rd64le(stk + nsp * 16, 0) in let depth = rd64le(stk + nsp * 16, 8) in
   (id < 0 || depth > 48) ? (st + (_us & 0)) :
   ((nd_op(g, id) == 17 && nd_na(g, id) == 2) ? (
     let _w0 = wr64le(stk + nsp * 16, 0, nd_a(g, id, 1)) in
     let _w1 = wr64le(stk + nsp * 16, 8, depth + 1) in
     let _w2 = wr64le(stk + (nsp + 1) * 16, 0, nd_a(g, id, 0)) in
     let _w3 = wr64le(stk + (nsp + 1) * 16, 8, depth + 1) in
     (st + (wr64le(sp_p, 0, nsp + 2) & 0)) + ((_us + _w0 + _w1 + _w2 + _w3) & 0)) :
    (let c = rd64le(cnt_p, 0) in
     let _wo = wr64le(out, c * 8, id) in
     let _wc = wr64le(cnt_p, 0, c + 1) in
     st + ((_us + _wo + _wc) & 0))));
fn collect_split_conjuncts(g:int, id:int, out:int, cnt_p:int, cap:int) -> int =
  let stk = g_stk(g) + 245760 in
  let _e0 = wr64le(stk, 0, id) in let _e1 = wr64le(stk, 8, 0) in
  let st = g_scr(g) + 3328 in
  let _s0 = wr64le(st, 0, g) in let _s1 = wr64le(st, 8, out) in
  let _s2 = wr64le(st, 16, cnt_p) in let _s3 = wr64le(st, 24, cap) in let _s4 = wr64le(st, 32, 1) in
  let _rf = iterate(csc_step, 512, st + ((_e0 + _e1 + _s0 + _s1 + _s2 + _s3 + _s4) & 0)) in
  0 + (_rf & 0);

// Iterative split_conditional_wp with guard-prefix stack:
// Instead of returning sub-arrays and prepending neg_c/c on unwind, carry the path prefix `pfx[0..plen-1]` down!
// At each leaf `s`, fold `pfx` in reverse: cand = OR(pfx[k], cand) simplified!
// Exact mathematical equivalence to the recursive C version!
fn scw_fold_step(st:int, _k:int) -> int =
  let k = rd64le(st, 0) in
  (k < 0) ? st :
  (let g = rd64le(st, 8) in let pfx = rd64le(st, 16) in let cand = rd64le(st, 24) in
   let nc = simplify_pure_expr(g, make_bin(g, 18, rd64le(pfx, k * 8), cand)) in
   wr64le(wr64le(st, 0, k - 1), 24, nc));
fn scw_push(stk:int, sp_p:int, expr:int, depth:int, pfx_src:int, plen:int, extra:int, scr:int) -> int =
  let sp = rd64le(sp_p, 0) in
  (sp >= 256) ? 0 :
  (let ep = stk + sp * 96 in
   let _w0 = wr64le(ep, 0, expr) in
   let _w1 = wr64le(ep, 8, depth) in
   let _cp = (plen > 0) ? copy_bytes(pfx_src, ep + 24, plen * 8, scr) : 0 in
   let _ex = (extra >= 0 && plen < 8) ? (let _x = wr64le(ep + 24 + (_cp & 0), plen * 8, extra) in wr64le(ep, 16, plen + 1) + (_x & 0)) : wr64le(ep, 16, plen) in
   wr64le(sp_p, 0, sp + 1) + ((_w0 + _w1 + _cp + _ex) & 0));
fn scw_step(st:int, _k:int) -> int =
  let sp_p = st + 32 in let sp = rd64le(sp_p, 0) in
  let cnt_p = rd64le(st, 16) in let cap = rd64le(st, 24) in
  (sp <= 0 || rd64le(cnt_p, 0) >= cap) ? st :
  (let g = rd64le(st, 0) in let out = rd64le(st, 8) in let stk = g_stk(g) + 196608 in
   let nsp = sp - 1 in let _us = wr64le(sp_p, 0, nsp) in
   let ep = stk + nsp * 96 in
   let expr = rd64le(ep, 0) in let depth = rd64le(ep, 8) in let plen = rd64le(ep, 16) in
   // Copy prefix out of ep so pushes don't clobber it
   let ptmp = g_scr(g) + 3600 in
   let _pt = (plen > 0) ? copy_bytes(ep + 24, ptmp, plen * 8, g_scr(g) + 2048) : 0 in
   let s = simplify_pure_expr(g + ((_us + _pt) & 0), expr) in
   (s < 0 || depth <= 0) ? (
     let c = rd64le(cnt_p, 0) in
     let fc = (plen > 0) ? rd64le(iterate(scw_fold_step, plen, wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, plen - 1), 8, g), 16, ptmp), 24, s)), 24) : s in
     let _wo = wr64le(out, c * 8, fc) in let _wc = wr64le(cnt_p, 0, c + 1) in
     st + ((_wo + _wc) & 0)) :
   (let op = nd_op(g, s) in let na = nd_na(g, s) in
    (op == 17 && na == 2) ? (
      let _p1 = scw_push(stk, sp_p, nd_a(g, s, 1), depth, ptmp, plen, 0 - 1, g_scr(g) + 2048) in
      let _p2 = scw_push(stk + (_p1 & 0), sp_p, nd_a(g, s, 0), depth, ptmp, plen, 0 - 1, g_scr(g) + 2048) in
      st + ((_p1 + _p2) & 0)) :
    (op == 19 && na == 3) ? (
      let cnd = nd_a(g, s, 0) in
      let neg_c = simplify_pure_expr(g, make_unary(g, 7, cnd)) in
      let _p1 = scw_push(stk, sp_p, nd_a(g, s, 2), depth - 1, ptmp, plen, cnd, g_scr(g) + 2048) in
      let _p2 = scw_push(stk + (_p1 & 0), sp_p, nd_a(g, s, 1), depth - 1, ptmp, plen, neg_c, g_scr(g) + 2048) in
      st + ((_p1 + _p2) & 0)) :
    (is_cmp_op(op) != 0 && na == 2 && nd_a(g, s, 0) >= 0 && nd_op(g, nd_a(g, s, 0)) == 19 && nd_na(g, nd_a(g, s, 0)) == 3) ? (
      let lhs = nd_a(g, s, 0) in let rhs = nd_a(g, s, 1) in
      let cnd = nd_a(g, lhs, 0) in
      let neg_c = simplify_pure_expr(g, make_unary(g, 7, cnd)) in
      let _p1 = scw_push(stk, sp_p, make_bin(g, op, nd_a(g, lhs, 2), rhs), depth - 1, ptmp, plen, cnd, g_scr(g) + 2048) in
      let _p2 = scw_push(stk + (_p1 & 0), sp_p, make_bin(g, op, nd_a(g, lhs, 1), rhs), depth - 1, ptmp, plen, neg_c, g_scr(g) + 2048) in
      st + ((_p1 + _p2) & 0)) :
    (is_cmp_op(op) != 0 && na == 2 && nd_a(g, s, 1) >= 0 && nd_op(g, nd_a(g, s, 1)) == 19 && nd_na(g, nd_a(g, s, 1)) == 3) ? (
      let lhs = nd_a(g, s, 0) in let rhs = nd_a(g, s, 1) in
      let cnd = nd_a(g, rhs, 0) in
      let neg_c = simplify_pure_expr(g, make_unary(g, 7, cnd)) in
      let _p1 = scw_push(stk, sp_p, make_bin(g, op, lhs, nd_a(g, rhs, 2)), depth - 1, ptmp, plen, cnd, g_scr(g) + 2048) in
      let _p2 = scw_push(stk + (_p1 & 0), sp_p, make_bin(g, op, lhs, nd_a(g, rhs, 1)), depth - 1, ptmp, plen, neg_c, g_scr(g) + 2048) in
      st + ((_p1 + _p2) & 0)) :
    (let c = rd64le(cnt_p, 0) in
     let fc = (plen > 0) ? rd64le(iterate(scw_fold_step, plen, wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2560, 0, plen - 1), 8, g), 16, ptmp), 24, s)), 24) : s in
     let _wo = wr64le(out, c * 8, fc) in let _wc = wr64le(cnt_p, 0, c + 1) in
     st + ((_wo + _wc) & 0))));

fn split_conditional_wp(g:int, expr:int, depth:int, out:int, cnt_p:int, cap:int) -> int =
  let stk = g_stk(g) + 196608 in
  let _w0 = wr64le(stk, 0, expr) in let _w1 = wr64le(stk, 8, depth) in let _w2 = wr64le(stk, 16, 0) in
  let st = g_scr(g) + 3328 in
  let _s0 = wr64le(st, 0, g) in let _s1 = wr64le(st, 8, out) in
  let _s2 = wr64le(st, 16, cnt_p) in let _s3 = wr64le(st, 24, cap) in let _s4 = wr64le(st, 32, 1) in
  let _rf = iterate(scw_step, 512, st + ((_w0 + _w1 + _w2 + _s0 + _s1 + _s2 + _s3 + _s4) & 0)) in
  0 + (_rf & 0);

// ---------- collect_call_sites (iterative DFS stack in g_stk+131072, entry 88 B: [id, depth, pcnt, pc[8]]) ----------
fn ccs_push(stk:int, sp_p:int, id:int, depth:int, pc_src:int, pcnt:int, extra:int, scr:int) -> int =
  let sp = rd64le(sp_p, 0) in
  (sp >= 256) ? 0 :
  (let ep = stk + sp * 88 in
   let _w0 = wr64le(ep, 0, id) in let _w1 = wr64le(ep, 8, depth) in
   let _cp = (pcnt > 0) ? copy_bytes(pc_src, ep + 24, pcnt * 8, scr) : 0 in
   let _ex = (extra >= 0 && pcnt < 8) ? (let _x = wr64le(ep + 24 + (_cp & 0), pcnt * 8, extra) in wr64le(ep, 16, pcnt + 1) + (_x & 0)) : wr64le(ep, 16, pcnt) in
   wr64le(sp_p, 0, sp + 1) + ((_w0 + _w1 + _cp + _ex) & 0));
fn ccs_push_children_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in
  (i < 0) ? st :
  (let g = rd64le(st, 8) in let id = rd64le(st, 16) in let depth = rd64le(st, 24) in
   let stk = rd64le(st, 32) in let sp_p = rd64le(st, 40) in
   let _p = ccs_push(stk, sp_p, nd_a(g, id, i), depth + 1, rd64le(st, 48), rd64le(st, 56), 0 - 1, g_scr(g) + 2048) in
   wr64le(st, 0, i - 1) + (_p & 0));
