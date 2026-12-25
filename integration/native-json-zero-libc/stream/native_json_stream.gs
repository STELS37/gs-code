// Pure-GS zero-libc replacement for integration/native-json-zero-libc/stream/native_json_stream.c
// Strict RFC 8259 JSON / NDJSON streaming validator with O(1) open-addressed duplicate-key detection.
// Memory map (b = sys_mmap_rw(8388608)):
//         0..4194303: stdin input buffer (MAX_INPUT_BYTES = 4194304)
//   4194304..4194559: scalars
//     0: input_len
//     8: stop
//    16: pos
//    24: end_pos
//    32: err_code
//    40: depth
//    48: next_obj_id
//    56: cur_obj_id
//    64: key_start
//    72: key_len
//    80: expect (0=val, 1=obj_key_or_end, 2=obj_colon, 3=obj_comma_or_end, 4=arr_val_or_end, 5=arr_comma_or_end, 6=done)
//    88: tmp
//    96: out_pos
//   104: line_no
//   112: valid_lines
//   120: line_start
//   128: line_end
//   136: is_ndjson
//   144: key_hash
//   152: dup_found
//   160: key_count_tmp
//   168: hex_ok
//   176: num_ok
//   184: tok_ok
//   192: obj_id_tmp
//   200: slot_idx
//   208: cmp_ok
//   216: rev_len
//   224: fmt_v
//   4194560..4194815: output buffer (256B)
//   4194816..4194879: u64 digit rev buffer (64B)
//   4198400..4199999: frame stack (depth 0..33):
//     +0: kind (1=obj, 2=arr)
//     +8: obj_id
//    +16: key_count
//   (stride = 24 bytes)
//   4202496..4726783: key hash table (32768 slots, stride 16 bytes):
//     +0: obj_id (0 = empty)
//     +8: packed (key_start << 32) | key_len

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

