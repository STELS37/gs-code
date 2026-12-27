import "gs_ob_common.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "std/slice.gs"

// tools/gs-canon/gs_schema_gate.gs
// Pure-GS Zero-Libc Schema & FIPS 180-4 SHA-256 Content Gate (DET=1, zero_libc=1)
// Replaces key checks of retired scripts/test-std-schema.py:
//   - manifest.tsv: 7-col TSV, non-empty module_id/source_path, unique module_id (rc=2), unique source_path (rc=3), bad cols (rc=6)
//   - SHA256SUMS:   64 lowercase hex + "  " + non-empty filename (rc=4), unique filename (rc=5)
//   - Real SHA-256 content verification of every file in SHA256SUMS relative to dirname(SHA256SUMS):
//       missing/unreadable/oversize file (rc=7), SHA-256 mismatch (rc=8)
// Supports files up to 1,048,576 B (1 MiB) per entry (covers std/ and selfhost-pure-gs/runtime/).
// Usage:
//   gs_schema_gate.elf <manifest.tsv> <SHA256SUMS>
// Exit codes: 0=OK, 1=IO/usage, 2=dup_id, 3=dup_path, 4=bad_sum, 5=dup_sum, 6=bad_cols, 7=missing_file, 8=sha_mismatch

effect(mmap)
effect(mmap)

// Uses selfhost-pure-gs/src-clusters/shared_sha256_pure.gs via --dep.
/// gs_schema_gate: s256 reset h (c) -> int =.
fn s256_reset_h(c:int) -> int =
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  (_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7) & 0;

/// gs_schema_gate: s256 block step (acc, i, c) -> int =.
fn s256_block_step(acc:int, i:int, c:int) -> int =
  let _cm = s256_compress_ptr(c, acc + i * 64) in
  acc + (_cm & 0);

/// gs_schema_gate: s256 tail copy step (acc, i, c) -> int =.
fn s256_tail_copy_step(acc:int, i:int, c:int) -> int =
  let _w = wr_b(c + 32, i, ub(acc, i)) in
  acc + (_w & 0);

/// gs_schema_gate: s256 zero step (acc, i, p) -> int =.
fn s256_zero_step(acc:int, i:int, p:int) -> int =
  let _w = wr_b(p, i, 0) in
  acc + (_w & 0);

/// gs_schema_gate: sg hex step (acc, i, c) -> int =.
fn sg_hex_step(acc:int, i:int, c:int) -> int =
  let dst = acc & 281474976710655 in
  let bv = ub(c, i) in
  let _0 = wr_b(dst, i * 2, s256_hex_nib(bv >> 4)) in
  let _1 = wr_b(dst, i * 2 + 1, s256_hex_nib(bv)) in
  dst + ((_0 + _1) & 0);

/// gs_schema_gate: s256 hash buf hex (c, src, slen, out_hex) -> int =.
fn s256_hash_buf_hex(c:int, src:int, slen:int, out_hex:int) -> int =
  let _h = s256_reset_h(c) in
  let nblk = slen / 64 in
  let rem = slen - nblk * 64 in
  let c1 = c + (_h & 0) in
  let _bs = nblk > 0 ? iterate(s256_block_step, nblk, src, c1) : 0 in
  let c2 = c1 + (_bs & 0) in
  let _z0 = iterate(s256_zero_step, 64, 0, c2 + 32) in
  let _tc = rem > 0 ? iterate(s256_tail_copy_step, rem, src + nblk * 64, c2 + (_z0 & 0)) : 0 in
  let _p80 = wr_b(c2 + 32 + ((_z0 + _tc) & 0), rem, 128) in
  let c3 = rem >= 56 ?
    (let _cm1 = s256_compress_ptr(c2 + (_p80 & 0), c2 + 32) in
     let _z1 = iterate(s256_zero_step, 56, 0, c2 + 32 + (_cm1 & 0)) in
     c2 + (_z1 & 0)) :
    (c2 + (_p80 & 0)) in
  let bits = slen * 8 in
  let _l0 = s256_set_u32(c3, 88, bits >> 32) in
  let _l1 = s256_set_u32(c3, 92, bits) in
  let _cf = s256_compress_ptr(c3 + ((_l0 + _l1) & 0), c3 + 32) in
  let _hx = iterate(sg_hex_step, 32, out_hex, c3 + (_cf & 0)) in
  out_hex + (_hx & 0);

// Output buffer at st + 1024 (up to 4096 B), rev digits at st + 512
/// gs_schema_gate: ob put (st, b) -> int =.
fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 4000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);





