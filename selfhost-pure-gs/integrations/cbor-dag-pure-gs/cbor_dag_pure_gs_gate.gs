// Standalone Pure-GS Zero-Libc RFC 8949 Deterministic/Canonical CBOR & DAG-CBOR Gate
// Subsystem: selfhost-pure-gs/integrations/cbor-dag-pure-gs/cbor_dag_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints passing and flat iterate(...) loops (zero recursion, zero nested iterate,
// zero multi-use `let` bindings on `ints`) per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Memory map (geo = 8192):
//   s[0..255]     : primary CBOR input / encode buffer (bytes 0..255)
//   s[1000..1030] : parser/encoder registers
//     1000: pos, 1001: len, 1002: ok, 1003: err
//     1004: depth, 1005: max_depth, 1006: items_parsed
//     1007: last_major, 1008: last_ai, 1009: last_arg
//     1010: last_len, 1011: last_start
//     1012: enc_pos, 1013: strict_dag, 1014: tag42_seen
//     1015: root_done, 1016: cmp_res, 1017: utf8_pos, 1018: utf8_ok
//     1019: pop_done, 1020: sp (frame stack pointer 0..16)
//     1021: mode (0=read, 1=adv, 2=utf8, 3=cmp)
//     1022: item_start, 1023: item_len, 1024: in_tag42
//     1025: str_start, 1026: str_len
//     1027..1030: cmp_sa, cmp_sb, cmp_idx, cmp_len
//   s[1100..1107] : scratch sub-check pass bits for multi-vector checks
//   s[1200..1295] : iterative frame stack (16 frames x 6 ints)
//     +0: kind (1=array, 2=map_key, 3=map_val, 4=tag42_bstr)
//     +1: remaining, +2: prev_key_start, +3: prev_key_len, +4: cur_key_start, +5: has_prev
//   s[7936..7983] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (40), 7939: first_fail
//     7940: rt_ok (1..14), 7941: canon_ok (15..28), 7942: adv_ok (29..40)
//     7943: magic (0x43424447 = 1128416327 "CBDG")
//     7944..7983: per-check flags (1..40)
//
// Error codes:
//   0  = OK
//   1  = ERR_TRUNCATED
//   2  = ERR_NON_CANONICAL_INT
//   3  = ERR_INDEFINITE_LEN
//   4  = ERR_UTF8_INVALID
//   5  = ERR_MAP_ORDER
//   6  = ERR_MAP_DUP_KEY
//   7  = ERR_TRAILING_BYTES
//   8  = ERR_DEPTH_EXCEEDED
//   9  = ERR_UNDEFINED_SIMPLE
//   10 = ERR_INVALID_TAG42
//   11 = ERR_RESERVED_AI
//   12 = ERR_OVERFLOW_LEN
//   13 = ERR_NON_CANONICAL_SIMPLE
//   14 = ERR_BAD_FLOAT

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_err(s:ints, code:int) -> ints =
  w(w(s, 1002, 0), 1003, code);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn rec_do(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int) -> ints =
  w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1), 7939,
    (ok == 0 && prev_fail == 0) ? idx : prev_fail);

fn rec(s:ints, idx:int, ok:int) -> ints =
  rec_do(s, idx, ok, r(s, 7937), r(s, 7938), r(s, 7939));

// ---------------------------------------------------------------------------
// Deterministic encoder
// ---------------------------------------------------------------------------
fn enc_head_at(s:ints, base:int, major:int, arg:int, ep:int) -> ints =
  let m = major * 32 in
  arg <= 23 ? w(w(s, base + ep, m + arg), 1012, ep + 1) :
  arg <= 255 ? w(w(w(s, base + ep, m + 24), base + ep + 1, arg), 1012, ep + 2) :
  arg <= 65535 ? w(w(w(w(s, base + ep, m + 25), base + ep + 1, arg / 256), base + ep + 2, arg % 256), 1012, ep + 3) :
  let b0 = (arg / 16777216) % 256 in
  let b1 = (arg / 65536) % 256 in
  let b2 = (arg / 256) % 256 in
  let b3 = arg % 256 in
  w(put4(w(s, base + ep, m + 26), base + ep + 1, b0, b1, b2, b3), 1012, ep + 5);

fn enc_head(s:ints, base:int, major:int, arg:int) -> ints =
  enc_head_at(s, base, major, arg, r(s, 1012));