fn sg(b:int, o:int) -> int = rd64(b, 4194304 + o);
fn ss(b:int, o:int, v:int) -> int = wr64(b, 4194304 + o, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn is_esc(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116) ? 1 : 0;

effect(mmap)
fn out_ch(b:int, c:int) -> int =
  let p = sg(b, 96) in
  (buf_set_byte(b, 4194560 + p, c) + ss(b, 96, p + 1)) != 999999999 ? b : b;

effect(mmap)
fn rev_step(b:int, i:int) -> int =
  let n = sg(b, 216) in
  i < n ? out_ch(b, buf_byte(b, 4194816 + n - 1 - i)) : b;

effect(mmap)
fn dig_step(b:int, _i:int) -> int =
  let st = sg(b, 8) in
  let v = sg(b, 224) in
  let q = v / 10 in
  let r = v - q * 10 in
  let z = st != 0 ? 0 :
    (let p = sg(b, 216) in
     buf_set_byte(b, 4194816 + p, 48 + r) + ss(b, 216, p + 1) + ss(b, 224, q) + (q == 0 ? ss(b, 8, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn out_u64(b:int, v:int) -> int =
  let z = ss(b, 224, v) + ss(b, 216, 0) + ss(b, 8, 0) in
  let b1 = z != 999999999 ? iterate(dig_step, 24, b) : b in
  iterate(rev_step, sg(b1, 216), b1);

effect(mmap, write)
fn flush_out(b:int, fd:int) -> int =
  sys_write(fd, b + 4194560, sg(b, 96));

// --- String literals into output buffer ---
effect(mmap)
fn o_ok_prefix(b:int) -> int =
  let b1 = out_ch(b, 123) in let b2 = out_ch(b1, 34) in let b3 = out_ch(b2, 111) in let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in let b6 = out_ch(b5, 58) in let b7 = out_ch(b6, 116) in let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 117) in out_ch(b9, 101);

effect(mmap)
fn o_bytes_key(b:int) -> int =
  let b1 = out_ch(b, 44) in let b2 = out_ch(b1, 34) in let b3 = out_ch(b2, 98) in let b4 = out_ch(b3, 121) in
  let b5 = out_ch(b4, 116) in let b6 = out_ch(b5, 101) in let b7 = out_ch(b6, 115) in let b8 = out_ch(b7, 34) in
  out_ch(b8, 58);

effect(mmap)
fn o_status_0(b:int) -> int =
  let b1 = out_ch(b, 44) in let b2 = out_ch(b1, 34) in let b3 = out_ch(b2, 115) in let b4 = out_ch(b3, 116) in
  let b5 = out_ch(b4, 97) in let b6 = out_ch(b5, 116) in let b7 = out_ch(b6, 117) in let b8 = out_ch(b7, 115) in
  let b9 = out_ch(b8, 34) in let b10 = out_ch(b9, 58) in let b11 = out_ch(b10, 48) in
  let b12 = out_ch(b11, 125) in out_ch(b12, 10);

effect(mmap)
fn o_lines_key(b:int) -> int =
  let b1 = out_ch(b, 44) in let b2 = out_ch(b1, 34) in let b3 = out_ch(b2, 108) in let b4 = out_ch(b3, 105) in
  let b5 = out_ch(b4, 110) in let b6 = out_ch(b5, 101) in let b7 = out_ch(b6, 115) in let b8 = out_ch(b7, 34) in
  out_ch(b8, 58);

effect(mmap)
fn o_err_prefix(b:int) -> int =
  let b1 = out_ch(b, 123) in let b2 = out_ch(b1, 34) in let b3 = out_ch(b2, 111) in let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in let b6 = out_ch(b5, 58) in let b7 = out_ch(b6, 102) in let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 108) in let b10 = out_ch(b9, 115) in let b11 = out_ch(b10, 101) in let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in let b14 = out_ch(b13, 101) in let b15 = out_ch(b14, 114) in let b16 = out_ch(b15, 114) in
  let b17 = out_ch(b16, 111) in let b18 = out_ch(b17, 114) in let b19 = out_ch(b18, 95) in let b20 = out_ch(b19, 99) in
  let b21 = out_ch(b20, 111) in let b22 = out_ch(b21, 100) in let b23 = out_ch(b22, 101) in let b24 = out_ch(b23, 34) in
  let b25 = out_ch(b24, 58) in out_ch(b25, 45);

effect(mmap)
fn o_reason_key(b:int) -> int =
  let b1 = out_ch(b, 44) in let b2 = out_ch(b1, 34) in let b3 = out_ch(b2, 114) in let b4 = out_ch(b3, 101) in
  let b5 = out_ch(b4, 97) in let b6 = out_ch(b5, 115) in let b7 = out_ch(b6, 111) in let b8 = out_ch(b7, 110) in
  let b9 = out_ch(b8, 34) in let b10 = out_ch(b9, 58) in out_ch(b10, 34);

effect(mmap)
fn o_line_key(b:int) -> int =
  let b1 = out_ch(b, 44) in let b2 = out_ch(b1, 34) in let b3 = out_ch(b2, 108) in let b4 = out_ch(b3, 105) in
  let b5 = out_ch(b4, 110) in let b6 = out_ch(b5, 101) in let b7 = out_ch(b6, 34) in out_ch(b7, 58);

effect(mmap)
fn o_reason_1(b:int) -> int =
  let b1 = out_ch(b, 115) in let b2 = out_ch(b1, 121) in let b3 = out_ch(b2, 110) in let b4 = out_ch(b3, 116) in
  let b5 = out_ch(b4, 97) in let b6 = out_ch(b5, 120) in let b7 = out_ch(b6, 95) in let b8 = out_ch(b7, 111) in
  let b9 = out_ch(b8, 114) in let b10 = out_ch(b9, 95) in let b11 = out_ch(b10, 101) in let b12 = out_ch(b11, 111) in
  out_ch(b12, 102);

effect(mmap)
fn o_reason_2(b:int) -> int =
  let b1 = out_ch(b, 100) in let b2 = out_ch(b1, 117) in let b3 = out_ch(b2, 112) in let b4 = out_ch(b3, 108) in
  let b5 = out_ch(b4, 105) in let b6 = out_ch(b5, 99) in let b7 = out_ch(b6, 97) in let b8 = out_ch(b7, 116) in
  let b9 = out_ch(b8, 101) in let b10 = out_ch(b9, 95) in let b11 = out_ch(b10, 107) in let b12 = out_ch(b11, 101) in
  out_ch(b12, 121);

effect(mmap)
fn o_reason_3(b:int) -> int =
  let b1 = out_ch(b, 109) in let b2 = out_ch(b1, 97) in let b3 = out_ch(b2, 120) in let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 100) in let b6 = out_ch(b5, 101) in let b7 = out_ch(b6, 112) in let b8 = out_ch(b7, 116) in
  out_ch(b8, 104);

effect(mmap)
fn o_reason_4(b:int) -> int =
  let b1 = out_ch(b, 98) in let b2 = out_ch(b1, 97) in let b3 = out_ch(b2, 100) in let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 99) in let b6 = out_ch(b5, 111) in let b7 = out_ch(b6, 110) in let b8 = out_ch(b7, 116) in
  let b9 = out_ch(b8, 114) in let b10 = out_ch(b9, 111) in let b11 = out_ch(b10, 108) in let b12 = out_ch(b11, 95) in
  let b13 = out_ch(b12, 111) in let b14 = out_ch(b13, 114) in let b15 = out_ch(b14, 95) in let b16 = out_ch(b15, 101) in
  let b17 = out_ch(b16, 115) in let b18 = out_ch(b17, 99) in let b19 = out_ch(b18, 97) in let b20 = out_ch(b19, 112) in
  out_ch(b20, 101);

