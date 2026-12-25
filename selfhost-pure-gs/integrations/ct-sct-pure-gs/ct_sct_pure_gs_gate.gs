// Standalone Pure-GS Zero-Libc RFC 6962 / RFC 9162 CT/SCT & Merkle Verifier
// Subsystem: selfhost-pure-gs/integrations/ct-sct-pure-gs/ct_sct_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only (zero edits to std/).
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

import std/sha256

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn flip_byte(s:ints, off:int) -> ints = w(s, off, r(s, off) ^ 1);

fn fill_step(s:ints, i:int, off:int, base:int, step:int) -> ints =
  w(s, off + i, (base + i * step) & 255);
fn fill_seq(s:ints, off:int, n:int, base:int, step:int) -> ints =
  iterate(fill_step, n, s, off, base, step);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, r(s, src + i));
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints =
  iterate(copy_step, n, s, src, dst);

fn zero_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 0);
fn zero_bytes(s:ints, off:int, n:int) -> ints = iterate(zero_step, n, s, off);

fn ct_eq32_step(s:ints, i:int, a_off:int, b_off:int, acc_slot:int) -> ints =
  w(s, acc_slot, r(s, acc_slot) | (r(s, a_off + i) ^ r(s, b_off + i)));
fn __l_eq32_fin(s:ints, dst:int) -> ints =
  w(s, dst, r(s, dst) == 0 ? 1 : 0);
fn ct_eq32_to(s:ints, a_off:int, b_off:int, dst:int) -> ints =
  __l_eq32_fin(iterate(ct_eq32_step, 32, w(s, dst, 0), a_off, b_off, dst), dst);

fn all_zero32_step(s:ints, i:int, off:int, acc_slot:int) -> ints =
  w(s, acc_slot, r(s, acc_slot) | (r(s, off + i) & 255));
fn all_zero32_to(s:ints, off:int, dst:int) -> ints =
  __l_eq32_fin(iterate(all_zero32_step, 32, w(s, dst, 0), off, dst), dst);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn write_be16(s:ints, o:int, v:int) -> ints =
  w(w(s, o, (v >> 8) & 255), o + 1, v & 255);
fn read_be16(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 8) | (r(s, o + 1) & 255);

fn write_be32(s:ints, o:int, v:int) -> ints =
  put4(s, o, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);
fn read_be32(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 24) | ((r(s, o + 1) & 255) << 16) | ((r(s, o + 2) & 255) << 8) | (r(s, o + 3) & 255);

fn write_be64(s:ints, o:int, hi:int, lo:int) -> ints =
  write_be32(write_be32(s, o, hi), o + 4, lo);

fn ts_gt(hi_a:int, lo_a:int, hi_b:int, lo_b:int) -> int =
  hi_a > hi_b ? 1 : (hi_a < hi_b ? 0 : (lo_a > lo_b ? 1 : 0));

fn set_res(s:ints, ok:int, err:int, aux:int, out_len:int) -> ints =
  put4(s, 4608, ok, err, aux, out_len);

fn __l_rec_write(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int, g1:int, g2:int, g3:int) -> ints =
  w(w(w(w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1),
    7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail),
    7940, (idx <= 14 && ok == 0) ? 0 : g1),
    7941, (idx > 14 && idx <= 26 && ok == 0) ? 0 : g2),
    7942, (idx > 26 && ok == 0) ? 0 : g3);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec_write(s, idx, ok, r(s, 7937), r(s, 7938), r(s, 7939), r(s, 7940), r(s, 7941), r(s, 7942));

fn rec_res(s:ints, idx:int, exp_ok:int) -> ints =
  rec(s, idx, r(s, 4608) == exp_ok ? 1 : 0);

fn __l_rec_eq0(s:ints, idx:int) -> ints = rec(s, idx, r(s, 4612) == 0 ? 1 : 0);
fn __l_rec_sha(s:ints, idx:int) -> ints = rec(s, idx, (r(s, 192) == 1 && r(s, 194) == 32) ? 1 : 0);