fn enc_simple_at(s:ints, base:int, val:int, ep:int) -> ints =
  w(w(s, base + ep, 224 + val), 1012, ep + 1);

fn enc_simple(s:ints, base:int, val:int) -> ints =
  enc_simple_at(s, base, val, r(s, 1012));

// ---------------------------------------------------------------------------
// Single flat state-machine parser (zero recursion, zero nested iterate,
// strict single-use linear `s:ints` parameter threading)
// ---------------------------------------------------------------------------
fn reset_parser(s:ints, in_len:int, max_d:int, strict_dag:int) -> ints =
  put8(put8(put8(put8(s,
    1000, 0, in_len, 1, 0, 0, max_d, 0, 0),
    1008, 0, 0, 0, 0, 0, strict_dag, 0, 0),
    1016, 0, 0, 1, 0, 0, 0, 0, 0),
    1024, 0, 0, 0, 0, 0, 0, 0, 0);

fn push_frame_do(s:ints, kind:int, rem:int, sp:int, max_d:int, depth:int) -> ints =
  (depth + 1 > max_d || sp >= 16) ? set_err(s, 8) :
  let fb = 1200 + (sp * 6) in
  w(w(w(w(w(put4(s, fb, kind, rem, 0, 0), fb + 4, 0), fb + 5, 0), 1020, sp + 1), 1004, depth + 1), 1021, 0);

fn push_frame(s:ints, kind:int, rem:int) -> ints =
  push_frame_do(s, kind, rem, r(s, 1020), r(s, 1005), r(s, 1004));

fn rh_ai24(s:ints, pos:int, len:int, major:int) -> ints =
  pos + 2 > len ? set_err(s, 1) :
  let v = r(s, pos + 1) in
  v < 24 ? set_err(s, major == 7 ? 13 : 2) : w(w(s, 1009, v), 1000, pos + 2);

fn rh_ai25(s:ints, pos:int, len:int, major:int) -> ints =
  pos + 3 > len ? set_err(s, 1) :
  let v = (r(s, pos + 1) * 256) + r(s, pos + 2) in
  major == 7 ? set_err(s, 14) :
  v < 256 ? set_err(s, 2) : w(w(s, 1009, v), 1000, pos + 3);

fn rh_ai26(s:ints, pos:int, len:int, major:int) -> ints =
  pos + 5 > len ? set_err(s, 1) :
  let b0 = r(s, pos + 1) in
  let b1 = r(s, pos + 2) in
  let b2 = r(s, pos + 3) in
  let b3 = r(s, pos + 4) in
  major == 7 ? set_err(s, 14) :
  b0 >= 128 ? set_err(s, 12) :
  let v = (b0 * 16777216) + (b1 * 65536) + (b2 * 256) + b3 in
  v < 65536 ? set_err(s, 2) : w(w(s, 1009, v), 1000, pos + 5);

fn rh_dispatch(s:ints, pos:int, len:int, major:int, ai:int) -> ints =
  ai <= 23 ? w(w(s, 1009, ai), 1000, pos + 1) :
  ai == 24 ? rh_ai24(s, pos, len, major) :
  ai == 25 ? rh_ai25(s, pos, len, major) :
  ai == 26 ? rh_ai26(s, pos, len, major) :
  ai == 27 ? (pos + 9 > len ? set_err(s, 1) : set_err(s, 12)) :
  ai == 31 ? set_err(s, 3) :
  set_err(s, 11);

fn rh_after_ib(s:ints, pos:int, len:int, ib:int) -> ints =
  let major = ib / 32 in
  let ai = ib % 32 in
  rh_dispatch(w(w(s, 1007, major), 1008, ai), pos, len, major, ai);

fn rh_do(s:ints, pos:int, len:int) -> ints =
  pos >= len ? set_err(s, 1) : rh_after_ib(s, pos, len, r(s, pos));

fn read_head(s:ints) -> ints =
  rh_do(s, r(s, 1000), r(s, 1001));

fn enter_adv(s:ints, item_start:int, item_len:int) -> ints =
  w(w(w(s, 1022, item_start), 1023, item_len), 1021, 1);

fn utf8_2b(s:ints, start:int, n:int, pos:int) -> ints =
  pos + 2 > n ? set_err(s, 4) :
  let b1 = r(s, start + pos + 1) in
  (b1 >= 128 && b1 <= 191) ? w(s, 1017, pos + 2) : set_err(s, 4);

