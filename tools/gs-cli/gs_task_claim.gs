// Module: gs_task_claim.gs
// Role: Pure zero-libc GS replacement for gs-task-claim / gs-canonical-dispatch.py.
// Returns: 0 on success; 1 on conflict, validation error, denial, or I/O error; 2 on usage error.
// Effects: mmap, flock, fsync, rename, mkdirat, openat, read, write, close, clock_gettime, getpid.
// Safety: 0700 spool, 0600 lock/state files, atomic temp+fsync+rename, path traversal rejection.
// Invariants: DET=2/2 strict W^X zero-libc ELF64, fn params <= 6, iterate() nargs <= 6, doc_cov=100%.

// Arena layout (524288 B via sys_mmap_rw):
//   256..511      spool dir (NUL-term)
//   1024..1151    owner (NUL-term)
//   1280..1535    path buf A (lock / state / /proc/<pid>)
//   1536..1791    path buf B (temp state)
//   1792..1919    raw key scratch
//   2048..2063    timespec
//   2176          ttl_s
//   2184          pid_arg (default 0: TTL-managed for short-lived CLI calls)
//   2192          release_all (0 or 1)
//   2200          req_count
//   2208          lease_count
//   2216          out_len
//   2224          has_pid_arg (0 or 1)
//   2232          reclaimed_exp
//   2240          reclaimed_dead
//   2256          parse_pos
//   2264          parse_len
//   2560..2687    error/scratch string
//   2688..2751    itoa scratch
//   4096..8191    req keys table: 32 x 128 B
//   8192..24575   leases table: 64 x 256 B
//                   +0..127   key
//                   +128..191 owner
//                   +192      pid
//                   +200      claimed_at
//                   +208      renewed_at
//                   +216      expires_at
//                   +224      ttl_s
//                   +232      active (0/1)
//   32768..98303  file read buffer
//   98304..163839 output/write buffer

/// Read single unsigned byte from arena b at offset off.
fn tc_rb(b:int, off:int) -> int =
  buf_u64(b, off) & 255;

/// Return 1 if byte c is ASCII whitespace.
fn tc_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

/// Step function scanning for NUL byte starting at b+off.
fn tc_slen_step(s:int, i:int, b:int, off:int) -> int =
  s >= 1000000 ? s : (tc_rb(b, off + i) == 0 ? (1000000 + i) : s);

/// Return length of NUL-terminated string at b+off capped at lim.
fn tc_slen(b:int, off:int, lim:int) -> int =
  let res = iterate(tc_slen_step, lim, 0, b, off) in
  res >= 1000000 ? (res - 1000000) : lim;

/// Step function zeroing one byte at b+off+i.
fn tc_zero_step(b:int, i:int, off:int) -> int =
  let _w = buf_set_byte(b, off + i, 0) in b;

/// Zero n bytes starting at b+off.
fn tc_zero(b:int, off:int, n:int) -> int =
  iterate(tc_zero_step, n, b, off);

/// Step function copying one byte from b+src+i to b+dst+i.
fn tc_copy_step(b:int, i:int, src:int, dst:int) -> int =
  let _w = buf_set_byte(b, dst + i, tc_rb(b, src + i)) in b;

/// Copy n bytes from b+src to b+dst.
fn tc_copy(b:int, src:int, dst:int, n:int) -> int =
  iterate(tc_copy_step, n, b, src, dst);

/// Append single byte c to output buffer at b+98304+out_len.
fn tc_out_b(b:int, c:int) -> int =
  let len = buf_u64(b, 2216) in
  len >= 65500 ? b :
  (let _s = buf_set_byte(b, 98304 + len, c) in
   let _u = buf_set_u64(b, 2216, len + 1) in
   b);

/// Step function appending one byte from b+off+i to output buffer.
fn tc_out_str_step(b:int, i:int, off:int) -> int =
  tc_out_b(b, tc_rb(b, off + i));

/// Step function appending JSON-escaped byte from b+off+i.
fn tc_out_jstr_step(b:int, i:int, off:int) -> int =
  let c = tc_rb(b, off + i) in
  (c == 34 || c == 92) ? tc_out_b(tc_out_b(b, 92), c) : tc_out_b(b, c);

/// Append quoted JSON string from b+off to output buffer.
fn tc_out_jstr(b:int, off:int, lim:int) -> int =
  let n = tc_slen(b, off, lim) in
  let _o = tc_out_b(b, 34) in
  let _m = iterate(tc_out_jstr_step, n, b, off) in
  tc_out_b(b, 34);

/// Append up to 8 bytes from little-endian qword q (length n) to output buffer.
fn tc_out_q(b:int, q:int, n:int) -> int =
  let _1 = n > 0 ? tc_out_b(b, q & 255) : b in
  let _2 = n > 1 ? tc_out_b(b, (q >> 8) & 255) : b in
  let _3 = n > 2 ? tc_out_b(b, (q >> 16) & 255) : b in
  let _4 = n > 3 ? tc_out_b(b, (q >> 24) & 255) : b in
  let _5 = n > 4 ? tc_out_b(b, (q >> 32) & 255) : b in
  let _6 = n > 5 ? tc_out_b(b, (q >> 40) & 255) : b in
  let _7 = n > 6 ? tc_out_b(b, (q >> 48) & 255) : b in
  let _8 = n > 7 ? tc_out_b(b, (q >> 56) & 255) : b in
  b;

/// Step function producing decimal digits in reverse into b+2688.
fn tc_itoa_step(s:int, _i:int, b:int) -> int =
  let cur = s >> 5 in
  let cnt = s & 31 in
  cur == 0 ? s :
  (let _w = buf_set_byte(b, 2688 + cnt, 48 + (cur % 10)) in
   (cur / 10) * 32 + (cnt + 1));

/// Step function emitting reversed decimal digits into output buffer.
fn tc_itoa_emit_step(b:int, i:int, cnt:int) -> int =
  tc_out_b(b, tc_rb(b, 2688 + cnt - 1 - i));

/// Step function writing reversed decimal digits into b+dst+i.
fn tc_itoa_dst_step(b:int, i:int, dst:int, cnt:int) -> int =
  let _w = buf_set_byte(b, dst + i, tc_rb(b, 2688 + cnt - 1 - i)) in b;

/// Write positive integer val as decimal ASCII into b+dst; return digit count.
fn tc_write_uint(b:int, val:int, dst:int) -> int =
  val == 0 ? (let _w = buf_set_byte(b, dst, 48) in 1) :
  (let st = iterate(tc_itoa_step, 19, val * 32, b) in
   let cnt = st & 31 in
   let _cp = iterate(tc_itoa_dst_step, cnt, b, dst, cnt) in
   cnt);

/// Append signed decimal integer val to output buffer.
fn tc_out_int(b:int, val:int) -> int =
  val == 0 ? tc_out_b(b, 48) :
  (let v = val < 0 ? (0 - val) : val in
   let _m = val < 0 ? tc_out_b(b, 45) : b in
   let st = iterate(tc_itoa_step, 19, v * 32, b) in
   let cnt = st & 31 in
   iterate(tc_itoa_emit_step, cnt, b, cnt));

/// Flush output buffer to stdout (fd=1) and reset out_len.
effect(write) fn tc_flush_out(b:int) -> int =
  let n = buf_u64(b, 2216) in
  let _w = n > 0 ? sys_write(1, b + 98304, n) : 0 in
  let _u = buf_set_u64(b, 2216, 0) in
  b;

/// Step function finding NUL byte in CLI argv[idx].
fn tc_argv_len_step(s:int, i:int, idx:int) -> int =
  s >= 1000 ? s : (cli_argv_byte(idx, i) == 0 ? (1000 + i) : s);

/// Return length of CLI argv[idx] capped at 240.
fn tc_argv_len(idx:int) -> int =
  let res = iterate(tc_argv_len_step, 240, 0, idx) in
  res >= 1000 ? (res - 1000) : 240;

/// Step function copying one byte from CLI argv[idx] into b+dst+i.
fn tc_copy_argv_step(b:int, i:int, idx:int, dst:int) -> int =
  let _w = buf_set_byte(b, dst + i, cli_argv_byte(idx, i)) in b;

/// Copy CLI argv[idx] into b+dst (max lim-1 bytes + NUL).
fn tc_copy_argv(b:int, idx:int, dst:int, lim:int) -> int =
  let raw = tc_argv_len(idx) in
  let n = raw < (lim - 1) ? raw : (lim - 1) in
  let _c = iterate(tc_copy_argv_step, n, b, idx, dst) in
  let _z = buf_set_byte(b, dst + n, 0) in
  b;

/// Step function comparing bytes at b+a_off+i and b+b_off+i.
fn tc_streq_step(ok:int, i:int, b:int, a_off:int, b_off:int) -> int =
  ok == 0 ? 0 : (tc_rb(b, a_off + i) == tc_rb(b, b_off + i) ? 1 : 0);

/// Compare NUL-terminated strings at b+a_off and b+b_off; return 1 if equal.
fn tc_streq(b:int, a_off:int, b_off:int, lim:int) -> int =
  let na = tc_slen(b, a_off, lim) in
  let nb = tc_slen(b, b_off, lim) in
  na != nb ? 0 : iterate(tc_streq_step, na, 1, b, a_off, b_off);

