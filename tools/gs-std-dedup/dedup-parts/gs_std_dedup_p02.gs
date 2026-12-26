fn check_ints_get(a:int, p:int, n:int) -> int =
  let lb = a + a_scratch() + 9000 in
  (n < 14 || memeq_b(p, lb, lit_ints_get(lb)) == 0 || buf_byte(p, n - 1) != 41) ? 0 :
  let e = n - 1 in
  let i0 = 9 + trim_l(p + 9, e - 9) in
  let id_len = iterate(ident_len_step, e - i0, 0, p + i0) & 4294967295 in
  id_len == 0 ? 0 :
  let r = iterate(ints_get_arg_step, 4, (i0 + id_len) << 8, p, e) in
  ((r & 255) == 2 && (r >> 32) == 0 && (r >> 8 & 16777215) >= e) ? 1 : 0;

effect(mmap)
fn is_trivial_scalar_fn(a:int, p:int, n:int) -> int =
  (n == 0 || n > 72) ? 0 :
  check_ints_get(a, p, n) != 0 ? 1 :
  iterate(has_call_step, n, 0, p) != 0 ? 0 :
  let hq = iterate(cnt_q_step, n, 0, p) in
  let t = trim_r(p, n) in
  let lb = a + a_scratch() + 9000 in
  (hq == 1 && n >= 5 && t >= 5 && (memeq_b(p + t - 5, lb, lit_t10_sp(lb)) != 0 || memeq_b(p + t - 5, lb, lit_t01_sp(lb)) != 0)) ? 1 :
  (hq == 1 && n >= 5 && t >= 3 && (memeq_b(p + t - 3, lb, lit_t10(lb)) != 0 || memeq_b(p + t - 3, lb, lit_t01(lb)) != 0)) ? 1 :
  (n <= 40 && hq <= 1) ? 1 : 0;

effect(mmap)
fn append_ptok(out:int, len:int, cap:int, idx:int) -> int =
  len + 4 >= cap ? len :
  let _0 = buf_set_byte(out, len, 36) in
  idx >= 10 ? (
    let _1 = buf_set_byte(out, len + 1, 48 + (idx / 10)) in
    let _2 = buf_set_byte(out, len + 2, 48 + (idx % 10)) in
    len + 3 + ((_0 + _1 + _2) & 0)
  ) : (
    let _1 = buf_set_byte(out, len + 1, 48 + idx) in
    len + 2 + ((_0 + _1) & 0)
  );

effect(mmap)
fn seg_end_step(st:int, i:int, p:int) -> int =
  (st >> 40) != 0 ? st :
  let d = (st >> 32) & 255 in
  let c = buf_byte(p, i) in
  (c == 40 || c == 91 || c == 60) ? (((d + 1) << 32) | (i + 1)) :
  (c == 41 || c == 93 || c == 62) ? (((d > 0 ? (d - 1) : 0) << 32) | (i + 1)) :
  (c == 44 && d == 0) ? ((1 << 40) | (d << 32) | i) :
  ((d << 32) | (i + 1));

effect(mmap)
fn alpha_param_step(st:int, i:int, a:int, lp1:int, plen:int, out:int, cap:int) -> int =
  let pos = (st >> 32) & 16777215 in
  let olen = st & 16777215 in
  pos >= plen ? st :
  let p0 = pos + trim_l(lp1 + pos, plen - pos) in
  p0 >= plen ? ((plen << 32) | olen) :
  let se_r = iterate(seg_end_step, plen - p0, 0, lp1 + p0) in
  let se_l = se_r & 4294967295 in
  let seg_p = lp1 + p0 in
  let seg_e = trim_r(seg_p, se_l) in
  let npos = (p0 + se_l < plen && buf_byte(lp1, p0 + se_l) == 44) ? (p0 + se_l + 1) : (p0 + se_l) in
  seg_e <= 0 ? ((npos << 32) | olen) :
  let col = find_byte(seg_p, seg_e, 58) in
  let nend = trim_r(seg_p, col >= 0 ? col : seg_e) in
  let np = cget(a, 136) in
  let o1 = (np > 0 && olen + 1 < cap) ? (let _c = buf_set_byte(out, olen, 44) in olen + 1 + (_c & 0)) : olen in
  let o2 = (np < max_alpha_p() && nend > 0 && is_ident_start(buf_byte(seg_p, 0)) != 0) ? (
    let nl = nend < 63 ? nend : 63 in
    let pe = a + a_alpha_pn() + np * 72 in
    let _pl = wr64(pe, 0, nl) in
    let _pc = memcpy_b(pe + 8 + (_pl & 0), seg_p, nl) in
    let _pz = buf_set_byte(pe + 8 + (_pc & 0), nl, 0) in
    let ot = append_ptok(out + (_pz & 0), o1, cap, np) in
    let _np = cset(a + (_pz & 0), 136, np + 1) in
    let ot2 = col >= 0 ? (ot + copy_nospace(seg_p + col, seg_e - col, out + ot + (_np & 0), cap - ot - 2)) : (ot + (_np & 0)) in
    ot2
  ) : (
    o1 + copy_nospace(seg_p, seg_e, out + o1, cap - o1 - 2)
  ) in
  (npos << 32) | o2;

effect(mmap)
fn alpha_match_param_step(st:int, i:int, a:int, idp:int, idl:int) -> int =
  st >= 0 ? st :
  let pe = a + a_alpha_pn() + i * 72 in
  (rd64(pe, 0) == idl && memeq_b(pe + 8, idp, idl) != 0) ? i : st;

effect(mmap)
fn alpha_str_step(st:int, i:int, bp:int, blen:int, out:int, cap:int, qch:int) -> int =
  let done = (st >> 60) & 1 in
  let pos = (st >> 30) & 16777215 in
  let olen = st & 16777215 in
  let esc = (st >> 58) & 1 in
  (done != 0 || pos >= blen || olen + 4 >= cap) ? ((1 << 60) | st) :
  let c = buf_byte(bp, pos) in
  let _w = buf_set_byte(out, olen, c) in
  esc != 0 ? (((pos + 1) << 30) | (olen + 1) + (_w & 0)) :
  c == 92 ? ((1 << 58) | ((pos + 1) << 30) | (olen + 1) + (_w & 0)) :
  c == qch ? ((1 << 60) | ((pos + 1) << 30) | (olen + 1) + (_w & 0)) :
  (((pos + 1) << 30) | (olen + 1) + (_w & 0));

