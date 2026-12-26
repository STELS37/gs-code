fn is_ident_c(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

effect(mmap)
fn scan_ident_len_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc :
  let buf = rd_u64_le(ctx, 0) in
  let p = rd_u64_le(ctx, 8) + i in
  let endp = rd_u64_le(ctx, 16) in
  p >= endp ? i : (is_ident_c(buf_byte(buf, p)) == 1 ? acc : i);

effect(mmap)
fn find_nl_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc :
  let buf = rd_u64_le(ctx, 0) in
  let p = rd_u64_le(ctx, 8) + i in
  let endp = rd_u64_le(ctx, 16) in
  p >= endp ? p : (buf_byte(buf, p) == 10 ? p : acc);

effect(mmap)
fn count_commas_s(acc:int, i:int, ctx:int) -> int =
  let buf = rd_u64_le(ctx, 0) in
  let p = rd_u64_le(ctx, 8) + i in
  let endp = rd_u64_le(ctx, 16) in
  p >= endp ? acc :
  let c = buf_byte(buf, p) in
  c == 41 ? acc : (c == 44 ? acc + 1 : acc);

effect(mmap)
fn find_eq_s_check(b:int, a:int, c:int, n:int) -> int =
  let ctx = b + 659456 + 640 in
  let _0 = wr_u64_le(ctx, 0, a) in
  let _1 = wr_u64_le(ctx, 8, c) in
  let _2 = wr_u64_le(ctx, 16, 0) in
  iterate(find_eq_s, n, 1, ctx + ((_0 + _1 + _2) & 0));

effect(mmap)
fn record_def(b:int, fbuf:int, ns:int, endp:int, lineno:int) -> int =
  let _dc = wr_u64_le(b, 7256, rd_u64_le(b, 7256) + 1) in
  let _sc = wr_u64_le(b, 7248, rd_u64_le(b, 7248) + 1) in
  let sym = rd_u64_le(b, 7408) in
  sym == 0 ? (_dc + _sc) & 0 :
  let sl = cstr_len(sym) in
  let nlen_ctx = b + 659456 + 512 in
  let _0 = wr_u64_le(nlen_ctx, 0, fbuf) in
  let _1 = wr_u64_le(nlen_ctx, 8, ns) in
  let _2 = wr_u64_le(nlen_ctx, 16, endp) in
  let nlen = iterate(scan_ident_len_s, 128, 0 - 1, nlen_ctx + ((_0 + _1 + _2) & 0)) in
  nlen != sl ? (_dc + _sc) & 0 :
  let eq_ok = find_eq_s_check(b, fbuf + ns, sym, sl) in
  eq_ok == 0 ? (_dc + _sc) & 0 :
  let _mf = wr_u64_le(b, 7352, 1) in
  let _ml = wr_u64_le(b, 7336, lineno) in
  let _fi = rd_u64_le(b, 7360) in
  let _cp = cp_b(b + 6029312, b + 131072 + _fi * 256, 256) in
  let ar = (ns + nlen < endp && buf_byte(fbuf, ns + nlen) == 40) ?
    (buf_byte(fbuf, ns + nlen + 1) == 41 ? 0 :
     let actx = b + 659456 + 576 in
     let _a0 = wr_u64_le(actx, 0, fbuf) in
     let _a1 = wr_u64_le(actx, 8, ns + nlen + 1) in
     let _a2 = wr_u64_le(actx, 16, endp) in
     1 + iterate(count_commas_s, 128, 0, actx + ((_a0 + _a1 + _a2) & 0))) : 0 in
  let _ma = wr_u64_le(b, 7344, ar) in
  (_dc + _sc + _mf + _ml + _cp + _ma) & 0;

effect(mmap)
fn scan_line_s(acc:int, i:int, b:int) -> int =
  let fbuf = b + 786432 in
  let fsz = rd_u64_le(b, 7472) in
  let pos0 = rd_u64_le(b, 7480) in
  pos0 >= fsz ? 1 :
  let lineno = rd_u64_le(b, 7464) + 1 in
  let _wl = wr_u64_le(b, 7464, lineno) in
  let ctx = b + 659456 + 448 in
  let _c0 = wr_u64_le(ctx, 0, fbuf) in
  let _c1 = wr_u64_le(ctx, 8, pos0) in
  let _c2 = wr_u64_le(ctx, 16, fsz) in
  let eol = iterate(find_nl_s, 1024, 0 - 1, ctx + ((_c0 + _c1 + _c2) & 0)) in
  let endp = eol < 0 ? fsz : eol in
  let npos = eol < 0 ? fsz : eol + 1 in
  let _wp = wr_u64_le(b, 7480, npos) in
  let p1 = pos0 + (buf_byte(fbuf, pos0) == 32 ? 1 : 0) in
  let p2 = p1 + (buf_byte(fbuf, p1) == 32 ? 1 : 0) in
  let is_fn = (p2 + 3 < endp && buf_byte(fbuf, p2) == 102 && buf_byte(fbuf, p2 + 1) == 110 && buf_byte(fbuf, p2 + 2) == 32) ? 1 : 0 in
  let _df = is_fn == 1 ? record_def(b, fbuf, p2 + 3, endp, lineno) : 0 in
  let is_imp = (p2 + 7 < endp && buf_byte(fbuf, p2) == 105 && buf_byte(fbuf, p2 + 1) == 109 && buf_byte(fbuf, p2 + 2) == 112 && buf_byte(fbuf, p2 + 3) == 111 && buf_byte(fbuf, p2 + 4) == 114 && buf_byte(fbuf, p2 + 5) == 116 && buf_byte(fbuf, p2 + 6) == 32) ? 1 : 0 in
  let _di = is_imp == 1 ? wr_u64_le(b, 7264, rd_u64_le(b, 7264) + 1) : 0 in
  acc + ((_wl + _wp + _df + _di) & 0);

effect(openat, read, close, mmap)
fn scan_file_s(acc:int, i:int, b:int) -> int =
  let p = b + 131072 + i * 256 in
  let sz = read_file_full(b, p, b + 786432, 1048500) in
  sz <= 0 ? acc :
  let _0 = wr_u64_le(b, 7472, sz) in
  let _1 = wr_u64_le(b, 7480, 0) in
  let _2 = wr_u64_le(b, 7464, 0) in
  let _3 = wr_u64_le(b, 7360, i) in
  let _l = iterate(scan_line_s, 20000, 0, b + ((_0 + _1 + _2 + _3) & 0)) in
  acc + (_l & 0);

effect(openat, read, close, mmap)
fn build_graph_live(b:int) -> int =
  let _0 = wr_u64_le(b, 7248, 0) in
  let _1 = wr_u64_le(b, 7256, 0) in
  let _2 = wr_u64_le(b, 7264, 0) in
  let _3 = wr_u64_le(b, 7272, 0) in
  let _4 = wr_u64_le(b, 7352, 0) in
  let n = rd_u64_le(b, 7240) in
  let _sc = iterate(scan_file_s, n, 0, b + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  let dc = rd_u64_le(b, 7256) in
  let _se = wr_u64_le(b, 7272, dc) in
  let ig = b + 3932160 in
  let _gl0 = wr_u64_le(b, 7480, 0) in
  let pool = b + 8192 in
  let _g1 = mb_s(b, ig, 7480, (pool + 2320)) in
  let _g2 = mb_u64(b, ig, 7480, dc) in
  let _g3 = mb_s(b, ig, 7480, (pool + 2340)) in
  let _g4 = mb_u64(b, ig, 7480, n) in
  let _g5 = mb_s(b, ig, 7480, (pool + 2356)) in
  let _g6 = mb_u64(b, ig, 7480, rd_u64_le(b, 7264)) in
  let _g7 = mb_s(b, ig, 7480, (pool + 2392)) in
  let _g8 = mb_u64(b, ig, 7480, dc) in
  let _g9 = mb_s(b, ig, 7480, (pool + 2412)) in
  let _g10 = mb_u64(b, ig, 7480, rd_u64_le(b, 7248)) in
  let _g11 = mb_bytes(b, ig, 7480, b + 4352, 64) in
  let hlen = rd_u64_le(b, 7480) in
  let _si = s256_init(b + (_sc & 0) + (_se & 0) + (_gl0 & 0) + ((_g1+_g2+_g3+_g4+_g5+_g6+_g7+_g8+_g9+_g10+_g11) & 0)) in
  let _su = sha256_feed_fast(b + (_si & 0), ig, hlen) in
  let _sf = s256_final_hex(b + (_su & 0)) in
  let _cp = cp_b(b + 4608, b + 240 + (_sf & 0), 64) in
  let _z = buf_set_byte(b + 4608, 64, 0) in
  (_cp + _z) & 0;

effect(mmap)
fn find_balanced_obj_s(acc:int, i:int, ctx:int) -> int =
  (acc >> 40) != 0 ? acc :
  let buf = rd_u64_le(ctx, 0) in
  let start = rd_u64_le(ctx, 8) in
  let c = buf_byte(buf, start + i) in
  c == 123 ? acc + 1 :
  c == 125 ? (acc == 1 ? ((1 << 40) | (i + 1)) : acc - 1) : acc;

effect(mmap)
fn parse_u64_s(acc:int, i:int, ctx:int) -> int =
  (acc >> 56) != 0 ? acc :
  let p = rd_u64_le(ctx, 0) + i in
  let c = buf_byte(p, 0) in
  (c >= 48 && c <= 57) ? ((acc * 10) + (c - 48)) : ((1 << 56) | acc);

effect(mmap)
fn parse_u64_at(b:int, p:int) -> int =
  let ctx = b + 659456 + 704 in
  let _0 = wr_u64_le(ctx, 0, p) in
  let r = iterate(parse_u64_s, 20, 0, ctx + (_0 & 0)) in
  r & 72057594037927935;

effect(openat, read, close, mmap)
fn try_read_cache(b:int, cpath:int) -> int =
  let fd = sys_openat(0 - 100, cpath, 524288, 0) in
  fd < 0 ? 0 :
  let _cl0 = sys_close(fd) in
  let cbuf = b + 1835008 in
  let clen = read_file_full(b, cpath, cbuf, 1048500) in
  clen <= 10 ? die_json(b, 4, 1144) :
  let pool = b + 8192 in
  let st = b + 659456 + 384 in
  find_sub_cstr(st, cbuf, clen, (pool + 956)) < 0 ? die_json(b, 4, 1144) :
  let sd_pos = find_sub_cstr(st, cbuf, clen, (pool + 988)) in
  sd_pos < 0 ? die_json(b, 4, 1144) :
  let gh_pos = find_sub_cstr(st, cbuf, clen, (pool + 1004)) in
  gh_pos < 0 ? die_json(b, 4, 1144) :
  let ps_pos = find_sub_cstr(st, cbuf, clen, (pool + 1020)) in
  ps_pos < 0 ? die_json(b, 4, 1144) :
  let gr_pos = find_sub_cstr(st, cbuf, clen, (pool + 1040)) in
  gr_pos < 0 ? die_json(b, 4, 1144) :
  let obj_start = gr_pos + 8 in
  let bctx = b + 659456 + 768 in
  let _b0 = wr_u64_le(bctx, 0, cbuf) in
  let _b1 = wr_u64_le(bctx, 8, obj_start) in
  let br = iterate(find_balanced_obj_s, clen - obj_start, 0, bctx + ((_b0 + _b1) & 0)) in
  (br >> 40) == 0 ? die_json(b, 4, 1144) :
  let obj_len = br & 1099511627775 in
  let _si = s256_init(b) in
  let _su = sha256_feed_fast(b + (_si & 0), cbuf + obj_start, obj_len) in
  let _sf = s256_final_hex(b + (_su & 0)) in
  let ps_val = cbuf + ps_pos + 18 in
  find_eq_s_check(b + (_sf & 0), b + 240, ps_val, 64) == 0 ? die_json(b, 4, 1144) :
  let sd_val = cbuf + sd_pos + 15 in
  find_eq_s_check(b, b + 4352, sd_val, 64) == 0 ? 2 :
  let gh_val = cbuf + gh_pos + 14 in
  let _cp = cp_b(b + 4608, gh_val, 64) in
  let _gz = buf_set_byte(b + 4608, 64, 0) in
  let fcp = find_sub_cstr(st, cbuf + obj_start, obj_len, (pool + 1052)) in
  let scp = find_sub_cstr(st, cbuf + obj_start, obj_len, (pool + 1068)) in
  let dcp = find_sub_cstr(st, cbuf + obj_start, obj_len, (pool + 1084)) in
  let fep = find_sub_cstr(st, cbuf + obj_start, obj_len, (pool + 1104)) in
  let sep = find_sub_cstr(st, cbuf + obj_start, obj_len, (pool + 1124)) in
  (fcp < 0 || scp < 0 || dcp < 0 || fep < 0 || sep < 0) ? die_json(b, 4, 1144) :
  let _0 = wr_u64_le(b, 7240, parse_u64_at(b, cbuf + obj_start + fcp + 13)) in
  let _1 = wr_u64_le(b, 7248, parse_u64_at(b, cbuf + obj_start + scp + 15)) in
  let _2 = wr_u64_le(b, 7256, parse_u64_at(b, cbuf + obj_start + dcp + 19)) in
  let _3 = wr_u64_le(b, 7264, parse_u64_at(b, cbuf + obj_start + fep + 18)) in
  let _4 = wr_u64_le(b, 7272, parse_u64_at(b, cbuf + obj_start + sep + 17)) in
  1 + ((_cl0 + _cp + _gz + _0 + _1 + _2 + _3 + _4) & 0);

effect(openat, write, close, mmap)
fn write_cache_file(b:int, cdir:int, cpath:int) -> int =
  let _mk = sys_mkdir(cdir, 493) in
  let pool = b + 8192 in
  let ig = b + 3932160 in
  let _l0 = wr_u64_le(b, 7480, 0) in
  let _0 = mb_s(b, ig, 7480, (pool + 2320)) in
  let _1 = mb_u64(b, ig, 7480, rd_u64_le(b, 7256)) in
  let _2 = mb_s(b, ig, 7480, (pool + 2340)) in
  let _3 = mb_u64(b, ig, 7480, rd_u64_le(b, 7240)) in
  let _4 = mb_s(b, ig, 7480, (pool + 2356)) in
  let _5 = mb_u64(b, ig, 7480, rd_u64_le(b, 7264)) in
  let _6 = mb_s(b, ig, 7480, (pool + 2376)) in
  let _7 = mb_bytes(b, ig, 7480, b + 4608, 64) in
  let _8 = mb_s(b, ig, 7480, (pool + 2392)) in
  let _9 = mb_u64(b, ig, 7480, rd_u64_le(b, 7272)) in
  let _10 = mb_s(b, ig, 7480, (pool + 2412)) in
  let _11 = mb_u64(b, ig, 7480, rd_u64_le(b, 7248)) in
  let iglen = rd_u64_le(b, 7480) in
  let cbuf = b + 1835008 in
  let _cb0 = buf_set_byte(cbuf, 0, 123) in
  let _cb1 = cp_b(cbuf + 1, ig, iglen) in
  let _cb2 = buf_set_byte(cbuf, 1 + iglen, 125) in
  let full_ig_len = iglen + 2 in
  let _si = s256_init(b + ((_cb0 + _cb1 + _cb2) & 0)) in
  let _su = sha256_feed_fast(b + (_si & 0), cbuf, full_ig_len) in
  let _sf = s256_final_hex(b + (_su & 0)) in
  let _hp = cp_b(b + 4864, b + 240 + (_sf & 0), 64) in
  let saved_ol = rd_u64_le(b, 7280) in
  let _ol0 = wr_u64_le(b, 7280, 0) in
  let _w0 = ob_s(b, (pool + 2212)) in
  let _w1 = ob_bytes(b, ig, iglen) in
  let _w2 = ob_s(b, (pool + 2224)) in
  let _w3 = ob_bytes(b, b + 4608, 64) in
  let _w4 = ob_s(b, (pool + 2244)) in
  let _w5 = ob_bytes(b, b + 4864, 64) in
  let _w6 = ob_s(b, (pool + 2268)) in
  let _w7 = ob_bytes(b, b + 4352, 64) in
  let _w8 = ob_s(b, (pool + 2316)) in
  let wlen = rd_u64_le(b, 7280) in
  let fd = sys_openat(0 - 100, cpath, 577, 420) in
  let _wr = fd >= 0 ? sys_write(fd, b + 2883584, wlen) : 0 in
  let _cl = fd >= 0 ? sys_close(fd + (_wr & 0)) : 0 in
  let _rs = wr_u64_le(b, 7280, saved_ol) in
  (_mk + _l0 + _0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11 + _hp + _ol0 + _w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8 + _cl + _rs) & 0;

effect(openat, read, write, close, mmap)
fn load_or_build_graph(b:int) -> int =
  let pool = b + 8192 in
  let sp = rd_u64_le(b, 7400) in
  let _sc = (sp != 0 && path_exists(b, sp) == 0) ? die_json(b, 2, 1316) : 0 in
  let _cc = collect_corpus(b + (_sc & 0)) in
  let no_c = rd_u64_le(b, 7184) in
  no_c == 1 ?
    (let _bg = build_graph_live(b + (_cc & 0)) in
     wr_u64_le(b + (_bg & 0), 7288, 0)) :
  let cdir0 = rd_u64_le(b, 7392) in
  let cdir = cdir0 != 0 ? cdir0 : (pool + 248) in
  let cpath = b + 6144 in
  let _jp = join_path(cpath, cdir, (pool + 272)) in
  let cres = try_read_cache(b + ((_cc + _jp) & 0), cpath) in
  cres == 1 ?
    (let _st = wr_u64_le(b, 7288, 1) in
     let sym = rd_u64_le(b, 7408) in
     sym != 0 ? (let _sl = build_graph_live(b + (_st & 0)) in wr_u64_le(b + (_sl & 0), 7288, 1)) : _st) :
    (let _bg = build_graph_live(b) in
     let _wc = write_cache_file(b + (_bg & 0), cdir, cpath) in
     wr_u64_le(b + (_wc & 0), 7288, 2));

effect(mmap)
fn cache_status_ptr(b:int) -> int =
  let pool = b + 8192 in
  let cs = rd_u64_le(b, 7288) in
  cs == 1 ? (pool + 780) : (cs == 2 ? (pool + 784) : (pool + 792));

effect(openat, read, write, close, mmap)
fn do_graph(b:int) -> int =
  let pool = b + 8192 in
  let _lg = load_or_build_graph(b) in
  let _0 = ob_s(b + (_lg & 0), (pool + 2044)) in
  let _1 = ob_s(b, cache_status_ptr(b)) in
  let _2 = ob_s(b, (pool + 2064)) in
  let _3 = ob_u64(b, rd_u64_le(b, 7256)) in
  let _4 = ob_s(b, (pool + 2088)) in
  let _5 = ob_u64(b, rd_u64_le(b, 7240)) in
  let _6 = ob_s(b, (pool + 2104)) in
  let _7 = ob_u64(b, rd_u64_le(b, 7264)) in
  let _8 = ob_s(b, (pool + 2124)) in
  let _9 = ob_bytes(b, b + 4608, 64) in
  let _10 = ob_s(b, (pool + 2140)) in
  let _11 = ob_u64(b, rd_u64_le(b, 7272)) in
  let _12 = ob_s(b, (pool + 2172)) in
  let _13 = ob_u64(b, rd_u64_le(b, 7248)) in
  let _14 = ob_s(b, (pool + 2192)) in
  let _w = write_out(1, b + 2883584, rd_u64_le(b, 7280)) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_w) & 0;

effect(openat, read, write, close, mmap)
fn do_query(b:int) -> int =
  let pool = b + 8192 in
  let sym = rd_u64_le(b, 7408) in
  sym == 0 ? die_json(b, 2, 1860) :
  let _lg = load_or_build_graph(b) in
  rd_u64_le(b + (_lg & 0), 7352) == 0 ? die_json(b, 2, 1492) :
  let _0 = ob_s(b, (pool + 2432)) in
  let _1 = ob_s(b, cache_status_ptr(b)) in
  let _2 = ob_s(b, (pool + 2452)) in
  let _3 = ob_u64(b, rd_u64_le(b, 7344)) in
  let _4 = ob_s(b, (pool + 2480)) in
  let _5 = ob_s(b, b + 6029312) in
  let _6 = ob_s(b, (pool + 2492)) in
  let _7 = ob_s(b, (pool + 4500)) in
  let _8 = ob_s(b, (pool + 2504)) in
  let _9 = ob_u64(b, rd_u64_le(b, 7336)) in
  let _10 = ob_s(b, (pool + 2516)) in
  let _11 = ob_s(b, sym) in
  let _12 = ob_s(b, (pool + 2528)) in
  let _13 = ob_bytes(b, b + 4608, 64) in
  let _14 = ob_s(b, (pool + 2588)) in
  let _15 = ob_s(b, sym) in
  let _16 = ob_s(b, (pool + 2612)) in
  let _w = write_out(1, b + 2883584, rd_u64_le(b, 7280)) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_w) & 0;