/// Step function for lexicographical comparison of b+a_off vs b+b_off.
fn tc_str_gt_step(s:int, i:int, b:int, a_off:int, b_off:int) -> int =
  s != 0 ? s :
  (let ca = tc_rb(b, a_off + i) in
   let cb = tc_rb(b, b_off + i) in
   ca == cb ? (ca == 0 ? 2 : 0) : (ca > cb ? 1 : 2));

/// Return 1 if NUL-terminated string at b+a_off > b+b_off.
fn tc_str_gt(b:int, a_off:int, b_off:int, lim:int) -> int =
  iterate(tc_str_gt_step, lim, 0, b, a_off, b_off) == 1 ? 1 : 0;

/// Step function comparing CLI argv[idx] against little-endian qword q.
fn tc_arg_eq_q_step(ok:int, i:int, idx:int, q:int) -> int =
  ok == 0 ? 0 : (cli_argv_byte(idx, i) == ((q >> (i * 8)) & 255) ? 1 : 0);

/// Return 1 if CLI argv[idx] equals packed qword literal q of length len (<=8).
fn tc_arg_eq_q(idx:int, q:int, len:int) -> int =
  tc_argv_len(idx) != len ? 0 : iterate(tc_arg_eq_q_step, len, 1, idx, q);

/// Step function parsing unsigned decimal digits from CLI argv[idx].
fn tc_parse_arg_step(s:int, i:int, idx:int, neg:int) -> int =
  s < 0 ? s :
  (let c = cli_argv_byte(idx, neg + i) in
   (c >= 48 && c <= 57) ? (s * 10 + (c - 48)) : (0 - 1 - s));

/// Parse integer from CLI argv[idx] (handles optional '-' and stops at '.').
fn tc_parse_arg_int(idx:int) -> int =
  let n = tc_argv_len(idx) in
  n == 0 ? 0 :
  (let neg = cli_argv_byte(idx, 0) == 45 ? 1 : 0 in
   let st = iterate(tc_parse_arg_step, n - neg, 0, idx, neg) in
   let v = st < 0 ? (0 - 1 - st) : st in
   neg == 1 ? (0 - v) : v);

/// Join spool dir (b+256) + "/" + b+suf_off (len suf_len) into b+dst_off.
fn tc_join_path(b:int, suf_off:int, suf_len:int, dst_off:int) -> int =
  let n = tc_slen(b, 256, 220) in
  let _1 = tc_copy(b, 256, dst_off, n) in
  let _2 = buf_set_byte(b, dst_off + n, 47) in
  let _3 = tc_copy(b, suf_off, dst_off + n + 1, suf_len) in
  let _4 = buf_set_byte(b, dst_off + n + 1 + suf_len, 0) in
  b;

/// Write default spool path into b+256.
fn tc_set_default_spool(b:int) -> int =
  let _s0 = buf_set_byte(b, 256, 47) in
  let _s1 = buf_set_byte(b, 257, 116) in
  let _s2 = buf_set_byte(b, 258, 109) in
  let _s3 = buf_set_byte(b, 259, 112) in
  let _s4 = buf_set_byte(b, 260, 47) in
  let _s5 = buf_set_byte(b, 261, 103) in
  let _s6 = buf_set_byte(b, 262, 115) in
  let _s7 = buf_set_byte(b, 263, 45) in
  let _s8 = buf_set_byte(b, 264, 99) in
  let _s9 = buf_set_byte(b, 265, 97) in
  let _s10 = buf_set_byte(b, 266, 110) in
  let _s11 = buf_set_byte(b, 267, 111) in
  let _s12 = buf_set_byte(b, 268, 110) in
  let _s13 = buf_set_byte(b, 269, 105) in
  let _s14 = buf_set_byte(b, 270, 99) in
  let _s15 = buf_set_byte(b, 271, 97) in
  let _s16 = buf_set_byte(b, 272, 108) in
  let _s17 = buf_set_byte(b, 273, 45) in
  let _s18 = buf_set_byte(b, 274, 100) in
  let _s19 = buf_set_byte(b, 275, 105) in
  let _s20 = buf_set_byte(b, 276, 115) in
  let _s21 = buf_set_byte(b, 277, 112) in
  let _s22 = buf_set_byte(b, 278, 97) in
  let _s23 = buf_set_byte(b, 279, 116) in
  let _s24 = buf_set_byte(b, 280, 99) in
  let _s25 = buf_set_byte(b, 281, 104) in
  let _s26 = buf_set_byte(b, 282, 45) in
  let _s27 = buf_set_byte(b, 283, 115) in
  let _s28 = buf_set_byte(b, 284, 112) in
  let _s29 = buf_set_byte(b, 285, 111) in
  let _s30 = buf_set_byte(b, 286, 111) in
  let _s31 = buf_set_byte(b, 287, 108) in
  let _s32 = buf_set_byte(b, 288, 0) in
  b;

/// Write .lease.lock into b+2600.
fn tc_set_lock_name(b:int) -> int =
  let _s0 = buf_set_byte(b, 2600, 46) in
  let _s1 = buf_set_byte(b, 2601, 108) in
  let _s2 = buf_set_byte(b, 2602, 101) in
  let _s3 = buf_set_byte(b, 2603, 97) in
  let _s4 = buf_set_byte(b, 2604, 115) in
  let _s5 = buf_set_byte(b, 2605, 101) in
  let _s6 = buf_set_byte(b, 2606, 46) in
  let _s7 = buf_set_byte(b, 2607, 108) in
  let _s8 = buf_set_byte(b, 2608, 111) in
  let _s9 = buf_set_byte(b, 2609, 99) in
  let _s10 = buf_set_byte(b, 2610, 107) in
  let _s11 = buf_set_byte(b, 2611, 0) in
  b;

/// Write leases.json into b+2600.
fn tc_set_state_name(b:int) -> int =
  let _s0 = buf_set_byte(b, 2600, 108) in
  let _s1 = buf_set_byte(b, 2601, 101) in
  let _s2 = buf_set_byte(b, 2602, 97) in
  let _s3 = buf_set_byte(b, 2603, 115) in
  let _s4 = buf_set_byte(b, 2604, 101) in
  let _s5 = buf_set_byte(b, 2605, 115) in
  let _s6 = buf_set_byte(b, 2606, 46) in
  let _s7 = buf_set_byte(b, 2607, 106) in
  let _s8 = buf_set_byte(b, 2608, 115) in
  let _s9 = buf_set_byte(b, 2609, 111) in
  let _s10 = buf_set_byte(b, 2610, 110) in
  let _s11 = buf_set_byte(b, 2611, 0) in
  b;

/// Write empty owner error message into b+2560.
fn tc_set_err_empty_owner(b:int) -> int =
  let _s0 = buf_set_byte(b, 2560, 101) in
  let _s1 = buf_set_byte(b, 2561, 109) in
  let _s2 = buf_set_byte(b, 2562, 112) in
  let _s3 = buf_set_byte(b, 2563, 116) in
  let _s4 = buf_set_byte(b, 2564, 121) in
  let _s5 = buf_set_byte(b, 2565, 32) in
  let _s6 = buf_set_byte(b, 2566, 111) in
  let _s7 = buf_set_byte(b, 2567, 119) in
  let _s8 = buf_set_byte(b, 2568, 110) in
  let _s9 = buf_set_byte(b, 2569, 101) in
  let _s10 = buf_set_byte(b, 2570, 114) in
  let _s11 = buf_set_byte(b, 2571, 0) in
  b;

/// Write INVALID_KEY error message into b+2560.
fn tc_set_err_invalid_key(b:int) -> int =
  let _s0 = buf_set_byte(b, 2560, 73) in
  let _s1 = buf_set_byte(b, 2561, 78) in
  let _s2 = buf_set_byte(b, 2562, 86) in
  let _s3 = buf_set_byte(b, 2563, 65) in
  let _s4 = buf_set_byte(b, 2564, 76) in
  let _s5 = buf_set_byte(b, 2565, 73) in
  let _s6 = buf_set_byte(b, 2566, 68) in
  let _s7 = buf_set_byte(b, 2567, 95) in
  let _s8 = buf_set_byte(b, 2568, 75) in
  let _s9 = buf_set_byte(b, 2569, 69) in
  let _s10 = buf_set_byte(b, 2570, 89) in
  let _s11 = buf_set_byte(b, 2571, 0) in
  b;