effect(mmap)
fn o_reason_5(b:int) -> int =
  let b1 = out_ch(b, 116) in let b2 = out_ch(b1, 114) in let b3 = out_ch(b2, 97) in let b4 = out_ch(b3, 105) in
  let b5 = out_ch(b4, 108) in let b6 = out_ch(b5, 105) in let b7 = out_ch(b6, 110) in let b8 = out_ch(b7, 103) in
  let b9 = out_ch(b8, 95) in let b10 = out_ch(b9, 103) in let b11 = out_ch(b10, 97) in let b12 = out_ch(b11, 114) in
  let b13 = out_ch(b12, 98) in let b14 = out_ch(b13, 97) in let b15 = out_ch(b14, 103) in out_ch(b15, 101);

effect(mmap)
fn o_reason_7(b:int) -> int =
  let b1 = out_ch(b, 109) in let b2 = out_ch(b1, 97) in let b3 = out_ch(b2, 120) in let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 111) in let b6 = out_ch(b5, 98) in let b7 = out_ch(b6, 106) in let b8 = out_ch(b7, 101) in
  let b9 = out_ch(b8, 99) in let b10 = out_ch(b9, 116) in let b11 = out_ch(b10, 95) in let b12 = out_ch(b11, 107) in
  let b13 = out_ch(b12, 101) in let b14 = out_ch(b13, 121) in out_ch(b14, 115);

effect(mmap, write)
fn emit_err(b:int, code:int, line_no:int, bytes:int, is_nd:int) -> int =
  let ac = 0 - code in
  let z0 = ss(b, 96, 0) in
  let b1 = z0 != 999999999 ? o_err_prefix(b) : b in
  let b2 = out_u64(b1, ac) in
  let b3 = o_reason_key(b2) in
  let b4 = ac == 1 ? o_reason_1(b3) :
           ac == 2 ? o_reason_2(b3) :
           ac == 3 ? o_reason_3(b3) :
           ac == 4 ? o_reason_4(b3) :
           ac == 5 ? o_reason_5(b3) :
           o_reason_7(b3) in
  let b5 = out_ch(b4, 34) in
  let b6 = is_nd == 1 ? out_u64(o_line_key(b5), line_no) : b5 in
  let b7 = out_u64(o_bytes_key(b6), bytes) in
  let b8 = out_ch(out_ch(b7, 125), 10) in
  let w = flush_out(b8, 2) in
  w >= (0 - 1000000) ? ac : ac;

effect(mmap, write)
fn emit_usage() -> int =
  let z = sys_write_byte(2, 69) + sys_write_byte(2, 82) + sys_write_byte(2, 82) + sys_write_byte(2, 58) +
          sys_write_byte(2, 117) + sys_write_byte(2, 115) + sys_write_byte(2, 97) + sys_write_byte(2, 103) +
          sys_write_byte(2, 101) + sys_write_byte(2, 10) in
  z >= (0 - 1000000) ? 8 : 8;

effect(mmap, write)
fn emit_stdin_limit() -> int =
  let z = sys_write_byte(2, 69) + sys_write_byte(2, 82) + sys_write_byte(2, 82) + sys_write_byte(2, 58) +
          sys_write_byte(2, 115) + sys_write_byte(2, 116) + sys_write_byte(2, 100) + sys_write_byte(2, 105) +
          sys_write_byte(2, 110) + sys_write_byte(2, 95) + sys_write_byte(2, 108) + sys_write_byte(2, 105) +
          sys_write_byte(2, 109) + sys_write_byte(2, 105) + sys_write_byte(2, 116) + sys_write_byte(2, 10) in
  z >= (0 - 1000000) ? 9 : 9;

