// Standalone Pure-GS Zero-Libc TFTP (RFC 1350 + RFC 2347/2348/2349 OACK) Guard
// Subsystem: selfhost-pure-gs/integrations/tftp-rfc1350-pure-gs/tftp_rfc1350_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed, does not touch std/.
// Strict single-use linear s:ints discipline via __l_* CPS helpers, NO recursion,
// NO nested iterate(...), and NO signed i32 shifts involving bit 31.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn ascii_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn rd_u16be(s:ints, p:int) -> int = ((r(s, p) & 255) << 8) | (r(s, p + 1) & 255);

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..2047     packet bytes (one byte per i32 slot; max DATA = 4 + 1468 = 1472 B)
//   7000..7017  parser state:
//     7000 = err (0=OK)
//     7001 = pos
//     7002 = len
//     7003 = opcode
//     7004 = blksize (default 512, valid 8..1468)
//     7005 = ro_mode (1=reject WRQ)
//     7006 = block_num
//     7007 = err_code
//     7008 = seen_opts bitmask (1=blksize, 2=timeout, 4=tsize)
//     7009 = str_off
//     7010 = str_len
//     7011 = found_nul
//     7012 = opt_k_off
//     7013 = opt_k_len
//     7014 = num_val
//     7015 = num_ok (1=valid)
//     7016 = scan_bad (1=unsafe byte/traversal)
//     7017 = tmp_cnt
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = op_ok (1)
//     7941 = sec_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x54465450 ("TFTP" = 1413895248)
//     7944..7985 = checks 1..42
//
// Error codes:
//   1  = truncated packet
//   2  = invalid opcode (allowlist 1..6)
//   3  = WRQ rejected in read-only mode
//   4  = missing NUL terminator
//   5  = unsafe or empty filename
//   6  = invalid mode (allowlist octet / netascii)
//   7  = DATA payload > negotiated blksize
//   8  = ACK length != 4
//   9  = invalid ERROR code (0..7) or non-ASCII message
//  10  = unknown or duplicate option
//  11  = invalid option value / out-of-range
//  12  = trailing bytes / incomplete option pair
// ---------------------------------------------------------------------------

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn chk_err(s:ints, id:int, expected:int) -> ints =
  rec(s, id, r(s, 7000) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Read NUL-terminated string starting at 7001 (flat iterate, cap 64 bytes)
// Sets 7009 = off, 7010 = len, 7011 = found_nul, advances 7001 past NUL
// ---------------------------------------------------------------------------
fn nul_scan_step(s:ints, i:int, start:int) -> ints =
  (r(s, 7011) != 0) ? s :
  let p = start + i in
  (p >= r(s, 7002)) ? s :
  (((r(s, p) & 255) == 0) ?
    w(w(w(s, 7011, 1), 7010, i), 7001, p + 1) : s);

fn __l_after_nul(s:ints) -> ints =
  (r(s, 7011) == 0) ? w(s, 7000, 4) : s;

fn read_cstr(s:ints) -> ints =
  let start = r(s, 7001) in
  let s0 = w(w(w(s, 7009, start), 7010, 0), 7011, 0) in
  __l_after_nul(iterate(nul_scan_step, 64, s0, start));

// ---------------------------------------------------------------------------
// Filename security check: non-empty, no leading '/', no '\', no control bytes
// (<32 or >=127), no ".." path segment ("..", "../...", ".../..", ".../../...")
// ---------------------------------------------------------------------------
fn fname_scan_step(s:ints, i:int, off:int) -> ints =
  (r(s, 7016) != 0) ? s :
  let slen = r(s, 7010) in
  (i >= slen) ? s :
  let c = r(s, off + i) & 255 in
  // forbid control bytes (<32 or >=127) and backslash (92)
  ((c < 32 || c >= 127 || c == 92) ? w(s, 7016, 1) :
  // forbid ".." as a full path segment
  ((c == 46 && i + 1 < slen && (r(s, off + i + 1) & 255) == 46) ?
    (let prev_ok = (i == 0 || (r(s, off + i - 1) & 255) == 47) ? 1 : 0 in
     let next_ok = (i + 2 == slen || (r(s, off + i + 2) & 255) == 47) ? 1 : 0 in
     (prev_ok != 0 && next_ok != 0) ? w(s, 7016, 1) : s) : s));

fn __l_check_fname_res(s:ints) -> ints =
  (r(s, 7016) != 0) ? w(s, 7000, 5) : s;

fn check_filename(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  let off = r(s, 7009) in
  let slen = r(s, 7010) in
  (slen == 0 || (r(s, off) & 255) == 47) ? w(s, 7000, 5) :
  __l_check_fname_res(iterate(fname_scan_step, slen, w(s, 7016, 0), off));

// ---------------------------------------------------------------------------
// Exact case-insensitive ASCII comparisons for mode & option names
// ---------------------------------------------------------------------------
fn is_octet(s:ints, off:int, slen:int) -> int =
  (slen == 5 &&
   ascii_lower(r(s, off) & 255) == 111 &&
   ascii_lower(r(s, off + 1) & 255) == 99 &&
   ascii_lower(r(s, off + 2) & 255) == 116 &&
   ascii_lower(r(s, off + 3) & 255) == 101 &&
   ascii_lower(r(s, off + 4) & 255) == 116) ? 1 : 0;

fn is_netascii(s:ints, off:int, slen:int) -> int =
  (slen == 8 &&
   ascii_lower(r(s, off) & 255) == 110 &&
   ascii_lower(r(s, off + 1) & 255) == 101 &&
   ascii_lower(r(s, off + 2) & 255) == 116 &&
   ascii_lower(r(s, off + 3) & 255) == 97 &&
   ascii_lower(r(s, off + 4) & 255) == 115 &&
   ascii_lower(r(s, off + 5) & 255) == 99 &&
   ascii_lower(r(s, off + 6) & 255) == 105 &&
   ascii_lower(r(s, off + 7) & 255) == 105) ? 1 : 0;

fn is_opt_blksize(s:ints, off:int, slen:int) -> int =
  (slen == 7 &&
   ascii_lower(r(s, off) & 255) == 98 &&
   ascii_lower(r(s, off + 1) & 255) == 108 &&
   ascii_lower(r(s, off + 2) & 255) == 107 &&
   ascii_lower(r(s, off + 3) & 255) == 115 &&
   ascii_lower(r(s, off + 4) & 255) == 105 &&
   ascii_lower(r(s, off + 5) & 255) == 122 &&
   ascii_lower(r(s, off + 6) & 255) == 101) ? 1 : 0;

fn is_opt_timeout(s:ints, off:int, slen:int) -> int =
  (slen == 7 &&
   ascii_lower(r(s, off) & 255) == 116 &&
   ascii_lower(r(s, off + 1) & 255) == 105 &&
   ascii_lower(r(s, off + 2) & 255) == 109 &&
   ascii_lower(r(s, off + 3) & 255) == 101 &&
   ascii_lower(r(s, off + 4) & 255) == 111 &&
   ascii_lower(r(s, off + 5) & 255) == 117 &&
   ascii_lower(r(s, off + 6) & 255) == 116) ? 1 : 0;

fn is_opt_tsize(s:ints, off:int, slen:int) -> int =
  (slen == 5 &&
   ascii_lower(r(s, off) & 255) == 116 &&
   ascii_lower(r(s, off + 1) & 255) == 115 &&
   ascii_lower(r(s, off + 2) & 255) == 105 &&
   ascii_lower(r(s, off + 3) & 255) == 122 &&
   ascii_lower(r(s, off + 4) & 255) == 101) ? 1 : 0;

fn check_mode(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  let off = r(s, 7009) in
  let slen = r(s, 7010) in
  (is_octet(s, off, slen) != 0 || is_netascii(s, off, slen) != 0) ? s : w(s, 7000, 6);

// ---------------------------------------------------------------------------
// Parse non-negative canonical decimal integer (flat iterate)
// Sets 7014 = value, 7015 = ok (1/0)
// ---------------------------------------------------------------------------
fn dec_step(s:ints, i:int, off:int) -> ints =
  (r(s, 7015) == 0) ? s :
  let c = r(s, off + i) & 255 in
  (c < 48 || c > 57) ? w(s, 7015, 0) :
  let val = r(s, 7014) in
  (val > 99999999) ? w(s, 7015, 0) :
  w(s, 7014, val * 10 + (c - 48));

fn parse_dec_cstr(s:ints) -> ints =
  let off = r(s, 7009) in
  let slen = r(s, 7010) in
  (slen == 0 || slen > 9) ? w(s, 7015, 0) :
  ((slen > 1 && (r(s, off) & 255) == 48) ? w(s, 7015, 0) : // reject leading zero
  iterate(dec_step, slen, w(w(s, 7014, 0), 7015, 1), off));

// ---------------------------------------------------------------------------
// Flat sequential option pair parser (up to 4 options, zero nested iterate)
// ---------------------------------------------------------------------------
fn __l_apply_opt(s:ints, k_off:int, k_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7015) == 0) ? w(s, 7000, 11) :
  let v = r(s, 7014) in
  let seen = r(s, 7008) in
  (is_opt_blksize(s, k_off, k_len) != 0) ?
    ((seen & 1) != 0 ? w(s, 7000, 10) :
     ((v < 8 || v > 1468) ? w(s, 7000, 11) :
      w(w(s, 7008, seen | 1), 7004, v))) :
  ((is_opt_timeout(s, k_off, k_len) != 0) ?
    ((seen & 2) != 0 ? w(s, 7000, 10) :
     ((v < 1 || v > 255) ? w(s, 7000, 11) :
      w(s, 7008, seen | 2))) :
  ((is_opt_tsize(s, k_off, k_len) != 0) ?
    ((seen & 4) != 0 ? w(s, 7000, 10) :
     ((v < 0) ? w(s, 7000, 11) :
      w(s, 7008, seen | 4))) :
  w(s, 7000, 10)));

fn __l_opt_after_val(s:ints, k_off:int, k_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  __l_apply_opt(parse_dec_cstr(s), k_off, k_len);

fn __l_opt_after_key(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  let k_off = r(s, 7009) in
  let k_len = r(s, 7010) in
  (r(s, 7001) >= r(s, 7002)) ? w(s, 7000, 12) :
  __l_opt_after_val(read_cstr(s), k_off, k_len);

fn parse_one_opt(s:ints) -> ints =
  (r(s, 7000) != 0 || r(s, 7001) >= r(s, 7002)) ? s :
  __l_opt_after_key(read_cstr(s));

fn parse_opts_4(s:ints) -> ints =
  let s1 = parse_one_opt(parse_one_opt(parse_one_opt(parse_one_opt(s)))) in
  (r(s1, 7000) != 0) ? s1 :
  ((r(s1, 7001) != r(s1, 7002)) ? w(s1, 7000, 12) : s1);

// ---------------------------------------------------------------------------
// ERROR message ASCII check (flat iterate)
// ---------------------------------------------------------------------------
fn ascii_msg_step(s:ints, i:int, off:int) -> ints =
  (r(s, 7016) != 0) ? s :
  let c = r(s, off + i) & 255 in
  (c < 32 || c >= 127) ? w(s, 7016, 1) : s;

fn __l_check_err_msg(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7016) != 0) ? w(s, 7000, 9) :
  ((r(s, 7001) != r(s, 7002)) ? w(s, 7000, 12) : s);

fn __l_parse_error_after_cstr(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  let off = r(s, 7009) in
  let slen = r(s, 7010) in
  __l_check_err_msg(iterate(ascii_msg_step, slen, w(s, 7016, 0), off));

// ---------------------------------------------------------------------------
// Top-level TFTP packet validator
// ---------------------------------------------------------------------------
fn __l_parse_rq(s:ints, op:int) -> ints =
  (op == 2 && r(s, 7005) != 0) ? w(s, 7000, 3) :
  let s1 = check_filename(read_cstr(w(s, 7001, 2))) in
  let s2 = (r(s1, 7000) != 0) ? s1 : check_mode(read_cstr(s1)) in
  parse_opts_4(s2);

fn __l_parse_data(s:ints) -> ints =
  let plen = r(s, 7002) in
  (plen < 4) ? w(s, 7000, 1) :
  let dlen = plen - 4 in
  (dlen > r(s, 7004)) ? w(s, 7000, 7) :
  w(s, 7006, rd_u16be(s, 2));

fn __l_parse_ack(s:ints) -> ints =
  (r(s, 7002) != 4) ? w(s, 7000, 8) :
  w(s, 7006, rd_u16be(s, 2));

fn __l_parse_error(s:ints) -> ints =
  (r(s, 7002) < 5) ? w(s, 7000, 1) :
  let ec = rd_u16be(s, 2) in
  (ec > 7) ? w(s, 7000, 9) :
  __l_parse_error_after_cstr(read_cstr(w(w(s, 7007, ec), 7001, 4)));

fn __l_parse_oack(s:ints) -> ints =
  parse_opts_4(w(s, 7001, 2));

fn parse_tftp(s:ints, pkt_len:int, blksize:int, ro_mode:int) -> ints =
  let s0 = w(w(w(w(w(w(w(s,
    7000, 0), 7001, 0), 7002, pkt_len), 7004, blksize),
    7005, ro_mode), 7008, 0), 7016, 0) in
  (pkt_len < 2) ? w(s0, 7000, 1) :
  let op = rd_u16be(s0, 0) in
  let s1 = w(s0, 7003, op) in
  (op == 1 || op == 2) ? __l_parse_rq(s1, op) :
  ((op == 3) ? __l_parse_data(s1) :
  ((op == 4) ? __l_parse_ack(s1) :
  ((op == 5) ? __l_parse_error(s1) :
  ((op == 6) ? __l_parse_oack(s1) :
  w(s1, 7000, 2)))));

// ---------------------------------------------------------------------------
// Fixture builders (compact byte writers)
// ---------------------------------------------------------------------------
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b), p + 2, c), p + 3, d);

fn wr_op(s:ints, op:int) -> ints = w(w(s, 0, 0), 1, op);

fn wr_octet(s:ints, p:int) -> ints =
  // "octet\0" (6 bytes)
  w(w(w4(s, p, 111, 99, 116, 101), p + 4, 116), p + 5, 0);

fn wr_NETASCII(s:ints, p:int) -> ints =
  // "NETASCII\0" (9 bytes)
  w(w4(w4(s, p, 78, 69, 84, 65), p + 4, 83, 67, 73, 73), p + 8, 0);

fn wr_boot(s:ints, p:int) -> ints =
  // "boot.bin\0" (9 bytes)
  w(w4(w4(s, p, 98, 111, 111, 116), p + 4, 46, 98, 105, 110), p + 8, 0);

fn wr_blksize_k(s:ints, p:int) -> ints =
  // "blksize\0" (8 bytes)
  w4(w4(s, p, 98, 108, 107, 115), p + 4, 105, 122, 101, 0);

fn wr_timeout_k(s:ints, p:int) -> ints =
  // "timeout\0" (8 bytes)
  w4(w4(s, p, 116, 105, 109, 101), p + 4, 111, 117, 116, 0);

fn wr_tsize_k(s:ints, p:int) -> ints =
  // "tsize\0" (6 bytes)
  w(w(w4(s, p, 116, 115, 105, 122), p + 4, 101), p + 5, 0);

fn fx_rrq_boot_octet(s:ints) -> ints = wr_octet(wr_boot(wr_op(s, 1), 2), 11); // len 17
fn fx_rrq_boot_netascii(s:ints) -> ints = wr_NETASCII(wr_boot(wr_op(s, 1), 2), 11); // len 20
fn fx_wrq_boot_octet(s:ints) -> ints = wr_octet(wr_boot(wr_op(s, 2), 2), 11); // len 17

// ---------------------------------------------------------------------------
// Tests 1..10: Opcodes, mode allowlist, read-only policy
// ---------------------------------------------------------------------------
fn tests_1_10(s:ints) -> ints =
  let s1  = chk_err(parse_tftp(fx_rrq_boot_octet(s), 17, 512, 0), 1, 0) in
  let s2  = chk_err(parse_tftp(fx_rrq_boot_netascii(s1), 20, 512, 0), 2, 0) in
  let s3  = chk_err(parse_tftp(fx_wrq_boot_octet(s2), 17, 512, 0), 3, 0) in
  let s4  = chk_err(parse_tftp(fx_wrq_boot_octet(s3), 17, 512, 1), 4, 3) in                 // WRQ RO
  let s5  = chk_err(parse_tftp(w(s4, 0, 0), 1, 512, 0), 5, 1) in                            // len < 2
  let s6  = chk_err(parse_tftp(wr_op(s5, 0), 4, 512, 0), 6, 2) in                           // op 0
  let s7  = chk_err(parse_tftp(wr_op(s6, 7), 4, 512, 0), 7, 2) in                           // op 7
  // 8: mode "mail\0" (op=1, "a\0", "mail\0" => 2+2+5=9)
  let s8a = w(w4(w4(wr_op(s7, 1), 2, 97, 0, 109, 97), 6, 105, 108, 0, 0), 8, 0) in
  let s8  = chk_err(parse_tftp(s8a, 9, 512, 0), 8, 6) in
  // 9: mode "binary\0" (2+2+7=11)
  let s9a = w(w(w(w4(w4(wr_op(s8, 1), 2, 97, 0, 98, 105), 6, 110, 97, 114, 121), 10, 0), 11, 0), 12, 0) in
  let s9  = chk_err(parse_tftp(s9a, 11, 512, 0), 9, 6) in
  // 10: empty mode "\0" (2+2+1=5)
  chk_err(parse_tftp(w(w4(wr_op(s9, 1), 2, 97, 0, 0, 0), 4, 0), 5, 512, 0), 10, 6);

// ---------------------------------------------------------------------------
// Tests 11..20: Filename path traversal, control bytes, NUL terminators
// ---------------------------------------------------------------------------
fn tests_11_20(s:ints) -> ints =
  // 11: empty filename ""
  let s11 = chk_err(parse_tftp(wr_octet(w(wr_op(s, 1), 2, 0), 3), 9, 512, 0), 11, 5) in
  // 12: leading "/" ("/a\0")
  let s12 = chk_err(parse_tftp(wr_octet(w(w(w(wr_op(s11, 1), 2, 47), 3, 97), 4, 0), 5), 11, 512, 0), 12, 5) in
  // 13: backslash ("a\\b\0")
  let s13 = chk_err(parse_tftp(wr_octet(w4(wr_op(s12, 1), 2, 97, 92, 98, 0), 6), 12, 512, 0), 13, 5) in
  // 14: "../x\0"
  let s14 = chk_err(parse_tftp(wr_octet(w(w4(wr_op(s13, 1), 2, 46, 46, 47, 120), 6, 0), 7), 13, 512, 0), 14, 5) in
  // 15: "a/../b\0"
  let s15 = chk_err(parse_tftp(wr_octet(w(w(w(w4(wr_op(s14, 1), 2, 97, 47, 46, 46), 6, 47), 7, 98), 8, 0), 9), 15, 512, 0), 15, 5) in
  // 16: exact "..\0"
  let s16 = chk_err(parse_tftp(wr_octet(w(w(w(wr_op(s15, 1), 2, 46), 3, 46), 4, 0), 5), 11, 512, 0), 16, 5) in
  // 17: control byte 0x01 in filename
  let s17 = chk_err(parse_tftp(wr_octet(w(w(w(wr_op(s16, 1), 2, 97), 3, 1), 4, 0), 5), 11, 512, 0), 17, 5) in
  // 18: DEL 0x7f in filename
  let s18 = chk_err(parse_tftp(wr_octet(w(w(w(wr_op(s17, 1), 2, 97), 3, 127), 4, 0), 5), 11, 512, 0), 18, 5) in
  // 19: valid "a..b\0" (not a ".." path segment)
  let s19 = chk_err(parse_tftp(wr_octet(w(w4(wr_op(s18, 1), 2, 97, 46, 46, 98), 6, 0), 7), 13, 512, 0), 19, 0) in
  // 20: missing NUL on mode ("a\0octe")
  chk_err(parse_tftp(w4(w4(wr_op(s19, 1), 2, 97, 0, 111, 99), 6, 116, 101, 0, 0), 8, 512, 0), 20, 4);

// ---------------------------------------------------------------------------
// Tests 21..30: DATA, ACK, ERROR valid & invalid framing
// ---------------------------------------------------------------------------
fn tests_21_30(s:ints) -> ints =
  let s21 = chk_err(parse_tftp(w(w(wr_op(s, 3), 2, 0), 3, 1), 4, 512, 0), 21, 0) in        // DATA 0B
  let s22 = chk_err(parse_tftp(w(w(wr_op(s21, 3), 2, 0), 3, 1), 516, 512, 0), 22, 0) in     // DATA 512B
  let s23 = chk_err(parse_tftp(w(w(wr_op(s22, 3), 2, 0), 3, 1), 517, 512, 0), 23, 7) in     // DATA 513B > 512
  let s24 = chk_err(parse_tftp(w(w(wr_op(s23, 3), 2, 0), 3, 1), 1472, 1468, 0), 24, 0) in   // DATA 1468B
  let s25 = chk_err(parse_tftp(wr_op(s24, 3), 3, 512, 0), 25, 1) in                         // DATA len=3
  let s26 = chk_err(parse_tftp(w(w(wr_op(s25, 4), 2, 0), 3, 1), 4, 512, 0), 26, 0) in       // ACK len=4
  let s27 = chk_err(parse_tftp(wr_op(s26, 4), 3, 512, 0), 27, 8) in                         // ACK len=3
  let s28 = chk_err(parse_tftp(w4(wr_op(s27, 4), 2, 0, 1, 0, 0), 5, 512, 0), 28, 8) in      // ACK len=5
  // 29: ERROR code 0 "OK\0" (4+3=7)
  let s29 = chk_err(parse_tftp(w(w4(wr_op(s28, 5), 2, 0, 0, 79, 75), 6, 0), 7, 512, 0), 29, 0) in
  // 30: ERROR code 7 "NO\0" (4+3=7)
  chk_err(parse_tftp(w(w4(wr_op(s29, 5), 2, 0, 7, 78, 79), 6, 0), 7, 512, 0), 30, 0);

// ---------------------------------------------------------------------------
// Tests 31..42: ERROR negatives, OACK option bounds, duplicates, E2E RRQ
// ---------------------------------------------------------------------------
fn tests_31_42(s:ints) -> ints =
  // 31: ERROR code 8
  let s31 = chk_err(parse_tftp(w(w4(wr_op(s, 5), 2, 0, 8, 79, 75), 6, 0), 7, 512, 0), 31, 9) in
  // 32: ERROR missing NUL
  let s32 = chk_err(parse_tftp(w4(wr_op(s31, 5), 2, 0, 1, 79, 75), 6, 512, 0), 32, 4) in
  // 33: ERROR control byte 0x0a in msg
  let s33 = chk_err(parse_tftp(w(w4(wr_op(s32, 5), 2, 0, 1, 79, 10), 6, 0), 7, 512, 0), 33, 9) in
  // 34: OACK blksize=1468\0 (2+8+5=15)
  let s34 = chk_err(parse_tftp(w(w4(wr_blksize_k(wr_op(s33, 6), 2), 10, 49, 52, 54, 56), 14, 0), 15, 512, 0), 34, 0) in
  // 35: OACK blksize=7\0 (2+8+2=12) -> ERR 11
  let s35 = chk_err(parse_tftp(w(w(wr_blksize_k(wr_op(s34, 6), 2), 10, 55), 11, 0), 12, 512, 0), 35, 11) in
  // 36: OACK blksize=1469\0 (2+8+5=15) -> ERR 11
  let s36 = chk_err(parse_tftp(w(w4(wr_blksize_k(wr_op(s35, 6), 2), 10, 49, 52, 54, 57), 14, 0), 15, 512, 0), 36, 11) in
  // 37: OACK timeout=255\0 (2+8+4=14)
  let s37 = chk_err(parse_tftp(w4(wr_timeout_k(wr_op(s36, 6), 2), 10, 50, 53, 53, 0), 14, 512, 0), 37, 0) in
  // 38: OACK timeout=0\0 (2+8+2=12) -> ERR 11
  let s38 = chk_err(parse_tftp(w(w(wr_timeout_k(wr_op(s37, 6), 2), 10, 48), 11, 0), 12, 512, 0), 38, 11) in
  // 39: OACK timeout=256\0 (2+8+4=14) -> ERR 11
  let s39 = chk_err(parse_tftp(w4(wr_timeout_k(wr_op(s38, 6), 2), 10, 50, 53, 54, 0), 14, 512, 0), 39, 11) in
  // 40: OACK tsize=0\0 (2+6+2=10)
  let s40 = chk_err(parse_tftp(w(w(wr_tsize_k(wr_op(s39, 6), 2), 8, 48), 9, 0), 10, 512, 0), 40, 0) in
  // 41: duplicate blksize (2+8+4 + 8+4 = 26) -> ERR 10
  let s41a = w4(wr_blksize_k(w4(wr_blksize_k(wr_op(s40, 6), 2), 10, 53, 49, 50, 0), 14), 22, 53, 49, 50, 0) in
  let s41 = chk_err(parse_tftp(s41a, 26, 512, 0), 41, 10) in
  // 42: E2E RRQ boot.bin / octet + blksize=1468 + timeout=5 + tsize=0
  // 0..1 op=1, 2..10 boot.bin\0, 11..16 octet\0, 17..24 blksize\0, 25..29 1468\0,
  // 30..37 timeout\0, 38..39 5\0, 40..45 tsize\0, 46..47 0\0 (len=48)
  let s42a = w(w4(wr_blksize_k(fx_rrq_boot_octet(s41), 17), 25, 49, 52, 54, 56), 29, 0) in
  let s42b = w(w(wr_timeout_k(s42a, 30), 38, 53), 39, 0) in
  let s42c = w(w(wr_tsize_k(s42b, 40), 46, 48), 47, 0) in
  chk_err(parse_tftp(s42c, 48, 512, 1), 42, 0);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x54465450 = "TFTP" = 1413895248
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1413895248);

fn main(s:ints) -> ints =
  finalize(tests_31_42(tests_21_30(tests_11_20(tests_1_10(zero_range(s, 7936, 64))))));
