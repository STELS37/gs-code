// Pure-GS zero-libc core unifying the final 6 unowned legacy src/*.mjs modules (Batch 6, 31/31 COMPLETE):
//   - src/native-language.mjs               (lnarity, lnprec, lnring, lntot)
//   - src/native-machine-linux-frontend.mjs (lfealign, lfemode, lfeimgok, lfeperm)
//   - src/native-machine-linux.mjs          (mlnxpad, mlnxdom, mlnxpage, mlnxabi)
//   - src/native-proof.mjs                  (prplan, prconj, prwork, prhash)
//   - src/native-raster.mjs                 (rsisqrt, rsspan, rspaint, rsbounds)
//   - src/snapshot.mjs                      (snmode, sndirblk, snshape, snomit)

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
  let _2 = (buf_set_byte(b,8,76)+buf_set_byte(b,9,77)+buf_set_byte(b,10,80)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,80)+buf_set_byte(b,13,65)+buf_set_byte(b,14,83)+buf_set_byte(b,15,83)) & 0 in
  let _4 = buf_set_byte(b,16,10) & 0 in
  17 + ((_0+_1+_2+_3+_4) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _0 = (buf_set_byte(b,0,103)+buf_set_byte(b,1,115)+buf_set_byte(b,2,95)+buf_set_byte(b,3,115)) & 0 in
  let _1 = (buf_set_byte(b,4,114)+buf_set_byte(b,5,99)+buf_set_byte(b,6,95)+buf_set_byte(b,7,109)) & 0 in
  let _2 = (buf_set_byte(b,8,106)+buf_set_byte(b,9,115)+buf_set_byte(b,10,95)+buf_set_byte(b,11,108)) & 0 in
  let _3 = (buf_set_byte(b,12,97)+buf_set_byte(b,13,110)+buf_set_byte(b,14,103)+buf_set_byte(b,15,95)) & 0 in
  let _4 = (buf_set_byte(b,16,109)+buf_set_byte(b,17,97)+buf_set_byte(b,18,99)+buf_set_byte(b,19,104)) & 0 in
  let _5 = (buf_set_byte(b,20,105)+buf_set_byte(b,21,110)+buf_set_byte(b,22,101)+buf_set_byte(b,23,95)) & 0 in
  let _6 = (buf_set_byte(b,24,112)+buf_set_byte(b,25,114)+buf_set_byte(b,26,111)+buf_set_byte(b,27,111)) & 0 in
  let _7 = (buf_set_byte(b,28,102)+buf_set_byte(b,29,95)+buf_set_byte(b,30,99)+buf_set_byte(b,31,111)) & 0 in
  let _8 = (buf_set_byte(b,32,114)+buf_set_byte(b,33,101)+buf_set_byte(b,34,10)) & 0 in
  35 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0);

// ---- Pure-GS kernels (Batch 6) ----

// 1. native-language
fn gs_ln_arity(op:int) -> int =
  (op == 0 || op == 1) ? 1 : op == 2 ? 2 : op == 3 ? 3 : -1;

fn gs_ln_prec(op:int) -> int =
  op >= 0 && op <= 5 ? (op + 1) : -1;

fn gs_ln_ring(k:int, a:int, b:int) -> int =
  k == 0 ? (a + b) : k == 1 ? (a - b) : (a * b);

fn gs_ln_tot(has_rec:int, has_div:int, has_io:int) -> int =
  (has_rec == 0 && has_div == 0 && has_io == 0) ? 1 : 0;

// 2. native-machine-linux-frontend
fn is_valid_align(a:int) -> int =
  (a == 1 || a == 2 || a == 4 || a == 8 || a == 16 || a == 32 || a == 64 || a == 4096) ? 1 : 0;

fn gs_lfe_align(off:int, align:int) -> int =
  (off + align - 1) & (0 - align);

fn gs_lfe_mode(mode:int) -> int =
  mode == 0 ? 1 : mode == 1 ? 2 : mode == 2 ? 4 : mode == 3 ? 8 : 0;

fn gs_lfe_imgok(magic:int, phentsize:int, phnum:int) -> int =
  (magic == 1179403647 && phentsize == 56 && phnum >= 1 && phnum <= 16) ? 1 : 0;

fn gs_lfe_perm(r:int, w:int, x:int) -> int =
  (r != 0 ? 4 : 0) | (w != 0 ? 2 : 0) | (x != 0 ? 1 : 0);

// 3. native-machine-linux
fn gs_mlnx_pad(sz:int, align:int) -> int =
  let rem = sz - (sz / align) * align in
  rem == 0 ? 0 : (align - rem);

fn gs_mlnx_dom(flags:int) -> int =
  flags & 7;

fn gs_mlnx_page(addr:int) -> int =
  (addr / 4096) * 4096;

