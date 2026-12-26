// Pure-GS static zero-libc ELF64 validator for Caddy v2 caddy.json configs.
// Strict RFC 8259 JSON root object with allowlisted top-level keys (8):
//   0: admin, 1: logging, 2: storage, 3: apps, 4: tls, 5: http, 6: pki, 7: layer4
// Rejects unknown top-level keys, duplicate top-level keys, trailing commas, control bytes.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr_if(s:ints, cond:int, idx:int, val:int) -> ints = wr(s, cond == 1 ? idx : 7922, val);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn is_esc(c:int) -> int = (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116) ? 1 : 0;
fn is_val_delim(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13 || c == 44 || c == 125 || c == 93) ? 1 : 0;

fn kw_expected_byte(kid:int, pos:int) -> int =
  kid == 1 ? (pos == 0 ? 116 : pos == 1 ? 114 : pos == 2 ? 117 : pos == 3 ? 101 : 0) :
  kid == 2 ? (pos == 0 ? 102 : pos == 1 ? 97 : pos == 2 ? 108 : pos == 3 ? 115 : pos == 4 ? 101 : 0) :
  (pos == 0 ? 110 : pos == 1 ? 117 : pos == 2 ? 108 : pos == 3 ? 108 : 0);

fn kw_len(kid:int) -> int = kid == 2 ? 5 : 4;

fn pow2_bit(b:int) -> int =
  b == 0 ? 1 : b == 1 ? 2 : b == 2 ? 4 : b == 3 ? 8 :
  b == 4 ? 16 : b == 5 ? 32 : b == 6 ? 64 : b == 7 ? 128 : 0;

fn has_bit(mask:int, b:int) -> int =
  let p = pow2_bit(b) in
  p > 0 && ((mask / p) % 2) == 1 ? 1 : 0;

fn match_key(s:ints, klen:int) -> int =
  let c0 = rd(s, 1056) in
  let c1 = rd(s, 1057) in
  let c2 = rd(s, 1058) in
  let c3 = rd(s, 1059) in
  let c4 = rd(s, 1060) in
  let c5 = rd(s, 1061) in
  let c6 = rd(s, 1062) in
  let c7 = rd(s, 1063) in
  let c8 = rd(s, 1064) in
  let c9 = rd(s, 1065) in
  let c10 = rd(s, 1066) in
  let c11 = rd(s, 1067) in
  let c12 = rd(s, 1068) in
  let c13 = rd(s, 1069) in
  let c14 = rd(s, 1070) in
  let c15 = rd(s, 1071) in
  (klen == 5 && c0 == 97 && c1 == 100 && c2 == 109 && c3 == 105 && c4 == 110) ? 0 :
  (klen == 7 && c0 == 108 && c1 == 111 && c2 == 103 && c3 == 103 && c4 == 105 && c5 == 110 && c6 == 103) ? 1 :
  (klen == 7 && c0 == 115 && c1 == 116 && c2 == 111 && c3 == 114 && c4 == 97 && c5 == 103 && c6 == 101) ? 2 :
  (klen == 4 && c0 == 97 && c1 == 112 && c2 == 112 && c3 == 115) ? 3 :
  (klen == 3 && c0 == 116 && c1 == 108 && c2 == 115) ? 4 :
  (klen == 4 && c0 == 104 && c1 == 116 && c2 == 116 && c3 == 112) ? 5 :
  (klen == 3 && c0 == 112 && c1 == 107 && c2 == 105) ? 6 :
  (klen == 6 && c0 == 108 && c1 == 97 && c2 == 121 && c3 == 101 && c4 == 114 && c5 == 52) ? 7 :
  -1;

fn fail_if(s:ints, cond:int, code:int) -> ints =
  let cur = rd(s, 7901) in
  let do_set = (cond == 1 && cur == 0) ? 1 : 0 in
  let s1 = wr_if(s, do_set, 7915, code) in
  wr_if(s1, do_set, 7901, code);

fn push_container(s:ints, kind:int, next_ph:int) -> ints =
  let d = rd(s, 7904) in
  let full = d >= 16 ? 1 : 0 in
  let ok = full == 0 ? 1 : 0 in
  let s1 = fail_if(s, full, 12) in
  let s2 = wr_if(s1, ok, 1024 + (ok == 1 ? d : 0), kind) in
  let s3 = wr_if(s2, ok, 7904, d + 1) in
  wr_if(s3, ok, 7903, next_ph);

fn pop_container(s:ints, expect_kind:int) -> ints =
  let d = rd(s, 7904) in
  let empty = d <= 0 ? 1 : 0 in
  let top_kind = empty == 0 ? rd(s, 1024 + d - 1) : 0 in
  let mismatch = (empty == 0 && top_kind != expect_kind) ? 1 : 0 in
  let ok = (empty == 0 && mismatch == 0) ? 1 : 0 in
  let nd = ok == 1 ? d - 1 : d in
  let pkind = (ok == 1 && nd > 0) ? rd(s, 1024 + nd - 1) : 0 in
  let np = (nd <= 0) ? 15 : (pkind == 1 ? 6 : 9) in
  let s1 = fail_if(s, empty, 10) in
  let s2 = fail_if(s1, mismatch, 11) in
  let s3 = wr_if(s2, ok, 7904, nd) in
  wr_if(s3, ok, 7903, np);

fn after_val_phase(s:ints) -> int =
  let d = rd(s, 7904) in
  d <= 0 ? 15 : (rd(s, 1024 + d - 1) == 1 ? 6 : 9);

