// Pure-GS zero-libc core unifying 4 unowned legacy src/*.mjs modules:
//   - src/native-vector.mjs  (vector_coord, vector_lower, vector_upper, vector_visible_rect, vector_visible_line)
//   - src/native-motion.mjs  (motion_linear, motion_smooth, motion_mix, motion_phase, motion_sample_coord)
//   - src/native-layout.mjs  (grid_minimum, grid_gap, grid_required, grid_span, grid_skip, grid_select_columns)
//   - src/native-affine.mjs  (affine_component, affine_det, circle_x, circle_y, circle_den, circle_radius, affine_round_div)
// Spec parity: src/selfhost/{vector,motion,layout,affine}.gs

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
  let _2 = (buf_set_byte(b,8,71)+buf_set_byte(b,9,69)+buf_set_byte(b,10,79)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,80)+buf_set_byte(b,13,65)+buf_set_byte(b,14,83)+buf_set_byte(b,15,83)) & 0 in
  let _4 = buf_set_byte(b,16,10) in
  17 + ((_0+_1+_2+_3+_4) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _0 = (buf_set_byte(b,0,103)+buf_set_byte(b,1,115)+buf_set_byte(b,2,95)+buf_set_byte(b,3,115)) & 0 in
  let _1 = (buf_set_byte(b,4,114)+buf_set_byte(b,5,99)+buf_set_byte(b,6,95)+buf_set_byte(b,7,109)) & 0 in
  let _2 = (buf_set_byte(b,8,106)+buf_set_byte(b,9,115)+buf_set_byte(b,10,95)+buf_set_byte(b,11,103)) & 0 in
  let _3 = (buf_set_byte(b,12,101)+buf_set_byte(b,13,111)+buf_set_byte(b,14,109)+buf_set_byte(b,15,101)) & 0 in
  let _4 = (buf_set_byte(b,16,116)+buf_set_byte(b,17,114)+buf_set_byte(b,18,121)+buf_set_byte(b,19,95)) & 0 in
  let _5 = (buf_set_byte(b,20,99)+buf_set_byte(b,21,111)+buf_set_byte(b,22,114)+buf_set_byte(b,23,101)) & 0 in
  let _6 = buf_set_byte(b,24,10) in
  25 + ((_0+_1+_2+_3+_4+_5+_6) & 0);

// ---- Pure-GS geometry kernels (exact specs from src/selfhost/{vector,motion,layout,affine}.gs) ----

// 1. vector
fn gs_vector_coord(value:int, limit:int) -> int =
  value < 0 ? 0 : (value > limit ? limit : value);
fn gs_vector_lower(a:int, b:int) -> int = a <= b ? a : b;
fn gs_vector_upper(a:int, b:int) -> int = a >= b ? a : b;
fn gs_vector_visible_rect(x1:int, y1:int, x2:int, y2:int) -> int =
  (x1 != x2 && y1 != y2) ? 1 : 0;
fn gs_vector_visible_line(x1:int, y1:int, x2:int, y2:int) -> int =
  (x1 != x2 || y1 != y2) ? 1 : 0;

// 2. motion
fn gs_motion_linear(t:int) -> int = t * 1048576;
fn gs_motion_smooth(t:int) -> int = t * t * (3072 - 2 * t);
fn gs_motion_mix(a:int, b:int, w:int) -> int = a * 1073741824 + (b - a) * w;
fn gs_motion_phase(elapsed:int, duration:int) -> int =
  elapsed <= 0 ? 0 : (elapsed >= duration ? 1024 : (elapsed * 1024) / duration);
fn gs_motion_sample_coord(a:int, b:int, elapsed:int, duration:int, smooth:int) -> int =
  elapsed >= duration ? b * 1024 :
  a == b ? a * 1024 :
  (let p = gs_motion_phase(elapsed, duration) in
   let w = smooth == 1 ? gs_motion_smooth(p) : gs_motion_linear(p) in
   (gs_motion_mix(a * 1024, b * 1024, w) + 536870912) / 1073741824);

// 3. layout
fn gs_grid_minimum() -> int = 220;
fn gs_grid_gap() -> int = 16;
fn gs_grid_required(cols:int, min_w:int, gap:int) -> int =
  cols * (min_w + gap) - gap;
fn gs_grid_span(req:int, cols:int) -> int = req <= cols ? req : cols;
fn gs_grid_skip(cursor:int, span:int, cols:int) -> int =
  cursor + span <= cols ? 0 : (cols - cursor);

fn grid_sel_step(st:int, _k:int, avail:int, min_w:int, gap:int) -> int =
  let lo = st & 4294967295 in
  let hi = st >> 32 in
  lo >= hi ? st :
  (let mid = (lo + hi + 1) / 2 in
   gs_grid_required(mid, min_w, gap) <= avail ? ((hi << 32) | mid) : (((mid - 1) << 32) | lo));

fn gs_grid_select_columns(avail:int, min_w:int, gap:int, max_cols:int, total_weight:int) -> int =
  let hi = total_weight < max_cols ? total_weight : max_cols in
  hi <= 1 ? 1 : (iterate(grid_sel_step, 32, (hi << 32) | 1, avail, min_w, gap) & 4294967295);

// 4. affine
fn gs_affine_component(a:int, b:int, x:int, y:int, t:int) -> int =
  a * x + b * y + 1048576 * t;
fn gs_affine_det(a:int, b:int, c:int, d:int) -> int =
  a * d - b * c;
fn gs_circle_x(n:int, s:int) -> int = (s - n) * (s + n);
fn gs_circle_y(n:int, s:int) -> int = n * s + n * s;
fn gs_circle_den(n:int, s:int) -> int = s * s + n * n;
fn gs_circle_radius(n:int, s:int) -> int =
  gs_circle_x(n, s) * gs_circle_x(n, s) + gs_circle_y(n, s) * gs_circle_y(n, s);

fn gs_affine_round_div(n_in:int, d_in:int) -> int =
  let n = d_in < 0 ? (0 - n_in) : n_in in
  let d = d_in < 0 ? (0 - d_in) : d_in in
  n < 0 ? (0 - ((0 - n + d / 2) / d)) : ((n + d / 2) / d);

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
  let v1 = gs_vector_coord(-5, 100) == 0 && gs_vector_coord(150, 100) == 100 && gs_vector_coord(42, 100) == 42 ? 1 : 0 in
  let v2 = gs_vector_lower(9, 3) == 3 && gs_vector_upper(9, 3) == 9 ? 1 : 0 in
  let m1 = gs_motion_linear(512) == 536870912 && gs_motion_smooth(512) == 536870912 ? 1 : 0 in
  let m2 = gs_motion_mix(10, 20, 536870912) == 16106127360 ? 1 : 0 in
  let l1 = gs_grid_minimum() == 220 && gs_grid_gap() == 16 && gs_grid_required(3, 220, 16) == 692 ? 1 : 0 in
  let l2 = gs_grid_span(5, 3) == 3 && gs_grid_skip(2, 2, 3) == 1 && gs_grid_select_columns(700, 220, 16, 4, 10) == 3 ? 1 : 0 in
  let a1 = gs_affine_det(1024, 0, 0, 1024) == 1048576 && gs_affine_component(1024, 0, 10, 20, 5) == 5253120 ? 1 : 0 in
  let a2 = gs_circle_radius(3, 5) == gs_circle_den(3, 5) * gs_circle_den(3, 5) && gs_affine_round_div(-7, 2) == -4 ? 1 : 0 in
  (v1 + v2 + m1 + m2 + l1 + l2 + a1 + a2) == 8 ? 1 : 0;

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
  // vector
  eq6(op,118,99,111,111,114,100)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       (arg_val(m,1) < 0 ? err_domain(m) : emit_i64_ln(m, gs_vector_coord(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq6(op,118,108,111,119,101,114)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ? emit_i64_ln(m, gs_vector_lower(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq6(op,118,117,112,112,101,114)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ? emit_i64_ln(m, gs_vector_upper(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq5(op,118,114,101,99,116)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_vector_visible_rect(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  eq5(op,118,108,105,110,101)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_vector_visible_line(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  // motion
  eq7(op,109,108,105,110,101,97,114)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       ((arg_val(m,0)<0 || arg_val(m,0)>1024) ? err_domain(m) : emit_i64_ln(m, gs_motion_linear(arg_val(m,0)))) : err_usage(m)) :
  eq7(op,109,115,109,111,111,116,104)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       ((arg_val(m,0)<0 || arg_val(m,0)>1024) ? err_domain(m) : emit_i64_ln(m, gs_motion_smooth(arg_val(m,0)))) : err_usage(m)) :
  eq4(op,109,109,105,120)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       ((arg_val(m,2)<0 || arg_val(m,2)>1073741824) ? err_domain(m) : emit_i64_ln(m, gs_motion_mix(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq6(op,109,112,104,97,115,101)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       (arg_val(m,1)<=0 ? err_domain(m) : emit_i64_ln(m, gs_motion_phase(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq7(op,109,115,97,109,112,108,101)==1 ?
    (argc != 7 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1 && get_arg_i64(m,6,4)==1) ?
       (arg_val(m,3)<=0 ? err_domain(m) : emit_i64_ln(m, gs_motion_sample_coord(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3), arg_val(m,4)))) : err_usage(m)) :
  // layout
  eq4(op,103,109,105,110)==1 ? emit_i64_ln(m, gs_grid_minimum()) :
  eq4(op,103,103,97,112)==1 ? emit_i64_ln(m, gs_grid_gap()) :
  eq4(op,103,114,101,113)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       ((arg_val(m,0)<1 || arg_val(m,1)<1 || arg_val(m,2)<0) ? err_domain(m) : emit_i64_ln(m, gs_grid_required(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq5(op,103,115,112,97,110)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<1 || arg_val(m,1)<1) ? err_domain(m) : emit_i64_ln(m, gs_grid_span(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq5(op,103,115,107,105,112)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>=arg_val(m,2) || arg_val(m,1)<1 || arg_val(m,1)>arg_val(m,2)) ? err_domain(m) :
        emit_i64_ln(m, gs_grid_skip(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq4(op,103,115,101,108)==1 ?
    (argc != 7 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1 && get_arg_i64(m,6,4)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,1)<1 || arg_val(m,2)<0 || arg_val(m,3)<1 || arg_val(m,4)<0) ? err_domain(m) :
        emit_i64_ln(m, gs_grid_select_columns(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3), arg_val(m,4)))) : err_usage(m)) :
  // affine
  eq5(op,97,99,111,109,112)==1 ?
    (argc != 7 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1 && get_arg_i64(m,6,4)==1) ?
       emit_i64_ln(m, gs_affine_component(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3), arg_val(m,4))) : err_usage(m)) :
  eq4(op,97,100,101,116)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_affine_det(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  eq2(op,99,120)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ? emit_i64_ln(m, gs_circle_x(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq2(op,99,121)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ? emit_i64_ln(m, gs_circle_y(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq4(op,99,100,101,110)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ? emit_i64_ln(m, gs_circle_den(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq4(op,99,114,97,100)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ? emit_i64_ln(m, gs_circle_radius(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq6(op,97,114,111,117,110,100)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       (arg_val(m,1)==0 ? err_div0(m) : emit_i64_ln(m, gs_affine_round_div(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  err_usage(m);

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(4096) in
  m <= 0 ? sys_exit(1) :
  (let argc = cli_argc() in
   argc < 2 ? sys_exit(err_usage(m)) :
   sys_exit(run_op(m, argc, cli_argv_ptr(1))));