effect(mmap)
fn classify_file_flags(b:int, fp:int) -> int =
  let pool = b + 8192 in
  let st = b + 659456 + 384 in
  let flen = cstr_len(fp) in
  let _0 = find_sub_cstr(st, fp, flen, (pool + 4504)) >= 0 ? wr_u64_le(b, 7496, 1) : 0 in
  let _1 = (starts_with(st, fp, (pool + 4528)) == 1 || starts_with(st, fp, (pool + 4536)) == 1 || str_eq(st, fp, (pool + 4560)) == 1) ? wr_u64_le(b, 7504, 1) : 0 in
  let _2 = (str_eq(st, fp, (pool + 4572)) == 1 || starts_with(st, fp, (pool + 4544)) == 1) ? wr_u64_le(b, 7512, 1) : 0 in
  let _3 = str_eq(st, fp, (pool + 4592)) == 1 ? wr_u64_le(b, 7520, 1) : 0 in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn emit_invariants(b:int) -> int =
  let pool = b + 8192 in
  let _0 = ob_c(b, 34) in
  let _1 = ob_s(b, (pool + 820)) in
  let _2 = ob_c(b, 34) in
  let _3 = rd_u64_le(b, 7496) == 1 ? (ob_c(b, 44) + ob_c(b, 34) + ob_s(b, (pool + 848)) + ob_c(b, 34)) : 0 in
  let _4 = rd_u64_le(b, 7504) == 1 ? (ob_c(b, 44) + ob_c(b, 34) + ob_s(b, (pool + 876)) + ob_c(b, 34)) : 0 in
  let _5 = rd_u64_le(b, 7512) == 1 ? (ob_c(b, 44) + ob_c(b, 34) + ob_s(b, (pool + 896)) + ob_c(b, 34)) : 0 in
  let _6 = rd_u64_le(b, 7520) == 1 ? (ob_c(b, 44) + ob_c(b, 34) + ob_s(b, (pool + 924)) + ob_c(b, 34)) : 0 in
  (_0+_1+_2+_3+_4+_5+_6) & 0;

