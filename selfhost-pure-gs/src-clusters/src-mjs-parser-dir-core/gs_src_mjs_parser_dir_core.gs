// Pure-GS zero-libc core unifying 4 unowned legacy src/*.mjs modules (Batch 4):
//   - src/native-parser.mjs            (patom, parg, pcont, pfollow)
//   - src/native-parser-graph.mjs      (pgwin, pgbuf, pgkw, pgslot)
//   - src/native-primary-directory.mjs (pdblk, pdbase, pdoff, pdpack)
//   - src/native-codegen.mjs           (cgeqop, cgseq, cgprim, cgopt)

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
  let _2 = (buf_set_byte(b,8,80)+buf_set_byte(b,9,68)+buf_set_byte(b,10,95)+buf_set_byte(b,11,80)) & 0 in
  let _3 = (buf_set_byte(b,12,65)+buf_set_byte(b,13,83)+buf_set_byte(b,14,83)+buf_set_byte(b,15,10)) & 0 in
  16 + ((_0+_1+_2+_3) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _0 = (buf_set_byte(b,0,103)+buf_set_byte(b,1,115)+buf_set_byte(b,2,95)+buf_set_byte(b,3,115)) & 0 in
  let _1 = (buf_set_byte(b,4,114)+buf_set_byte(b,5,99)+buf_set_byte(b,6,95)+buf_set_byte(b,7,109)) & 0 in
  let _2 = (buf_set_byte(b,8,106)+buf_set_byte(b,9,115)+buf_set_byte(b,10,95)+buf_set_byte(b,11,112)) & 0 in
  let _3 = (buf_set_byte(b,12,97)+buf_set_byte(b,13,114)+buf_set_byte(b,14,115)+buf_set_byte(b,15,101)) & 0 in
  let _4 = (buf_set_byte(b,16,114)+buf_set_byte(b,17,95)+buf_set_byte(b,18,100)+buf_set_byte(b,19,105)) & 0 in
  let _5 = (buf_set_byte(b,20,114)+buf_set_byte(b,21,95)+buf_set_byte(b,22,99)+buf_set_byte(b,23,111)) & 0 in
  let _6 = (buf_set_byte(b,24,114)+buf_set_byte(b,25,101)+buf_set_byte(b,26,10)) & 0 in
  27 + ((_0+_1+_2+_3+_4+_5+_6) & 0);

// ---- Pure-GS kernels (Batch 4) ----

// 1. native-parser
fn gs_p_atom_idx(head:int, paren:int, callable:int) -> int =
  head * 8 + paren * 4 + callable;
fn gs_p_arg_idx(state:int, next:int) -> int =
  state * 3 + next;
fn gs_p_continue(finished:int, follow:int) -> int =
  finished != 0 ? 0 : (follow != 0 ? 1 : 0);
fn gs_p_follow(minimum:int, left:int) -> int =
  left >= minimum ? 1 : 0;

// 2. native-parser-graph
fn gs_pg_window_len(status:int, count:int, start:int, end_p:int) -> int =
  (status == 1 && count >= 0 && start >= 0 && end_p >= start && end_p <= count) ? (end_p - start) : -1;
fn gs_pg_min_buf(count:int) -> int = 8 + 7 * (count + 1);
fn gs_pg_kw_tag(kw_id:int) -> int =
  kw_id == 1 ? -10 :
  kw_id == 2 ? -11 :
  kw_id == 3 ? -12 :
  kw_id == 4 ? -13 : 0;
fn gs_pg_slot_ok(slot:int) -> int = (slot >= 0 && slot < 640) ? 1 : 0;

// 3. native-primary-directory
fn gs_pd_block(coord:int, width:int) -> int = (coord - 1) / width;
fn gs_pd_base(block:int, width:int) -> int = block * width + 1;
fn gs_pd_offset(coord:int, width:int) -> int =
  let a = coord - 1 in a - (a / width) * width;
fn gs_pd_pack_policy(runs:int) -> int =
  runs <= 8 ? 1 : (runs <= 16 ? 2 : 0);

// 4. native-codegen
fn gs_cg_eq_agg(op_id:int, type_tag:int) -> int =
  ((op_id == 1 || op_id == 2) && type_tag >= 1 && type_tag <= 4) ? 1 : 0;
fn gs_cg_seq_kind(kind:int) -> int =
  (kind >= 1 && kind <= 3) ? 1 : 0;
fn gs_cg_prim_ok(tag:int) -> int =
  (tag >= 1 && tag <= 64) ? 1 : 0;
fn gs_cg_opt_mask(opt:int, cond:int, share:int, coll:int) -> int =
  (opt != 0 ? 1 : 0) |
  (cond != 0 ? 2 : 0) |
  (share != 0 ? 4 : 0) |
  (coll != 0 ? 8 : 0);

// ---- Error emitters ----
effect(mmap, write)
fn err_usage(m:int) -> int =
  let b = m + 1536 in let n = lit_err_usage(b) in let _w = write_all(2, b, n) in 2 + (_w & 0);
effect(mmap, write)
fn err_domain(m:int) -> int =
  let b = m + 1536 in let n = lit_err_domain(b) in let _w = write_all(2, b, n) in 3 + (_w & 0);

// ---- Self-test ----
fn self_test_ok() -> int =
  let p1 = gs_p_atom_idx(3, 1, 2) == 30 && gs_p_arg_idx(1, 2) == 5 && gs_p_continue(0, 1) == 1 && gs_p_follow(5, 7) == 1 ? 1 : 0 in
  let g1 = gs_pg_window_len(1, 10, 2, 8) == 6 && gs_pg_min_buf(4) == 43 && gs_pg_kw_tag(1) == -10 && gs_pg_slot_ok(639) == 1 ? 1 : 0 in
  let d1 = gs_pd_block(17, 16) == 1 && gs_pd_base(1, 16) == 17 && gs_pd_offset(17, 16) == 0 && gs_pd_pack_policy(8) == 1 ? 1 : 0 in
  let c1 = gs_cg_eq_agg(1, 2) == 1 && gs_cg_seq_kind(2) == 1 && gs_cg_prim_ok(10) == 1 && gs_cg_opt_mask(1, 0, 1, 1) == 13 ? 1 : 0 in
  (p1 + g1 + d1 + c1) == 4 ? 1 : 0;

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
  // 1. native-parser
  eq5(op,112,97,116,111,109)==1 ?
    (argc != 5 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>7 || arg_val(m,1)<0 || arg_val(m,1)>1 || arg_val(m,2)<0 || arg_val(m,2)>3) ? err_domain(m) :
        emit_i64_ln(m, gs_p_atom_idx(arg_val(m,0), arg_val(m,1), arg_val(m,2)))) : err_usage(m)) :
  eq4(op,112,97,114,103)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,0)>1 || arg_val(m,1)<0 || arg_val(m,1)>2) ? err_domain(m) :
        emit_i64_ln(m, gs_p_arg_idx(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq5(op,112,99,111,110,116)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       emit_i64_ln(m, gs_p_continue(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq7(op,112,102,111,108,108,111,119)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       emit_i64_ln(m, gs_p_follow(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  // 2. native-parser-graph
  eq5(op,112,103,119,105,110)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_pg_window_len(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  eq5(op,112,103,98,117,102)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       (arg_val(m,0)<0 ? err_domain(m) : emit_i64_ln(m, gs_pg_min_buf(arg_val(m,0)))) : err_usage(m)) :
  eq4(op,112,103,107,119)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_pg_kw_tag(arg_val(m,0))) : err_usage(m)) :
  eq6(op,112,103,115,108,111,116)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_pg_slot_ok(arg_val(m,0))) : err_usage(m)) :
  // 3. native-primary-directory
  eq5(op,112,100,98,108,107)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<1 || arg_val(m,1)<1) ? err_domain(m) : emit_i64_ln(m, gs_pd_block(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq6(op,112,100,98,97,115,101)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<0 || arg_val(m,1)<1) ? err_domain(m) : emit_i64_ln(m, gs_pd_base(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq5(op,112,100,111,102,102)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ?
       ((arg_val(m,0)<1 || arg_val(m,1)<1) ? err_domain(m) : emit_i64_ln(m, gs_pd_offset(arg_val(m,0), arg_val(m,1)))) : err_usage(m)) :
  eq6(op,112,100,112,97,99,107)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ?
       (arg_val(m,0)<0 ? err_domain(m) : emit_i64_ln(m, gs_pd_pack_policy(arg_val(m,0)))) : err_usage(m)) :
  // 4. native-codegen
  eq6(op,99,103,101,113,111,112)==1 ?
    (argc != 4 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1) ? emit_i64_ln(m, gs_cg_eq_agg(arg_val(m,0), arg_val(m,1))) : err_usage(m)) :
  eq5(op,99,103,115,101,113)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_cg_seq_kind(arg_val(m,0))) : err_usage(m)) :
  eq6(op,99,103,112,114,105,109)==1 ?
    (argc != 3 ? err_usage(m) :
     get_arg_i64(m,2,0)==1 ? emit_i64_ln(m, gs_cg_prim_ok(arg_val(m,0))) : err_usage(m)) :
  eq5(op,99,103,111,112,116)==1 ?
    (argc != 6 ? err_usage(m) :
     (get_arg_i64(m,2,0)==1 && get_arg_i64(m,3,1)==1 && get_arg_i64(m,4,2)==1 && get_arg_i64(m,5,3)==1) ?
       emit_i64_ln(m, gs_cg_opt_mask(arg_val(m,0), arg_val(m,1), arg_val(m,2), arg_val(m,3))) : err_usage(m)) :
  err_usage(m);

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(4096) in
  m <= 0 ? sys_exit(1) :
  (let argc = cli_argc() in
   argc < 2 ? sys_exit(err_usage(m)) :
   sys_exit(run_op(m, argc, cli_argv_ptr(1))));