effect(mmap)
fn alpha_body_step(st:int, i:int, a:int, bp:int, blen:int, out:int, cap:int) -> int =
  let pns = (st >> 48) & 255 in
  let pos = (st >> 24) & 16777215 in
  let olen = st & 16777215 in
  (pos >= blen || olen + 8 >= cap) ? st :
  let c = buf_byte(bp, pos) in
  c == 32 ? ((pns << 48) | ((pos + 1) << 24) | olen) :
  (c == 34 || c == 39) ? (
    let _q0 = buf_set_byte(out, olen, c) in
    let sr = iterate(alpha_str_step, blen - pos, ((pos + 1) << 30) | (olen + 1), bp, blen, out, cap, c) in
    let npos = (sr >> 30) & 16777215 in
    let nolen = sr & 16777215 in
    (c << 48) | (npos << 24) | (nolen + (_q0 & 0))
  ) :
  is_ident_start(c) != 0 ? (
    let idl = iterate(ident_len_step, blen - pos, 0, bp + pos) & 4294967295 in
    let np = cget(a, 136) in
    let m = (pns != 46 && np > 0) ? iterate(alpha_match_param_step, np, 0 - 1, a, bp + pos, idl) : (0 - 1) in
    let nolen = m >= 0 ? append_ptok(out, olen, cap, m) :
      (let _mc = memcpy_b(out + olen, bp + pos, idl < (cap - olen - 2) ? idl : (cap - olen - 2)) in
       olen + (idl < (cap - olen - 2) ? idl : (cap - olen - 2)) + (_mc & 0)) in
    let lastc = buf_byte(bp, pos + idl - 1) in
    (lastc << 48) | ((pos + idl) << 24) | nolen
  ) :
  (let _w = buf_set_byte(out, olen, c) in
   (c << 48) | ((pos + 1) << 24) | (olen + 1 + (_w & 0)));

effect(mmap)
fn build_alpha_sig(a:int, rest:int, lp:int, rp:int, ar:int, eq:int, b0:int, blen:int, out:int, cap:int) -> int =
  let _zn = cset(a, 136, 0) in
  let _o0 = buf_set_byte(out + (_zn & 0), 0, 40) in
  let pr = iterate(alpha_param_step, 64, 1, a, rest + lp + 1, rp - lp - 1, out + (_o0 & 0), cap) in
  let o1 = pr & 16777215 in
  o1 + 4 >= cap ? 0 :
  let _o1a = buf_set_byte(out, o1, 41) in
  let _o1b = buf_set_byte(out + (_o1a & 0), o1 + 1, 45) in
  let _o1c = buf_set_byte(out + (_o1b & 0), o1 + 2, 62) in
  let o2 = o1 + 3 in
  let rn = copy_nospace(rest + ar + 2, eq - ar - 2, out + o2 + (_o1c & 0), cap - o2 - 4) in
  let o3 = o2 + rn in
  let _o2 = buf_set_byte(out, o3, 61) in
  let o4 = o3 + 1 in
  let br = iterate(alpha_body_step, blen, o4, a, b0, blen, out + (_o2 & 0), cap) in
  let o5 = br & 16777215 in
  let _zz = buf_set_byte(out, o5, 0) in
  o5 + (_zz & 0);

// alpha_seen table (stride 224)
effect(mmap)
fn alpha_find_step(st:int, i:int, a:int, sha:int) -> int =
  st >= 0 ? st :
  (memeq_b(a + a_alpha_seen() + i * 224, sha, 16) != 0 ? i : st);

effect(mmap)
fn alpha_find(a:int, sha:int) -> int =
  let n = cget(a, 16) in
  n <= 0 ? (0 - 1) : iterate(alpha_find_step, n, 0 - 1, a, sha);

effect(mmap)
fn alpha_record(a:int, sha:int, path:int, plen:int, fnm:int, fnlen:int) -> int =
  let n = cget(a, 16) in
  n >= max_entries() ? 0 :
  let e = a + a_alpha_seen() + n * 224 in
  let _h = memcpy_b(e, sha, 16) in
  let _d = wr64(e, 24, 0) in
  let ref = e + 32 in
  let pcap = plen < 120 ? plen : 120 in
  let _p = memcpy_b(ref, path, pcap) in
  let _c = buf_set_byte(ref, pcap, 58) in
  let fcap = fnlen < 68 ? fnlen : 68 in
  let _f = memcpy_b(ref + pcap + 1, fnm, fcap) in
  let rl = pcap + 1 + fcap in
  let _z = buf_set_byte(ref, rl, 0) in
  let _l = wr64(e, 16, rl) in
  cset(a, 16, n + 1) + ((_h + _d + _p + _c + _f + _z + _l) & 0);