effect(openat, read, write, close, mmap)
fn do_impact(b:int) -> int =
  let pool = b + 8192 in
  let sym = rd_u64_le(b, 7408) in
  sym == 0 ? die_json(b, 2, 1860) :
  let _lg = load_or_build_graph(b) in
  rd_u64_le(b + (_lg & 0), 7352) == 0 ? die_json(b, 2, 1492) :
  let _cf = classify_file_flags(b, b + 6029312) in
  let _0 = ob_s(b + (_cf & 0), (pool + 2616)) in
  let _1 = ob_s(b, cache_status_ptr(b)) in
  let _2 = ob_s(b, (pool + 2636)) in
  let _3 = ob_s(b, b + 6029312) in
  let _4 = ob_s(b, (pool + 2716)) in
  let _5 = ob_u64(b, rd_u64_le(b, 7344)) in
  let _6 = ob_s(b, (pool + 2744)) in
  let _7 = ob_s(b, b + 6029312) in
  let _8 = ob_s(b, (pool + 2756)) in
  let _9 = ob_s(b, (pool + 4500)) in
  let _10 = ob_s(b, (pool + 2768)) in
  let _11 = ob_u64(b, rd_u64_le(b, 7336)) in
  let _12 = ob_s(b, (pool + 2780)) in
  let _13 = ob_s(b, sym) in
  let _14 = ob_s(b, (pool + 2792)) in
  let _15 = ob_bytes(b, b + 4608, 64) in
  let _16 = ob_s(b, (pool + 2860)) in
  let _17 = ob_s(b, b + 6029312) in
  let _18 = ob_s(b, (pool + 2884)) in
  let _19 = emit_invariants(b) in
  let _20 = ob_s(b, (pool + 2904)) in
  let _21 = rd_u64_le(b, 7496) == 1 ? (ob_c(b, 34) + ob_s(b, (pool + 804)) + ob_c(b, 34)) : 0 in
  let _22 = ob_s(b, (pool + 2952)) in
  let _23 = ob_s(b, (pool + 4260)) in
  let _24 = ob_s(b, (pool + 2992)) in
  let _25 = ob_s(b, sym) in
  let _26 = ob_s(b, (pool + 3008)) in
  let _w = write_out(1, b + 2883584, rd_u64_le(b, 7280)) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_w) & 0;