fn utf8_3b(s:ints, start:int, n:int, pos:int, b0:int) -> ints =
  pos + 3 > n ? set_err(s, 4) :
  let b1 = r(s, start + pos + 1) in
  let b2 = r(s, start + pos + 2) in
  let cont_ok = (b1 >= 128 && b1 <= 191 && b2 >= 128 && b2 <= 191) ? 1 : 0 in
  let bad_ov = (b0 == 224 && b1 < 160) ? 1 : 0 in
  let bad_sur = (b0 == 237 && b1 >= 160) ? 1 : 0 in
  (cont_ok == 1 && bad_ov == 0 && bad_sur == 0) ? w(s, 1017, pos + 3) : set_err(s, 4);

fn utf8_4b(s:ints, start:int, n:int, pos:int, b0:int) -> ints =
  pos + 4 > n ? set_err(s, 4) :
  let b1 = r(s, start + pos + 1) in
  let b2 = r(s, start + pos + 2) in
  let b3 = r(s, start + pos + 3) in
  let cont_ok = (b1 >= 128 && b1 <= 191 && b2 >= 128 && b2 <= 191 && b3 >= 128 && b3 <= 191) ? 1 : 0 in
  let bad_ov4 = (b0 == 240 && b1 < 144) ? 1 : 0 in
  let bad_hi = (b0 == 244 && b1 > 143) ? 1 : 0 in
  (cont_ok == 1 && bad_ov4 == 0 && bad_hi == 0) ? w(s, 1017, pos + 4) : set_err(s, 4);

fn utf8_step_b0(s:ints, start:int, n:int, pos:int, b0:int) -> ints =
  b0 <= 127 ? w(s, 1017, pos + 1) :
  (b0 >= 194 && b0 <= 223) ? utf8_2b(s, start, n, pos) :
  (b0 >= 224 && b0 <= 239) ? utf8_3b(s, start, n, pos, b0) :
  (b0 >= 240 && b0 <= 244) ? utf8_4b(s, start, n, pos, b0) :
  set_err(s, 4);

fn utf8_do(s:ints, start:int, n:int, pos:int, ist:int) -> ints =
  pos >= n ?
    enter_adv(w(w(w(s, 1010, n), 1011, start), 1000, start + n), ist, (start + n) - ist) :
  utf8_step_b0(s, start, n, pos, r(s, start + pos));

fn do_utf8_tick(s:ints) -> ints =
  utf8_do(s, r(s, 1025), r(s, 1026), r(s, 1017), r(s, 1022));

fn commit_map_key(s:ints, fb:int, item_start:int, item_len:int) -> ints =
  w(w(w(w(w(s, fb, 3), fb + 2, item_start), fb + 3, item_len), fb + 5, 1), 1021, 0);

fn cmp_do(s:ints, sa:int, sb:int, idx:int, len:int, fb:int, ist:int, ilen:int) -> ints =
  idx >= len ? set_err(s, 6) :
  let ba = r(s, sa + idx) in
  let bb = r(s, sb + idx) in
  ba < bb ? commit_map_key(s, fb, ist, ilen) :
  ba > bb ? set_err(s, 5) :
  w(s, 1029, idx + 1);

fn do_cmp_tick(s:ints) -> ints =
  let sp = r(s, 1020) in
  cmp_do(s, r(s, 1027), r(s, 1028), r(s, 1029), r(s, 1030),
    1200 + ((sp - 1) * 6), r(s, 1022), r(s, 1023));

fn adv_map_key(s:ints, fb:int, ist:int, ilen:int, has_p:int, pk_s:int, pk_l:int) -> ints =
  has_p == 0 ? commit_map_key(s, fb, ist, ilen) :
  pk_l < ilen ? commit_map_key(s, fb, ist, ilen) :
  pk_l > ilen ? set_err(s, 5) :
  w(put4(s, 1027, pk_s, ist, 0, pk_l), 1021, 3);