effect(write, mmap)
fn alpha_stmt(a:int, stmt:int, slen:int, path:int, plen:int, qsc:int) -> int =
  let quiet = qsc & 1 in
  let sconst = (qsc >> 1) & 1 in
  let striv = (qsc >> 2) & 1 in
  let fnp = find_sub3(stmt, slen, 102, 110, 32) in
  fnp < 0 ? 0 :
  let rest = stmt + fnp + 3 in let rlen = slen - fnp - 3 in
  let lp = find_byte(rest, rlen, 40) in
  lp < 0 ? 0 :
  let rp_rel = find_byte(rest + lp + 1, rlen - lp - 1, 41) in
  rp_rel < 0 ? 0 :
  let rp = lp + 1 + rp_rel in
  let ar_rel = find_sub2(rest + rp + 1, rlen - rp - 1, 45, 62) in
  ar_rel < 0 ? 0 :
  let ar = rp + 1 + ar_rel in
  let eq_rel = find_body_eq(rest + ar + 2, rlen - ar - 2) in
  eq_rel < 0 ? 0 :
  let eq = ar + 2 + eq_rel in
  let fnm = a + a_scratch() + 8192 in
  let fn_len = copy_nospace(rest, lp, fnm, 255) in
  let b0 = rest + eq + 1 in let braw = rlen - eq - 1 in
  let bl0 = trim_l(b0, braw) in
  let br0 = trim_r(b0 + bl0, braw - bl0) in
  (fn_len == 0 || br0 == 0) ? 0 :
  let ic = sconst != 0 ? is_const_literal_fn(a, b0 + bl0, br0) : 0 in
  let it = (ic == 0 && striv != 0) ? is_trivial_scalar_fn(a, b0 + bl0, br0) : 0 in
  ic != 0 ? (cinc(a, 48) & 0) :
  it != 0 ? (cinc(a, 56) & 0) :
  let sig = a + a_sig_buf() in
  let sl = build_alpha_sig(a, rest, lp, rp, ar, eq, b0 + bl0, br0, sig, max_sig()) in
  sl == 0 ? 0 :
  let _ft = cinc(a, 40) in
  let sha = a + a_scratch() + 8512 in
  let _sh = sha256_hex16(a + (_ft & 0), sig, sl, sha) in
  let si = alpha_find(a + (_sh & 0), sha) in
  si < 0 ? (alpha_record(a + ((_ft + _sh) & 0), sha, path, plen, fnm, fn_len) & 0) :
  let _dc = cinc(a + ((_ft + _sh) & 0), 72) in
  let e = a + a_alpha_seen() + si * 224 + (_dc & 0) in
  let _dg = rd64(e, 24) == 0 ? (wr64(e, 24, 1) + cinc(a, 64)) : 0 in
  let pr = cget(a + (_dg & 0), 80) in
  let lb = a + a_scratch() + 8544 in
  let _po = (quiet == 0 && pr < 20) ? (
    let _w0a = write_all(1, lb, lit_sem_dup(lb)) in
    let _w0b = write_all(1, sha + (_w0a & 0), 16) in
    let _w1a = write_all(1, lb + (_w0b & 0), lit_sp_first(lb + (_w0b & 0))) in
    let _w1b = write_all(1, e + 32 + (_w1a & 0), rd64(e, 16)) in
    let _w2a = write_all(1, lb + (_w1b & 0), lit_sp_dup(lb + (_w1b & 0))) in
    let _w2b = write_all(1, path + (_w2a & 0), plen) in
    let _w3a = write_all(1, lb + (_w2b & 0), lit_colon(lb + (_w2b & 0))) in
    let _w3b = write_all(1, fnm + (_w3a & 0), fn_len) in
    let _w3c = write_all(1, lb + (_w3b & 0), lit_nl(lb + (_w3b & 0))) in
    cinc(a + (_w3c & 0), 80)
  ) : 0 in
  _po & 0;

effect(write, mmap)
fn alpha_loop_step(st:int, i:int, a:int, fl:int, flen:int) -> int =
  st >= flen ? st :
  let sc = find_byte(fl + st, flen - st, 59) in
  let se = sc >= 0 ? (st + sc) : flen in
  let s0 = st + trim_l(fl + st, se - st) in
  let sn = trim_r(fl + s0, se - s0) in
  let path = cget(a, 192) in
  let plen = cget(a, 200) in
  let qsc = cget(a, 208) in
  let _p = sn > 0 ? alpha_stmt(a, fl + s0, sn, path, plen, qsc) : 0 in
  (sc >= 0 ? (st + sc + 1) : flen) + (_p & 0);

effect(openat, read, write, close, mmap)
fn alpha_check_file(a:int, path:int, quiet:int, sconst:int, striv:int) -> int =
  let src = a + a_src_buf() in
  let sz = read_entire_file(path, src, max_src()) in
  sz < 0 ? (0 - 1) :
  let fl = a + a_flat_buf() in
  let flen = flatten_source(src, sz, fl) in
  let plen = cstrlen(path) in
  let qsc = (quiet & 1) | ((sconst & 1) << 1) | ((striv & 1) << 2) in
  let _c0 = cset(a, 192, path) in
  let _c1 = cset(a + (_c0 & 0), 200, plen) in
  let _c2 = cset(a + (_c1 & 0), 208, qsc) in
  let _r = iterate(alpha_loop_step, 16384, 0, a + (_c2 & 0), fl, flen) in
  _r & 0;

effect(openat, read, write, close, mmap)
fn alpha_files_step(st:int, i:int, a:int, quiet:int, sconst:int, striv:int) -> int =
  st != 0 ? st :
  let fp = rd64(a + a_files(), i * 8) in
  alpha_check_file(a, fp, quiet, sconst, striv) != 0 ? (i + 1) : 0;

effect(openat, read, write, close, mmap)
fn run_alpha_mode(a:int, nfiles:int, flags:int) -> int =
  let sconst = (flags >> 6) & 1 in
  let striv = (flags >> 7) & 1 in
  let quiet = (flags >> 8) & 1 in
  let strict = flags & 1 in
  let has_md = (flags >> 9) & 1 in
  let max_d = cget(a, 152) in
  let bad = iterate(alpha_files_step, nfiles, 0, a, quiet, sconst, striv) in
  let lb = a + a_scratch() + 9200 in
  bad != 0 ? (
    let fp = rd64(a + a_files(), (bad - 1) * 8) in
    let _e0 = write_all(2, lb, lit_sem_mtgt(lb)) in
    let _e1 = write_cstr(2, fp + (_e0 & 0)) in
    let _e2 = write_all(2, lb + (_e1 & 0), lit_nl(lb + (_e1 & 0))) in
    2 + (_e2 & 0)
  ) :
  let dc = cget(a, 72) in
  let over = (has_md != 0 && dc > max_d) ? 1 : ((strict != 0 && dc > 0) ? 1 : 0) in
  let fd = over != 0 ? 2 : 1 in
  let _0a = write_all(fd, lb, over != 0 ? lit_sem_fail(lb) : lit_sem_pass(lb)) in
  let _0b = write_u64(fd, a + (_0a & 0), nfiles) in
  let _1a = write_all(fd, lb + (_0b & 0), lit_sp_fns(lb + (_0b & 0))) in
  let _1b = write_u64(fd, a + (_1a & 0), cget(a, 40)) in
  let _2a = write_all(fd, lb + (_1b & 0), lit_sp_dgrp(lb + (_1b & 0))) in
  let _2b = write_u64(fd, a + (_2a & 0), cget(a, 64)) in
  let _3a = write_all(fd, lb + (_2b & 0), lit_sp_dcnt(lb + (_2b & 0))) in
  let _3b = write_u64(fd, a + (_3a & 0), dc) in
  let _4 = has_md != 0 ? (let _4a = write_all(fd, lb + (_3b & 0), lit_sp_mdup(lb + (_3b & 0))) in write_u64(fd, a + (_4a & 0), max_d)) : _3b in
  let _5 = write_all(fd, lb + (_4 & 0), lit_sp_anorm(lb + (_4 & 0))) in
  let _6 = (over == 0 && sconst != 0) ? (let _6a = write_all(1, lb + (_5 & 0), lit_sp_cskip(lb + (_5 & 0))) in write_u64(1, a + (_6a & 0), cget(a, 48))) : _5 in
  let _7 = (over == 0 && striv != 0) ? (let _7a = write_all(1, lb + (_6 & 0), lit_sp_tskip(lb + (_6 & 0))) in write_u64(1, a + (_7a & 0), cget(a, 56))) : _6 in
  let _8 = write_all(fd, lb + (_7 & 0), lit_sp_zlib(lb + (_7 & 0))) in
  (over != 0 ? 1 : 0) + (_8 & 0);