fn start_value(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 123 ? push_container(s, 1, 1) :
  b == 91 ? push_container(s, 2, 7) :
  b == 34 ? wr(s, 7903, 10) :
  b == 116 ? (let s1 = wr(s, 7911, 1) in let s2 = wr(s1, 7912, 1) in wr(s2, 7903, 14)) :
  b == 102 ? (let s1 = wr(s, 7911, 2) in let s2 = wr(s1, 7912, 1) in wr(s2, 7903, 14)) :
  b == 110 ? (let s1 = wr(s, 7911, 3) in let s2 = wr(s1, 7912, 1) in wr(s2, 7903, 14)) :
  b == 45 ? (let s1 = wr(s, 7913, 0) in wr(s1, 7903, 13)) :
  b == 48 ? (let s1 = wr(s, 7913, 1) in wr(s1, 7903, 13)) :
  (b >= 49 && b <= 57) ? (let s1 = wr(s, 7913, 2) in wr(s1, 7903, 13)) :
  fail_if(s, 1, 20);

fn finish_key(s:ints) -> ints =
  let is_top = rd(s, 7908) in
  let klen = rd(s, 7906) in
  let kid = is_top == 1 ? match_key(s, klen) : -2 in
  let bad_top = (is_top == 1 && kid < 0) ? 1 : 0 in
  let mask = rd(s, 7905) in
  let dup = (is_top == 1 && kid >= 0 && has_bit(mask, kid) == 1) ? 1 : 0 in
  let ok_top = (is_top == 1 && bad_top == 0 && dup == 0) ? 1 : 0 in
  let add_bit = ok_top == 1 ? pow2_bit(kid) : 0 in
  let tc = rd(s, 7914) in
  let ok_any = (is_top == 0 || ok_top == 1) ? 1 : 0 in
  let s1 = fail_if(s, bad_top, 30) in
  let s2 = fail_if(s1, dup, 31) in
  let s3 = wr_if(s2, ok_top, 7905, mask + add_bit) in
  let s4 = wr_if(s3, ok_top, 7914, tc + 1) in
  wr_if(s4, ok_any, 7903, 4);

fn step_after_delim(s:ints, b:int) -> ints =
  let np = after_val_phase(s) in
  let s1 = wr(s, 7903, np) in
  is_ws(b) == 1 ? s1 :
  b == 44 ? (np == 6 ? wr(s1, 7903, 2) : np == 9 ? wr(s1, 7903, 8) : fail_if(s1, 1, 40)) :
  b == 125 ? (np == 6 ? pop_container(s1, 1) : fail_if(s1, 1, 41)) :
  b == 93 ? (np == 9 ? pop_container(s1, 2) : fail_if(s1, 1, 42)) :
  fail_if(s1, 1, 43);

fn step_num(s:ints, b:int) -> ints =
  let ns = rd(s, 7913) in
  ns == 0 ? (b == 48 ? wr(s, 7913, 1) : (b >= 49 && b <= 57) ? wr(s, 7913, 2) : fail_if(s, 1, 50)) :
  ns == 1 ? (b == 46 ? wr(s, 7913, 3) : (b == 101 || b == 69) ? wr(s, 7913, 5) : is_val_delim(b) == 1 ? step_after_delim(s, b) : fail_if(s, 1, 51)) :
  ns == 2 ? (is_digit(b) == 1 ? s : b == 46 ? wr(s, 7913, 3) : (b == 101 || b == 69) ? wr(s, 7913, 5) : is_val_delim(b) == 1 ? step_after_delim(s, b) : fail_if(s, 1, 52)) :
  ns == 3 ? (is_digit(b) == 1 ? wr(s, 7913, 4) : fail_if(s, 1, 53)) :
  ns == 4 ? (is_digit(b) == 1 ? s : (b == 101 || b == 69) ? wr(s, 7913, 5) : is_val_delim(b) == 1 ? step_after_delim(s, b) : fail_if(s, 1, 54)) :
  ns == 5 ? ((b == 43 || b == 45) ? wr(s, 7913, 6) : is_digit(b) == 1 ? wr(s, 7913, 7) : fail_if(s, 1, 55)) :
  ns == 6 ? (is_digit(b) == 1 ? wr(s, 7913, 7) : fail_if(s, 1, 56)) :
  (is_digit(b) == 1 ? s : is_val_delim(b) == 1 ? step_after_delim(s, b) : fail_if(s, 1, 57));

fn step_key_str(s:ints, b:int) -> ints =
  b == 34 ? finish_key(s) :
  b == 92 ? (let s1 = wr(s, 7909, 3) in wr(s1, 7903, 11)) :
  (let kl = rd(s, 7906) in
   let do_store = kl < 32 ? 1 : 0 in
   let s1 = wr_if(s, do_store, 1056 + (do_store == 1 ? kl : 0), b) in
   wr(s1, 7906, kl + 1));

fn step_val_str(s:ints, b:int) -> ints =
  b == 34 ? (let np = after_val_phase(s) in wr(s, 7903, np)) :
  b == 92 ? (let s1 = wr(s, 7909, 10) in wr(s1, 7903, 11)) :
  s;

fn step_esc(s:ints, b:int) -> ints =
  b == 117 ? (let s1 = wr(s, 7910, 4) in wr(s1, 7903, 12)) :
  is_esc(b) == 1 ? (let ret = rd(s, 7909) in wr(s, 7903, ret)) :
  fail_if(s, 1, 60);

fn step_uhex(s:ints, b:int) -> ints =
  is_hex(b) == 1 ?
    (let rem = rd(s, 7910) - 1 in
     let ret = rd(s, 7909) in
     let s1 = wr(s, 7910, rem) in
     wr_if(s1, rem <= 0 ? 1 : 0, 7903, ret)) :
  fail_if(s, 1, 61);

fn step_kw(s:ints, b:int) -> ints =
  let kid = rd(s, 7911) in
  let pos = rd(s, 7912) in
  let exp = kw_expected_byte(kid, pos) in
  let np = pos + 1 in
  let done = np == kw_len(kid) ? 1 : 0 in
  let ap = after_val_phase(s) in
  b == exp ?
    (done == 1 ? wr(s, 7903, ap) : wr(s, 7912, np)) :
  fail_if(s, 1, 70);

fn begin_key(s:ints) -> ints =
  let d = rd(s, 7904) in
  let is_top = d == 1 ? 1 : 0 in
  let s1 = wr(s, 7906, 0) in
  let s2 = wr(s1, 7908, is_top) in
  wr(s2, 7903, 3);

fn step_in_str(s:ints, ph:int, b:int) -> ints =
  b < 32 ? fail_if(s, 1, 2) :
  ph == 3 ? step_key_str(s, b) :
  ph == 10 ? step_val_str(s, b) :
  ph == 11 ? step_esc(s, b) :
  step_uhex(s, b);

fn step_out_str(s:ints, ph:int, b:int) -> ints =
  (b < 32 && is_ws(b) == 0) ? fail_if(s, 1, 3) :
  ph == 0 ? (is_ws(b) == 1 ? s : b == 123 ? push_container(s, 1, 1) : fail_if(s, 1, 4)) :
  ph == 1 ? (is_ws(b) == 1 ? s : b == 125 ? pop_container(s, 1) : b == 34 ? begin_key(s) : fail_if(s, 1, 5)) :
  ph == 2 ? (is_ws(b) == 1 ? s : b == 34 ? begin_key(s) : fail_if(s, 1, 6)) :
  ph == 4 ? (is_ws(b) == 1 ? s : b == 58 ? wr(s, 7903, 5) : fail_if(s, 1, 7)) :
  ph == 5 ? start_value(s, b) :
  ph == 6 ? (is_ws(b) == 1 ? s : b == 44 ? wr(s, 7903, 2) : b == 125 ? pop_container(s, 1) : fail_if(s, 1, 8)) :
  ph == 7 ? (is_ws(b) == 1 ? s : b == 93 ? pop_container(s, 2) : start_value(s, b)) :
  ph == 8 ? (is_ws(b) == 1 ? s : b == 93 ? fail_if(s, 1, 9) : start_value(s, b)) :
  ph == 9 ? (is_ws(b) == 1 ? s : b == 44 ? wr(s, 7903, 8) : b == 93 ? pop_container(s, 2) : fail_if(s, 1, 13)) :
  ph == 13 ? step_num(s, b) :
  ph == 14 ? step_kw(s, b) :
  (is_ws(b) == 1 ? s : fail_if(s, 1, 80));

fn scan_step(s:ints, i:int, ln:int) -> ints =
  let err = rd(s, 7901) in
  let ph = rd(s, 7903) in
  let b = rd(s, i) in
  (err != 0 || i >= ln) ? s :
  (b < 0 || b > 255) ? fail_if(s, 1, 1) :
  (ph == 3 || ph == 10 || ph == 11 || ph == 12) ? step_in_str(s, ph, b) :
  step_out_str(s, ph, b);

fn validate(s:ints) -> ints =
  let ln = rd(s, 7900) in
  let s1 = wr(s, 7901, 0) in
  let s2 = wr(s1, 7902, 0) in
  let s3 = wr(s2, 7903, 0) in
  let s4 = wr(s3, 7904, 0) in
  let s5 = wr(s4, 7905, 0) in
  let s6 = wr(s5, 7906, 0) in
  let s7 = wr(s6, 7908, 0) in
  let s8 = wr(s7, 7914, 0) in
  let s9 = wr(s8, 7915, 0) in
  let sa = iterate(scan_step, ln, s9, ln) in
  let err = rd(sa, 7901) in
  let ph = rd(sa, 7903) in
  let d = rd(sa, 7904) in
  let ok = (err == 0 && ph == 15 && d == 0) ? 1 : 0 in
  wr(sa, 7902, ok);

fn rec_test(s:ints, tid:int, exp:int) -> ints =
  let got = rd(s, 7902) in
  let pass = got == exp ? 1 : 0 in
  wr(s, 8000 + tid, pass);

// T00_empty_obj expect=1
fn load_t0(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 125) in
  wr(b1, 7900, 2);

// T01_ws_empty_obj expect=1
fn load_t1(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 9) in
  let b3 = wr(b2, 3, 13) in
  let b4 = wr(b3, 4, 10) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 123) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 13) in
  let b9 = wr(b8, 9, 10) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 32) in
  wr(b13, 7900, 14);