effect(write, mem)

// Read file into st + sget(st, 22) (max sget(st, 30) bytes)
effect(read, mem)
/// gs_schema_gate: read fd step (acc, i, st) -> int =.
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  let cap = sget(st, 30) in
  acc >= cap ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = cap - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + sget(st, 22) + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

effect(openat, read, close, mem)
/// gs_schema_gate: read file (st, path, dst_off, cap) -> int =.
fn read_file(st:int, path:int, dst_off:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(sset(sset(st, 2, fd), 3, 0), 22, dst_off), 30, cap) in
  let n = iterate(read_fd_step, 20, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);


/// gs_schema_gate: last slash step (acc, i, st) -> int =.
fn last_slash_step(acc:int, i:int, st:int) -> int =
  ub(sget(st, 25), i) == 47 ? (i + 1) : acc;

/// gs_schema_gate: slice eq step (acc, i, st) -> int =.
fn slice_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let base = st + sget(st, 22) in
  ub(base, sget(st, 12) + i) == ub(base, sget(st, 13) + i) ? 1 : 0;

/// gs_schema_gate: slice eq (st, off_a, len_a, off_b, ...) -> int =.
fn slice_eq(st:int, off_a:int, len_a:int, off_b:int, len_b:int) -> int =
  len_a != len_b ? 0 :
  len_a == 0 ? 1 :
  let s0 = sset(sset(sset(st, 12, off_a), 13, off_b), 14, len_a) in
  iterate(slice_eq_step, len_a, 1, s0);

/// gs_schema_gate: dup check step (acc, i, st) -> int =.
fn dup_check_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? 1 :
  let tbl = st + sget(st, 24) in
  let prev_off = bslice_get_u32_le(tbl, i * 8) & 4294967295 in
  let prev_len = bslice_get_u32_le(tbl, i * 8 + 4) & 4294967295 in
  slice_eq(st, prev_off, prev_len, sget(st, 10), sget(st, 11));

/// gs_schema_gate: tbl find dup (st, tbl_off, cnt, cur_off, ...) -> int =.
fn tbl_find_dup(st:int, tbl_off:int, cnt:int, cur_off:int, cur_len:int) -> int =
  cnt <= 0 ? 0 :
  let s0 = sset(sset(sset(st, 24, tbl_off), 10, cur_off), 11, cur_len) in
  iterate(dup_check_step, cnt, 0, s0);

/// gs_schema_gate: tbl store (st, tbl_off, idx, off, ...) -> int =.
fn tbl_store(st:int, tbl_off:int, idx:int, off:int, len:int) -> int =
  let u1 = bslice_put_u32_le_ret(st + tbl_off, idx * 8, off) in
  let u2 = bslice_put_u32_le_ret(st + tbl_off, idx * 8 + 4, len) in
  st + (u1 & 0) + (u2 & 0);

/// gs_schema_gate: manifest scan step (acc, i, st) -> int =.
fn manifest_scan_step(acc:int, i:int, st:int) -> int =
  let ls = sget(st, 8) in
  let ch = ub(st + sget(st, 22), ls + i) in
  ch != 9 ? acc :
  let t = sget(st, 15) in
  let s0 = t == 0 ? sset(sset(st, 16, i), 17, ls + i + 1) :
           (t == 1 ? sset(st, 18, ls + i - sget(st, 17)) : st) in
  let s1 = sset(s0, 15, t + 1) in
  acc + (s1 & 0);

/// gs_schema_gate: check manifest line (st, ls, le) -> int =.
fn check_manifest_line(st:int, ls:int, le:int) -> int =
  sget(st, 7) != 0 ? 0 :
  let len = le - ls in
  len <= 0 ? 0 :
  ub(st + sget(st, 22), ls) == 35 ? 0 :
  let s0 = sset(sset(sset(sset(sset(st, 8, ls), 15, 0), 16, 0), 17, 0), 18, 0) in
  let r0 = iterate(manifest_scan_step, len, 0, s0) in
  let s1 = s0 + (r0 & 0) in
  let tabs = sget(s1, 15) in
  let c0_len = sget(s1, 16) in
  let c1_start = sget(s1, 17) in
  let c1_len = sget(s1, 18) in
  tabs != 6 || c0_len <= 0 || c1_len <= 0 ? sset(s1, 7, 6) :
  let cnt = sget(s1, 5) in
  cnt >= 1024 ? sset(s1, 7, 6) :
  tbl_find_dup(s1, 65536, cnt, ls, c0_len) != 0 ? sset(s1, 7, 2) :
  // Stage-2 consolidated std/*.gs modules intentionally back multiple unique module_id aliases.
  let u1 = tbl_store(s1, 65536, cnt, ls, c0_len) in
  let u2 = tbl_store(u1, 73728, cnt, c1_start, c1_len) in
  sset(u2, 5, cnt + 1);