// ---- Autofix mode ----
effect(mmap)
fn skip_psep_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  let c = buf_byte(p, st) in
  (c == 32 || c == 9 || c == 10 || c == 13 || c == 44) ? (st + 1) : ((1 << 32) | st);

effect(mmap)
fn extract_pnames_step(st:int, i:int, p:int, plen:int, out:int, cap:int) -> int =
  let bad = (st >> 60) & 1 in
  let first = (st >> 59) & 1 in
  let pos = (st >> 24) & 16777215 in
  let w = st & 16777215 in
  (bad != 0 || pos >= plen) ? st :
  let p1 = iterate(skip_psep_step, plen - pos, pos, p) & 4294967295 in
  p1 >= plen ? ((first << 59) | (plen << 24) | w) :
  let nl = iterate(ident_len_step, plen - p1, 0, p + p1) & 4294967295 in
  nl == 0 ? (1 << 60) :
  let w1 = first == 0 ? (
    w + 2 >= cap ? (0 - 1) :
    (let _c = buf_set_byte(out, w, 44) + buf_set_byte(out, w + 1, 32) in w + 2 + (_c & 0))
  ) : w in
  (w1 < 0 || w1 + nl >= cap) ? (1 << 60) :
  let _mc = memcpy_b(out + w1, p + p1, nl) in
  let nextc = find_byte(p + p1 + nl, plen - p1 - nl, 44) in
  let npos = nextc >= 0 ? (p1 + nl + nextc) : plen in
  (npos << 24) | (w1 + nl + (_mc & 0));

effect(mmap)
fn extract_pnames(p:int, plen:int, out:int, cap:int) -> int =
  let r = iterate(extract_pnames_step, 64, (1 << 59), p, plen, out, cap) in
  ((r >> 60) & 1) != 0 ? (0 - 1) :
  let w = r & 16777215 in
  let _z = buf_set_byte(out, w, 0) in
  w + (_z & 0);

effect(mmap)
fn skip_hws_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  let c = buf_byte(p, i) in
  (c == 32 || c == 9) ? (i + 1) : ((1 << 32) | i);

effect(mmap)
fn has_import_step(st:int, i:int, buf:int, n:int, modp:int, modl:int, lb:int) -> int =
  let found = (st >> 32) & 1 in
  let pos = st & 4294967295 in
  (found != 0 || pos >= n) ? st :
  let p1 = pos + (iterate(skip_hws_step, n - pos, 0, buf + pos) & 4294967295) in
  let ok = (p1 + 7 + modl <= n && memeq_b(buf + p1, lb, 7) != 0) ? (
    let p2 = p1 + 7 + (iterate(skip_hws_step, n - p1 - 7, 0, buf + p1 + 7) & 4294967295) in
    (p2 + modl <= n && memeq_b(buf + p2, modp, modl) != 0) ? (
      let p3 = p2 + modl + (iterate(skip_hws_step, n - p2 - modl, 0, buf + p2 + modl) & 4294967295) in
      (p3 < n && buf_byte(buf, p3) == 59) ? 1 : 0
    ) : 0
  ) : 0 in
  let nl = find_byte(buf + pos, n - pos, 10) in
  ok != 0 ? (1 << 32) : (nl >= 0 ? (pos + nl + 1) : n);

effect(mmap)
fn has_import_line(a:int, buf:int, n:int, modp:int, modl:int) -> int =
  let lb = a + a_scratch() + 9400 in
  let _il = lit_import_pfx(lb) in
  ((iterate(has_import_step, 4096, 0, buf, n, modp, modl, lb + (_il & 0)) >> 32) & 1);

effect(mmap)
fn path_matches_entry(path:int, efile:int, eflen:int) -> int =
  let plen = cstrlen(path) in
  (plen == eflen && memeq_b(path, efile, eflen) != 0) ? 1 :
  (plen > eflen && buf_byte(path, plen - eflen - 1) == 47 && memeq_b(path + plen - eflen, efile, eflen) != 0) ? 1 : 0;

effect(openat, write, fsync, close, rename, unlinkat, mmap)
fn write_file_atomic_af(a:int, path:int, data:int, len:int) -> int =
  let plen = cstrlen(path) in
  plen + 16 >= 1024 ? (0 - 1) :
  let tmp = a + a_tmp_path() in
  let lb = a + a_scratch() + 9400 in
  let _c0 = memcpy_b(tmp, path, plen) in
  let sl = lit_af_suf(lb) in
  let _c1 = memcpy_b(tmp + plen, lb, sl) in
  let _z0 = buf_set_byte(tmp, plen + sl, 0) in
  let _u0 = fx_unlink(tmp + ((_c0 + _c1 + _z0) & 0)) in
  let fd = fx_open_wf(tmp + (_u0 & 0)) in
  fd < 0 ? (0 - 1) :
  let w = write_all(fd, data, len) in
  let _fs = w >= 0 ? fx_fsync(fd) : 0 in
  let _cl = fx_close(fd) in
  w < 0 ? (let _u1 = fx_unlink(tmp + ((_fs + _cl) & 0)) in (0 - 1) + (_u1 & 0)) :
  let rn = fx_rename(tmp + ((_fs + _cl) & 0), path) in
  rn < 0 ? (let _u2 = fx_unlink(tmp) in (0 - 1) + (_u2 & 0)) : 0;

