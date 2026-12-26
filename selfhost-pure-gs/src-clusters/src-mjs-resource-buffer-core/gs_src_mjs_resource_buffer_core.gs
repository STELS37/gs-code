// Pure-GS zero-libc core unifying 5 unowned legacy src/*.mjs modules (Batch 5):
//   - src/native-material.mjs       (matrng, matblend, matinv, matphase)
//   - src/native-ordered-page.mjs   (opbounds, opaddr, oprank, opnarrow)
//   - src/native-path.mjs           (ptarity, ptcoord, ptnext, ptclosed)
//   - src/native-source-view.mjs    (svisws, svidstart, svidpart, svloc)
//   - src/native-record-buffer.mjs  (rbext, rbfidx, rbulen, rbslen)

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
fn lit_ok_st(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,82)+buf_set_byte(b,2,67)+buf_set_byte(b,3,95)) & 0 in
  let _1 = (buf_set_byte(b,4,77)+buf_set_byte(b,5,74)+buf_set_byte(b,6,83)+buf_set_byte(b,7,95)) & 0 in
  let _2 = (buf_set_byte(b,8,82)+buf_set_byte(b,9,66)+buf_set_byte(b,10,95)+buf_set_byte(b,11,80)) & 0 in
  let _3 = (buf_set_byte(b,12,65)+buf_set_byte(b,13,83)+buf_set_byte(b,14,83)+buf_set_byte(b,15,10)) & 0 in
  16 + ((_0+_1+_2+_3) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _0 = (buf_set_byte(b,0,103)+buf_set_byte(b,1,115)+buf_set_byte(b,2,95)+buf_set_byte(b,3,115)) & 0 in
  let _1 = (buf_set_byte(b,4,114)+buf_set_byte(b,5,99)+buf_set_byte(b,6,95)+buf_set_byte(b,7,109)) & 0 in
  let _2 = (buf_set_byte(b,8,106)+buf_set_byte(b,9,115)+buf_set_byte(b,10,95)+buf_set_byte(b,11,114)) & 0 in
  let _3 = (buf_set_byte(b,12,101)+buf_set_byte(b,13,115)+buf_set_byte(b,14,111)+buf_set_byte(b,15,117)) & 0 in
  let _4 = (buf_set_byte(b,16,114)+buf_set_byte(b,17,99)+buf_set_byte(b,18,101)+buf_set_byte(b,19,95)) & 0 in
  let _5 = (buf_set_byte(b,20,98)+buf_set_byte(b,21,117)+buf_set_byte(b,22,102)+buf_set_byte(b,23,102)) & 0 in
  let _6 = (buf_set_byte(b,24,101)+buf_set_byte(b,25,114)+buf_set_byte(b,26,95)+buf_set_byte(b,27,99)) & 0 in
  let _7 = (buf_set_byte(b,28,111)+buf_set_byte(b,29,114)+buf_set_byte(b,30,101)+buf_set_byte(b,31,10)) & 0 in
  32 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

// ---- Pure-GS kernels (Batch 5) ----

// 1. native-material
fn ceil_range_step(r:int, a:int) -> int =
  (r * (255 - a) + 254) / 255;

fn gs_mat_range(a1:int, a2:int, a3:int) -> int =
  ceil_range_step(ceil_range_step(ceil_range_step(255, a1), a2), a3);

fn gs_mat_blend(src:int, dst:int, a:int) -> int =
  (src * a + dst * (255 - a) + 127) / 255;

fn ceil_div_pos(num:int, den:int) -> int =
  num > 0 ? ((num + den - 1) / den) : (0 - ((0 - num) / den));

fn gs_mat_inv(thresh:int, src:int, a:int) -> int =
  ceil_div_pos(thresh * 255 - src * a - 127, 255 - a);

fn gs_mat_phase(n:int, d:int) -> int =
  d == 0 ? 0 :
  n <= 0 ? 0 :
  n >= d ? 255 :
  (n * 255 + (d / 2)) / d;

// 2. native-ordered-page
fn gs_op_bounds(n:int, start:int, stride:int, len:int) -> int =
  (n >= 0 && n <= 128 &&
   (start == 0 || start == 1) &&
   (stride == 1 || stride == 2) &&
   len >= 0 && len <= 128 &&
   (n == 0 || start + stride * (n - 1) < len)) ? 1 : 0;

fn gs_op_addr(start:int, stride:int, idx:int) -> int =
  start + stride * idx;

fn gs_op_rank(a:int, b:int, c:int, needle:int, upper:int) -> int =
  upper == 0 ?
    ((a < needle ? 1 : 0) + (b < needle ? 1 : 0) + (c < needle ? 1 : 0)) :
    ((a <= needle ? 1 : 0) + (b <= needle ? 1 : 0) + (c <= needle ? 1 : 0));

fn gs_op_narrow(v:int) -> int =
  (v >= -2147483648 && v <= 2147483647) ? 1 : 0;

// 3. native-path
fn gs_pt_arity(kind:int) -> int =
  kind == 0 ? 2 :
  kind == 1 ? 2 :
  kind == 2 ? 6 :
  kind == 3 ? 0 : -1;

fn gs_pt_coord(idx:int) -> int =
  let q = idx / 2 in
  q * 10 + (idx - q * 2);

fn gs_pt_next(state:int, kind:int) -> int =
  let open = state & 1 in
  let drawing = (state >> 1) & 1 in
  kind == 0 ? (open == 1 ? 0 : 5) :
  (kind == 1 || kind == 2) ? (open == 0 ? 0 : 7) :
  kind == 3 ? ((open == 0 || drawing == 0) ? 0 : 4) : 0;

fn gs_pt_closed(state:int) -> int =
  ((state & 4) != 0 && (state & 1) == 0) ? 1 : 0;

// 4. native-source-view
fn gs_sv_isws(c:int) -> int =
  (c == 9 || c == 10 || c == 11 || c == 12 || c == 13 || c == 32) ? 1 : 0;

fn gs_sv_idstart(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95 || c == 36) ? 1 : 0;

fn gs_sv_idpart(c:int) -> int =
  (gs_sv_idstart(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

fn gs_sv_loc(tag:int) -> int =
  (tag >= 0 && tag <= 6) ? (1 + (tag << 2)) : 0;

// 5. native-record-buffer
fn gs_rb_ext(n:int) -> int = n;
fn gs_rb_fidx(e:int, stride:int) -> int = e * stride;

fn uleb_step(st:int, _k:int) -> int =
  let v = st >> 8 in
  let l = st & 255 in
  v == 0 ? st : (((v >> 7) << 8) | (l + 1));

fn gs_rb_uleb_len(n:int) -> int =
  n < 128 ? 1 : (1 + (iterate(uleb_step, 10, ((n >> 7) << 8) | 0) & 255));

fn gs_rb_sleb_len(n:int) -> int =
  let mag = n >= 0 ? n : (0 - 1 - n) in
  mag < 64 ? 1 : (1 + (iterate(uleb_step, 10, ((mag >> 6) << 8) | 0) & 255));

// ---- Exact CLI string comparators ----
effect(mmap)
fn eq2(p:int, a:int, b:int) -> int =
  (buf_byte(p,0)==a && buf_byte(p,1)==b && buf_byte(p,2)==0) ? 1 : 0;

effect(mmap)
fn eq5(p:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (buf_byte(p,0)==a && buf_byte(p,1)==b && buf_byte(p,2)==c && buf_byte(p,3)==d &&
   buf_byte(p,4)==e && buf_byte(p,5)==0) ? 1 : 0;

effect(mmap)
fn eq6(p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (buf_byte(p,0)==a && buf_byte(p,1)==b && buf_byte(p,2)==c && buf_byte(p,3)==d &&
   buf_byte(p,4)==e && buf_byte(p,5)==f && buf_byte(p,6)==0) ? 1 : 0;

effect(mmap)
fn eq7(p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (buf_byte(p,0)==a && buf_byte(p,1)==b && buf_byte(p,2)==c && buf_byte(p,3)==d &&
   buf_byte(p,4)==e && buf_byte(p,5)==f && buf_byte(p,6)==g && buf_byte(p,7)==0) ? 1 : 0;

effect(mmap)
fn eq8(p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  (buf_byte(p,0)==a && buf_byte(p,1)==b && buf_byte(p,2)==c && buf_byte(p,3)==d &&
   buf_byte(p,4)==e && buf_byte(p,5)==f && buf_byte(p,6)==g && buf_byte(p,7)==h && buf_byte(p,8)==0) ? 1 : 0;

effect(mmap)
fn eq9(p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, i:int) -> int =
  (buf_byte(p,0)==a && buf_byte(p,1)==b && buf_byte(p,2)==c && buf_byte(p,3)==d &&
   buf_byte(p,4)==e && buf_byte(p,5)==f && buf_byte(p,6)==g && buf_byte(p,7)==h &&
   buf_byte(p,8)==i && buf_byte(p,9)==0) ? 1 : 0;

effect(mmap)
fn eq11(p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, i:int, j:int, k:int) -> int =
  (buf_byte(p,0)==a && buf_byte(p,1)==b && buf_byte(p,2)==c && buf_byte(p,3)==d &&
   buf_byte(p,4)==e && buf_byte(p,5)==f && buf_byte(p,6)==g && buf_byte(p,7)==h &&
   buf_byte(p,8)==i && buf_byte(p,9)==j && buf_byte(p,10)==k && buf_byte(p,11)==0) ? 1 : 0;

effect(mmap)
fn get_arg_i64(m:int, idx:int, slot:int) -> int =
  parse_i64(cli_argv_ptr(idx), m + 256 + slot * 16);

effect(mmap)
fn arg_val(m:int, slot:int) -> int =
  rd_u64_le(m, 256 + slot * 16 + 8);

effect(mmap, write)
fn err_usage(m:int) -> int =
  let n = lit_err_usage(m + 1024) in
  let _w = write_all(2, m + 1024, n) in 2 + (_w & 0);

effect(mmap, write)
fn err_domain(m:int) -> int =
  let n = lit_err_domain(m + 1024) in
  let _w = write_all(2, m + 1024, n) in 3 + (_w & 0);

// ---- Built-in self-test ----
fn run_self_test() -> int =
  let ok =
    (gs_mat_range(0, 0, 0) == 255 ? 1 : 0) +
    (gs_mat_range(255, 0, 0) == 0 ? 1 : 0) +
    (gs_mat_blend(255, 0, 128) == 128 ? 1 : 0) +
    (gs_mat_inv(128, 255, 128) == -1 ? 1 : 0) +
    (gs_mat_phase(50, 100) == 128 ? 1 : 0) +
    (gs_op_bounds(4, 1, 2, 8) == 1 ? 1 : 0) +
    (gs_op_bounds(4, 1, 2, 7) == 0 ? 1 : 0) +
    (gs_op_addr(1, 2, 3) == 7 ? 1 : 0) +
    (gs_op_rank(10, 20, 20, 20, 0) == 1 ? 1 : 0) +
    (gs_op_rank(10, 20, 20, 20, 1) == 3 ? 1 : 0) +
    (gs_op_narrow(2147483647) == 1 ? 1 : 0) +
    (gs_op_narrow(2147483648) == 0 ? 1 : 0) +
    (gs_pt_arity(2) == 6 ? 1 : 0) +
    (gs_pt_coord(5) == 21 ? 1 : 0) +
    (gs_pt_closed(gs_pt_next(gs_pt_next(gs_pt_next(0, 0), 1), 3)) == 1 ? 1 : 0) +
    (gs_sv_isws(32) == 1 ? 1 : 0) +
    (gs_sv_idstart(95) == 1 ? 1 : 0) +
    (gs_sv_idpart(55) == 1 ? 1 : 0) +
    (gs_sv_loc(2) == 9 ? 1 : 0) +
    (gs_rb_ext(1024) == 1024 ? 1 : 0) +
    (gs_rb_fidx(7, 16) == 112 ? 1 : 0) +
    (gs_rb_uleb_len(128) == 2 ? 1 : 0) +
    (gs_rb_sleb_len(-65) == 2 ? 1 : 0) +
    (gs_rb_sleb_len(-64) == 1 ? 1 : 0) in
  ok == 24 ? 0 : 1;

// ---- Dispatcher ----
effect(mmap, write)
fn run_op(m:int, argc:int, op:int) -> int =
  eq6(op,45,45,104,101,108,112)==1 || eq2(op,45,104)==1 ?
    (let n = lit_help(m + 1024) in write_all(1, m + 1024, n)) :
  eq11(op,45,45,115,101,108,102,45,116,101,115,116)==1 ?
    (run_self_test()==0 ? (let n = lit_ok_st(m + 1024) in write_all(1, m + 1024, n)) : err_domain(m)) :
  // 1. native-material
  eq6(op,109,97,116,114,110,103)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>255 || arg_val(m,1)<0 || arg_val(m,1)>255 || arg_val(m,2)<0 || arg_val(m,2)>255) ?
         err_domain(m) : emit_i64_ln(m, gs_mat_range(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq8(op,109,97,116,98,108,101,110,100)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>255 || arg_val(m,1)<0 || arg_val(m,1)>255 || arg_val(m,2)<0 || arg_val(m,2)>255) ?
         err_domain(m) : emit_i64_ln(m, gs_mat_blend(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq6(op,109,97,116,105,110,118)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>255 || arg_val(m,1)<0 || arg_val(m,1)>255 || arg_val(m,2)<0 || arg_val(m,2)>=255) ?
         err_domain(m) : emit_i64_ln(m, gs_mat_inv(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq8(op,109,97,116,112,104,97,115,101)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       (arg_val(m,1)<0 ? err_domain(m) : emit_i64_ln(m, gs_mat_phase(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  // 2. native-ordered-page
  eq8(op,111,112,98,111,117,110,100,115)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_op_bounds(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  eq6(op,111,112,97,100,100,114)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       (((arg_val(m,0)!=0 && arg_val(m,0)!=1) || (arg_val(m,1)!=1 && arg_val(m,1)!=2) || arg_val(m,2)<0 || arg_val(m,2)>=128) ?
         err_domain(m) : emit_i64_ln(m, gs_op_addr(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq6(op,111,112,114,97,110,107)==1 ?
    (argc != 7 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1 && get_arg_i64(m,6,4)==1) ?
       emit_i64_ln(m, gs_op_rank(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3), arg_val(m,4))) : err_usage(m)) :
  eq8(op,111,112,110,97,114,114,111,119)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_op_narrow(arg_val(m,0))) : err_usage(m)) :
  // 3. native-path
  eq7(op,112,116,97,114,105,116,121)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       ((arg_val(m,0)<0 || arg_val(m,0)>3) ? err_domain(m) : emit_i64_ln(m, gs_pt_arity(arg_val(m,0)))) : err_usage(m)) :
  eq7(op,112,116,99,111,111,114,100)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       (arg_val(m,0)<0 ? err_domain(m) : emit_i64_ln(m, gs_pt_coord(arg_val(m,0)))) : err_usage(m)) :
  eq6(op,112,116,110,101,120,116)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>7 || arg_val(m,1)<0 || arg_val(m,1)>3) ?
         err_domain(m) : emit_i64_ln(m, gs_pt_next(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq8(op,112,116,99,108,111,115,101,100)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       ((arg_val(m,0)<0 || arg_val(m,0)>7) ? err_domain(m) : emit_i64_ln(m, gs_pt_closed(arg_val(m,0)))) : err_usage(m)) :
  // 4. native-source-view
  eq6(op,115,118,105,115,119,115)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_sv_isws(arg_val(m,0))) : err_usage(m)) :
  eq9(op,115,118,105,100,115,116,97,114,116)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_sv_idstart(arg_val(m,0))) : err_usage(m)) :
  eq8(op,115,118,105,100,112,97,114,116)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_sv_idpart(arg_val(m,0))) : err_usage(m)) :
  eq5(op,115,118,108,111,99)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_sv_loc(arg_val(m,0))) : err_usage(m)) :
  // 5. native-record-buffer
  eq5(op,114,98,101,120,116)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       ((arg_val(m,0)<0 || arg_val(m,0)>2147483648) ? err_domain(m) : emit_i64_ln(m, gs_rb_ext(arg_val(m,0)))) : err_usage(m)) :
  eq6(op,114,98,102,105,100,120)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,1)<1) ? err_domain(m) : emit_i64_ln(m, gs_rb_fidx(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq6(op,114,98,117,108,101,110)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       (arg_val(m,0)<0 ? err_domain(m) : emit_i64_ln(m, gs_rb_uleb_len(arg_val(m,0)))) : err_usage(m)) :
  eq6(op,114,98,115,108,101,110)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_rb_sleb_len(arg_val(m,0))) : err_usage(m)) :
  err_usage(m);

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(4096) in
  m <= 0 ? sys_exit(1) :
  (let argc = cli_argc() in
   argc < 2 ? sys_exit(err_usage(m)) :
   sys_exit(run_op(m, argc, cli_argv_ptr(1))));
