// OpenConfig gNMI protobuf wire envelope strict parser & security verifier (BL-051)
// Pure-GS zero-libc deterministic gate. Linear ints ABI (geo=4096).
// Magic: "GNMI" = 1196313929

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// ---- State slots (s[3000..3025]) ----
// 3000 = err
// 3001 = cur (current byte cursor)
// 3002 = val (decoded varint or count output)
// 3003 = v_done (varint loop done flag)
// 3004 = v_shift (power of 128)
// 3005 = elem_cnt (PathElem count in message)
// 3006 = key_cnt (key count in current PathElem)
// 3007 = dup_flag (duplicate key flag)
// 3008 = eq_flag (bytes equal flag)
// 3009 = msg_kind
// 3010 = ro_mode
// 3011 = field_num
// 3012 = wire_type
// 3013 = field_len
// 3014 = outer_end
// 3015 = path_end
// 3016 = elem_end
// 3017 = kv_end
// 3018 = k_off
// 3019 = k_len
// 3020 = str_ok
// 3021 = outer_cur
// 3022 = path_cur
// 3023 = elem_cur
// 3024 = kv_cur
// 3025 = loop_done
// s[3200..3263]: key (off, len) table for up to 16 keys in current PathElem
// s[3101..3144]: selftest PASS(1)/FAIL(0) flags

fn set_err(s:ints, e:int) -> ints = r(s, 3000) != 0 ? s : w(s, 3000, e);