fn adv_frame(s:ints, sp:int, ist:int, ilen:int, fb:int, fkind:int, frem:int, depth:int) -> ints =
  fkind == 1 ?
    (frem <= 1 ? w(w(s, 1020, sp - 1), 1004, depth - 1) :
      w(w(s, fb + 1, frem - 1), 1021, 0)) :
  fkind == 2 ?
    adv_map_key(s, fb, ist, ilen, r(s, fb + 5), r(s, fb + 2), r(s, fb + 3)) :
  fkind == 3 ?
    (frem <= 1 ? w(w(s, 1020, sp - 1), 1004, depth - 1) :
      w(w(w(s, fb, 2), fb + 1, frem - 1), 1021, 0)) :
  w(w(s, 1020, sp - 1), 1004, depth - 1);

fn adv_do(s:ints, sp:int, ist:int, ilen:int) -> ints =
  sp == 0 ? w(w(s, 1015, 1), 1021, 0) :
  let fb = 1200 + ((sp - 1) * 6) in
  adv_frame(s, sp, ist, ilen, fb, r(s, fb), r(s, fb + 1), r(s, 1004));

fn do_adv_tick(s:ints) -> ints =
  adv_do(s, r(s, 1020), r(s, 1022), r(s, 1023));

fn hbt_finish(s:ints, major:int, arg:int, after_head:int, item_start:int) -> ints =
  major == 3 ?
    w(w(w(w(w(w(s, 1022, item_start), 1025, after_head), 1026, arg), 1017, 0), 1018, 1), 1021, 2) :
  enter_adv(w(w(w(s, 1010, arg), 1011, after_head), 1000, after_head + arg),
    item_start, (after_head + arg) - item_start);

fn hbt_check(s:ints, major:int, arg:int, after_head:int, in_tag42:int, item_start:int, in_len:int, first_b:int) -> ints =
  after_head + arg > in_len ? set_err(s, 12) :
  (in_tag42 == 1 && (arg < 2 || first_b != 0)) ? set_err(s, 10) :
  hbt_finish(in_tag42 == 1 ? w(s, 1014, 1) : s, major, arg, after_head, item_start);

fn handle_bstr_tstr(s:ints, major:int, arg:int, after_head:int, in_tag42:int, item_start:int) -> ints =
  hbt_check(s, major, arg, after_head, in_tag42, item_start, r(s, 1001), r(s, after_head));

fn hi_do(s:ints, item_start:int, in_tag42:int, major:int, ai:int, arg:int, after_head:int, sd:int) -> ints =
  (major == 0 || major == 1) ? enter_adv(s, item_start, after_head - item_start) :
  (major == 2 || major == 3) ? handle_bstr_tstr(s, major, arg, after_head, in_tag42, item_start) :
  major == 4 ? (arg > 0 ? push_frame(s, 1, arg) : enter_adv(s, item_start, after_head - item_start)) :
  major == 5 ? (arg > 0 ? push_frame(s, 2, arg) : enter_adv(s, item_start, after_head - item_start)) :
  major == 6 ?
    (arg == 42 ? push_frame(s, 4, 1) :
      sd == 1 ? set_err(s, 10) : push_frame(s, 1, 1)) :
  (ai == 20 || ai == 21 || ai == 22) ? enter_adv(s, item_start, after_head - item_start) :
  ai == 23 ? set_err(s, 9) :
  set_err(s, 13);

fn handle_item(s:ints, item_start:int, in_tag42:int) -> ints =
  hi_do(s, item_start, in_tag42, r(s, 1007), r(s, 1008), r(s, 1009), r(s, 1000), r(s, 1013));

fn drt_check_tag42(s:ints, item_start:int, in_tag42:int, major:int) -> ints =
  (in_tag42 == 1 && major != 2) ? set_err(s, 10) : handle_item(s, item_start, in_tag42);

fn drt_after_inc(s:ints, item_start:int, sp_now:int, major:int) -> ints =
  let top_kind = sp_now > 0 ? r(s, 1200 + ((sp_now - 1) * 6)) : 0 in
  let in_tag42 = (sp_now > 0 && top_kind == 4) ? 1 : 0 in
  drt_check_tag42(s, item_start, in_tag42, major);

fn drt_after_inc_s(s:ints, item_start:int) -> ints =
  drt_after_inc(s, item_start, r(s, 1020), r(s, 1007));

fn drt_after_head(s:ints, item_start:int, h_ok:int) -> ints =
  h_ok == 0 ? s : drt_after_inc_s(w(s, 1006, r(s, 1006) + 1), item_start);