effect(mmap)
fn emit_changed_list_s(acc:int, i:int, b:int) -> int =
  let fp = rd_u64_le(b + 40960 + 512, i * 8) in
  let _cm = i > 0 ? ob_c(b, 44) : 0 in
  let _0 = ob_c(b, 34) in
  let _1 = ob_s(b, fp) in
  let _2 = ob_c(b, 34) in
  acc + ((_cm + _0 + _1 + _2) & 0);

effect(mmap)
fn classify_changed_s(acc:int, i:int, b:int) -> int =
  let fp = rd_u64_le(b + 40960 + 512, i * 8) in
  acc + (classify_file_flags(b, fp) & 0);

effect(mmap)
fn fill_cf_argv_s(acc:int, i:int, b:int) -> int =
  let fp = rd_u64_le(b + 40960 + 512, i * 8) in
  let _w = wr_u64_le(acc, i * 8, fp) in
  acc + (_w & 0);

effect(openat, read, write, close, mmap, proc)
fn do_verify(b:int) -> int =
  let pool = b + 8192 in
  let ncf = rd_u64_le(b, 7224) in
  let _lg = (ncf > 0 || rd_u64_le(b, 7408) != 0) ? load_or_build_graph(b) : 0 in
  let _cl = iterate(classify_changed_s, ncf, 0, b + (_lg & 0)) in
  let has_dom = rd_u64_le(b + (_cl & 0), 7496) in
  rd_u64_le(b, 7192) == 1 ?
    (let _0 = ob_s(b, (pool + 3012)) in
     let _1 = ob_s(b, cache_status_ptr(b)) in
     let _2 = ob_s(b, (pool + 3032)) in
     let _3 = iterate(emit_changed_list_s, ncf, 0, b) in
     let _4 = ob_s(b, (pool + 3052)) in
     let _5 = ob_s(b, (pool + 4260)) in
     let _6 = has_dom == 1 ?
       (ob_c(b, 44) + ob_s(b, (pool + 4336)) + ob_s(b, (pool + 804)) + ob_s(b, (pool + 4496))) :
       (ncf > 0 ?
         (ob_c(b, 44) + ob_s(b, (pool + 4412)) + ob_c(b, 44) + iterate(emit_changed_list_s, ncf, 0, b) + ob_s(b, (pool + 4492))) : 0) in
     let _7 = ob_s(b, (pool + 3068)) in
     let _8 = ob_s(b, (pool + 4244)) in
     let _9 = ob_s(b, (pool + 3080)) in
     let _10 = has_dom == 1 ? (ob_c(b, 34) + ob_s(b, (pool + 804)) + ob_c(b, 34)) : 0 in
     let _11 = ob_s(b, (pool + 3096)) in
     let _12 = iterate(emit_changed_list_s, ncf, 0, b) in
     let _13 = ob_s(b, (pool + 3120)) in
     let _14 = emit_invariants(b) in
     let _15 = ob_s(b, (pool + 3140)) in
     let _16 = ob_s(b, (pool + 4244)) in
     let _17 = ob_s(b, (pool + 3204)) in
     write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17) & 0)) :
    (let argv = b + 40960 + 2816 in
     let _a0 = wr_u64_le(argv, 0, (pool + 460)) in
     let _a1 = wr_u64_le(argv, 8, (pool + 480)) in
     let _a2 = rd_u64_le(b, 7200) == 1 ? wr_u64_le(argv, 16, 0) : (wr_u64_le(argv, 16, (pool + 516)) + wr_u64_le(argv, 24, 0)) in
     let rc1 = run_exec_rc(b + ((_a0+_a1+_a2) & 0), (pool + 460), argv) in
     rc1 != 0 ? sys_exit(rc1) :
     let rc2 = (has_dom == 1 || ncf > 0) ?
       (let _m0 = wr_u64_le(argv, 0, (pool + 460)) in
        let _m1 = wr_u64_le(argv, 8, (pool + 532)) in
        let _m2 = has_dom == 1 ?
          (wr_u64_le(argv, 16, (pool + 752)) + wr_u64_le(argv, 24, (pool + 804)) + wr_u64_le(argv, 32, 0)) :
          (wr_u64_le(argv, 16, (pool + 764)) + iterate(fill_cf_argv_s, ncf, argv + 24, b) + wr_u64_le(argv, 24 + ncf * 8, 0)) in
        run_exec_rc(b + ((_m0+_m1+_m2) & 0), (pool + 460), argv)) : 0 in
     rc2 != 0 ? sys_exit(rc2) :
     write_out(1, (pool + 2028), 15));