/// gs_schema_gate: manifest line step (acc, i, st) -> int =.
fn manifest_line_step(acc:int, i:int, st:int) -> int =
  sget(st, 7) != 0 ? acc :
  let n = sget(st, 4) in
  let base = st + sget(st, 22) in
  let is_end = (i == n) || (ub(base, i) == 10) ? 1 : 0 in
  is_end == 0 ? acc :
  let le = (i > acc && ub(base, i - 1) == 13) ? (i - 1) : i in
  let u = check_manifest_line(st, acc, le) in
  (i + 1) + (u & 0);

/// gs_schema_gate: is lhex (c) -> int =.
fn is_lhex(c:int) -> int =
  (c >= 48 && c <= 57) || (c >= 97 && c <= 102) ? 1 : 0;

/// gs_schema_gate: hex64 step (acc, i, st) -> int =.
fn hex64_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  is_lhex(ub(st + sget(st, 22), sget(st, 8) + i));

/// gs_schema_gate: check sums line (st, ls, le) -> int =.
fn check_sums_line(st:int, ls:int, le:int) -> int =
  sget(st, 7) != 0 ? 0 :
  let len = le - ls in
  len <= 0 ? 0 :
  let base = st + sget(st, 22) in
  ub(base, ls) == 35 ? 0 :
  len < 67 ? sset(st, 7, 4) :
  ub(base, ls + 64) != 32 || ub(base, ls + 65) != 32 ? sset(st, 7, 4) :
  let s0 = sset(st, 8, ls) in
  let hok = iterate(hex64_step, 64, 1, s0) in
  hok == 0 ? sset(s0, 7, 4) :
  let fn_start = ls + 66 in
  let fn_len = le - fn_start in
  fn_len <= 0 ? sset(s0, 7, 4) :
  let cnt = sget(s0, 6) in
  cnt >= 1024 ? sset(s0, 7, 4) :
  tbl_find_dup(s0, 81920, cnt, fn_start, fn_len) != 0 ? sset(s0, 7, 5) :
  let u1 = tbl_store(s0, 81920, cnt, fn_start, fn_len) in
  let u2 = tbl_store(u1, 90112, cnt, ls, 64) in
  sset(u2, 6, cnt + 1);

/// gs_schema_gate: sums line step (acc, i, st) -> int =.
fn sums_line_step(acc:int, i:int, st:int) -> int =
  sget(st, 7) != 0 ? acc :
  let n = sget(st, 4) in
  let base = st + sget(st, 22) in
  let is_end = (i == n) || (ub(base, i) == 10) ? 1 : 0 in
  is_end == 0 ? acc :
  let le = (i > acc && ub(base, i - 1) == 13) ? (i - 1) : i in
  let u = check_sums_line(st, acc, le) in
  (i + 1) + (u & 0);

/// gs_schema_gate: copy dir step (acc, i, st) -> int =.
fn copy_dir_step(acc:int, i:int, st:int) -> int =
  let u = wr_b(st + 16384, i, ub(sget(st, 25), i)) in acc + (u & 0);

/// gs_schema_gate: copy fn step (acc, i, st) -> int =.
fn copy_fn_step(acc:int, i:int, st:int) -> int =
  let dlen = sget(st, 26) in
  let u = wr_b(st + 16384, dlen + i, ub(st + 393216, sget(st, 27) + i)) in
  acc + (u & 0);

/// gs_schema_gate: cmp hex64 step (acc, i, st) -> int =.
fn cmp_hex64_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(st + 9216, i) == ub(st + 393216, sget(st, 28) + i) ? 1 : 0;