// === Domain-separated RFC 6962 / 9162 SHA-256 (std/sha256.gs read-only) ===
fn __l_sha_copy(s:ints, out_off:int) -> ints =
  (r(s, 192) == 1 && r(s, 194) == 32) ? copy_bytes(s, 96, out_off, 32) : set_res(s, 0, 1, r(s, 193), 0);

fn ct_hash_leaf(s:ints, data_off:int, data_len:int, out_off:int) -> ints =
  (data_len < 0 || data_len > 1024) ? set_res(s, 0, 2, data_len, 0) :
    __l_sha_copy(std_sha256_digest_bytes_run(copy_bytes(w(s, 256, 0), data_off, 257, data_len), 256, 1 + data_len), out_off);

fn ct_hash_node(s:ints, left_off:int, right_off:int, out_off:int) -> ints =
  __l_sha_copy(std_sha256_digest_bytes_run(copy_bytes(copy_bytes(w(s, 256, 1), left_off, 257, 32), right_off, 289, 32), 256, 65), out_off);

// === Merkle tree fixture builder (8 deterministic leaves at 2048..2303) ===
fn __l_leaf_i(s:ints, i:int) -> ints =
  ct_hash_leaf(fill_seq(s, 640, 16, 10 + i * 29, 3 + i), 640, 16, 2048 + i * 32);

fn build_tree(s:ints) -> ints =
  let s0 = iterate(__l_leaf_i, 8, s) in
  let s1 = ct_hash_node(s0, 2048, 2080, 2304) in
  let s2 = ct_hash_node(s1, 2112, 2144, 2336) in
  let s3 = ct_hash_node(s2, 2176, 2208, 2368) in
  let s4 = ct_hash_node(s3, 2240, 2272, 2400) in
  let s5 = ct_hash_node(s4, 2304, 2336, 2432) in
  let s6 = ct_hash_node(s5, 2368, 2400, 2464) in
  let s7 = ct_hash_node(s6, 2432, 2464, 2496) in
  let s8 = copy_bytes(s7, 2048, 2528, 32) in
  let s9 = copy_bytes(s8, 2304, 2560, 32) in
  let s10 = ct_hash_node(s9, 2304, 2112, 2592) in
  let s11 = copy_bytes(s10, 2432, 2624, 32) in
  let s12 = ct_hash_node(s11, 2432, 2176, 2656) in
  let s13 = ct_hash_node(s12, 2432, 2368, 2688) in
  let s14 = ct_hash_node(s13, 2368, 2240, 2752) in
  ct_hash_node(s14, 2432, 2752, 2720);

// === Shift helpers for Merkle loops ===
fn shift_even_step(s:ints, _i:int) -> ints =
  let fn_v = r(s, 4700) in
  let sn_v = r(s, 4701) in
  ((fn_v & 1) == 0 && fn_v != 0) ? w(w(s, 4700, fn_v >> 1), 4701, sn_v >> 1) : s;

fn shift_odd_step(s:ints, _i:int) -> ints =
  let fn_v = r(s, 4700) in
  let sn_v = r(s, 4701) in
  ((fn_v & 1) == 1) ? w(w(s, 4700, fn_v >> 1), 4701, sn_v >> 1) : s;

// === RFC 9162 §2.1.3.2 Inclusion Proof Verifier ===
fn __l_inc_shift_after(s:ints) -> ints =
  w(w(s, 4700, r(s, 4700) >> 1), 4701, r(s, 4701) >> 1);

fn __l_inc_ok_init(s:ints) -> ints = w(w(s, 4704, 1), 4705, 0);

fn __l_inc_cmp(s:ints) -> ints =
  r(s, 4612) == 1 ? set_res(s, 1, 0, 0, 32) : set_res(s, 0, 14, 0, 0);

fn __l_inc_branch(s:ints, p_off:int, fn_v:int, sn_v:int) -> ints =
  ((fn_v & 1) == 1 || fn_v == sn_v) ?
    __l_inc_shift_after(iterate(shift_even_step, 32, ct_hash_node(s, p_off, 3584, 3584))) :
    __l_inc_shift_after(ct_hash_node(s, 3584, p_off, 3584));

fn __l_inc_step_run(s:ints, i:int, proof_off:int, fn_v:int, sn_v:int) -> ints =
  sn_v == 0 ? w(w(s, 4704, 0), 4705, 12) :
    __l_inc_branch(s, proof_off + i * 32, fn_v, sn_v);