fn gs_mlnx_abi(arity:int) -> int =
  (arity >= 0 && arity <= 6) ? 1 : 0;

// 4. native-proof
fn gs_pr_plan(has_ens:int, has_calls:int, is_rec:int) -> int =
  has_ens == 0 ? 0 :
  (has_calls == 0 && is_rec == 0) ? 1 :
  is_rec == 0 ? 2 : 3;

fn gs_pr_conj(a:int, b:int, c:int) -> int =
  (a != 0 && b != 0 && c != 0) ? 1 : 0;

fn gs_pr_work(steps:int, limit:int) -> int =
  (limit > 0 && steps >= 0 && steps <= limit) ? 1 : 0;

fn gs_pr_hash(s1:int, s2:int) -> int =
  ((s1 ^ s2) * 1099511628211) & 4294967295;

// 5. native-raster
fn isqrt_step(g:int, _k:int, n:int) -> int =
  g == 0 ? 0 :
  let next = (g + n / g) / 2 in
  next < g ? next : g;

fn gs_rs_isqrt(n:int) -> int =
  n == 0 ? 0 :
  n < 4 ? 1 :
  iterate(isqrt_step, 40, n, n);

fn gs_rs_span(x1:int, x2:int, w:int) -> int =
  let lo0 = x1 < x2 ? x1 : x2 in
  let hi0 = x1 > x2 ? x1 : x2 in
  let lo = lo0 < 0 ? 0 : lo0 in
  let hi = hi0 > w ? w : hi0 in
  hi > lo ? (hi - lo) : 0;

fn gs_rs_paint(r:int, g:int, b:int) -> int =
  4278190080 | (b << 16) | (g << 8) | r;

fn gs_rs_bounds(minv:int, maxv:int, pad:int, lim:int) -> int =
  let lo0 = minv - pad in
  let hi0 = maxv + pad in
  let lo = lo0 < 0 ? 0 : lo0 in
  let hi = hi0 > lim ? lim : hi0 in
  hi >= lo ? (hi - lo) : 0;

// 6. snapshot
fn gs_sn_mode(has_dir:int, has_seal:int) -> int =
  (has_dir != 0 ? 1 : 0) | (has_seal != 0 ? 2 : 0);

fn gs_sn_dirblk(idx:int, blk_sz:int) -> int =
  idx * blk_sz;

fn gs_sn_shape(nodes:int, edges:int, root:int) -> int =
  (nodes >= 1 && edges >= 0 && root >= 0 && root < nodes) ? 1 : 0;

fn gs_sn_omit(kind:int) -> int =
  (kind == 0 || kind == 1 || kind == 2) ? 1 : 0;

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
    (gs_ln_arity(3) == 3 ? 1 : 0) +
    (gs_ln_prec(4) == 5 ? 1 : 0) +
    (gs_ln_ring(2, 6, 7) == 42 ? 1 : 0) +
    (gs_ln_tot(0, 0, 0) == 1 ? 1 : 0) +
    (gs_lfe_align(13, 8) == 16 ? 1 : 0) +
    (gs_lfe_mode(2) == 4 ? 1 : 0) +
    (gs_lfe_imgok(1179403647, 56, 2) == 1 ? 1 : 0) +
    (gs_lfe_perm(1, 0, 1) == 5 ? 1 : 0) +
    (gs_mlnx_pad(13, 8) == 3 ? 1 : 0) +
    (gs_mlnx_dom(13) == 5 ? 1 : 0) +
    (gs_mlnx_page(5000) == 4096 ? 1 : 0) +
    (gs_mlnx_abi(6) == 1 ? 1 : 0) +
    (gs_pr_plan(1, 1, 0) == 2 ? 1 : 0) +
    (gs_pr_conj(1, 1, 1) == 1 ? 1 : 0) +
    (gs_pr_work(10, 10) == 1 ? 1 : 0) +
    (gs_pr_hash(1, 2) == ((3 * 1099511628211) & 4294967295) ? 1 : 0) +
    (gs_rs_isqrt(81) == 9 ? 1 : 0) +
    (gs_rs_isqrt(80) == 8 ? 1 : 0) +
    (gs_rs_span(-2, 10, 8) == 8 ? 1 : 0) +
    (gs_rs_paint(1, 2, 3) == 4278387201 ? 1 : 0) +
    (gs_rs_bounds(5, 10, 2, 11) == 8 ? 1 : 0) +
    (gs_sn_mode(1, 1) == 3 ? 1 : 0) +
    (gs_sn_dirblk(5, 64) == 320 ? 1 : 0) +
    (gs_sn_shape(4, 3, 2) == 1 ? 1 : 0) +
    (gs_sn_omit(3) == 0 ? 1 : 0) in
  ok == 25 ? 0 : 1;

