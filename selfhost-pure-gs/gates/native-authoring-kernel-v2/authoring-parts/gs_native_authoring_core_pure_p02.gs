fn cstr_eq_lit(a:int, lit:int, llen:int, scr:int) -> int =
  let al = cstr_len(a, scr) in slice_eq(a, al, lit, llen, scr);

fn parse_u32_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let p = rd64le(st, 8) in let i = rd64le(st, 16) in
   let c = ub(p, i) in
   (c == 0) ? wr64le(st, 0, 1) :
   ((is_digit(c) == 0) ? wr64le(st, 0, 2) :
    (let nv = rd64le(st, 24) * 10 + (c - 48) in
     (nv > 100000) ? wr64le(st, 0, 2) : wr64le(wr64le(st, 16, i + 1), 24, nv))));
fn parse_u32(p:int, out_p:int, scr:int) -> int =
  (ub(p, 0) == 0) ? 0 :
  (let rf = iterate(parse_u32_step, 16, wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, p), 16, 0), 24, 0)) in
   (rd64le(rf, 0) != 1) ? 0 : (let _w = wr64le(out_p, 0, rd64le(rf, 24)) in 1 + (_w & 0)));

// Output arena helpers
fn out_reset(g:int) -> int = wr64le(g, 72, 0);
fn out_putc(g:int, c:int) -> int =
  let pos = g_opos(g) in let cap = g_ocap(g) in
  (pos >= cap) ? (0 - 1) : (let _w = wr_b(g_out(g), pos, c) in wr64le(g, 72, pos + 1) + (_w & 0));
fn out_put(g:int, s:int, n:int) -> int =
  (n <= 0) ? 0 :
  (let pos = g_opos(g) in let cap = g_ocap(g) in
   (pos + n > cap) ? (0 - 1) :
   (let _c = copy_bytes(s, g_out(g) + pos, n, g_scr(g)) in
    wr64le(g, 72, pos + n) + (_c & 0)));
fn fmt_digits_step(st:int, _k:int) -> int =
  let v = rd64le(st, 0) in let r = rd64le(st, 8) in
  (v <= 0) ? st : (let _w = wr_b(rd64le(st, 16), r, 48 + (v % 10)) in wr64le(wr64le(st, 0, v / 10), 8, r + 1) + (_w & 0));
fn out_rev_step(st:int, _k:int) -> int =
  let i = rd64le(st, 24) in let r = rd64le(st, 0) in
  (i >= r) ? st : (let _w = wr_b(rd64le(st, 16), i, ub(rd64le(st, 8), r - 1 - i)) in wr64le(st, 24, i + 1) + (_w & 0));
fn out_put_i64(g:int, v:int) -> int =
  let scr = g_scr(g) in
  (v == 0) ? out_putc(g, 48) :
  (let neg = (v < 0) ? 1 : 0 in
   let _m = (neg != 0) ? out_putc(g, 45) : 0 in
   let av = (neg != 0) ? (0 - v) : v in
   let rev = scr + 128 in
   let dst = scr + 160 in
   let df = iterate(fmt_digits_step, 24, wr64le(wr64le(wr64le(scr, 0, av + (_m & 0)), 8, 0), 16, rev)) in
   let r = rd64le(df, 8) in
   let _cf = iterate(out_rev_step, r, wr64le(wr64le(wr64le(wr64le(scr, 0, r), 8, rev), 16, dst), 24, 0)) in
   out_put(g, dst + (_cf & 0), r));

// Temp arena helpers (g_tmp)
fn ta_reset(g:int) -> int = wr64le(g, 120, 0);
fn ta_putc(g:int, c:int) -> int =
  let p = g_tpos(g) in
  (p >= 65536) ? (0 - 1) : (let _w = wr_b(g_tmp(g), p, c) in wr64le(g, 120, p + 1) + (_w & 0));
fn ta_put(g:int, s:int, n:int) -> int =
  (n <= 0) ? 0 :
  (let p = g_tpos(g) in
   (p + n > 65536) ? (0 - 1) :
   (let _c = copy_bytes(s, g_tmp(g) + p, n, g_scr(g)) in
    wr64le(g, 120, p + n) + (_c & 0)));

// I/O write_all
effect(write)
fn write_all_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let off = rd64le(st, 24) in let tot = rd64le(st, 32) in
   (off >= tot) ? wr64le(st, 0, 1) :
   (let w = fx_write(rd64le(st, 8), rd64le(st, 16) + off, tot - off) in
    (w <= 0) ? wr64le(st, 0, 2) : wr64le(st, 24, off + w)));
effect(write)
fn w_all(fd:int, buf:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  (rd64le(iterate(write_all_step, 1024, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, n)), 0) == 1) ? 0 : (0 - 1);

// JSON emission helpers
fn json_esc_step(st:int, _k:int) -> int =
  let i = rd64le(st, 24) in let n = rd64le(st, 16) in
  (i >= n) ? st :
  (let g = rd64le(st, 0) in let s = rd64le(st, 8) in
   let c = ub(s, i) in
   let _e = (c == 34) ? (let _a = out_putc(g, 92) in out_putc(g, 34 + (_a & 0))) :
            (c == 92) ? (let _a = out_putc(g, 92) in out_putc(g, 92 + (_a & 0))) :
            (c == 10) ? (let _a = out_putc(g, 92) in out_putc(g, 110 + (_a & 0))) :
            (c == 13) ? (let _a = out_putc(g, 92) in out_putc(g, 114 + (_a & 0))) :
            (c == 9)  ? (let _a = out_putc(g, 92) in out_putc(g, 116 + (_a & 0))) :
            (c < 32)  ? out_putc(g, 32) :
            out_putc(g, c) in
   wr64le(st, 24, i + 1) + (_e & 0));
fn json_emit_str(g:int, s:int, n:int) -> int =
  let _q1 = out_putc(g, 34) in
  let wst = g_scr(g) + 512 in
  let _es = (n > 0) ? iterate(json_esc_step, n, wr64le(wr64le(wr64le(wr64le(wst, 0, g), 8, s), 16, n + (_q1 & 0)), 24, 0)) : 0 in
  out_putc(g + (_q1 & 0), 34 + (_es & 0));
fn json_emit_kv_str(g:int, k:int, kl:int, v:int, vl:int) -> int =
  let _a = json_emit_str(g, k, kl) in
  let _b = out_putc(g, 58 + (_a & 0)) in
  json_emit_str(g, v + (_b & 0), vl);
fn json_emit_kv_i64(g:int, k:int, kl:int, val:int) -> int =
  let _a = json_emit_str(g, k, kl) in
  let _b = out_putc(g, 58 + (_a & 0)) in
  out_put_i64(g, val + (_b & 0));

// Simple SHA-256 (FIPS 180-4)
fn rotr32(x:int, n:int) -> int =
  let ux = x & 4294967295 in
  ((ux >> n) | (ux << (32 - n))) & 4294967295;
fn sha_w_step(st:int, _k:int) -> int =
  let i = rd64le(st, 8) in
  let wp = rd64le(st, 0) in
  (i >= 64) ? st :
  (let w15 = rd32le(wp, (i - 15) * 4) & 4294967295 in
   let w2 = rd32le(wp, (i - 2) * 4) & 4294967295 in
   let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3) in
   let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10) in
   let nv = (rd32le(wp, (i - 16) * 4) + s0 + rd32le(wp, (i - 7) * 4) + s1) & 4294967295 in
   let _w = wr32le(wp, i * 4, nv) in
   wr64le(st, 8, i + 1) + (_w & 0));
fn sha_load_w_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in
  (i >= 16) ? st :
  (let v = rd32be(rd64le(st, 0), i * 4) in
   let _w = wr32le(rd64le(st, 8), i * 4, v) in
   wr64le(st, 16, i + 1) + (_w & 0));
fn sha_rnd_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in
  (i >= 64) ? st :
  (let vp = rd64le(st, 0) in let kp = rd64le(st, 8) in let wp = rd64le(st, 24) in
   let a = rd32le(vp, 0) & 4294967295 in let b = rd32le(vp, 4) & 4294967295 in
   let c = rd32le(vp, 8) & 4294967295 in let d = rd32le(vp, 12) & 4294967295 in
   let e = rd32le(vp, 16) & 4294967295 in let f = rd32le(vp, 20) & 4294967295 in
   let g = rd32le(vp, 24) & 4294967295 in let h = rd32le(vp, 28) & 4294967295 in
   let S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
   let ch = ((e & f) ^ (((e ^ 4294967295) & g))) & 4294967295 in
   let t1 = (h + S1 + ch + (rd32le(kp, i * 4) & 4294967295) + (rd32le(wp, i * 4) & 4294967295)) & 4294967295 in
   let S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
   let maj = ((a & b) ^ (a & c) ^ (b & c)) & 4294967295 in
   let t2 = (S0 + maj) & 4294967295 in
   let _w0 = wr32le(vp, 28, g) in let _w1 = wr32le(vp, 24, f) in let _w2 = wr32le(vp, 20, e) in
   let _w3 = wr32le(vp, 16, (d + t1) & 4294967295) in let _w4 = wr32le(vp, 12, c) in
   let _w5 = wr32le(vp, 8, b) in let _w6 = wr32le(vp, 4, a) in
   let _w7 = wr32le(vp, 0, (t1 + t2) & 4294967295) in
   wr64le(st, 16, i + 1) + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0));