effect(mmap)
fn is_valid_target(b:int, t:int) -> int =
  let pool = b + 8192 in
  let st = b + 659456 + 384 in
  str_eq(st, t, (pool + 688)) == 1 ? 1 :
  str_eq(st, t, (pool + 708)) == 1 ? 1 :
  str_eq(st, t, (pool + 728)) == 1 ? 1 :
  str_eq(st, t, (pool + 740)) == 1 ? 1 : 0;

effect(openat, read, write, close, mmap, proc, exit_group)
fn do_build_no_proj(b:int, tgt:int) -> int =
  let pool = b + 8192 in
  rd_u64_le(b, 7192) == 1 ?
    (let _0 = ob_s(b, (pool + 3472)) in
     let _1 = ob_s(b, tgt) in
     let _2 = ob_s(b, (pool + 3544)) in
     let _3 = ob_s(b, tgt) in
     let _4 = ob_s(b, (pool + 3616)) in
     write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4) & 0)) :
    (let argv = b + 40960 + 2816 in
     let _a0 = wr_u64_le(argv, 0, (pool + 460)) in
     let _a1 = wr_u64_le(argv, 8, (pool + 572)) in
     let _a2 = wr_u64_le(argv, 16, (pool + 200)) in
     let _a3 = wr_u64_le(argv, 24, tgt) in
     let _a4 = wr_u64_le(argv, 32, 0) in
     sys_exit(run_exec_rc(b + ((_a0+_a1+_a2+_a3+_a4) & 0), (pool + 460), argv)));