// T02_admin_disabled expect=1
fn load_t2(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 100) in
  let b12 = wr(b11, 12, 105) in
  let b13 = wr(b12, 13, 115) in
  let b14 = wr(b13, 14, 97) in
  let b15 = wr(b14, 15, 98) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 101) in
  let b18 = wr(b17, 18, 100) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 58) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 117) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 125) in
  let b26 = wr(b25, 26, 125) in
  wr(b26, 7900, 27);

// T03_admin_listen expect=1
fn load_t3(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 108) in
  let b12 = wr(b11, 12, 105) in
  let b13 = wr(b12, 13, 115) in
  let b14 = wr(b13, 14, 116) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 58) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 108) in
  let b21 = wr(b20, 21, 111) in
  let b22 = wr(b21, 22, 99) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 108) in
  let b25 = wr(b24, 25, 104) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 115) in
  let b28 = wr(b27, 28, 116) in
  let b29 = wr(b28, 29, 58) in
  let b30 = wr(b29, 30, 50) in
  let b31 = wr(b30, 31, 48) in
  let b32 = wr(b31, 32, 49) in
  let b33 = wr(b32, 33, 57) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 125) in
  let b36 = wr(b35, 36, 125) in
  wr(b36, 7900, 37);

// T04_logging_basic expect=1
fn load_t4(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 103) in
  let b5 = wr(b4, 5, 103) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 103) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 58) in
  let b11 = wr(b10, 11, 123) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 111) in
  let b15 = wr(b14, 15, 103) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 58) in
  let b19 = wr(b18, 19, 123) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 100) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 102) in
  let b24 = wr(b23, 24, 97) in
  let b25 = wr(b24, 25, 117) in
  let b26 = wr(b25, 26, 108) in
  let b27 = wr(b26, 27, 116) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 58) in
  let b30 = wr(b29, 30, 123) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 108) in
  let b33 = wr(b32, 33, 101) in
  let b34 = wr(b33, 34, 118) in
  let b35 = wr(b34, 35, 101) in
  let b36 = wr(b35, 36, 108) in
  let b37 = wr(b36, 37, 34) in
  let b38 = wr(b37, 38, 58) in
  let b39 = wr(b38, 39, 34) in
  let b40 = wr(b39, 40, 73) in
  let b41 = wr(b40, 41, 78) in
  let b42 = wr(b41, 42, 70) in
  let b43 = wr(b42, 43, 79) in
  let b44 = wr(b43, 44, 34) in
  let b45 = wr(b44, 45, 125) in
  let b46 = wr(b45, 46, 125) in
  let b47 = wr(b46, 47, 125) in
  let b48 = wr(b47, 48, 125) in
  wr(b48, 7900, 49);

// T05_storage_fs expect=1
fn load_t5(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 103) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 58) in
  let b11 = wr(b10, 11, 123) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 109) in
  let b14 = wr(b13, 14, 111) in
  let b15 = wr(b14, 15, 100) in
  let b16 = wr(b15, 16, 117) in
  let b17 = wr(b16, 17, 108) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 58) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 102) in
  let b23 = wr(b22, 23, 105) in
  let b24 = wr(b23, 24, 108) in
  let b25 = wr(b24, 25, 101) in
  let b26 = wr(b25, 26, 95) in
  let b27 = wr(b26, 27, 115) in
  let b28 = wr(b27, 28, 121) in
  let b29 = wr(b28, 29, 115) in
  let b30 = wr(b29, 30, 116) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 109) in
  let b33 = wr(b32, 33, 34) in
  let b34 = wr(b33, 34, 44) in
  let b35 = wr(b34, 35, 34) in
  let b36 = wr(b35, 36, 114) in
  let b37 = wr(b36, 37, 111) in
  let b38 = wr(b37, 38, 111) in
  let b39 = wr(b38, 39, 116) in
  let b40 = wr(b39, 40, 34) in
  let b41 = wr(b40, 41, 58) in
  let b42 = wr(b41, 42, 34) in
  let b43 = wr(b42, 43, 47) in
  let b44 = wr(b43, 44, 118) in
  let b45 = wr(b44, 45, 97) in
  let b46 = wr(b45, 46, 114) in
  let b47 = wr(b46, 47, 47) in
  let b48 = wr(b47, 48, 108) in
  let b49 = wr(b48, 49, 105) in
  let b50 = wr(b49, 50, 98) in
  let b51 = wr(b50, 51, 47) in
  let b52 = wr(b51, 52, 99) in
  let b53 = wr(b52, 53, 97) in
  let b54 = wr(b53, 54, 100) in
  let b55 = wr(b54, 55, 100) in
  let b56 = wr(b55, 56, 121) in
  let b57 = wr(b56, 57, 34) in
  let b58 = wr(b57, 58, 125) in
  let b59 = wr(b58, 59, 125) in
  wr(b59, 7900, 60);

// T06_apps_http expect=1
fn load_t6(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 104) in
  let b11 = wr(b10, 11, 116) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 112) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 58) in
  let b16 = wr(b15, 16, 123) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 115) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 114) in
  let b21 = wr(b20, 21, 118) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 114) in
  let b24 = wr(b23, 24, 115) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 58) in
  let b27 = wr(b26, 27, 123) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 115) in
  let b30 = wr(b29, 30, 114) in
  let b31 = wr(b30, 31, 118) in
  let b32 = wr(b31, 32, 48) in
  let b33 = wr(b32, 33, 34) in
  let b34 = wr(b33, 34, 58) in
  let b35 = wr(b34, 35, 123) in
  let b36 = wr(b35, 36, 34) in
  let b37 = wr(b36, 37, 108) in
  let b38 = wr(b37, 38, 105) in
  let b39 = wr(b38, 39, 115) in
  let b40 = wr(b39, 40, 116) in
  let b41 = wr(b40, 41, 101) in
  let b42 = wr(b41, 42, 110) in
  let b43 = wr(b42, 43, 34) in
  let b44 = wr(b43, 44, 58) in
  let b45 = wr(b44, 45, 91) in
  let b46 = wr(b45, 46, 34) in
  let b47 = wr(b46, 47, 58) in
  let b48 = wr(b47, 48, 52) in
  let b49 = wr(b48, 49, 52) in
  let b50 = wr(b49, 50, 51) in
  let b51 = wr(b50, 51, 34) in
  let b52 = wr(b51, 52, 93) in
  let b53 = wr(b52, 53, 125) in
  let b54 = wr(b53, 54, 125) in
  let b55 = wr(b54, 55, 125) in
  let b56 = wr(b55, 56, 125) in
  let b57 = wr(b56, 57, 125) in
  wr(b57, 7900, 58);

