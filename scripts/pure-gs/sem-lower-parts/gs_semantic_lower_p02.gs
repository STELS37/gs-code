fn bfs_pop_step(acc:int, k:int, b:int) -> int =
  let qh = rd_u32(b, 144) in
  let qt = rd_u32(b, 148) in
  qh >= qt ? acc :
  let cur = rd_u16(b, 183296 + qh * 2) in
  let u0 = wr_u32(b, 144, qh + 1) in
  let src = rd_u32(b, 136) in
  let sfa = fn_addr(src) in
  let cfa = fn_addr(cur) in
  let n2l = rd_u32(b, cfa + 12) in
  n2l > 0 ? (
    let n1o = rd_u32(b, sfa + 8) in let n1l = rd_u32(b, sfa + 12) in
    let n2o = rd_u32(b, cfa + 8) in
    eq_bb(b, n1o, n1l, n2o, n2l) == 1 ? (acc + u0 * 0) :
    has_tforb(b, n1o, n1l, n2o, n2l) == 1 ? (
      let w0 = sys_write(2, "GS_TOPOLOGY_ERROR: forbidden call from node ", 44) in
      let w1 = wr_slice(2, b, n1o, n1l) in
      let w2 = sys_write(2, " (fn ", 5) + wr_slice(2, b, rd_u32(b, sfa), rd_u32(b, sfa + 4)) + sys_write(2, ") to node ", 10) in
      let w3 = wr_slice(2, b, n2o, n2l) + sys_write(2, " (fn ", 5) + wr_slice(2, b, rd_u32(b, cfa), rd_u32(b, cfa + 4)) + sys_write(2, ")\n", 2) in
      sys_exit(1 + (w0 + w1 + w2 + w3) * 0)
    ) :
    has_tedge(b, n1o, n1l, n2o, n2l) == 0 ? (
      let w0 = sys_write(2, "GS_TOPOLOGY_ERROR: undeclared cross-node call from node ", 56) in
      let w1 = wr_slice(2, b, n1o, n1l) in
      let w2 = sys_write(2, " (fn ", 5) + wr_slice(2, b, rd_u32(b, sfa), rd_u32(b, sfa + 4)) + sys_write(2, ") to node ", 10) in
      let w3 = wr_slice(2, b, n2o, n2l) + sys_write(2, " (fn ", 5) + wr_slice(2, b, rd_u32(b, cfa), rd_u32(b, cfa + 4)) + sys_write(2, "); add edge ", 12) in
      let w4 = wr_slice(2, b, n1o, n1l) + sys_write(2, " -> ", 4) + wr_slice(2, b, n2o, n2l) + sys_write(2, "\n", 1) in
      sys_exit(1 + (w0 + w1 + w2 + w3 + w4) * 0)
    ) : (acc + u0 * 0)
  ) : (
    let u1 = wr_u32(b, 152, cur) in
    let r = iterate(bfs_push_cur_step, rd_u32(b, 76) + (u0 + u1) * 0, 0, b) in
    acc + r * 0
  );

effect(write, exit_group)
fn topo_bfs_one_fn(acc:int, fi:int, b:int) -> int =
  let fa = fn_addr(fi) in
  rd_u32(b, fa + 12) <= 0 ? acc :
  let u0 = wr_u32(b, 136, fi) in
  let u1 = wr_u32(b, 144, 0) in
  let u2 = wr_u32(b, 148, 0) in
  let r0 = iterate(bfs_clear_step, rd_u32(b, 60) + (u0 + u1 + u2) * 0, 0, b) in
  let r1 = buf_set_byte(b, 180224 + fi, 1) in
  let r2 = iterate(bfs_push_init_step, rd_u32(b, 76) + (r0 + r1) * 0, 0, b) in
  let r3 = iterate(bfs_pop_step, rd_u32(b, 60) + r2 * 0, 0, b) in
  acc + r3 * 0;

effect(write, exit_group)
fn verify_topology(b:int) -> int =
  rd_u32(b, 28) == 0 ? 0 :
  let r0 = iterate(topo_check_node_step, rd_u32(b, 60), 0, b) in
  let r1 = iterate(build_edges_one_fn, rd_u32(b, 60) + r0 * 0, 0, b) in
  iterate(topo_bfs_one_fn, rd_u32(b, 60) + r1 * 0, 0, b);

// --- Line parser ---
fn strip_comment(b:int, off:int, len:int) -> int =
  let p = find_two(b, off, len, 47, 47) in
  p >= 0 ? p : len;

fn match_kw_block(b:int, off:int, len:int) -> int =
  (st_l21(b, off, len) == 1 || st_l22(b, off, len) == 1) ? 1 :
  (st_l23(b, off, len) == 1 || st_l24(b, off, len) == 1) ? 2 :
  (st_l25(b, off, len) == 1 || st_l26(b, off, len) == 1) ? 3 :
  (st_l27(b, off, len) == 1 || st_l28(b, off, len) == 1) ? 4 : 0;

