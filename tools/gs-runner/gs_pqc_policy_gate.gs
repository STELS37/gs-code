// Pure-GS zero-libc multiarch-pqc-only-policy gate (strict default profile).
// Scans tools/**/*.gs (skipping // comment lines) and std/crypto_aead_hash.gs + std/manifest.tsv,
// strips (ML|SLH|FN)[-_ ]?DSA case-insensitively, asserts 0 word-bounded matches of:
//   x25519|ed25519|ecdh|ecdsa|rsa|eddsa|curve25519|secp256k1|secp256r1|prime256v1
// Also checks the 3 PQC emitter files exist and runs a negative self-test.
// Optional argv[1]: alternate tools dir to scan (for fail-closed negative testing).

import "std/slice.gs"

/// Reads an unsigned byte at offset i from buffer p masked to 0..255.
fn w28_pqcpg_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Writes the low 8 bits of v at offset i in buffer p.
fn w28_pqcpg_wb(p:int, i:int, v:int) -> int = buf_set_byte(p, i, v & 255);
/// Loads the 64-bit state slot at index slot from state buffer st.
fn w28_pqcpg_sget(st:int, slot:int) -> int =
  let o = slot * 8 in
  w28_pqcpg_ub(st, o) | (w28_pqcpg_ub(st, o+1) << 8) | (w28_pqcpg_ub(st, o+2) << 16) | (w28_pqcpg_ub(st, o+3) << 24) |
  (w28_pqcpg_ub(st, o+4) << 32) | (w28_pqcpg_ub(st, o+5) << 40) | (w28_pqcpg_ub(st, o+6) << 48) | (w28_pqcpg_ub(st, o+7) << 56);
/// Stores value v into the 64-bit state slot at index slot in buffer st.
fn w28_pqcpg_sset(st:int, slot:int, v:int) -> int =
  let o = slot * 8 in
  let u0 = w28_pqcpg_wb(st, o, v) + w28_pqcpg_wb(st, o+1, v >> 8) + w28_pqcpg_wb(st, o+2, v >> 16) + w28_pqcpg_wb(st, o+3, v >> 24) in
  let u1 = w28_pqcpg_wb(st, o+4, v >> 32) + w28_pqcpg_wb(st, o+5, v >> 40) + w28_pqcpg_wb(st, o+6, v >> 48) + w28_pqcpg_wb(st, o+7, v >> 56) in
  st + ((u0 + u1) & 0);

// Arena layout (4 MiB):
//   0..255       : scalar slots
//     0: stack_top, 1: tools_hits, 2: std_hits, 3: cur_fd, 4: eof, 5: dpos, 6: dlen
//     7: cur_rel_len, 8: file_len, 9: skip_comments (1=tools .gs, 0=std), 10: root_len
//     11: line_start, 12: scan_hits, 13: scan_done, 14: in_comment
//   1024..2047   : root_buf
//   2048..3071   : cur_rel_buf
//   3072..4095   : tmp_rel_buf
//   4096..5119   : full_path_buf
//   8192..73727  : getdents64 buf (65536 B)
//   131072..1179647 : dir stack (2048 * 512 B)
//   1179648..    : file read buffer (2 MiB max)