effect(mmap)
fn find_stmt_semi_step(st:int, i:int, src:int, n:int) -> int =
  let done = (st >> 48) & 1 in
  let cmt = (st >> 47) & 1 in
  let pos = st & 16777215 in
  (done != 0 || pos >= n) ? st :
  let c = buf_byte(src, pos) in
  cmt != 0 ? (c == 10 ? (pos + 1) : ((1 << 47) | (pos + 1))) :
  (c == 47 && pos + 1 < n && buf_byte(src, pos + 1) == 47) ? ((1 << 47) | (pos + 2)) :
  c == 59 ? ((1 << 48) | pos) : (pos + 1);

effect(mmap)
fn mod_exists_step(st:int, i:int, a:int, modp:int, modl:int) -> int =
  st != 0 ? 1 :
  let mp = a + a_af_mods() + i * 16 in
  (rd64(mp, 8) == modl && memeq_b(rd64(mp, 0), modp, modl) != 0) ? 1 : 0;

effect(write, mmap)
fn af_handle_fn(a:int, src:int, n:int, fn_start:int, stmt_end:int, path:int, dry_run:int, sconst:int) -> int =
  let fl = a + a_flat_buf() in
  let raw_len = stmt_end + 1 - fn_start in
  let flen0 = flatten_source(src + fn_start, raw_len, fl) in
  let flen = trim_r(fl, flen0) in
  let flen2 = (flen > 0 && buf_byte(fl, flen - 1) == 59) ? trim_r(fl, flen - 1) : flen in
  let lb = a + a_scratch() + 9500 in
  (flen2 < 6 || memeq_b(fl, lb, lit_fn_pfx(lb)) == 0) ? 0 :
  let lp_r = find_byte(fl + 3, flen2 - 3, 40) in
  lp_r < 0 ? 0 :
  let lp = 3 + lp_r in
  let rp_r = find_byte(fl + lp + 1, flen2 - lp - 1, 41) in
  rp_r < 0 ? 0 :
  let rp = lp + 1 + rp_r in
  let ar_r = find_sub2(fl + rp + 1, flen2 - rp - 1, 45, 62) in
  ar_r < 0 ? 0 :
  let ar = rp + 1 + ar_r in
  let eq_r = find_body_eq(fl + ar + 2, flen2 - ar - 2) in
  eq_r < 0 ? 0 :
  let eq = ar + 2 + eq_r in
  let fn0 = 3 + trim_l(fl + 3, lp - 3) in
  let fnl = trim_r(fl + fn0, lp - fn0) in
  let p_start = fl + lp + 1 in let p_len = rp - lp - 1 in
  let r0 = ar + 2 + trim_l(fl + ar + 2, eq - ar - 2) in
  let rl = trim_r(fl + r0, eq - r0) in
  let b0 = eq + 1 + trim_l(fl + eq + 1, flen2 - eq - 1) in
  let bl = trim_r(fl + b0, flen2 - b0) in
  (fnl == 0 || rl == 0 || bl == 0) ? 0 :
  (sconst != 0 && is_const_literal_fn(a, fl + b0, bl) != 0) ? cinc(a, 112) :
  let _ac = cinc(a, 88) in
  let sig = a + a_sig_buf() in
  let _s0 = buf_set_byte(sig, 0, 40) in
  let pn = copy_nospace(p_start, p_len, sig + 1, max_sig() - 16) in
  let o1 = 1 + pn in
  let _s1 = buf_set_byte(sig, o1, 41) + buf_set_byte(sig, o1 + 1, 45) + buf_set_byte(sig, o1 + 2, 62) in
  let o2 = o1 + 3 in
  let rn = copy_nospace(fl + r0, rl, sig + o2, max_sig() - o2 - 16) in
  let o3 = o2 + rn in
  let _s2 = buf_set_byte(sig, o3, 61) in
  let o4 = o3 + 1 in
  let _bc = memcpy_b(sig + o4, fl + b0, bl) in
  let sha = a + a_scratch() + 9600 in
  let _sh = sha256_hex16(a, sig, o4 + bl, sha) in
  let hi = lookup_sha16(a, sha) in
  let ned = cget(a, 120) in
  (hi < 0 || ned >= max_af_edits()) ? ((_ac + _s0 + _s1 + _s2 + _bc + _sh) & 0) :
  let e = a + a_entries() + hi * 64 in
  path_matches_entry(path, rd64(e, 48), rd64(e, 56)) != 0 ? ((_ac + _s0 + _s1 + _s2 + _bc + _sh) & 0) :
  let pnb = a + a_pnames_buf() in
  let pnl = extract_pnames(p_start, p_len, pnb, 512) in
  pnl < 0 ? ((_ac + _s0 + _s1 + _s2 + _bc + _sh) & 0) :
  let ed = a + a_af_edits() + ned * 2240 in
  let fc = fnl < 127 ? fnl : 127 in
  let _e0 = wr64(ed, 0, fn_start) + wr64(ed, 8, stmt_end + 1) + wr64(ed, 16, hi) + wr64(ed, 24, fc) in
  let _e1 = memcpy_b(ed + 40, fl + fn0, fc) + buf_set_byte(ed + 40, fc, 0) in
  let hfn_p = rd64(e, 32) in let hfn_l = rd64(e, 40) in
  let fwd_len = (fc == hfn_l && memeq_b(fl + fn0, hfn_p, fc) != 0) ? 0 : (
    let fw = ed + 168 in
    let _f0 = memcpy_b(fw, lb, lit_fn_pfx(lb)) in
    let _f1 = memcpy_b(fw + 3, fl + fn0, fc) in
    let o_p = 3 + fc in
    let _f2 = buf_set_byte(fw, o_p, 40) in
    let _f3 = memcpy_b(fw + o_p + 1, p_start, p_len) in
    let o_m = o_p + 1 + p_len in
    let _f4 = memcpy_b(fw + o_m, lb, lit_arrow_sp(lb)) in
    let o_r = o_m + 5 in
    let _f5 = memcpy_b(fw + o_r, fl + r0, rl) in
    let o_e = o_r + rl in
    let _f6 = memcpy_b(fw + o_e, lb, lit_eq_sp(lb)) in
    let o_h = o_e + 3 in
    let _f7 = memcpy_b(fw + o_h, hfn_p, hfn_l) in
    let o_hp = o_h + hfn_l in
    let _f8 = buf_set_byte(fw, o_hp, 40) in
    let _f9 = memcpy_b(fw + o_hp + 1, pnb, pnl) in
    let o_z = o_hp + 1 + pnl in
    let _fa = buf_set_byte(fw, o_z, 41) + buf_set_byte(fw, o_z + 1, 59) + buf_set_byte(fw, o_z + 2, 0) in
    (o_z + 2) + ((_f0 + _f1 + _f2 + _f3 + _f4 + _f5 + _f6 + _f7 + _f8 + _f9 + _fa) & 0)
  ) in
  let _fl = wr64(ed, 32, fwd_len) in
  let modp = rd64(e, 16) in let modl = rd64(e, 24) in
  let nadd = cget(a, 128) in
  let _im = (has_import_line(a, src, n, modp, modl) == 0 &&
             (nadd == 0 || iterate(mod_exists_step, nadd, 0, a, modp, modl) == 0) &&
             nadd < max_af_mods()) ? (
    let mp = a + a_af_mods() + nadd * 16 in
    wr64(mp, 0, modp) + wr64(mp, 8, modl) + cset(a, 128, nadd + 1)
  ) : 0 in
  let _w0 = write_all(1, lb, dry_run != 0 ? lit_af_plan(lb) : lit_af_appl(lb)) + write_all(1, ed + 40, fc) in
  let _w1 = write_all(1, lb, lit_csha(lb)) + write_all(1, sha, 16) in
  let _w2 = write_all(1, lb, lit_sp_imp_eq(lb)) + write_all(1, modp, modl) in
  let _w3 = write_all(1, lb, lit_reuse(lb)) + write_all(1, hfn_p, hfn_l) in
  let _w4 = write_all(1, lb, lit_file_eq(lb)) + write_cstr(1, path) + write_all(1, lb, lit_nl(lb)) in
  cset(a, 120, ned + 1) + ((_ac + _s0 + _s1 + _s2 + _bc + _sh + _e0 + _e1 + _fl + _im + _w0 + _w1 + _w2 + _w3 + _w4) & 0);