fn inc_step(s:ints, i:int, proof_off:int) -> ints =
  r(s, 4704) == 0 ? s : __l_inc_step_run(s, i, proof_off, r(s, 4700), r(s, 4701));

fn __l_inc_fin(s:ints, root_off:int) -> ints =
  r(s, 4704) == 0 ? set_res(s, 0, r(s, 4705), r(s, 4701), 0) :
    (r(s, 4701) != 0 ? set_res(s, 0, 13, r(s, 4701), 0) :
      __l_inc_cmp(ct_eq32_to(s, 3584, root_off, 4612)));

fn ct_verify_inclusion(s:ints, leaf_idx:int, tree_size:int, proof_off:int, proof_len:int, leaf_hash_off:int, root_off:int) -> ints =
  (tree_size <= 0 || leaf_idx < 0 || leaf_idx >= tree_size || proof_len < 0 || proof_len > 32) ?
    set_res(s, 0, 11, leaf_idx, 0) :
    (tree_size == 1 ?
      (proof_len != 0 ? set_res(s, 0, 12, proof_len, 0) : __l_inc_cmp(ct_eq32_to(s, leaf_hash_off, root_off, 4612))) :
      __l_inc_fin(iterate(inc_step, proof_len, __l_inc_ok_init(put4(copy_bytes(s, leaf_hash_off, 3584, 32), 4700, leaf_idx, tree_size - 1, 0, proof_len)), proof_off), root_off));

// === RFC 9162 §2.1.4.2 Consistency Proof Verifier ===
fn __l_con_shift_after(s:ints) -> ints =
  w(w(s, 4700, r(s, 4700) >> 1), 4701, r(s, 4701) >> 1);

fn __l_con_hash_both(s:ints, p_off:int) -> ints =
  __l_con_shift_after(iterate(shift_even_step, 32, ct_hash_node(ct_hash_node(s, p_off, 3648, 3648), p_off, 3680, 3680)));

fn __l_con_hash_right(s:ints, p_off:int) -> ints =
  __l_con_shift_after(ct_hash_node(s, 3680, p_off, 3680));

fn __l_con_branch(s:ints, p_off:int, fn_v:int, sn_v:int) -> ints =
  ((fn_v & 1) == 1 || fn_v == sn_v) ? __l_con_hash_both(s, p_off) : __l_con_hash_right(s, p_off);

fn __l_con_step_run(s:ints, i:int, proof_off:int, start_idx:int, fn_v:int, sn_v:int) -> ints =
  sn_v == 0 ? w(w(s, 4704, 0), 4705, 23) :
    __l_con_branch(s, proof_off + (start_idx + i) * 32, fn_v, sn_v);

fn con_step(s:ints, i:int, proof_off:int, start_idx:int) -> ints =
  r(s, 4704) == 0 ? s : __l_con_step_run(s, i, proof_off, start_idx, r(s, 4700), r(s, 4701));

fn __l_con_cmp_res(s:ints, eq_first:int) -> ints =
  (eq_first == 1 && r(s, 4612) == 1) ? set_res(s, 1, 0, 0, 32) : set_res(s, 0, 25, eq_first, 0);

fn __l_con_cmp2(s:ints, second_hash_off:int) -> ints =
  __l_con_cmp_res(ct_eq32_to(s, 3680, second_hash_off, 4612), r(s, 4612));

fn __l_con_fin(s:ints, first_hash_off:int, second_hash_off:int) -> ints =
  r(s, 4704) == 0 ? set_res(s, 0, r(s, 4705), r(s, 4701), 0) :
    (r(s, 4701) != 0 ? set_res(s, 0, 24, r(s, 4701), 0) :
      __l_con_cmp2(ct_eq32_to(s, 3648, first_hash_off, 4612), second_hash_off));

fn __l_con_loop(s:ints, first:int, second:int, proof_off:int, proof_len:int, start_idx:int, first_hash_off:int, second_hash_off:int) -> ints =
  __l_con_fin(iterate(con_step, proof_len - start_idx, iterate(shift_odd_step, 32, w(w(put4(s, 4700, first - 1, second - 1, 0, proof_len), 4704, 1), 4705, 0)), proof_off, start_idx), first_hash_off, second_hash_off);