effect(openat, read, write, close, mmap, exit_group)
fn do_build_proj(b:int, tgt:int, proj:int) -> int =
  let pool = b + 8192 in
  let st = b + 659456 + 384 in
  let pbuf = b + 786432 in
  let plen = read_file_full(b, (pool + 636), pbuf, 1048500) in
  plen <= 0 ? die_json(b, 2, 1656) :
  let ndl = b + 5120 in
  let _n0 = cp_b(ndl, (pool + 4624), 6) in
  let pl = cstr_len(proj) in
  let _n1 = cp_b(ndl + 6, proj, pl) in
  let _n2 = buf_set_byte(ndl, 6 + pl, 34) in
  let _n3 = buf_set_byte(ndl, 7 + pl, 0) in
  let ppos = find_sub_cstr(st, pbuf + ((_n0+_n1+_n2+_n3) & 0), plen, ndl) in
  let ppos2 = ppos >= 0 ? ppos :
    (let _m0 = buf_set_byte(ndl, 5, 32) in
     let _m1 = buf_set_byte(ndl, 6, 34) in
     let _m2 = cp_b(ndl + 7, proj, pl) in
     let _m3 = buf_set_byte(ndl, 7 + pl, 34) in
     let _m4 = buf_set_byte(ndl, 8 + pl, 0) in
     find_sub_cstr(st, pbuf + ((_m0+_m1+_m2+_m3+_m4) & 0), plen, ndl)) in
  ppos2 < 0 ? die_json(b, 2, 1656) :
  (str_eq(st, tgt, (pool + 728)) == 1 && find_sub_cstr(st, pbuf + ppos2, (plen - ppos2 < 512 ? plen - ppos2 : 512), tgt) < 0) ?
    die_json(b, 3, 1756) :
  (str_eq(st, tgt, (pool + 728)) == 1 && str_eq(st, proj, (pool + 744)) == 1) ?
    die_json(b, 3, 1756) :
  (let _0 = ob_s(b, (pool + 3208)) in
   let _1 = ob_s(b, tgt) in
   let _2 = ob_s(b, (pool + 3280)) in
   let _3 = ob_s(b, proj) in
   let _4 = ob_s(b, (pool + 3348)) in
   let _5 = ob_s(b, tgt) in
   let _6 = ob_s(b, (pool + 3408)) in
   let _7 = ob_s(b, proj) in
   let _8 = ob_s(b, (pool + 3452)) in
   let _9 = ob_s(b, tgt) in
   let _10 = ob_s(b, (pool + 3468)) in
   write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10) & 0));