fn drt_after_head_s(s:ints, item_start:int) -> ints =
  drt_after_head(s, item_start, r(s, 1002));

fn drt_start(s:ints, item_start:int) -> ints =
  drt_after_head_s(read_head(s), item_start);

fn do_read_tick(s:ints) -> ints =
  drt_start(s, r(s, 1000));

fn dispatch_mode(s:ints, mode:int) -> ints =
  mode == 1 ? do_adv_tick(s) :
  mode == 2 ? do_utf8_tick(s) :
  mode == 3 ? do_cmp_tick(s) :
  do_read_tick(s);

fn parse_step_do(s:ints, ok:int, sp:int, rd:int, mode:int) -> ints =
  (ok == 0 || (rd == 1 && sp == 0)) ? s : dispatch_mode(s, mode);

fn parse_step(s:ints, _i:int) -> ints =
  parse_step_do(s, r(s, 1002), r(s, 1020), r(s, 1015), r(s, 1021));

fn vcd_end(s:ints, ok:int, fpos:int, flen:int, fsp:int, frd:int) -> ints =
  ok == 0 ? s :
  (fsp != 0 || frd == 0) ? set_err(s, 1) :
  fpos != flen ? set_err(s, 7) : s;

fn vcd_end_s(s:ints) -> ints =
  vcd_end(s, r(s, 1002), r(s, 1000), r(s, 1001), r(s, 1020), r(s, 1015));

fn validate_cbor_doc(s:ints, in_len:int, max_d:int, strict_dag:int) -> ints =
  vcd_end_s(iterate(parse_step, 256, reset_parser(s, in_len, max_d, strict_dag)));

// ---------------------------------------------------------------------------
// Check recording helpers (zero multi-use `let` on `ints`)
// ---------------------------------------------------------------------------
fn cvr_end(s:ints, idx:int, ok:int, err:int) -> ints =
  rec(s, idx, (ok == 1 && err == 0) ? 1 : 0);

fn cvr_end_s(s:ints, idx:int) -> ints =
  cvr_end(s, idx, r(s, 1002), r(s, 1003));

fn chk_valid_rec(s:ints, idx:int, n:int, max_d:int, sd:int) -> ints =
  cvr_end_s(validate_cbor_doc(s, n, max_d, sd), idx);

fn cer_end(s:ints, idx:int, exp_err:int, ok:int, err:int) -> ints =
  rec(s, idx, (ok == 0 && err == exp_err) ? 1 : 0);

fn cer_end_s(s:ints, idx:int, exp_err:int) -> ints =
  cer_end(s, idx, exp_err, r(s, 1002), r(s, 1003));

fn chk_err_rec(s:ints, idx:int, n:int, max_d:int, sd:int, exp_err:int) -> ints =
  cer_end_s(validate_cbor_doc(s, n, max_d, sd), idx, exp_err);

fn save_ok_s(s:ints, slot:int, ok:int, err:int) -> ints =
  w(s, slot, (ok == 1 && err == 0) ? 1 : 0);

fn val_ok_bit(s:ints, slot:int, n:int, max_d:int, sd:int) -> ints =
  let sv = validate_cbor_doc(s, n, max_d, sd) in
  save_ok_s(sv, slot, 0, 0);

fn vok_end(s:ints, slot:int) -> ints =
  w(s, slot, (r(s, 1002) == 1 && r(s, 1003) == 0) ? 1 : 0);

fn vok(s:ints, slot:int, n:int, max_d:int, sd:int) -> ints =
  vok_end(validate_cbor_doc(s, n, max_d, sd), slot);

fn verr_end(s:ints, slot:int, exp_err:int) -> ints =
  w(s, slot, (r(s, 1002) == 0 && r(s, 1003) == exp_err) ? 1 : 0);

fn verr(s:ints, slot:int, n:int, max_d:int, sd:int, exp_err:int) -> ints =
  verr_end(validate_cbor_doc(s, n, max_d, sd), slot, exp_err);

fn rec_and2(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 1100) == 1 && r(s, 1101) == 1) ? 1 : 0);

fn rec_and3(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 1100) == 1 && r(s, 1101) == 1 && r(s, 1102) == 1) ? 1 : 0);