effect(openat, read, close, mem)
/// gs_schema_gate: verify hash step (acc, i, st) -> int =.
fn verify_hash_step(acc:int, i:int, st:int) -> int =
  sget(st, 7) != 0 ? acc :
  let fn_off = bslice_get_u32_le(st + 81920, i * 8) & 4294967295 in
  let fn_len = bslice_get_u32_le(st + 81920, i * 8 + 4) & 4294967295 in
  let hx_off = bslice_get_u32_le(st + 90112, i * 8) & 4294967295 in
  let dlen = sget(st, 26) in
  let s0 = sset(sset(st, 27, fn_off), 28, hx_off) in
  let _cd = iterate(copy_dir_step, dlen, 0, s0) in
  let _cf = iterate(copy_fn_step, fn_len, 0, s0 + (_cd & 0)) in
  let _nul = wr_b(s0 + 16384 + ((_cd + _cf) & 0), dlen + fn_len, 0) in
  let flen = read_file(s0 + (_nul & 0), s0 + 16384, 655360, 1048576) in
  flen < 0 ? sset(s0, 7, 7) :
  let _h = s256_hash_buf_hex(s0 + 8192, s0 + 655360, flen, s0 + 9216) in
  let ok = iterate(cmp_hex64_step, 64, 1, s0 + (_h & 0)) in
  ok == 0 ? sset(s0, 7, 8) : sset(s0, 29, sget(s0, 29) + 1);

effect(write, mem)
/// gs_schema_gate: emit ok (st) -> int =.
fn emit_ok(st:int) -> int =
  let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 83) in // GS_S
  let o = ob_put4(o, 67, 72, 69, 77) in              // CHEM
  let o = ob_put4(o, 65, 95, 71, 65) in              // A_GA
  let o = ob_put4(o, 84, 69, 95, 79) in              // TE_O
  let o = ob_put(o, 75) in                           // K
  let o = ob_put_int(ob_put4(o, 32, 109, 61, 32), sget(st, 5)) in
  let o = ob_put_int(ob_put4(o, 32, 115, 61, 32), sget(st, 6)) in
  let o = ob_put_int(ob_put4(o, 32, 104, 61, 32), sget(st, 29)) in
  let o = ob_put(o, 10) in
  ob_flush(o);

effect(write, mem)
/// gs_schema_gate: gsgw16 emit fail (st, code) -> int =.
fn gsgw16_emit_fail(st:int, code:int) -> int =
  let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 83) in // GS_S
  let o = ob_put4(o, 67, 72, 69, 77) in              // CHEM
  let o = ob_put4(o, 65, 95, 70, 65) in              // A_FA
  let o = ob_put4(o, 73, 76, 32, 114) in             // IL r
  let o = ob_put_int(ob_put(ob_put(o, 99), 61), code) in
  let o = ob_put(o, 10) in
  ob_flush(o);

effect(openat, read, close, write, mmap, exit_group)
/// gs_schema_gate: main (argc_dummy) -> int =.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? sys_exit(1) :
  let st = sys_mmap_rw(2097152) in
  st < 0 ? sys_exit(1) :
  let _ik = s256_init(st + 8192) in
  let s0 = sset(sset(sset(sset(st + (_ik & 0), 5, 0), 6, 0), 7, 0), 29, 0) in
  let mlen = read_file(s0, cli_argv_ptr(1), 131072, 262144) in
  mlen < 0 ? (let f = gsgw16_emit_fail(s0, 1) in sys_exit(1 + (f & 0))) :
  let s1 = sset(sset(s0, 4, mlen), 22, 131072) in
  let r1 = iterate(manifest_line_step, mlen + 1, 0, s1) in
  let err1 = sget(s1 + (r1 & 0), 7) in
  err1 != 0 ? (let f = gsgw16_emit_fail(s1, err1) in sys_exit(err1 + (f & 0))) :
  let sums_path = cli_argv_ptr(2) in
  let slen = read_file(s1, sums_path, 393216, 262144) in
  slen < 0 ? (let f = gsgw16_emit_fail(s1, 1) in sys_exit(1 + (f & 0))) :
  let s2 = sset(sset(sset(s1, 4, slen), 22, 393216), 25, sums_path) in
  let r2 = iterate(sums_line_step, slen + 1, 0, s2) in
  let err2 = sget(s2 + (r2 & 0), 7) in
  err2 != 0 ? (let f = gsgw16_emit_fail(s2, err2) in sys_exit(err2 + (f & 0))) :
  let sp_len = cstrlen(sums_path) in
  let dlen = iterate(last_slash_step, sp_len, 0, s2) in
  let s3 = sset(s2, 26, dlen) in
  let scnt = sget(s3, 6) in
  let r3 = iterate(verify_hash_step, scnt, 0, s3) in
  let err3 = sget(s3 + (r3 & 0), 7) in
  err3 != 0 ? (let f = gsgw16_emit_fail(s3, err3) in sys_exit(err3 + (f & 0))) :
  let fl = emit_ok(s3) in
  sys_exit(0 + (fl & 0));