effect(openat, read, write, close, mmap, proc, exit_group)
fn do_build(b:int) -> int =
  let tgt = rd_u64_le(b, 7416) in
  let proj = rd_u64_le(b, 7424) in
  tgt == 0 ? die_json(b, 2, 1580) :
  is_valid_target(b, tgt) == 0 ?
    (proj != 0 ? die_json(b, 3, 1756) : die_json(b, 2, 1580)) :
  proj == 0 ? do_build_no_proj(b, tgt) :
  do_build_proj(b, tgt, proj);

effect(openat, read, write, close, mmap)
fn do_evolve(b:int) -> int =
  let pool = b + 8192 in
  let sym = rd_u64_le(b, 7408) in
  let _lg = load_or_build_graph(b) in
  sym != 0 ?
    (rd_u64_le(b + (_lg & 0), 7352) == 0 ? die_json(b, 2, 1492) :
     let _0 = ob_s(b + (_lg & 0), (pool + 3620)) in
     let _1 = ob_s(b, cache_status_ptr(b)) in
     let _2 = ob_s(b, (pool + 3640)) in
     let _3 = ob_bytes(b, b + 4608, 64) in
     let _4 = ob_s(b, (pool + 3660)) in
     let _5 = ob_s(b, sym) in
     let _6 = ob_s(b, (pool + 3724)) in
     let _7 = ob_s(b, b + 6029312) in
     let _8 = ob_s(b, (pool + 3728)) in
     let _9 = ob_s(b, sym) in
     let _10 = ob_s(b, (pool + 3792)) in
     write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10) & 0)) :
    (let _0 = ob_s(b + (_lg & 0), (pool + 3796)) in
     let _1 = ob_s(b, cache_status_ptr(b)) in
     let _2 = ob_s(b, (pool + 3816)) in
     let _3 = ob_u64(b, rd_u64_le(b, 7240)) in
     let _4 = ob_s(b, (pool + 3832)) in
     let _5 = ob_bytes(b, b + 4608, 64) in
     let _6 = ob_s(b, (pool + 3848)) in
     let _7 = ob_u64(b, 82) in
     let _8 = ob_s(b, (pool + 3920)) in
     let _9 = ob_u64(b, rd_u64_le(b, 7248)) in
     let _10 = ob_s(b, (pool + 4016)) in
     write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10) & 0));

effect(openat, read, write, close, mmap, proc)
fn do_handoff(b:int) -> int =
  let pool = b + 8192 in
  let _lg = load_or_build_graph(b) in
  let argv = b + 40960 + 2816 in
  let _a0 = wr_u64_le(argv, 0, (pool + 600)) in
  let _a1 = wr_u64_le(argv, 8, (pool + 616)) in
  let _a2 = wr_u64_le(argv, 16, (pool + 628)) in
  let _a3 = wr_u64_le(argv, 24, 0) in
  let hn = run_capture(b + ((_lg+_a0+_a1+_a2+_a3) & 0), (pool + 600), argv, b + 6656, 120) in
  let hlen = (hn > 0 && buf_byte(b + 6656, hn - 1) == 10) ? hn - 1 : hn in
  let _hz = buf_set_byte(b + 6656, hlen > 0 ? hlen : 0, 0) in
  let hptr = hlen > 0 ? b + 6656 : (pool + 4252) in
  let _0 = ob_s(b + (_hz & 0), (pool + 4020)) in
  let _1 = ob_s(b, cache_status_ptr(b)) in
  let _2 = ob_s(b, (pool + 4040)) in
  let _3 = ob_u64(b, rd_u64_le(b, 7240)) in
  let _4 = ob_s(b, (pool + 4056)) in
  let _5 = ob_bytes(b, b + 4608, 64) in
  let _6 = ob_s(b, (pool + 4072)) in
  let _7 = ob_s(b, hptr) in
  let _8 = ob_s(b, (pool + 4088)) in
  let _9 = ob_u64(b, 82) in
  let _10 = ob_s(b, (pool + 4160)) in
  let _11 = ob_u64(b, rd_u64_le(b, 7248)) in
  let _12 = ob_s(b, (pool + 4240)) in
  write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12) & 0);