fn sha_compress(hp:int, blk:int, kp:int, wp:int, vp:int, scr:int) -> int =
  let _lw = iterate(sha_load_w_step, 16, wr64le(wr64le(wr64le(scr, 0, blk), 8, wp), 16, 0)) in
  let _ws = iterate(sha_w_step, 48, wr64le(wr64le(scr + (_lw & 0), 0, wp), 8, 16)) in
  let _cp = copy_bytes(hp, vp, 32, scr + (_ws & 0)) in
  let _rn = iterate(sha_rnd_step, 64, wr64le(wr64le(wr64le(wr64le(scr + (_cp & 0), 0, vp), 8, kp), 16, 0), 24, wp)) in
  let _a0 = wr32le(hp, 0, (rd32le(hp, 0) + rd32le(vp, 0)) & 4294967295) in
  let _a1 = wr32le(hp, 4, (rd32le(hp, 4) + rd32le(vp, 4)) & 4294967295) in
  let _a2 = wr32le(hp, 8, (rd32le(hp, 8) + rd32le(vp, 8)) & 4294967295) in
  let _a3 = wr32le(hp, 12, (rd32le(hp, 12) + rd32le(vp, 12)) & 4294967295) in
  let _a4 = wr32le(hp, 16, (rd32le(hp, 16) + rd32le(vp, 16)) & 4294967295) in
  let _a5 = wr32le(hp, 20, (rd32le(hp, 20) + rd32le(vp, 20)) & 4294967295) in
  let _a6 = wr32le(hp, 24, (rd32le(hp, 24) + rd32le(vp, 24)) & 4294967295) in
  let _a7 = wr32le(hp, 28, (rd32le(hp, 28) + rd32le(vp, 28)) & 4294967295) in
  0 + ((_rn + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7) & 0);
fn sha_blk_step(st:int, _k:int) -> int =
  let bi = rd64le(st, 48) in let nb = rd64le(st, 56) in
  (bi >= nb) ? st :
  (let _c = sha_compress(rd64le(st, 8), rd64le(st, 0) + bi * 64, rd64le(st, 16), rd64le(st, 24), rd64le(st, 32), rd64le(st, 40)) in
   wr64le(st, 48, bi + 1) + (_c & 0));
fn hex_dig(v:int) -> int = (v < 10) ? (48 + v) : (87 + v);
fn sha_hex_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in
  (i >= 8) ? st :
  (let w = rd32le(rd64le(st, 0), i * 4) in let hp = rd64le(st, 8) in let o = i * 8 in
   let _0 = wr_b(hp, o, hex_dig((w >> 28) & 15)) in let _1 = wr_b(hp, o + 1, hex_dig((w >> 24) & 15)) in
   let _2 = wr_b(hp, o + 2, hex_dig((w >> 20) & 15)) in let _3 = wr_b(hp, o + 3, hex_dig((w >> 16) & 15)) in
   let _4 = wr_b(hp, o + 4, hex_dig((w >> 12) & 15)) in let _5 = wr_b(hp, o + 5, hex_dig((w >> 8) & 15)) in
   let _6 = wr_b(hp, o + 6, hex_dig((w >> 4) & 15)) in let _7 = wr_b(hp, o + 7, hex_dig(w & 15)) in
   wr64le(st, 16, i + 1) + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0));
fn sha256_hex(data:int, len:int, hex_out:int, sha:int, scr:int) -> int =
  let hp = sha in
  let kp = sha + 32 in
  let wp = sha + 288 in
  let vp = sha + 544 in
  let blk = sha + 576 in
  let _ki = sha_k_init(kp) in
  let _h0 = wr32le(hp, 0, 1779033703) in let _h1 = wr32le(hp, 4, 3144134277) in
  let _h2 = wr32le(hp, 8, 1013904242) in let _h3 = wr32le(hp, 12, 2773480762) in
  let _h4 = wr32le(hp, 16, 1359893119) in let _h5 = wr32le(hp, 20, 2600822924) in
  let _h6 = wr32le(hp, 24, 528734635) in let _h7 = wr32le(hp, 28, 1541459225) in
  let full_blks = len / 64 in
  let rem = len % 64 in
  let bst = scr + 1024 in
  let _bs0 = wr64le(bst, 0, data) in let _bs1 = wr64le(bst, 8, hp) in
  let _bs2 = wr64le(bst, 16, kp) in let _bs3 = wr64le(bst, 24, wp) in
  let _bs4 = wr64le(bst, 32, vp) in let _bs5 = wr64le(bst, 40, scr) in
  let _bs6 = wr64le(bst, 48, 0) in let _bs7 = wr64le(bst, 56, full_blks) in
  let _init_dep = (_ki + _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6 + _h7) & 0 in
  let _bf = (full_blks > 0) ? iterate(sha_blk_step, full_blks, bst + ((_init_dep + _bs0 + _bs1 + _bs2 + _bs3 + _bs4 + _bs5 + _bs6 + _bs7) & 0)) : 0 in
  let _mz = mem_zero(blk, 64, scr + ((_bf + _init_dep) & 0)) in
  let _cr = (rem > 0) ? copy_bytes(data + full_blks * 64, blk, rem, scr + (_mz & 0)) : 0 in
  let _pb = wr_b(blk + ((_mz + _cr) & 0), rem, 128) in
  let bits = len * 8 in
  let _ex = (rem >= 56) ?
    (let _c1 = sha_compress(hp, blk + ((_mz + _cr + _pb) & 0), kp, wp, vp, scr) in
     mem_zero(blk, 64, scr + (_c1 & 0))) : 0 in
  let _l0 = wr32be(blk + ((_mz + _cr + _pb + _ex) & 0), 56, (bits >> 32) & 4294967295) in
  let _l1 = wr32be(blk + (_l0 & 0), 60, bits & 4294967295) in
  let _cl = sha_compress(hp + _init_dep, blk + ((_l0 + _l1) & 0), kp, wp, vp, scr) in
  let _hx = iterate(sha_hex_step, 8, wr64le(wr64le(wr64le(scr + (_cl & 0), 0, hp), 8, hex_out), 16, 0)) in
  0 + (_hx & 0);


fn mask_skip_cmt_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let len = rd64le(st, 8) in
  (i >= len || ub(rd64le(st, 16), i) == 10) ? st :
  (let _w = wr_b(rd64le(st, 24), i, 32) in wr64le(st, 0, i + 1) + (_w & 0));
fn mask_skip_str_step(st:int, _k:int) -> int =
  (rd64le(st, 32) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i >= len) ? wr64le(st, 32, 1) :
   (let src = rd64le(st, 16) in let out = rd64le(st, 24) in let q = rd64le(st, 40) in
    let c = ub(src, i) in
    (c == 92 && i + 1 < len) ?
      (let _w1 = wr_b(out, i, 32) in
       let _w2 = wr_b(out, i + 1, (ub(src, i + 1) == 10) ? 10 : 32) in
       wr64le(st, 0, i + 2) + ((_w1 + _w2) & 0)) :
    (c == q) ?
      (let _w1 = wr_b(out, i, 32) in wr64le(wr64le(st, 0, i + 1), 32, 1) + (_w1 & 0)) :
      (let _w1 = wr_b(out, i, (c == 10) ? 10 : 32) in wr64le(st, 0, i + 1) + (_w1 & 0))));
fn mask_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let len = rd64le(st, 8) in
  (i >= len) ? st :
  (let src = rd64le(st, 16) in let out = rd64le(st, 24) in
   let ch = ub(src, i) in
   (ch == 47 && i + 1 < len && ub(src, i + 1) == 47) ?
     iterate(mask_skip_cmt_step, len - i, st) :
   (ch == 34 || ch == 39) ?
     (let _wq = wr_b(out, i, 32) in
      let _s0 = wr64le(wr64le(wr64le(st, 0, i + 1), 32, 0), 40, ch) in
      iterate(mask_skip_str_step, len - i, _s0 + (_wq & 0))) :
     (let _w = wr_b(out, i, ch) in wr64le(st, 0, i + 1) + (_w & 0)));
fn mask_strings_and_comments(src:int, len:int, out:int, scr:int) -> int =
  let _mf = (len > 0) ? iterate(mask_step, len, wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, len), 16, src), 24, out)) : 0 in
  wr_b(out, len, 0) + (_mf & 0);

fn trim_l_step(st:int, _k:int) -> int =
  let a = rd64le(st, 0) in let b = rd64le(st, 8) in
  (a >= b || is_ws(ub(rd64le(st, 16), a)) == 0) ? st : wr64le(st, 0, a + 1);
fn trim_r_step(st:int, _k:int) -> int =
  let a = rd64le(st, 0) in let b = rd64le(st, 8) in
  (b <= a || is_ws(ub(rd64le(st, 16), b - 1)) == 0) ? st : wr64le(st, 8, b - 1);
fn trim_span(s:int, sp_p:int, ep_p:int, scr:int) -> int =
  let a = rd64le(sp_p, 0) in let b = rd64le(ep_p, 0) in
  let n = (b > a) ? (b - a) : 0 in
  (n <= 0) ? 0 :
  (let l1 = iterate(trim_l_step, n, wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, s)) in
   let l2 = iterate(trim_r_step, n, l1) in
   let _sa = wr64le(sp_p, 0, rd64le(l2, 0)) in
   let _sb = wr64le(ep_p, 0, rd64le(l2, 8)) in
   0 + ((_sa + _sb) & 0));