// --- Stdin reading ---
effect(mmap, read)
fn read_stdin_step(b:int, _k:int) -> int =
  let st = sg(b, 8) in
  let tot = sg(b, 0) in
  let z = st != 0 ? 0 :
    (tot >= 4194304 ?
      (let r = sys_read(0, b + 4194816, 1) in
       r == (0 - 4) ? 0 : (r > 0 ? ss(b, 8, 2) : ss(b, 8, 1))) :
      (let n = sys_read(0, b + tot, 4194304 - tot) in
       n == (0 - 4) ? 0 : (n < 0 ? ss(b, 8, 2) : (n == 0 ? ss(b, 8, 1) : ss(b, 0, tot + n))))) in
  z != 999999999 ? b : b;

// --- Skip whitespace ---
effect(mmap)
fn skip_ws_step(b:int, _k:int) -> int =
  let p = sg(b, 16) in
  let e = sg(b, 24) in
  let z = (p < e && is_ws(buf_byte(b, p)) == 1) ? ss(b, 16, p + 1) : 0 in
  z != 999999999 ? b : b;

// --- Parse string starting at '"' ---
effect(mmap)
fn parse_str_step(b:int, _k:int) -> int =
  let st = sg(b, 8) in
  let p = sg(b, 16) in
  let e = sg(b, 24) in
  st != 0 ? b :
  (p >= e ? (ss(b, 32, 0 - 1) + ss(b, 8, 2) != 999999999 ? b : b) :
   (let c = buf_byte(b, p) in
    c == 34 ? (ss(b, 72, p - sg(b, 64)) + ss(b, 16, p + 1) + ss(b, 8, 1) != 999999999 ? b : b) :
    (c < 32 ? (ss(b, 32, 0 - 4) + ss(b, 8, 2) != 999999999 ? b : b) :
     (c == 92 ?
       (p + 1 >= e ? (ss(b, 32, 0 - 1) + ss(b, 8, 2) != 999999999 ? b : b) :
        (let ec = buf_byte(b, p + 1) in
         ec == 117 ?
           ((p + 5 >= e) ? (ss(b, 32, 0 - 4) + ss(b, 8, 2) != 999999999 ? b : b) :
            ((is_hex(buf_byte(b, p + 2)) == 1 && is_hex(buf_byte(b, p + 3)) == 1 &&
              is_hex(buf_byte(b, p + 4)) == 1 && is_hex(buf_byte(b, p + 5)) == 1) ?
               (ss(b, 16, p + 6) != 999999999 ? b : b) :
               (ss(b, 32, 0 - 4) + ss(b, 8, 2) != 999999999 ? b : b))) :
         (is_esc(ec) == 1 ?
            (ss(b, 16, p + 2) != 999999999 ? b : b) :
            (ss(b, 32, 0 - 4) + ss(b, 8, 2) != 999999999 ? b : b)))) :
      (ss(b, 16, p + 1) != 999999999 ? b : b)))));

effect(mmap)
fn parse_str_b1(b:int, _k:int) -> int = sg(b, 8) != 0 ? b : iterate(parse_str_step, 16, b);
effect(mmap)
fn parse_str_b2(b:int, _k:int) -> int = sg(b, 8) != 0 ? b : iterate(parse_str_b1, 16, b);
effect(mmap)
fn parse_str_b3(b:int, _k:int) -> int = sg(b, 8) != 0 ? b : iterate(parse_str_b2, 16, b);

effect(mmap)
fn parse_string(b:int) -> int =
  let p = sg(b, 16) in
  let z = ss(b, 64, p + 1) + ss(b, 72, 0) + ss(b, 16, p + 1) + ss(b, 8, 0) in
  let rem = sg(b, 24) - p + 1 in
  let b1 = z != 999999999 ? (rem <= 64 ? iterate(parse_str_step, rem, b) : (let n3 = (rem + 4095) / 4096 in iterate(parse_str_b3, n3, b))) : b in
  sg(b1, 8) == 1 ? b1 : (sg(b1, 32) == 0 ? (ss(b1, 32, 0 - 1) != 999999999 ? b1 : b1) : b1);

// --- Parse number ---
effect(mmap)
fn skip_dig_step(b:int, _k:int) -> int =
  let p = sg(b, 16) in
  let e = sg(b, 24) in
  let z = (p < e && is_dig(buf_byte(b, p)) == 1) ? ss(b, 16, p + 1) : ss(b, 8, 1) in
  z != 999999999 ? b : b;