/// Write CLAIM_CONFLICT error message into b+2560.
fn tc_set_err_conflict(b:int) -> int =
  let _s0 = buf_set_byte(b, 2560, 67) in
  let _s1 = buf_set_byte(b, 2561, 76) in
  let _s2 = buf_set_byte(b, 2562, 65) in
  let _s3 = buf_set_byte(b, 2563, 73) in
  let _s4 = buf_set_byte(b, 2564, 77) in
  let _s5 = buf_set_byte(b, 2565, 95) in
  let _s6 = buf_set_byte(b, 2566, 67) in
  let _s7 = buf_set_byte(b, 2567, 79) in
  let _s8 = buf_set_byte(b, 2568, 78) in
  let _s9 = buf_set_byte(b, 2569, 70) in
  let _s10 = buf_set_byte(b, 2570, 76) in
  let _s11 = buf_set_byte(b, 2571, 73) in
  let _s12 = buf_set_byte(b, 2572, 67) in
  let _s13 = buf_set_byte(b, 2573, 84) in
  let _s14 = buf_set_byte(b, 2574, 0) in
  b;

/// Write RENEW_MISSING error message into b+2560.
fn tc_set_err_renew_missing(b:int) -> int =
  let _s0 = buf_set_byte(b, 2560, 82) in
  let _s1 = buf_set_byte(b, 2561, 69) in
  let _s2 = buf_set_byte(b, 2562, 78) in
  let _s3 = buf_set_byte(b, 2563, 69) in
  let _s4 = buf_set_byte(b, 2564, 87) in
  let _s5 = buf_set_byte(b, 2565, 95) in
  let _s6 = buf_set_byte(b, 2566, 77) in
  let _s7 = buf_set_byte(b, 2567, 73) in
  let _s8 = buf_set_byte(b, 2568, 83) in
  let _s9 = buf_set_byte(b, 2569, 83) in
  let _s10 = buf_set_byte(b, 2570, 73) in
  let _s11 = buf_set_byte(b, 2571, 78) in
  let _s12 = buf_set_byte(b, 2572, 71) in
  let _s13 = buf_set_byte(b, 2573, 0) in
  b;

/// Write RENEW_DENIED error message into b+2560.
fn tc_set_err_renew_denied(b:int) -> int =
  let _s0 = buf_set_byte(b, 2560, 82) in
  let _s1 = buf_set_byte(b, 2561, 69) in
  let _s2 = buf_set_byte(b, 2562, 78) in
  let _s3 = buf_set_byte(b, 2563, 69) in
  let _s4 = buf_set_byte(b, 2564, 87) in
  let _s5 = buf_set_byte(b, 2565, 95) in
  let _s6 = buf_set_byte(b, 2566, 68) in
  let _s7 = buf_set_byte(b, 2567, 69) in
  let _s8 = buf_set_byte(b, 2568, 78) in
  let _s9 = buf_set_byte(b, 2569, 73) in
  let _s10 = buf_set_byte(b, 2570, 69) in
  let _s11 = buf_set_byte(b, 2571, 68) in
  let _s12 = buf_set_byte(b, 2572, 0) in
  b;

/// Write RELEASE_DENIED error message into b+2560.
fn tc_set_err_release_denied(b:int) -> int =
  let _s0 = buf_set_byte(b, 2560, 82) in
  let _s1 = buf_set_byte(b, 2561, 69) in
  let _s2 = buf_set_byte(b, 2562, 76) in
  let _s3 = buf_set_byte(b, 2563, 69) in
  let _s4 = buf_set_byte(b, 2564, 65) in
  let _s5 = buf_set_byte(b, 2565, 83) in
  let _s6 = buf_set_byte(b, 2566, 69) in
  let _s7 = buf_set_byte(b, 2567, 95) in
  let _s8 = buf_set_byte(b, 2568, 68) in
  let _s9 = buf_set_byte(b, 2569, 69) in
  let _s10 = buf_set_byte(b, 2570, 78) in
  let _s11 = buf_set_byte(b, 2571, 73) in
  let _s12 = buf_set_byte(b, 2572, 69) in
  let _s13 = buf_set_byte(b, 2573, 68) in
  let _s14 = buf_set_byte(b, 2574, 0) in
  b;

/// Write ttl must be > 0 error message into b+2560.
fn tc_set_err_ttl(b:int) -> int =
  let _s0 = buf_set_byte(b, 2560, 116) in
  let _s1 = buf_set_byte(b, 2561, 116) in
  let _s2 = buf_set_byte(b, 2562, 108) in
  let _s3 = buf_set_byte(b, 2563, 32) in
  let _s4 = buf_set_byte(b, 2564, 109) in
  let _s5 = buf_set_byte(b, 2565, 117) in
  let _s6 = buf_set_byte(b, 2566, 115) in
  let _s7 = buf_set_byte(b, 2567, 116) in
  let _s8 = buf_set_byte(b, 2568, 32) in
  let _s9 = buf_set_byte(b, 2569, 98) in
  let _s10 = buf_set_byte(b, 2570, 101) in
  let _s11 = buf_set_byte(b, 2571, 32) in
  let _s12 = buf_set_byte(b, 2572, 62) in
  let _s13 = buf_set_byte(b, 2573, 32) in
  let _s14 = buf_set_byte(b, 2574, 48) in
  let _s15 = buf_set_byte(b, 2575, 0) in
  b;

/// Write selftest bad namespace key into b+1792.
fn tc_set_st_bad_ns(b:int) -> int =
  let _s0 = buf_set_byte(b, 1792, 98) in
  let _s1 = buf_set_byte(b, 1793, 97) in
  let _s2 = buf_set_byte(b, 1794, 100) in
  let _s3 = buf_set_byte(b, 1795, 58) in
  let _s4 = buf_set_byte(b, 1796, 120) in
  let _s5 = buf_set_byte(b, 1797, 0) in
  b;

/// Write selftest traversal key into b+1792.
fn tc_set_st_trav(b:int) -> int =
  let _s0 = buf_set_byte(b, 1792, 112) in
  let _s1 = buf_set_byte(b, 1793, 97) in
  let _s2 = buf_set_byte(b, 1794, 116) in
  let _s3 = buf_set_byte(b, 1795, 104) in
  let _s4 = buf_set_byte(b, 1796, 58) in
  let _s5 = buf_set_byte(b, 1797, 46) in
  let _s6 = buf_set_byte(b, 1798, 46) in
  let _s7 = buf_set_byte(b, 1799, 47) in
  let _s8 = buf_set_byte(b, 1800, 120) in
  let _s9 = buf_set_byte(b, 1801, 0) in
  b;

/// Write selftest child path key into b+1792.
fn tc_set_st_child(b:int) -> int =
  let _s0 = buf_set_byte(b, 1792, 112) in
  let _s1 = buf_set_byte(b, 1793, 97) in
  let _s2 = buf_set_byte(b, 1794, 116) in
  let _s3 = buf_set_byte(b, 1795, 104) in
  let _s4 = buf_set_byte(b, 1796, 58) in
  let _s5 = buf_set_byte(b, 1797, 97) in
  let _s6 = buf_set_byte(b, 1798, 47) in
  let _s7 = buf_set_byte(b, 1799, 98) in
  let _s8 = buf_set_byte(b, 1800, 0) in
  b;

/// Write selftest parent path key into b+2560.
fn tc_set_st_parent(b:int) -> int =
  let _s0 = buf_set_byte(b, 2560, 112) in
  let _s1 = buf_set_byte(b, 2561, 97) in
  let _s2 = buf_set_byte(b, 2562, 116) in
  let _s3 = buf_set_byte(b, 2563, 104) in
  let _s4 = buf_set_byte(b, 2564, 58) in
  let _s5 = buf_set_byte(b, 2565, 97) in
  let _s6 = buf_set_byte(b, 2566, 0) in
  b;

/// Emit JSON claimed_at key prefix.
fn tc_out_k_claimed(b:int) -> int =
  let _q0 = tc_out_q(b, 7883939740836330298, 8) in
  let _q1 = tc_out_q(b, 16363431894410341, 7) in
  b;

/// Emit JSON expires_at key prefix.
fn tc_out_k_expires(b:int) -> int =
  let _q0 = tc_out_q(b, 7310021076952883756, 8) in
  let _q1 = tc_out_q(b, 63919655837555, 6) in
  b;

/// Emit JSON owner key prefix.
fn tc_out_k_owner(b:int) -> int =
  let _q0 = tc_out_q(b, 2482157869759144492, 8) in
  let _q1 = tc_out_q(b, 58, 1) in
  b;

/// Emit JSON pid key prefix.
fn tc_out_k_pid(b:int) -> int =
  let _q0 = tc_out_q(b, 16363363310248492, 7) in
  b;

/// Emit JSON renewed_at key prefix.
fn tc_out_k_renewed(b:int) -> int =
  let _q0 = tc_out_q(b, 7311424044882076204, 8) in
  let _q1 = tc_out_q(b, 63919655837540, 6) in
  b;

/// Emit JSON ttl_s key prefix.
fn tc_out_k_ttl(b:int) -> int =
  let _q0 = tc_out_q(b, 2482432739026149932, 8) in
  let _q1 = tc_out_q(b, 58, 1) in
  b;

/// Emit JSON error prefix.
fn tc_out_err_pre(b:int) -> int =
  let _q0 = tc_out_q(b, 2482168881970750075, 8) in
  let _q1 = tc_out_q(b, 58, 1) in
  b;

/// Emit JSON error suffix.
fn tc_out_err_suf(b:int) -> int =
  let _q0 = tc_out_q(b, 7018360988809241132, 8) in
  let _q1 = tc_out_q(b, 45053473644, 5) in
  b;

