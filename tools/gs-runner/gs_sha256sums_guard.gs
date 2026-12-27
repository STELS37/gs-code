// Pure-GS zero-libc SHA256SUMS moratorium guard (replaces shell git ls-tree check).
// Walks root directory (argv[1] or ".") skipping .git and .gs-cache,
// asserts EXACTLY 1 file named "SHA256SUMS" at "bootstrap/stages/SHA256SUMS".
// Profile: strict default (openat, getdents64, close, write, mmap, exit_group).

import "std/slice.gs"

/// Reads an unsigned byte at offset i from buffer p masked to 0..255.
fn w28_shag_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Writes the low 8 bits of v at offset i in buffer p.
fn w28_shag_wb(p:int, i:int, v:int) -> int = buf_set_byte(p, i, v & 255);
/// Loads the 64-bit state slot at index slot from state buffer st.
fn w28_shag_sget(st:int, slot:int) -> int =
  let o = slot * 8 in
  w28_shag_ub(st, o) | (w28_shag_ub(st, o+1) << 8) | (w28_shag_ub(st, o+2) << 16) | (w28_shag_ub(st, o+3) << 24) |
  (w28_shag_ub(st, o+4) << 32) | (w28_shag_ub(st, o+5) << 40) | (w28_shag_ub(st, o+6) << 48) | (w28_shag_ub(st, o+7) << 56);
/// Stores value v into the 64-bit state slot at index slot in state buffer st.
fn w28_shag_sset(st:int, slot:int, v:int) -> int =
  let o = slot * 8 in
  let u0 = w28_shag_wb(st, o, v) + w28_shag_wb(st, o+1, v >> 8) + w28_shag_wb(st, o+2, v >> 16) + w28_shag_wb(st, o+3, v >> 24) in
  let u1 = w28_shag_wb(st, o+4, v >> 32) + w28_shag_wb(st, o+5, v >> 40) + w28_shag_wb(st, o+6, v >> 48) + w28_shag_wb(st, o+7, v >> 56) in
  st + ((u0 + u1) & 0);

// State layout inside mmap arena (2 MiB):
//   0..255     : scalar slots
//     slot 0   : stack_top (number of queued dir paths)
//     slot 1   : found_count
//     slot 2   : matched_expected (1 if "bootstrap/stages/SHA256SUMS")
//     slot 3   : cur_fd
//     slot 4   : eof_flag
//     slot 5   : dpos
//     slot 6   : dlen
//     slot 7   : cur_rel_len
//     slot 8   : entry_name_ptr
//     slot 9   : entry_name_len
//     slot 10  : is_root (1 if cur_rel_len == 0)
//     slot 11  : root_len
//     slot 12  : open_err
//   1024..2047 : root_buf (NUL-terminated)
//   2048..3071 : cur_rel_buf (NUL-terminated relative path from root)
//   3072..5119 : full_path_buf (root + "/" + cur_rel + "/" + name)
//   5120..6143 : expected path literal
//   6144..7167 : "SHA256SUMS" literal
//   8192..73727: getdents64 buffer (65536 B)
//   131072..   : dir stack, 2048 slots * 512 B = 1 MiB (max path 511 B)

/// Copies a single byte from src[i] to dst[i] during iterate.
fn w28_shag_copy_b_step(dst:int, i:int, src:int) -> int =
  let u = w28_shag_wb(dst, i, w28_shag_ub(src, i)) in
  dst + (u & 0);

/// Copies n bytes from buffer src into buffer dst.
fn w28_shag_copy_b(dst:int, src:int, n:int) -> int = n <= 0 ? 0 : (iterate(w28_shag_copy_b_step, n, dst, src) & 0);

/// Compares byte i of two staged buffers and stops on the first mismatch.
fn eq_b_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let a = w28_shag_sget(ctx, 0) in
  let b = w28_shag_sget(ctx, 1) in
  w28_shag_ub(a, i) != w28_shag_ub(b, i) ? 1 : 0;

/// Returns 1 if n bytes at buffers a and b are equal.
fn eq_b(st:int, a:int, b:int, n:int) -> int =
  let _0 = w28_shag_sset(st, 20, a) in
  let _1 = w28_shag_sset(st, 21, b) in
  let r = iterate(eq_b_step, n, 0, st + 160 + ((_0 + _1) & 0)) in
  r == 0 ? 1 : 0;