fn kw_len(k:int) -> int = k == 1 ? 5 : k == 2 ? 8 : k == 3 ? 9 : 4;

fn emit_src_line(b:int, off:int, len:int) -> int =
  let r0 = buf_app_slice(b, 72, off, len) in
  let r1 = buf_app_byte(b, 72, 10) in
  r0 + r1;

fn append_fn_body(b:int, fi:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let fa = fn_addr(fi) in
  let cur_o = rd_u32(b, fa + 16) in
  let cur_l = rd_u32(b, fa + 20) in
  let pos = rd_u32(b, 84) in
  let dst = cur_l == 0 ? (1310720 + pos) : cur_o in
  let s = cur_l > 0 ? buf_set_byte(b, dst + cur_l, 32) : 0 in
  let pad = cur_l > 0 ? 1 : 0 in
  let c = copy_bb(b, dst + cur_l + pad, off, len) in
  let nl = cur_l + pad + len in
  let u0 = wr_u32(b, fa + 16, dst) in
  let u1 = wr_u32(b, fa + 20, nl) in
  let u2 = wr_u32(b, 84, (dst - 1310720) + nl + (s + c) * 0) in
  u0 + u1 + u2;

effect(write, exit_group)
fn process_line(b:int, raw_off:int, raw_len0:int, is_prim:int) -> int =
  let raw_len = (raw_len0 > 0 && buf_byte(b, raw_off + raw_len0 - 1) == 13) ? (raw_len0 - 1) : raw_len0 in
  let no_cmt = strip_comment(b, raw_off, raw_len) in
  let tl = trim_l(b, raw_off, no_cmt) in
  let co = raw_off + tl in
  let ce = trim_r(b, co, no_cmt - tl) in
  let cl = ce - co in
  let bk = rd_u32(b, 104) in
  bk != 0 ? (
    let bidx = rd_u32(b, 108) in
    let rbrace = find_char(b, co, cl, 125) in
    let r = rbrace >= 0 ? (
      let p0 = parse_block_body(b, bk, bidx, co, rbrace) in
      let u0 = wr_u32(b, 104, 0) in
      p0 + u0
    ) : parse_block_body(b, bk, bidx, co, cl) in
    (is_prim == 1 ? buf_app_byte(b, 72, 10) : 0) + r * 0
  ) :
  let kw = match_kw_block(b, co, cl) in
  (kw != 0 && find_char(b, co, cl, 123) >= 0) ? (
    let lbrace = find_char(b, co, cl, 123) in
    let kl = kw_len(kw) in
    let ns0 = co + kl in
    let nl0 = lbrace - kl in
    let ntl = trim_l(b, ns0, nl0) in
    let ns = ns0 + ntl in
    let ne = trim_r(b, ns, nl0 - ntl) in
    let nl = ne - ns in
    let bidx = kw == 1 ? (
      let f = find_enum(b, ns, nl) in
      f >= 0 ? (is_prim == 1 ? die_s18(b, ns, nl) : f) : (wr_u32(b, 88, rd_u32(b, 88) + 1) * 0 + add_enum(b, ns, nl))
    ) : kw == 2 ? (
      let f = find_mach(b, ns, nl) in
      f >= 0 ? (is_prim == 1 ? die_s19(b, ns, nl) : f) : (
        let mi = rd_u32(b, 20) in
        let io = str_intern(b, ns, nl) in
        let ma = mach_addr(mi) in
        let r0 = wr_u32(b, ma, io) + wr_u32(b, ma + 4, nl) + wr_u32(b, ma + 8, 0) + wr_u32(b, ma + 12, 0) + wr_u32(b, ma + 16, 0) + wr_u32(b, ma + 20, 0) in
        let r1 = wr_u32(b, 20, mi + 1) in
        mi + (r0 + r1) * 0
      )
    ) : kw == 3 ? (
      let r0 = wr_u32(b, 28, 1) + wr_u32(b, 24, rd_u32(b, 24) + 1) in
      r0 * 0
    ) : (
      let r0 = wr_u32(b, 32, rd_u32(b, 32) + 1) in
      r0 * 0
    ) in
    let bo = co + lbrace + 1 in
    let bl = cl - lbrace - 1 in
    let rbrace = find_char(b, bo, bl, 125) in
    let rb = rbrace >= 0 ? (
      parse_block_body(b, kw, bidx, bo, rbrace) * 0 + wr_u32(b, 104, 0)
    ) : (
      parse_block_body(b, kw, bidx, bo, bl) * 0 + wr_u32(b, 104, kw) + wr_u32(b, 108, bidx)
    ) in
    (is_prim == 1 ? (
      let w0 = app_l0(b, 72) in
      let w1 = kw == 1 ? app_kw_enum(b, 72) : (kw == 2 ? app_kw_mach(b, 72) : (kw == 3 ? app_kw_topo(b, 72) : app_kw_law(b, 72))) in
      let w2 = buf_app_slice(b, 72, ns, nl) in
      let w3 = app_l1(b, 72) in
      w0 + w1 + w2 + w3
    ) : 0) + rb * 0
  ) :
  // Standalone or inline node(NodeName)
  (st_l29(b, co, cl) == 1 || st_l15(b, co, cl) == 1) ? (
    let lp = find_char(b, co, cl, 40) in
    let rp = find_char(b, co, cl, 41) in
    (lp >= 0 && rp > lp) ? (
      let nso = co + lp + 1 in
      let nsl = rp - lp - 1 in
      let nt = trim_l(b, nso, nsl) in
      let no = nso + nt in
      let ne = trim_r(b, no, nsl - nt) in
      let nl = ne - no in
      let io = str_intern(b, no, nl) in
      let u0 = wr_u32(b, 96, io) in
      let u1 = wr_u32(b, 100, nl) in
      let rest_o = co + rp + 1 in
      let rest_l = cl - rp - 1 in
      let rt = trim_l(b, rest_o, rest_l) in
      rt >= rest_l ? (
        (is_prim == 1 ? (app_l2(b, 72) + buf_app_slice(b, 72, io, nl) + app_l1(b, 72)) : 0) + (u0 + u1) * 0
      ) : (
        // Inline node(X) [effect(...)] fn foo(...)
        let fco = rest_o + rt in
        let fcl = rest_l - rt in
        let fn_start = (st_l30(b, fco, fcl) == 1) ? (
          let erp = find_char(b, fco, fcl, 41) in
          let ao = fco + erp + 1 in
          let al = fcl - erp - 1 in
          ao + skip_ws(b, ao, al)
        ) : fco in
        let fn_len = (fco + fcl) - fn_start in
        let ufn = st_l31(b, fn_start, fn_len) == 1 ? (
          let no0 = fn_start + 3 + skip_ws(b, fn_start + 3, fn_len - 3) in
          let nl0 = ident_end(b, no0, (fn_start + fn_len) - no0) in
          let fi = rd_u32(b, 60) in
          let fio = str_intern(b, no0, nl0) in
          let fa = fn_addr(fi) in
          let r0 = wr_u32(b, fa, fio) + wr_u32(b, fa + 4, nl0) + wr_u32(b, fa + 8, io) + wr_u32(b, fa + 12, nl) + wr_u32(b, fa + 16, 0) + wr_u32(b, fa + 20, 0) in
          let r1 = wr_u32(b, 60, fi + 1) + wr_u32(b, 92, fi) + wr_u32(b, 96, 0) + wr_u32(b, 100, 0) in
          let r2 = append_fn_body(b, fi, fco, fcl) in
          r0 + r1 + r2
        ) : 0 in
        (is_prim == 1 ? emit_src_line(b, fco, (raw_off + raw_len) - fco) : 0) + (u0 + u1 + ufn) * 0
      )
    ) : (is_prim == 1 ? emit_src_line(b, raw_off, raw_len) : 0)
  ) :
  // Track [effect(...)] fn declarations & bodies
  let fn_off = st_l30(b, co, cl) == 1 ? (
    let erp = find_char(b, co, cl, 41) in
    erp >= 0 ? (let ao = co + erp + 1 in ao + skip_ws(b, ao, cl - erp - 1)) : co
  ) : co in
  let fn_l = (co + cl) - fn_off in
  (st_l31(b, fn_off, fn_l) == 1 || st_l32(b, fn_off, fn_l) == 1) ? (
    let no0 = fn_off + 3 + skip_ws(b, fn_off + 3, fn_l - 3) in
    let nl0 = ident_end(b, no0, (fn_off + fn_l) - no0) in
    let fi = rd_u32(b, 60) in
    let fio = str_intern(b, no0, nl0) in
    let fa = fn_addr(fi) in
    let pno = rd_u32(b, 96) in
    let pnl = rd_u32(b, 100) in
    let r0 = wr_u32(b, fa, fio) + wr_u32(b, fa + 4, nl0) + wr_u32(b, fa + 8, pno) + wr_u32(b, fa + 12, pnl) + wr_u32(b, fa + 16, 0) + wr_u32(b, fa + 20, 0) in
    let r1 = wr_u32(b, 60, fi + 1) + wr_u32(b, 92, fi) + wr_u32(b, 96, 0) + wr_u32(b, 100, 0) in
    let r2 = append_fn_body(b, fi, co, cl) in
    (is_prim == 1 ? emit_src_line(b, raw_off, raw_len) : 0) + (r0 + r1 + r2) * 0
  ) : (
    let cur_fi = rd_u32(b, 92) in
    let r = (cur_fi != 65535 && cl > 0) ? append_fn_body(b, cur_fi, co, cl) : 0 in
    (is_prim == 1 ? emit_src_line(b, raw_off, raw_len) : 0) + r * 0
  );

effect(write, exit_group)
fn parse_file_lines_step(pos:int, i:int, b:int) -> int =
  let base = rd_u32(b, 192) in
  let flen = rd_u32(b, 124) in
  let isp = rd_u32(b, 212) in
  i == flen ? (
    (i > pos ? process_line(b, base + pos, i - pos, isp) : 0) * 0 + flen
  ) :
  buf_byte(b, base + i) == 10 ? (
    let r = process_line(b, base + pos, i - pos, isp) in
    i + 1 + r * 0
  ) : pos;

effect(openat, read, write, close, exit_group)
fn parse_file(b:int, path_ptr:int, is_prim:int) -> int =
  let fd = sys_openat(-100, path_ptr, 0, 0) in
  fd < 0 ? (
    let w0 = sys_write(2, "GS_SEMANTIC_ERROR: missing input file\n", 38) in
    sys_exit(1 + w0 * 0)
  ) :
  let n = sys_read(fd, b + 3407872, 2097150) in
  let cl = sys_close(fd) in
  let u0 = wr_u32(b, 192, 3407872) in
  let u1 = wr_u32(b, 124, n + cl * 0) in
  let u2 = wr_u32(b, 212, is_prim) in
  let u3 = wr_u32(b, 104, 0) in
  let u4 = wr_u32(b, 92, 65535) in
  let u5 = wr_u32(b, 96, 0) in
  let u6 = wr_u32(b, 100, 0) in
  let r = iterate(parse_file_lines_step, n + 1 + (u0 + u1 + u2 + u3 + u4 + u5 + u6) * 0, 0, b) in
  r * 0;

// --- Pass 1: expand Machine can-transition calls ---
fn find_matching_paren_step(depth:int, i:int, b:int) -> int =
  depth <= 0 ? depth :
  let s = rd_u32(b, 172) in
  let c = buf_byte(b, s + i) in
  c == 40 ? (depth + 1) :
  c == 41 ? (depth == 1 ? (0 - i) : (depth - 1)) :
  (c == 44 && depth == 1 && rd_u32(b, 168) == 0) ? (wr_u32(b, 168, i) * 0 + depth) : depth;

fn emit_mtrans_cond_step(acc:int, ti:int, b:int) -> int =
  let mi = rd_u32(b, 156) in
  let ta = mtrans_addr(ti) in
  rd_u32(b, ta) != mi ? acc :
  let a1o = rd_u32(b, 216) in let a1l = rd_u32(b, 220) in
  let a2o = rd_u32(b, 224) in let a2l = rd_u32(b, 228) in
  let fs = find_mstate(b, mi, rd_u32(b, ta + 4), rd_u32(b, ta + 8)) in
  let ts = find_mstate(b, mi, rd_u32(b, ta + 12), rd_u32(b, ta + 16)) in
  let fid = rd_u32(b, mstate_addr(fs) + 12) in
  let tid = rd_u32(b, mstate_addr(ts) + 12) in
  let sep = acc > 0 ? app_l3(b, 68) : 0 in
  let w0 = app_l4(b, 68) + buf_app_slice(b, 68, a1o, a1l) + app_l5(b, 68) + buf_app_int(b, 68, fid) in
  let w1 = app_l6(b, 68) + buf_app_slice(b, 68, a2o, a2l) + app_l5(b, 68) + buf_app_int(b, 68, tid) + buf_app_byte(b, 68, 41) in
  acc + 1 + (sep + w0 + w1) * 0;

// Expand from src_off/src_len (at 204/208) into work_buf_a (7602176, cursor @ 68)
effect(write, exit_group)
fn expand_mcalls_step(pos:int, k:int, b:int) -> int =
  let base = rd_u32(b, 204) in
  let slen = rd_u32(b, 208) in
  pos >= slen ? slen :
  let c = buf_byte(b, base + pos) in
  is_alpha(c) == 0 ? (buf_app_byte(b, 68, c) * 0 + pos + 1) :
  let elen = ident_end(b, base + pos, slen - pos) in
  let ap = pos + elen in
  (ap + 16 <= slen && eq_l5(b, base + ap, 16) == 1) ? (
    let wp = ap + 16 + skip_ws(b, base + ap + 16, slen - ap - 16) in
    (wp < slen && buf_byte(b, base + wp) == 40) ? (
      let mi = find_mach(b, base + pos, elen) in
      mi < 0 ? die_s20(b, base + pos, elen) :
      let args_s = base + wp + 1 in
      let args_max = slen - wp - 1 in
      let u0 = wr_u32(b, 172, args_s) in
      let u1 = wr_u32(b, 168, 0) in
      let rp_raw = iterate(find_matching_paren_step, args_max + (u0 + u1) * 0, 1, b) in
      rp_raw > 0 ? die_s21(b, base + pos, elen) :
      let rp = 0 - rp_raw in
      let cm = rd_u32(b, 168) in
      cm == 0 ? die_s21(b, base + pos, elen) :
      let a1t = trim_l(b, args_s, cm) in
      let a1o = args_s + a1t in let a1e = trim_r(b, a1o, cm - a1t) in let a1l = a1e - a1o in
      let a2b = args_s + cm + 1 in let a2m = rp - cm - 1 in
      let a2t = trim_l(b, a2b, a2m) in
      let a2o = a2b + a2t in let a2e = trim_r(b, a2o, a2m - a2t) in let a2l = a2e - a2o in
      let s0 = wr_u32(b, 156, mi) + wr_u32(b, 216, a1o) + wr_u32(b, 220, a1l) + wr_u32(b, 224, a2o) + wr_u32(b, 228, a2l) in
      let o0 = app_l4(b, 68) in
      let cnt = iterate(emit_mtrans_cond_step, rd_u32(b, 44) + (s0 + o0) * 0, 0, b) in
      let o1 = cnt == 0 ? (wr_u32(b, 68, rd_u32(b, 68) - 2) * 0 + buf_app_byte(b, 68, 48)) : app_l7(b, 68) in
      wp + 1 + rp + 1 + o1 * 0
    ) : (buf_app_slice(b, 68, base + pos, elen) * 0 + ap)
  ) : (buf_app_slice(b, 68, base + pos, elen) * 0 + ap);

// --- Pass 2: expand Enum::Variant (ignoring record/view :: projections) ---
effect(write, exit_group)
fn expand_enums_step(pos:int, k:int, b:int) -> int =
  let base = rd_u32(b, 204) in
  let slen = rd_u32(b, 208) in
  pos >= slen ? slen :
  let c = buf_byte(b, base + pos) in
  is_alpha(c) == 0 ? (buf_app_byte(b, 68, c) * 0 + pos + 1) :
  let elen = ident_end(b, base + pos, slen - pos) in
  let ap = pos + elen in
  (ap + 2 < slen && buf_byte(b, base + ap) == 58 && buf_byte(b, base + ap + 1) == 58 && is_alpha(buf_byte(b, base + ap + 2)) == 1) ? (
    let vlen = ident_end(b, base + ap + 2, slen - ap - 2) in
    let ei = find_enum(b, base + pos, elen) in
    ei >= 0 ? (
      let vi = find_evar(b, ei, base + ap + 2, vlen) in
      vi < 0 ? die_s22(b, base + ap + 2, vlen) :
      let val = rd_i32(b, evar_addr(vi) + 12) in
      buf_app_int(b, 68, val) * 0 + (ap + 2 + vlen)
    ) : (
      buf_app_slice(b, 68, base + pos, elen + 2 + vlen) * 0 + (ap + 2 + vlen)
    )
  ) : (buf_app_slice(b, 68, base + pos, elen) * 0 + ap);

// --- Pass 2 (before enums): expand match-expr blocks ---
fn find_match_close_brace_step(depth:int, i:int, b:int) -> int =
  depth <= 0 ? depth :
  let s = rd_u32(b, 172) in
  let c = buf_byte(b, s + i) in
  c == 123 ? (depth + 1) :
  c == 125 ? (depth == 1 ? (0 - i) : (depth - 1)) : depth;

fn split_match_arms_step(pos:int, i:int, b:int) -> int =
  let base = rd_u32(b, 204) in
  let blen = rd_u32(b, 208) in
  let depth = rd_u32(b, 168) in
  i == blen ? (
    let ao = base + pos in let al = i - pos in
    let tl = trim_l(b, ao, al) in
    let s = ao + tl in let e = trim_r(b, s, al - tl) in let l = e - s in
    l > 0 ? (
      let n = rd_u32(b, 240) in
      let r = wr_u32(b, 191744 + n * 8, s) + wr_u32(b, 191744 + n * 8 + 4, l) + wr_u32(b, 240, n + 1) in
      blen + r * 0
    ) : blen
  ) :
  let c = buf_byte(b, base + i) in
  (c == 40 || c == 123) ? (wr_u32(b, 168, depth + 1) * 0 + pos) :
  (c == 41 || c == 125) ? (wr_u32(b, 168, depth - 1) * 0 + pos) :
  (c == 44 && depth == 0) ? (
    let ao = base + pos in let al = i - pos in
    let tl = trim_l(b, ao, al) in
    let s = ao + tl in let e = trim_r(b, s, al - tl) in let l = e - s in
    let r = l > 0 ? (
      let n = rd_u32(b, 240) in
      wr_u32(b, 191744 + n * 8, s) + wr_u32(b, 191744 + n * 8 + 4, l) + wr_u32(b, 240, n + 1)
    ) : 0 in
    i + 1 + r * 0
  ) : pos;

fn clear_seen_step(acc:int, i:int, b:int) -> int = acc + buf_set_byte(b, 190464 + i, 0);

effect(write, exit_group)
fn check_enum_seen_step(acc:int, vi:int, b:int) -> int =
  let a = evar_addr(vi) in
  rd_u32(b, a) != rd_u32(b, 224) ? acc :
  buf_byte(b, 190464 + acc) == 0 ? die_s23(b, rd_u32(b, a + 4), rd_u32(b, a + 8)) : (acc + 1);

effect(write, exit_group)
fn process_match_arm_step(acc:int, k:int, b:int) -> int =
  let ao = rd_u32(b, 191744 + k * 8) in
  let al = rd_u32(b, 191744 + k * 8 + 4) in
  let ar = find_two(b, ao, al, 61, 62) in
  ar < 0 ? die_s24(b, ao, al) :
  let ptl = trim_l(b, ao, ar) in
  let po = ao + ptl in let pe = trim_r(b, po, ar - ptl) in let pl = pe - po in
  let eb = ao + ar + 2 in let em = al - ar - 2 in
  let etl = trim_l(b, eb, em) in
  let eo = eb + etl in let ee = trim_r(b, eo, em - etl) in let el = ee - eo in
  (pl == 1 && buf_byte(b, po) == 95) ? (
    rd_u32(b, 228) == 1 ? die_s25(b, po, 0) :
    let r = wr_u32(b, 228, 1) + wr_u32(b, 232, eo) + wr_u32(b, 236, el) in
    acc + r * 0
  ) :
  let cc = find_two(b, po, pl, 58, 58) in
  cc > 0 ? (
    let ei = find_enum(b, po, cc) in
    ei < 0 ? die_s26(b, po, cc) :
    let vo = po + cc + 2 in let vl = pl - cc - 2 in
    let vi = find_evar(b, ei, vo, vl) in
    vi < 0 ? die_s27(b, po, pl) :
    let cur_ei = rd_u32(b, 224) in
    let u0 = cur_ei == 65535 ? wr_u32(b, 224, ei) : (cur_ei != ei ? die_s28(b, po, pl) : 0) in
    let val = rd_i32(b, evar_addr(vi) + 12) in
    let voff = buf_app_byte(b, 68, 0) in
    // Store integer string in str_pool via str_intern trick
    let r0 = wr_u32(b, 68, voff - 1) in
    let vstart = 262144 + rd_u32(b, 64) in
    let dummy = wr_u64(b, 1048, val < 0 ? (0 - val) : val) in
    let nd = val == 0 ? 1 : iterate(i64_digits_step, 24 + dummy * 0, 0, b) in
    let ns0 = val < 0 ? buf_set_byte(b, vstart, 45) : 0 in
    let neg_l = val < 0 ? 1 : 0 in
    let cpy = val == 0 ? buf_set_byte(b, vstart, 48) : copy_bb(b, vstart + neg_l, 1024 + (24 - nd), nd) in
    let vlen = neg_l + nd in
    let u1 = wr_u32(b, 64, rd_u32(b, 64) + vlen + 1 + (u0 + r0 + ns0 + cpy) * 0) in
    let r1 = wr_u32(b, 188416 + acc * 8, vstart) + wr_u32(b, 188416 + acc * 8 + 4, vlen) in
    let r2 = wr_u32(b, 189440 + acc * 8, eo) + wr_u32(b, 189440 + acc * 8 + 4, el) in
    // Mark variant ordinal seen in enum
    let r3 = buf_set_byte(b, 190464 + (vi % 256), 1) in
    acc + 1 + (u1 + r1 + r2 + r3) * 0
  ) :
  is_int_lit(b, po, pl) == 1 ? (
    let r1 = wr_u32(b, 188416 + acc * 8, po) + wr_u32(b, 188416 + acc * 8 + 4, pl) in
    let r2 = wr_u32(b, 189440 + acc * 8, eo) + wr_u32(b, 189440 + acc * 8 + 4, el) in
    acc + 1 + (r1 + r2) * 0
  ) : die_s29(b, po, pl);

fn emit_match_open_step(acc:int, k:int, b:int) -> int =
  let has_w = rd_u32(b, 228) in
  let acnt = rd_u32(b, 240) in
  (has_w == 0 && k == acnt - 1) ? acc :
  let mv = rd_u32(b, 252) in
  let po = rd_u32(b, 188416 + k * 8) in let pl = rd_u32(b, 188416 + k * 8 + 4) in
  let eo = rd_u32(b, 189440 + k * 8) in let el = rd_u32(b, 189440 + k * 8 + 4) in
  let w = app_l8(b, 68) + buf_app_int(b, 68, mv) + app_l9(b, 68) +
          buf_app_slice(b, 68, po, pl) + app_l10(b, 68) + buf_app_slice(b, 68, eo, el) + app_l11(b, 68) in
  acc + 1 + w * 0;

fn emit_match_close_step(acc:int, k:int, b:int) -> int =
  acc + buf_app_byte(b, 68, 41);

fn mark_enum_var_seen_step(acc:int, vi:int, b:int) -> int =
  let a = evar_addr(vi) in
  rd_u32(b, a) != rd_u32(b, 224) ? acc :
  acc + 1;

effect(write, exit_group)
fn check_match_exhaust_step(acc:int, vi:int, b:int) -> int =
  let a = evar_addr(vi) in
  rd_u32(b, a) != rd_u32(b, 224) ? acc :
  buf_byte(b, 190464 + (vi % 256)) == 0 ? die_s30(b, rd_u32(b, a + 4), rd_u32(b, a + 8)) : acc;

effect(write, exit_group)
fn expand_matches_step(pos:int, k:int, b:int) -> int =
  let base = rd_u32(b, 204) in
  let slen = rd_u32(b, 208) in
  pos >= slen ? slen :
  let c = buf_byte(b, base + pos) in
  is_alpha(c) == 0 ? (buf_app_byte(b, 68, c) * 0 + pos + 1) :
  let elen = ident_end(b, base + pos, slen - pos) in
  let ap = pos + elen in
  (elen == 5 && eq_l6(b, base + pos, 5) == 1) ? (
    let ws = skip_ws(b, base + ap, slen - ap) in
    let lp = ap + ws in
    (lp < slen && buf_byte(b, base + lp) == 40) ? (
      let u0 = wr_u32(b, 172, base + lp + 1) + wr_u32(b, 168, 1) in
      let rp_raw = iterate(find_matching_paren_step, (slen - lp - 1) + u0 * 0, 1, b) in
      rp_raw > 0 ? die_s31(b, base + pos, 0) :
      let rp = 0 - rp_raw in
      let scrs = base + lp + 1 in
      let st0 = trim_l(b, scrs, rp) in
      let scro = scrs + st0 in let scre = trim_r(b, scro, rp - st0) in let scrl = scre - scro in
      let after = lp + 1 + rp + 1 in
      let bp = after + skip_ws(b, base + after, slen - after) in
      (bp >= slen || buf_byte(b, base + bp) != 123) ? die_s32(b, base + pos, 0) :
      let u1 = wr_u32(b, 172, base + bp + 1) in
      let cb_raw = iterate(find_match_close_brace_step, (slen - bp - 1) + u1 * 0, 1, b) in
      cb_raw > 0 ? die_s33(b, base + pos, 0) :
      let cb = 0 - cb_raw in
      let body_s = base + bp + 1 in
      // Save outer 204/208
      let saved_b = base in let saved_l = slen in
      let u2 = wr_u32(b, 204, body_s) + wr_u32(b, 208, cb) + wr_u32(b, 168, 0) + wr_u32(b, 240, 0) in
      let sp = iterate(split_match_arms_step, cb + 1 + u2 * 0, 0, b) in
      let narm = rd_u32(b, 240) in
      narm < 1 ? die_s34(b, base + pos, 0) :
      let u3 = iterate(clear_seen_step, 256 + sp * 0, 0, b) + wr_u32(b, 224, 65535) + wr_u32(b, 228, 0) in
      let acnt = iterate(process_match_arm_step, narm + u3 * 0, 0, b) in
      let mei = rd_u32(b, 224) in
      let has_w = rd_u32(b, 228) in
      let ex = (mei != 65535 && has_w == 0) ? iterate(check_match_exhaust_step, rd_u32(b, 36), 0, b) :
               (mei == 65535 && has_w == 0) ? die_s35(b, scro, scrl) : 0 in
      let mid = rd_u32(b, 80) + 1 in
      let u4 = wr_u32(b, 80, mid) + wr_u32(b, 252, mid) + wr_u32(b, 240, acnt) + ex * 0 in
      let o0 = app_l12(b, 68) + buf_app_int(b, 68, mid) + app_l13(b, 68) + buf_app_slice(b, 68, scro, scrl) + app_l14(b, 68) in
      let opens = iterate(emit_match_open_step, acnt + (u4 + o0) * 0, 0, b) in
      let def_w = has_w == 1 ? (buf_app_byte(b, 68, 40) + buf_app_slice(b, 68, rd_u32(b, 232), rd_u32(b, 236)) + buf_app_byte(b, 68, 41)) :
                               (buf_app_byte(b, 68, 40) + buf_app_slice(b, 68, rd_u32(b, 189440 + (acnt - 1) * 8), rd_u32(b, 189440 + (acnt - 1) * 8 + 4)) + buf_app_byte(b, 68, 41)) in
      let closes = iterate(emit_match_close_step, opens + 1 + def_w * 0, 0, b) in
      let u5 = wr_u32(b, 204, saved_b) + wr_u32(b, 208, saved_l) in
      bp + 1 + cb + 1 + (closes + u5) * 0
    ) : (buf_app_slice(b, 68, base + pos, elen) * 0 + ap)
  ) : (buf_app_slice(b, 68, base + pos, elen) * 0 + ap);

// --- CLI schema parser ---
effect(openat, read, write, close, exit_group)
fn parse_schemas_step(acc:int, i:int, b:int) -> int =
  let ptr = cli_argv_ptr(3 + i) in
  acc + parse_file(b, ptr, 0);

// --- Init & Output helpers ---
fn init_arena(b:int, mode:int) -> int =
  let u1 = wr_u32(b, 0, mode) + wr_u32(b, 72, 5505024) + wr_u32(b, 64, 0) + wr_u32(b, 84, 0) + wr_u32(b, 80, 0) in
  let u2 = wr_u32(b, 16, 0) + wr_u32(b, 20, 0) + wr_u32(b, 24, 0) + wr_u32(b, 28, 0) + wr_u32(b, 32, 0) in
  let u3 = wr_u32(b, 36, 0) + wr_u32(b, 40, 0) + wr_u32(b, 44, 0) + wr_u32(b, 48, 0) + wr_u32(b, 52, 0) in
  let u4 = wr_u32(b, 56, 0) + wr_u32(b, 60, 0) + wr_u32(b, 76, 0) + wr_u32(b, 88, 0) in
  u1 + u2 + u3 + u4;

effect(write)
fn emit_result(b:int, mode:int, in_ptr:int, in_len:int, len3:int) -> int =
  mode == 1 ? (
    let o0 = sys_write(1, "GS_SEMANTIC_CHECK=PASS enums=", 29) + wr_int(1, b, rd_u32(b, 88)) in
    let o1 = sys_write(1, " machines=", 10) + wr_int(1, b, rd_u32(b, 20)) in
    let o2 = sys_write(1, " topologies=", 12) + wr_int(1, b, rd_u32(b, 24)) in
    let o3 = sys_write(1, " laws=", 6) + wr_int(1, b, rd_u32(b, 32)) in
    let o4 = sys_write(1, " file=", 6) + sys_write(1, in_ptr, in_len) + sys_write(1, "\n", 1) in
    o0 + o1 + o2 + o3 + o4
  ) :
  mode == 2 ? (
    let o0 = sys_write(1, "GS_TOPOLOGY_CHECK=PASS topologies=", 34) + wr_int(1, b, rd_u32(b, 24)) in
    let o1 = sys_write(1, " file=", 6) + sys_write(1, in_ptr, in_len) + sys_write(1, "\n", 1) in
    o0 + o1
  ) : wr_slice(1, b, 7602176, len3);

effect(write, exit_group)
fn run_passes(b:int, src_len:int) -> int =
  let p1u = wr_u32(b, 204, 5505024) + wr_u32(b, 208, src_len) + wr_u32(b, 68, 7602176) in
  let p1r = iterate(expand_mcalls_step, src_len + 1 + p1u * 0, 0, b) in
  let len1 = rd_u32(b, 68) - 7602176 in
  let p2u = wr_u32(b, 204, 7602176) + wr_u32(b, 208, len1) + wr_u32(b, 68, 10747904) + p1r * 0 in
  let p2r = iterate(expand_matches_step, len1 + 1 + p2u * 0, 0, b) in
  let len2 = rd_u32(b, 68) - 10747904 in
  let p3u = wr_u32(b, 204, 10747904) + wr_u32(b, 208, len2) + wr_u32(b, 68, 7602176) + p2r * 0 in
  let p3r = iterate(expand_enums_step, len2 + 1 + p3u * 0, 0, b) in
  (rd_u32(b, 68) - 7602176) + p3r * 0;

effect(openat, read, write, close, exit_group)
fn run_sem(b:int, argc:int, mode:int, in_ptr:int, in_len:int) -> int =
  let ini = init_arena(b, mode) in
  let nsch = argc > 3 ? (argc - 3) : 0 in
  let ps = iterate(parse_schemas_step, nsch + ini * 0, 0, b) in
  let pp = parse_file(b, in_ptr, 1) in
  let vm = verify_machines(b + (ps + pp) * 0) in
  let vt = verify_topology(b + vm * 0) in
  let src_len = rd_u32(b, 72) - 5505024 in
  let len3 = run_passes(b + vt * 0, src_len) in
  let out = emit_result(b, mode, in_ptr, in_len, len3) in
  sys_exit(out * 0);

// --- Main ---
effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let argc = cli_argc() + x * 0 in
  argc < 3 ? (
    let e = sys_write(2, "GS_SEMANTIC_ERROR: usage\n", 25) in
    sys_exit(2 + e * 0)
  ) :
  let b = sys_mmap_rw(16777216) in
  let mptr = cli_argv_ptr(1) in
  let mlen = cstr_len(b, mptr) in
  let mc0 = buf_byte(mptr, 0) in
  let mode = (mlen == 5 && mc0 == 99) ? 1 : ((mlen > 5 && mc0 == 99) ? 2 : 0) in
  let in_ptr = cli_argv_ptr(2) in
  let in_len = cstr_len(b, in_ptr) in
  run_sem(b, argc, mode, in_ptr, in_len);
