// Pure-GS zero-libc core unifying 4 unowned legacy src/*.mjs modules (Batch 3):
//   - src/native-linear.mjs       (linabs, lingcd, linflr, lincel, lincomb)
//   - src/native-module-index.mjs (dmgeo, dmspan, dmrange, dmkind, dmclz)
//   - src/native-semantics.mjs    (semseed, semcomb, semcmp, semflip)
//   - src/zero-dep-schema.mjs     (zlenok, znumok, zlenex, zoptok)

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
  let _2 = (buf_set_byte(b,8,70)+buf_set_byte(b,9,83)+buf_set_byte(b,10,95)+buf_set_byte(b,11,80)) & 0 in
  let _3 = (buf_set_byte(b,12,65)+buf_set_byte(b,13,83)+buf_set_byte(b,14,83)+buf_set_byte(b,15,10)) & 0 in
  16 + ((_0+_1+_2+_3) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _0 = (buf_set_byte(b,0,103)+buf_set_byte(b,1,115)+buf_set_byte(b,2,95)+buf_set_byte(b,3,115)) & 0 in
  let _1 = (buf_set_byte(b,4,114)+buf_set_byte(b,5,99)+buf_set_byte(b,6,95)+buf_set_byte(b,7,109)) & 0 in
  let _2 = (buf_set_byte(b,8,106)+buf_set_byte(b,9,115)+buf_set_byte(b,10,95)+buf_set_byte(b,11,102)) & 0 in
  let _3 = (buf_set_byte(b,12,114)+buf_set_byte(b,13,111)+buf_set_byte(b,14,110)+buf_set_byte(b,15,116)) & 0 in
  let _4 = (buf_set_byte(b,16,101)+buf_set_byte(b,17,110)+buf_set_byte(b,18,100)+buf_set_byte(b,19,95)) & 0 in
  let _5 = (buf_set_byte(b,20,115)+buf_set_byte(b,21,99)+buf_set_byte(b,22,104)+buf_set_byte(b,23,101)) & 0 in
  let _6 = (buf_set_byte(b,24,109)+buf_set_byte(b,25,97)+buf_set_byte(b,26,95)+buf_set_byte(b,27,99)) & 0 in
  let _7 = (buf_set_byte(b,28,111)+buf_set_byte(b,29,114)+buf_set_byte(b,30,101)+buf_set_byte(b,31,10)) & 0 in
  32 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

// ---- Pure-GS kernels (Batch 3) ----

// 1. native-linear
fn gs_lin_abs(x:int) -> int = x < 0 ? (0 - x) : x;

fn gcd_step(st:int, _k:int) -> int =
  let a = st >> 32 in
  let b = st & 4294967295 in
  b == 0 ? st :
  (let r = a - (a / b) * b in
   (b << 32) | r);

fn gs_lin_gcd(a_in:int, b_in:int) -> int =
  let a = gs_lin_abs(a_in) & 4294967295 in
  let b = gs_lin_abs(b_in) & 4294967295 in
  iterate(gcd_step, 64, (a << 32) | b) >> 32;

fn gs_lin_floor(a:int, b:int) -> int =
  let q = a / b in
  let r = a - q * b in
  (a < 0 && r != 0) ? (q - 1) : q;

fn gs_lin_ceil(a:int, b:int) -> int =
  0 - gs_lin_floor(0 - a, b);

fn gs_lin_comb(a:int, b:int, c:int, d:int) -> int = a * c + b * d;

// 2. native-module-index
fn gs_dm_geo(n:int, count:int, total:int, status:int) -> int =
  (status == 1 && n >= 0 && count >= 0 && count <= 2 * n && total >= 0 && total <= count) ? 1 : 0;

fn gs_dm_span(start:int, end_p:int, src_len:int) -> int =
  (start >= 0 && end_p > start && end_p <= src_len) ? 1 : 0;

fn gs_dm_range(a:int, b:int, n:int) -> int =
  (a >= 0 && b > a && b <= n) ? 1 : 0;

fn gs_dm_kind(kind:int) -> int =
  (kind >= 10 && kind <= 15) ? 1 : 0;

fn gs_dm_clause(kind:int, tok:int, sig_end:int, a:int) -> int =
  (kind >= 13 && kind <= 15 && tok >= sig_end && a == tok + 1) ? 1 : 0;

// 3. native-semantics
fn gs_sem_seed(seed_type:int, seed_val:int) -> int =
  seed_type == 1 ? seed_val :
  seed_type == 2 ? (seed_val != 0 ? 1 : 0) :
  -1;

fn gs_sem_comb(combine:int) -> int =
  (combine >= 1 && combine <= 6) ? 1 : 0;

fn gs_sem_cmp(op:int) -> int =
  op == 5 ? 3 :
  op == 6 ? 4 :
  op;

fn gs_sem_flip(op:int) -> int =
  (op == 1 || op == 2 || op == 5 || op == 6) ? 1 : 0;

// 4. zero-dep-schema
fn gs_z_len_ok(len:int, min_v:int, max_v:int) -> int =
  let lo_ok = (min_v < 0 || len >= min_v) ? 1 : 0 in
  let hi_ok = (max_v < 0 || len <= max_v) ? 1 : 0 in
  (len >= 0 && lo_ok == 1 && hi_ok == 1) ? 1 : 0;

fn gs_z_num_ok(val:int, min_v:int, max_v:int, excl_zero:int) -> int =
  let ex_ok = (excl_zero == 0 || val > 0) ? 1 : 0 in
  (val >= min_v && val <= max_v && ex_ok == 1) ? 1 : 0;

fn gs_z_len_exact(len:int, exact:int) -> int =
  (exact >= 0 && len == exact) ? 1 : 0;

fn gs_z_opt_ok(present:int, nullable:int, optional:int) -> int =
  present == 1 ? 1 :
  present == 0 ? (optional == 1 ? 1 : 0) :
  present == 2 ? (nullable == 1 ? 1 : 0) : 0;

// ---- Error emitters ----
effect(mmap, write)
fn err_usage(m:int) -> int =
  let b = m + 1536 in let n = lit_err_usage(b) in let _w = write_all(2, b, n) in 2 + (_w & 0);
effect(mmap, write)
fn err_domain(m:int) -> int =
  let b = m + 1536 in let n = lit_err_domain(b) in let _w = write_all(2, b, n) in 3 + (_w & 0);

// ---- Self-test ----
fn self_test_ok() -> int =
  let l1 = gs_lin_abs(-42) == 42 && gs_lin_gcd(48, 18) == 6 && gs_lin_floor(-7, 2) == -4 && gs_lin_ceil(-7, 2) == -3 ? 1 : 0 in
  let l2 = gs_lin_comb(3, 4, 5, 6) == 39 ? 1 : 0 in
  let d1 = gs_dm_geo(10, 15, 5, 1) == 1 && gs_dm_span(2, 8, 10) == 1 && gs_dm_range(1, 5, 10) == 1 ? 1 : 0 in
  let d2 = gs_dm_kind(13) == 1 && gs_dm_clause(14, 5, 5, 6) == 1 ? 1 : 0 in
  let s1 = gs_sem_seed(1, 7) == 7 && gs_sem_seed(2, 5) == 1 && gs_sem_seed(3, 0) == -1 && gs_sem_comb(6) == 1 ? 1 : 0 in
  let s2 = gs_sem_cmp(5) == 3 && gs_sem_cmp(6) == 4 && gs_sem_flip(5) == 1 && gs_sem_flip(3) == 0 ? 1 : 0 in
  let z1 = gs_z_len_ok(5, 1, 10) == 1 && gs_z_num_ok(5, 0, 10, 1) == 1 && gs_z_len_exact(4, 4) == 1 && gs_z_opt_ok(2, 1, 0) == 1 ? 1 : 0 in
  (l1 + l2 + d1 + d2 + s1 + s2 + z1) == 7 ? 1 : 0;

// ---- Fixed-length opcode matchers ----
effect(mmap)
fn eq2(s:int, a:int, b:int) -> int =
  (cstr_len(s) == 2 && buf_byte(s,0)==a && buf_byte(s,1)==b) ? 1 : 0;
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
  // 1. native-linear
  eq6(op,108,105,110,97,98,115)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_lin_abs(arg_val(m,0))) : err_usage(m)) :
  eq6(op,108,105,110,103,99,100)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ? emit_i64_ln(m, gs_lin_gcd(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq6(op,108,105,110,102,108,114)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       (arg_val(m,1) <= 0 ? err_domain(m) : emit_i64_ln(m, gs_lin_floor(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq6(op,108,105,110,99,101,108)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       (arg_val(m,1) <= 0 ? err_domain(m) : emit_i64_ln(m, gs_lin_ceil(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq7(op,108,105,110,99,111,109,98)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_lin_comb(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  // 2. native-module-index
  eq5(op,100,109,103,101,111)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_dm_geo(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  eq6(op,100,109,115,112,97,110)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_dm_span(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq7(op,100,109,114,97,110,103,101)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_dm_range(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq6(op,100,109,107,105,110,100)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_dm_kind(arg_val(m,0))) : err_usage(m)) :
  eq5(op,100,109,99,108,122)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_dm_clause(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  // 3. native-semantics
  eq7(op,115,101,109,115,101,101,100)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<1 || arg_val(m,0)>3) ? err_domain(m) : emit_i64_ln(m, gs_sem_seed(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq7(op,115,101,109,99,111,109,98)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_sem_comb(arg_val(m,0))) : err_usage(m)) :
  eq6(op,115,101,109,99,109,112)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       ((arg_val(m,0)<1 || arg_val(m,0)>6) ? err_domain(m) : emit_i64_ln(m, gs_sem_cmp(arg_val(m,0)))) : err_usage(m)) :
  eq7(op,115,101,109,102,108,105,112)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_sem_flip(arg_val(m,0))) : err_usage(m)) :
  // 4. zero-dep-schema
  eq6(op,122,108,101,110,111,107)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_z_len_ok(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq6(op,122,110,117,109,111,107)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_z_num_ok(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  eq6(op,122,108,101,110,101,120)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ? emit_i64_ln(m, gs_z_len_exact(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq6(op,122,111,112,116,111,107)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_z_opt_ok(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  err_usage(m);

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(4096) in
  m <= 0 ? sys_exit(1) :
  (let argc = cli_argc() in
   argc < 2 ? sys_exit(err_usage(m)) :
   sys_exit(run_op(m, argc, cli_argv_ptr(1))));