fn is_print(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

// ---- Canonical unsigned 31-bit varint decoder ----
fn __vi_init(s:ints) -> ints =
  w(w(w(s, 3002, 0), 3003, 0), 3004, 1);

fn __vi_apply(s:ints, b:int, idx:int, end:int) -> ints =
  r(s, 3001) >= end ? set_err(s, 2) :
  (idx == 4 && ((b >= 128) || (b > 7))) ? set_err(s, 4) :
  (idx > 0 && b == 0) ? set_err(s, 3) :
  __vi_accum(s, b, r(s, 3004));

fn __vi_accum(s:ints, b:int, sh:int) -> ints =
  __vi_advance(w(s, 3002, r(s, 3002) + (b % 128) * sh), b);

fn __vi_advance(s:ints, b:int) -> ints =
  b < 128 ? w(w(s, 3001, r(s, 3001) + 1), 3003, 1) :
  w(w(s, 3001, r(s, 3001) + 1), 3004, r(s, 3004) * 128);

fn vi_step(s:ints, idx:int, end:int) -> ints =
  (r(s, 3000) != 0 || r(s, 3003) != 0) ? s :
  __vi_apply(s, r(s, 2064 + r(s, 3001)), idx, end);

fn __vi_finish(s:ints) -> ints =
  (r(s, 3000) == 0 && r(s, 3003) == 0) ? set_err(s, 2) : s;

fn decode_varint(s:ints, end:int) -> ints =
  r(s, 3000) != 0 ? s :
  __vi_finish(iterate(vi_step, 5, __vi_init(s), end));

// ---- Decode protobuf field tag (sets 3011=field_num, 3012=wire_type) ----
fn decode_tag(s:ints, end:int) -> ints =
  __tag_check(decode_varint(s, end));

fn __tag_check(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  __tag_apply(s, r(s, 3002) / 8, r(s, 3002) % 8);

fn __tag_apply(s:ints, fnum:int, wt:int) -> ints =
  fnum <= 0 ? set_err(s, 5) :
  (wt == 3 || wt == 4) ? set_err(s, 6) :
  (wt != 0 && wt != 2) ? set_err(s, 7) :
  w(w(s, 3011, fnum), 3012, wt);

// ---- Decode length-delimited length & bounds check (sets 3013=len) ----
fn decode_len(s:ints, end:int) -> ints =
  __len_check(decode_varint(s, end), end);

fn __len_check(s:ints, end:int) -> ints =
  r(s, 3000) != 0 ? s :
  r(s, 3002) > (end - r(s, 3001)) ? set_err(s, 8) :
  w(s, 3013, r(s, 3002));

// ---- Printable ASCII string check (<= 64 B, no control/NUL) ----
fn pstr_step(s:ints, i:int, off:int) -> ints =
  r(s, 3000) != 0 ? s :
  is_print(r(s, 2064 + off + i)) == 0 ? set_err(s, 14) : s;

fn check_pstr(s:ints, off:int, len:int) -> ints =
  r(s, 3000) != 0 ? s :
  len > 64 ? set_err(s, 13) :
  len <= 0 ? s :
  iterate(pstr_step, len, s, off);

// ---- Exact byte range equality & duplicate key check ----
fn eq_step(s:ints, i:int, off1:int, off2:int) -> ints =
  r(s, 3008) == 0 ? s :
  r(s, 2064 + off1 + i) != r(s, 2064 + off2 + i) ? w(s, 3008, 0) : s;

fn check_key_slot(s:ints, idx:int) -> ints =
  r(s, 3007) != 0 ? s :
  r(s, 3201 + idx * 2) != r(s, 3019) ? s :
  __cks_cmp(iterate(eq_step, r(s, 3019), w(s, 3008, 1), r(s, 3200 + idx * 2), r(s, 3018)));

fn __cks_cmp(s:ints) -> ints =
  r(s, 3008) != 0 ? w(s, 3007, 1) : s;

fn dup_step(s:ints, idx:int) -> ints = check_key_slot(s, idx);

fn record_key(s:ints, off:int, len:int) -> ints =
  r(s, 3000) != 0 ? s :
  __rk_after_dup(iterate(dup_step, r(s, 3006), w(w(w(s, 3018, off), 3019, len), 3007, 0)));

fn __rk_after_dup(s:ints) -> ints =
  r(s, 3007) != 0 ? set_err(s, 15) :
  r(s, 3006) >= 16 ? set_err(s, 12) :
  __rk_store(s, r(s, 3006));

fn __rk_store(s:ints, k:int) -> ints =
  w(w(w(s, 3200 + k * 2, r(s, 3018)), 3201 + k * 2, r(s, 3019)), 3006, k + 1);

// ---- Parse key=value map entry inside PathElem (field 2) ----
fn kv_field_step(s:ints, unused:int) -> ints =
  (r(s, 3000) != 0 || r(s, 3024) >= r(s, 3017)) ? s :
  __kv_tag(decode_tag(w(s, 3001, r(s, 3024)), r(s, 3017)));

fn __kv_tag(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  r(s, 3012) == 0 ? __kv_skip_v(decode_varint(s, r(s, 3017))) :
  __kv_ld(decode_len(s, r(s, 3017)));

fn __kv_skip_v(s:ints) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3024, r(s, 3001));

fn __kv_ld(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  __kv_ld_body(s, r(s, 3011), r(s, 3001), r(s, 3013));

fn __kv_ld_body(s:ints, fnum:int, off:int, len:int) -> ints =
  fnum == 1 ? __kv_after_key(check_pstr(s, off, len), off, len) :
  fnum == 2 ? __kv_after_val(check_pstr(s, off, len), off, len) :
  w(s, 3024, off + len);

fn __kv_after_key(s:ints, off:int, len:int) -> ints =
  r(s, 3000) != 0 ? s :
  w(record_key(s, off, len), 3024, off + len);

fn __kv_after_val(s:ints, off:int, len:int) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3024, off + len);

fn parse_kv(s:ints, start:int, end:int) -> ints =
  iterate(kv_field_step, 4, w(w(s, 3024, start), 3017, end));

// ---- Parse single PathElem submessage ----
fn elem_field_step(s:ints, unused:int) -> ints =
  (r(s, 3000) != 0 || r(s, 3023) >= r(s, 3016)) ? s :
  __elem_tag(decode_tag(w(s, 3001, r(s, 3023)), r(s, 3016)));

fn __elem_tag(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  r(s, 3012) == 0 ? __elem_skip_v(decode_varint(s, r(s, 3016))) :
  __elem_ld(decode_len(s, r(s, 3016)));

fn __elem_skip_v(s:ints) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3023, r(s, 3001));

fn __elem_ld(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  __elem_ld_body(s, r(s, 3011), r(s, 3001), r(s, 3013));

fn __elem_ld_body(s:ints, fnum:int, off:int, len:int) -> ints =
  fnum == 1 ? __elem_name(check_pstr(s, off, len), off, len) :
  fnum == 2 ? __elem_kv(parse_kv(s, off, off + len), off, len) :
  w(s, 3023, off + len);

fn __elem_name(s:ints, off:int, len:int) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3023, off + len);

fn __elem_kv(s:ints, off:int, len:int) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3023, off + len);

fn parse_path_elem(s:ints, start:int, end:int) -> ints =
  r(s, 3000) != 0 ? s :
  __ppe_inc(s, start, end);

fn __ppe_inc(s:ints, start:int, end:int) -> ints =
  r(s, 3005) + 1 > 16 ? set_err(s, 12) :
  iterate(elem_field_step, 18, w(w(w(w(s, 3005, r(s, 3005) + 1), 3006, 0), 3023, start), 3016, end));

// ---- Parse Path submessage (contains repeated field 1 PathElem) ----
fn path_field_step(s:ints, unused:int) -> ints =
  (r(s, 3000) != 0 || r(s, 3022) >= r(s, 3015)) ? s :
  __path_tag(decode_tag(w(s, 3001, r(s, 3022)), r(s, 3015)));

fn __path_tag(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  r(s, 3012) == 0 ? __path_skip_v(decode_varint(s, r(s, 3015))) :
  __path_ld(decode_len(s, r(s, 3015)));

fn __path_skip_v(s:ints) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3022, r(s, 3001));

fn __path_ld(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  __path_ld_body(s, r(s, 3011), r(s, 3001), r(s, 3013));

fn __path_ld_body(s:ints, fnum:int, off:int, len:int) -> ints =
  fnum == 1 ? __path_after(parse_path_elem(s, off, off + len), off, len) :
  w(s, 3022, off + len);

fn __path_after(s:ints, off:int, len:int) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3022, off + len);

fn parse_path(s:ints, start:int, end:int) -> ints =
  iterate(path_field_step, 18, w(w(s, 3022, start), 3015, end));

// ---- Top-level gNMI envelope parser ----
fn outer_field_step(s:ints, unused:int) -> ints =
  (r(s, 3000) != 0 || r(s, 3021) >= r(s, 3014)) ? s :
  __outer_tag(decode_tag(w(s, 3001, r(s, 3021)), r(s, 3014)));

fn __outer_tag(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  r(s, 3011) == 5 ? __outer_encoding(s) :
  r(s, 3012) == 0 ? __outer_skip_v(decode_varint(s, r(s, 3014))) :
  __outer_ld(decode_len(s, r(s, 3014)));

fn __outer_encoding(s:ints) -> ints =
  r(s, 3012) != 0 ? set_err(s, 17) :
  __outer_enc_val(decode_varint(s, r(s, 3014)));

fn __outer_enc_val(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  r(s, 3002) > 4 ? set_err(s, 11) :
  w(s, 3021, r(s, 3001));

fn __outer_skip_v(s:ints) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3021, r(s, 3001));

fn __outer_ld(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  __outer_ld_body(s, r(s, 3011), r(s, 3001), r(s, 3013));

fn __outer_ld_body(s:ints, fnum:int, off:int, len:int) -> ints =
  (fnum == 1 || fnum == 2) ? __outer_after_path(parse_path(s, off, off + len), off, len) :
  w(s, 3021, off + len);

fn __outer_after_path(s:ints, off:int, len:int) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3021, off + len);

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 3000, 0), 3001, 0), 3002, 0), 3003, 0), 3004, 0), 3005, 0), 3006, 0);