/// Emit JSON claim response prefix.
fn tc_out_claim_pre(b:int) -> int =
  let _q0 = tc_out_q(b, 7308613637443363451, 8) in
  let _q1 = tc_out_q(b, 3809892, 3) in
  b;

/// Emit JSON ok:true,owner prefix.
fn tc_out_ok_owner_pre(b:int) -> int =
  let _q0 = tc_out_q(b, 8247280737127965228, 8) in
  let _q1 = tc_out_q(b, 7308910564467303797, 8) in
  let _q2 = tc_out_q(b, 3809906, 3) in
  b;

/// Emit JSON reclaimed_dead_pid prefix.
fn tc_out_k_recl_dead(b:int) -> int =
  let _q0 = tc_out_q(b, 7593469620882907692, 8) in
  let _q1 = tc_out_q(b, 7233173958305277293, 8) in
  let _q2 = tc_out_q(b, 63919387930719, 6) in
  b;

/// Emit JSON reclaimed_expired prefix.
fn tc_out_k_recl_exp(b:int) -> int =
  let _q0 = tc_out_q(b, 7593469620882907692, 8) in
  let _q1 = tc_out_q(b, 7597704948161471853, 8) in
  let _q2 = tc_out_q(b, 249685108082, 5) in
  b;

/// Emit JSON renew response prefix.
fn tc_out_renew_pre(b:int) -> int =
  let _q0 = tc_out_q(b, 7310021076952883835, 8) in
  let _q1 = tc_out_q(b, 63919655837555, 6) in
  b;

/// Emit JSON renewed array prefix.
fn tc_out_k_renewed_arr(b:int) -> int =
  let _q0 = tc_out_q(b, 7311424044882076204, 8) in
  let _q1 = tc_out_q(b, 3809892, 3) in
  b;

/// Emit JSON release response prefix.
fn tc_out_rel_pre(b:int) -> int =
  let _q0 = tc_out_q(b, 8247280737127965307, 8) in
  let _q1 = tc_out_q(b, 7308910564467303797, 8) in
  let _q2 = tc_out_q(b, 3809906, 3) in
  b;

/// Emit JSON released array prefix.
fn tc_out_k_released_arr(b:int) -> int =
  let _q0 = tc_out_q(b, 8314037903335498284, 8) in
  let _q1 = tc_out_q(b, 975332453, 4) in
  b;

/// Emit JSON status/expire active_count prefix.
fn tc_out_status_pre(b:int) -> int =
  let _q0 = tc_out_q(b, 7311146993687011963, 8) in
  let _q1 = tc_out_q(b, 4189038621173441375, 8) in
  b;

/// Emit JSON leases object prefix.
fn tc_out_k_leases_obj(b:int) -> int =
  let _q0 = tc_out_q(b, 8315179149160096300, 8) in
  let _q1 = tc_out_q(b, 8075810, 3) in
  b;

/// Emit JSON ok:true,stale_pending prefix.
fn tc_out_k_ok_stale(b:int) -> int =
  let _q0 = tc_out_q(b, 8247280737127965228, 8) in
  let _q1 = tc_out_q(b, 7809651266680546677, 8) in
  let _q2 = tc_out_q(b, 7956000642037735269, 8) in
  let _q3 = tc_out_q(b, 3809895, 3) in
  b;

/// Emit JSON dead_pid_count prefix.
fn tc_out_k_dead_cnt(b:int) -> int =
  let _q0 = tc_out_q(b, 8097301024511107628, 8) in
  let _q1 = tc_out_q(b, 8389772277106828393, 8) in
  let _q2 = tc_out_q(b, 14882, 2) in
  b;

/// Emit JSON expired_count prefix.
fn tc_out_k_exp_cnt(b:int) -> int =
  let _q0 = tc_out_q(b, 7310021076952883756, 8) in
  let _q1 = tc_out_q(b, 2482730745246998372, 8) in
  let _q2 = tc_out_q(b, 58, 1) in
  b;

/// Emit JSON ok:true closing suffix.
fn tc_out_k_ok_true_end(b:int) -> int =
  let _q0 = tc_out_q(b, 8247280737127965228, 8) in
  let _q1 = tc_out_q(b, 175990133, 4) in
  b;

/// Emit JSON selftest PASS response.
fn tc_out_st_pass(b:int) -> int =
  let _q0 = tc_out_q(b, 8319683848551211643, 8) in
  let _q1 = tc_out_q(b, 2473412160338934306, 8) in
  let _q2 = tc_out_q(b, 2685, 2) in
  b;

/// Emit JSON selftest FAIL response.
fn tc_out_st_fail(b:int) -> int =
  let _q0 = tc_out_q(b, 8319683848551211643, 8) in
  let _q1 = tc_out_q(b, 2471430840217909794, 8) in
  let _q2 = tc_out_q(b, 2685, 2) in
  b;

/// Build "<spool>/.lease.lock" into b+1280.
fn tc_build_lock_path(b:int) -> int =
  let _s = tc_set_lock_name(b) in
  tc_join_path(b, 2600, 11, 1280);

/// Build "<spool>/leases.json" into b+1280.
fn tc_build_state_path(b:int) -> int =
  let _s = tc_set_state_name(b) in
  tc_join_path(b, 2600, 11, 1280);

/// Build "<spool>/leases.json.tmp.<pid>" into b+1536.
effect(getpid) fn tc_build_tmp_path(b:int) -> int =
  let _s = tc_build_state_path(b) in
  let n = tc_slen(b, 1280, 230) in
  let _1 = tc_copy(b, 1280, 1536, n) in
  let _2 = buf_set_byte(b, 1536 + n, 46) in
  let _3 = buf_set_byte(b, 1536 + n + 1, 116) in
  let _4 = buf_set_byte(b, 1536 + n + 2, 109) in
  let _5 = buf_set_byte(b, 1536 + n + 3, 112) in
  let _6 = buf_set_byte(b, 1536 + n + 4, 46) in
  let pid = sys_getpid() in
  let cnt = tc_write_uint(b, pid, 1536 + n + 5) in
  let _z = buf_set_byte(b, 1536 + n + 5 + cnt, 0) in
  b;

/// Return namespace prefix length (4 for row:/ref:, 5 for path:/hook:, 0 if invalid).
fn tc_ns_len(b:int, off:int) -> int =
  let c0 = tc_rb(b, off) in
  let c1 = tc_rb(b, off + 1) in
  let c2 = tc_rb(b, off + 2) in
  let c3 = tc_rb(b, off + 3) in
  let c4 = tc_rb(b, off + 4) in
  (c0 == 114 && c1 == 111 && c2 == 119 && c3 == 58) ? 4 :
  ((c0 == 114 && c1 == 101 && c2 == 102 && c3 == 58) ? 4 :
  ((c0 == 112 && c1 == 97 && c2 == 116 && c3 == 104 && c4 == 58) ? 5 :
  ((c0 == 104 && c1 == 111 && c2 == 111 && c3 == 107 && c4 == 58) ? 5 : 0)));

/// Step function finding first non-whitespace byte from left.
fn tc_trim_l_step(s:int, i:int, b:int, src:int) -> int =
  s >= 1000 ? s : (tc_is_ws(tc_rb(b, src + i)) == 1 ? s : (1000 + i));

/// Step function finding last non-whitespace byte from right.
fn tc_trim_r_step(s:int, i:int, b:int, src:int, raw_n:int) -> int =
  s >= 1000 ? s : (tc_is_ws(tc_rb(b, src + raw_n - 1 - i)) == 1 ? s : (1000 + raw_n - i));

/// Step function detecting any ".." path segment in path body.
fn tc_bad_trav_step(bad:int, i:int, b:int, off:int, b_len:int) -> int =
  bad != 0 ? bad :
  (let c = tc_rb(b, off + i) in
   let c1 = (i + 1 < b_len) ? tc_rb(b, off + i + 1) : 0 in
   let ps = (i == 0 || tc_rb(b, off + i - 1) == 47) ? 1 : 0 in
   let ne = (i + 2 >= b_len || tc_rb(b, off + i + 2) == 47) ? 1 : 0 in
   (c == 46 && c1 == 46 && ps == 1 && ne == 1) ? 1 : 0);

/// Step function normalizing slashes in path: body (collapses // and strips leading /).
fn tc_norm_path_step(s:int, i:int, b:int, src_off:int, dst_off:int) -> int =
  let out_i = s & 255 in
  let prev_sl = (s >> 8) & 1 in
  let c = tc_rb(b, src_off + i) in
  c == 47 ?
    ((out_i == 0 || prev_sl == 1) ? s :
     (let _w = buf_set_byte(b, dst_off + out_i, 47) in (out_i + 1) + 256)) :
    (let _w = buf_set_byte(b, dst_off + out_i, c) in (out_i + 1));