/// Returns 1 if the n-byte entry name at p equals '.'.
fn w28_shag_is_dot(p:int, n:int) -> int = n == 1 && w28_shag_ub(p, 0) == 46 ? 1 : 0;

/// Returns 1 if the n-byte entry name at p equals '..'.
fn w28_shag_is_dotdot(p:int, n:int) -> int = n == 2 && w28_shag_ub(p, 0) == 46 && w28_shag_ub(p, 1) == 46 ? 1 : 0;

/// Returns 1 if the n-byte directory name should be skipped during traversal.
fn is_skip_dir(p:int, n:int) -> int =
  (n == 4 && w28_shag_ub(p, 0) == 46 && w28_shag_ub(p, 1) == 103 && w28_shag_ub(p, 2) == 105 && w28_shag_ub(p, 3) == 116) ? 1 : // .git
  (n == 9 && w28_shag_ub(p, 0) == 46 && w28_shag_ub(p, 1) == 103 && w28_shag_ub(p, 2) == 115 && w28_shag_ub(p, 3) == 45 &&
             w28_shag_ub(p, 4) == 99 && w28_shag_ub(p, 5) == 97 && w28_shag_ub(p, 6) == 99 && w28_shag_ub(p, 7) == 104 && w28_shag_ub(p, 8) == 101) ? 1 : // .gs-cache
  0;

/// Returns 1 if the n-byte entry name equals 'SHA256SUMS'.
fn is_sha256sums(st:int, p:int, n:int) -> int = n != 10 ? 0 : eq_b(st, p, st + 6144, 10);

/// Appends entry name_ptr[0..name_len) to the current relative path prefix.
fn build_rel(st:int, name_ptr:int, name_len:int) -> int =
  let rlen = w28_shag_sget(st, 7) in
  let dst = st + 3072 in
  rlen == 0 ?
    (let _c = w28_shag_copy_b(dst, name_ptr, name_len) in
     let _z = w28_shag_wb(dst, name_len, 0) in
     name_len + ((_c + _z) & 0)) :
    (let _c1 = w28_shag_copy_b(dst, st + 2048, rlen) in
     let _s = w28_shag_wb(dst, rlen, 47) in
     let _c2 = w28_shag_copy_b(dst + rlen + 1, name_ptr, name_len) in
     let _z = w28_shag_wb(dst, rlen + 1 + name_len, 0) in
     rlen + 1 + name_len + ((_c1 + _s + _c2 + _z) & 0));

/// Constructs the full absolute path from root prefix and current relative path.
fn build_abs_cur(st:int) -> int =
  let root_len = w28_shag_sget(st, 11) in
  let rlen = w28_shag_sget(st, 7) in
  let dst = st + 4096 in
  let _c1 = w28_shag_copy_b(dst, st + 1024, root_len) in
  rlen == 0 ?
    (let _z = w28_shag_wb(dst, root_len, 0) in
     root_len + ((_c1 + _z) & 0)) :
    (let _s = w28_shag_wb(dst, root_len, 47) in
     let _c2 = w28_shag_copy_b(dst + root_len + 1, st + 2048, rlen) in
     let _z = w28_shag_wb(dst, root_len + 1 + rlen, 0) in
     root_len + 1 + rlen + ((_c1 + _s + _c2 + _z) & 0));

/// Pushes a relative directory path entry onto the traversal stack in st.
fn stack_push_rel(st:int, rel_ptr:int, rel_len:int) -> int =
  let top = w28_shag_sget(st, 0) in
  (top >= 2048 || rel_len >= 510) ? 0 :
  let dst = st + 131072 + top * 512 in
  let _c = w28_shag_copy_b(dst, rel_ptr, rel_len) in
  let _z = w28_shag_wb(dst, rel_len, 0) in
  w28_shag_sset(st, 0, top + 1 + ((_c + _z) & 0));