// T07_tls_obj expect=1
fn load_t7(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 108) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 58) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 97) in
  let b10 = wr(b9, 10, 117) in
  let b11 = wr(b10, 11, 116) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 109) in
  let b14 = wr(b13, 14, 97) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 111) in
  let b18 = wr(b17, 18, 110) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 58) in
  let b21 = wr(b20, 21, 123) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 112) in
  let b24 = wr(b23, 24, 111) in
  let b25 = wr(b24, 25, 108) in
  let b26 = wr(b25, 26, 105) in
  let b27 = wr(b26, 27, 99) in
  let b28 = wr(b27, 28, 105) in
  let b29 = wr(b28, 29, 101) in
  let b30 = wr(b29, 30, 115) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 58) in
  let b33 = wr(b32, 33, 91) in
  let b34 = wr(b33, 34, 93) in
  let b35 = wr(b34, 35, 125) in
  let b36 = wr(b35, 36, 125) in
  let b37 = wr(b36, 37, 125) in
  wr(b37, 7900, 38);

// T08_http_obj expect=1
fn load_t8(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 112) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 115) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 118) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 114) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 58) in
  let b19 = wr(b18, 19, 123) in
  let b20 = wr(b19, 20, 125) in
  let b21 = wr(b20, 21, 125) in
  let b22 = wr(b21, 22, 125) in
  wr(b22, 7900, 23);

// T09_pki_obj expect=1
fn load_t9(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 112) in
  let b3 = wr(b2, 3, 107) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 58) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 114) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 105) in
  let b14 = wr(b13, 14, 102) in
  let b15 = wr(b14, 15, 105) in
  let b16 = wr(b15, 16, 99) in
  let b17 = wr(b16, 17, 97) in
  let b18 = wr(b17, 18, 116) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 95) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 117) in
  let b23 = wr(b22, 23, 116) in
  let b24 = wr(b23, 24, 104) in
  let b25 = wr(b24, 25, 111) in
  let b26 = wr(b25, 26, 114) in
  let b27 = wr(b26, 27, 105) in
  let b28 = wr(b27, 28, 116) in
  let b29 = wr(b28, 29, 105) in
  let b30 = wr(b29, 30, 101) in
  let b31 = wr(b30, 31, 115) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 58) in
  let b34 = wr(b33, 34, 123) in
  let b35 = wr(b34, 35, 34) in
  let b36 = wr(b35, 36, 108) in
  let b37 = wr(b36, 37, 111) in
  let b38 = wr(b37, 38, 99) in
  let b39 = wr(b38, 39, 97) in
  let b40 = wr(b39, 40, 108) in
  let b41 = wr(b40, 41, 34) in
  let b42 = wr(b41, 42, 58) in
  let b43 = wr(b42, 43, 123) in
  let b44 = wr(b43, 44, 34) in
  let b45 = wr(b44, 45, 110) in
  let b46 = wr(b45, 46, 97) in
  let b47 = wr(b46, 47, 109) in
  let b48 = wr(b47, 48, 101) in
  let b49 = wr(b48, 49, 34) in
  let b50 = wr(b49, 50, 58) in
  let b51 = wr(b50, 51, 34) in
  let b52 = wr(b51, 52, 76) in
  let b53 = wr(b52, 53, 111) in
  let b54 = wr(b53, 54, 99) in
  let b55 = wr(b54, 55, 97) in
  let b56 = wr(b55, 56, 108) in
  let b57 = wr(b56, 57, 34) in
  let b58 = wr(b57, 58, 125) in
  let b59 = wr(b58, 59, 125) in
  let b60 = wr(b59, 60, 125) in
  let b61 = wr(b60, 61, 125) in
  wr(b61, 7900, 62);

// T10_layer4_obj expect=1
fn load_t10(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 121) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 114) in
  let b7 = wr(b6, 7, 52) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 114) in
  let b15 = wr(b14, 15, 118) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 114) in
  let b18 = wr(b17, 18, 115) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 58) in
  let b21 = wr(b20, 21, 123) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 115) in
  let b24 = wr(b23, 24, 48) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 58) in
  let b27 = wr(b26, 27, 123) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 108) in
  let b30 = wr(b29, 30, 105) in
  let b31 = wr(b30, 31, 115) in
  let b32 = wr(b31, 32, 116) in
  let b33 = wr(b32, 33, 101) in
  let b34 = wr(b33, 34, 110) in
  let b35 = wr(b34, 35, 34) in
  let b36 = wr(b35, 36, 58) in
  let b37 = wr(b36, 37, 91) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 58) in
  let b40 = wr(b39, 40, 56) in
  let b41 = wr(b40, 41, 48) in
  let b42 = wr(b41, 42, 56) in
  let b43 = wr(b42, 43, 48) in
  let b44 = wr(b43, 44, 34) in
  let b45 = wr(b44, 45, 93) in
  let b46 = wr(b45, 46, 44) in
  let b47 = wr(b46, 47, 34) in
  let b48 = wr(b47, 48, 114) in
  let b49 = wr(b48, 49, 111) in
  let b50 = wr(b49, 50, 117) in
  let b51 = wr(b50, 51, 116) in
  let b52 = wr(b51, 52, 101) in
  let b53 = wr(b52, 53, 115) in
  let b54 = wr(b53, 54, 34) in
  let b55 = wr(b54, 55, 58) in
  let b56 = wr(b55, 56, 91) in
  let b57 = wr(b56, 57, 93) in
  let b58 = wr(b57, 58, 125) in
  let b59 = wr(b58, 59, 125) in
  let b60 = wr(b59, 60, 125) in
  let b61 = wr(b60, 61, 125) in
  wr(b61, 7900, 62);

// T11_all_8_keys expect=1
fn load_t11(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  let b11 = wr(b10, 11, 44) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 111) in
  let b15 = wr(b14, 15, 103) in
  let b16 = wr(b15, 16, 103) in
  let b17 = wr(b16, 17, 105) in
  let b18 = wr(b17, 18, 110) in
  let b19 = wr(b18, 19, 103) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 58) in
  let b22 = wr(b21, 22, 123) in
  let b23 = wr(b22, 23, 125) in
  let b24 = wr(b23, 24, 44) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 115) in
  let b27 = wr(b26, 27, 116) in
  let b28 = wr(b27, 28, 111) in
  let b29 = wr(b28, 29, 114) in
  let b30 = wr(b29, 30, 97) in
  let b31 = wr(b30, 31, 103) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 34) in
  let b34 = wr(b33, 34, 58) in
  let b35 = wr(b34, 35, 123) in
  let b36 = wr(b35, 36, 125) in
  let b37 = wr(b36, 37, 44) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 97) in
  let b40 = wr(b39, 40, 112) in
  let b41 = wr(b40, 41, 112) in
  let b42 = wr(b41, 42, 115) in
  let b43 = wr(b42, 43, 34) in
  let b44 = wr(b43, 44, 58) in
  let b45 = wr(b44, 45, 123) in
  let b46 = wr(b45, 46, 125) in
  let b47 = wr(b46, 47, 44) in
  let b48 = wr(b47, 48, 34) in
  let b49 = wr(b48, 49, 116) in
  let b50 = wr(b49, 50, 108) in
  let b51 = wr(b50, 51, 115) in
  let b52 = wr(b51, 52, 34) in
  let b53 = wr(b52, 53, 58) in
  let b54 = wr(b53, 54, 123) in
  let b55 = wr(b54, 55, 125) in
  let b56 = wr(b55, 56, 44) in
  let b57 = wr(b56, 57, 34) in
  let b58 = wr(b57, 58, 104) in
  let b59 = wr(b58, 59, 116) in
  let b60 = wr(b59, 60, 116) in
  let b61 = wr(b60, 61, 112) in
  let b62 = wr(b61, 62, 34) in
  let b63 = wr(b62, 63, 58) in
  let b64 = wr(b63, 64, 123) in
  let b65 = wr(b64, 65, 125) in
  let b66 = wr(b65, 66, 44) in
  let b67 = wr(b66, 67, 34) in
  let b68 = wr(b67, 68, 112) in
  let b69 = wr(b68, 69, 107) in
  let b70 = wr(b69, 70, 105) in
  let b71 = wr(b70, 71, 34) in
  let b72 = wr(b71, 72, 58) in
  let b73 = wr(b72, 73, 123) in
  let b74 = wr(b73, 74, 125) in
  let b75 = wr(b74, 75, 44) in
  let b76 = wr(b75, 76, 34) in
  let b77 = wr(b76, 77, 108) in
  let b78 = wr(b77, 78, 97) in
  let b79 = wr(b78, 79, 121) in
  let b80 = wr(b79, 80, 101) in
  let b81 = wr(b80, 81, 114) in
  let b82 = wr(b81, 82, 52) in
  let b83 = wr(b82, 83, 34) in
  let b84 = wr(b83, 84, 58) in
  let b85 = wr(b84, 85, 123) in
  let b86 = wr(b85, 86, 125) in
  let b87 = wr(b86, 87, 125) in
  wr(b87, 7900, 88);