fn eval_op(s:ints, op:int, n:int, kind:int, ro:int) -> ints =
  __eval_dispatch(reset_st(s), op, n, kind, ro);

fn __eval_dispatch(s:ints, op:int, n:int, kind:int, ro:int) -> ints =
  (n < 0 || n > 900) ? set_err(s, 16) :
  op == 1 ? __eval_gnmi(s, n, kind, ro) :
  op == 2 ? decode_varint(s, n) :
  op == 3 ? __eval_pe(parse_path_elem(s, 0, n)) :
  set_err(s, 1);

fn __eval_pe(s:ints) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3002, r(s, 3005));

fn __eval_gnmi(s:ints, n:int, kind:int, ro:int) -> ints =
  (kind < 1 || kind > 4) ? set_err(s, 9) :
  (ro == 1 && kind == 3) ? set_err(s, 10) :
  __eval_gnmi_done(iterate(outer_field_step, 24, w(w(s, 3021, 0), 3014, n)));

fn __eval_gnmi_done(s:ints) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3002, r(s, 3005));

// ---- Output writer ----
fn wr_out(s:ints, ok:int, err:int, val:int, pass:int, total:int) -> ints =
  w(w(w(w(w(w(s, 0, 1196313929), 1, ok), 2, err), 3, val), 4, pass), 5, total);