fn enc_chk1_do(s:ints, idx:int, exp_len:int, exp_b0:int, l:int, b0:int) -> ints =
  let sv = validate_cbor_doc(s, l, 8, 1) in
  rec(sv, idx, (l == exp_len && b0 == exp_b0 && r(sv, 1002) == 1) ? 1 : 0);

fn enc_chk1_end(s:ints, idx:int, hdr_ok:int) -> ints =
  rec(s, idx, (hdr_ok == 1 && r(s, 1002) == 1) ? 1 : 0);

fn enc_chk1_run(s:ints, idx:int, l:int, hdr_ok:int) -> ints =
  enc_chk1_end(validate_cbor_doc(s, l, 8, 1), idx, hdr_ok);

fn enc_chk1(s:ints, idx:int, exp_len:int, exp_b0:int) -> ints =
  enc_chk1_run(s, idx, r(s, 1012), (r(s, 1012) == exp_len && r(s, 0) == exp_b0) ? 1 : 0);

fn enc_chk2(s:ints, idx:int, exp_len:int, exp_b0:int, exp_b1:int) -> ints =
  enc_chk1_run(s, idx, r(s, 1012), (r(s, 1012) == exp_len && r(s, 0) == exp_b0 && r(s, 1) == exp_b1) ? 1 : 0);

fn enc_chk3_off(s:ints, idx:int, exp_len:int, exp_b0:int, off2:int, exp_b2:int) -> ints =
  enc_chk1_run(s, idx, r(s, 1012), (r(s, 1012) == exp_len && r(s, 0) == exp_b0 && r(s, off2) == exp_b2) ? 1 : 0);

fn enc_chk3(s:ints, idx:int, exp_len:int, exp_b0:int, exp_b1:int, exp_b2:int) -> ints =
  enc_chk1_run(s, idx, r(s, 1012), (r(s, 1012) == exp_len && r(s, 0) == exp_b0 && r(s, 1) == exp_b1 && r(s, 2) == exp_b2) ? 1 : 0);

fn fill_arr_step(s:ints, i:int) -> ints = w(s, i, 129);

// ---------------------------------------------------------------------------
// 40-check deterministic gate (strict single-use linear threading)
// ---------------------------------------------------------------------------
fn run_group1a(s:ints) -> ints =
  // 1. uint 0
  let c1 = enc_chk1(enc_head(w(s, 1012, 0), 0, 0, 0), 1, 1, 0) in
  // 2. uint 23
  let c2 = enc_chk1(enc_head(w(c1, 1012, 0), 0, 0, 23), 2, 1, 23) in
  // 3. uint 24
  let c3 = enc_chk2(enc_head(w(c2, 1012, 0), 0, 0, 24), 3, 2, 24, 24) in
  // 4. uint 256
  enc_chk3(enc_head(w(c3, 1012, 0), 0, 0, 256), 4, 3, 25, 1, 0);

fn run_group1b(s:ints) -> ints =
  // 5. uint 65536
  let c5 = enc_chk3_off(enc_head(w(s, 1012, 0), 0, 0, 65536), 5, 5, 26, 2, 1) in
  // 6. nint -1
  let c6 = enc_chk1(enc_head(w(c5, 1012, 0), 0, 1, 0), 6, 1, 32) in
  // 7. nint -100
  enc_chk2(enc_head(w(c6, 1012, 0), 0, 1, 99), 7, 2, 56, 99);

