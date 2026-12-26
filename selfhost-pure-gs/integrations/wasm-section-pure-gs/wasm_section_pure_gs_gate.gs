// Pure-GS zero-libc WebAssembly v1 Binary Section Security Guard
// Strict linear s:ints, zero recursion, zero nested iterate, zero libc.
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, total, passed, failed, max_err_code=14, abi_ver=1, magic=0x5741534d "WASM", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b_at(s:ints, base:int, off:int) -> int = r(s, base + off);

fn sec_rank(id:int) -> int =
  (id == 12) ? 10 :
  (id == 10 ? 11 :
  (id == 11 ? 12 : id));

// Canonical unsigned LEB128 decoder (max 5 bytes, non-negative i32).
// Returns:
//   >= 0: decoded value
//   -5: truncated
//   -6: overlong non-canonical encoding
//   -7: overflow (> i32 max)
fn leb_val(s:ints, base:int, pos:int, end:int) -> int =
  (pos >= end) ? -5 :
  (b_at(s, base, pos) < 128 ? b_at(s, base, pos) :
  (pos + 1 >= end ? -5 :
  (b_at(s, base, pos + 1) < 128 ?
    (b_at(s, base, pos + 1) == 0 ? -6 :
     (b_at(s, base, pos) - 128) + b_at(s, base, pos + 1) * 128) :
  (pos + 2 >= end ? -5 :
  (b_at(s, base, pos + 2) < 128 ?
    (b_at(s, base, pos + 2) == 0 ? -6 :
     (b_at(s, base, pos) - 128) + (b_at(s, base, pos + 1) - 128) * 128 + b_at(s, base, pos + 2) * 16384) :
  (pos + 3 >= end ? -5 :
  (b_at(s, base, pos + 3) < 128 ?
    (b_at(s, base, pos + 3) == 0 ? -6 :
     (b_at(s, base, pos) - 128) + (b_at(s, base, pos + 1) - 128) * 128 + (b_at(s, base, pos + 2) - 128) * 16384 + b_at(s, base, pos + 3) * 2097152) :
  (pos + 4 >= end ? -5 :
  (b_at(s, base, pos + 4) < 128 ?
    (b_at(s, base, pos + 4) == 0 ? -6 :
     (b_at(s, base, pos + 4) >= 8 ? -7 :
      (b_at(s, base, pos) - 128) + (b_at(s, base, pos + 1) - 128) * 128 + (b_at(s, base, pos + 2) - 128) * 16384 + (b_at(s, base, pos + 3) - 128) * 2097152 + b_at(s, base, pos + 4) * 268435456)) :
  -7)))))))));

fn leb_len(s:ints, base:int, pos:int, end:int) -> int =
  (pos >= end) ? 0 :
  (b_at(s, base, pos) < 128 ? 1 :
  (pos + 1 >= end ? 0 :
  (b_at(s, base, pos + 1) < 128 ? 2 :
  (pos + 2 >= end ? 0 :
  (b_at(s, base, pos + 2) < 128 ? 3 :
  (pos + 3 >= end ? 0 :
  (b_at(s, base, pos + 3) < 128 ? 4 : 5)))))));