fn ct_verify_consistency(s:ints, first:int, second:int, proof_off:int, proof_len:int, first_hash_off:int, second_hash_off:int) -> ints =
  (first <= 0 || second <= 0 || first > second || proof_len < 0 || proof_len > 32) ?
    set_res(s, 0, 21, first, 0) :
    (first == second ?
      (proof_len != 0 ? set_res(s, 0, 22, proof_len, 0) : __l_inc_cmp(ct_eq32_to(s, first_hash_off, second_hash_off, 4612))) :
      (proof_len < 1 ? set_res(s, 0, 22, proof_len, 0) :
        (((first & (first - 1)) == 0) ?
          __l_con_loop(copy_bytes(copy_bytes(s, first_hash_off, 3648, 32), first_hash_off, 3680, 32), first, second, proof_off, proof_len, 0, first_hash_off, second_hash_off) :
          __l_con_loop(copy_bytes(copy_bytes(s, proof_off, 3648, 32), proof_off, 3680, 32), first, second, proof_off, proof_len, 1, first_hash_off, second_hash_off))));

// === SCT v1/v2 parser (RFC 6962 / 9162) ===
fn valid_hash_alg(a:int) -> int = (a == 4 || a == 5 || a == 6) ? 1 : 0;
fn valid_sig_alg(a:int) -> int = (a == 1 || a == 3) ? 1 : 0;

fn __l_sct_parse_sig(s:ints, off:int, len:int, ext_len:int, h_alg:int, s_alg:int, sig_len:int) -> ints =
  (valid_hash_alg(h_alg) == 0 || valid_sig_alg(s_alg) == 0) ? set_res(s, 0, 35, h_alg, 0) :
    ((sig_len < 64 || sig_len > 512) ? set_res(s, 0, 36, sig_len, 0) :
      ((43 + ext_len + 4 + sig_len) < len ? set_res(s, 0, 37, len, 0) :
        ((43 + ext_len + 4 + sig_len) > len ? set_res(s, 0, 36, len, 0) :
          set_res(put4(s, 4619, ext_len, h_alg, s_alg, sig_len), 1, 0, r(s, 4616), len))));

fn __l_sct_parse_ext(s:ints, off:int, len:int, ext_len:int) -> ints =
  (ext_len < 0 || ext_len > 256 || (43 + ext_len + 4) > len) ? set_res(s, 0, 34, ext_len, 0) :
    __l_sct_parse_sig(s, off, len, ext_len, r(s, off + 43 + ext_len), r(s, off + 43 + ext_len + 1), read_be16(s, off + 43 + ext_len + 2));

fn __l_sct_parse_after_logid(s:ints, off:int, len:int, max_hi:int, max_lo:int) -> ints =
  r(s, 4612) == 1 ? set_res(s, 0, 32, 0, 0) :
    (ts_gt(read_be32(s, off + 33), read_be32(s, off + 37), max_hi, max_lo) == 1 ? set_res(s, 0, 33, 0, 0) :
      __l_sct_parse_ext(w(w(s, 4617, read_be32(s, off + 33)), 4618, read_be32(s, off + 37)), off, len, read_be16(s, off + 41)));

fn parse_sct(s:ints, off:int, len:int, max_hi:int, max_lo:int) -> ints =
  len < 47 ? set_res(s, 0, 36, len, 0) :
    ((r(s, off) != 0 && r(s, off) != 1) ? set_res(s, 0, 31, r(s, off), 0) :
      __l_sct_parse_after_logid(all_zero32_to(copy_bytes(w(s, 4616, r(s, off)), off + 1, 4624, 32), 4624, 4612), off, len, max_hi, max_lo));