fn fm_step(st:int, _k:int) -> int =
  (rd64le(st, 32) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i >= len) ? wr64le(st, 32, 2) :
   (let c = ub(rd64le(st, 16), i) in let d = rd64le(st, 24) in
    let oc = rd64le(st, 40) in let cc = rd64le(st, 48) in
    (c == oc) ? wr64le(wr64le(st, 24, d + 1), 0, i + 1) :
    (c == cc) ? ((d == 1) ? wr64le(st, 32, 1) : wr64le(wr64le(st, 24, d - 1), 0, i + 1)) :
    wr64le(st, 0, i + 1)));
fn find_matching(m:int, len:int, open_idx:int, oc:int, cc:int, scr:int) -> int =
  (open_idx >= len) ? (0 - 1) :
  (let rf = iterate(fm_step, len - open_idx, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, open_idx), 8, len), 16, m), 24, 0), 32, 0), 40, oc), 48, cc)) in
   (rd64le(rf, 32) == 1) ? rd64le(rf, 0) : (0 - 1));

fn skip_ws_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let len = rd64le(st, 8) in
  (i >= len || is_ws(ub(rd64le(st, 16), i)) == 0) ? st : wr64le(st, 0, i + 1);
fn skip_ws(s:int, len:int, pos:int, scr:int) -> int =
  (pos >= len) ? pos : rd64le(iterate(skip_ws_step, len - pos, wr64le(wr64le(wr64le(scr, 0, pos), 8, len), 16, s)), 0);

fn skip_alnum_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let len = rd64le(st, 8) in
  (i >= len || is_alnum(ub(rd64le(st, 16), i)) == 0) ? st : wr64le(st, 0, i + 1);
fn skip_alnum(s:int, len:int, pos:int, scr:int) -> int =
  (pos >= len) ? pos : rd64le(iterate(skip_alnum_step, len - pos, wr64le(wr64le(wr64le(scr, 0, pos), 8, len), 16, s)), 0);

fn skip_to_ch_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let len = rd64le(st, 8) in
  (i >= len || ub(rd64le(st, 16), i) == rd64le(st, 24)) ? st : wr64le(st, 0, i + 1);
fn skip_to_ch(s:int, len:int, pos:int, ch:int, scr:int) -> int =
  (pos >= len) ? len : rd64le(iterate(skip_to_ch_step, len - pos, wr64le(wr64le(wr64le(wr64le(scr, 0, pos), 8, len), 16, s), 24, ch)), 0);

fn find_semi0_step(st:int, _k:int) -> int =
  (rd64le(st, 32) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i >= len) ? wr64le(st, 32, 2) :
   (let c = ub(rd64le(st, 16), i) in let d = rd64le(st, 24) in
    (c == 40 || c == 91 || c == 123) ? wr64le(wr64le(st, 24, d + 1), 0, i + 1) :
    ((c == 41 || c == 93 || c == 125) && d > 0) ? wr64le(wr64le(st, 24, d - 1), 0, i + 1) :
    (c == 59 && d == 0) ? wr64le(st, 32, 1) :
    wr64le(st, 0, i + 1)));
fn find_semi0(m:int, start:int, end_p:int, scr:int) -> int =
  (start >= end_p) ? (0 - 1) :
  (let rf = iterate(find_semi0_step, end_p - start, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, start), 8, end_p), 16, m), 24, 0), 32, 0)) in
   (rd64le(rf, 32) == 1) ? rd64le(rf, 0) : (0 - 1));


fn is_bad_kw(w:int, wl:int, sp:int, scr:int) -> int =
  (slice_eq(w, wl, sp + 216, 3, scr) != 0 ||
   slice_eq(w, wl, sp + 224, 5, scr) != 0 ||
   slice_eq(w, wl, sp + 232, 6, scr) != 0 ||
   slice_eq(w, wl, sp + 240, 3, scr) != 0 ||
   slice_eq(w, wl, sp + 248, 5, scr) != 0 ||
   slice_eq(w, wl, sp + 256, 3, scr) != 0) ? 1 : 0;

fn bad_kw_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i >= len) ? st :
   (let m = rd64le(st, 16) in
    (is_alpha(ub(m, i)) == 0) ? wr64le(st, 0, i + 1) :
    (let scr = rd64le(st, 40) in
     let j = skip_alnum(m, len, i, scr + 64) in
     (is_bad_kw(m + i, j - i, rd64le(st, 32), scr + 64) != 0) ?
       wr64le(st, 24, 1) : wr64le(st, 0, j))));
fn contains_bad_stmt_kw(m:int, len:int, sp:int, scr:int) -> int =
  (len <= 0) ? 0 :
  ((rd64le(iterate(bad_kw_step, len, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, len), 16, m), 24, 0), 32, sp), 40, scr)), 24) != 0) ? 1 : 0);

fn has_fn_decl_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i + 3 >= len) ? st :
   (let s = rd64le(st, 16) in
    (i > 0 && is_alnum(ub(s, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (let sp = rd64le(st, 32) in let scr = rd64le(st, 40) + 64 in
     let kl = (starts_with(s + i, len - i, sp + 112, 2, scr) != 0 && is_ws(ub(s, i + 2)) != 0) ? 2 :
              (starts_with(s + i, len - i, sp + 120, 3, scr) != 0 && is_ws(ub(s, i + 3)) != 0) ? 3 :
              (starts_with(s + i, len - i, sp + 128, 8, scr) != 0 && is_ws(ub(s, i + 8)) != 0) ? 8 : 0 in
     (kl == 0) ? wr64le(st, 0, i + 1) :
     (let j1 = skip_ws(s, len, i + kl, scr) in
      (j1 < len && is_alpha(ub(s, j1)) != 0) ?
        (let j2 = skip_alnum(s, len, j1, scr) in
         let j3 = skip_ws(s, len, j2, scr) in
         (j3 < len && ub(s, j3) == 40) ? wr64le(st, 24, 1) : wr64le(st, 0, i + 1)) :
        wr64le(st, 0, i + 1)))));
fn has_fn_decl(s:int, len:int, sp:int, scr:int) -> int =
  (len < 4) ? 0 :
  ((rd64le(iterate(has_fn_decl_step, len, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, len), 16, s), 24, 0), 32, sp), 40, scr)), 24) != 0) ? 1 : 0);