effect(write, mmap)
fn af_scan_step(st:int, i:int, a:int, src:int, n:int, path:int, dry_run:int, sconst:int) -> int =
  st >= n ? st :
  let c = buf_byte(src, st) in
  (c == 47 && st + 1 < n && buf_byte(src, st + 1) == 47) ? (
    let nl = find_byte(src + st, n - st, 10) in
    nl >= 0 ? (st + nl) : n
  ) :
  (c == 32 || c == 9 || c == 13 || c == 10) ? (st + 1) :
  (st + 3 <= n && buf_byte(src, st) == 102 && buf_byte(src, st + 1) == 110 && buf_byte(src, st + 2) == 32 &&
   (st == 0 || buf_byte(src, st - 1) == 10 || buf_byte(src, st - 1) == 13 || buf_byte(src, st - 1) == 59)) ? (
    let sr = iterate(find_stmt_semi_step, n - st, st, src, n) in
    ((sr >> 48) & 1) == 0 ? n :
    let se = sr & 16777215 in
    let _h = af_handle_fn(a, src, n, st, se, path, dry_run, sconst) in
    (se + 1) + (_h & 0)
  ) : (
    let nl = find_byte(src + st, n - st, 10) in
    nl >= 0 ? (st + nl + 1) : n
  );

effect(mmap)
fn af_imp_write_step(st:int, i:int, a:int, out:int, lb:int) -> int =
  let mp = a + a_af_mods() + i * 16 in
  let modp = rd64(mp, 0) in let modl = rd64(mp, 8) in
  let _0 = memcpy_b(out + st, lb, lit_import_pfx(lb)) in
  let _1 = memcpy_b(out + st + 7, modp, modl) in
  let _2 = buf_set_byte(out, st + 7 + modl, 59) + buf_set_byte(out, st + 8 + modl, 10) in
  st + 9 + modl + ((_0 + _1 + _2) & 0);

effect(mmap)
fn af_apply_step(st:int, i:int, a:int, src:int, out:int) -> int =
  let cur = (st >> 32) & 16777215 in
  let ow = st & 16777215 in
  let ed = a + a_af_edits() + i * 2240 in
  let es = rd64(ed, 0) in let ee = rd64(ed, 8) in let fl = rd64(ed, 32) in
  let ch = es - cur in
  let _c0 = memcpy_b(out + ow, src + cur, ch) in
  let _c1 = fl > 0 ? memcpy_b(out + ow + ch, ed + 168, fl) : 0 in
  (ee << 32) | ((ow + ch + fl) + ((_c0 + _c1) & 0));

effect(openat, read, write, fsync, close, rename, unlinkat, mmap)
fn autofix_file(a:int, path:int, dry_run:int, sconst:int) -> int =
  let src = a + a_src_buf() in
  let n = read_entire_file(path, src, max_src()) in
  n < 0 ? (0 - 1) :
  let _z = cset(a, 120, 0) + cset(a, 128, 0) in
  let _sc = iterate(af_scan_step, 16384, 0, a + (_z & 0), src, n, path, dry_run, sconst) in
  let ned = cget(a + (_sc & 0), 120) in let nadd = cget(a + (_sc & 0), 128) in
  ned == 0 ? ((_z + _sc) & 0) :
  let _f = cadd(a, 96, ned) + cadd(a, 104, nadd) in
  dry_run != 0 ? ((_z + _sc + _f) & 0) :
  let out = a + a_af_out() in
  let lb = a + a_scratch() + 9700 in
  let ow0 = nadd > 0 ? iterate(af_imp_write_step, nadd, 0, a, out, lb) : 0 in
  let ar = iterate(af_apply_step, ned, ow0, a, src, out) in
  let cur = (ar >> 32) & 16777215 in
  let ow1 = ar & 16777215 in
  let rem = n - cur in
  let _cr = rem > 0 ? memcpy_b(out + ow1, src + cur, rem) : 0 in
  write_file_atomic_af(a, path, out, ow1 + rem) + ((_z + _sc + _f + _cr) & 0);