fn ch_ok(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn name_byte_ok(s:ints, base:int, noff:int, nlen:int, i:int) -> int =
  (i >= nlen) ? 1 : ch_ok(b_at(s, base, noff + i));

fn name_ok_8(s:ints, base:int, noff:int, nlen:int, o:int) -> int =
  (name_byte_ok(s, base, noff, nlen, o) == 1 &&
   name_byte_ok(s, base, noff, nlen, o + 1) == 1 &&
   name_byte_ok(s, base, noff, nlen, o + 2) == 1 &&
   name_byte_ok(s, base, noff, nlen, o + 3) == 1 &&
   name_byte_ok(s, base, noff, nlen, o + 4) == 1 &&
   name_byte_ok(s, base, noff, nlen, o + 5) == 1 &&
   name_byte_ok(s, base, noff, nlen, o + 6) == 1 &&
   name_byte_ok(s, base, noff, nlen, o + 7) == 1) ? 1 : 0;

fn name_ok_64(s:ints, base:int, noff:int, nlen:int) -> int =
  (name_ok_8(s, base, noff, nlen, 0) == 1 &&
   name_ok_8(s, base, noff, nlen, 8) == 1 &&
   name_ok_8(s, base, noff, nlen, 16) == 1 &&
   name_ok_8(s, base, noff, nlen, 24) == 1 &&
   name_ok_8(s, base, noff, nlen, 32) == 1 &&
   name_ok_8(s, base, noff, nlen, 40) == 1 &&
   name_ok_8(s, base, noff, nlen, 48) == 1 &&
   name_ok_8(s, base, noff, nlen, 56) == 1) ? 1 : 0;

fn check_custom_name_b(s:ints, base:int, noff:int, sec_end:int, nlen:int) -> int =
  (nlen < 0) ? (0 - nlen) :
  ((nlen == 0 || nlen > 64) ? 12 :
  ((noff + nlen > sec_end) ? 11 :
  ((name_ok_64(s, base, noff, nlen) == 1) ? 0 : 14)));

fn check_custom_name(s:ints, base:int, p_off:int, sec_end:int) -> int =
  check_custom_name_b(s, base, p_off + leb_len(s, base, p_off, sec_end), sec_end, leb_val(s, base, p_off, sec_end));

// Validate one section and return:
//   0 = OK
//   >0 = error code
fn check_sec_body(s:ints, base:int, sid:int, p_off:int, sec_size:int, end:int) -> int =
  (sec_size < 0) ? (0 - sec_size) :
  ((p_off + sec_size > end) ? 11 :
  ((sid == 0) ? check_custom_name(s, base, p_off, p_off + sec_size) : 0));

fn next_prev_rank(sid:int, prev_rank:int) -> int =
  (sid == 0) ? prev_rank : sec_rank(sid);

fn sec_ord_err(sid:int, prev_rank:int) -> int =
  (sid > 12) ? 8 :
  ((sid == 0) ? 0 :
  ((sec_rank(sid) == prev_rank) ? 9 :
  ((sec_rank(sid) < prev_rank) ? 10 : 0)));

fn sec_step_err(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (sec_ord_err(b_at(s, base, pos), prev_rank) != 0) ? sec_ord_err(b_at(s, base, pos), prev_rank) :
  check_sec_body(s, base, b_at(s, base, pos), pos + 1 + leb_len(s, base, pos + 1, end), leb_val(s, base, pos + 1, end), end);

fn sec_next_pos(s:ints, base:int, pos:int, end:int) -> int =
  pos + 1 + leb_len(s, base, pos + 1, end) + leb_val(s, base, pos + 1, end);

// Unrolled 24-section walker
fn walk_24(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 : 13;

fn walk_23(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_24(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_22(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_23(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_21(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_22(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_20(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_21(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_19(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_20(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_18(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_19(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_17(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_18(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_16(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_17(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_15(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_16(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_14(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_15(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_13(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_14(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_12(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_13(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_11(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_12(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_10(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_11(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_9(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_10(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_8(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_9(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_7(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_8(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_6(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_7(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_5(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_6(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_4(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_5(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_3(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_4(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_2(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_3(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_1(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_2(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));
fn walk_0(s:ints, base:int, pos:int, end:int, prev_rank:int) -> int =
  (pos == end) ? 0 :
  (sec_step_err(s, base, pos, end, prev_rank) != 0 ? sec_step_err(s, base, pos, end, prev_rank) :
  walk_1(s, base, sec_next_pos(s, base, pos, end), end, next_prev_rank(b_at(s, base, pos), prev_rank)));

fn verify_wasm_hdr(s:ints, base:int, length:int) -> int =
  (b_at(s, base, 0) != 0 || b_at(s, base, 1) != 97 || b_at(s, base, 2) != 115 || b_at(s, base, 3) != 109) ? 3 :
  ((b_at(s, base, 4) != 1 || b_at(s, base, 5) != 0 || b_at(s, base, 6) != 0 || b_at(s, base, 7) != 0) ? 4 :
  walk_0(s, base, 8, length, 0));

fn verify_wasm(s:ints, base:int, length:int) -> int =
  (length < 8) ? 1 :
  (length > 65536 ? 2 :
  verify_wasm_hdr(s, base, length));

fn record_res_b(s:ints, i:int, ok:int) -> ints =
  w(w(w(s, 7700 + i, ok), 7938, r(s, 7938) + ok), 7939, r(s, 7939) + (1 - ok));

fn record_res(s:ints, i:int, got:int, exp:int) -> ints =
  record_res_b(w(s, 7600 + i, got), i, (got == exp) ? 1 : 0);

fn wr_c1(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0);
fn run_c1(s:ints) -> ints = record_res(s, 0, verify_wasm(s, 0, 8), 0);
fn step_1(s:ints) -> ints = run_c1(wr_c1(s));
fn wr_c2(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1), 9, 1), 10, 0);
fn run_c2(s:ints) -> ints = record_res(s, 1, verify_wasm(s, 0, 11), 0);
fn step_2(s:ints) -> ints = run_c2(wr_c2(s));
fn wr_c3(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1), 9, 1), 10, 0), 11, 3), 12, 1), 13, 0), 14, 10), 15, 1), 16, 0);
fn run_c3(s:ints) -> ints = record_res(s, 2, verify_wasm(s, 0, 17), 0);
fn step_3(s:ints) -> ints = run_c3(wr_c3(s));
fn wr_c4(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1), 9, 1), 10, 0), 11, 2), 12, 1), 13, 0), 14, 3), 15, 1), 16, 0), 17, 4), 18, 1), 19, 0), 20, 5), 21, 1), 22, 0), 23, 6), 24, 1), 25, 0), 26, 7), 27, 1), 28, 0), 29, 8), 30, 1), 31, 0), 32, 9), 33, 1), 34, 0), 35, 12), 36, 1), 37, 0), 38, 10), 39, 1), 40, 0), 41, 11), 42, 1), 43, 0);
fn run_c4(s:ints) -> ints = record_res(s, 3, verify_wasm(s, 0, 44), 0);
fn step_4(s:ints) -> ints = run_c4(wr_c4(s));
fn wr_c5(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 6), 10, 4), 11, 110), 12, 97), 13, 109), 14, 101), 15, 0);
fn run_c5(s:ints) -> ints = record_res(s, 4, verify_wasm(s, 0, 16), 0);
fn step_5(s:ints) -> ints = run_c5(wr_c5(s));
fn wr_c6(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 2), 10, 1), 11, 97), 12, 1), 13, 1), 14, 0), 15, 0), 16, 2), 17, 1), 18, 98), 19, 3), 20, 1), 21, 0), 22, 0), 23, 2), 24, 1), 25, 99);
fn run_c6(s:ints) -> ints = record_res(s, 5, verify_wasm(s, 0, 26), 0);
fn step_6(s:ints) -> ints = run_c6(wr_c6(s));
fn wr_c7(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 12), 9, 1), 10, 0), 11, 10), 12, 1), 13, 0);
fn run_c7(s:ints) -> ints = record_res(s, 6, verify_wasm(s, 0, 14), 0);
fn step_7(s:ints) -> ints = run_c7(wr_c7(s));
fn wr_c8(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 2), 10, 1), 11, 33);
fn run_c8(s:ints) -> ints = record_res(s, 7, verify_wasm(s, 0, 12), 0);
fn step_8(s:ints) -> ints = run_c8(wr_c8(s));
fn wr_c9(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 65), 10, 64), 11, 120), 12, 120), 13, 120), 14, 120), 15, 120), 16, 120), 17, 120), 18, 120), 19, 120), 20, 120), 21, 120), 22, 120), 23, 120), 24, 120), 25, 120), 26, 120), 27, 120), 28, 120), 29, 120), 30, 120), 31, 120), 32, 120), 33, 120), 34, 120), 35, 120), 36, 120), 37, 120), 38, 120), 39, 120), 40, 120), 41, 120), 42, 120), 43, 120), 44, 120), 45, 120), 46, 120), 47, 120), 48, 120), 49, 120), 50, 120), 51, 120), 52, 120), 53, 120), 54, 120), 55, 120), 56, 120), 57, 120), 58, 120), 59, 120), 60, 120), 61, 120), 62, 120), 63, 120), 64, 120), 65, 120), 66, 120), 67, 120), 68, 120), 69, 120), 70, 120), 71, 120), 72, 120), 73, 120), 74, 120);
fn run_c9(s:ints) -> ints = record_res(s, 8, verify_wasm(s, 0, 75), 0);
fn step_9(s:ints) -> ints = run_c9(wr_c9(s));
fn wr_c10(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1), 9, 128), 10, 1), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 0), 31, 0), 32, 0), 33, 0), 34, 0), 35, 0), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0), 44, 0), 45, 0), 46, 0), 47, 0), 48, 0), 49, 0), 50, 0), 51, 0), 52, 0), 53, 0), 54, 0), 55, 0), 56, 0), 57, 0), 58, 0), 59, 0), 60, 0), 61, 0), 62, 0), 63, 0), 64, 0), 65, 0), 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 0), 93, 0), 94, 0), 95, 0), 96, 0), 97, 0), 98, 0), 99, 0), 100, 0), 101, 0), 102, 0), 103, 0), 104, 0), 105, 0), 106, 0), 107, 0), 108, 0), 109, 0), 110, 0), 111, 0), 112, 0), 113, 0), 114, 0), 115, 0), 116, 0), 117, 0), 118, 0), 119, 0), 120, 0), 121, 0), 122, 0), 123, 0), 124, 0), 125, 0), 126, 0), 127, 0), 128, 0), 129, 0), 130, 0), 131, 0), 132, 0), 133, 0), 134, 0), 135, 0), 136, 0), 137, 0), 138, 0);
fn run_c10(s:ints) -> ints = record_res(s, 9, verify_wasm(s, 0, 139), 0);
fn step_10(s:ints) -> ints = run_c10(wr_c10(s));
fn wr_c11(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 2), 10, 1), 11, 115), 12, 0), 13, 2), 14, 1), 15, 115), 16, 0), 17, 2), 18, 1), 19, 115), 20, 0), 21, 2), 22, 1), 23, 115), 24, 0), 25, 2), 26, 1), 27, 115), 28, 0), 29, 2), 30, 1), 31, 115), 32, 0), 33, 2), 34, 1), 35, 115), 36, 0), 37, 2), 38, 1), 39, 115), 40, 0), 41, 2), 42, 1), 43, 115), 44, 0), 45, 2), 46, 1), 47, 115), 48, 0), 49, 2), 50, 1), 51, 115), 52, 0), 53, 2), 54, 1), 55, 115), 56, 0), 57, 2), 58, 1), 59, 115), 60, 0), 61, 2), 62, 1), 63, 115), 64, 0), 65, 2), 66, 1), 67, 115), 68, 0), 69, 2), 70, 1), 71, 115), 72, 0), 73, 2), 74, 1), 75, 115), 76, 0), 77, 2), 78, 1), 79, 115), 80, 0), 81, 2), 82, 1), 83, 115), 84, 0), 85, 2), 86, 1), 87, 115), 88, 0), 89, 2), 90, 1), 91, 115), 92, 0), 93, 2), 94, 1), 95, 115), 96, 0), 97, 2), 98, 1), 99, 115), 100, 0), 101, 2), 102, 1), 103, 115);
fn run_c11(s:ints) -> ints = record_res(s, 10, verify_wasm(s, 0, 104), 0);
fn step_11(s:ints) -> ints = run_c11(wr_c11(s));
fn wr_c12(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 2), 10, 1), 11, 109), 12, 1), 13, 1), 14, 0), 15, 12), 16, 1), 17, 0), 18, 10), 19, 1), 20, 0), 21, 11), 22, 1), 23, 0), 24, 0), 25, 4), 26, 3), 27, 101), 28, 110), 29, 100);
fn run_c12(s:ints) -> ints = record_res(s, 11, verify_wasm(s, 0, 30), 0);
fn step_12(s:ints) -> ints = run_c12(wr_c12(s));
fn wr_c13(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 3), 10, 2), 11, 32), 12, 126);
fn run_c13(s:ints) -> ints = record_res(s, 12, verify_wasm(s, 0, 13), 0);
fn step_13(s:ints) -> ints = run_c13(wr_c13(s));
fn wr_c14(s:ints) -> ints = w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0);
fn run_c14(s:ints) -> ints = record_res(s, 13, verify_wasm(s, 0, 6), 1);
fn step_14(s:ints) -> ints = run_c14(wr_c14(s));
fn wr_c15(s:ints) -> ints = s;
fn run_c15(s:ints) -> ints = record_res(s, 14, verify_wasm(s, 0, 0), 1);
fn step_15(s:ints) -> ints = run_c15(wr_c15(s));
fn wr_c16(s:ints) -> ints = s;
fn run_c16(s:ints) -> ints = record_res(s, 15, verify_wasm(s, 0, 65537), 2);
fn step_16(s:ints) -> ints = run_c16(wr_c16(s));
fn wr_c17(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0);
fn run_c17(s:ints) -> ints = record_res(s, 16, verify_wasm(s, 0, 8), 3);
fn step_17(s:ints) -> ints = run_c17(wr_c17(s));
fn wr_c18(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 0), 1, 98), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0);
fn run_c18(s:ints) -> ints = record_res(s, 17, verify_wasm(s, 0, 8), 3);
fn step_18(s:ints) -> ints = run_c18(wr_c18(s));
fn wr_c19(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 116), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0);
fn run_c19(s:ints) -> ints = record_res(s, 18, verify_wasm(s, 0, 8), 3);
fn step_19(s:ints) -> ints = run_c19(wr_c19(s));
fn wr_c20(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 110), 4, 1), 5, 0), 6, 0), 7, 0);
fn run_c20(s:ints) -> ints = record_res(s, 19, verify_wasm(s, 0, 8), 3);
fn step_20(s:ints) -> ints = run_c20(wr_c20(s));
fn wr_c21(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 0), 5, 0), 6, 0), 7, 0);
fn run_c21(s:ints) -> ints = record_res(s, 20, verify_wasm(s, 0, 8), 4);
fn step_21(s:ints) -> ints = run_c21(wr_c21(s));
fn wr_c22(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 2), 5, 0), 6, 0), 7, 0);
fn run_c22(s:ints) -> ints = record_res(s, 21, verify_wasm(s, 0, 8), 4);
fn step_22(s:ints) -> ints = run_c22(wr_c22(s));
fn wr_c23(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 1), 6, 0), 7, 0);
fn run_c23(s:ints) -> ints = record_res(s, 22, verify_wasm(s, 0, 8), 4);
fn step_23(s:ints) -> ints = run_c23(wr_c23(s));
fn wr_c24(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1);
fn run_c24(s:ints) -> ints = record_res(s, 23, verify_wasm(s, 0, 9), 5);
fn step_24(s:ints) -> ints = run_c24(wr_c24(s));
fn wr_c25(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1), 9, 129);
fn run_c25(s:ints) -> ints = record_res(s, 24, verify_wasm(s, 0, 10), 5);
fn step_25(s:ints) -> ints = run_c25(wr_c25(s));
fn wr_c26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1), 9, 129), 10, 0), 11, 0);
fn run_c26(s:ints) -> ints = record_res(s, 25, verify_wasm(s, 0, 12), 6);
fn step_26(s:ints) -> ints = run_c26(wr_c26(s));
fn wr_c27(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1), 9, 128), 10, 128), 11, 0);
fn run_c27(s:ints) -> ints = record_res(s, 26, verify_wasm(s, 0, 12), 6);
fn step_27(s:ints) -> ints = run_c27(wr_c27(s));
fn wr_c28(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1), 9, 128), 10, 128), 11, 128), 12, 128), 13, 8);
fn run_c28(s:ints) -> ints = record_res(s, 27, verify_wasm(s, 0, 14), 7);
fn step_28(s:ints) -> ints = run_c28(wr_c28(s));
fn wr_c29(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1), 9, 128), 10, 128), 11, 128), 12, 128), 13, 128), 14, 1);
fn run_c29(s:ints) -> ints = record_res(s, 28, verify_wasm(s, 0, 15), 7);
fn step_29(s:ints) -> ints = run_c29(wr_c29(s));
fn wr_c30(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 13), 9, 1), 10, 0);
fn run_c30(s:ints) -> ints = record_res(s, 29, verify_wasm(s, 0, 11), 8);
fn step_30(s:ints) -> ints = run_c30(wr_c30(s));
fn wr_c31(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 255), 9, 1), 10, 0);
fn run_c31(s:ints) -> ints = record_res(s, 30, verify_wasm(s, 0, 11), 8);
fn step_31(s:ints) -> ints = run_c31(wr_c31(s));
fn wr_c32(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1), 9, 1), 10, 0), 11, 1), 12, 1), 13, 0);
fn run_c32(s:ints) -> ints = record_res(s, 31, verify_wasm(s, 0, 14), 9);
fn step_32(s:ints) -> ints = run_c32(wr_c32(s));
fn wr_c33(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 10), 9, 1), 10, 0), 11, 10), 12, 1), 13, 0);
fn run_c33(s:ints) -> ints = record_res(s, 32, verify_wasm(s, 0, 14), 9);
fn step_33(s:ints) -> ints = run_c33(wr_c33(s));
fn wr_c34(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 3), 9, 1), 10, 0), 11, 1), 12, 1), 13, 0);
fn run_c34(s:ints) -> ints = record_res(s, 33, verify_wasm(s, 0, 14), 10);
fn step_34(s:ints) -> ints = run_c34(wr_c34(s));
fn wr_c35(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 10), 9, 1), 10, 0), 11, 12), 12, 1), 13, 0);
fn run_c35(s:ints) -> ints = record_res(s, 34, verify_wasm(s, 0, 14), 10);
fn step_35(s:ints) -> ints = run_c35(wr_c35(s));
fn wr_c36(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 11), 9, 1), 10, 0), 11, 10), 12, 1), 13, 0);
fn run_c36(s:ints) -> ints = record_res(s, 35, verify_wasm(s, 0, 14), 10);
fn step_36(s:ints) -> ints = run_c36(wr_c36(s));
fn wr_c37(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 1), 9, 5), 10, 0), 11, 0);
fn run_c37(s:ints) -> ints = record_res(s, 36, verify_wasm(s, 0, 12), 11);
fn step_37(s:ints) -> ints = run_c37(wr_c37(s));
fn wr_c38(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 3), 10, 2), 11, 97);
fn run_c38(s:ints) -> ints = record_res(s, 37, verify_wasm(s, 0, 12), 11);
fn step_38(s:ints) -> ints = run_c38(wr_c38(s));
fn wr_c39(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 1), 10, 0);
fn run_c39(s:ints) -> ints = record_res(s, 38, verify_wasm(s, 0, 11), 12);
fn step_39(s:ints) -> ints = run_c39(wr_c39(s));
fn wr_c40(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 66), 10, 65), 11, 97), 12, 97), 13, 97), 14, 97), 15, 97), 16, 97), 17, 97), 18, 97), 19, 97), 20, 97), 21, 97), 22, 97), 23, 97), 24, 97), 25, 97), 26, 97), 27, 97), 28, 97), 29, 97), 30, 97), 31, 97), 32, 97), 33, 97), 34, 97), 35, 97), 36, 97), 37, 97), 38, 97), 39, 97), 40, 97), 41, 97), 42, 97), 43, 97), 44, 97), 45, 97), 46, 97), 47, 97), 48, 97), 49, 97), 50, 97), 51, 97), 52, 97), 53, 97), 54, 97), 55, 97), 56, 97), 57, 97), 58, 97), 59, 97), 60, 97), 61, 97), 62, 97), 63, 97), 64, 97), 65, 97), 66, 97), 67, 97), 68, 97), 69, 97), 70, 97), 71, 97), 72, 97), 73, 97), 74, 97), 75, 97);
fn run_c40(s:ints) -> ints = record_res(s, 39, verify_wasm(s, 0, 76), 12);
fn step_40(s:ints) -> ints = run_c40(wr_c40(s));
fn wr_c41(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 2), 10, 1), 11, 115), 12, 0), 13, 2), 14, 1), 15, 115), 16, 0), 17, 2), 18, 1), 19, 115), 20, 0), 21, 2), 22, 1), 23, 115), 24, 0), 25, 2), 26, 1), 27, 115), 28, 0), 29, 2), 30, 1), 31, 115), 32, 0), 33, 2), 34, 1), 35, 115), 36, 0), 37, 2), 38, 1), 39, 115), 40, 0), 41, 2), 42, 1), 43, 115), 44, 0), 45, 2), 46, 1), 47, 115), 48, 0), 49, 2), 50, 1), 51, 115), 52, 0), 53, 2), 54, 1), 55, 115), 56, 0), 57, 2), 58, 1), 59, 115), 60, 0), 61, 2), 62, 1), 63, 115), 64, 0), 65, 2), 66, 1), 67, 115), 68, 0), 69, 2), 70, 1), 71, 115), 72, 0), 73, 2), 74, 1), 75, 115), 76, 0), 77, 2), 78, 1), 79, 115), 80, 0), 81, 2), 82, 1), 83, 115), 84, 0), 85, 2), 86, 1), 87, 115), 88, 0), 89, 2), 90, 1), 91, 115), 92, 0), 93, 2), 94, 1), 95, 115), 96, 0), 97, 2), 98, 1), 99, 115), 100, 0), 101, 2), 102, 1), 103, 115), 104, 0), 105, 2), 106, 1), 107, 115);
fn run_c41(s:ints) -> ints = record_res(s, 40, verify_wasm(s, 0, 108), 13);
fn step_41(s:ints) -> ints = run_c41(wr_c41(s));
fn wr_c42(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 2), 10, 1), 11, 0);
fn run_c42(s:ints) -> ints = record_res(s, 41, verify_wasm(s, 0, 12), 14);
fn step_42(s:ints) -> ints = run_c42(wr_c42(s));
fn wr_c43(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 6), 10, 5), 11, 97), 12, 98), 13, 10), 14, 99), 15, 100);
fn run_c43(s:ints) -> ints = record_res(s, 42, verify_wasm(s, 0, 16), 14);
fn step_43(s:ints) -> ints = run_c43(wr_c43(s));
fn wr_c44(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 2), 10, 1), 11, 31);
fn run_c44(s:ints) -> ints = record_res(s, 43, verify_wasm(s, 0, 12), 14);
fn step_44(s:ints) -> ints = run_c44(wr_c44(s));
fn wr_c45(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 2), 10, 1), 11, 127);
fn run_c45(s:ints) -> ints = record_res(s, 44, verify_wasm(s, 0, 12), 14);
fn step_45(s:ints) -> ints = run_c45(wr_c45(s));
fn wr_c46(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 97), 2, 115), 3, 109), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 3), 10, 129), 11, 0), 12, 97);
fn run_c46(s:ints) -> ints = record_res(s, 45, verify_wasm(s, 0, 13), 6);
fn step_46(s:ints) -> ints = run_c46(wr_c46(s));
fn grp_0(s:ints) -> ints = step_10(step_9(step_8(step_7(step_6(step_5(step_4(step_3(step_2(step_1(s))))))))));
fn grp_1(s:ints) -> ints = step_20(step_19(step_18(step_17(step_16(step_15(step_14(step_13(step_12(step_11(s))))))))));
fn grp_2(s:ints) -> ints = step_30(step_29(step_28(step_27(step_26(step_25(step_24(step_23(step_22(step_21(s))))))))));
fn grp_3(s:ints) -> ints = step_40(step_39(step_38(step_37(step_36(step_35(step_34(step_33(step_32(step_31(s))))))))));
fn grp_4(s:ints) -> ints = step_46(step_45(step_44(step_43(step_42(step_41(s))))));

fn finalize(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 0 : 1), 7937, 46), 7940, 14), 7941, 1), 7942, 1463898957), 7943, 1);

fn run_all(s:ints) -> ints = finalize(grp_4(grp_3(grp_2(grp_1(grp_0(s))))));

fn main(s:ints) -> ints = run_all(w(w(s, 7938, 0), 7939, 0));