// ---- Dispatcher ----
effect(mmap, write)
fn run_op(m:int, argc:int, op:int) -> int =
  eq6(op,45,45,104,101,108,112)==1 || eq2(op,45,104)==1 ?
    (let n = lit_help(m + 1024) in write_all(1, m + 1024, n)) :
  eq11(op,45,45,115,101,108,102,45,116,101,115,116)==1 ?
    (run_self_test()==0 ? (let n = lit_ok_st(m + 1024) in write_all(1, m + 1024, n)) : err_domain(m)) :
  // 1. native-language
  eq7(op,108,110,97,114,105,116,121)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       ((arg_val(m,0)<0 || arg_val(m,0)>3) ? err_domain(m) : emit_i64_ln(m, gs_ln_arity(arg_val(m,0)))) : err_usage(m)) :
  eq6(op,108,110,112,114,101,99)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       ((arg_val(m,0)<0 || arg_val(m,0)>5) ? err_domain(m) : emit_i64_ln(m, gs_ln_prec(arg_val(m,0)))) : err_usage(m)) :
  eq6(op,108,110,114,105,110,103)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>2) ? err_domain(m) : emit_i64_ln(m, gs_ln_ring(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq5(op,108,110,116,111,116)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_ln_tot(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  // 2. native-machine-linux-frontend
  eq8(op,108,102,101,97,108,105,103,110)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<0 || is_valid_align(arg_val(m,1))==0) ? err_domain(m) : emit_i64_ln(m, gs_lfe_align(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq7(op,108,102,101,109,111,100,101)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_lfe_mode(arg_val(m,0))) : err_usage(m)) :
  eq8(op,108,102,101,105,109,103,111,107)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_lfe_imgok(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq7(op,108,102,101,112,101,114,109)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_lfe_perm(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  // 3. native-machine-linux
  eq7(op,109,108,110,120,112,97,100)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,1)<1) ? err_domain(m) : emit_i64_ln(m, gs_mlnx_pad(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq7(op,109,108,110,120,100,111,109)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       ((arg_val(m,0)<0 || arg_val(m,0)>15) ? err_domain(m) : emit_i64_ln(m, gs_mlnx_dom(arg_val(m,0)))) : err_usage(m)) :
  eq8(op,109,108,110,120,112,97,103,101)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       (arg_val(m,0)<0 ? err_domain(m) : emit_i64_ln(m, gs_mlnx_page(arg_val(m,0)))) : err_usage(m)) :
  eq7(op,109,108,110,120,97,98,105)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_mlnx_abi(arg_val(m,0))) : err_usage(m)) :
  // 4. native-proof
  eq6(op,112,114,112,108,97,110)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_pr_plan(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq6(op,112,114,99,111,110,106)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_pr_conj(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq6(op,112,114,119,111,114,107)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       emit_i64_ln(m, gs_pr_work(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq6(op,112,114,104,97,115,104)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       emit_i64_ln(m, gs_pr_hash(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  // 5. native-raster
  eq7(op,114,115,105,115,113,114,116)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       (arg_val(m,0)<0 ? err_domain(m) : emit_i64_ln(m, gs_rs_isqrt(arg_val(m,0)))) : err_usage(m)) :
  eq6(op,114,115,115,112,97,110)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       (arg_val(m,2)<0 ? err_domain(m) : emit_i64_ln(m, gs_rs_span(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq7(op,114,115,112,97,105,110,116)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>255 || arg_val(m,1)<0 || arg_val(m,1)>255 || arg_val(m,2)<0 || arg_val(m,2)>255) ?
         err_domain(m) : emit_i64_ln(m, gs_rs_paint(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq8(op,114,115,98,111,117,110,100,115)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       ((arg_val(m,2)<0 || arg_val(m,3)<0) ? err_domain(m) : emit_i64_ln(m, gs_rs_bounds(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3)))) : err_usage(m)) :
  // 6. snapshot
  eq6(op,115,110,109,111,100,101)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       emit_i64_ln(m, gs_sn_mode(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq8(op,115,110,100,105,114,98,108,107)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,1)<1) ? err_domain(m) : emit_i64_ln(m, gs_sn_dirblk(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq7(op,115,110,115,104,97,112,101)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       emit_i64_ln(m, gs_sn_shape(arg_val(m,0), arg_val(m,1), arg_val(m,2))) : err_usage(m)) :
  eq6(op,115,110,111,109,105,116)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       ((arg_val(m,0)<0 || arg_val(m,0)>3) ? err_domain(m) : emit_i64_ln(m, gs_sn_omit(arg_val(m,0)))) : err_usage(m)) :
  err_usage(m);

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(4096) in
  m <= 0 ? sys_exit(1) :
  (let argc = cli_argc() in
   argc < 2 ? sys_exit(err_usage(m)) :
   sys_exit(run_op(m, argc, cli_argv_ptr(1))));