fn run_group1c(s:ints) -> ints =
  // 8. bstr empty & 3-byte h'010203'
  let s8a = vok(w(s, 0, 64), 1100, 1, 8, 1) in
  let s8b = vok(put4(s8a, 0, 67, 1, 2, 3), 1101, 4, 8, 1) in
  let c8 = rec_and2(s8b, 8) in
  // 9. tstr "hello"
  let c9 = chk_valid_rec(put4(w(w(c8, 4, 108), 5, 111), 0, 101, 104, 101, 108), 9, 6, 8, 1) in
  // 10. tstr UTF-8 2-byte (c3 a9) & 3-byte (e2 82 ac)
  let s10a = vok(w(w(w(c9, 0, 98), 1, 195), 2, 169), 1100, 3, 8, 1) in
  let s10b = vok(put4(s10a, 0, 99, 226, 130, 172), 1101, 4, 8, 1) in
  let c10 = rec_and2(s10b, 10) in
  // 11. tstr UTF-8 4-byte (f0 9f 98 80)
  let c11 = chk_valid_rec(w(put4(c10, 0, 100, 240, 159, 152), 4, 128), 11, 5, 8, 1) in
  // 12. array [1, [2, 3], "a"] -> 83 01 82 02 03 61 61
  let c12 = chk_valid_rec(put4(put4(c11, 0, 131, 1, 130, 2), 4, 3, 97, 97, 0), 12, 7, 8, 1) in
  // 13. canonical map {"a":1, "b":2, "aa":3} -> a3 61 61 01 61 62 02 62 61 61 03
  let c13 = chk_valid_rec(w(w(w(put8(c12, 0, 163, 97, 97, 1, 97, 98, 2, 98), 8, 97), 9, 97), 10, 3), 13, 11, 8, 1) in
  // 14. simple: false (0xf4), true (0xf5), null (0xf6)
  let s14a = vok(enc_simple(w(c13, 1012, 0), 0, 20), 1100, 1, 8, 1) in
  let s14b = vok(enc_simple(w(s14a, 1012, 0), 0, 21), 1101, 1, 8, 1) in
  let s14c = vok(enc_simple(w(s14b, 1012, 0), 0, 22), 1102, 1, 8, 1) in
  rec_and3(s14c, 14);

fn run_group2(s:ints) -> ints =
  // 15. non-canonical uint 1-byte: 18 17 -> err=2
  let c15 = chk_err_rec(w(w(s, 0, 24), 1, 23), 15, 2, 8, 1, 2) in
  // 16. non-canonical uint 2-byte: 19 00 ff -> err=2
  let c16 = chk_err_rec(w(w(w(c15, 0, 25), 1, 0), 2, 255), 16, 3, 8, 1, 2) in
  // 17. non-canonical uint 4-byte: 1a 00 00 ff ff -> err=2
  let c17 = chk_err_rec(w(put4(c16, 0, 26, 0, 0, 255), 4, 255), 17, 5, 8, 1, 2) in
  // 18. non-canonical nint 1-byte: 38 05 -> err=2
  let c18 = chk_err_rec(w(w(c17, 0, 56), 1, 5), 18, 2, 8, 1, 2) in
  // 19. non-canonical tstr len: 78 01 61 -> err=2
  let c19 = chk_err_rec(w(w(w(c18, 0, 120), 1, 1), 2, 97), 19, 3, 8, 1, 2) in
  // 20. indefinite bstr: 5f ff -> err=3
  let c20 = chk_err_rec(w(w(c19, 0, 95), 1, 255), 20, 2, 8, 1, 3) in
  // 21. indefinite tstr: 7f ff -> err=3
  let c21 = chk_err_rec(w(w(c20, 0, 127), 1, 255), 21, 2, 8, 1, 3) in
  // 22. indefinite array: 9f ff -> err=3
  let c22 = chk_err_rec(w(w(c21, 0, 159), 1, 255), 22, 2, 8, 1, 3) in
  // 23. indefinite map: bf ff -> err=3
  let c23 = chk_err_rec(w(w(c22, 0, 191), 1, 255), 23, 2, 8, 1, 3) in
  // 24. undefined (0xf7) -> err=9
  let c24 = chk_err_rec(w(c23, 0, 247), 24, 1, 8, 1, 9) in
  // 25. non-canonical simple (f8 14) -> err=13
  let c25 = chk_err_rec(w(w(c24, 0, 248), 1, 20), 25, 2, 8, 1, 13) in
  // 26. invalid UTF-8 lone continuation (61 80) -> err=4
  let c26 = chk_err_rec(w(w(c25, 0, 97), 1, 128), 26, 2, 8, 1, 4) in
  // 27. invalid UTF-8 overlong (62 c0 af) & surrogate (63 ed a0 80) -> err=4
  let s27a = verr(w(w(w(c26, 0, 98), 1, 192), 2, 175), 1100, 3, 8, 1, 4) in
  let s27b = verr(put4(s27a, 0, 99, 237, 160, 128), 1101, 4, 8, 1, 4) in
  let c27 = rec_and2(s27b, 27) in
  // 28. map order (len2 before len1, b before a) & dup key
  let s28a = verr(put8(c27, 0, 162, 98, 97, 97, 1, 97, 98, 2), 1100, 8, 8, 1, 5) in
  let s28b = verr(w(w(w(put4(s28a, 0, 162, 97, 98, 1), 4, 97), 5, 97), 6, 2), 1101, 7, 8, 1, 5) in
  let s28c = verr(w(s28b, 2, 97), 1102, 7, 8, 1, 6) in
  rec_and3(s28c, 28);