effect(mmap)
fn skip_dig_b1(b:int, _k:int) -> int = sg(b, 8) != 0 ? b : iterate(skip_dig_step, 16, b);
effect(mmap)
fn skip_dig(b:int, maxn:int) -> int =
  let z = ss(b, 8, 0) in
  z != 999999999 ? (maxn <= 32 ? iterate(skip_dig_step, maxn, b) : iterate(skip_dig_b1, (maxn + 15) / 16, b)) : b;

effect(mmap)
fn parse_num_frac_exp(b:int) -> int =
  let p0 = sg(b, 16) in
  let e = sg(b, 24) in
  let b1 = (p0 < e && buf_byte(b, p0) == 46) ?
    (let p1 = p0 + 1 in
     (p1 >= e || is_dig(buf_byte(b, p1)) == 0) ? (ss(b, 32, 0 - 1) != 999999999 ? b : b) :
     (let z = ss(b, 16, p1) in z != 999999999 ? skip_dig(b, e - p1) : b)) : b in
  sg(b1, 32) != 0 ? b1 :
  (let p2 = sg(b1, 16) in
   (p2 < e && (buf_byte(b1, p2) == 101 || buf_byte(b1, p2) == 69)) ?
     (let p3 = p2 + 1 in
      let p4 = (p3 < e && (buf_byte(b1, p3) == 43 || buf_byte(b1, p3) == 45)) ? (p3 + 1) : p3 in
      (p4 >= e || is_dig(buf_byte(b1, p4)) == 0) ? (ss(b1, 32, 0 - 1) != 999999999 ? b1 : b1) :
      (let z = ss(b1, 16, p4) in z != 999999999 ? skip_dig(b1, e - p4) : b1)) : b1);

effect(mmap)
fn parse_number(b:int) -> int =
  let p0 = sg(b, 16) in
  let e = sg(b, 24) in
  let p1 = (p0 < e && buf_byte(b, p0) == 45) ? (p0 + 1) : p0 in
  p1 >= e ? (ss(b, 32, 0 - 1) != 999999999 ? b : b) :
  (let c = buf_byte(b, p1) in
   c == 48 ? (let z = ss(b, 16, p1 + 1) in z != 999999999 ? parse_num_frac_exp(b) : b) :
   (is_dig(c) == 1 ?
     (let z = ss(b, 16, p1) in
      let b1 = z != 999999999 ? skip_dig(b, e - p1) : b in
      parse_num_frac_exp(b1)) :
     (ss(b, 32, 0 - 1) != 999999999 ? b : b)));

// --- Duplicate key hash table (32768 slots at 4202496, stride 16) ---
effect(mmap)
fn hash_key_step(b:int, i:int) -> int =
  let s = sg(b, 64) in
  let h = sg(b, 144) in
  let nh = ((h ^ buf_byte(b, s + i)) * 1099511628211) & 4294967295 in
  ss(b, 144, nh) != 999999999 ? b : b;