fn is_decl_kw_at(m:int, len:int, i:int, sp:int, scr:int) -> int =
  (starts_with(m + i, len - i, sp + 144, 6, scr) != 0 && (i + 6 == len || is_alnum(ub(m, i + 6)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 168, 3, scr) != 0 && (i + 3 == len || is_alnum(ub(m, i + 3)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 152, 6, scr) != 0 && (i + 6 == len || is_alnum(ub(m, i + 6)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 160, 7, scr) != 0 && (i + 7 == len || is_alnum(ub(m, i + 7)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 128, 8, scr) != 0 && (i + 8 == len || is_alnum(ub(m, i + 8)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 120, 3, scr) != 0 && (i + 3 == len || is_alnum(ub(m, i + 3)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 112, 2, scr) != 0 && (i + 2 == len || is_alnum(ub(m, i + 2)) == 0)) ? 1 : 0;

fn has_brace_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i >= len) ? st :
   ((ub(rd64le(st, 16), i) == 123) ? wr64le(st, 24, 1) : wr64le(st, 0, i + 1)));
fn check_residual_error(g:int) -> int =
  let cur = g_cur(g) in let len = g_len(g) in let m = g_mask(g) in let scr = g_scr(g) in let sp = g_sp(g) in
  let _mk = mask_strings_and_comments(cur, len, m, scr) in
  (contains_bad_stmt_kw(m + (_mk & 0), len, sp, scr) != 0) ? 1 :
  ((len > 0 && rd64le(iterate(has_brace_step, len, wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, len), 16, m), 24, 0)), 24) != 0) ? 1 :
   ((has_fn_decl(m, len, sp, scr) == 0) ? 2 : 0));

// apply_edit: returns 1 changed, 0 no-op, -1 overflow
fn apply_edit(g:int, kid:int, start:int, end_p:int, rep:int, rep_len:int) -> int =
  let clen = g_len(g) in let cur = g_cur(g) in let nxt = g_nxt(g) in let scr = g_scr(g) in
  (start > end_p || end_p > clen) ? 0 :
  (let blen = end_p - start in
   (blen == rep_len && mem_eq(cur + start, rep, blen, scr) != 0) ? 0 :
   (let new_len = clen - blen + rep_len in
    (new_len > 65536) ? (0 - 1) :
    (let fc = g_fixc(g) in
     let _lf = (fc < 64) ?
       (let fe = g_fixes(g) + fc * 288 in
        let cb = (blen < 127) ? blen : 127 in
        let ca = (rep_len < 127) ? rep_len : 127 in
        let _f0 = wr64le(fe, 0, kid) in let _f1 = wr64le(fe, 8, start) in
        let _f2 = wr64le(fe, 16, cb) in let _f3 = wr64le(fe, 24, ca) in
        let _f4 = copy_bytes(cur + start, fe + 32, cb, scr) in
        let _f5 = wr_b(fe + 32, cb, 0) in
        let _f6 = copy_bytes(rep, fe + 160, ca, scr) in
        let _f7 = wr_b(fe + 160, ca, 0) in
        wr64le(g, 24, fc + 1) + ((_f0 + _f1 + _f2 + _f3 + _f4 + _f5 + _f6 + _f7) & 0)) : 0 in
     let _c1 = copy_bytes(cur, nxt, start, scr + (_lf & 0)) in
     let _c2 = copy_bytes(rep, nxt + start + (_c1 & 0), rep_len, scr) in
     let _c3 = copy_bytes(cur + end_p, nxt + start + rep_len + (_c2 & 0), clen - end_p, scr) in
     let _zz = wr_b(nxt, new_len, 0 + (_c3 & 0)) in
     let _s0 = wr64le(g, 0, nxt) in
     let _s1 = wr64le(g, 8, cur) in
     let _s2 = wr64le(g, 16, new_len) in
     1 + ((_zz + _s0 + _s1 + _s2) & 0))));


fn map_type_alias(t:int, tlen:int, sp:int, scr:int) -> int =
  (slice_eq(t, tlen, sp + 320, 6, scr) != 0 ||
   slice_eq(t, tlen, sp + 328, 3, scr) != 0 ||
   slice_eq(t, tlen, sp + 336, 6, scr) != 0) ? 1 :
  (slice_eq(t, tlen, sp + 344, 6, scr) != 0 ||
   slice_eq(t, tlen, sp + 352, 7, scr) != 0 ||
   slice_eq(t, tlen, sp + 360, 7, scr) != 0 ||
   slice_eq(t, tlen, sp + 368, 3, scr) != 0 ||
   slice_eq(t, tlen, sp + 376, 3, scr) != 0 ||
   slice_eq(t, tlen, sp + 384, 3, scr) != 0 ||
   slice_eq(t, tlen, sp + 392, 3, scr) != 0 ||
   slice_eq(t, tlen, sp + 400, 6, scr) != 0 ||
   slice_eq(t, tlen, sp + 408, 6, scr) != 0) ? 2 :
  (slice_eq(t, tlen, sp + 416, 7, scr) != 0 ||
   slice_eq(t, tlen, sp + 424, 7, scr) != 0) ? 3 :
  (slice_eq(t, tlen, sp + 432, 9, scr) != 0 ||
   slice_eq(t, tlen, sp + 448, 5, scr) != 0 ||
   slice_eq(t, tlen, sp + 456, 4, scr) != 0) ? 4 : 0;

// Enclosing fn param env collector
fn collect_env_inner_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let end_p = rd64le(st, 8) in let ec = rd64le(st, 24) in
  (i >= end_p || ec >= 32) ? st :
  (let m = rd64le(st, 16) in let scr = rd64le(st, 40) + 128 in
   let i1 = skip_ws(m, end_p, i, scr) in
   (i1 >= end_p) ? wr64le(st, 0, end_p) :
   (let ns = i1 in let ne = skip_alnum(m, end_p, ns, scr) in
    let i2 = skip_ws(m, end_p, ne, scr) in
    (i2 < end_p && ub(m, i2) == 58) ?
      (let ts = skip_ws(m, end_p, i2 + 1, scr) in
       let te = skip_alnum(m, end_p, ts, scr) in
       let nl = ne - ns in let tl = te - ts in
       let tid = (tl == 4 && mem_eq(m + ts, rd64le(st, 48) + 288, 4, scr) != 0) ? 1 :
                 (tl == 4 && mem_eq(m + ts, rd64le(st, 48) + 312, 4, scr) != 0) ? 2 :
                 (tl == 4 && mem_eq(m + ts, rd64le(st, 48) + 304, 4, scr) != 0) ? 3 : 4 in
       let _ad = (nl > 0 && nl < 63 && tl > 0) ?
         (let ep = rd64le(st, 32) + ec * 80 in
          let _e0 = wr64le(ep, 0, nl) in let _e1 = wr64le(ep, 8, tid) in
          let _e2 = copy_bytes(m + ns, ep + 16, nl, scr) in
          let _e3 = wr_b(ep + 16, nl, 0) in
          wr64le(st, 24, ec + 1) + ((_e0 + _e1 + _e2 + _e3) & 0)) : 0 in
       let nx = skip_to_ch(m, end_p, te, 44, scr) in
       wr64le(st, 0, (nx < end_p) ? (nx + 1) : end_p) + (_ad & 0)) :
      (let nx = skip_to_ch(m, end_p, i2, 44, scr) in
       wr64le(st, 0, (nx < end_p) ? (nx + 1) : end_p))));

fn collect_env_fn_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let tpos = rd64le(st, 8) in
  (i + 3 >= tpos) ? st :
  (let m = rd64le(st, 16) in let len = rd64le(st, 24) in
   let sp = rd64le(st, 32) in let scr = rd64le(st, 40) + 64 in
   (starts_with(m + i, len - i, sp + 112, 2, scr) != 0 &&
    is_ws(ub(m, i + 2)) != 0 && (i == 0 || is_alnum(ub(m, i - 1)) == 0)) ?
     (let j1 = skip_ws(m, len, i + 2, scr) in
      let j2 = skip_alnum(m, len, j1, scr) in
      let j3 = skip_ws(m, len, j2, scr) in
      (j3 < len && ub(m, j3) == 40) ?
        (let cp = find_matching(m, len, j3, 40, 41, scr) in
         (cp > 0 && cp < tpos) ?
           wr64le(wr64le(wr64le(st, 48, j3 + 1), 56, cp), 0, cp + 1) :
           wr64le(st, 0, i + 1)) :
        wr64le(st, 0, i + 1)) :
   wr64le(st, 0, i + 1));

fn collect_enclosing_env(g:int, tpos:int) -> int =
  let m = g_mask(g) in let len = g_len(g) in let sp = g_sp(g) in let scr = g_scr(g) in
  let fst = scr + 1024 in
  let _f0 = wr64le(fst, 0, 0) in let _f1 = wr64le(fst, 8, tpos) in
  let _f2 = wr64le(fst, 16, m) in let _f3 = wr64le(fst, 24, len) in
  let _f4 = wr64le(fst, 32, sp) in let _f5 = wr64le(fst, 40, scr) in
  let _f6 = wr64le(fst, 48, 0) in let _f7 = wr64le(fst, 56, 0) in
  let ff = (tpos > 3) ? iterate(collect_env_fn_step, tpos, fst + ((_f0 + _f1 + _f2 + _f3 + _f4 + _f5 + _f6 + _f7) & 0)) : fst in
  let ps = rd64le(ff, 48) in let pe = rd64le(ff, 56) in
  (pe <= ps) ? wr64le(g, 40, 0) :
  (let ist = scr + 1152 in
   let _i0 = wr64le(ist, 0, ps) in let _i1 = wr64le(ist, 8, pe) in
   let _i2 = wr64le(ist, 16, m) in let _i3 = wr64le(ist, 24, 0) in
   let _i4 = wr64le(ist, 32, g_env(g)) in let _i5 = wr64le(ist, 40, scr) in
   let _i6 = wr64le(ist, 48, sp) in
   let rf = iterate(collect_env_inner_step, 32, ist + ((_i0 + _i1 + _i2 + _i3 + _i4 + _i5 + _i6) & 0)) in
   wr64le(g, 40, rd64le(rf, 24)));

fn lookup_env_step(st:int, _k:int) -> int =
  (rd64le(st, 32) != 0) ? st :
  (let i = rd64le(st, 0) in let ec = rd64le(st, 8) in
   (i >= ec) ? st :
   (let ep = rd64le(st, 16) + i * 80 in
    let nl = rd64le(st, 24) in
    (rd64le(ep, 0) == nl && mem_eq(ep + 16, rd64le(st, 40), nl, rd64le(st, 48)) != 0) ?
      wr64le(st, 32, rd64le(ep, 8)) : wr64le(st, 0, i + 1)));
fn lookup_env_type(g:int, name:int, nlen:int) -> int =
  let ec = g_envc(g) in
  (ec <= 0) ? 0 :
  (let st = g_scr(g) + 1280 in
   let _0 = wr64le(st, 0, 0) in let _1 = wr64le(st, 8, ec) in
   let _2 = wr64le(st, 16, g_env(g)) in let _3 = wr64le(st, 24, nlen) in
   let _4 = wr64le(st, 32, 0) in let _5 = wr64le(st, 40, name) in
   let _6 = wr64le(st, 48, g_scr(g)) in
   rd64le(iterate(lookup_env_step, ec, st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0)), 32));


// Rule 0d: collapse empty semicolons ;; -> ;
fn r_collapse_semi_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in
    (ub(m, i) == 59) ?
      (let j = skip_ws(m, len, i + 1, g_scr(g)) in
       (j < len && ub(m, j) == 59) ?
         wr64le(st, 16, apply_edit(g, 5, i, j + 1, g_sp(g) + 536, 1)) :
         wr64le(st, 0, i + 1)) :
      wr64le(st, 0, i + 1)));