// ---- CLI arg parsing & main ----
effect(mmap)
fn parse_u64_step(st:int, i:int, p:int) -> int =
  (st >> 60) != 0 ? st :
  let c = buf_byte(p, i) in
  c == 0 ? st :
  is_digit(c) == 0 ? (1 << 60) :
  (st * 10 + (c - 48));

effect(mmap)
fn parse_u64_arg(p:int) -> int =
  let n = cstrlen(p) in
  n == 0 ? (0 - 1) :
  let r = iterate(parse_u64_step, n, 0, p) in
  ((r >> 60) & 1) != 0 ? (0 - 1) : r;

effect(mmap)
fn parse_args_step(st:int, i:int, a:int, argc:int, lb:int) -> int =
  let idx = (st >> 32) & 4294967295 in
  let fl = st & 4294967295 in
  (cget(a, 176) != 0 || idx >= argc) ? st :
  let p = cli_argv_ptr(idx) in
  eq_strict(p) != 0 ? (((idx + 1) << 32) | (fl | 1)) :
  eq_json(p) != 0 ? (((idx + 1) << 32) | (fl | 2)) :
  eq_emit_index(p) != 0 ? (((idx + 1) << 32) | (fl | 4)) :
  eq_autofix(p) != 0 ? (((idx + 1) << 32) | (fl | 8)) :
  eq_dry_run(p) != 0 ? (((idx + 1) << 32) | (fl | 16)) :
  eq_alpha_dups(p) != 0 ? (((idx + 1) << 32) | (fl | 32)) :
  eq_skip_const(p) != 0 ? (((idx + 1) << 32) | (fl | 64)) :
  eq_skip_trivial(p) != 0 ? (((idx + 1) << 32) | (fl | 128)) :
  eq_quiet(p) != 0 ? (((idx + 1) << 32) | (fl | 256)) :
  eq_max_dups(p) != 0 ? (
    idx + 1 >= argc ? (let _e = cset(a, 176, 2) in st + (_e & 0)) :
    let v = parse_u64_arg(cli_argv_ptr(idx + 1)) in
    v < 0 ? (let _e = cset(a, 176, 2) in st + (_e & 0)) :
    (let _v = cset(a, 152, v) in (((idx + 2) << 32) | (fl | 512)) + (_v & 0))
  ) :
  eq_index(p) != 0 ? (
    idx + 1 >= argc ? (let _e = cset(a, 176, 3) in st + (_e & 0)) :
    (let _ip = cset(a, 144, cli_argv_ptr(idx + 1)) in (((idx + 2) << 32) | fl) + (_ip & 0))
  ) :
  (eq_h(p) != 0 || eq_help(p) != 0) ? (let _e = cset(a, 176, 1) in st + (_e & 0)) :
  buf_byte(p, 0) == 45 ? (let _e = cset(a, 176, 4) + cset(a, 184, p) in st + (_e & 0)) :
  (let nf = cget(a, 168) in
   let _af = nf < max_files() ? (wr64(a + a_files(), nf * 8, p) + cset(a, 168, nf + 1)) : 0 in
   (((idx + 1) << 32) | fl) + (_af & 0));

effect(openat, read, write, close, mmap)
fn emit_files_step(st:int, i:int, a:int) -> int =
  st != 0 ? st :
  emit_index_file(a, rd64(a + a_files(), i * 8)) != 0 ? (i + 1) : 0;

effect(openat, read, write, fsync, close, rename, unlinkat, mmap)
fn af_files_step(st:int, i:int, a:int, dry:int, sconst:int) -> int =
  st != 0 ? st :
  autofix_file(a, rd64(a + a_files(), i * 8), dry, sconst) != 0 ? (i + 1) : 0;

effect(openat, read, write, close, mmap)
fn proc_files_step(st:int, i:int, a:int, json_mode:int) -> int =
  st != 0 ? st :
  process_file(a, rd64(a + a_files(), i * 8), json_mode) != 0 ? (i + 1) : 0;