effect(mmap)
fn key_eq_step(b:int, i:int) -> int =
  let s1 = sg(b, 64) in
  let s2 = sg(b, 88) in
  let z = buf_byte(b, s1 + i) != buf_byte(b, s2 + i) ? ss(b, 208, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn probe_key_step(b:int, _k:int) -> int =
  let st = sg(b, 8) in
  st != 0 ? b :
  (let slot = sg(b, 200) in
   let off = 4202496 + slot * 16 in
   let oid = rd64(b, off) in
   let cur_oid = sg(b, 56) in
   oid == 0 ?
     (let packed = (sg(b, 64) << 32) | sg(b, 72) in
      let z = wr64(b, off, cur_oid) + wr64(b, off + 8, packed) + ss(b, 8, 1) in
      z != 999999999 ? b : b) :
   (oid != cur_oid ?
      (ss(b, 200, (slot + 1) & 32767) != 999999999 ? b : b) :
    (let packed = rd64(b, off + 8) in
     let ks2 = (packed >> 32) & 4294967295 in
     let kl2 = packed & 4294967295 in
     kl2 != sg(b, 72) ?
       (ss(b, 200, (slot + 1) & 32767) != 999999999 ? b : b) :
     (let z0 = ss(b, 88, ks2) + ss(b, 208, 1) in
      let b1 = z0 != 999999999 ? iterate(key_eq_step, kl2, b) : b in
      sg(b1, 208) == 1 ?
        (ss(b1, 152, 1) + ss(b1, 8, 2) != 999999999 ? b1 : b1) :
        (ss(b1, 200, (slot + 1) & 32767) != 999999999 ? b1 : b1)))));

effect(mmap)
fn probe_b1(b:int, _k:int) -> int = sg(b, 8) != 0 ? b : iterate(probe_key_step, 16, b);
effect(mmap)
fn probe_b2(b:int, _k:int) -> int = sg(b, 8) != 0 ? b : iterate(probe_b1, 16, b);
effect(mmap)
fn probe_b3(b:int, _k:int) -> int = sg(b, 8) != 0 ? b : iterate(probe_b2, 128, b);

effect(mmap)
fn record_key(b:int) -> int =
  let d = sg(b, 40) in
  let foff = 4198400 + (d - 1) * 24 in
  let oid = rd64(b, foff + 8) in
  let kcnt = rd64(b, foff + 16) in
  kcnt >= 4096 ? (ss(b, 32, 0 - 7) != 999999999 ? b : b) :
  (let z0 = wr64(b, foff + 16, kcnt + 1) + ss(b, 56, oid) + ss(b, 144, 2166136261) in
   let b1 = z0 != 999999999 ? iterate(hash_key_step, sg(b, 72), b) : b in
   let slot0 = (sg(b1, 144) ^ (oid * 2654435761)) & 32767 in
   let z1 = ss(b1, 200, slot0) + ss(b1, 152, 0) + ss(b1, 8, 0) in
   let b2 = z1 != 999999999 ? iterate(probe_b3, 1, b1) : b1 in
   sg(b2, 152) == 1 ? (ss(b2, 32, 0 - 2) != 999999999 ? b2 : b2) :
   (sg(b2, 8) == 1 ? b2 : (ss(b2, 32, 0 - 6) != 999999999 ? b2 : b2)));

// --- After finishing a scalar value or closing } / ] ---
effect(mmap)
fn after_value(b:int) -> int =
  let d = sg(b, 40) in
  d == 0 ? (ss(b, 80, 6) != 999999999 ? b : b) :
  (let kind = rd64(b, 4198400 + (d - 1) * 24) in
   ss(b, 80, kind == 1 ? 3 : 5) != 999999999 ? b : b);

// --- Parse value step ---
effect(mmap)
fn parse_value(b:int) -> int =
  let p = sg(b, 16) in
  let e = sg(b, 24) in
  p >= e ? (ss(b, 32, 0 - 1) != 999999999 ? b : b) :
  (let c = buf_byte(b, p) in
   c == 123 ?
     (let d = sg(b, 40) in
      d >= 32 ? (ss(b, 32, 0 - 3) != 999999999 ? b : b) :
      (let oid = sg(b, 48) + 1 in
       let foff = 4198400 + d * 24 in
       let z = ss(b, 48, oid) + ss(b, 40, d + 1) + wr64(b, foff, 1) + wr64(b, foff + 8, oid) + wr64(b, foff + 16, 0) + ss(b, 16, p + 1) + ss(b, 80, 1) in
       z != 999999999 ? b : b)) :
   c == 91 ?
     (let d = sg(b, 40) in
      d >= 32 ? (ss(b, 32, 0 - 3) != 999999999 ? b : b) :
      (let foff = 4198400 + d * 24 in
       let z = ss(b, 40, d + 1) + wr64(b, foff, 2) + wr64(b, foff + 8, 0) + wr64(b, foff + 16, 0) + ss(b, 16, p + 1) + ss(b, 80, 4) in
       z != 999999999 ? b : b)) :
   c == 34 ?
     (let b1 = parse_string(b) in sg(b1, 32) != 0 ? b1 : after_value(b1)) :
   c == 116 ?
     ((p + 4 <= e && buf_byte(b, p + 1) == 114 && buf_byte(b, p + 2) == 117 && buf_byte(b, p + 3) == 101) ?
        after_value(ss(b, 16, p + 4) != 999999999 ? b : b) :
        (ss(b, 32, 0 - 1) != 999999999 ? b : b)) :
   c == 102 ?
     ((p + 5 <= e && buf_byte(b, p + 1) == 97 && buf_byte(b, p + 2) == 108 && buf_byte(b, p + 3) == 115 && buf_byte(b, p + 4) == 101) ?
        after_value(ss(b, 16, p + 5) != 999999999 ? b : b) :
        (ss(b, 32, 0 - 1) != 999999999 ? b : b)) :
   c == 110 ?
     ((p + 4 <= e && buf_byte(b, p + 1) == 117 && buf_byte(b, p + 2) == 108 && buf_byte(b, p + 3) == 108) ?
        after_value(ss(b, 16, p + 4) != 999999999 ? b : b) :
        (ss(b, 32, 0 - 1) != 999999999 ? b : b)) :
   ((c == 45 || is_dig(c) == 1) ?
      (let b1 = parse_number(b) in sg(b1, 32) != 0 ? b1 : after_value(b1)) :
      (ss(b, 32, 0 - 1) != 999999999 ? b : b)));

// --- Main iterative JSON state machine step ---
effect(mmap)
fn json_step(b:int, _k:int) -> int =
  sg(b, 32) != 0 ? b :
  (let ex = sg(b, 80) in
   ex == 7 ? b :
   (let b1 = iterate(skip_ws_step, 16, b) in
    let p = sg(b1, 16) in
    let e = sg(b1, 24) in
    (p < e && is_ws(buf_byte(b1, p)) == 1) ? b1 :
    (ex == 6 ?
       (p >= e ? (ss(b1, 80, 7) != 999999999 ? b1 : b1) : (ss(b1, 32, 0 - 5) != 999999999 ? b1 : b1)) :
     ex == 0 ? parse_value(b1) :
     ex == 1 ?
       (p >= e ? (ss(b1, 32, 0 - 1) != 999999999 ? b1 : b1) :
        (let c = buf_byte(b1, p) in
         c == 125 ? after_value(ss(b1, 16, p + 1) + ss(b1, 40, sg(b1, 40) - 1) != 999999999 ? b1 : b1) :
         (c == 34 ?
            (let b2 = parse_string(b1) in
             sg(b2, 32) != 0 ? b2 :
             (let b3 = record_key(b2) in
              sg(b3, 32) != 0 ? b3 : (ss(b3, 80, 2) != 999999999 ? b3 : b3))) :
            (ss(b1, 32, 0 - 1) != 999999999 ? b1 : b1)))) :
     ex == 2 ?
       ((p < e && buf_byte(b1, p) == 58) ?
          (ss(b1, 16, p + 1) + ss(b1, 80, 0) != 999999999 ? b1 : b1) :
          (ss(b1, 32, 0 - 1) != 999999999 ? b1 : b1)) :
     ex == 3 ?
       (p >= e ? (ss(b1, 32, 0 - 1) != 999999999 ? b1 : b1) :
        (let c = buf_byte(b1, p) in
         c == 125 ? after_value(ss(b1, 16, p + 1) + ss(b1, 40, sg(b1, 40) - 1) != 999999999 ? b1 : b1) :
         (c == 44 ?
            (let b2 = iterate(skip_ws_step, 16, ss(b1, 16, p + 1) != 999999999 ? b1 : b1) in
             let p2 = sg(b2, 16) in
             (p2 < e && buf_byte(b2, p2) == 34) ?
               (let b3 = parse_string(b2) in
                sg(b3, 32) != 0 ? b3 :
                (let b4 = record_key(b3) in
                 sg(b4, 32) != 0 ? b4 : (ss(b4, 80, 2) != 999999999 ? b4 : b4))) :
               (ss(b2, 32, 0 - 1) != 999999999 ? b2 : b2)) :
            (ss(b1, 32, 0 - 1) != 999999999 ? b1 : b1)))) :
     ex == 4 ?
       (p >= e ? (ss(b1, 32, 0 - 1) != 999999999 ? b1 : b1) :
        (buf_byte(b1, p) == 93 ?
           after_value(ss(b1, 16, p + 1) + ss(b1, 40, sg(b1, 40) - 1) != 999999999 ? b1 : b1) :
           parse_value(b1))) :
     (p >= e ? (ss(b1, 32, 0 - 1) != 999999999 ? b1 : b1) :
      (let c = buf_byte(b1, p) in
       c == 93 ? after_value(ss(b1, 16, p + 1) + ss(b1, 40, sg(b1, 40) - 1) != 999999999 ? b1 : b1) :
       (c == 44 ? (ss(b1, 16, p + 1) + ss(b1, 80, 0) != 999999999 ? b1 : b1) :
        (ss(b1, 32, 0 - 1) != 999999999 ? b1 : b1)))))));

effect(mmap)
fn json_b1(b:int, _k:int) -> int = (sg(b, 32) != 0 || sg(b, 80) == 7) ? b : iterate(json_step, 64, b);

effect(mmap)
fn validate_slice(b:int, start:int, end_p:int) -> int =
  let z = ss(b, 16, start) + ss(b, 24, end_p) + ss(b, 32, 0) + ss(b, 40, 0) + ss(b, 80, 0) in
  let total = end_p - start + 32 in
  let b1 = z != 999999999 ? (total <= 128 ? iterate(json_step, total, b) : iterate(json_b1, (total + 63) / 64, b)) : b in
  sg(b1, 32) != 0 ? sg(b1, 32) : (sg(b1, 80) == 7 ? 0 : (0 - 1));

// --- NDJSON line loop ---
effect(mmap)
fn find_nl_step(b:int, _k:int) -> int =
  let p = sg(b, 128) in
  let t = sg(b, 0) in
  let z = (p < t && buf_byte(b, p) != 10) ? ss(b, 128, p + 1) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn skip_line_ws_step(b:int, _k:int) -> int =
  let p = sg(b, 16) in
  let e = sg(b, 128) in
  let z = (p < e && is_ws(buf_byte(b, p)) == 1) ? ss(b, 16, p + 1) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn ndjson_step(b:int, _k:int) -> int =
  (sg(b, 32) != 0 || sg(b, 120) >= sg(b, 0)) ? b :
  (let lstart = sg(b, 120) in
   let z0 = ss(b, 128, lstart) in
   let b1 = z0 != 999999999 ? iterate(find_nl_step, sg(b, 0) - lstart, b) : b in
   let lend = sg(b1, 128) in
   let nxt = (lend < sg(b1, 0) && buf_byte(b1, lend) == 10) ? (lend + 1) : lend in
   let lno = sg(b1, 104) + 1 in
   let z1 = ss(b1, 104, lno) + ss(b1, 16, lstart) in
   let b2 = z1 != 999999999 ? iterate(skip_line_ws_step, lend - lstart, b1) : b1 in
   sg(b2, 16) == lend ?
     (ss(b2, 120, nxt) != 999999999 ? b2 : b2) :
     (let rc = validate_slice(b2, lstart, lend) in
      rc != 0 ?
        (ss(b2, 32, rc) != 999999999 ? b2 : b2) :
        (ss(b2, 112, sg(b2, 112) + 1) + ss(b2, 120, nxt) != 999999999 ? b2 : b2)));

fn is_ndjson_flag(a:int) -> int =
  (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 110 &&
   cli_argv_byte(a, 3) == 100 && cli_argv_byte(a, 4) == 106 && cli_argv_byte(a, 5) == 115 &&
   cli_argv_byte(a, 6) == 111 && cli_argv_byte(a, 7) == 110 && cli_argv_byte(a, 8) == 0) ? 1 : 0;

effect(mmap, read, write)
fn main() -> int =
  let b = sys_mmap_rw(8388608) in
  let ac = cli_argc() in
  let is_nd = ac == 2 ? is_ndjson_flag(1) : 0 in
  (ac != 1 && is_nd != 1) ? emit_usage() :
  (let z0 = ss(b, 0, 0) + ss(b, 8, 0) + ss(b, 48, 0) in
   let b1 = z0 != 999999999 ? iterate(read_stdin_step, 16384, b) : b in
   sg(b1, 8) != 1 ? emit_stdin_limit() :
   (let len = sg(b1, 0) in
    is_nd == 0 ?
      (let rc = validate_slice(b1, 0, len) in
       rc != 0 ? emit_err(b1, rc, 1, len, 0) :
       (let z1 = ss(b1, 96, 0) in
        let b2 = z1 != 999999999 ? o_status_0(out_u64(o_bytes_key(o_ok_prefix(b1)), len)) : b1 in
        let w = flush_out(b2, 1) in
        w >= (0 - 1000000) ? 0 : 0)) :
      (let z1 = ss(b1, 120, 0) + ss(b1, 104, 0) + ss(b1, 112, 0) + ss(b1, 32, 0) in
       let b2 = z1 != 999999999 ? iterate(ndjson_step, len + 1, b1) : b1 in
       sg(b2, 32) != 0 ? emit_err(b2, sg(b2, 32), sg(b2, 104), len, 1) :
       (sg(b2, 112) == 0 ? emit_err(b2, 0 - 1, 1, len, 1) :
        (let z2 = ss(b2, 96, 0) in
         let b3 = z2 != 999999999 ? out_ch(out_ch(out_u64(o_bytes_key(out_u64(o_lines_key(o_ok_prefix(b2)), sg(b2, 112))), len), 125), 10) : b2 in
         let w = flush_out(b3, 1) in
         w >= (0 - 1000000) ? 0 : 0)))));