effect(mmap)
fn collect_changed_s(acc:int, step:int, b:int) -> int =
  acc != 0 ? acc :
  let argc = rd_u64_le(b, 7536) in
  let idx = rd_u64_le(b, 7296) in
  idx >= argc ? 1 :
  let a = cli_argv_ptr(idx) in
  buf_byte(a, 0) == 45 ? 1 :
  let ncf = rd_u64_le(b, 7224) in
  ncf >= 255 ? 1 :
  (wr_u64_le(b + 40960 + 512, ncf * 8, a) + wr_u64_le(b, 7224, ncf + 1) + wr_u64_le(b, 7296, idx + 1)) & 0;

effect(mmap)
fn parse_args_s(acc:int, step:int, b:int) -> int =
  let argc = rd_u64_le(b, 7536) in
  let idx = rd_u64_le(b, 7296) in
  idx >= argc ? 1 :
  let a = cli_argv_ptr(idx) in
  let pool = b + 8192 in
  let st = b + 659456 + 384 in
  str_eq(st, a, (pool + 56)) == 1 ? (wr_u64_le(b, 7176, 1) + wr_u64_le(b, 7296, idx + 1)) & 0 :
  str_eq(st, a, (pool + 64)) == 1 ? (wr_u64_le(b, 7184, 1) + wr_u64_le(b, 7296, idx + 1)) & 0 :
  str_eq(st, a, (pool + 164)) == 1 ? (wr_u64_le(b, 7192, 1) + wr_u64_le(b, 7296, idx + 1)) & 0 :
  str_eq(st, a, (pool + 176)) == 1 ? (wr_u64_le(b, 7200, 1) + wr_u64_le(b, 7296, idx + 1)) & 0 :
  str_eq(st, a, (pool + 224)) == 1 ? wr_u64_le(b, 7296, idx + 1) & 0 :
  (str_eq(st, a, (pool + 76)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7392, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (str_eq(st, a, (pool + 100)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7400, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (str_eq(st, a, (pool + 116)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7408, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (str_eq(st, a, (pool + 200)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7416, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (str_eq(st, a, (pool + 212)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7424, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (str_eq(st, a, (pool + 156)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7432, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (str_eq(st, a, (pool + 108)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7440, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (str_eq(st, a, (pool + 128)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7448, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (str_eq(st, a, (pool + 188)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7208, parse_u64_at(b, cli_argv_ptr(idx + 1))) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (str_eq(st, a, (pool + 88)) == 1 && idx + 1 < argc) ?
    (let nc = rd_u64_le(b, 7216) in
     (wr_u64_le(b + 40960, nc * 8, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7216, nc + 1) + wr_u64_le(b, 7296, idx + 2)) & 0) :
  str_eq(st, a, (pool + 140)) == 1 ?
    (let _m = wr_u64_le(b, 7296, idx + 1) in
     iterate(collect_changed_s, argc, 0, b + (_m & 0)) & 0) :
  (buf_byte(a, 0) != 45 && rd_u64_le(b, 7408) == 0) ? (wr_u64_le(b, 7408, a) + wr_u64_le(b, 7296, idx + 1)) & 0 :
  wr_u64_le(b, 7296, idx + 1) & 0;

effect(openat, read, write, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16777216) in
  let pool0 = b + 8192 in
  let _ip = init_pool(pool0) in
  let pool = pool0 + (_ip & 0) in
  let argc = cli_argc() in
  let _wa = wr_u64_le(b + (_ip & 0), 7536, argc) in
  argc < 2 ? (let _u = write_out(2, (pool + 1944), 80) in sys_exit(2 + (_u & 0))) :
  let sub = cli_argv_ptr(1) in
  let st = b + 659456 + 384 in
  (str_eq(st, sub, (pool + 236)) == 1 || str_eq(st, sub, (pool + 244)) == 1) ?
    (let _u = write_out(1, (pool + 1944), 80) in sys_exit(0 + (_u & 0))) :
  let sc = str_eq(st, sub, (pool + 0)) == 1 ? 1 :
           str_eq(st, sub, (pool + 8)) == 1 ? 2 :
           str_eq(st, sub, (pool + 16)) == 1 ? 3 :
           str_eq(st, sub, (pool + 24)) == 1 ? 4 :
           str_eq(st, sub, (pool + 32)) == 1 ? 5 :
           str_eq(st, sub, (pool + 40)) == 1 ? 6 :
           str_eq(st, sub, (pool + 48)) == 1 ? 7 : 0 in
  sc == 0 ? die_json(b, 2, 1232) :
  let _ws = wr_u64_le(b + (_wa & 0), 7168, sc) in
  let _wi = wr_u64_le(b + (_ws & 0), 7296, 2) in
  let _pa = iterate(parse_args_s, argc + 1, 0, b + (_wi & 0)) in
  let b1 = b + (_pa & 0) in
  let rc = sc == 1 ? do_graph(b1) :
           sc == 2 ? do_query(b1) :
           sc == 3 ? do_impact(b1) :
           sc == 4 ? do_verify(b1) :
           sc == 5 ? do_build(b1) :
           sc == 6 ? do_evolve(b1) :
           do_handoff(b1) in
  sys_exit(0 + (rc & 0));