/// Validate and normalize key from b+src into b+dst; return 0 on ok, 1 on invalid.
fn tc_norm_key(b:int, src:int, dst:int) -> int =
  let raw_n = tc_slen(b, src, 127) in
  let l = iterate(tc_trim_l_step, raw_n, 0, b, src) in
  let start = l >= 1000 ? (l - 1000) : raw_n in
  let r = iterate(tc_trim_r_step, raw_n - start, 0, b, src, raw_n) in
  let end = r >= 1000 ? (r - 1000) : start in
  let n = end - start in
  n <= 0 ? 1 :
  (let ns = tc_ns_len(b, src + start) in
   ns == 0 ? 1 :
   (let b_off = start + ns in
    let b_len = n - ns in
    b_len <= 0 ? 1 :
    (ns != 5 ?
       (let _cp = tc_copy(b, src + start, dst, n) in
        let _z = buf_set_byte(b, dst + n, 0) in 0) :
       (let _cp = tc_copy(b, src + start, dst, 5) in
        let bad = iterate(tc_bad_trav_step, b_len, 0, b, src + b_off, b_len) in
        bad != 0 ? 1 :
        (let st = iterate(tc_norm_path_step, b_len, 0, b, src + b_off, dst + 5) in
         let out_n0 = st & 255 in
         let out_n = (out_n0 > 0 && tc_rb(b, dst + 5 + out_n0 - 1) == 47) ? (out_n0 - 1) : out_n0 in
         out_n <= 0 ? 1 : (let _z = buf_set_byte(b, dst + 5 + out_n, 0) in 0))))));

/// Return 1 if key at b+k1 conflicts with key at b+k2 (exact or path: prefix overlap).
fn tc_keys_conflict(b:int, k1:int, k2:int) -> int =
  tc_streq(b, k1, k2, 127) == 1 ? 1 :
  ((tc_ns_len(b, k1) == 5 && tc_ns_len(b, k2) == 5) ?
     (let n1 = tc_slen(b, k1 + 5, 122) in
      let n2 = tc_slen(b, k2 + 5, 122) in
      let p1 = (n1 > n2 && tc_rb(b, k1 + 5 + n2) == 47) ?
        iterate(tc_streq_step, n2, 1, b, k1 + 5, k2 + 5) : 0 in
      let p2 = (n2 > n1 && tc_rb(b, k2 + 5 + n1) == 47) ?
        iterate(tc_streq_step, n1, 1, b, k2 + 5, k1 + 5) : 0 in
      (p1 == 1 || p2 == 1) ? 1 : 0) : 0);

/// Return current Unix wall-clock seconds via CLOCK_REALTIME.
effect(clock_gettime) fn tc_now_sec(b:int) -> int =
  let _r = sys_clock_gettime(0, b + 2048) in
  buf_u64(b, 2048);

/// Return 1 if pid is alive (or <=0), 0 if dead, by probing /proc/<pid>.
effect(openat, close) fn tc_pid_alive(b:int, pid:int) -> int =
  pid <= 0 ? 1 :
  (let _0 = buf_set_byte(b, 1280, 47) in
   let _1 = buf_set_byte(b, 1281, 112) in
   let _2 = buf_set_byte(b, 1282, 114) in
   let _3 = buf_set_byte(b, 1283, 111) in
   let _4 = buf_set_byte(b, 1284, 99) in
   let _5 = buf_set_byte(b, 1285, 47) in
   let cnt = tc_write_uint(b, pid, 1286) in
   let _z = buf_set_byte(b, 1286 + cnt, 0) in
   let fd = sys_openat(0 - 100, b + 1280, 196608, 0) in
   fd >= 0 ? (let _c = sys_close(fd) in 1) : 0);

/// Step function skipping ASCII whitespace in read buffer.
fn tc_skip_ws_step(s:int, i:int, b:int, pos:int) -> int =
  s > 0 ? s : (tc_is_ws(tc_rb(b, 32768 + pos + i)) == 1 ? 0 : (pos + i + 1));

/// Skip ASCII whitespace in JSON read buffer, advancing parse_pos.
fn tc_skip_ws(b:int) -> int =
  let pos = buf_u64(b, 2256) in
  let len = buf_u64(b, 2264) in
  let r = iterate(tc_skip_ws_step, len - pos, 0, b, pos) in
  let _u = buf_set_u64(b, 2256, r > 0 ? (r - 1) : len) in
  b;

/// Step function parsing a JSON string body into b+dst.
fn tc_parse_jstr_step(s:int, i:int, b:int, p0:int, dst:int) -> int =
  s >= 1000000 ? s :
  (let out_i = s & 65535 in
   let esc = (s >> 16) & 1 in
   let c = tc_rb(b, 32768 + p0 + 1 + i) in
   esc == 1 ?
     (let _a = out_i < 126 ? buf_set_byte(b, dst + out_i, c) : 0 in
      out_i + 1) :
     (c == 92 ? (out_i + 65536) :
      (c == 34 ? (1000000 + out_i + (i + 2) * 10000) :
       (let _a = out_i < 126 ? buf_set_byte(b, dst + out_i, c) : 0 in
        out_i + 1))));

/// Parse JSON quoted string at parse_pos into b+dst; return 0 on ok, 1 on error.
fn tc_parse_jstr(b:int, dst:int) -> int =
  let _w = tc_skip_ws(b) in
  let p0 = buf_u64(b, 2256) in
  let len = buf_u64(b, 2264) in
  (p0 >= len || tc_rb(b, 32768 + p0) != 34) ? 1 :
  (let st = iterate(tc_parse_jstr_step, len - p0 - 1, 0, b, p0, dst) in
   st < 1000000 ? 1 :
   (let v = st - 1000000 in
    let adv = v / 10000 in
    let out_n = v % 10000 in
    let _z = buf_set_byte(b, dst + out_n, 0) in
    let _p = buf_set_u64(b, 2256, p0 + adv) in
    0));

/// Step function parsing integer portion of JSON number.
fn tc_jnum_val_step(s:int, i:int, b:int, p0:int) -> int =
  s >= 100000000000000 ? s :
  (let c = tc_rb(b, 32768 + p0 + i) in
   (c >= 48 && c <= 57) ? (s * 10 + (c - 48)) : (100000000000000 + s));

/// Step function advancing past integer and optional fractional digits.
fn tc_jnum_adv_step(s:int, i:int, b:int, p0:int) -> int =
  s > 0 ? s :
  (let c = tc_rb(b, 32768 + p0 + i) in
   ((c >= 48 && c <= 57) || c == 46 || c == 45) ? 0 : (i + 1));

/// Parse JSON number (integer seconds) at parse_pos and advance past it.
fn tc_parse_jnum(b:int) -> int =
  let _w = tc_skip_ws(b) in
  let p0 = buf_u64(b, 2256) in
  let len = buf_u64(b, 2264) in
  let st = iterate(tc_jnum_val_step, len - p0, 0, b, p0) in
  let val = st >= 100000000000000 ? (st - 100000000000000) : st in
  let adv = iterate(tc_jnum_adv_step, len - p0, 0, b, p0) in
  let _p = buf_set_u64(b, 2256, p0 + (adv > 0 ? (adv - 1) : (len - p0))) in
  val;

/// Skip comma separator in JSON object if present.
fn tc_skip_comma(b:int) -> int =
  let _w = tc_skip_ws(b) in
  let p = buf_u64(b, 2256) in
  let len = buf_u64(b, 2264) in
  let _u = (p < len && tc_rb(b, 32768 + p) == 44) ? buf_set_u64(b, 2256, p + 1) : 0 in
  b;

/// Skip colon separator in JSON object if present.
fn tc_skip_colon(b:int) -> int =
  let _w = tc_skip_ws(b) in
  let p = buf_u64(b, 2256) in
  let len = buf_u64(b, 2264) in
  let _u = (p < len && tc_rb(b, 32768 + p) == 58) ? buf_set_u64(b, 2256, p + 1) : 0 in
  b;

/// Step function parsing one field of a lease JSON object.
fn tc_parse_lfield_step(b:int, _i:int, base:int, len:int) -> int =
  let _w = tc_skip_ws(b) in
  let p = buf_u64(b, 2256) in
  (p >= len || tc_rb(b, 32768 + p) == 125) ? b :
  (let _kf = tc_parse_jstr(b, 2560) in
   let _co = tc_skip_colon(b) in
   let f0 = tc_rb(b, 2560) in
   let _v = f0 == 111 ? tc_parse_jstr(b, base + 128) :
            (f0 == 112 ? buf_set_u64(b, base + 192, tc_parse_jnum(b)) :
            (f0 == 99 ? buf_set_u64(b, base + 200, tc_parse_jnum(b)) :
            (f0 == 114 ? buf_set_u64(b, base + 208, tc_parse_jnum(b)) :
            (f0 == 101 ? buf_set_u64(b, base + 216, tc_parse_jnum(b)) :
            (f0 == 116 ? buf_set_u64(b, base + 224, tc_parse_jnum(b)) :
             tc_parse_jnum(b)))))) in
   tc_skip_comma(b));