/// Converts an ASCII uppercase letter to lowercase, leaving other bytes unchanged.
fn lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
/// Returns 1 if byte c is an ASCII alphanumeric character or underscore.
fn is_word(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;


/// Copies a single byte from src at index i to dst at index i for iterate.
fn copy_b_s(dst:int, i:int, src:int) -> int =
  let u = w28_pqcpg_wb(dst, i, w28_pqcpg_ub(src, i)) in dst + (u & 0);
/// Copies n bytes from buffer src into buffer dst.
fn w28_pqcpg_copy_b(dst:int, src:int, n:int) -> int = n <= 0 ? 0 : (iterate(copy_b_s, n, dst, src) & 0);

// Token matchers (case-insensitive, word-bounded)
/// Matches 3 bytes at p[i..i+2] case-insensitively against a, b, c.
fn w28_pqcpg_m3(p:int, i:int, a:int, b:int, c:int) -> int = (lower(w28_pqcpg_ub(p, i)) == a && lower(w28_pqcpg_ub(p, i+1)) == b && lower(w28_pqcpg_ub(p, i+2)) == c) ? 1 : 0;
/// Matches 4 bytes at p[i..i+3] case-insensitively against a..d.
fn w28_pqcpg_m4(p:int, i:int, a:int, b:int, c:int, d:int) -> int = (w28_pqcpg_m3(p, i, a, b, c) == 1 && lower(w28_pqcpg_ub(p, i+3)) == d) ? 1 : 0;
/// Matches 5 bytes at p[i..i+4] case-insensitively against a..e.
fn m5(p:int, i:int, a:int, b:int, c:int, d:int, e:int) -> int = (w28_pqcpg_m4(p, i, a, b, c, d) == 1 && lower(w28_pqcpg_ub(p, i+4)) == e) ? 1 : 0;
/// Matches 6 bytes at p[i..i+5] case-insensitively against a..f.
fn m6(p:int, i:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int = (m5(p, i, a, b, c, d, e) == 1 && lower(w28_pqcpg_ub(p, i+5)) == f) ? 1 : 0;

// Check if (ML|SLH|FN)[-_ ]?DSA precedes position i (where "dsa" ends)
/// Checks whether p[i..n] starts with a post-quantum DSA prefix (ml/slh/fn).
fn is_pqc_dsa_prefix(p:int, i:int, n:int) -> int =
  // At i: check if starts with ml/slh/fn followed by optional -/_/space then dsa
  (i + 5 <= n && w28_pqcpg_m3(p, i, 109, 108, 100) == 1 && w28_pqcpg_m3(p, i+2, 100, 115, 97) == 1) ? 5 :
  (i + 6 <= n && (w28_pqcpg_ub(p, i+2) == 45 || w28_pqcpg_ub(p, i+2) == 95 || w28_pqcpg_ub(p, i+2) == 32) &&
   lower(w28_pqcpg_ub(p, i)) == 109 && lower(w28_pqcpg_ub(p, i+1)) == 108 && w28_pqcpg_m3(p, i+3, 100, 115, 97) == 1) ? 6 :
  (i + 5 <= n && lower(w28_pqcpg_ub(p, i)) == 102 && lower(w28_pqcpg_ub(p, i+1)) == 110 && w28_pqcpg_m3(p, i+2, 100, 115, 97) == 1) ? 5 :
  (i + 6 <= n && (w28_pqcpg_ub(p, i+2) == 45 || w28_pqcpg_ub(p, i+2) == 95 || w28_pqcpg_ub(p, i+2) == 32) &&
   lower(w28_pqcpg_ub(p, i)) == 102 && lower(w28_pqcpg_ub(p, i+1)) == 110 && w28_pqcpg_m3(p, i+3, 100, 115, 97) == 1) ? 6 :
  (i + 6 <= n && w28_pqcpg_m3(p, i, 115, 108, 104) == 1 && w28_pqcpg_m3(p, i+3, 100, 115, 97) == 1) ? 6 :
  (i + 7 <= n && (w28_pqcpg_ub(p, i+3) == 45 || w28_pqcpg_ub(p, i+3) == 95 || w28_pqcpg_ub(p, i+3) == 32) &&
   w28_pqcpg_m3(p, i, 115, 108, 104) == 1 && w28_pqcpg_m3(p, i+4, 100, 115, 97) == 1) ? 7 :
  0;

// Length of classic asym token starting at p+i (0 if none), assuming left boundary already checked.
/// Returns the matched length of a disallowed classic crypto identifier at p[i..n], or 0.
fn match_classic_len(p:int, i:int, n:int) -> int =
  let c = lower(w28_pqcpg_ub(p, i)) in
  c == 114 ? (i + 3 <= n && w28_pqcpg_m3(p, i, 114, 115, 97) == 1 ? 3 : 0) :
  c == 120 ? (i + 6 <= n && m6(p, i, 120, 50, 53, 53, 49, 57) == 1 ? 6 : 0) :
  c == 101 ? (
    (i + 4 <= n && w28_pqcpg_m4(p, i, 101, 99, 100, 104) == 1) ? 4 :
    (i + 5 <= n && m5(p, i, 101, 99, 100, 115, 97) == 1) ? 5 :
    (i + 5 <= n && m5(p, i, 101, 100, 100, 115, 97) == 1) ? 5 :
    (i + 7 <= n && m6(p, i, 101, 100, 50, 53, 53, 49) == 1 && w28_pqcpg_ub(p, i+6) == 57) ? 7 : 0
  ) :
  c == 99 ? (
    (i + 10 <= n && m6(p, i, 99, 117, 114, 118, 101, 50) == 1 && w28_pqcpg_m4(p, i+6, 53, 53, 49, 57) == 1) ? 10 : 0
  ) :
  c == 115 ? (
    (i + 9 <= n && w28_pqcpg_m4(p, i, 115, 101, 99, 112) == 1 && m5(p, i+4, 50, 53, 54, 107, 49) == 1) ? 9 :
    (i + 9 <= n && w28_pqcpg_m4(p, i, 115, 101, 99, 112) == 1 && m5(p, i+4, 50, 53, 54, 114, 49) == 1) ? 9 : 0
  ) :
  c == 112 ? (
    (i + 10 <= n && m5(p, i, 112, 114, 105, 109, 101) == 1 && m5(p, i+5, 50, 53, 54, 118, 49) == 1) ? 10 : 0
  ) : 0;

// Scan a single line [ls, le) in buf for classic asym tokens (returns hit count for line)
/// Advances the per-line PQC policy scanner by one byte position.
fn w28_pqcpg_line_scan_step(pos:int, i:int, ctx:int) -> int =
  let le = w28_pqcpg_sget(ctx, 1) in
  pos >= le ? pos :
  let buf = w28_pqcpg_sget(ctx, 0) in
  let pql = is_pqc_dsa_prefix(buf, pos, le) in
  pql > 0 ? (pos + pql) :
  let left_ok = (pos == w28_pqcpg_sget(ctx, 2) || is_word(w28_pqcpg_ub(buf, pos - 1)) == 0) ? 1 : 0 in
  let ml = left_ok == 1 ? match_classic_len(buf, pos, le) : 0 in
  let right_ok = (ml > 0 && (pos + ml >= le || is_word(w28_pqcpg_ub(buf, pos + ml)) == 0)) ? 1 : 0 in
  right_ok == 1 ?
    (let _h = w28_pqcpg_sset(ctx, 3, w28_pqcpg_sget(ctx, 3) + 1) in (pos + ml + (_h & 0))) :
    (pos + 1);

/// Skips leading whitespace to check whether a line begins with a comment marker.
fn line_is_comment_step(pos:int, i:int, ctx:int) -> int =
  let le = w28_pqcpg_sget(ctx, 1) in
  pos >= le ? pos :
  let c = w28_pqcpg_ub(w28_pqcpg_sget(ctx, 0), pos) in
  (c == 32 || c == 9) ? (pos + 1) : pos;

/// Scans line range [ls, le) in buf for classic crypto policy violations.
fn w28_pqcpg_scan_line(st:int, buf:int, ls:int, le:int, skip_comments:int) -> int =
  let ctx = st + 512 in
  let _0 = w28_pqcpg_sset(ctx, 0, buf) in
  let _1 = w28_pqcpg_sset(ctx, 1, le) in
  let _2 = w28_pqcpg_sset(ctx, 2, ls) in
  let _3 = w28_pqcpg_sset(ctx, 3, 0) in
  let p0 = skip_comments == 1 ? iterate(line_is_comment_step, 128, ls, ctx + ((_0+_1+_2+_3) & 0)) : ls in
  let is_cmt = (skip_comments == 1 && p0 + 1 < le && w28_pqcpg_ub(buf, p0) == 47 && w28_pqcpg_ub(buf, p0 + 1) == 47) ? 1 : 0 in
  is_cmt == 1 ? 0 :
    (let _r = iterate(w28_pqcpg_line_scan_step, le - ls + 1, ls, ctx) in
     w28_pqcpg_sget(ctx + (_r & 0), 3));

// Better line scanner: find newline safely without overrunning flen
/// Advances through lines of the loaded file buffer and runs policy scanning.
fn scan_buf_next(pos:int, i:int, st:int) -> int =
  let flen = w28_pqcpg_sget(st, 8) in
  pos >= flen ? pos :
  let buf = st + 1179648 in
  let c = w28_pqcpg_ub(buf, pos) in
  c == 10 ?
    (let ls = w28_pqcpg_sget(st, 11) in
     let hits = w28_pqcpg_scan_line(st, buf, ls, pos, w28_pqcpg_sget(st, 9)) in
     let _h = hits > 0 ? w28_pqcpg_sset(st, 12, w28_pqcpg_sget(st, 12) + hits) : 0 in
     let _ls = w28_pqcpg_sset(st, 11, pos + 1 + (_h & 0)) in
     pos + 1 + (_ls & 0)) :
    (pos + 1);

effect(openat, read, close, mmap) fn scan_file_path(st:int, path:int, skip_comments:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let buf = st + 1179648 in
  let n = sys_read(fd, buf, 2097152) in
  let _cl = sys_close(fd) in
  n <= 0 ? (0 + (_cl & 0)) :
  let _s8 = w28_pqcpg_sset(st, 8, n) in
  let _s9 = w28_pqcpg_sset(st, 9, skip_comments) in
  let _s11 = w28_pqcpg_sset(st, 11, 0) in
  let _s12 = w28_pqcpg_sset(st, 12, 0) in
  let _it = iterate(scan_buf_next, n, 0, st + ((_s8+_s9+_s11+_s12) & 0)) in
  let ls = w28_pqcpg_sget(st + (_it & 0), 11) in
  let tail_h = ls < n ? w28_pqcpg_scan_line(st, buf, ls, n, skip_comments) : 0 in
  w28_pqcpg_sget(st, 12) + tail_h;

/// Returns 1 if the n-byte name at p equals '.'.
fn w28_pqcpg_is_dot(p:int, n:int) -> int = n == 1 && w28_pqcpg_ub(p, 0) == 46 ? 1 : 0;
/// Returns 1 if the n-byte name at p equals '..'.
fn w28_pqcpg_is_dotdot(p:int, n:int) -> int = n == 2 && w28_pqcpg_ub(p, 0) == 46 && w28_pqcpg_ub(p, 1) == 46 ? 1 : 0;
/// Returns 1 if the n-byte filename at p ends with the '.gs' suffix.
fn ends_gs(p:int, n:int) -> int = (n >= 3 && w28_pqcpg_ub(p, n-3) == 46 && w28_pqcpg_ub(p, n-2) == 103 && w28_pqcpg_ub(p, n-1) == 115) ? 1 : 0;

/// Appends entry name nptr[0..nlen) to the current relative directory prefix.
fn gpqc_build_rel(st:int, nptr:int, nlen:int) -> int =
  let rlen = w28_pqcpg_sget(st, 7) in
  let dst = st + 3072 in
  rlen == 0 ?
    (let _c = w28_pqcpg_copy_b(dst, nptr, nlen) in let _z = w28_pqcpg_wb(dst, nlen, 0) in nlen + ((_c+_z)&0)) :
    (let _c1 = w28_pqcpg_copy_b(dst, st + 2048, rlen) in let _s = w28_pqcpg_wb(dst, rlen, 47) in
     let _c2 = w28_pqcpg_copy_b(dst + rlen + 1, nptr, nlen) in let _z = w28_pqcpg_wb(dst, rlen + 1 + nlen, 0) in
     rlen + 1 + nlen + ((_c1+_s+_c2+_z)&0));

/// Constructs an absolute path by joining the root prefix with rel_ptr[0..rel_len).
fn build_abs(st:int, rel_ptr:int, rel_len:int) -> int =
  let root_len = w28_pqcpg_sget(st, 10) in
  let dst = st + 4096 in
  let _c1 = w28_pqcpg_copy_b(dst, st + 1024, root_len) in
  rel_len == 0 ?
    (let _z = w28_pqcpg_wb(dst, root_len, 0) in root_len + ((_c1+_z)&0)) :
    (let _s = w28_pqcpg_wb(dst, root_len, 47) in let _c2 = w28_pqcpg_copy_b(dst + root_len + 1, rel_ptr, rel_len) in
     let _z = w28_pqcpg_wb(dst, root_len + 1 + rel_len, 0) in root_len + 1 + rel_len + ((_c1+_s+_c2+_z)&0));

/// Pushes a relative path entry onto the directory traversal stack in st.
fn gpqc_stack_push_rel(st:int, rel_ptr:int, rel_len:int) -> int =
  let top = w28_pqcpg_sget(st, 0) in
  (top >= 2048 || rel_len >= 510) ? 0 :
  let dst = st + 131072 + top * 512 in
  let _c = w28_pqcpg_copy_b(dst, rel_ptr, rel_len) in let _z = w28_pqcpg_wb(dst, rel_len, 0) in
  w28_pqcpg_sset(st, 0, top + 1 + ((_c+_z)&0));

effect(openat, read, close, mmap) fn w28_pqcpg_dirent_step(acc:int, i:int, st:int) -> int =
  let pos = w28_pqcpg_sget(st, 5) in
  let dlen = w28_pqcpg_sget(st, 6) in
  pos >= dlen ? acc :
  let b = st + 8192 in
  let reclen = w28_pqcpg_ub(b, pos + 16) | (w28_pqcpg_ub(b, pos + 17) << 8) in
  reclen <= 0 ? (let _u = w28_pqcpg_sset(st, 5, dlen) in acc + (_u & 0)) :
  let dtype = w28_pqcpg_ub(b, pos + 18) in
  let nptr = b + pos + 19 in
  let nlen = bslice_cstr_len(nptr, 512) in
  let _np = w28_pqcpg_sset(st, 5, pos + reclen) in
  (w28_pqcpg_is_dot(nptr, nlen) == 1 || w28_pqcpg_is_dotdot(nptr, nlen) == 1) ? (acc + (_np & 0)) :
  let rel_len = gpqc_build_rel(st, nptr, nlen) in
  let rel_ptr = st + 3072 in
  let _h =
    dtype == 4 ? gpqc_stack_push_rel(st, rel_ptr, rel_len) :
    (ends_gs(nptr, nlen) == 1 ?
      (let _ab = build_abs(st, rel_ptr, rel_len) in
       let h = scan_file_path(st, st + 4096 + (_ab & 0), 1) in
       h > 0 ? w28_pqcpg_sset(st, 1, w28_pqcpg_sget(st, 1) + h) : 0) : 0) in
  acc + ((_np + _h) & 0);

effect(openat, read, getdents64, close, mmap) fn gpqc_getdents_step(acc:int, i:int, st:int) -> int =
  w28_pqcpg_sget(st, 4) != 0 ? acc :
  let fd = w28_pqcpg_sget(st, 3) in
  let n = sys_getdents64(fd, st + 8192, 65536) in
  n <= 0 ? (let _u = w28_pqcpg_sset(st, 4, 1) in acc + (_u & 0)) :
  let _s0 = w28_pqcpg_sset(st, 5, 0) in
  let _s1 = w28_pqcpg_sset(st, 6, n) in
  let _lp = iterate(w28_pqcpg_dirent_step, 4096, 0, st + ((_s0+_s1)&0)) in
  acc + (_lp & 0);

effect(openat, read, getdents64, close, mmap) fn w28_pqcpg_walk_step(acc:int, i:int, st:int) -> int =
  let top = w28_pqcpg_sget(st, 0) in
  top <= 0 ? acc :
  let ntop = top - 1 in
  let _st0 = w28_pqcpg_sset(st, 0, ntop) in
  let src = st + 131072 + ntop * 512 in
  let rlen = bslice_cstr_len(src, 512) in
  let _cr = w28_pqcpg_copy_b(st + 2048, src, rlen) in
  let _cz = w28_pqcpg_wb(st + 2048, rlen, 0) in
  let _rl = w28_pqcpg_sset(st, 7, rlen) in
  let _ab = build_abs(st, st + 2048, rlen + ((_st0+_cr+_cz+_rl)&0)) in
  let fd = sys_openat(0 - 100, st + 4096 + (_ab & 0), 196608, 0) in
  fd < 0 ? acc :
  let _f0 = w28_pqcpg_sset(st, 3, fd) in
  let _f1 = w28_pqcpg_sset(st, 4, 0) in
  let _gd = iterate(gpqc_getdents_step, 256, 0, st + ((_f0+_f1)&0)) in
  let _cl = sys_close(fd + (_gd & 0)) in
  acc + (_cl & 0);

effect(openat, close, mmap) fn w28_pqcpg_path_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (let _cl = sys_close(fd) in 1 + (_cl & 0));

/// Loads and stores the root scan path from CLI argv[1] into state.
fn gpqc_set_root_arg(st:int) -> int =
  let ap = cli_argv_ptr(1) in
  let al = bslice_cstr_len(ap, 512) in
  let _c = w28_pqcpg_copy_b(st + 1024, ap, al) in
  let _z = w28_pqcpg_wb(st + 1024, al, 0) in
  w28_pqcpg_sset(st, 10, al + ((_c + _z) & 0));

/// Writes the literal ASCII string 'tools' into buffer p.
fn wr_tools(p:int) -> int = (w28_pqcpg_wb(p, 0, 116) + w28_pqcpg_wb(p, 1, 111) + w28_pqcpg_wb(p, 2, 111) + w28_pqcpg_wb(p, 3, 108) + w28_pqcpg_wb(p, 4, 115) + w28_pqcpg_wb(p, 5, 0)) & 0;

/// Writes the built-in negative test payload containing a legacy crypto token.
fn wr_neg_test(p:int) -> int =
  let u0 = w28_pqcpg_wb(p, 0, 108) + w28_pqcpg_wb(p, 1, 101) + w28_pqcpg_wb(p, 2, 103) + w28_pqcpg_wb(p, 3, 97) + w28_pqcpg_wb(p, 4, 99) + w28_pqcpg_wb(p, 5, 121) in
  let u6 = w28_pqcpg_wb(p, 6, 32) + w28_pqcpg_wb(p, 7, 88) + w28_pqcpg_wb(p, 8, 50) + w28_pqcpg_wb(p, 9, 53) + w28_pqcpg_wb(p, 10, 53) + w28_pqcpg_wb(p, 11, 49) in
  let u12 = w28_pqcpg_wb(p, 12, 57) + w28_pqcpg_wb(p, 13, 32) + w28_pqcpg_wb(p, 14, 116) + w28_pqcpg_wb(p, 15, 101) + w28_pqcpg_wb(p, 16, 115) + w28_pqcpg_wb(p, 17, 116) in
  (u0 + u6 + u12 + w28_pqcpg_wb(p, 18, 0)) & 0;

/// Writes the standard crypto path literal into buffer p.
fn wr_std_crypto(p:int) -> int =
  let u0 = w28_pqcpg_wb(p, 0, 115) + w28_pqcpg_wb(p, 1, 116) + w28_pqcpg_wb(p, 2, 100) + w28_pqcpg_wb(p, 3, 47) + w28_pqcpg_wb(p, 4, 99) + w28_pqcpg_wb(p, 5, 114) in
  let u6 = w28_pqcpg_wb(p, 6, 121) + w28_pqcpg_wb(p, 7, 112) + w28_pqcpg_wb(p, 8, 116) + w28_pqcpg_wb(p, 9, 111) + w28_pqcpg_wb(p, 10, 95) + w28_pqcpg_wb(p, 11, 97) in
  let u12 = w28_pqcpg_wb(p, 12, 101) + w28_pqcpg_wb(p, 13, 97) + w28_pqcpg_wb(p, 14, 100) + w28_pqcpg_wb(p, 15, 95) + w28_pqcpg_wb(p, 16, 104) + w28_pqcpg_wb(p, 17, 97) in
  (u0 + u6 + u12 + w28_pqcpg_wb(p, 18, 115) + w28_pqcpg_wb(p, 19, 104) + w28_pqcpg_wb(p, 20, 46) + w28_pqcpg_wb(p, 21, 103) + w28_pqcpg_wb(p, 22, 115) + w28_pqcpg_wb(p, 23, 0)) & 0;

/// Writes the standard manifest path literal into buffer p.
fn wr_std_manifest(p:int) -> int =
  let u0 = w28_pqcpg_wb(p, 0, 115) + w28_pqcpg_wb(p, 1, 116) + w28_pqcpg_wb(p, 2, 100) + w28_pqcpg_wb(p, 3, 47) + w28_pqcpg_wb(p, 4, 109) + w28_pqcpg_wb(p, 5, 97) in
  let u6 = w28_pqcpg_wb(p, 6, 110) + w28_pqcpg_wb(p, 7, 105) + w28_pqcpg_wb(p, 8, 102) + w28_pqcpg_wb(p, 9, 101) + w28_pqcpg_wb(p, 10, 115) + w28_pqcpg_wb(p, 11, 116) in
  (u0 + u6 + w28_pqcpg_wb(p, 12, 46) + w28_pqcpg_wb(p, 13, 116) + w28_pqcpg_wb(p, 14, 115) + w28_pqcpg_wb(p, 15, 118) + w28_pqcpg_wb(p, 16, 0)) & 0;

/// Writes the first embedded PQC policy test sample path into buffer p.
fn wr_em1(p:int) -> int =
  let u0 = w28_pqcpg_wb(p, 0, 116) + w28_pqcpg_wb(p, 1, 111) + w28_pqcpg_wb(p, 2, 111) + w28_pqcpg_wb(p, 3, 108) + w28_pqcpg_wb(p, 4, 115) + w28_pqcpg_wb(p, 5, 47) in
  let u6 = w28_pqcpg_wb(p, 6, 103) + w28_pqcpg_wb(p, 7, 115) + w28_pqcpg_wb(p, 8, 45) + w28_pqcpg_wb(p, 9, 99) + w28_pqcpg_wb(p, 10, 97) + w28_pqcpg_wb(p, 11, 110) in
  let u12 = w28_pqcpg_wb(p, 12, 111) + w28_pqcpg_wb(p, 13, 110) + w28_pqcpg_wb(p, 14, 47) + w28_pqcpg_wb(p, 15, 103) + w28_pqcpg_wb(p, 16, 115) + w28_pqcpg_wb(p, 17, 95) in
  let u18 = w28_pqcpg_wb(p, 18, 109) + w28_pqcpg_wb(p, 19, 117) + w28_pqcpg_wb(p, 20, 108) + w28_pqcpg_wb(p, 21, 116) + w28_pqcpg_wb(p, 22, 105) + w28_pqcpg_wb(p, 23, 97) in
  let u24 = w28_pqcpg_wb(p, 24, 114) + w28_pqcpg_wb(p, 25, 99) + w28_pqcpg_wb(p, 26, 104) + w28_pqcpg_wb(p, 27, 95) + w28_pqcpg_wb(p, 28, 109) + w28_pqcpg_wb(p, 29, 108) in
  let u30 = w28_pqcpg_wb(p, 30, 107) + w28_pqcpg_wb(p, 31, 101) + w28_pqcpg_wb(p, 32, 109) + w28_pqcpg_wb(p, 33, 55) + w28_pqcpg_wb(p, 34, 54) + w28_pqcpg_wb(p, 35, 56) in
  let u36 = w28_pqcpg_wb(p, 36, 95) + w28_pqcpg_wb(p, 37, 101) + w28_pqcpg_wb(p, 38, 109) + w28_pqcpg_wb(p, 39, 105) + w28_pqcpg_wb(p, 40, 116) + w28_pqcpg_wb(p, 41, 46) in
  (u0 + u6 + u12 + u18 + u24 + u30 + u36 + w28_pqcpg_wb(p, 42, 103) + w28_pqcpg_wb(p, 43, 115) + w28_pqcpg_wb(p, 44, 0)) & 0;

/// Writes the second embedded PQC policy test sample path into buffer p.
fn wr_em2(p:int) -> int =
  let u0 = w28_pqcpg_wb(p, 0, 116) + w28_pqcpg_wb(p, 1, 111) + w28_pqcpg_wb(p, 2, 111) + w28_pqcpg_wb(p, 3, 108) + w28_pqcpg_wb(p, 4, 115) + w28_pqcpg_wb(p, 5, 47) in
  let u6 = w28_pqcpg_wb(p, 6, 103) + w28_pqcpg_wb(p, 7, 115) + w28_pqcpg_wb(p, 8, 45) + w28_pqcpg_wb(p, 9, 99) + w28_pqcpg_wb(p, 10, 97) + w28_pqcpg_wb(p, 11, 110) in
  let u12 = w28_pqcpg_wb(p, 12, 111) + w28_pqcpg_wb(p, 13, 110) + w28_pqcpg_wb(p, 14, 47) + w28_pqcpg_wb(p, 15, 103) + w28_pqcpg_wb(p, 16, 115) + w28_pqcpg_wb(p, 17, 95) in
  let u18 = w28_pqcpg_wb(p, 18, 109) + w28_pqcpg_wb(p, 19, 117) + w28_pqcpg_wb(p, 20, 108) + w28_pqcpg_wb(p, 21, 116) + w28_pqcpg_wb(p, 22, 105) + w28_pqcpg_wb(p, 23, 97) in
  let u24 = w28_pqcpg_wb(p, 24, 114) + w28_pqcpg_wb(p, 25, 99) + w28_pqcpg_wb(p, 26, 104) + w28_pqcpg_wb(p, 27, 95) + w28_pqcpg_wb(p, 28, 109) + w28_pqcpg_wb(p, 29, 108) in
  let u30 = w28_pqcpg_wb(p, 30, 100) + w28_pqcpg_wb(p, 31, 115) + w28_pqcpg_wb(p, 32, 97) + w28_pqcpg_wb(p, 33, 54) + w28_pqcpg_wb(p, 34, 53) + w28_pqcpg_wb(p, 35, 95) in
  let u36 = w28_pqcpg_wb(p, 36, 101) + w28_pqcpg_wb(p, 37, 109) + w28_pqcpg_wb(p, 38, 105) + w28_pqcpg_wb(p, 39, 116) + w28_pqcpg_wb(p, 40, 46) + w28_pqcpg_wb(p, 41, 103) in
  (u0 + u6 + u12 + u18 + u24 + u30 + u36 + w28_pqcpg_wb(p, 42, 115) + w28_pqcpg_wb(p, 43, 0)) & 0;

/// Writes the third embedded PQC policy test sample path into buffer p.
fn wr_em3(p:int) -> int =
  let u0 = w28_pqcpg_wb(p, 0, 116) + w28_pqcpg_wb(p, 1, 111) + w28_pqcpg_wb(p, 2, 111) + w28_pqcpg_wb(p, 3, 108) + w28_pqcpg_wb(p, 4, 115) + w28_pqcpg_wb(p, 5, 47) in
  let u6 = w28_pqcpg_wb(p, 6, 103) + w28_pqcpg_wb(p, 7, 115) + w28_pqcpg_wb(p, 8, 45) + w28_pqcpg_wb(p, 9, 99) + w28_pqcpg_wb(p, 10, 97) + w28_pqcpg_wb(p, 11, 110) in
  let u12 = w28_pqcpg_wb(p, 12, 111) + w28_pqcpg_wb(p, 13, 110) + w28_pqcpg_wb(p, 14, 47) + w28_pqcpg_wb(p, 15, 103) + w28_pqcpg_wb(p, 16, 115) + w28_pqcpg_wb(p, 17, 95) in
  let u18 = w28_pqcpg_wb(p, 18, 109) + w28_pqcpg_wb(p, 19, 117) + w28_pqcpg_wb(p, 20, 108) + w28_pqcpg_wb(p, 21, 116) + w28_pqcpg_wb(p, 22, 105) + w28_pqcpg_wb(p, 23, 97) in
  let u24 = w28_pqcpg_wb(p, 24, 114) + w28_pqcpg_wb(p, 25, 99) + w28_pqcpg_wb(p, 26, 104) + w28_pqcpg_wb(p, 27, 95) + w28_pqcpg_wb(p, 28, 99) + w28_pqcpg_wb(p, 29, 104) in
  let u30 = w28_pqcpg_wb(p, 30, 97) + w28_pqcpg_wb(p, 31, 99) + w28_pqcpg_wb(p, 32, 104) + w28_pqcpg_wb(p, 33, 97) + w28_pqcpg_wb(p, 34, 50) + w28_pqcpg_wb(p, 35, 48) in
  let u36 = w28_pqcpg_wb(p, 36, 95) + w28_pqcpg_wb(p, 37, 112) + w28_pqcpg_wb(p, 38, 111) + w28_pqcpg_wb(p, 39, 108) + w28_pqcpg_wb(p, 40, 121) + w28_pqcpg_wb(p, 41, 49) in
  let u42 = w28_pqcpg_wb(p, 42, 51) + w28_pqcpg_wb(p, 43, 48) + w28_pqcpg_wb(p, 44, 53) + w28_pqcpg_wb(p, 45, 95) + w28_pqcpg_wb(p, 46, 101) + w28_pqcpg_wb(p, 47, 109) in
  (u0 + u6 + u12 + u18 + u24 + u30 + u36 + u42 + w28_pqcpg_wb(p, 48, 105) + w28_pqcpg_wb(p, 49, 116) + w28_pqcpg_wb(p, 50, 46) + w28_pqcpg_wb(p, 51, 103) + w28_pqcpg_wb(p, 52, 115) + w28_pqcpg_wb(p, 53, 0)) & 0;

/// Initializes the default root scan path to 'tools' in state buffer st.
fn set_root_tools(st:int) -> int =
  let _c = wr_tools(st + 1024) in
  w28_pqcpg_sset(st, 10, 5 + (_c & 0));

effect(openat, read, getdents64, close, write, mmap, exit_group) fn main(argc_dummy:int) -> int =
  let st = sys_mmap_rw(4194304) in
  let _nt = wr_neg_test(st + 6144) in
  let nt_hits = w28_pqcpg_scan_line(st, st + 6144 + (_nt & 0), 0, 18, 0) in
  let neg_fail = nt_hits < 1 ? 1 : 0 in
  let _rt = cli_argc() >= 2 ? gpqc_set_root_arg(st) : set_root_tools(st) in
  let _p0 = w28_pqcpg_wb(st + 131072, 0, 0) in
  let _p1 = w28_pqcpg_sset(st, 0, 1 + ((_rt + _p0) & 0)) in
  let _wk = iterate(w28_pqcpg_walk_step, 4096, 0, st + (_p1 & 0)) in
  let th = w28_pqcpg_sget(st + (_wk & 0), 1) in
  let _s1 = wr_std_crypto(st + 4096) in
  let sh1 = cli_argc() >= 2 ? 0 : scan_file_path(st, st + 4096 + (_s1 & 0), 0) in
  let _s2 = wr_std_manifest(st + 4096) in
  let sh2 = cli_argc() >= 2 ? 0 : scan_file_path(st, st + 4096 + (_s2 & 0), 0) in
  let _e1w = wr_em1(st + 4096) in
  let e1 = w28_pqcpg_path_exists(st + 4096 + (_e1w & 0)) in
  let _e2w = wr_em2(st + 4096) in
  let e2 = w28_pqcpg_path_exists(st + 4096 + (_e2w & 0)) in
  let _e3w = wr_em3(st + 4096) in
  let e3 = w28_pqcpg_path_exists(st + 4096 + (_e3w & 0)) in
  let e_ok = (cli_argc() >= 2 || (e1 == 1 && e2 == 1 && e3 == 1)) ? 1 : 0 in
  let tot = th + sh1 + sh2 in
  let _w = neg_fail == 1 ? sys_write(2, "NEG_SELFTEST=FAIL\n", 18) :
    ((tot == 0 && e_ok == 1) ?
      sys_write(1, "MULTIARCH_PQC_ONLY_POLICY=PASS CLASSIC_ASYM_COUNT=0 tools=0 std=0\n", 66) :
      sys_write(2, "MULTIARCH_PQC_ONLY_POLICY=FAIL\n", 31)) in
  let rc = neg_fail == 1 ? 2 : ((tot == 0 && e_ok == 1) ? 0 : 1) in
  sys_exit(rc + (_w & 0));