effect(openat, read, write, fsync, close, rename, unlinkat, mmap)
fn run_main(a:int) -> int =
  let lb = a + a_scratch() + 9800 in
  let _di = lit_default_index(lb) in
  let _z0 = cset(a + (_di & 0), 144, lb) in
  let _z1 = cset(a + (_z0 & 0), 168, 0) in
  let _z2 = cset(a + (_z1 & 0), 176, 0) in
  let _z3 = sha_init_k(a + (_z2 & 0)) in
  let a0 = a + (_z3 & 0) in
  let argc = cli_argc() in
  let pr = iterate(parse_args_step, 1024, (1 << 32), a0, argc, lb) in
  let flags = pr & 4294967295 in
  let ap = a + (pr & 0) in
  let err = cget(ap, 176) in
  let mb = ap + a_scratch() + 10000 in
  err == 1 ? (write_all(1, mb, lit_usage(mb)) & 0) :
  err == 2 ? (let _w = write_all(2, mb, lit_err_bad_max_dups(mb)) in 2 + (_w & 0)) :
  err == 3 ? (let _w = write_all(2, mb, lit_err_missing_index_arg(mb)) in 2 + (_w & 0)) :
  err == 4 ? (let _w0 = write_all(2, mb, lit_err_unknown_flag(mb)) in let _w1 = write_cstr(2, cget(ap, 184) + (_w0 & 0)) in let _w2 = write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in 2 + (_w2 & 0)) :
  let nfiles = cget(ap, 168) in
  nfiles == 0 ? (let _w = write_all(2, mb, lit_err_missing_target(mb)) in 2 + (_w & 0)) :
  ((flags >> 5) & 1) != 0 ? run_alpha_mode(ap, nfiles, flags) :
  ((flags >> 2) & 1) != 0 ? (
    let _h = write_all(1, mb, lit_emit_hdr(mb)) in
    let bad = iterate(emit_files_step, nfiles, 0, ap + (_h & 0)) in
    bad == 0 ? 0 :
    (let _w0 = write_all(2, mb, lit_err_missing_target_eq(mb)) in let _w1 = write_cstr(2, rd64(ap + a_files(), (bad - 1) * 8) + (_w0 & 0)) in let _w2 = write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in 2 + (_w2 & 0))
  ) :
  let idx_p = cget(ap, 144) in
  ((flags >> 3) & 1) != 0 ? (
    load_index(ap, idx_p) != 0 ? (
      let _w0 = write_all(2, mb, lit_err_af_missing_index(mb)) in let _w1 = write_cstr(2, idx_p + (_w0 & 0)) in let _w2 = write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in 2 + (_w2 & 0)
    ) :
    let dry = (flags >> 4) & 1 in
    let sconst = (flags >> 6) & 1 in
    let bad = iterate(af_files_step, nfiles, 0, ap, dry, sconst) in
    bad != 0 ? (
      let _w0 = write_all(2, mb, lit_err_af_target(mb)) in let _w1 = write_cstr(2, rd64(ap + a_files(), (bad - 1) * 8) + (_w0 & 0)) in let _w2 = write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in 2 + (_w2 & 0)
    ) :
    let _w0a = write_all(1, mb, lit_af_pass(mb)) in
    let _w0b = write_u64(1, ap + (_w0a & 0), nfiles) in
    let _w1a = write_all(1, mb + (_w0b & 0), lit_sp_checked(mb + (_w0b & 0))) in
    let _w1b = write_u64(1, ap + (_w1a & 0), cget(ap, 88)) in
    let _w2a = write_all(1, mb + (_w1b & 0), lit_sp_fixed(mb + (_w1b & 0))) in
    let _w2b = write_u64(1, ap + (_w2a & 0), cget(ap, 96)) in
    let _w3a = write_all(1, mb + (_w2b & 0), lit_sp_imp(mb + (_w2b & 0))) in
    let _w3b = write_u64(1, ap + (_w3a & 0), cget(ap, 104)) in
    let _w4a = write_all(1, mb + (_w3b & 0), lit_sp_dry(mb + (_w3b & 0))) in
    let _w4b = write_u64(1, ap + (_w4a & 0), dry) in
    let _w5 = sconst != 0 ? (let _w5a = write_all(1, mb + (_w4b & 0), lit_sp_cskip(mb + (_w4b & 0))) in write_u64(1, ap + (_w5a & 0), cget(ap, 112))) : _w4b in
    let _w6 = write_all(1, mb + (_w5 & 0), lit_sp_zlib(mb + (_w5 & 0))) in
    _w6 & 0
  ) :
  load_index(ap, idx_p) != 0 ? (
    let _w0 = write_all(2, mb, lit_err_missing_index_eq(mb)) in let _w1 = write_cstr(2, idx_p + (_w0 & 0)) in let _w2 = write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in 2 + (_w2 & 0)
  ) :
  let jm = (flags >> 1) & 1 in
  let strict = flags & 1 in
  let _jo = jm != 0 ? write_all(1, mb, lit_j_open(mb)) : 0 in
  let bad = iterate(proc_files_step, nfiles, 0, ap + (_jo & 0), jm) in
  bad != 0 ? (
    let _ja = jm != 0 ? write_all(1, mb, lit_j_abort(mb)) : 0 in
    let _w0 = write_all(2, mb + (_ja & 0), lit_err_missing_target_eq(mb + (_ja & 0))) in
    let _w1 = write_cstr(2, rd64(ap + a_files(), (bad - 1) * 8) + (_w0 & 0)) in
    let _w2 = write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in
    2 + (_w2 & 0)
  ) :
  let ch = cget(ap, 24) in
  let hi = cget(ap, 32) in
  let ec = cget(ap, 0) in
  let failed = (strict != 0 && hi > 0) ? 1 : 0 in
  jm != 0 ? (
    let _j0a = write_all(1, mb, failed != 0 ? lit_j_close_fail(mb) : lit_j_close_pass(mb)) in
    let _j0b = write_u64(1, ap + (_j0a & 0), ch) in
    let _j1a = write_all(1, mb + (_j0b & 0), lit_j_hcnt(mb + (_j0b & 0))) in
    let _j1b = write_u64(1, ap + (_j1a & 0), hi) in
    let _j2a = write_all(1, mb + (_j1b & 0), lit_j_ient(mb + (_j1b & 0))) in
    let _j2b = write_u64(1, ap + (_j2a & 0), ec) in
    let _j3 = write_all(1, mb + (_j2b & 0), lit_j_end(mb + (_j2b & 0))) in
    failed + (_j3 & 0)
  ) :
  let fd = failed != 0 ? 2 : 1 in
  let _p0a = write_all(fd, mb, failed != 0 ? lit_fail_dup(mb) : lit_pass_chk(mb)) in
  let _p0b = write_u64(fd, ap + (_p0a & 0), ch) in
  let _p1a = write_all(fd, mb + (_p0b & 0), lit_sp_hints(mb + (_p0b & 0))) in
  let _p1b = write_u64(fd, ap + (_p1a & 0), hi) in
  let _p2a = write_all(fd, mb + (_p1b & 0), lit_sp_ient(mb + (_p1b & 0))) in
  let _p2b = write_u64(fd, ap + (_p2a & 0), ec) in
  let _p3 = write_all(fd, mb + (_p2b & 0), lit_sp_zlib(mb + (_p2b & 0))) in
  failed + (_p3 & 0);

effect(openat, read, write, fsync, close, rename, unlinkat, mmap, exit_group)
fn main(argc_in:int) -> int =
  let a = sys_mmap_rw(16777216) in
  a <= 0 ? sys_exit(2) : sys_exit(run_main(a));

