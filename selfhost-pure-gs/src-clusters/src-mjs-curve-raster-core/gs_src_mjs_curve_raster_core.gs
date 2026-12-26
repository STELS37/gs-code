// Pure-GS zero-libc core unifying 4 unowned legacy src/*.mjs modules (Batch 2):
//   - src/native-curve.mjs           (cdef, cmid, cchord, cqmid, cround, cflat, rflat)
//   - src/native-raster-geometry.mjs (rgexact, rgenc, rgband, rgspans)
//   - src/native-raster-pixels.mjs   (rpramp, rppack, rpprog, rpover)
//   - src/native-index-search.mjs    (idxwin, idxreq, idxmap, idxok)
// Spec parity: src/selfhost/curve.gs + src/native-{curve,raster-geometry,raster-pixels,index-search}.mjs

// ---- Byte / string / integer helpers ----
effect(mmap)
fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn cstr_len_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  buf_byte(p, i) == 0 ? ((1 << 32) | i) : (i + 1);

effect(mmap)
fn cstr_len(p:int) -> int =
  p == 0 ? 0 : (iterate(cstr_len_step, 4096, 0, p) & 4294967295);

effect(mmap)
fn wr_u64_le(p:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(p, off + 0, v & 255) in
  let _1 = buf_set_byte(p, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, off + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, off + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(p, off + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, off + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(p, off + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap)
fn rd_u64_le(p:int, off:int) -> int =
  buf_byte(p, off + 0) |
  (buf_byte(p, off + 1) << 8) |
  (buf_byte(p, off + 2) << 16) |
  (buf_byte(p, off + 3) << 24) |
  (buf_byte(p, off + 4) << 32) |
  (buf_byte(p, off + 5) << 40) |
  (buf_byte(p, off + 6) << 48) |
  (buf_byte(p, off + 7) << 56);

effect(mmap)
fn parse_i64_step(st:int, i:int, s:int, start:int, n:int) -> int =
  st != 0 ? st :
  (i < start || i >= n) ? st :
  let c = buf_byte(s, i) in
  (c < 48 || c > 57) ? 1 : 0;

effect(mmap)
fn parse_acc_step(acc:int, i:int, s:int, start:int, n:int) -> int =
  (i < start || i >= n) ? acc :
  acc * 10 + (buf_byte(s, i) - 48);

// Strict signed decimal parser matching ^(0|-?[1-9][0-9]*)$
effect(mmap)
fn parse_i64(s:int, dst:int) -> int =
  let n = cstr_len(s) in
  n == 0 ? (let _z = wr_u64_le(dst, 0, 0) in 0 + (_z & 0)) :
  (let neg = buf_byte(s, 0) == 45 ? 1 : 0 in
   let start = neg == 1 ? 1 : 0 in
   (start >= n || n - start > 18) ? (let _z = wr_u64_le(dst, 0, 0) in 0 + (_z & 0)) :
   (let bad_lead = (n - start > 1 && buf_byte(s, start) == 48) ? 1 : 0 in
    let bad_neg0 = (neg == 1 && buf_byte(s, start) == 48) ? 1 : 0 in
    (bad_lead == 1 || bad_neg0 == 1) ? (let _z = wr_u64_le(dst, 0, 0) in 0 + (_z & 0)) :
    (let chk = iterate(parse_i64_step, 32, 0, s, start, n) in
     chk != 0 ? (let _z = wr_u64_le(dst, 0, 0) in 0 + (_z & 0)) :
     (let mag = iterate(parse_acc_step, 32, 0, s, start, n) in
      let val = neg == 1 ? (0 - mag) : mag in
      let _o = wr_u64_le(dst, 0, 1) in
      let _v = wr_u64_le(dst, 8, val) in
      1 + ((_o + _v) & 0)))));

// ---- Output helpers ----
effect(mmap, write)
fn write_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 :
  (let w = sys_write(fd, buf, n) in
   w < 0 ? -1 : 0);

fn dec_len_step(st:int, _k:int) -> int =
  let v = st >> 8 in
  let l = st & 255 in
  v == 0 ? st : ((v / 10) << 8) | (l + 1);

effect(mmap)
fn dec_rev_step(st:int, k:int, buf:int, base:int, l:int) -> int =
  k >= l ? st :
  let d = st - (st / 10) * 10 in
  let _s = buf_set_byte(buf, base + (l - 1 - k), 48 + d) in
  (st / 10) + (_s & 0);

effect(mmap, write)
fn emit_i64_ln(m:int, v:int) -> int =
  let buf = m + 1024 in
  let neg = v < 0 ? 1 : 0 in
  let mag = neg == 1 ? (0 - v) : v in
  let _m0 = neg == 1 ? buf_set_byte(buf, 0, 45) : 0 in
  let base = neg == 1 ? 1 : 0 in
  mag == 0 ?
    (let _0 = buf_set_byte(buf, base, 48) in
     let _1 = buf_set_byte(buf, base + 1, 10) in
     write_all(1, buf + ((_m0 + _0 + _1) & 0), base + 2)) :
    (let dl = iterate(dec_len_step, 24, (mag << 8) | 0) & 255 in
     let _r = iterate(dec_rev_step, dl, mag + (_m0 & 0), buf, base, dl) in
     let _nl = buf_set_byte(buf, base + dl, 10) in
     write_all(1, buf + ((_r + _nl) & 0), base + dl + 1));

// ---- String literals written directly into buffer ----
effect(mmap)
fn lit_err_usage(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,117)+buf_set_byte(b,6,115)+buf_set_byte(b,7,97)) & 0 in
  let _2 = (buf_set_byte(b,8,103)+buf_set_byte(b,9,101)+buf_set_byte(b,10,10)) & 0 in
  11 + ((_0+_1+_2) & 0);

effect(mmap)
fn lit_err_domain(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,100)+buf_set_byte(b,6,111)+buf_set_byte(b,7,109)) & 0 in
  let _2 = (buf_set_byte(b,8,97)+buf_set_byte(b,9,105)+buf_set_byte(b,10,110)+buf_set_byte(b,11,10)) & 0 in
  12 + ((_0+_1+_2) & 0);

effect(mmap)
fn lit_err_div0(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,100)+buf_set_byte(b,6,105)+buf_set_byte(b,7,118)) & 0 in
  let _2 = (buf_set_byte(b,8,48)+buf_set_byte(b,9,10)) & 0 in
  10 + ((_0+_1+_2) & 0);