// ---- Selftest builders ----
fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, 2064 + p, a), 2064 + p + 1, b);
fn w3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(w2(s, p, a, b), 2064 + p + 2, c);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w(w3(s, p, a, b, c), 2064 + p + 3, d);
fn w5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints = w(w4(s, p, a, b, c, d), 2064 + p + 4, e);

fn fill_a_step(s:ints, i:int, off:int) -> ints = w(s, 2064 + off + i, 97);

fn elem_a_step(s:ints, k:int) -> ints =
  // 0x0A 0x03 0x0A 0x01 'a' (5 bytes per elem inside Path field 1)
  w5(s, 2 + k * 5, 10, 3, 10, 1, 97);

fn w_path_many(s:ints, count:int) -> ints =
  iterate(elem_a_step, count, w2(s, 0, 18, count * 5));

fn rec(s:ints, idx:int, op:int, n:int, kind:int, ro:int, exp_err:int, exp_val:int) -> ints =
  __rec_end(eval_op(s, op, n, kind, ro), idx, exp_err, exp_val);

fn __rec_end(s:ints, idx:int, exp_err:int, exp_val:int) -> ints =
  w(s, 3100 + idx, (r(s, 3000) == exp_err && (exp_val < 0 || r(s, 3002) == exp_val)) ? 1 : 0);

// 44 checks
// Varint (1..11)
fn t01(s:ints) -> ints = rec(w(s, 2064, 0), 1, 2, 1, 0, 0, 0, 0);
fn t02(s:ints) -> ints = rec(w(s, 2064, 1), 2, 2, 1, 0, 0, 0, 1);
fn t03(s:ints) -> ints = rec(w(s, 2064, 127), 3, 2, 1, 0, 0, 0, 127);
fn t04(s:ints) -> ints = rec(w2(s, 0, 128, 1), 4, 2, 2, 0, 0, 0, 128);
fn t05(s:ints) -> ints = rec(w2(s, 0, 255, 127), 5, 2, 2, 0, 0, 0, 16383);
fn t06(s:ints) -> ints = rec(w3(s, 0, 128, 128, 1), 6, 2, 3, 0, 0, 0, 16384);
fn t07(s:ints) -> ints = rec(w5(s, 0, 255, 255, 255, 255, 7), 7, 2, 5, 0, 0, 0, 2147483647);
fn t08(s:ints) -> ints = rec(w(s, 2064, 128), 8, 2, 1, 0, 0, 2, -1);
fn t09(s:ints) -> ints = rec(w2(s, 0, 128, 0), 9, 2, 2, 0, 0, 3, -1);
fn t10(s:ints) -> ints = rec(w5(s, 0, 128, 128, 128, 128, 128), 10, 2, 5, 0, 0, 4, -1);
fn t11(s:ints) -> ints = rec(w5(s, 0, 255, 255, 255, 255, 8), 11, 2, 5, 0, 0, 4, -1);