// T12_nested_array_mixed expect=1
fn load_t12(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 114) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 58) in
  let b15 = wr(b14, 15, 91) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 44) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 45) in
  let b20 = wr(b19, 20, 50) in
  let b21 = wr(b20, 21, 46) in
  let b22 = wr(b21, 22, 53) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 43) in
  let b25 = wr(b24, 25, 51) in
  let b26 = wr(b25, 26, 44) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 48) in
  let b29 = wr(b28, 29, 44) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 116) in
  let b32 = wr(b31, 32, 114) in
  let b33 = wr(b32, 33, 117) in
  let b34 = wr(b33, 34, 101) in
  let b35 = wr(b34, 35, 44) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 102) in
  let b38 = wr(b37, 38, 97) in
  let b39 = wr(b38, 39, 108) in
  let b40 = wr(b39, 40, 115) in
  let b41 = wr(b40, 41, 101) in
  let b42 = wr(b41, 42, 44) in
  let b43 = wr(b42, 43, 32) in
  let b44 = wr(b43, 44, 110) in
  let b45 = wr(b44, 45, 117) in
  let b46 = wr(b45, 46, 108) in
  let b47 = wr(b46, 47, 108) in
  let b48 = wr(b47, 48, 44) in
  let b49 = wr(b48, 49, 32) in
  let b50 = wr(b49, 50, 34) in
  let b51 = wr(b50, 51, 104) in
  let b52 = wr(b51, 52, 105) in
  let b53 = wr(b52, 53, 34) in
  let b54 = wr(b53, 54, 44) in
  let b55 = wr(b54, 55, 32) in
  let b56 = wr(b55, 56, 123) in
  let b57 = wr(b56, 57, 125) in
  let b58 = wr(b57, 58, 93) in
  let b59 = wr(b58, 59, 125) in
  let b60 = wr(b59, 60, 125) in
  wr(b60, 7900, 61);

// T13_string_escapes expect=1
fn load_t13(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 58) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 92) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 98) in
  let b22 = wr(b21, 22, 92) in
  let b23 = wr(b22, 23, 92) in
  let b24 = wr(b23, 24, 99) in
  let b25 = wr(b24, 25, 92) in
  let b26 = wr(b25, 26, 47) in
  let b27 = wr(b26, 27, 100) in
  let b28 = wr(b27, 28, 92) in
  let b29 = wr(b28, 29, 98) in
  let b30 = wr(b29, 30, 101) in
  let b31 = wr(b30, 31, 92) in
  let b32 = wr(b31, 32, 102) in
  let b33 = wr(b32, 33, 102) in
  let b34 = wr(b33, 34, 92) in
  let b35 = wr(b34, 35, 110) in
  let b36 = wr(b35, 36, 103) in
  let b37 = wr(b36, 37, 92) in
  let b38 = wr(b37, 38, 114) in
  let b39 = wr(b38, 39, 104) in
  let b40 = wr(b39, 40, 92) in
  let b41 = wr(b40, 41, 116) in
  let b42 = wr(b41, 42, 105) in
  let b43 = wr(b42, 43, 92) in
  let b44 = wr(b43, 44, 117) in
  let b45 = wr(b44, 45, 48) in
  let b46 = wr(b45, 46, 48) in
  let b47 = wr(b46, 47, 52) in
  let b48 = wr(b47, 48, 49) in
  let b49 = wr(b48, 49, 34) in
  let b50 = wr(b49, 50, 125) in
  let b51 = wr(b50, 51, 125) in
  wr(b51, 7900, 52);

// T14_unicode_hex_upper_lower expect=1
fn load_t14(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 117) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 58) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 92) in
  let b16 = wr(b15, 16, 117) in
  let b17 = wr(b16, 17, 48) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 65) in
  let b20 = wr(b19, 20, 102) in
  let b21 = wr(b20, 21, 92) in
  let b22 = wr(b21, 22, 117) in
  let b23 = wr(b22, 23, 49) in
  let b24 = wr(b23, 24, 50) in
  let b25 = wr(b24, 25, 51) in
  let b26 = wr(b25, 26, 52) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 125) in
  let b29 = wr(b28, 29, 125) in
  wr(b29, 7900, 30);

// T15_crlf_multiline expect=1
fn load_t15(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 13) in
  let b2 = wr(b1, 2, 10) in
  let b3 = wr(b2, 3, 32) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 100) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 105) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 58) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 123) in
  let b15 = wr(b14, 15, 13) in
  let b16 = wr(b15, 16, 10) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 108) in
  let b23 = wr(b22, 23, 105) in
  let b24 = wr(b23, 24, 115) in
  let b25 = wr(b24, 25, 116) in
  let b26 = wr(b25, 26, 101) in
  let b27 = wr(b26, 27, 110) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 58) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 58) in
  let b33 = wr(b32, 33, 50) in
  let b34 = wr(b33, 34, 48) in
  let b35 = wr(b34, 35, 49) in
  let b36 = wr(b35, 36, 57) in
  let b37 = wr(b36, 37, 34) in
  let b38 = wr(b37, 38, 13) in
  let b39 = wr(b38, 39, 10) in
  let b40 = wr(b39, 40, 32) in
  let b41 = wr(b40, 41, 32) in
  let b42 = wr(b41, 42, 125) in
  let b43 = wr(b42, 43, 44) in
  let b44 = wr(b43, 44, 13) in
  let b45 = wr(b44, 45, 10) in
  let b46 = wr(b45, 46, 32) in
  let b47 = wr(b46, 47, 32) in
  let b48 = wr(b47, 48, 34) in
  let b49 = wr(b48, 49, 97) in
  let b50 = wr(b49, 50, 112) in
  let b51 = wr(b50, 51, 112) in
  let b52 = wr(b51, 52, 115) in
  let b53 = wr(b52, 53, 34) in
  let b54 = wr(b53, 54, 58) in
  let b55 = wr(b54, 55, 32) in
  let b56 = wr(b55, 56, 123) in
  let b57 = wr(b56, 57, 125) in
  let b58 = wr(b57, 58, 13) in
  let b59 = wr(b58, 59, 10) in
  let b60 = wr(b59, 60, 125) in
  let b61 = wr(b60, 61, 13) in
  let b62 = wr(b61, 62, 10) in
  wr(b62, 7900, 63);