/// Step function parsing one key:lease entry from top-level leases.json object.
fn tc_parse_lentry_step(b:int, _i:int, len:int) -> int =
  let _w = tc_skip_ws(b) in
  let p = buf_u64(b, 2256) in
  (p >= len || tc_rb(b, 32768 + p) == 125) ? b :
  (let idx = buf_u64(b, 2208) in
   idx >= 64 ? b :
   (let base = 8192 + idx * 256 in
    let _z = tc_zero(b, base, 256) in
    let _rk = tc_parse_jstr(b, base) in
    let _co = tc_skip_colon(b) in
    let _w2 = tc_skip_ws(b) in
    let p2 = buf_u64(b, 2256) in
    let _o = (p2 < len && tc_rb(b, 32768 + p2) == 123) ? buf_set_u64(b, 2256, p2 + 1) : 0 in
    let _fs = iterate(tc_parse_lfield_step, 12, b, base, len) in
    let _w3 = tc_skip_ws(b) in
    let pe = buf_u64(b, 2256) in
    let _cl = (pe < len && tc_rb(b, 32768 + pe) == 125) ? buf_set_u64(b, 2256, pe + 1) : 0 in
    let _act = buf_set_u64(b, base + 232, 1) in
    let _in = buf_set_u64(b, 2208, idx + 1) in
    tc_skip_comma(b)));

/// Load leases.json from spool dir into lease table at b+8192.
effect(openat, read, close) fn tc_load_leases(b:int) -> int =
  let _lc = buf_set_u64(b, 2208, 0) in
  let _sp = tc_build_state_path(b) in
  let fd = sys_openat(0 - 100, b + 1280, 131072, 0) in
  fd < 0 ? 0 :
  (let n = sys_read(fd, b + 32768, 65500) in
   let _c = sys_close(fd) in
   n <= 0 ? 0 :
   (let _z = buf_set_byte(b, 32768 + n, 0) in
    let _p = buf_set_u64(b, 2256, 0) in
    let _l = buf_set_u64(b, 2264, n) in
    let _w = tc_skip_ws(b) in
    let p0 = buf_u64(b, 2256) in
    (p0 >= n || tc_rb(b, 32768 + p0) != 123) ? 0 :
    (let _o = buf_set_u64(b, 2256, p0 + 1) in
     let _lp = iterate(tc_parse_lentry_step, 64, b, n) in
     0)));

/// Step function swapping one 8-byte word between two buffers.
fn tc_swap_w_step(b:int, w:int, bi:int, bj:int) -> int =
  let va = buf_u64(b, bi + w * 8) in
  let vb = buf_u64(b, bj + w * 8) in
  let _1 = buf_set_u64(b, bi + w * 8, vb) in
  let _2 = buf_set_u64(b, bj + w * 8, va) in
  b;

/// Inner bubble-sort step for lease table.
fn tc_sort_l_inner(b:int, j:int) -> int =
  let bi = 8192 + j * 256 in
  let bj = 8192 + (j + 1) * 256 in
  tc_str_gt(b, bi, bj, 127) == 1 ? iterate(tc_swap_w_step, 32, b, bi, bj) : b;

/// Outer bubble-sort step for lease table.
fn tc_sort_l_outer(b:int, _p:int, cnt:int) -> int =
  iterate(tc_sort_l_inner, cnt - 1, b);

/// Sort lease table lexicographically by key.
fn tc_sort_leases(b:int) -> int =
  let cnt = buf_u64(b, 2208) in
  cnt <= 1 ? b : iterate(tc_sort_l_outer, cnt - 1, b, cnt);

/// Inner bubble-sort step for requested keys table.
fn tc_sort_r_inner(b:int, j:int) -> int =
  let ki = 4096 + j * 128 in
  let kj = 4096 + (j + 1) * 128 in
  tc_str_gt(b, ki, kj, 127) == 1 ? iterate(tc_swap_w_step, 16, b, ki, kj) : b;

/// Outer bubble-sort step for requested keys table.
fn tc_sort_r_outer(b:int, _p:int, cnt:int) -> int =
  iterate(tc_sort_r_inner, cnt - 1, b);

/// Sort requested keys table lexicographically.
fn tc_sort_req_keys(b:int) -> int =
  let cnt = buf_u64(b, 2200) in
  cnt <= 1 ? b : iterate(tc_sort_r_outer, cnt - 1, b, cnt);

/// Serialize single lease entry idx into output buffer as JSON key:obj pair.
fn tc_emit_lease_entry(b:int, idx:int) -> int =
  let base = 8192 + idx * 256 in
  let _1 = tc_out_jstr(b, base, 127) in
  let _2 = tc_out_k_claimed(b) in
  let _3 = tc_out_int(b, buf_u64(b, base + 200)) in
  let _4 = tc_out_k_expires(b) in
  let _5 = tc_out_int(b, buf_u64(b, base + 216)) in
  let _6 = tc_out_k_owner(b) in
  let _7 = tc_out_jstr(b, base + 128, 63) in
  let _8 = tc_out_k_pid(b) in
  let _9 = tc_out_int(b, buf_u64(b, base + 192)) in
  let _a = tc_out_k_renewed(b) in
  let _b = tc_out_int(b, buf_u64(b, base + 208)) in
  let _c = tc_out_k_ttl(b) in
  let _d = tc_out_int(b, buf_u64(b, base + 224)) in
  tc_out_b(b, 125);

/// Step function emitting active lease entries into output buffer.
fn tc_emit_leases_step(em:int, i:int, b:int) -> int =
  let base = 8192 + i * 256 in
  buf_u64(b, base + 232) == 0 ? em :
  (let _cm = em > 0 ? tc_out_b(b, 44) : b in
   let _en = tc_emit_lease_entry(b, i) in
   em + 1);

/// Atomically save active leases to <spool>/leases.json (0600 temp + fsync + rename).
effect(getpid, openat, write, fsync, close, rename) fn tc_save_leases(b:int) -> int =
  let _s = tc_sort_leases(b) in
  let _z = buf_set_u64(b, 2216, 0) in
  let _o = tc_out_b(b, 123) in
  let cnt = buf_u64(b, 2208) in
  let _em = iterate(tc_emit_leases_step, cnt, 0, b) in
  let _c1 = tc_out_b(b, 125) in
  let _c2 = tc_out_b(b, 10) in
  let out_n = buf_u64(b, 2216) in
  let _tp = tc_build_tmp_path(b) in
  let _sp = tc_build_state_path(b) in
  let fd = sys_openat(0 - 100, b + 1536, 131649, 384) in
  fd < 0 ? 1 :
  (let _w = sys_write(fd, b + 98304, out_n) in
   let _fs = sys_fsync(fd) in
   let _c = sys_close(fd) in
   let _rn = sys_rename(b + 1536, b + 1280) in
   let _rst = buf_set_u64(b, 2216, 0) in
   0);

/// Step function reclaiming one lease slot if expired or owner PID dead.
effect(openat, close) fn tc_reclaim_step(b:int, i:int, now:int) -> int =
  let base = 8192 + i * 256 in
  buf_u64(b, base + 232) == 0 ? b :
  (buf_u64(b, base + 216) <= now ?
     (let _d = buf_set_u64(b, base + 232, 0) in
      let _u = buf_set_u64(b, 2232, buf_u64(b, 2232) + 1) in b) :
     (tc_pid_alive(b, buf_u64(b, base + 192)) == 0 ?
        (let _d = buf_set_u64(b, base + 232, 0) in
         let _u = buf_set_u64(b, 2240, buf_u64(b, 2240) + 1) in b) : b));

/// Reclaim expired and dead-PID leases in memory.
effect(openat, close) fn tc_reclaim_stale(b:int, now:int) -> int =
  let _r1 = buf_set_u64(b, 2232, 0) in
  let _r2 = buf_set_u64(b, 2240, 0) in
  let cnt = buf_u64(b, 2208) in
  iterate(tc_reclaim_step, cnt, b, now);

/// Ensure spool exists (0700) and acquire exclusive flock on .lease.lock.
effect(mkdirat, openat, flock) fn tc_lock_spool(b:int) -> int =
  let _mk = sys_mkdirat(0 - 100, b + 256, 448) in
  let _lp = tc_build_lock_path(b) in
  let fd = sys_openat(0 - 100, b + 1280, 131138, 384) in
  fd < 0 ? (0 - 1) : (let _fl = sys_flock(fd, 2) in fd);

/// Release flock and close lock file descriptor.
effect(flock, close) fn tc_unlock_spool(fd:int) -> int =
  fd < 0 ? 0 : (let _u = sys_flock(fd, 8) in sys_close(fd));

/// Step function finding an active lease slot matching b+k_off.
fn tc_find_lease_step(s:int, i:int, b:int, k_off:int) -> int =
  s > 0 ? s :
  (let base = 8192 + i * 256 in
   (buf_u64(b, base + 232) == 1 && tc_streq(b, base, k_off, 127) == 1) ? (i + 1) : 0);

/// Find active lease slot index matching key at b+k_off; return -1 if absent.
fn tc_find_lease(b:int, k_off:int) -> int =
  let res = iterate(tc_find_lease_step, buf_u64(b, 2208), 0, b, k_off) in
  res > 0 ? (res - 1) : (0 - 1);