fn r_collapse_semi(g:int) -> int =
  let len = g_len(g) in (len <= 1) ? 0 :
  rd64le(iterate(r_collapse_semi_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 0e: ident[a..b] -> text_slice(ident, a, b)
fn find_dotdot_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let p = rd64le(st, 0) in let lim = rd64le(st, 8) in
   (p + 1 >= lim) ? st :
   (let m = rd64le(st, 16) in
    (ub(m, p) == 46 && ub(m, p + 1) == 46) ? wr64le(st, 24, 1) : wr64le(st, 0, p + 1)));
fn r_slice_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let scr = g_scr(g) in
    (is_alpha(ub(m, i)) == 0 || (i > 0 && is_alnum(ub(m, i - 1)) != 0)) ? wr64le(st, 0, i + 1) :
    (let id_e = skip_alnum(m, len, i, scr) in
     let j = skip_ws(m, len, id_e, scr) in
     (j < len && ub(m, j) == 91) ?
       (let cb = find_matching(m, len, j, 91, 93, scr) in
        (cb > 0 && cb > j + 2) ?
          (let df = iterate(find_dotdot_step, cb - (j + 1), wr64le(wr64le(wr64le(wr64le(scr + 64, 0, j + 1), 8, cb), 16, m), 24, 0)) in
           (rd64le(df, 24) != 0) ?
             (let p = rd64le(df, 0) in let cur = g_cur(g) in
              let _a0 = wr64le(scr + 128, 0, j + 1) in let _a1 = wr64le(scr + 136, 0, p) in
              let _b0 = wr64le(scr + 144, 0, p + 2) in let _b1 = wr64le(scr + 152, 0, cb) in
              let _ta = trim_span(cur, scr + 128, scr + 136, scr + ((_a0 + _a1 + _b0 + _b1) & 0)) in
              let _tb = trim_span(cur, scr + 144, scr + 152, scr + (_ta & 0)) in
              let _td = (_a0 + _a1 + _b0 + _b1 + _ta + _tb) & 0 in let as = rd64le(scr + 128 + _td, 0) in let ae = rd64le(scr + 136 + _td, 0) in
              let bs = rd64le(scr + 144 + _td, 0) in let be = rd64le(scr + 152 + _td, 0) in
              (as < ae && bs < be) ?
                (let sp = g_sp(g) in
                 let _t0 = ta_reset(g) in
                 let _t1 = ta_put(g, sp + 512, 11) in
                 let _t2 = ta_put(g, cur + i, id_e - i) in
                 let _t3 = ta_put(g, sp + 528, 2) in
                 let _t4 = ta_put(g, cur + as, ae - as) in
                 let _t5 = ta_put(g, sp + 528, 2) in
                 let _t6 = ta_put(g, cur + bs, be - bs) in
                 let _t7 = ta_putc(g, 41) in
                 wr64le(st, 16, apply_edit(g, 6, i, cb + 1, g_tmp(g) + ((_a0 + _a1 + _b0 + _b1 + _ta + _tb + _t0 + _t1 + _t2 + _t3 + _t4 + _t5 + _t6 + _t7) & 0), g_tpos(g)))) :
                wr64le(st, 0, id_e)) :
             wr64le(st, 0, id_e)) :
          wr64le(st, 0, id_e)) :
       wr64le(st, 0, id_e))));
fn r_slice(g:int) -> int =
  let len = g_len(g) in (len <= 3) ? 0 :
  rd64le(iterate(r_slice_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 1a: visibility prefix stripping
fn r_vis_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in
    (i > 0 && ub(m, i - 1) != 59 && is_ws(ub(m, i - 1)) == 0) ? wr64le(st, 0, i + 1) :
    (let vl = (starts_with(m + i, len - i, sp + 144, 6, scr) != 0 && i + 6 < len && is_ws(ub(m, i + 6)) != 0) ? 6 :
              (starts_with(m + i, len - i, sp + 152, 6, scr) != 0 && i + 6 < len && is_ws(ub(m, i + 6)) != 0) ? 6 :
              (starts_with(m + i, len - i, sp + 160, 7, scr) != 0 && i + 7 < len && is_ws(ub(m, i + 7)) != 0) ? 7 :
              (starts_with(m + i, len - i, sp + 168, 3, scr) != 0 && i + 3 < len && is_ws(ub(m, i + 3)) != 0) ? 3 : 0 in
     (vl == 0) ? wr64le(st, 0, i + 1) :
     (let j = skip_ws(m, len, i + vl, scr) in
      ((starts_with(m + j, len - j, sp + 112, 2, scr) != 0 && is_ws(ub(m, j + 2)) != 0) ||
       (starts_with(m + j, len - j, sp + 128, 8, scr) != 0 && is_ws(ub(m, j + 8)) != 0) ||
       (starts_with(m + j, len - j, sp + 120, 3, scr) != 0 && is_ws(ub(m, j + 3)) != 0)) ?
         wr64le(st, 16, apply_edit(g, 7, i, j, sp + 2000, 0)) :
         wr64le(st, 0, i + 1)))));