// T16_negative_zero_exp expect=1
fn load_t16(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 112) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 120) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 58) in
  let b13 = wr(b12, 13, 45) in
  let b14 = wr(b13, 14, 48) in
  let b15 = wr(b14, 15, 44) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 121) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 58) in
  let b20 = wr(b19, 20, 49) in
  let b21 = wr(b20, 21, 69) in
  let b22 = wr(b21, 22, 45) in
  let b23 = wr(b22, 23, 50) in
  let b24 = wr(b23, 24, 44) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 122) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 58) in
  let b29 = wr(b28, 29, 51) in
  let b30 = wr(b29, 30, 46) in
  let b31 = wr(b30, 31, 49) in
  let b32 = wr(b31, 32, 52) in
  let b33 = wr(b32, 33, 125) in
  let b34 = wr(b33, 34, 125) in
  wr(b34, 7900, 35);

// T17_empty_nested_arr_obj expect=1
fn load_t17(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 58) in
  let b13 = wr(b12, 13, 91) in
  let b14 = wr(b13, 14, 93) in
  let b15 = wr(b14, 15, 44) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 98) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 58) in
  let b20 = wr(b19, 20, 91) in
  let b21 = wr(b20, 21, 123) in
  let b22 = wr(b21, 22, 125) in
  let b23 = wr(b22, 23, 44) in
  let b24 = wr(b23, 24, 91) in
  let b25 = wr(b24, 25, 93) in
  let b26 = wr(b25, 26, 93) in
  let b27 = wr(b26, 27, 125) in
  let b28 = wr(b27, 28, 125) in
  wr(b28, 7900, 29);

// T18_nested_dup_ok_diff_top expect=1
fn load_t18(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 58) in
  let b13 = wr(b12, 13, 49) in
  let b14 = wr(b13, 14, 44) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 97) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 58) in
  let b19 = wr(b18, 19, 50) in
  let b20 = wr(b19, 20, 125) in
  let b21 = wr(b20, 21, 44) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 100) in
  let b25 = wr(b24, 25, 109) in
  let b26 = wr(b25, 26, 105) in
  let b27 = wr(b26, 27, 110) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 58) in
  let b30 = wr(b29, 30, 123) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 97) in
  let b33 = wr(b32, 33, 34) in
  let b34 = wr(b33, 34, 58) in
  let b35 = wr(b34, 35, 51) in
  let b36 = wr(b35, 36, 125) in
  let b37 = wr(b36, 37, 125) in
  wr(b37, 7900, 38);

// T19_nested_unknown_key_ok expect=1
fn load_t19(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 99) in
  let b11 = wr(b10, 11, 117) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 111) in
  let b15 = wr(b14, 15, 109) in
  let b16 = wr(b15, 16, 95) in
  let b17 = wr(b16, 17, 112) in
  let b18 = wr(b17, 18, 108) in
  let b19 = wr(b18, 19, 117) in
  let b20 = wr(b19, 20, 103) in
  let b21 = wr(b20, 21, 105) in
  let b22 = wr(b21, 22, 110) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 58) in
  let b25 = wr(b24, 25, 123) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 97) in
  let b30 = wr(b29, 30, 98) in
  let b31 = wr(b30, 31, 108) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 100) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 58) in
  let b36 = wr(b35, 36, 116) in
  let b37 = wr(b36, 37, 114) in
  let b38 = wr(b37, 38, 117) in
  let b39 = wr(b38, 39, 101) in
  let b40 = wr(b39, 40, 125) in
  let b41 = wr(b40, 41, 125) in
  let b42 = wr(b41, 42, 125) in
  wr(b42, 7900, 43);

// T20_scalar_bool_null_top expect=1
fn load_t20(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 102) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 108) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 44) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 111) in
  let b18 = wr(b17, 18, 103) in
  let b19 = wr(b18, 19, 103) in
  let b20 = wr(b19, 20, 105) in
  let b21 = wr(b20, 21, 110) in
  let b22 = wr(b21, 22, 103) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 58) in
  let b25 = wr(b24, 25, 110) in
  let b26 = wr(b25, 26, 117) in
  let b27 = wr(b26, 27, 108) in
  let b28 = wr(b27, 28, 108) in
  let b29 = wr(b28, 29, 44) in
  let b30 = wr(b29, 30, 34) in
  let b31 = wr(b30, 31, 115) in
  let b32 = wr(b31, 32, 116) in
  let b33 = wr(b32, 33, 111) in
  let b34 = wr(b33, 34, 114) in
  let b35 = wr(b34, 35, 97) in
  let b36 = wr(b35, 36, 103) in
  let b37 = wr(b36, 37, 101) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 58) in
  let b40 = wr(b39, 40, 116) in
  let b41 = wr(b40, 41, 114) in
  let b42 = wr(b41, 42, 117) in
  let b43 = wr(b42, 43, 101) in
  let b44 = wr(b43, 44, 125) in
  wr(b44, 7900, 45);

// T21_scalar_num_str_top expect=1
fn load_t21(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 112) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 50) in
  let b10 = wr(b9, 10, 51) in
  let b11 = wr(b10, 11, 44) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 108) in
  let b15 = wr(b14, 15, 115) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 58) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 97) in
  let b20 = wr(b19, 20, 117) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 111) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 125) in
  wr(b24, 7900, 25);

// T22_key_trailing_ws_before_colon expect=1
fn load_t22(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 9) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 58) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 123) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 100) in
  let b17 = wr(b16, 17, 105) in
  let b18 = wr(b17, 18, 115) in
  let b19 = wr(b18, 19, 97) in
  let b20 = wr(b19, 20, 98) in
  let b21 = wr(b20, 21, 108) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 100) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 58) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 116) in
  let b28 = wr(b27, 28, 114) in
  let b29 = wr(b28, 29, 117) in
  let b30 = wr(b29, 30, 101) in
  let b31 = wr(b30, 31, 125) in
  let b32 = wr(b31, 32, 125) in
  wr(b32, 7900, 33);

// T23_root_array_reject expect=0
fn load_t23(s:ints) -> ints =
  let b0 = wr(s, 0, 91) in
  let b1 = wr(b0, 1, 93) in
  wr(b1, 7900, 2);

// T24_root_string_reject expect=0
fn load_t24(s:ints) -> ints =
  let b0 = wr(s, 0, 34) in
  let b1 = wr(b0, 1, 104) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 108) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 111) in
  let b6 = wr(b5, 6, 34) in
  wr(b6, 7900, 7);

// T25_root_number_reject expect=0
fn load_t25(s:ints) -> ints =
  let b0 = wr(s, 0, 52) in
  let b1 = wr(b0, 1, 50) in
  wr(b1, 7900, 2);

// T26_empty_input_reject expect=0
fn load_t26(s:ints) -> ints =
  wr(s, 7900, 0);

// T27_ws_only_reject expect=0
fn load_t27(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 13) in
  let b4 = wr(b3, 4, 10) in
  let b5 = wr(b4, 5, 9) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 32) in
  wr(b7, 7900, 8);