effect(mmap)
fn lit_ok_st(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,82)+buf_set_byte(b,2,67)+buf_set_byte(b,3,95)) & 0 in
  let _1 = (buf_set_byte(b,4,77)+buf_set_byte(b,5,74)+buf_set_byte(b,6,83)+buf_set_byte(b,7,95)) & 0 in
  let _2 = (buf_set_byte(b,8,67)+buf_set_byte(b,9,82)+buf_set_byte(b,10,95)+buf_set_byte(b,11,80)) & 0 in
  let _3 = (buf_set_byte(b,12,65)+buf_set_byte(b,13,83)+buf_set_byte(b,14,83)+buf_set_byte(b,15,10)) & 0 in
  16 + ((_0+_1+_2+_3) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _0 = (buf_set_byte(b,0,103)+buf_set_byte(b,1,115)+buf_set_byte(b,2,95)+buf_set_byte(b,3,115)) & 0 in
  let _1 = (buf_set_byte(b,4,114)+buf_set_byte(b,5,99)+buf_set_byte(b,6,95)+buf_set_byte(b,7,109)) & 0 in
  let _2 = (buf_set_byte(b,8,106)+buf_set_byte(b,9,115)+buf_set_byte(b,10,95)+buf_set_byte(b,11,99)) & 0 in
  let _3 = (buf_set_byte(b,12,117)+buf_set_byte(b,13,114)+buf_set_byte(b,14,118)+buf_set_byte(b,15,101)) & 0 in
  let _4 = (buf_set_byte(b,16,95)+buf_set_byte(b,17,114)+buf_set_byte(b,18,97)+buf_set_byte(b,19,115)) & 0 in
  let _5 = (buf_set_byte(b,20,116)+buf_set_byte(b,21,101)+buf_set_byte(b,22,114)+buf_set_byte(b,23,95)) & 0 in
  let _6 = (buf_set_byte(b,24,99)+buf_set_byte(b,25,111)+buf_set_byte(b,26,114)+buf_set_byte(b,27,101)) & 0 in
  let _7 = buf_set_byte(b,28,10) in
  29 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

// ---- Pure-GS kernels (Batch 2) ----

fn iabs(x:int) -> int = x < 0 ? (0 - x) : x;

// 1. native-curve (EPS = 31)
fn gs_curve_defect(a:int, b:int, d:int) -> int = 3 * b - 2 * a - d;
fn gs_curve_mid(a:int, b:int, c:int, d:int) -> int = (a + b) + 2 * (b + c) + (c + d);
fn gs_curve_chord_diff(a:int, b:int, c:int, d:int, t:int, u:int) -> int =
  t * u * (u * gs_curve_defect(a, b, d) + t * gs_curve_defect(d, c, a));
fn gs_curve_quad_mid(a:int, b:int, c:int) -> int = (a + b) + (b + c);
fn gs_curve_round(n_in:int, d_in:int) -> int =
  let n = d_in < 0 ? (0 - n_in) : n_in in
  let d = d_in < 0 ? (0 - d_in) : d_in in
  n < 0 ? (0 - ((0 - n + d / 2) / d)) : ((n + d / 2) / d);
fn gs_cubic_flat_axis(a:int, b:int, c:int, d:int, den:int) -> int =
  let lim = 4 * 31 * den in
  (iabs(gs_curve_defect(a, b, d)) <= lim && iabs(gs_curve_defect(d, c, a)) <= lim) ? 1 : 0;
fn gs_rational_flat_axis(a:int, b:int, c:int, wa:int, wb:int, wc:int) -> int =
  let den = wa * wb * wc in
  let dev = 2 * b * wa * wc - a * wb * wc - c * wa * wb in
  iabs(dev) <= 2 * 31 * den ? 1 : 0;

// 2. native-raster-geometry
fn gs_rg_exact(v:int) -> int =
  (v >= -8388608 && v <= 8388607) ? 1 : 0;
fn gs_rg_encode(v:int) -> int = v + 8388608;
fn gs_rg_validate_band(band_x:int, tile_y:int, segments:int, sh:int) -> int =
  (band_x >= 0 && band_x <= 64512 &&
   tile_y >= 0 && tile_y <= 65535 &&
   segments >= 1 && segments <= 16 &&
   band_x + segments * 64 <= 65536 &&
   sh >= 1 && sh <= 64) ? 1 : 0;
fn rg_spans_step(st:int, x:int, low:int, high:int) -> int =
  let prev = st & 1 in
  let cnt = st >> 1 in
  let bit = x < 32 ? ((low >> x) & 1) : ((high >> (x - 32)) & 1) in
  let ncnt = (bit == 1 && prev == 0) ? (cnt + 1) : cnt in
  (ncnt << 1) | bit;
fn gs_rg_row_spans(low:int, high:int) -> int =
  iterate(rg_spans_step, 64, 0, low & 4294967295, high & 4294967295) >> 1;

// 3. native-raster-pixels
fn gs_rp_ramp_chan(c0:int, c1:int, t:int) -> int =
  (c0 * (255 - t) + c1 * t + 127) / 255;
fn gs_rp_pack_rgba(r:int, g:int, b:int, a:int) -> int =
  (r & 255) | ((g & 255) << 8) | ((b & 255) << 16) | ((a & 255) << 24);
fn gs_rp_validate_program(n:int, phase_end:int) -> int =
  (n >= 0 && n <= 256 && phase_end >= 6912 && phase_end <= 12224) ? 1 : 0;
fn gs_rp_src_over(src:int, dst:int, alpha:int) -> int =
  let inv = 255 - alpha in
  let out = src + (dst * inv + 127) / 255 in
  out > 255 ? 255 : out;

// 4. native-index-search
fn gs_idx_validate_window(count:int, entry_bytes:int, rows:int) -> int =
  (count >= 0 && count <= 256 &&
   entry_bytes >= 36 && entry_bytes <= 164 &&
   (entry_bytes - (entry_bytes / 4) * 4) == 0 &&
   rows >= 0 && rows <= 2048 &&
   rows * entry_bytes <= 65536) ? 1 : 0;
fn gs_idx_validate_req(i:int, lo:int, hi:int) -> int =
  (i >= 0 && i < 256 && lo >= 0 && hi >= lo && hi <= 2048) ? 1 : 0;
fn gs_idx_validate_mapped(rows:int, entry_bytes:int, cap:int) -> int =
  (rows >= 1 && rows <= 119304647 &&
   entry_bytes >= 36 && entry_bytes <= 164 &&
   (entry_bytes - (entry_bytes / 4) * 4) == 0 &&
   cap >= 1 && cap <= 65536) ? 1 : 0;
fn gs_idx_result_ok(val:int, lo:int, hi:int) -> int =
  val == 0 ? 1 : ((val > lo && val <= hi) ? 1 : 0);

// ---- Error emitters ----
effect(mmap, write)
fn err_usage(m:int) -> int =
  let b = m + 1536 in let n = lit_err_usage(b) in let _w = write_all(2, b, n) in 2 + (_w & 0);
effect(mmap, write)
fn err_domain(m:int) -> int =
  let b = m + 1536 in let n = lit_err_domain(b) in let _w = write_all(2, b, n) in 3 + (_w & 0);
effect(mmap, write)
fn err_div0(m:int) -> int =
  let b = m + 1536 in let n = lit_err_div0(b) in let _w = write_all(2, b, n) in 4 + (_w & 0);

// ---- Self-test ----
fn self_test_ok() -> int =
  let c1 = gs_curve_defect(0, 10, 0) == 30 && gs_curve_mid(0, 1, 2, 3) == 12 && gs_curve_quad_mid(1, 2, 3) == 8 ? 1 : 0 in
  let c2 = gs_curve_round(-7, 2) == -4 && gs_cubic_flat_axis(0, 10, 20, 30, 1) == 1 && gs_rational_flat_axis(0, 10, 20, 1, 1, 1) == 1 ? 1 : 0 in
  let g1 = gs_rg_exact(-8388608) == 1 && gs_rg_exact(8388608) == 0 && gs_rg_encode(0) == 8388608 ? 1 : 0 in
  let g2 = gs_rg_validate_band(0, 0, 1, 64) == 1 && gs_rg_row_spans(5, 0) == 2 ? 1 : 0 in
  let p1 = gs_rp_ramp_chan(0, 255, 128) == 128 && gs_rp_pack_rgba(1, 2, 3, 255) == 4278387201 ? 1 : 0 in
  let p2 = gs_rp_validate_program(16, 7000) == 1 && gs_rp_src_over(100, 100, 128) == 150 ? 1 : 0 in
  let i1 = gs_idx_validate_window(10, 36, 100) == 1 && gs_idx_validate_req(0, 5, 10) == 1 ? 1 : 0 in
  let i2 = gs_idx_validate_mapped(1000, 40, 4096) == 1 && gs_idx_result_ok(6, 5, 10) == 1 ? 1 : 0 in
  (c1 + c2 + g1 + g2 + p1 + p2 + i1 + i2) == 8 ? 1 : 0;

// ---- Fixed-length opcode matchers ----
effect(mmap)
fn eq2(s:int, a:int, b:int) -> int =
  (cstr_len(s) == 2 && buf_byte(s,0)==a && buf_byte(s,1)==b) ? 1 : 0;
effect(mmap)
fn eq4(s:int, a:int, b:int, c:int, d:int) -> int =
  (cstr_len(s) == 4 && buf_byte(s,0)==a && buf_byte(s,1)==b && buf_byte(s,2)==c && buf_byte(s,3)==d) ? 1 : 0;
effect(mmap)
fn eq5(s:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (cstr_len(s) == 5 && buf_byte(s,0)==a && buf_byte(s,1)==b && buf_byte(s,2)==c && buf_byte(s,3)==d && buf_byte(s,4)==e) ? 1 : 0;
effect(mmap)
fn eq6(s:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (cstr_len(s) == 6 && buf_byte(s,0)==a && buf_byte(s,1)==b && buf_byte(s,2)==c && buf_byte(s,3)==d && buf_byte(s,4)==e && buf_byte(s,5)==f) ? 1 : 0;
effect(mmap)
fn eq7(s:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (cstr_len(s) == 7 && buf_byte(s,0)==a && buf_byte(s,1)==b && buf_byte(s,2)==c && buf_byte(s,3)==d && buf_byte(s,4)==e && buf_byte(s,5)==f && buf_byte(s,6)==g) ? 1 : 0;
effect(mmap)
fn eq11_selftest(s:int) -> int =
  (cstr_len(s) == 11 && buf_byte(s,0)==45 && buf_byte(s,1)==45 && buf_byte(s,2)==115 && buf_byte(s,3)==101 && buf_byte(s,4)==108 && buf_byte(s,5)==102 && buf_byte(s,6)==45 && buf_byte(s,7)==116 && buf_byte(s,8)==101 && buf_byte(s,9)==115 && buf_byte(s,10)==116) ? 1 : 0;

effect(mmap)
fn get_arg_i64(m:int, idx:int, slot:int) -> int =
  parse_i64(cli_argv_ptr(idx), m + slot * 16);

effect(mmap)
fn arg_val(m:int, slot:int) -> int = rd_u64_le(m + slot * 16, 8);

effect(mmap, write)
fn run_op(m:int, argc:int, op:int) -> int =
  eq11_selftest(op) == 1 ?
    (self_test_ok() == 1 ?
      (let b = m + 1536 in let n = lit_ok_st(b) in let _w = write_all(1, b, n) in 0 + (_w & 0)) : 1) :
  (eq2(op,45,104)==1 || eq6(op,45,45,104,101,108,112)==1) ?
    (let b = m + 1536 in let n = lit_help(b) in let _w = write_all(1, b, n) in 0 + (_w & 0)) :
  // 1. native-curve
  eq4(op,99,100,101,102)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_curve_defect(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq4(op,99,109,105,100)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_curve_mid(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  eq6(op,99,99,104,111,114,100)==1 ?
    (argc != 8 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1 && get_arg_i64(m,6,4)==1 && get_arg_i64(m,7,5)==1) ?
       emit_i64_ln(m, gs_curve_chord_diff(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3), arg_val(m,4), arg_val(m,5))) : err_usage(m)) :
  eq5(op,99,113,109,105,100)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_curve_quad_mid(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq6(op,99,114,111,117,110,100)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       (arg_val(m,1) == 0 ? err_div0(m) : emit_i64_ln(m, gs_curve_round(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq5(op,99,102,108,97,116)==1 ?
    (argc != 7 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1 && get_arg_i64(m,6,4)==1) ?
       (arg_val(m,4) <= 0 ? err_domain(m) : emit_i64_ln(m, gs_cubic_flat_axis(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3), arg_val(m,4)))) : err_usage(m)) :
  eq5(op,114,102,108,97,116)==1 ?
    (argc != 8 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1 && get_arg_i64(m,6,4)==1 && get_arg_i64(m,7,5)==1) ?
       ((arg_val(m,3)<=0 || arg_val(m,4)<=0 || arg_val(m,5)<=0) ? err_domain(m) :
        emit_i64_ln(m, gs_rational_flat_axis(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3), arg_val(m,4), arg_val(m,5)))) : err_usage(m)) :
  // 2. native-raster-geometry
  eq7(op,114,103,101,120,97,99,116)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_rg_exact(arg_val(m,0))) : err_usage(m)) :
  eq5(op,114,103,101,110,99)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       (gs_rg_exact(arg_val(m,0)) == 0 ? err_domain(m) : emit_i64_ln(m, gs_rg_encode(arg_val(m,0)))) : err_usage(m)) :
  eq6(op,114,103,98,97,110,100)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_rg_validate_band(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  eq7(op,114,103,115,112,97,110,115)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,1)<0 || arg_val(m,0)>4294967295 || arg_val(m,1)>4294967295) ? err_domain(m) :
        emit_i64_ln(m, gs_rg_row_spans(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  // 3. native-raster-pixels
  eq6(op,114,112,114,97,109,112)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>255 || arg_val(m,1)<0 || arg_val(m,1)>255 || arg_val(m,2)<0 || arg_val(m,2)>255) ? err_domain(m) :
        emit_i64_ln(m, gs_rp_ramp_chan(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq6(op,114,112,112,97,99,107)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>255 || arg_val(m,1)<0 || arg_val(m,1)>255 || arg_val(m,2)<0 || arg_val(m,2)>255 || arg_val(m,3)<0 || arg_val(m,3)>255) ? err_domain(m) :
        emit_i64_ln(m, gs_rp_pack_rgba(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3)))) : err_usage(m)) :
  eq6(op,114,112,112,114,111,103)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       emit_i64_ln(m, gs_rp_validate_program(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq6(op,114,112,111,118,101,114)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>255 || arg_val(m,1)<0 || arg_val(m,1)>255 || arg_val(m,2)<0 || arg_val(m,2)>255) ? err_domain(m) :
        emit_i64_ln(m, gs_rp_src_over(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  // 4. native-index-search
  eq6(op,105,100,120,119,105,110)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_idx_validate_window(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq6(op,105,100,120,114,101,113)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_idx_validate_req(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq6(op,105,100,120,109,97,112)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_idx_validate_mapped(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq5(op,105,100,120,111,107)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_idx_result_ok(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  err_usage(m);

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(4096) in
  m <= 0 ? sys_exit(1) :
  (let argc = cli_argc() in
   argc < 2 ? sys_exit(err_usage(m)) :
   sys_exit(run_op(m, argc, cli_argv_ptr(1))));