/// Processes one directory entry record to push subdirs or flag SHA256SUMS files.
fn w28_shag_dirent_step(acc:int, i:int, st:int) -> int =
  let pos = w28_shag_sget(st, 5) in
  let dlen = w28_shag_sget(st, 6) in
  pos >= dlen ? acc :
  let b = st + 8192 in
  let reclen = w28_shag_ub(b, pos + 16) | (w28_shag_ub(b, pos + 17) << 8) in
  reclen <= 0 ? (let _u = w28_shag_sset(st, 5, dlen) in acc + (_u & 0)) :
  let dtype = w28_shag_ub(b, pos + 18) in
  let nptr = b + pos + 19 in
  let nlen = bslice_cstr_len(nptr, 512) in
  let _np = w28_shag_sset(st, 5, pos + reclen) in
  (w28_shag_is_dot(nptr, nlen) == 1 || w28_shag_is_dotdot(nptr, nlen) == 1) ? (acc + (_np & 0)) :
  let rel_len = build_rel(st, nptr, nlen) in
  let rel_ptr = st + 3072 in
  let _h =
    dtype == 4 ?
      (is_skip_dir(nptr, nlen) == 1 ? 0 : stack_push_rel(st, rel_ptr, rel_len)) :
      (is_sha256sums(st, nptr, nlen) == 1 ?
        (let fc = w28_shag_sget(st, 1) in
         let _fc = w28_shag_sset(st, 1, fc + 1) in
         let _me = (rel_len == 27 && eq_b(st, rel_ptr, st + 5120, 27) == 1) ? w28_shag_sset(st, 2, 1) : 0 in
         (_fc + _me) & 0) : 0) in
  acc + ((_np + _h) & 0);

/// Iterative step helper for getdents.
effect(getdents64, mmap) fn getdents_step(acc:int, i:int, st:int) -> int =
  w28_shag_sget(st, 4) != 0 ? acc :
  let fd = w28_shag_sget(st, 3) in
  let n = sys_getdents64(fd, st + 8192, 65536) in
  n <= 0 ? (let _u = w28_shag_sset(st, 4, 1) in acc + (_u & 0)) :
  let _s0 = w28_shag_sset(st, 5, 0) in
  let _s1 = w28_shag_sset(st, 6, n) in
  let _lp = iterate(w28_shag_dirent_step, 4096, 0, st + ((_s0 + _s1) & 0)) in
  acc + (_lp & 0);

/// Iterative step helper for w28 shag walk.
effect(openat, getdents64, close, mmap) fn w28_shag_walk_step(acc:int, i:int, st:int) -> int =
  let top = w28_shag_sget(st, 0) in
  top <= 0 ? acc :
  let ntop = top - 1 in
  let _st0 = w28_shag_sset(st, 0, ntop) in
  let src = st + 131072 + ntop * 512 in
  let rlen = bslice_cstr_len(src, 512) in
  let _cr = w28_shag_copy_b(st + 2048, src, rlen) in
  let _cz = w28_shag_wb(st + 2048, rlen, 0) in
  let _rl = w28_shag_sset(st, 7, rlen) in
  let _ab = build_abs_cur(st + ((_st0 + _cr + _cz + _rl) & 0)) in
  let fd = sys_openat(0 - 100, st + 4096, 196608, 0) in // O_RDONLY | O_DIRECTORY
  fd < 0 ? (let _oe = w28_shag_sset(st, 12, w28_shag_sget(st, 12) + 1) in acc + ((_ab + _oe) & 0)) :
  let _f0 = w28_shag_sset(st, 3, fd) in
  let _f1 = w28_shag_sset(st, 4, 0) in
  let _gd = iterate(getdents_step, 512, 0, st + ((_f0 + _f1) & 0)) in
  let _cl = sys_close(fd + (_gd & 0)) in
  acc + (_cl & 0);

/// Initializes literal path constants (including bootstrap/stages/SHA256SUMS) in st.
fn init_literals(st:int) -> int =
  // "bootstrap/stages/SHA256SUMS" (27 bytes) at st + 5120
  let p = st + 5120 in
  let u0 = w28_shag_wb(p, 0, 98) + w28_shag_wb(p, 1, 111) + w28_shag_wb(p, 2, 111) + w28_shag_wb(p, 3, 116) + w28_shag_wb(p, 4, 115) in
  let u1 = w28_shag_wb(p, 5, 116) + w28_shag_wb(p, 6, 114) + w28_shag_wb(p, 7, 97) + w28_shag_wb(p, 8, 112) + w28_shag_wb(p, 9, 47) in
  let u2 = w28_shag_wb(p, 10, 115) + w28_shag_wb(p, 11, 116) + w28_shag_wb(p, 12, 97) + w28_shag_wb(p, 13, 103) + w28_shag_wb(p, 14, 101) in
  let u3 = w28_shag_wb(p, 15, 115) + w28_shag_wb(p, 16, 47) + w28_shag_wb(p, 17, 83) + w28_shag_wb(p, 18, 72) + w28_shag_wb(p, 19, 65) in
  let u4 = w28_shag_wb(p, 20, 50) + w28_shag_wb(p, 21, 53) + w28_shag_wb(p, 22, 54) + w28_shag_wb(p, 23, 83) + w28_shag_wb(p, 24, 85) in
  let u5 = w28_shag_wb(p, 25, 77) + w28_shag_wb(p, 26, 83) + w28_shag_wb(p, 27, 0) in
  // "SHA256SUMS" (10 bytes) at st + 6144
  let s = st + 6144 in
  let v0 = w28_shag_wb(s, 0, 83) + w28_shag_wb(s, 1, 72) + w28_shag_wb(s, 2, 65) + w28_shag_wb(s, 3, 50) + w28_shag_wb(s, 4, 53) in
  let v1 = w28_shag_wb(s, 5, 54) + w28_shag_wb(s, 6, 83) + w28_shag_wb(s, 7, 85) + w28_shag_wb(s, 8, 77) + w28_shag_wb(s, 9, 83) + w28_shag_wb(s, 10, 0) in
  (u0 + u1 + u2 + u3 + u4 + u5 + v0 + v1) & 0;