/// Emit JSON error line {"error":"<msg>","ok":false}\n and return 1.
effect(write) fn tc_emit_err(b:int, msg_off:int) -> int =
  let _z = buf_set_u64(b, 2216, 0) in
  let _1 = tc_out_err_pre(b) in
  let _2 = tc_out_jstr(b, msg_off, 127) in
  let _3 = tc_out_err_suf(b) in
  let _fl = tc_flush_out(b) in
  1;

/// Step function emitting one element of req_keys JSON array.
fn tc_out_req_step(em:int, i:int, b:int) -> int =
  let _cm = em > 0 ? tc_out_b(b, 44) : b in
  let _s = tc_out_jstr(b, 4096 + i * 128, 127) in
  em + 1;

/// Append JSON array of req_keys table to output buffer.
fn tc_out_req_keys_arr(b:int) -> int =
  let _o = tc_out_b(b, 91) in
  let _lp = iterate(tc_out_req_step, buf_u64(b, 2200), 0, b) in
  tc_out_b(b, 93);

/// Inner step checking conflict between req key ri and lease slot li.
fn tc_conflict_inner(cc:int, li:int, b:int, ri:int) -> int =
  let base = 8192 + li * 256 in
  buf_u64(b, base + 232) == 0 ? cc :
  (tc_streq(b, base + 128, 1024, 63) == 1 ? cc :
   (tc_keys_conflict(b, 4096 + ri * 128, base) == 1 ? (cc + 1) : cc));

/// Outer step checking conflicts for req key ri across all lease slots.
fn tc_conflict_outer(cc:int, ri:int, b:int, lcnt:int) -> int =
  iterate(tc_conflict_inner, lcnt, cc, b, ri);

/// Step function inserting or updating lease for req key ri (reads ttl from b+2176).
fn tc_insert_claim_step(b:int, ri:int, opid:int, now:int, exp:int) -> int =
  let ttl = buf_u64(b, 2176) in
  let k_off = 4096 + ri * 128 in
  let existing = tc_find_lease(b, k_off) in
  let slot = existing >= 0 ? existing : buf_u64(b, 2208) in
  let _inc = existing >= 0 ? 0 : buf_set_u64(b, 2208, slot + 1) in
  let base = 8192 + slot * 256 in
  let _z = tc_zero(b, base, 256) in
  let _ck = tc_copy(b, k_off, base, tc_slen(b, k_off, 127)) in
  let _co = tc_copy(b, 1024, base + 128, tc_slen(b, 1024, 63)) in
  let _p = buf_set_u64(b, base + 192, opid) in
  let _ca = buf_set_u64(b, base + 200, now) in
  let _ra = buf_set_u64(b, base + 208, now) in
  let _ea = buf_set_u64(b, base + 216, exp) in
  let _tt = buf_set_u64(b, base + 224, ttl) in
  let _ac = buf_set_u64(b, base + 232, 1) in
  b;

/// Execute `claim` subcommand; returns exit code 0 or 1.
effect(clock_gettime, getpid, mkdirat, openat, flock, read, write, fsync, close, rename) fn tc_cmd_claim(b:int) -> int =
  let ttl = buf_u64(b, 2176) in
  let req_n = buf_u64(b, 2200) in
  tc_slen(b, 1024, 63) == 0 ? (let _e = tc_set_err_empty_owner(b) in tc_emit_err(b, 2560)) :
  (ttl <= 0 ? (let _e = tc_set_err_ttl(b) in tc_emit_err(b, 2560)) :
  (req_n <= 0 ? (let _e = tc_set_err_invalid_key(b) in tc_emit_err(b, 2560)) :
  (let _srt = tc_sort_req_keys(b) in
   let now = tc_now_sec(b) in
   let opid = buf_u64(b, 2224) == 1 ? buf_u64(b, 2184) : 0 in
   let lfd = tc_lock_spool(b) in
   lfd < 0 ? 1 :
   (let _ld = tc_load_leases(b) in
    let _rc = tc_reclaim_stale(b, now) in
    let lcnt = buf_u64(b, 2208) in
    let conflicts = iterate(tc_conflict_outer, req_n, 0, b, lcnt) in
    conflicts > 0 ?
      (let _sv = (buf_u64(b, 2232) + buf_u64(b, 2240)) > 0 ? tc_save_leases(b) : 0 in
       let _ul = tc_unlock_spool(lfd) in
       let _e = tc_set_err_conflict(b) in
       tc_emit_err(b, 2560)) :
      (let exp = now + ttl in
       let _ins = iterate(tc_insert_claim_step, req_n, b, opid, now, exp) in
       let _sv = tc_save_leases(b) in
       let _ul = tc_unlock_spool(lfd) in
       let _z0 = buf_set_u64(b, 2216, 0) in
       let _1 = tc_out_claim_pre(b) in
       let _2 = tc_out_req_keys_arr(b) in
       let _3 = tc_out_k_expires(b) in
       let _4 = tc_out_int(b, exp) in
       let _5 = tc_out_ok_owner_pre(b) in
       let _6 = tc_out_jstr(b, 1024, 63) in
       let _7 = tc_out_k_pid(b) in
       let _8 = tc_out_int(b, opid) in
       let _9 = tc_out_k_recl_dead(b) in
       let _a = tc_out_int(b, buf_u64(b, 2240)) in
       let _b = tc_out_k_recl_exp(b) in
       let _c = tc_out_int(b, buf_u64(b, 2232)) in
       let _d = tc_out_b(b, 125) in
       let _e = tc_out_b(b, 10) in
       let _fl = tc_flush_out(b) in
       0)))));

/// Step function gathering all keys owned by owner into req_keys.
fn tc_gather_owned_step(b:int, i:int) -> int =
  let base = 8192 + i * 256 in
  (buf_u64(b, base + 232) == 1 && tc_streq(b, base + 128, 1024, 63) == 1) ?
    (let rn = buf_u64(b, 2200) in
     rn >= 32 ? b :
     (let _cp = tc_copy(b, base, 4096 + rn * 128, 127) in
      let _u = buf_set_u64(b, 2200, rn + 1) in b)) : b;

/// Step function checking renew ownership for req key ri.
fn tc_renew_deny_step(d:int, ri:int, b:int) -> int =
  d != 0 ? d :
  (let slot = tc_find_lease(b, 4096 + ri * 128) in
   slot < 0 ? 1 : (tc_streq(b, 8192 + slot * 256 + 128, 1024, 63) == 1 ? 0 : 1));

/// Step function updating renewed lease slot for req key ri.
fn tc_renew_update_step(b:int, ri:int, now:int, exp:int, ttl:int) -> int =
  let slot = tc_find_lease(b, 4096 + ri * 128) in
  let base = 8192 + slot * 256 in
  let _ra = buf_set_u64(b, base + 208, now) in
  let _ea = buf_set_u64(b, base + 216, exp) in
  let _tt = buf_set_u64(b, base + 224, ttl) in
  let _pd = buf_u64(b, 2224) == 1 ? buf_set_u64(b, base + 192, buf_u64(b, 2184)) : 0 in
  b;

/// Execute `renew` subcommand; returns exit code 0 or 1.
effect(clock_gettime, mkdirat, openat, flock, read, write, fsync, close, rename) fn tc_cmd_renew(b:int) -> int =
  let ttl = buf_u64(b, 2176) in
  ttl <= 0 ? (let _e = tc_set_err_ttl(b) in tc_emit_err(b, 2560)) :
  (let now = tc_now_sec(b) in
   let lfd = tc_lock_spool(b) in
   lfd < 0 ? 1 :
   (let _ld = tc_load_leases(b) in
    let _rc = tc_reclaim_stale(b, now) in
    let _g = buf_u64(b, 2200) > 0 ? b : iterate(tc_gather_owned_step, buf_u64(b, 2208), b) in
    let rn = buf_u64(b, 2200) in
    rn == 0 ?
      (let _ul = tc_unlock_spool(lfd) in
       let _e = tc_set_err_renew_missing(b) in
       tc_emit_err(b, 2560)) :
      (let _srt = tc_sort_req_keys(b) in
       let denied = iterate(tc_renew_deny_step, rn, 0, b) in
       denied != 0 ?
         (let _ul = tc_unlock_spool(lfd) in
          let _e = tc_set_err_renew_denied(b) in
          tc_emit_err(b, 2560)) :
         (let exp = now + ttl in
          let _up = iterate(tc_renew_update_step, rn, b, now, exp, ttl) in
          let _sv = tc_save_leases(b) in
          let _ul = tc_unlock_spool(lfd) in
          let _z0 = buf_set_u64(b, 2216, 0) in
          let _1 = tc_out_renew_pre(b) in
          let _2 = tc_out_int(b, exp) in
          let _3 = tc_out_ok_owner_pre(b) in
          let _4 = tc_out_jstr(b, 1024, 63) in
          let _5 = tc_out_k_renewed_arr(b) in
          let _6 = tc_out_req_keys_arr(b) in
          let _7 = tc_out_b(b, 125) in
          let _8 = tc_out_b(b, 10) in
          let _fl = tc_flush_out(b) in
          0))));