// === STH v1/v2 parser ===
fn __l_sth_parse_sig(s:ints, off:int, len:int, h_alg:int, s_alg:int, sig_len:int) -> ints =
  (valid_hash_alg(h_alg) == 0 || valid_sig_alg(s_alg) == 0) ? set_res(s, 0, 44, h_alg, 0) :
    ((sig_len < 64 || sig_len > 512) ? set_res(s, 0, 44, sig_len, 0) :
      ((53 + sig_len) != len ? set_res(s, 0, 44, len, 0) :
        set_res(w(s, 4613, read_be32(s, off + 5)), 1, 0, r(s, off), len)));

fn parse_sth(s:ints, off:int, len:int, max_hi:int, max_lo:int) -> ints =
  len < 53 ? set_res(s, 0, 44, len, 0) :
    ((r(s, off) != 0 && r(s, off) != 1) ? set_res(s, 0, 41, r(s, off), 0) :
      (ts_gt(read_be32(s, off + 9), read_be32(s, off + 13), max_hi, max_lo) == 1 ? set_res(s, 0, 43, 0, 0) :
        __l_sth_parse_sig(copy_bytes(s, off + 17, 3712, 32), off, len, r(s, off + 49), r(s, off + 50), read_be16(s, off + 51))));

// === Fixture builders for SCT & STH ===
fn build_sct(s:ints, off:int, ver:int, zero_logid:int, ts_hi:int, ts_lo:int, ext_len:int, h_alg:int, s_alg:int, sig_len:int, extra:int) -> ints =
  let s0 = w(s, off, ver) in
  let s1 = zero_logid == 1 ? zero_bytes(s0, off + 1, 32) : fill_seq(s0, off + 1, 32, 33, 5) in
  let s2 = write_be64(s1, off + 33, ts_hi, ts_lo) in
  let s3 = write_be16(s2, off + 41, ext_len) in
  let ext_w = ext_len > 256 ? 0 : ext_len in
  let s4 = fill_seq(s3, off + 43, ext_w, 7, 1) in
  let s5 = w(w(s4, off + 43 + ext_w, h_alg), off + 43 + ext_w + 1, s_alg) in
  let s6 = write_be16(s5, off + 43 + ext_w + 2, sig_len) in
  let s7 = fill_seq(s6, off + 43 + ext_w + 4, sig_len, 170, 3) in
  w(s7, off + 43 + ext_w + 4 + sig_len, extra);

fn build_sth(s:ints, off:int, ver:int, sz_lo:int, ts_hi:int, ts_lo:int, root_off:int, h_alg:int, s_alg:int, sig_len:int) -> ints =
  let s0 = write_be64(w(s, off, ver), off + 1, 0, sz_lo) in
  let s1 = copy_bytes(write_be64(s0, off + 9, ts_hi, ts_lo), root_off, off + 17, 32) in
  let s2 = write_be16(w(w(s1, off + 49, h_alg), off + 50, s_alg), off + 51, sig_len) in
  fill_seq(s2, off + 53, sig_len, 85, 7);

// === Group 1: Merkle hashing, second-preimage & inclusion proofs (checks 1..14) ===
fn run_g1_a(s:ints) -> ints =
  let s1 = __l_rec_sha(build_tree(s), 1) in
  let s2 = ct_hash_leaf(copy_bytes(copy_bytes(s1, 2048, 700, 32), 2080, 732, 32), 700, 64, 3712) in
  let s3 = __l_rec_eq0(ct_eq32_to(s2, 3712, 2304, 4612), 2) in
  let s4 = ct_hash_leaf(w(s3, 700, 0), 700, 0, 3712) in
  let s5 = ct_hash_leaf(w(s4, 700, 0), 700, 1, 3744) in
  let s6 = __l_rec_eq0(ct_eq32_to(s5, 3712, 3744, 4612), 3) in
  let s7 = rec_res(ct_verify_inclusion(s6, 0, 1, 3072, 0, 2048, 2528), 4, 1) in
  let s8 = rec_res(ct_verify_inclusion(copy_bytes(s7, 2080, 3072, 32), 0, 2, 3072, 1, 2048, 2560), 5, 1) in
  let s9 = rec_res(ct_verify_inclusion(copy_bytes(s8, 2048, 3072, 32), 1, 2, 3072, 1, 2080, 2560), 6, 1) in
  rec_res(ct_verify_inclusion(copy_bytes(s9, 2304, 3072, 32), 2, 3, 3072, 1, 2112, 2592), 7, 1);