/// Iterative step helper for put uint rev.
effect(write, mmap) fn put_uint_rev_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let cnt = w28_shag_sget(st, 22) in
  let _w = w28_shag_wb(st + 7200, cnt, 48 + (acc % 10)) in
  let _c = w28_shag_sset(st, 22, cnt + 1 + (_w & 0)) in
  let nxt = acc / 10 in
  nxt == 0 ? ((0 - 1) + (_c & 0)) : (nxt + (_c & 0));

/// Iterative step helper for put uint emit.
effect(write, mmap) fn put_uint_emit_step(acc:int, i:int, st:int) -> int =
  let cnt = w28_shag_sget(st, 22) in
  let _w = w28_shag_wb(st + 7232, i, w28_shag_ub(st + 7200, cnt - 1 - i)) in
  acc + (_w & 0);

/// Perform emit count line (effect: write, mmap).
effect(write, mmap) fn emit_count_line(st:int, fc:int) -> int =
  let _c0 = w28_shag_sset(st, 22, 0) in
  let _r = iterate(put_uint_rev_step, 20, fc, st + (_c0 & 0)) in
  let cnt = w28_shag_sget(st + (_r & 0), 22) in
  let _e = iterate(put_uint_emit_step, cnt, 0, st) in
  let _nl = w28_shag_wb(st + 7232, cnt, 10) in
  let _w1 = sys_write(1, "SHA256SUMS_COUNT=", 17) in
  let _w2 = sys_write(1, st + 7232, cnt + 1 + ((_e + _nl + _w1) & 0)) in
  _w2 & 0;

/// Perform set root arg (effect: openat, getdents64, close, write, mmap, exit_group).
effect(openat, getdents64, close, write, mmap, exit_group) fn set_root_arg(st:int) -> int =
  let ap = cli_argv_ptr(1) in
  let al = bslice_cstr_len(ap, 512) in
  let _c = w28_shag_copy_b(st + 1024, ap, al) in
  let _z = w28_shag_wb(st + 1024, al, 0) in
  w28_shag_sset(st, 11, al + ((_c + _z) & 0));

/// Initializes the default root scan directory to '.' in state buffer st.
fn s256g_set_root_dot(st:int) -> int =
  let _d0 = w28_shag_wb(st + 1024, 0, 46) in
  let _d1 = w28_shag_wb(st + 1024, 1, 0) in
  w28_shag_sset(st, 11, 1 + ((_d0 + _d1) & 0));

/// Entry point dispatching CLI flags and executing the module workflow.
effect(openat, getdents64, close, write, mmap, exit_group) fn main(argc_dummy:int) -> int =
  let st = sys_mmap_rw(2097152) in
  let _lit = init_literals(st) in
  let _rt = cli_argc() >= 2 ? set_root_arg(st) : s256g_set_root_dot(st) in
  let _p0 = w28_shag_wb(st + 131072, 0, 0) in
  let _p1 = w28_shag_sset(st, 0, 1 + ((_lit + _rt + _p0) & 0)) in
  let _wk = iterate(w28_shag_walk_step, 8192, 0, st + (_p1 & 0)) in
  let fc = w28_shag_sget(st + (_wk & 0), 1) in
  let me = w28_shag_sget(st, 2) in
  let _em = emit_count_line(st, fc) in
  let rc = (fc == 1 && me == 1) ? 0 : 1 in
  sys_exit(rc + (_em & 0));