/// Step function checking release ownership for req key ri.
fn tc_rel_deny_step(d:int, ri:int, b:int) -> int =
  d != 0 ? d :
  (let slot = tc_find_lease(b, 4096 + ri * 128) in
   slot < 0 ? 0 : (tc_streq(b, 8192 + slot * 256 + 128, 1024, 63) == 1 ? 0 : 1));

/// Step function deleting active lease slot for req key ri.
fn tc_rel_del_step(b:int, ri:int) -> int =
  let slot = tc_find_lease(b, 4096 + ri * 128) in
  let _d = slot < 0 ? 0 : buf_set_u64(b, 8192 + slot * 256 + 232, 0) in
  b;

/// Execute `release` subcommand; returns exit code 0 or 1.
effect(clock_gettime, mkdirat, openat, flock, read, write, fsync, close, rename) fn tc_cmd_release(b:int) -> int =
  let now = tc_now_sec(b) in
  let lfd = tc_lock_spool(b) in
  lfd < 0 ? 1 :
  (let _ld = tc_load_leases(b) in
   let _rc = tc_reclaim_stale(b, now) in
   let _g = buf_u64(b, 2192) == 0 ? b :
     (let _zr = buf_set_u64(b, 2200, 0) in iterate(tc_gather_owned_step, buf_u64(b, 2208), b)) in
   let _srt = tc_sort_req_keys(b) in
   let rn = buf_u64(b, 2200) in
   let denied = iterate(tc_rel_deny_step, rn, 0, b) in
   denied != 0 ?
     (let _ul = tc_unlock_spool(lfd) in
      let _e = tc_set_err_release_denied(b) in
      tc_emit_err(b, 2560)) :
     (let _del = iterate(tc_rel_del_step, rn, b) in
      let _sv = tc_save_leases(b) in
      let _ul = tc_unlock_spool(lfd) in
      let _z0 = buf_set_u64(b, 2216, 0) in
      let _1 = tc_out_rel_pre(b) in
      let _2 = tc_out_jstr(b, 1024, 63) in
      let _3 = tc_out_k_released_arr(b) in
      let _4 = tc_out_req_keys_arr(b) in
      let _5 = tc_out_b(b, 125) in
      let _6 = tc_out_b(b, 10) in
      let _fl = tc_flush_out(b) in
      0));

/// Step function counting active leases.
fn tc_count_active_step(c:int, i:int, b:int) -> int =
  buf_u64(b, 8192 + i * 256 + 232) == 1 ? (c + 1) : c;

/// Execute `status` subcommand; returns exit code 0.
effect(clock_gettime, mkdirat, openat, flock, read, write, close) fn tc_cmd_status(b:int) -> int =
  let now = tc_now_sec(b) in
  let lfd = tc_lock_spool(b) in
  lfd < 0 ? 1 :
  (let _ld = tc_load_leases(b) in
   let _s = tc_sort_leases(b) in
   let lcnt = buf_u64(b, 2208) in
   let _rc = tc_reclaim_stale(b, now) in
   let stale = buf_u64(b, 2232) + buf_u64(b, 2240) in
   let active_cnt = iterate(tc_count_active_step, lcnt, 0, b) in
   let _ul = tc_unlock_spool(lfd) in
   let _z0 = buf_set_u64(b, 2216, 0) in
   let _1 = tc_out_status_pre(b) in
   let _2 = tc_out_int(b, active_cnt) in
   let _3 = tc_out_k_leases_obj(b) in
   let _em = iterate(tc_emit_leases_step, lcnt, 0, b) in
   let _4 = tc_out_b(b, 125) in
   let _5 = tc_out_k_ok_stale(b) in
   let _6 = tc_out_int(b, stale) in
   let _7 = tc_out_b(b, 125) in
   let _8 = tc_out_b(b, 10) in
   let _fl = tc_flush_out(b) in
   0);

/// Execute `expire` subcommand; returns exit code 0.
effect(clock_gettime, mkdirat, openat, flock, read, write, fsync, close, rename) fn tc_cmd_expire(b:int) -> int =
  let now = tc_now_sec(b) in
  let lfd = tc_lock_spool(b) in
  lfd < 0 ? 1 :
  (let _ld = tc_load_leases(b) in
   let _rc = tc_reclaim_stale(b, now) in
   let active_cnt = iterate(tc_count_active_step, buf_u64(b, 2208), 0, b) in
   let _sv = tc_save_leases(b) in
   let _ul = tc_unlock_spool(lfd) in
   let _z0 = buf_set_u64(b, 2216, 0) in
   let _1 = tc_out_status_pre(b) in
   let _2 = tc_out_int(b, active_cnt) in
   let _3 = tc_out_k_dead_cnt(b) in
   let _4 = tc_out_int(b, buf_u64(b, 2240)) in
   let _5 = tc_out_k_exp_cnt(b) in
   let _6 = tc_out_int(b, buf_u64(b, 2232)) in
   let _7 = tc_out_k_ok_true_end(b) in
   let _fl = tc_flush_out(b) in
   0);

/// Execute `selftest` subcommand verifying namespace, traversal, and path-prefix rules.
effect(write) fn tc_cmd_selftest(b:int) -> int =
  let _k1 = tc_set_st_bad_ns(b) in
  let t1 = tc_norm_key(b, 1792, 2560) == 1 ? 1 : 0 in
  let _k2 = tc_set_st_trav(b) in
  let t2 = tc_norm_key(b, 1792, 2560) == 1 ? 1 : 0 in
  let _k3 = tc_set_st_child(b) in
  let _k4 = tc_set_st_parent(b) in
  let t3 = tc_keys_conflict(b, 1792, 2560) == 1 ? 1 : 0 in
  let ok = (t1 == 1 && t2 == 1 && t3 == 1) ? 1 : 0 in
  let _z = buf_set_u64(b, 2216, 0) in
  let _o = ok == 1 ? tc_out_st_pass(b) : tc_out_st_fail(b) in
  let _fl = tc_flush_out(b) in
  ok == 1 ? 0 : 1;

/// Step function parsing CLI flags starting at argv index 2.
fn tc_parse_flags_step(s:int, off_i:int, b:int, argc:int) -> int =
  s >= 1000 ? s :
  ((s & 1) == 1 ? 0 :
   (let idx = 2 + off_i in
    tc_arg_eq_q(idx, 30521821903400237, 7) == 1 && idx + 1 < argc ?
      (let _c = tc_copy_argv(b, idx + 1, 256, 240) in 1) :
    (tc_arg_eq_q(idx, 32199672469597485, 7) == 1 && idx + 1 < argc ?
      (let _c = tc_copy_argv(b, idx + 1, 1024, 63) in 1) :
    (tc_arg_eq_q(idx, 521392565549, 5) == 1 && idx + 1 < argc ?
      (let _raw = tc_copy_argv(b, idx + 1, 1792, 127) in
       let rn = buf_u64(b, 2200) in
       rn >= 32 ? 1001 :
       (let bad = tc_norm_key(b, 1792, 4096 + rn * 128) in
        bad != 0 ? 1001 :
        (let _in = buf_set_u64(b, 2200, rn + 1) in 1))) :
    (tc_arg_eq_q(idx, 465810238765, 5) == 1 && idx + 1 < argc ?
      (let _t = buf_set_u64(b, 2176, tc_parse_arg_int(idx + 1)) in 1) :
    (tc_arg_eq_q(idx, 431265688877, 5) == 1 && idx + 1 < argc ?
      (let _p = buf_set_u64(b, 2184, tc_parse_arg_int(idx + 1)) in
       let _hp = buf_set_u64(b, 2224, 1) in 1) :
    (tc_arg_eq_q(idx, 465674775853, 5) == 1 ?
      (let _al = buf_set_u64(b, 2192, 1) in 0) : 0)))))));

/// Program entrypoint dispatching gs-task-claim subcommands via pure zero-libc syscalls.
effect(mmap, clock_gettime, getpid, mkdirat, openat, flock, read, write, fsync, close, rename) fn main() -> int =
  let b = sys_mmap_rw(524288) in
  let argc = cli_argc() in
  argc < 2 ? 2 :
  (let _ds = tc_set_default_spool(b) in
   let _dt = buf_set_u64(b, 2176, 900) in
   let _pf = iterate(tc_parse_flags_step, argc - 2, 0, b, argc) in
   _pf >= 1000 ? (let _e = tc_set_err_invalid_key(b) in tc_emit_err(b, 2560)) :
   (tc_arg_eq_q(1, 469919427683, 5) == 1 ? tc_cmd_claim(b) :
   (tc_arg_eq_q(1, 512802841970, 5) == 1 ? tc_cmd_renew(b) :
   (tc_arg_eq_q(1, 28555834798400882, 7) == 1 ? tc_cmd_release(b) :
   (tc_arg_eq_q(1, 126948300911731, 6) == 1 ? tc_cmd_status(b) :
   (tc_arg_eq_q(1, 111542069655653, 6) == 1 ? tc_cmd_expire(b) :
   (tc_arg_eq_q(1, 8391162081330357619, 8) == 1 ? tc_cmd_selftest(b) : 2)))))));