fn run_g1_b(s:ints) -> ints =
  let s1 = rec_res(ct_verify_inclusion(copy_bytes(s, 2432, 3072, 32), 4, 5, 3072, 1, 2176, 2656), 8, 1) in
  let s2 = rec_res(ct_verify_inclusion(copy_bytes(copy_bytes(copy_bytes(s1, 2176, 3072, 32), 2240, 3104, 32), 2432, 3136, 32), 5, 7, 3072, 3, 2208, 2720), 9, 1) in
  let s3 = rec_res(ct_verify_inclusion(copy_bytes(copy_bytes(copy_bytes(s2, 2112, 3072, 32), 2304, 3104, 32), 2464, 3136, 32), 3, 8, 3072, 3, 2144, 2496), 10, 1) in
  let s4 = rec_res(ct_verify_inclusion(s3, 8, 8, 3072, 3, 2144, 2496), 11, 0) in
  let s5 = rec_res(ct_verify_inclusion(flip_byte(copy_bytes(s4, 2144, 3744, 32), 3744), 3, 8, 3072, 3, 3744, 2496), 12, 0) in
  let s6 = rec_res(ct_verify_inclusion(flip_byte(s5, 3072), 3, 8, 3072, 3, 2144, 2496), 13, 0) in
  rec_res(ct_verify_inclusion(s6, 0, 1, 3072, 1, 2048, 2528), 14, 0);

// === Group 2: Merkle consistency proofs (checks 15..26) ===
fn run_g2_a(s:ints) -> ints =
  let s1 = rec_res(ct_verify_consistency(s, 1, 1, 3072, 0, 2528, 2528), 15, 1) in
  let s2 = rec_res(ct_verify_consistency(copy_bytes(s1, 2336, 3072, 32), 2, 4, 3072, 1, 2560, 2624), 16, 1) in
  let s3 = rec_res(ct_verify_consistency(copy_bytes(s2, 2464, 3072, 32), 4, 8, 3072, 1, 2624, 2496), 17, 1) in
  let p18 = copy_bytes(copy_bytes(copy_bytes(copy_bytes(s3, 2112, 3072, 32), 2144, 3104, 32), 2304, 3136, 32), 2752, 3168, 32) in
  let s4 = rec_res(ct_verify_consistency(p18, 3, 7, 3072, 4, 2592, 2720), 18, 1) in
  let p19 = copy_bytes(copy_bytes(copy_bytes(copy_bytes(s4, 2112, 3072, 32), 2144, 3104, 32), 2304, 3136, 32), 2464, 3168, 32) in
  let s5 = rec_res(ct_verify_consistency(p19, 3, 8, 3072, 4, 2592, 2496), 19, 1) in
  rec_res(ct_verify_consistency(copy_bytes(s5, 2752, 3072, 32), 4, 7, 3072, 1, 2624, 2720), 20, 1);

fn run_g2_b(s:ints) -> ints =
  let p21 = copy_bytes(copy_bytes(copy_bytes(copy_bytes(s, 2176, 3072, 32), 2208, 3104, 32), 2400, 3136, 32), 2432, 3168, 32) in
  let s1 = rec_res(ct_verify_consistency(p21, 5, 8, 3072, 4, 2656, 2496), 21, 1) in
  let p22 = copy_bytes(copy_bytes(copy_bytes(s1, 2368, 3072, 32), 2400, 3104, 32), 2432, 3136, 32) in
  let s2 = rec_res(ct_verify_consistency(p22, 6, 8, 3072, 3, 2688, 2496), 22, 1) in
  let s3 = rec_res(ct_verify_consistency(s2, 5, 4, 3072, 1, 2656, 2624), 23, 0) in
  let s4 = rec_res(ct_verify_consistency(s3, 0, 4, 3072, 1, 2528, 2624), 24, 0) in
  let p25 = flip_byte(copy_bytes(copy_bytes(copy_bytes(copy_bytes(s4, 2112, 3072, 32), 2144, 3104, 32), 2304, 3136, 32), 2752, 3168, 32), 3104) in
  let s5 = rec_res(ct_verify_consistency(p25, 3, 7, 3072, 4, 2592, 2720), 25, 0) in
  rec_res(ct_verify_consistency(flip_byte(copy_bytes(copy_bytes(s5, 2464, 3072, 32), 2624, 3744, 32), 3744), 4, 8, 3072, 1, 3744, 2496), 26, 0);