fn r_vis(g:int) -> int =
  let len = g_len(g) in (len <= 4) ? 0 :
  rd64le(iterate(r_vis_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 1: function|def -> fn
fn r_kw_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in
    (i > 0 && is_alnum(ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (let kl = (starts_with(m + i, len - i, sp + 128, 8, scr) != 0 && i + 8 < len && is_ws(ub(m, i + 8)) != 0) ? 8 :
              (starts_with(m + i, len - i, sp + 120, 3, scr) != 0 && i + 3 < len && is_ws(ub(m, i + 3)) != 0) ? 3 : 0 in
     (kl == 0) ? wr64le(st, 0, i + 1) :
     (let j1 = skip_ws(m, len, i + kl, scr) in
      (j1 < len && is_alpha(ub(m, j1)) != 0) ?
        (let j2 = skip_alnum(m, len, j1, scr) in
         let j3 = skip_ws(m, len, j2, scr) in
         (j3 < len && ub(m, j3) == 40) ?
           wr64le(st, 16, apply_edit(g, 8, i, i + kl, sp + 112, 2)) :
           wr64le(st, 0, i + 1)) :
        wr64le(st, 0, i + 1)))));
fn r_kw(g:int) -> int =
  let len = g_len(g) in (len <= 4) ? 0 :
  rd64le(iterate(r_kw_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 2: === / !== -> == / !=
fn r_op_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 3 > len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in
    (ub(m, i) == 61 && ub(m, i + 1) == 61 && ub(m, i + 2) == 61) ?
      wr64le(st, 16, apply_edit(g, 9, i, i + 3, sp + 552, 2)) :
    (ub(m, i) == 33 && ub(m, i + 1) == 61 && ub(m, i + 2) == 61) ?
      wr64le(st, 16, apply_edit(g, 9, i, i + 3, sp + 560, 2)) :
      wr64le(st, 0, i + 1)));
fn r_op(g:int) -> int =
  let len = g_len(g) in (len < 3) ? 0 :
  rd64le(iterate(r_op_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 2b: and / or / not -> && / || / !
fn r_bool_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in
    (i > 0 && is_alnum(ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (starts_with(m + i, len - i, sp + 264, 3, scr) != 0 && i > 0 && is_ws(ub(m, i - 1)) != 0 && i + 3 < len && is_ws(ub(m, i + 3)) != 0) ?
      wr64le(st, 16, apply_edit(g, 10, i, i + 3, sp + 568, 2)) :
    (starts_with(m + i, len - i, sp + 272, 2, scr) != 0 && i > 0 && is_ws(ub(m, i - 1)) != 0 && i + 2 < len && is_ws(ub(m, i + 2)) != 0) ?
      wr64le(st, 16, apply_edit(g, 10, i, i + 2, sp + 576, 2)) :
    (starts_with(m + i, len - i, sp + 280, 3, scr) != 0 && i + 3 < len && (is_ws(ub(m, i + 3)) != 0 || ub(m, i + 3) == 40)) ?
      wr64le(st, 16, apply_edit(g, 10, i, i + 3, sp + 584, 1)) :
      wr64le(st, 0, i + 1)));
fn r_bool(g:int) -> int =
  let len = g_len(g) in (len < 3) ? 0 :
  rd64le(iterate(r_bool_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 3: TYPE_ALIASES after ':' or '->'
fn r_type_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in
    let skip_n = (ub(m, i) == 58) ? 1 : ((ub(m, i) == 45 && i + 1 < len && ub(m, i + 1) == 62) ? 2 : 0) in
    (skip_n == 0) ? wr64le(st, 0, i + 1) :
    (let ts = skip_ws(m, len, i + skip_n, scr) in
     let te = skip_alnum(m, len, ts, scr) in
     (te > ts) ?
       (let tid = map_type_alias(m + ts, te - ts, sp, scr) in
        (tid != 0) ?
          (let rp = (tid == 1) ? (sp + 288) :
                    (tid == 2) ? (sp + 296) :
                    (tid == 3) ? (sp + 304) : (sp + 312) in
           let rl = (tid == 2) ? 3 : 4 in
           wr64le(st, 16, apply_edit(g, 11, ts, te, rp, rl))) :
          wr64le(st, 0, i + 1)) :
       wr64le(st, 0, i + 1))));
fn r_type(g:int) -> int =
  let len = g_len(g) in (len < 3) ? 0 :
  rd64le(iterate(r_type_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 4: fn name(...) ... => -> =
fn find_arrow_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let p = rd64le(st, 0) in let len = rd64le(st, 8) in
   (p + 1 >= len) ? st :
   (let m = rd64le(st, 16) in let c = ub(m, p) in
    (c == 61 && ub(m, p + 1) == 62) ? wr64le(st, 24, 1) :
    (c == 61 || c == 59 || c == 123) ? wr64le(st, 24, 2) :
    (c == 45 && ub(m, p + 1) == 62) ? wr64le(st, 0, p + 2) :
    wr64le(st, 0, p + 1)));
fn r_arrow_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 4 >= len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in
    (starts_with(m + i, len - i, sp + 112, 2, scr) != 0 &&
     is_ws(ub(m, i + 2)) != 0 && (i == 0 || is_alnum(ub(m, i - 1)) == 0)) ?
      (let j1 = skip_ws(m, len, i + 2, scr) in
       let j2 = skip_alnum(m, len, j1, scr) in
       let j3 = skip_ws(m, len, j2, scr) in
       (j3 < len && ub(m, j3) == 40) ?
         (let cp = find_matching(m, len, j3, 40, 41, scr) in
          (cp > 0) ?
            (let af = iterate(find_arrow_step, len - (cp + 1), wr64le(wr64le(wr64le(wr64le(scr + 64, 0, cp + 1), 8, len), 16, m), 24, 0)) in
             (rd64le(af, 24) == 1) ?
               (let p = rd64le(af, 0) in
                wr64le(st, 16, apply_edit(g, 12, p, p + 2, sp + 544, 1))) :
               wr64le(st, 0, i + 1)) :
            wr64le(st, 0, i + 1)) :
         wr64le(st, 0, i + 1)) :
      wr64le(st, 0, i + 1)));
fn r_arrow(g:int) -> int =
  let len = g_len(g) in (len < 6) ? 0 :
  rd64le(iterate(r_arrow_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 5: remove `return` immediately after `=`
fn r_rm_ret_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in
    (ub(m, i) == 61 &&
     (i == 0 || (ub(m, i - 1) != 61 && ub(m, i - 1) != 33 && ub(m, i - 1) != 60 && ub(m, i - 1) != 62)) &&
     (i + 1 >= len || (ub(m, i + 1) != 61 && ub(m, i + 1) != 62))) ?
      (let j = skip_ws(m, len, i + 1, scr) in
       (starts_with(m + j, len - j, sp + 192, 6, scr) != 0 && j + 6 < len && is_ws(ub(m, j + 6)) != 0) ?
         (let re = skip_ws(m, len, j + 6, scr) in
          wr64le(st, 16, apply_edit(g, 13, j, re, sp + 2000, 0))) :
         wr64le(st, 0, i + 1)) :
      wr64le(st, 0, i + 1)));
fn r_rm_ret(g:int) -> int =
  let len = g_len(g) in (len < 8) ? 0 :
  rd64le(iterate(r_rm_ret_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 6a: brace-delimited if (c) { return t; } else { return e; }
fn strip_ret_semi(g:int, sp_p:int, ep_p:int) -> int =
  let cur = g_cur(g) in let scr = g_scr(g) in let sp = g_sp(g) in
  let _t0 = trim_span(cur, sp_p, ep_p, scr) in
  let s = rd64le(sp_p, 0) in let e0 = rd64le(ep_p, 0) in
  let e = (e0 > s && ub(cur, e0 - 1) == 59) ? (e0 - 1) : e0 in
  let _we = wr64le(ep_p, 0, e + (_t0 & 0)) in
  let _t1 = trim_span(cur, sp_p, ep_p, scr + (_we & 0)) in
  let s1 = rd64le(sp_p, 0) in let e1 = rd64le(ep_p, 0) in
  (starts_with(cur + s1, e1 - s1, sp + 192, 6, scr) != 0 && s1 + 6 < e1 && is_ws(ub(cur, s1 + 6)) != 0) ?
    (let _ws = wr64le(sp_p, 0, s1 + 6 + (_t1 & 0)) in trim_span(cur, sp_p, ep_p, scr + (_ws & 0))) : (0 + (_t1 & 0));

fn r_brace_if_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 6 >= len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in let cur = g_cur(g) in
    (i > 0 && is_alnum(ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (starts_with(m + i, len - i, sp + 176, 2, scr) == 0 || is_alnum(ub(m, i + 2)) != 0) ? wr64le(st, 0, i + 1) :
    (let j1 = skip_ws(m, len, i + 2, scr) in
     (j1 >= len || ub(m, j1) != 40) ? wr64le(st, 0, i + 1) :
     (let cp = find_matching(m, len, j1, 40, 41, scr) in
      (cp < 0) ? wr64le(st, 0, i + 1) :
      (let ob = skip_ws(m, len, cp + 1, scr) in
       (ob >= len || ub(m, ob) != 123) ? wr64le(st, 0, i + 1) :
       (let cb = find_matching(m, len, ob, 123, 125, scr) in
        (cb < 0) ? wr64le(st, 0, i + 1) :
        (let el = skip_ws(m, len, cb + 1, scr) in
         (starts_with(m + el, len - el, sp + 184, 4, scr) == 0 || is_alnum(ub(m, el + 4)) != 0) ? wr64le(st, 0, i + 1) :
         (let ob2 = skip_ws(m, len, el + 4, scr) in
          (ob2 >= len || ub(m, ob2) != 123) ? wr64le(st, 0, i + 1) :
          (let cb2 = find_matching(m, len, ob2, 123, 125, scr) in
           (cb2 < 0) ? wr64le(st, 0, i + 1) :
           (let ps = scr + 256 in
            let _c0 = wr64le(ps, 0, j1 + 1) in let _c1 = wr64le(ps, 8, cp) in
            let _t0 = wr64le(ps, 16, ob + 1) in let _t1 = wr64le(ps, 24, cb) in
            let _e0 = wr64le(ps, 32, ob2 + 1) in let _e1 = wr64le(ps, 40, cb2) in
            let _tc = trim_span(cur, ps, ps + 8, scr + ((_c0 + _c1 + _t0 + _t1 + _e0 + _e1) & 0)) in
            let _tt = strip_ret_semi(g + (_tc & 0), ps + 16, ps + 24) in
            let _te = strip_ret_semi(g + (_tt & 0), ps + 32, ps + 40) in
            let _td = (_tc + _tt + _te) & 0 in let cs = rd64le(ps + _td, 0) in let ce = rd64le(ps + _td, 8) in
            let ts = rd64le(ps + _td, 16) in let te = rd64le(ps + _td, 24) in
            let es = rd64le(ps + _td, 32) in let ee = rd64le(ps + _td, 40) in
            (cs < ce && ts < te && es < ee) ?
              (let _o0 = ta_reset(g) in
               let _o1 = ta_put(g, sp + 608, 2) in
               let _o2 = ta_put(g, cur + cs, ce - cs) in
               let _o3 = ta_put(g, sp + 624, 5) in
               let _o4 = ta_put(g, cur + ts, te - ts) in
               let _o5 = ta_put(g, sp + 632, 5) in
               let _o6 = ta_put(g, cur + es, ee - es) in
               let _o7 = ta_put(g, sp + 616, 2) in
               wr64le(st, 16, apply_edit(g, 14, i, cb2 + 1, g_tmp(g) + ((_tc + _tt + _te + _o0 + _o1 + _o2 + _o3 + _o4 + _o5 + _o6 + _o7) & 0), g_tpos(g)))) :
              wr64le(st, 0, i + 1)))))))))));
fn r_brace_if(g:int) -> int =
  let len = g_len(g) in (len < 10) ? 0 :
  rd64le(iterate(r_brace_if_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 5b: pure guard block { if (c) return e; const/let x = v; return final; }
fn parse_guard_step(st:int, _k:int) -> int =
  (rd64le(st, 48) != 0) ? st :
  (let i = rd64le(st, 0) in let raw_e = rd64le(st, 8) in
   let g = rd64le(st, 16) in let m = g_mask(g) in let cur = g_cur(g) in
   let scr = g_scr(g) in let sp = g_sp(g) in
   let i1 = skip_ws(m, raw_e, i, scr) in
   (i1 >= raw_e) ? wr64le(st, 48, 2) :
   (starts_with(m + i1, raw_e - i1, sp + 176, 2, scr) != 0 && (i1 + 2 >= raw_e || is_alnum(ub(m, i1 + 2)) == 0)) ?
     (let j = skip_ws(m, raw_e, i1 + 2, scr) in
      (j >= raw_e || ub(m, j) != 40) ? wr64le(st, 48, 3) :
      (let cp = find_matching(m, raw_e, j, 40, 41, scr) in
       (cp < 0) ? wr64le(st, 48, 3) :
       (let k = skip_ws(m, raw_e, cp + 1, scr) in
        let is_b = (k < raw_e && ub(m, k) == 123) ? 1 : 0 in
        let cb = (is_b != 0) ? find_matching(m, raw_e, k, 123, 125, scr) : find_semi0(m, k, raw_e, scr) in
        (cb < 0) ? wr64le(st, 48, 3) :
        (let ps = scr + 320 in
         let _a0 = wr64le(ps, 0, j + 1) in let _a1 = wr64le(ps, 8, cp) in
         let _b0 = wr64le(ps, 16, (is_b != 0) ? (k + 1) : k) in let _b1 = wr64le(ps, 24, cb) in
         let _tc = trim_span(cur, ps, ps + 8, scr + ((_a0 + _a1 + _b0 + _b1) & 0)) in
         let _tb = strip_ret_semi(g, ps + 16, ps + 24) in
         let nx0 = cb + 1 in
         let nx = (is_b != 0) ? skip_ws(m, raw_e, nx0, scr) : nx0 in
         let pk = skip_ws(m, raw_e, nx, scr) in
         (starts_with(m + pk, raw_e - pk, sp + 184, 4, scr) != 0 && (pk + 4 >= raw_e || is_alnum(ub(m, pk + 4)) == 0)) ? wr64le(st, 48, 3) :
         (let ns = rd64le(st, 24) in
          (ns >= 16) ? wr64le(st, 48, 3) :
          (let eptr = rd64le(st, 32) + ns * 40 in
           let _w0 = wr64le(eptr, 0, 1 + ((_tc + _tb) & 0)) in
           let _w1 = wr64le(eptr, 8, rd64le(ps + ((_tc + _tb) & 0), 0)) in let _w2 = wr64le(eptr, 16, rd64le(ps + ((_tc + _tb) & 0), 8)) in
           let _w3 = wr64le(eptr, 24, rd64le(ps + ((_tc + _tb) & 0), 16)) in let _w4 = wr64le(eptr, 32, rd64le(ps + ((_tc + _tb) & 0), 24)) in
           wr64le(wr64le(st, 24, ns + 1), 0, nx) + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))))))) :
   (let semi = find_semi0(m, i1, raw_e, scr) in
    let end_s = (semi < 0) ? raw_e : semi in
    let ps = scr + 320 in
    let _p0 = wr64le(ps, 0, i1) in let _p1 = wr64le(ps, 8, end_s) in
    let _tp = trim_span(cur, ps, ps + 8, scr + ((_p0 + _p1) & 0)) in
    let s0 = rd64le(ps + (_tp & 0), 0) in let e0 = rd64le(ps + (_tp & 0), 8) in
    let nx = (semi < 0) ? raw_e : (semi + 1) in
    (s0 >= e0) ? wr64le(st, 0, nx + (_tp & 0)) :
    (starts_with(cur + s0, e0 - s0, sp + 192, 6, scr) != 0 && s0 + 6 < e0 && is_ws(ub(cur, s0 + 6)) != 0) ?
      (let _f0 = wr64le(ps, 0, s0 + 6) in let _tf = trim_span(cur, ps, ps + 8, scr + (_f0 & 0)) in
       let _s1 = wr64le(st, 40, rd64le(ps + (_tf & 0), 0)) in let _s2 = wr64le(st, 56, rd64le(ps + (_tf & 0), 8)) in
       wr64le(wr64le(st, 0, nx), 48, 1) + ((_tf + _s1 + _s2) & 0)) :
    (let bl = (starts_with(cur + s0, e0 - s0, sp + 208, 5, scr) != 0 && is_ws(ub(cur, s0 + 5)) != 0) ? 5 :
              (starts_with(cur + s0, e0 - s0, sp + 200, 3, scr) != 0 && is_ws(ub(cur, s0 + 3)) != 0) ? 3 : 0 in
     (bl == 0) ? wr64le(st, 48, 3) :
     (let ns0 = skip_ws(cur, e0, s0 + bl, scr) in
      (ns0 >= e0 || is_alpha(ub(cur, ns0)) == 0) ? wr64le(st, 48, 3) :
      (let ne0 = skip_alnum(cur, e0, ns0, scr) in
       let eq0 = skip_to_ch(cur, e0, ne0, 61, scr) in
       (eq0 >= e0 || ub(cur, eq0) != 61 || (eq0 + 1 < e0 && ub(cur, eq0 + 1) == 61)) ? wr64le(st, 48, 3) :
       (let _v0 = wr64le(ps, 0, eq0 + 1) in let _v1 = wr64le(ps, 8, e0) in
        let _tv = trim_span(cur, ps, ps + 8, scr + ((_v0 + _v1) & 0)) in
        let nst = rd64le(st, 24) in
        (nst >= 16) ? wr64le(st, 48, 3) :
        (let eptr = rd64le(st, 32) + nst * 40 in
         let _w0 = wr64le(eptr, 0, 0 + (_tv & 0)) in
         let _w1 = wr64le(eptr, 8, ns0) in let _w2 = wr64le(eptr, 16, ne0) in
         let _w3 = wr64le(eptr, 24, rd64le(ps + (_tv & 0), 0)) in let _w4 = wr64le(eptr, 32, rd64le(ps + (_tv & 0), 8)) in
         wr64le(wr64le(st, 24, nst + 1), 0, nx) + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))))))));

fn emit_guard_step(st:int, i:int) -> int =
  let ns = rd64le(st, 0) in (i >= ns) ? st :
  (let g = rd64le(st, 8) in let cur = g_cur(g) in let sp = g_sp(g) in
   let ep = rd64le(st, 16) + i * 40 in let k = rd64le(ep, 0) in
   let a_s = rd64le(ep, 8) in let a_e = rd64le(ep, 16) in
   let b_s = rd64le(ep, 24) in let b_e = rd64le(ep, 32) in
   (k == 1) ?
     (let _0 = ta_put(g, sp + 608, 1) in
      let _1 = ta_put(g, cur + a_s, a_e - a_s) in
      let _2 = ta_put(g, sp + 624, 5) in
      let _3 = ta_put(g, cur + b_s, b_e - b_s) in
      let _4 = ta_put(g, sp + 632, 5) in
      wr64le(st, 24, rd64le(st, 24) + 1) + ((_0 + _1 + _2 + _3 + _4) & 0)) :
     (let _0 = ta_put(g, sp + 640, 4) in
      let _1 = ta_put(g, cur + a_s, a_e - a_s) in
      let _2 = ta_put(g, sp + 648, 3) in
      let _3 = ta_put(g, cur + b_s, b_e - b_s) in
      let _4 = ta_put(g, sp + 656, 4) in
      st + ((_0 + _1 + _2 + _3 + _4) & 0)));
fn emit_close_parens_step(st:int, i:int) -> int =
  (i >= rd64le(st, 0)) ? st : (let _w = ta_putc(rd64le(st, 8), 41) in st + (_w & 0));

fn try_pure_guard_block(g:int, ob:int, cb:int, has_eq:int) -> int =
  let m = g_mask(g) in let cur = g_cur(g) in let sp = g_sp(g) in let scr = g_scr(g) in
  (contains_bad_stmt_kw(m + ob + 1, cb - (ob + 1), sp, scr) != 0) ? 0 :
  (let steps = scr + 2048 in
   let st = scr + 1792 in
   let _0 = wr64le(st, 0, ob + 1) in let _1 = wr64le(st, 8, cb) in
   let _2 = wr64le(st, 16, g) in let _3 = wr64le(st, 24, 0) in
   let _4 = wr64le(st, 32, steps) in let _5 = wr64le(st, 40, 0) in
   let _6 = wr64le(st, 48, 0) in let _7 = wr64le(st, 56, 0) in
   let rf = iterate(parse_guard_step, 16, st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0)) in
   (rd64le(rf, 48) != 1) ? 0 :
   (let ns = rd64le(rf, 24) in let fs = rd64le(rf, 40) in let fe = rd64le(rf, 56) in
    let _t0 = ta_reset(g) in
    let _eq = (has_eq == 0) ? ta_put(g, sp + 648, 3) : 0 in
    let es = scr + 1920 in
    let _e0 = wr64le(es, 0, ns) in let _e1 = wr64le(es, 8, g) in
    let _e2 = wr64le(es, 16, steps) in let _e3 = wr64le(es, 24, 0) in
    let ef = (ns > 0) ? iterate(emit_guard_step, ns, es + ((_t0 + _eq + _e0 + _e1 + _e2 + _e3) & 0)) : es in
    let opens = rd64le(ef, 24) in
    let _tf = ta_put(g, cur + fs, fe - fs) in
    let _cp = (opens > 0) ? iterate(emit_close_parens_step, opens, wr64le(wr64le(es, 0, opens), 8, g + (_tf & 0))) : (0 + (_tf & 0)) in
    let _sm = (has_eq == 0) ? ta_putc(g, 59 + (_cp & 0)) : (0 + (_cp & 0)) in
    apply_edit(g, 15, (has_eq == 0 && ob > 0 && is_ws(ub(cur, ob - 1)) != 0) ? (ob - 1) : ob, cb + 1, g_tmp(g) + (_sm & 0), g_tpos(g))));

fn r_pure_block_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 4 >= len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in
    (starts_with(m + i, len - i, sp + 112, 2, scr) != 0 &&
     is_ws(ub(m, i + 2)) != 0 && (i == 0 || is_alnum(ub(m, i - 1)) == 0)) ?
      (let ob = skip_to_ch(m, len, i + 2, 123, scr) in
       let sm = skip_to_ch(m, len, i + 2, 59, scr) in
       (ob < len && ob < sm) ?
         (let cb = find_matching(m, len, ob, 123, 125, scr) in
          (cb > ob) ?
            (let eqp = skip_to_ch(m, ob, i + 2, 61, scr) in
             let has_eq = (eqp < ob) ? 1 : 0 in
             let rc = try_pure_guard_block(g, ob, cb, has_eq) in
             (rc != 0) ? wr64le(st, 16, rc) : wr64le(st, 0, i + 1)) :
            wr64le(st, 0, i + 1)) :
         wr64le(st, 0, i + 1)) :
      wr64le(st, 0, i + 1)));
fn r_pure_block(g:int) -> int =
  let len = g_len(g) in (len < 10) ? 0 :
  rd64le(iterate(r_pure_block_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 6: single-expression if (c) t else e
fn find_else_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let p = rd64le(st, 0) in let len = rd64le(st, 8) in
   (p + 4 > len) ? st :
   (let m = rd64le(st, 16) in
    (ub(m, p) == 59) ? wr64le(st, 24, 2) :
    (starts_with(m + p, len - p, rd64le(st, 32) + 184, 4, rd64le(st, 40)) != 0 &&
     is_alnum(ub(m, p - 1)) == 0 && (p + 4 >= len || is_alnum(ub(m, p + 4)) == 0)) ?
      wr64le(st, 24, 1) : wr64le(st, 0, p + 1)));
fn r_if_ternary_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 4 >= len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in let cur = g_cur(g) in
    (i > 0 && is_alnum(ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (starts_with(m + i, len - i, sp + 176, 2, scr) == 0 || is_alnum(ub(m, i + 2)) != 0) ? wr64le(st, 0, i + 1) :
    (let j = skip_ws(m, len, i + 2, scr) in
     (j >= len || ub(m, j) != 40) ? wr64le(st, 0, i + 1) :
     (let cp = find_matching(m, len, j, 40, 41, scr) in
      (cp < 0) ? wr64le(st, 0, i + 1) :
      (let ef = iterate(find_else_step, len - (cp + 1), wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 64, 0, cp + 1), 8, len), 16, m), 24, 0), 32, sp), 40, scr)) in
       (rd64le(ef, 24) != 1) ? wr64le(st, 0, i + 1) :
       (let el = rd64le(ef, 0) in
        let semi = skip_to_ch(m, len, el + 4, 59, scr) in
        let ps = scr + 192 in
        let _t0 = wr64le(ps, 0, cp + 1) in let _t1 = wr64le(ps, 8, el) in
        let _e0 = wr64le(ps, 16, el + 4) in let _e1 = wr64le(ps, 24, semi) in
        let _tt = trim_span(cur, ps, ps + 8, scr + ((_t0 + _t1 + _e0 + _e1) & 0)) in
        let _te = trim_span(cur, ps + 16, ps + 24, scr + (_tt & 0)) in
        let _td = (_tt + _te) & 0 in let ts = rd64le(ps + _td, 0) in let te = rd64le(ps + _td, 8) in
        let es = rd64le(ps + _td, 16) in let ee = rd64le(ps + _td, 24) in
        (ts < te && es < ee && skip_to_ch(m, te, ts, 123, scr) >= te && skip_to_ch(m, ee, es, 123, scr) >= ee) ?
          (let _o0 = ta_reset(g) in
           let _o1 = ta_put(g, cur + j, cp + 1 - j) in
           let _o2 = ta_put(g, sp + 592, 3) in
           let _o3 = ta_put(g, cur + ts, te - ts) in
           let _o4 = ta_put(g, sp + 600, 3) in
           let _o5 = ta_put(g, cur + es, ee - es) in
           wr64le(st, 16, apply_edit(g, 16, i, semi, g_tmp(g) + ((_te + _o0 + _o1 + _o2 + _o3 + _o4 + _o5) & 0), g_tpos(g)))) :
          wr64le(st, 0, i + 1)))))));