// T28_unknown_top_key expect=0
fn load_t28(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 107) in
  let b5 = wr(b4, 5, 110) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 119) in
  let b8 = wr(b7, 8, 110) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 58) in
  let b11 = wr(b10, 11, 123) in
  let b12 = wr(b11, 12, 125) in
  let b13 = wr(b12, 13, 125) in
  wr(b13, 7900, 14);

// T29_unknown_top_key_mixed expect=0
fn load_t29(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  let b11 = wr(b10, 11, 44) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 102) in
  let b14 = wr(b13, 14, 111) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 58) in
  let b18 = wr(b17, 18, 49) in
  let b19 = wr(b18, 19, 125) in
  wr(b19, 7900, 20);

// T30_case_sensitive_key expect=0
fn load_t30(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 65) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  let b11 = wr(b10, 11, 125) in
  wr(b11, 7900, 12);

// T31_dup_admin expect=0
fn load_t31(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  let b11 = wr(b10, 11, 44) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 109) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 110) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 58) in
  let b20 = wr(b19, 20, 123) in
  let b21 = wr(b20, 21, 125) in
  let b22 = wr(b21, 22, 125) in
  wr(b22, 7900, 23);

// T32_dup_apps expect=0
fn load_t32(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 125) in
  let b10 = wr(b9, 10, 44) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 115) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 58) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 125) in
  let b19 = wr(b18, 19, 44) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 112) in
  let b23 = wr(b22, 23, 112) in
  let b24 = wr(b23, 24, 115) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 58) in
  let b27 = wr(b26, 27, 123) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 104) in
  let b30 = wr(b29, 30, 116) in
  let b31 = wr(b30, 31, 116) in
  let b32 = wr(b31, 32, 112) in
  let b33 = wr(b32, 33, 34) in
  let b34 = wr(b33, 34, 58) in
  let b35 = wr(b34, 35, 123) in
  let b36 = wr(b35, 36, 125) in
  let b37 = wr(b36, 37, 125) in
  let b38 = wr(b37, 38, 125) in
  wr(b38, 7900, 39);

// T33_dup_layer4 expect=0
fn load_t33(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 121) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 114) in
  let b7 = wr(b6, 7, 52) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 44) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 108) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 121) in
  let b17 = wr(b16, 17, 101) in
  let b18 = wr(b17, 18, 114) in
  let b19 = wr(b18, 19, 52) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 58) in
  let b22 = wr(b21, 22, 110) in
  let b23 = wr(b22, 23, 117) in
  let b24 = wr(b23, 24, 108) in
  let b25 = wr(b24, 25, 108) in
  let b26 = wr(b25, 26, 125) in
  wr(b26, 7900, 27);

// T34_trailing_comma_root expect=0
fn load_t34(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  let b11 = wr(b10, 11, 44) in
  let b12 = wr(b11, 12, 125) in
  wr(b12, 7900, 13);

// T35_trailing_comma_nested_obj expect=0
fn load_t35(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 58) in
  let b13 = wr(b12, 13, 49) in
  let b14 = wr(b13, 14, 44) in
  let b15 = wr(b14, 15, 125) in
  let b16 = wr(b15, 16, 125) in
  wr(b16, 7900, 17);

// T36_trailing_comma_arr expect=0
fn load_t36(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 58) in
  let b13 = wr(b12, 13, 91) in
  let b14 = wr(b13, 14, 49) in
  let b15 = wr(b14, 15, 44) in
  let b16 = wr(b15, 16, 50) in
  let b17 = wr(b16, 17, 44) in
  let b18 = wr(b17, 18, 93) in
  let b19 = wr(b18, 19, 125) in
  let b20 = wr(b19, 20, 125) in
  wr(b20, 7900, 21);

// T37_leading_comma_obj expect=0
fn load_t37(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 44) in
  let b2 = wr(b1, 2, 34) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 109) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 125) in
  wr(b12, 7900, 13);

// T38_leading_comma_arr expect=0
fn load_t38(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 58) in
  let b13 = wr(b12, 13, 91) in
  let b14 = wr(b13, 14, 44) in
  let b15 = wr(b14, 15, 49) in
  let b16 = wr(b15, 16, 93) in
  let b17 = wr(b16, 17, 125) in
  let b18 = wr(b17, 18, 125) in
  wr(b18, 7900, 19);

// T39_double_comma expect=0
fn load_t39(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  let b11 = wr(b10, 11, 44) in
  let b12 = wr(b11, 12, 44) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 97) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 112) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 58) in
  let b20 = wr(b19, 20, 123) in
  let b21 = wr(b20, 21, 125) in
  let b22 = wr(b21, 22, 125) in
  wr(b22, 7900, 23);

// T40_ctrl_byte_in_str expect=0
fn load_t40(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 58) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 120) in
  let b16 = wr(b15, 16, 1) in
  let b17 = wr(b16, 17, 121) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 125) in
  let b20 = wr(b19, 20, 125) in
  wr(b20, 7900, 21);

// T41_raw_tab_in_str expect=0
fn load_t41(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 58) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 120) in
  let b16 = wr(b15, 16, 9) in
  let b17 = wr(b16, 17, 121) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 125) in
  let b20 = wr(b19, 20, 125) in
  wr(b20, 7900, 21);

// T42_raw_lf_in_str expect=0
fn load_t42(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 58) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 120) in
  let b16 = wr(b15, 16, 10) in
  let b17 = wr(b16, 17, 121) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 125) in
  let b20 = wr(b19, 20, 125) in
  wr(b20, 7900, 21);

// T43_ctrl_byte_outside_str expect=0
fn load_t43(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  let b11 = wr(b10, 11, 7) in
  let b12 = wr(b11, 12, 125) in
  wr(b12, 7900, 13);

// T44_trailing_junk expect=0
fn load_t44(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 120) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 114) in
  let b17 = wr(b16, 17, 97) in
  wr(b17, 7900, 18);

// T45_unclosed_root expect=0
fn load_t45(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  wr(b10, 7900, 11);

// T46_bad_escape expect=0
fn load_t46(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 58) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 92) in
  let b16 = wr(b15, 16, 113) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 125) in
  let b19 = wr(b18, 19, 125) in
  wr(b19, 7900, 20);

// T47_bad_unicode_len expect=0
fn load_t47(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 58) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 58) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 92) in
  let b16 = wr(b15, 16, 117) in
  let b17 = wr(b16, 17, 49) in
  let b18 = wr(b17, 18, 50) in
  let b19 = wr(b18, 19, 71) in
  let b20 = wr(b19, 20, 52) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 125) in
  let b23 = wr(b22, 23, 125) in
  wr(b23, 7900, 24);

fn run_g0(s:ints) -> ints =
  let t0_a = load_t0(s) in
  let t0_b = validate(t0_a) in
  let t0_c = rec_test(t0_b, 0, 1) in
  let t1_a = load_t1(t0_c) in
  let t1_b = validate(t1_a) in
  let t1_c = rec_test(t1_b, 1, 1) in
  let t2_a = load_t2(t1_c) in
  let t2_b = validate(t2_a) in
  let t2_c = rec_test(t2_b, 2, 1) in
  let t3_a = load_t3(t2_c) in
  let t3_b = validate(t3_a) in
  let t3_c = rec_test(t3_b, 3, 1) in
  let t4_a = load_t4(t3_c) in
  let t4_b = validate(t4_a) in
  let t4_c = rec_test(t4_b, 4, 1) in
  let t5_a = load_t5(t4_c) in
  let t5_b = validate(t5_a) in
  let t5_c = rec_test(t5_b, 5, 1) in
  let t6_a = load_t6(t5_c) in
  let t6_b = validate(t6_a) in
  let t6_c = rec_test(t6_b, 6, 1) in
  let t7_a = load_t7(t6_c) in
  let t7_b = validate(t7_a) in
  let t7_c = rec_test(t7_b, 7, 1) in
  let t8_a = load_t8(t7_c) in
  let t8_b = validate(t8_a) in
  let t8_c = rec_test(t8_b, 8, 1) in
  let t9_a = load_t9(t8_c) in
  let t9_b = validate(t9_a) in
  let t9_c = rec_test(t9_b, 9, 1) in
  let t10_a = load_t10(t9_c) in
  let t10_b = validate(t10_a) in
  let t10_c = rec_test(t10_b, 10, 1) in
  let t11_a = load_t11(t10_c) in
  let t11_b = validate(t11_a) in
  let t11_c = rec_test(t11_b, 11, 1) in
  t11_c;