// Valid gNMI envelopes (12..24)
fn t12(s:ints) -> ints = rec(s, 12, 1, 0, 1, 0, 0, 0);
fn t13(s:ints) -> ints = rec(s, 13, 1, 0, 2, 1, 0, 0);
fn t14(s:ints) -> ints = rec(w2(s, 0, 40, 0), 14, 1, 2, 2, 1, 0, 0);
fn t15(s:ints) -> ints = rec(w2(s, 0, 40, 1), 15, 1, 2, 2, 1, 0, 0);
fn t16(s:ints) -> ints = rec(w2(s, 0, 40, 2), 16, 1, 2, 2, 1, 0, 0);
fn t17(s:ints) -> ints = rec(w2(s, 0, 40, 3), 17, 1, 2, 2, 1, 0, 0);
fn t18(s:ints) -> ints = rec(w2(s, 0, 40, 4), 18, 1, 2, 2, 1, 0, 0);
fn t19(s:ints) -> ints = rec(w2(s, 0, 40, 2), 19, 1, 2, 3, 0, 0, 0);
fn t20(s:ints) -> ints = rec(w2(s, 0, 40, 2), 20, 1, 2, 4, 1, 0, 0);
// Get with Path(field=2) -> PathElem(name="if", key={"k":"v"}):
// PathElem: 0A 02 'i' 'f' (4B) + 12 06 0A 01 'k' 12 01 'v' (8B) = 12B
// Path: 0A 0C [12B] = 14B; Outer: 12 0E [14B] = 16B
fn t21(s:ints) -> ints = rec(w4(w4(w4(w4(s, 0, 18, 14, 10, 12), 4, 10, 2, 105, 102), 8, 18, 6, 10, 1), 12, 107, 18, 1, 118), 21, 1, 16, 2, 1, 0, 1);
// Get with 2 distinct keys "a" and "b" in one PathElem (len=16 -> Path 18 -> Outer 20)
fn t22(s:ints) -> ints = rec(w4(w4(w4(w4(w4(s, 0, 18, 18, 10, 16), 4, 18, 6, 10, 1), 8, 97, 18, 1, 49), 12, 18, 6, 10, 1), 16, 98, 18, 1, 50), 22, 1, 20, 2, 1, 0, 1);
// Get with 16 PathElems (exact cap)
fn t23(s:ints) -> ints = rec(w_path_many(s, 16), 23, 1, 2 + 80, 2, 1, 0, 16);
// op=3 valid PathElem
fn t24(s:ints) -> ints = rec(w5(s, 0, 10, 3, 115, 121, 115), 24, 3, 5, 0, 0, 0, 1);

// Wire framing & tag errors (25..33)
fn t25(s:ints) -> ints = rec(w(s, 2064, 9), 25, 1, 1, 2, 1, 7, -1);   // wire type 1
fn t26(s:ints) -> ints = rec(w(s, 2064, 13), 26, 1, 1, 2, 1, 7, -1);  // wire type 5
fn t27(s:ints) -> ints = rec(w(s, 2064, 11), 27, 1, 1, 2, 1, 6, -1);  // group start 3
fn t28(s:ints) -> ints = rec(w(s, 2064, 12), 28, 1, 1, 2, 1, 6, -1);  // group end 4
fn t29(s:ints) -> ints = rec(w(s, 2064, 0), 29, 1, 1, 2, 1, 5, -1);   // field_num 0
fn t30(s:ints) -> ints = rec(w3(s, 0, 18, 5, 10), 30, 1, 3, 2, 1, 8, -1); // truncated ld
fn t31(s:ints) -> ints = rec(s, 31, 1, 901, 2, 1, 16, -1);
fn t32(s:ints) -> ints = rec(s, 32, 1, -1, 2, 1, 16, -1);
fn t33(s:ints) -> ints = rec(w(s, 2064, 18), 33, 1, 1, 2, 1, 2, -1);  // truncated len varint