fn r_if_ternary(g:int) -> int =
  let len = g_len(g) in (len < 10) ? 0 :
  rd64le(iterate(r_if_ternary_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 7c: Math.abs(x) -> ((x < 0) ? (0 - (x)) : (x))
fn r_math_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 5 >= len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in let cur = g_cur(g) in
    (i > 0 && is_alnum(ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (let kl = (starts_with(m + i, len - i, sp + 664, 8, scr) != 0 && is_alnum(ub(m, i + 8)) == 0) ? 8 :
              (starts_with(m + i, len - i, sp + 680, 3, scr) != 0 && is_alnum(ub(m, i + 3)) == 0) ? 3 : 0 in
     (kl == 0) ? wr64le(st, 0, i + 1) :
     (let j = skip_ws(m, len, i + kl, scr) in
      (j >= len || ub(m, j) != 40) ? wr64le(st, 0, i + 1) :
      (let cp = find_matching(m, len, j, 40, 41, scr) in
       (cp < 0) ? wr64le(st, 0, i + 1) :
       (let ps = scr + 192 in
        let _a0 = wr64le(ps, 0, j + 1) in let _a1 = wr64le(ps, 8, cp) in
        let _ta = trim_span(cur, ps, ps + 8, scr + ((_a0 + _a1) & 0)) in
        let as = rd64le(ps + (_ta & 0), 0) in let ae = rd64le(ps + (_ta & 0), 8) in
        (as < ae) ?
          (let _o0 = ta_reset(g) in
           let _o1 = ta_putc(g, 40) in
           let _o2 = ta_put(g, cur + as, ae - as) in
           let _o3 = ta_putc(g, 32) in
           let _o4 = ta_putc(g, 60) in
           let _o5 = ta_putc(g, 32) in
           let _o6 = ta_putc(g, 48) in
           let _o7 = ta_put(g, sp + 592, 3) in
           let _o8 = ta_putc(g, 45) in
           let _o9 = ta_put(g, cur + as, ae - as) in
           let _o10 = ta_put(g, sp + 600, 3) in
           let _o11 = ta_put(g, cur + as, ae - as) in
           let _o12 = ta_putc(g, 41) in
           wr64le(st, 16, apply_edit(g, 19, i, cp + 1, g_tmp(g) + ((_ta + _o0 + _o1 + _o2 + _o3 + _o4 + _o5 + _o6 + _o7 + _o8 + _o9 + _o10 + _o11 + _o12) & 0), g_tpos(g)))) :
          wr64le(st, 0, i + 1)))))));
fn r_math(g:int) -> int =
  let len = g_len(g) in (len < 5) ? 0 :
  rd64le(iterate(r_math_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 7: len(x) / length(x) -> text_len(x) / ints_len(x)
fn r_len_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 4 >= len) ? st :
   (let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in
    (i > 0 && is_alnum(ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (let kl = (starts_with(m + i, len - i, sp + 504, 6, scr) != 0 && is_alnum(ub(m, i + 6)) == 0) ? 6 :
              (starts_with(m + i, len - i, sp + 496, 3, scr) != 0 && is_alnum(ub(m, i + 3)) == 0) ? 3 : 0 in
     (kl == 0) ? wr64le(st, 0, i + 1) :
     (let j = skip_ws(m, len, i + kl, scr) in
      (j >= len || ub(m, j) != 40) ? wr64le(st, 0, i + 1) :
      (let cp = find_matching(m, len, j, 40, 41, scr) in
       (cp < 0) ? wr64le(st, 0, i + 1) :
       (let ps = scr + 192 in
        let _a0 = wr64le(ps, 0, j + 1) in let _a1 = wr64le(ps, 8, cp) in
        let _ta = trim_span(m, ps, ps + 8, scr + ((_a0 + _a1) & 0)) in
        let as = rd64le(ps + (_ta & 0), 0) in let ae = rd64le(ps + (_ta & 0), 8) in
        (as < ae && is_alpha(ub(m, as)) != 0) ?
          (let _ce = collect_enclosing_env(g, i + (_ta & 0)) in
           let tid = lookup_env_type(g, m + as + (_ce & 0), ae - as) in
           (tid == 1) ? wr64le(st, 16, apply_edit(g, 20, i, i + kl, sp + 464, 8)) :
           (tid == 2) ? wr64le(st, 16, apply_edit(g, 20, i, i + kl, sp + 480, 8)) :
           wr64le(st, 0, i + 1)) :
          wr64le(st, 0, i + 1)))))));
fn r_len(g:int) -> int =
  let len = g_len(g) in (len < 5) ? 0 :
  rd64le(iterate(r_len_step, len, wr64le(wr64le(wr64le(g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 8: missing trailing semicolon
fn r_miss_semi(g:int) -> int =
  let len = g_len(g) in let cur = g_cur(g) in let m = g_mask(g) in let sp = g_sp(g) in let scr = g_scr(g) in
  let ps = scr + 192 in
  let _0 = wr64le(ps, 0, 0) in let _1 = wr64le(ps, 8, len) in
  let _t = trim_span(cur, ps, ps + 8, scr + ((_0 + _1) & 0)) in
  let te = rd64le(ps, 8) + (_t & 0) in
  (te > 0 && ub(cur, te - 1) != 59 && ub(cur, te - 1) != 125 &&
   has_fn_decl(m, te, sp, scr) != 0 && contains_bad_stmt_kw(m, te, sp, scr) == 0) ?
    apply_edit(g, 21, te, te, sp + 536, 1) : 0;

// autofix_one_pass: returns 1 changed, 0 done, -1 overflow
fn autofix_one_pass(g:int) -> int =
  let _mk = mask_strings_and_comments(g_cur(g), g_len(g), g_mask(g), g_scr(g)) in
  let r0d = r_collapse_semi(g + (_mk & 0)) in (r0d != 0) ? r0d :
  let r0e = r_slice(g) in (r0e != 0) ? r0e :
  let r1a = r_vis(g) in (r1a != 0) ? r1a :
  let r1 = r_kw(g) in (r1 != 0) ? r1 :
  let r2 = r_op(g) in (r2 != 0) ? r2 :
  let r2b = r_bool(g) in (r2b != 0) ? r2b :
  let r3 = r_type(g) in (r3 != 0) ? r3 :
  let r4 = r_arrow(g) in (r4 != 0) ? r4 :
  let r5 = r_rm_ret(g) in (r5 != 0) ? r5 :
  let r6a = r_brace_if(g) in (r6a != 0) ? r6a :
  let r5b = r_pure_block(g) in (r5b != 0) ? r5b :
  let r6 = r_if_ternary(g) in (r6 != 0) ? r6 :
  let r7c = r_math(g) in (r7c != 0) ? r7c :
  let r7 = r_len(g) in (r7 != 0) ? r7 :
  r_miss_semi(g);

fn autofix_loop_step(st:int, _k:int) -> int =
  (rd64le(st, 8) != 0) ? st :
  (let r = autofix_one_pass(rd64le(st, 0)) in
   (r < 0) ? wr64le(st, 8, 2) :
   ((r == 0) ? wr64le(st, 8, 1) : st));
fn run_autofix(g:int, max_passes:int) -> int =
  let _r0 = wr64le(g, 24, 0) in
  let _r1 = wr64le(g, 32, 0) in
  (max_passes <= 0) ? 0 :
  ((rd64le(iterate(autofix_loop_step, max_passes, wr64le(wr64le(g_scr(g) + 3072, 0, g + ((_r0 + _r1) & 0)), 8, 0)), 8) == 2) ? (0 - 1) : 0);


fn ce_strip_nl_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let n = rd64le(st, 8) in
  (i >= n) ? st :
  (let p = rd64le(st, 16) in let c = ub(p, i) in
   let _w = (c == 10 || c == 13) ? wr_b(p, i, 32) : 0 in
   wr64le(st, 0, i + 1) + (_w & 0));
