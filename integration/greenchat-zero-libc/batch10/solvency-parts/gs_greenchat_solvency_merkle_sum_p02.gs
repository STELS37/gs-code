fn mb_comm_m5(b:int) -> int =
  let b1 = mb_ch(b, 34) in
  let b2 = mb_ch(b1, 44) in
  let b3 = mb_ch(b2, 34) in
  let b4 = mb_ch(b3, 108) in
  let b5 = mb_ch(b4, 101) in
  let b6 = mb_ch(b5, 97) in
  let b7 = mb_ch(b6, 102) in
  let b8 = mb_ch(b7, 95) in
  let b9 = mb_ch(b8, 99) in
  let b10 = mb_ch(b9, 111) in
  let b11 = mb_ch(b10, 117) in
  let b12 = mb_ch(b11, 110) in
  let b13 = mb_ch(b12, 116) in
  let b14 = mb_ch(b13, 34) in
  mb_ch(b14, 58);

effect(mmap)
fn mb_q_brace(b:int) -> int = mb_ch(mb_ch(b, 34), 125);

// --- SHA-256 ---
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
effect(mmap)
fn sha256_copy_hex_step(b:int, i:int) -> int =
  buf_set_byte(b, sg(b, 136) + i, buf_byte(b, 5632 + 240 + i)) != 999999999 ? b : b;

effect(mmap)
fn sha256_hex_buf(b:int, src:int, len:int, dst_hex:int) -> int =
  let c = b + 5632 in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c + (_i & 0), b + src, len) in
  let _f = s256_final_hex(c + (_u & 0)) in
  let b1 = b + (_f & 0) in
  let z = ss(b1, 136, dst_hex) in
  z != 999999999 ? iterate(sha256_copy_hex_step, 64, b1) : b1;

// --- Validators ---
fn is_id_c0(c:int) -> int = ((c>=65 && c<=90) || (c>=97 && c<=122) || (c>=48 && c<=57)) ? 1 : 0;
fn is_id_c(c:int) -> int =
  ((c>=65 && c<=90) || (c>=97 && c<=122) || (c>=48 && c<=57) ||
   c==46 || c==95 || c==58 || c==64 || c==47 || c==45) ? 1 : 0;