fn run_group3(s:ints) -> ints =
  // 29. valid DAG-CBOR tag 42 CID: d8 2a 45 00 01 71 12 20
  let c29 = chk_valid_rec(put8(s, 0, 216, 42, 69, 0, 1, 113, 18, 32), 29, 8, 8, 1) in
  // 30. tag 42 missing 0x00 prefix: d8 2a 44 01 71 12 20 -> err=10
  let c30 = chk_err_rec(w(w(w(put4(c29, 0, 216, 42, 68, 1), 4, 113), 5, 18), 6, 32), 30, 7, 8, 1, 10) in
  // 31. tag 42 empty bstr: d8 2a 40 -> err=10
  let c31 = chk_err_rec(w(w(w(c30, 0, 216), 1, 42), 2, 64), 31, 3, 8, 1, 10) in
  // 32. tag 42 prefix-only bstr: d8 2a 41 00 -> err=10
  let c32 = chk_err_rec(put4(c31, 0, 216, 42, 65, 0), 32, 4, 8, 1, 10) in
  // 33. tag 42 wrapping tstr: d8 2a 61 00 -> err=10
  let c33 = chk_err_rec(put4(c32, 0, 216, 42, 97, 0), 33, 4, 8, 1, 10) in
  // 34. non-canonical tag 42: d9 00 2a 42 00 01 -> err=2
  let c34 = chk_err_rec(w(w(put4(c33, 0, 217, 0, 42, 66), 4, 0), 5, 1), 34, 6, 8, 1, 2) in
  // 35. trailing bytes: 01 00 -> err=7
  let c35 = chk_err_rec(w(w(c34, 0, 1), 1, 0), 35, 2, 8, 1, 7) in
  // 36. truncated uint (19 01 -> err=1) & truncated bstr (45 01 02 -> err=12)
  let s36a = verr(w(w(c35, 0, 25), 1, 1), 1100, 2, 8, 1, 1) in
  let s36b = verr(w(w(w(s36a, 0, 69), 1, 1), 2, 2), 1101, 3, 8, 1, 12) in
  let c36 = rec_and2(s36b, 36) in
  // 37. reserved ai=28/29/30 -> err=11
  let s37a = verr(w(c36, 0, 28), 1100, 1, 8, 1, 11) in
  let s37b = verr(w(s37a, 0, 29), 1101, 1, 8, 1, 11) in
  let s37c = verr(w(s37b, 0, 30), 1102, 1, 8, 1, 11) in
  let c37 = rec_and3(s37c, 37) in
  // 38. depth limit exact boundary: 8 nested arrays accepted
  let c38 = chk_valid_rec(w(iterate(fill_arr_step, 8, c37), 8, 0), 38, 9, 8, 1) in
  // 39. depth limit exceeded: 9 nested arrays -> err=8
  let c39 = chk_err_rec(w(iterate(fill_arr_step, 9, c38), 9, 0), 39, 10, 8, 1, 8) in
  // 40. nested map-in-array dup key (err=6) & huge bstr length overflow (err=12)
  let s40a = verr(put8(c39, 0, 129, 162, 97, 97, 1, 97, 97, 2), 1100, 8, 8, 1, 6) in
  let s40b = verr(w(put4(s40a, 0, 90, 127, 255, 255), 4, 255), 1101, 5, 8, 1, 12) in
  rec_and2(s40b, 40);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn main_finish_do(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 40 && total == 40) ? 1 : 0), 7943, 1128416327);

fn main_finish(s:ints) -> ints =
  main_finish_do(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1a = run_group1a(s0) in
  let s1b = run_group1b(s1a) in
  let s1 = run_group1c(s1b) in
  let s2 = run_group2(s1) in
  let s3 = run_group3(s2) in
  let s4 = iterate(group_ok_step, 14, w(s3, 7940, 1), 7944, 7940) in
  let s5 = iterate(group_ok_step, 14, w(s4, 7941, 1), 7958, 7941) in
  let s6 = iterate(group_ok_step, 12, w(s5, 7942, 1), 7972, 7942) in
  main_finish(s6);