fn run_g1(s:ints) -> ints =
  let t12_a = load_t12(s) in
  let t12_b = validate(t12_a) in
  let t12_c = rec_test(t12_b, 12, 1) in
  let t13_a = load_t13(t12_c) in
  let t13_b = validate(t13_a) in
  let t13_c = rec_test(t13_b, 13, 1) in
  let t14_a = load_t14(t13_c) in
  let t14_b = validate(t14_a) in
  let t14_c = rec_test(t14_b, 14, 1) in
  let t15_a = load_t15(t14_c) in
  let t15_b = validate(t15_a) in
  let t15_c = rec_test(t15_b, 15, 1) in
  let t16_a = load_t16(t15_c) in
  let t16_b = validate(t16_a) in
  let t16_c = rec_test(t16_b, 16, 1) in
  let t17_a = load_t17(t16_c) in
  let t17_b = validate(t17_a) in
  let t17_c = rec_test(t17_b, 17, 1) in
  let t18_a = load_t18(t17_c) in
  let t18_b = validate(t18_a) in
  let t18_c = rec_test(t18_b, 18, 1) in
  let t19_a = load_t19(t18_c) in
  let t19_b = validate(t19_a) in
  let t19_c = rec_test(t19_b, 19, 1) in
  let t20_a = load_t20(t19_c) in
  let t20_b = validate(t20_a) in
  let t20_c = rec_test(t20_b, 20, 1) in
  let t21_a = load_t21(t20_c) in
  let t21_b = validate(t21_a) in
  let t21_c = rec_test(t21_b, 21, 1) in
  let t22_a = load_t22(t21_c) in
  let t22_b = validate(t22_a) in
  let t22_c = rec_test(t22_b, 22, 1) in
  let t23_a = load_t23(t22_c) in
  let t23_b = validate(t23_a) in
  let t23_c = rec_test(t23_b, 23, 0) in
  t23_c;

fn run_g2(s:ints) -> ints =
  let t24_a = load_t24(s) in
  let t24_b = validate(t24_a) in
  let t24_c = rec_test(t24_b, 24, 0) in
  let t25_a = load_t25(t24_c) in
  let t25_b = validate(t25_a) in
  let t25_c = rec_test(t25_b, 25, 0) in
  let t26_a = load_t26(t25_c) in
  let t26_b = validate(t26_a) in
  let t26_c = rec_test(t26_b, 26, 0) in
  let t27_a = load_t27(t26_c) in
  let t27_b = validate(t27_a) in
  let t27_c = rec_test(t27_b, 27, 0) in
  let t28_a = load_t28(t27_c) in
  let t28_b = validate(t28_a) in
  let t28_c = rec_test(t28_b, 28, 0) in
  let t29_a = load_t29(t28_c) in
  let t29_b = validate(t29_a) in
  let t29_c = rec_test(t29_b, 29, 0) in
  let t30_a = load_t30(t29_c) in
  let t30_b = validate(t30_a) in
  let t30_c = rec_test(t30_b, 30, 0) in
  let t31_a = load_t31(t30_c) in
  let t31_b = validate(t31_a) in
  let t31_c = rec_test(t31_b, 31, 0) in
  let t32_a = load_t32(t31_c) in
  let t32_b = validate(t32_a) in
  let t32_c = rec_test(t32_b, 32, 0) in
  let t33_a = load_t33(t32_c) in
  let t33_b = validate(t33_a) in
  let t33_c = rec_test(t33_b, 33, 0) in
  let t34_a = load_t34(t33_c) in
  let t34_b = validate(t34_a) in
  let t34_c = rec_test(t34_b, 34, 0) in
  let t35_a = load_t35(t34_c) in
  let t35_b = validate(t35_a) in
  let t35_c = rec_test(t35_b, 35, 0) in
  t35_c;

fn run_g3(s:ints) -> ints =
  let t36_a = load_t36(s) in
  let t36_b = validate(t36_a) in
  let t36_c = rec_test(t36_b, 36, 0) in
  let t37_a = load_t37(t36_c) in
  let t37_b = validate(t37_a) in
  let t37_c = rec_test(t37_b, 37, 0) in
  let t38_a = load_t38(t37_c) in
  let t38_b = validate(t38_a) in
  let t38_c = rec_test(t38_b, 38, 0) in
  let t39_a = load_t39(t38_c) in
  let t39_b = validate(t39_a) in
  let t39_c = rec_test(t39_b, 39, 0) in
  let t40_a = load_t40(t39_c) in
  let t40_b = validate(t40_a) in
  let t40_c = rec_test(t40_b, 40, 0) in
  let t41_a = load_t41(t40_c) in
  let t41_b = validate(t41_a) in
  let t41_c = rec_test(t41_b, 41, 0) in
  let t42_a = load_t42(t41_c) in
  let t42_b = validate(t42_a) in
  let t42_c = rec_test(t42_b, 42, 0) in
  let t43_a = load_t43(t42_c) in
  let t43_b = validate(t43_a) in
  let t43_c = rec_test(t43_b, 43, 0) in
  let t44_a = load_t44(t43_c) in
  let t44_b = validate(t44_a) in
  let t44_c = rec_test(t44_b, 44, 0) in
  let t45_a = load_t45(t44_c) in
  let t45_b = validate(t45_a) in
  let t45_c = rec_test(t45_b, 45, 0) in
  let t46_a = load_t46(t45_c) in
  let t46_b = validate(t46_a) in
  let t46_c = rec_test(t46_b, 46, 0) in
  let t47_a = load_t47(t46_c) in
  let t47_b = validate(t47_a) in
  let t47_c = rec_test(t47_b, 47, 0) in
  t47_c;

fn sum_step(s:ints, i:int, ln:int) -> ints =
  let cur = rd(s, 7923) in
  let v = rd(s, 8000 + i) in
  wr(s, 7923, cur + v);

fn sum_pass(s:ints) -> ints =
  let s0 = wr(s, 7923, 0) in
  iterate(sum_step, 48, s0, 48);

fn run_tests(s:ints) -> ints =
  let g0 = run_g0(s) in
  let g1 = run_g1(g0) in
  let g2 = run_g2(g1) in
  let g3 = run_g3(g2) in
  let g4 = sum_pass(g3) in
  let total = 48 in
  let passed = rd(g4, 7923) in
  let failed = total - passed in
  let ok_all = failed == 0 ? 1 : 0 in
  let r0 = wr(g4, 7936, 1128350809) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, ok_all) in
  let r5 = wr(r4, 7941, 0) in
  let r6 = wr(r5, 7942, 0) in
  wr(r6, 7943, 0);

fn main(s:ints) -> ints = run_tests(s);