// === Group 3: SCT v1/v2, STH & tamper/bounds rejects (checks 27..40) ===
fn run_g3_a(s:ints) -> ints =
  let s1 = rec_res(parse_sct(build_sct(s, 4096, 0, 0, 0, 1700000100, 0, 4, 3, 70, 0), 4096, 117, 0, 1700000900), 27, 1) in
  let s2 = rec_res(parse_sct(build_sct(s1, 4096, 1, 0, 0, 1700000200, 8, 4, 1, 64, 0), 4096, 119, 0, 1700000900), 28, 1) in
  let s3 = rec_res(parse_sct(build_sct(s2, 4096, 2, 0, 0, 1700000100, 0, 4, 3, 70, 0), 4096, 117, 0, 1700000900), 29, 0) in
  let s4 = rec_res(parse_sct(build_sct(s3, 4096, 0, 0, 0, 1700001000, 0, 4, 3, 70, 0), 4096, 117, 0, 1700000900), 30, 0) in
  let s5 = rec_res(parse_sct(build_sct(s4, 4096, 0, 1, 0, 1700000100, 0, 4, 3, 70, 0), 4096, 117, 0, 1700000900), 31, 0) in
  let s6 = rec_res(parse_sct(build_sct(s5, 4096, 0, 0, 0, 1700000100, 0, 0, 3, 70, 0), 4096, 117, 0, 1700000900), 32, 0) in
  rec_res(parse_sct(build_sct(s6, 4096, 0, 0, 0, 1700000100, 0, 4, 3, 70, 0), 4096, 116, 0, 1700000900), 33, 0);

fn __l_chk40_b(s:ints) -> ints =
  r(s, 4612) == 1 ? ct_eq32_to(flip_byte(copy_bytes(s, 3712, 3744, 32), 3744), 3744, 2496, 4612) : w(s, 4612, 1);
fn __l_chk40_a(s:ints) -> ints =
  __l_chk40_b(ct_eq32_to(s, 3712, 2496, 4612));
fn __l_chk40_fin(s:ints) -> ints = rec(s, 40, r(s, 4612) == 0 ? 1 : 0);
fn __l_chk40(s:ints) -> ints =
  r(s, 4608) == 1 ? __l_chk40_fin(__l_chk40_a(s)) : rec(s, 40, 0);

fn run_g3_b(s:ints) -> ints =
  let s1 = rec_res(parse_sct(build_sct(s, 4096, 0, 0, 0, 1700000100, 0, 4, 3, 70, 99), 4096, 118, 0, 1700000900), 34, 0) in
  let s2 = rec_res(parse_sct(build_sct(s1, 4096, 0, 0, 0, 1700000100, 300, 4, 3, 70, 0), 4096, 117, 0, 1700000900), 35, 0) in
  let s3 = rec_res(parse_sth(build_sth(s2, 4096, 0, 8, 0, 1700000500, 2496, 4, 3, 70), 4096, 123, 0, 1700000900), 36, 1) in
  let s4 = rec_res(parse_sth(build_sth(s3, 4096, 3, 8, 0, 1700000500, 2496, 4, 3, 70), 4096, 123, 0, 1700000900), 37, 0) in
  let s5 = rec_res(parse_sth(build_sth(s4, 4096, 0, 8, 0, 1700001000, 2496, 4, 3, 70), 4096, 123, 0, 1700000900), 38, 0) in
  let s6 = rec_res(parse_sth(build_sth(s5, 4096, 0, 8, 0, 1700000500, 2496, 4, 3, 70), 4096, 124, 0, 1700000900), 39, 0) in
  __l_chk40(parse_sth(build_sth(s6, 4096, 0, 8, 0, 1700000500, 2496, 4, 3, 70), 4096, 123, 0, 1700000900));

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 40 && r(s, 7938) == 40) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1129599811); // 0x43545343 ("CTSC")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1)))))));