effect(mmap)
fn val_id_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (let c = cli_argv_byte(sg(b, 128), i) in
   (i == 0 ? is_id_c0(c) : is_id_c(c)) == 1 ? b :
   (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn is_valid_id_arg(b:int, a:int) -> int =
  let n = arg_len(b, a) in
  (n == 0 || n > 160) ? 0 :
  (let z = ss(b, 128, a) + ss(b, 112, 1) in
   let b1 = z != 999999999 ? iterate(val_id_step, n, b) : b in
   sg(b1, 112));

fn is_hex_lo(c:int) -> int = ((c>=48 && c<=57) || (c>=97 && c<=102)) ? 1 : 0;

effect(mmap)
fn val_hash_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (is_hex_lo(cli_argv_byte(sg(b, 128), i)) == 1 ? b :
   (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn is_valid_hash_arg(b:int, a:int) -> int =
  let n = arg_len(b, a) in
  n != 64 ? 0 :
  (let z = ss(b, 128, a) + ss(b, 112, 1) in
   let b1 = z != 999999999 ? iterate(val_hash_step, 64, b) : b in
   sg(b1, 112));

effect(mmap)
fn val_amt_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (let c = cli_argv_byte(sg(b, 128), i) in
   (c>=48 && c<=57) ? b : (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn is_valid_amt_arg(b:int, a:int, allow_zero:int) -> int =
  let n = arg_len(b, a) in
  (n == 0 || n > 100) ? 0 :
  (n == 1 && cli_argv_byte(a, 0) == 48) ? allow_zero :
  (let c0 = cli_argv_byte(a, 0) in
   (c0 < 49 || c0 > 57) ? 0 :
   (let z = ss(b, 128, a) + ss(b, 112, 1) in
    let b1 = z != 999999999 ? iterate(val_amt_step, n, b) : b in
    sg(b1, 112)));

effect(mmap)
fn val_amt_buf_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (let c = buf_byte(b, sg(b, 136) + i) in
   (c>=48 && c<=57) ? b : (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn is_valid_amt_buf(b:int, off:int, n:int, allow_zero:int) -> int =
  (n == 0 || n > 100) ? 0 :
  (n == 1 && buf_byte(b, off) == 48) ? allow_zero :
  (let c0 = buf_byte(b, off) in
   (c0 < 49 || c0 > 57) ? 0 :
   (let z = ss(b, 136, off) + ss(b, 112, 1) in
    let b1 = z != 999999999 ? iterate(val_amt_buf_step, n, b) : b in
    sg(b1, 112)));

effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (let c = cli_argv_byte(sg(b, 128), i) in
   (c < 48 || c > 57) ? (ss(b, 112, 0) != 999999999 ? b : b) :
   (let d = c - 48 in
    let v = sg(b, 120) in
    v > (9223372036854775807 - d) / 10 ? (ss(b, 112, 0) != 999999999 ? b : b) :
    (ss(b, 120, v * 10 + d) != 999999999 ? b : b)));

effect(mmap)
fn parse_u64_arg(b:int, a:int) -> int =
  let n = arg_len(b, a) in
  (n == 0 || n > 20 || (n > 1 && cli_argv_byte(a, 0) == 48)) ?
    (ss(b, 112, 0) != 999999999 ? b : b) :
    (let z = ss(b, 128, a) + ss(b, 120, 0) + ss(b, 112, 1) in
     z != 999999999 ? iterate(parse_u64_step, n, b) : b);

// --- Copy helpers ---
effect(mmap)
fn copy_arg_to_buf_step(b:int, i:int) -> int =
  buf_set_byte(b, sg(b, 136) + i, cli_argv_byte(sg(b, 128), i)) != 999999999 ? b : b;

effect(mmap)
fn copy_arg_to_buf(b:int, a:int, dst:int, n:int) -> int =
  let z = ss(b, 128, a) + ss(b, 136, dst) in
  z != 999999999 ? iterate(copy_arg_to_buf_step, n, b) : b;

effect(mmap)
fn copy_b2b_step(b:int, i:int) -> int =
  buf_set_byte(b, sg(b, 144) + i, buf_byte(b, sg(b, 136) + i)) != 999999999 ? b : b;

effect(mmap)
fn copy_b2b(b:int, src:int, dst:int, n:int) -> int =
  let z = ss(b, 136, src) + ss(b, 144, dst) in
  z != 999999999 ? iterate(copy_b2b_step, n, b) : b;

// --- Buffer equality ---
effect(mmap)
fn eq_buf_arg_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (buf_byte(b, sg(b, 136) + i) == cli_argv_byte(sg(b, 128), i) ? b :
   (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn eq_buf_arg(b:int, off:int, a:int, n:int) -> int =
  let z = ss(b, 136, off) + ss(b, 128, a) + ss(b, 112, 1) in
  let b1 = z != 999999999 ? iterate(eq_buf_arg_step, n, b) : b in
  sg(b1, 112);

// --- Decimal add: a@srcA (la), b@srcB (lb) -> dst (writes len to scalar 160) ---
effect(mmap)
fn dec_add_step(b:int, _i:int) -> int =
  let ia = sg(b, 176) in
  let ib = sg(b, 184) in
  let car = sg(b, 192) in
  (ia == 0 && ib == 0 && car == 0) ? b :
  (let da = ia > 0 ? (buf_byte(b, sg(b, 136) + ia - 1) - 48) : 0 in
   let db = ib > 0 ? (buf_byte(b, sg(b, 144) + ib - 1) - 48) : 0 in
   let s = da + db + car in
   let nc = s >= 10 ? 1 : 0 in
   let sd = s >= 10 ? (s - 10) : s in
   let pos = sg(b, 200) in
   let z =
     (ia > 0 ? ss(b, 176, ia - 1) : 0) +
     (ib > 0 ? ss(b, 184, ib - 1) : 0) +
     ss(b, 192, nc) +
     (pos < 255 ? (buf_set_byte(b, 10752 + pos, 48 + sd) + ss(b, 200, pos + 1)) : 0) in
   z != 999999999 ? b : b);

effect(mmap)
fn dec_rev_step(b:int, i:int) -> int =
  let pos = sg(b, 200) in
  buf_set_byte(b, sg(b, 208) + i, buf_byte(b, 10752 + pos - 1 - i)) != 999999999 ? b : b;

effect(mmap)
fn dec_add_buf(b:int, srcA:int, la:int, srcB:int, lb:int, dst:int) -> int =
  let z = ss(b, 136, srcA) + ss(b, 144, srcB) + ss(b, 176, la) + ss(b, 184, lb) +
          ss(b, 192, 0) + ss(b, 200, 0) + ss(b, 208, dst) in
  let b1 = z != 999999999 ? iterate(dec_add_step, 256, b) : b in
  let pos = sg(b1, 200) in
  pos == 0 ?
    ((buf_set_byte(b1, dst, 48) + ss(b1, 160, 1)) != 999999999 ? b1 : b1) :
    (let b2 = iterate(dec_rev_step, pos, b1) in
     ss(b2, 160, pos) != 999999999 ? b2 : b2);

// --- Node computations ---
effect(mmap)
fn compute_leaf(b:int, a_asset:int, a_lc:int, a_amt:int) -> int =
  let b1 = mb_q_brace(mb_arg(mb_leaf_m2(mb_arg(mb_leaf_m1(mb_arg(mb_leaf_pre(mb_reset(b)), a_asset)), a_lc)), a_amt)) in
  sg(b1, 104) != 0 ? (ss(b1, 112, 0) != 999999999 ? b1 : b1) :
  (let b2 = sha256_hex_buf(b1, 7168, sg(b1, 96), 9216) in
   let alen = arg_len(b2, a_amt) in
   let b3 = copy_arg_to_buf(b2, a_amt, 9344, alen) in
   (ss(b3, 152, alen) + ss(b3, 112, 1)) != 999999999 ? b3 : b3);

effect(mmap)
fn compute_unary(b:int) -> int =
  let slen = sg(b, 152) in
  let b1 = mb_q_brace(mb_buf(mb_unary_m1(mb_buf(mb_unary_pre(mb_reset(b)), 9216, 64)), 9344, slen)) in
  sg(b1, 104) != 0 ? (ss(b1, 112, 0) != 999999999 ? b1 : b1) :
  (let b2 = sha256_hex_buf(b1, 7168, sg(b1, 96), 9728) in
   let b3 = copy_b2b(b2, 9728, 9216, 64) in
   ss(b3, 112, 1) != 999999999 ? b3 : b3);

effect(mmap)
fn compute_binary(b:int, l_h:int, l_s:int, l_sl:int, r_h:int, r_s:int, r_sl:int) -> int =
  let b1 = mb_q_brace(mb_buf(mb_node_m3(mb_buf(mb_node_m2(mb_buf(mb_node_m1(mb_buf(mb_node_pre(mb_reset(b)), l_h, 64)), l_s, l_sl)), r_h, 64)), r_s, r_sl)) in
  sg(b1, 104) != 0 ? (ss(b1, 112, 0) != 999999999 ? b1 : b1) :
  (let b2 = sha256_hex_buf(b1, 7168, sg(b1, 96), 9728) in
   let b3 = dec_add_buf(b2, l_s, l_sl, r_s, r_sl, 9856) in
   let nsl = sg(b3, 160) in
   let b4 = copy_b2b(b3, 9728, 9216, 64) in
   let b5 = copy_b2b(b4, 9856, 9344, nsl) in
   (ss(b5, 152, nsl) + ss(b5, 112, 1)) != 999999999 ? b5 : b5);

effect(mmap)
fn compute_empty(b:int, a_asset:int) -> int =
  let b1 = mb_q_brace(mb_arg(mb_empty_pre(mb_reset(b)), a_asset)) in
  sg(b1, 104) != 0 ? (ss(b1, 112, 0) != 999999999 ? b1 : b1) :
  (let b2 = sha256_hex_buf(b1, 7168, sg(b1, 96), 9216) in
   (buf_set_byte(b2, 9344, 48) + ss(b2, 152, 1) + ss(b2, 112, 1)) != 999999999 ? b2 : b2);

effect(mmap)
fn compute_commit(b:int, a_snap:int, a_asset:int, a_head:int, leaf_count:int) -> int =
  let slen = sg(b, 152) in
  let b1 = mb_ch(mb_u64(mb_comm_m5(mb_buf(mb_comm_m4(mb_buf(mb_comm_m3(mb_arg(mb_comm_m2(mb_arg(mb_comm_m1(mb_arg(mb_comm_pre(mb_reset(b)), a_snap)), a_asset)), a_head)), 9216, 64)), 9344, slen)), leaf_count), 125) in
  sg(b1, 104) != 0 ? (ss(b1, 112, 0) != 999999999 ? b1 : b1) :
  (let b2 = sha256_hex_buf(b1, 7168, sg(b1, 96), 11008) in
   ss(b2, 112, 1) != 999999999 ? b2 : b2);

// --- Parse sibling step "l:<64hex>:<sum>" or "r:<64hex>:<sum>" ---
effect(mmap)
fn parse_sib_hash_step(b:int, i:int) -> int =
  sg(b, 112) == 0 ? b :
  (let c = cli_argv_byte(sg(b, 128), 2 + i) in
   is_hex_lo(c) == 1 ? (buf_set_byte(b, 10240 + i, c) != 999999999 ? b : b) :
   (ss(b, 112, 0) != 999999999 ? b : b));

effect(mmap)
fn parse_sib_sum_step(b:int, i:int) -> int =
  buf_set_byte(b, 10368 + i, cli_argv_byte(sg(b, 128), 67 + i)) != 999999999 ? b : b;

effect(mmap)
fn parse_sib(b:int, a:int, exp_side:int) -> int =
  let n = arg_len(b, a) in
  (n < 68 || cli_argv_byte(a, 0) != exp_side || cli_argv_byte(a, 1) != 58 || cli_argv_byte(a, 66) != 58) ?
    (ss(b, 112, 0) != 999999999 ? b : b) :
  (let slen = n - 67 in
   slen >= 128 ? (ss(b, 112, 0) != 999999999 ? b : b) :
   (let z = ss(b, 128, a) + ss(b, 112, 1) in
    let b1 = z != 999999999 ? iterate(parse_sib_hash_step, 64, b) : b in
    sg(b1, 112) == 0 ? b1 :
    (let b2 = iterate(parse_sib_sum_step, slen, b1) in
     is_valid_amt_buf(b2, 10368, slen, 1) == 0 ? (ss(b2, 112, 0) != 999999999 ? b2 : b2) :
     ((ss(b2, 168, slen) + ss(b2, 112, 1)) != 999999999 ? b2 : b2))));

// --- Verify loop step (max 32 steps) ---
// Uses scalar 264 (v_stop): 0=running, 1=done_ok, 2=err_short, 3=err_shape, 4=err_sib, 5=err_ovf_u, 6=err_ovf_b
effect(mmap)
fn verify_step(b:int, _i:int) -> int =
  sg(b, 264) != 0 ? b :
  (let w = sg(b, 232) in
   w <= 1 ? (ss(b, 264, 1) != 999999999 ? b : b) :
   (let sidx = sg(b, 248) in
    sidx >= sg(b, 240) ? (ss(b, 264, 2) != 999999999 ? b : b) :
    (let idx = sg(b, 224) in
     let tok = 13 + sidx in
     let exp_u = ((idx & 1) == 0 && idx + 1 >= w) ? 1 : 0 in
     let b1 = exp_u == 1 ?
       (eq_u(tok) == 0 ? (ss(b, 264, 3) != 999999999 ? b : b) :
        (let bu = compute_unary(b) in
         sg(bu, 112) == 0 ? (ss(bu, 264, 5) != 999999999 ? bu : bu) : bu)) :
       (let side = (idx & 1) == 0 ? 114 : 108 in
        cli_argv_byte(tok, 0) != side ? (ss(b, 264, 3) != 999999999 ? b : b) :
        (let bs = parse_sib(b, tok, side) in
         sg(bs, 112) == 0 ? (ss(bs, 264, 4) != 999999999 ? bs : bs) :
         (let bb = side == 108 ?
            compute_binary(bs, 10240, 10368, sg(bs, 168), 9216, 9344, sg(bs, 152)) :
            compute_binary(bs, 9216, 9344, sg(bs, 152), 10240, 10368, sg(bs, 168)) in
          sg(bb, 112) == 0 ? (ss(bb, 264, 6) != 999999999 ? bb : bb) : bb))) in
     sg(b1, 264) != 0 ? b1 :
     (let z = ss(b1, 224, idx >> 1) + ss(b1, 232, (w + 1) >> 1) + ss(b1, 248, sidx + 1) in
      z != 999999999 ? b1 : b1))));

effect(mmap, write)
fn fail_r(b:int, fn_is:int) -> int =
  let b0 = ss(b, 0, 0) != 999999999 ? b : b in
  let b1 = o_inv_pre(b0) in
  let b2 =
    fn_is == 1 ? r_missing_cmd(b1) :
    fn_is == 2 ? r_unknown_cmd(b1) :
    fn_is == 3 ? r_missing_args(b1) :
    fn_is == 4 ? r_inv_snap(b1) :
    fn_is == 5 ? r_inv_asset(b1) :
    fn_is == 6 ? r_inv_head(b1) :
    fn_is == 7 ? r_inv_root(b1) :
    fn_is == 8 ? r_inv_commit(b1) :
    fn_is == 9 ? r_inv_total(b1) :
    fn_is == 10 ? r_inv_lcount(b1) :
    fn_is == 11 ? r_inv_lidx(b1) :
    fn_is == 12 ? r_inv_path(b1) :
    fn_is == 13 ? r_plen_mm(b1) :
    fn_is == 14 ? r_inv_lcomm(b1) :
    fn_is == 15 ? r_inv_lamt(b1) :
    fn_is == 16 ? r_ovf_leaf(b1) :
    fn_is == 17 ? r_ovf_unary(b1) :
    fn_is == 18 ? r_ovf_bin(b1) :
    fn_is == 19 ? r_ovf_empty(b1) :
    fn_is == 20 ? r_ovf_commit(b1) :
    fn_is == 21 ? r_path_short(b1) :
    fn_is == 22 ? r_path_shape(b1) :
    fn_is == 23 ? r_inv_sib(b1) :
    fn_is == 24 ? r_path_long(b1) :
    fn_is == 25 ? r_root_mm(b1) :
    fn_is == 26 ? r_sum_mm(b1) :
    fn_is == 27 ? r_commit_mm(b1) :
    r_inv_emp(b1) in
  flush_exit(o_inv_post(b2), 1);

effect(mmap, write)
fn run_verify(b:int, ac:int) -> int =
  ac < 13 ? fail_r(b, 3) :
  is_valid_id_arg(b, 2) == 0 ? fail_r(b, 4) :
  is_valid_id_arg(b, 3) == 0 ? fail_r(b, 5) :
  is_valid_hash_arg(b, 4) == 0 ? fail_r(b, 6) :
  is_valid_hash_arg(b, 5) == 0 ? fail_r(b, 7) :
  is_valid_hash_arg(b, 9) == 0 ? fail_r(b, 8) :
  is_valid_amt_arg(b, 6, 1) == 0 ? fail_r(b, 9) :
  (let blc = parse_u64_arg(b, 7) in
   let lc = sg(blc, 120) in
   (sg(blc, 112) == 0 || lc == 0 || lc > 2000000) ? fail_r(blc, 10) :
   (let bli = parse_u64_arg(blc, 8) in
    let li = sg(bli, 120) in
    (sg(bli, 112) == 0 || li >= lc) ? fail_r(bli, 11) :
    (let bpl = parse_u64_arg(bli, 12) in
     let pl = sg(bpl, 120) in
     (sg(bpl, 112) == 0 || pl > 32) ? fail_r(bpl, 12) :
     (ac - 13) != pl ? fail_r(bpl, 13) :
     is_valid_hash_arg(bpl, 10) == 0 ? fail_r(bpl, 14) :
     is_valid_amt_arg(bpl, 11, 0) == 0 ? fail_r(bpl, 15) :
     (let bl = compute_leaf(bpl, 3, 10, 11) in
      sg(bl, 112) == 0 ? fail_r(bl, 16) :
      (let z = ss(bl, 216, lc) + ss(bl, 224, li) + ss(bl, 232, lc) + ss(bl, 240, pl) + ss(bl, 248, 0) + ss(bl, 264, 0) in
       let bv = z != 999999999 ? iterate(verify_step, 34, bl) : bl in
       let st = sg(bv, 264) in
       st == 2 ? fail_r(bv, 21) :
       st == 3 ? fail_r(bv, 22) :
       st == 4 ? fail_r(bv, 23) :
       st == 5 ? fail_r(bv, 17) :
       st == 6 ? fail_r(bv, 18) :
       sg(bv, 248) != pl ? fail_r(bv, 24) :
       eq_buf_arg(bv, 9216, 5, 64) == 0 ? fail_r(bv, 25) :
       (let tlen = arg_len(bv, 6) in
        (tlen != sg(bv, 152) || eq_buf_arg(bv, 9344, 6, tlen) == 0) ? fail_r(bv, 26) :
        (let bc = compute_commit(bv, 2, 3, 4, lc) in
         sg(bc, 112) == 0 ? fail_r(bc, 20) :
         eq_buf_arg(bc, 11008, 9, 64) == 0 ? fail_r(bc, 27) :
         (let b0 = ss(bc, 0, 0) != 999999999 ? bc : bc in
          let bo = o_val_end(out_buf(o_val_m2(out_buf(o_val_m1(out_buf(o_val_pre(b0), 9216, 64)), 9344, sg(b0, 152))), 11008, 64)) in
          flush_exit(bo, 0)))))))));

effect(mmap, write)
fn run_empty(b:int, ac:int) -> int =
  ac != 5 ? fail_r(b, 28) :
  is_valid_id_arg(b, 2) == 0 ? fail_r(b, 4) :
  is_valid_id_arg(b, 3) == 0 ? fail_r(b, 5) :
  is_valid_hash_arg(b, 4) == 0 ? fail_r(b, 6) :
  (let be = compute_empty(b, 3) in
   sg(be, 112) == 0 ? fail_r(be, 19) :
   (let bc = compute_commit(be, 2, 3, 4, 0) in
    sg(bc, 112) == 0 ? fail_r(bc, 20) :
    (let b0 = ss(bc, 0, 0) != 999999999 ? bc : bc in
     let bo = o_val_end(out_buf(o_emp_m1(out_buf(o_emp_pre(b0), 9216, 64)), 11008, 64)) in
     flush_exit(bo, 0))));

// --- Selftest (8 checks) ---
effect(mmap, write)
fn run_selftest(b:int) -> int =
  let z = buf_set_byte(b, 12000, 97) + buf_set_byte(b, 12001, 98) + buf_set_byte(b, 12002, 99) in
  let b1 = z != 999999999 ? sha256_hex_buf(b, 12000, 3, 12032) : b in
  // Check first 8 bytes of sha256("abc") = "ba7816bf"
  (buf_byte(b1,12032)==98 && buf_byte(b1,12033)==97 && buf_byte(b1,12034)==55 && buf_byte(b1,12035)==56 &&
   buf_byte(b1,12036)==49 && buf_byte(b1,12037)==54 && buf_byte(b1,12038)==98 && buf_byte(b1,12039)==102) ?
    (let z2 = buf_set_byte(b1,12100,49)+buf_set_byte(b1,12101,50)+buf_set_byte(b1,12102,51)+buf_set_byte(b1,12103,52)+buf_set_byte(b1,12104,53)+
              buf_set_byte(b1,12110,54)+buf_set_byte(b1,12111,55)+buf_set_byte(b1,12112,56)+buf_set_byte(b1,12113,57)+buf_set_byte(b1,12114,48) in
     let b2 = z2 != 999999999 ? dec_add_buf(b1, 12100, 5, 12110, 5, 12120) : b1 in
     (sg(b2,160)==5 && buf_byte(b2,12120)==56 && buf_byte(b2,12121)==48 && buf_byte(b2,12122)==50 &&
      buf_byte(b2,12123)==51 && buf_byte(b2,12124)==53) ?
       flush_exit(o_end_brace_nl(out_u64(o_st_pre(ss(b2,0,0)!=999999999?b2:b2), 8)), 0) :
       25) :
    10;

effect(mmap, write)
fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let ac = cli_argc() in
  ac < 2 ? fail_r(b, 1) :
  eq_selftest(1) == 1 ? run_selftest(b) :
  eq_verify(1) == 1 ? run_verify(b, ac) :
  eq_empty(1) == 1 ? run_empty(b, ac) :
  fail_r(b, 2);