// gNMI & security guards (34..44)
fn t34(s:ints) -> ints = rec(s, 34, 1, 0, 0, 0, 9, -1);               // invalid msg_kind 0
fn t35(s:ints) -> ints = rec(s, 35, 1, 0, 5, 0, 9, -1);               // invalid msg_kind 5
fn t36(s:ints) -> ints = rec(w2(s, 0, 40, 2), 36, 1, 2, 3, 1, 10, -1); // ro_mode=1 rejects SetRequest
fn t37(s:ints) -> ints = rec(w2(s, 0, 40, 5), 37, 1, 2, 2, 1, 11, -1); // invalid Encoding 5
fn t38(s:ints) -> ints = rec(w3(s, 0, 42, 1, 0), 38, 1, 3, 2, 1, 17, -1); // Encoding wrong wire_type 2
fn t39(s:ints) -> ints = rec(w_path_many(s, 17), 39, 1, 2 + 85, 2, 1, 12, -1); // 17 elems > 16
fn t40(s:ints) -> ints = rec(iterate(fill_a_step, 65, w2(s, 0, 10, 65), 2), 40, 3, 67, 0, 0, 13, -1); // name 65 B > 64
fn t41(s:ints) -> ints = rec(w4(s, 0, 10, 2, 97, 0), 41, 3, 4, 0, 0, 14, -1);   // NUL in name
fn t42(s:ints) -> ints = rec(w4(s, 0, 10, 2, 97, 10), 42, 3, 4, 0, 0, 14, -1);  // LF in name
// Duplicate key "a" in single PathElem (op=3): 12 06 0A 01 'a' 12 01 '1'  12 06 0A 01 'a' 12 01 '2' (16B)
fn t43(s:ints) -> ints = rec(w4(w4(w4(w4(s, 0, 18, 6, 10, 1), 4, 97, 18, 1, 49), 8, 18, 6, 10, 1), 12, 97, 18, 1, 50), 43, 3, 16, 0, 0, 15, -1);
// PathElem name valid printable ASCII with hyphen/underscore
fn t44(s:ints) -> ints = rec(w5(s, 0, 10, 3, 97, 45, 95), 44, 3, 5, 0, 0, 0, 1);

fn run_a(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))));
fn run_b(s:ints) -> ints = t30(t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(s)))))))))))))));
fn run_c(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(s))))))))))))));

fn sum_step(s:ints, i:int) -> ints = w(s, 3099, r(s, 3099) + r(s, 3101 + i));

fn run_selftest(s:ints) -> ints =
  __st_done(iterate(sum_step, 44, w(run_c(run_b(run_a(s))), 3099, 0)));

fn __st_done(s:ints) -> ints =
  wr_out(s, r(s, 3099) == 44 ? 1 : 0, r(s, 3099) == 44 ? 0 : 1, 0, r(s, 3099), 44);

fn __eval_done(s:ints) -> ints =
  wr_out(s, r(s, 3000) == 0 ? 1 : 0, r(s, 3000), r(s, 3002), 0, 0);

fn main(s:ints) -> ints =
  r(s, 2048) != 1196313929 ? wr_out(s, 0, 1, 0, 0, 0) :
  r(s, 2049) == 99 ? run_selftest(s) :
  __eval_done(eval_op(s, r(s, 2049), r(s, 2050), r(s, 2051), r(s, 2052)));
