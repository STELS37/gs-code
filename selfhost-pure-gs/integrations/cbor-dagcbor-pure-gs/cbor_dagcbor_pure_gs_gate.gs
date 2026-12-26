// cbor_dagcbor_pure_gs_gate.gs
// Autonomous deterministic Pure-GS zero-libc RFC 8949 CBOR Core Det & IPLD DAG-CBOR guard.
// Strict linear s:ints, zero recursion, zero nested iterate, zero bit-31 signed shifts.

// Memory map:
//   0..255   : CBOR byte buffer (1 byte 0..255 per slot)
//   256      : buf_len
//   257      : strict_dagcbor (1 = only tag 42, disallow undefined)
//   258      : strict_utf8 (1 = reject NUL/control/invalid UTF-8 lead bytes)
//   1000     : verdict (1=ACCEPT, 0=REJECT)
//   1001     : err_code (0=OK)
//   1002     : pos
//   1003     : items_seen
//   1004     : sp (stack depth 0..8)
//   1010     : phase (0=ITEM, 1=UTF8, 2=KEYCMP)
//   1011     : scan_cur
//   1012     : scan_end
//   1013     : kc_prev_off
//   1014     : kc_cur_off
//   1015     : kc_len
//   1016     : kc_idx
//   1017     : kc_new_off (to save as prev_key_off after cmp)
//   1026     : pass_count
//   1028..1031: group ok flags (canon, frame, dag, map/dos)
//   1100..1139: stack (8 frames x 5 ints: kind, rem, prev_off, prev_len, cur_off)
//               kind: 1=ARR, 2=MAP_KEY, 3=MAP_VAL, 4=TAG
//   7936..7943: summary (magic, overall_ok, pass, total, canon_ok, frame_ok, dag_ok, map_dos_ok)
//   7944..7987: per-test pass flags (44 tests)

fn fail_s(s: ints, code: int) -> ints =
    let s1 = ints_set(s, 1000, 0) in
    ints_set(s1, 1001, code);

fn __push_frame(s: ints, kind: int, rem: int) -> ints =
    let sp = ints_get(s, 1004, 0) in
    let b = 1100 + sp * 5 in
    let s1 = ints_set(s, b, kind) in
    let s2 = ints_set(s1, b + 1, rem) in
    let s3 = ints_set(s2, b + 2, -1) in
    let s4 = ints_set(s3, b + 3, -1) in
    let s5 = ints_set(s4, b + 4, -1) in
    ints_set(s5, 1004, sp + 1);

fn __start_keycmp(s: ints, prev_off: int, cur_off: int, klen: int) -> ints =
    let s1 = ints_set(s, 1013, prev_off) in
    let s2 = ints_set(s1, 1014, cur_off) in
    let s3 = ints_set(s2, 1015, klen) in
    let s4 = ints_set(s3, 1016, 0) in
    let s5 = ints_set(s4, 1017, cur_off) in
    ints_set(s5, 1010, 2);

fn __set_map_val(s: ints, b: int, cur_off: int, cur_len: int) -> ints =
    let s1 = ints_set(s, b, 3) in
    let s2 = ints_set(s1, b + 2, cur_off) in
    let s3 = ints_set(s2, b + 3, cur_len) in
    ints_set(s3, 1010, 0);

fn __finish_item_top(s: ints, sp: int) -> ints =
    let b = 1100 + (sp - 1) * 5 in
    let kind = ints_get(s, b, 0) in
    let rem = ints_get(s, b + 1, 0) in
    kind == 4 ? ints_set(s, 1004, sp - 1) :
    (kind == 1 ? (rem <= 1 ? ints_set(s, 1004, sp - 1) : ints_set(s, b + 1, rem - 1)) :
    (kind == 3 ? (rem <= 1 ? ints_set(s, 1004, sp - 1) : ints_set(ints_set(s, b, 2), b + 1, rem - 1)) :
    __finish_map_key(s, b)));

fn __finish_map_key(s: ints, b: int) -> ints =
    let prev_off = ints_get(s, b + 2, -1) in
    let prev_len = ints_get(s, b + 3, -1) in
    let cur_off = ints_get(s, b + 4, 0) in
    let pos = ints_get(s, 1002, 0) in
    let cur_len = pos - cur_off in
    prev_len < 0 ? __set_map_val(s, b, cur_off, cur_len) :
    (cur_len < prev_len ? fail_s(s, 12) :
    (cur_len > prev_len ? __set_map_val(s, b, cur_off, cur_len) :
    __start_keycmp(s, prev_off, cur_off, cur_len)));

fn __after_item_done(s: ints) -> ints =
    let ok = ints_get(s, 1000, 0) in
    let sp = ints_get(s, 1004, 0) in
    (ok == 1 ? (sp > 0 ? __finish_item_top(s, sp) : s) : s);

fn __mark_key_start_if_map(s: ints, pos: int) -> ints =
    let sp = ints_get(s, 1004, 0) in
    let b = 1100 + (sp - 1) * 5 in
    let is_mk = (sp > 0 ? (ints_get(s, b, 0) == 2 ? 1 : 0) : 0) in
    is_mk == 1 ? ints_set(s, b + 4, pos) : s;

// Unwind empty containers (e.g. closing an inner array/map inside a parent)
fn __maybe_pop_done(s: ints) -> ints =
    let sp = ints_get(s, 1004, 0) in
    let ok = ints_get(s, 1000, 0) in
    (ok == 1 ? (sp > 0 ? __maybe_pop_done_b(s, sp) : s) : s);

fn __maybe_pop_done_b(s: ints, sp: int) -> ints =
    let b = 1100 + (sp - 1) * 5 in
    let kind = ints_get(s, b, 0) in
    let rem = ints_get(s, b + 1, 0) in
    (kind == 4 ? ints_set(s, 1004, sp - 1) :
    (kind == 1 ? (rem <= 0 ? ints_set(s, 1004, sp - 1) : s) :
    (kind == 3 ? (rem <= 0 ? ints_set(s, 1004, sp - 1) : s) : s)));

// Wait: unwinding multiple nested closed containers without recursion:
// Handled cleanly by __finish_item_top only decrementing on real item completion;
// we only ever push when rem > 0 and pop immediately when rem == 1!
// That leaves ONE subtle case: when a nested array finishes its last item,
// popping that array completes the array item for its parent!
// So we keep a pending_pop count: decrementing parent happens in PHASE_POP (3)!

fn __dispatch_mt(s: ints, mt: int, ai: int, hdr: int, arg: int, pos: int, buf_len: int, is_u64: int) -> ints =
    mt == 0 ? __after_prim(s, pos + hdr) :
    (mt == 1 ? __after_prim(s, pos + hdr) :
    (mt == 2 ? __do_bstr(s, pos + hdr, arg, buf_len, is_u64) :
    (mt == 3 ? __do_tstr(s, pos + hdr, arg, buf_len, is_u64) :
    (mt == 4 ? __do_arr(s, pos + hdr, arg, is_u64) :
    (mt == 5 ? __do_map(s, pos + hdr, arg, is_u64) :
    (mt == 6 ? __do_tag(s, pos + hdr, arg, is_u64) :
    __do_simple(s, ai, pos, hdr, buf_len)))))));

fn __after_prim(s: ints, new_pos: int) -> ints =
    let s1 = ints_set(s, 1002, new_pos) in
    __begin_finish_chain(s1);

fn __begin_finish_chain(s: ints) -> ints =
    let sp = ints_get(s, 1004, 0) in
    sp == 0 ? ints_set(s, 1005, 1) : __begin_finish_top(s, sp);

fn __begin_finish_top(s: ints, sp: int) -> ints =
    let b = 1100 + (sp - 1) * 5 in
    let kind = ints_get(s, b, 0) in
    let rem = ints_get(s, b + 1, 0) in
    kind == 4 ? ints_set(ints_set(s, 1004, sp - 1), 1010, 3) :
    (kind == 1 ? (rem <= 1 ? ints_set(ints_set(s, 1004, sp - 1), 1010, 3) : ints_set(s, b + 1, rem - 1)) :
    (kind == 3 ? (rem <= 1 ? ints_set(ints_set(s, 1004, sp - 1), 1010, 3) : ints_set(ints_set(s, b, 2), b + 1, rem - 1)) :
    __finish_map_key(s, b)));

fn __do_bstr(s: ints, start: int, arg: int, buf_len: int, is_u64: int) -> ints =
    is_u64 == 1 ? fail_s(s, 5) : (start + arg > buf_len ? fail_s(s, 1) : __after_prim(s, start + arg));

fn __do_tstr(s: ints, start: int, arg: int, buf_len: int, is_u64: int) -> ints =
    let strict_u = ints_get(s, 258, 0) in
    is_u64 == 1 ? fail_s(s, 5) :
    (start + arg > buf_len ? fail_s(s, 1) :
    ((strict_u == 1 ? (arg > 0 ? 1 : 0) : 0) == 1 ? __start_utf8(s, start, start + arg) : __after_prim(s, start + arg)));

fn __start_utf8(s: ints, start: int, endp: int) -> ints =
    let s1 = ints_set(s, 1011, start) in
    let s2 = ints_set(s1, 1012, endp) in
    ints_set(s2, 1010, 1);

fn __do_arr(s: ints, next_pos: int, arg: int, is_u64: int) -> ints =
    let sp = ints_get(s, 1004, 0) in
    is_u64 == 1 ? fail_s(s, 5) :
    (sp >= 8 ? fail_s(s, 31) :
    (arg == 0 ? __after_prim(s, next_pos) :
    __push_frame(ints_set(s, 1002, next_pos), 1, arg)));

fn __do_map(s: ints, next_pos: int, arg: int, is_u64: int) -> ints =
    let sp = ints_get(s, 1004, 0) in
    is_u64 == 1 ? fail_s(s, 5) :
    (sp >= 8 ? fail_s(s, 31) :
    (arg == 0 ? __after_prim(s, next_pos) :
    __push_frame(ints_set(s, 1002, next_pos), 2, arg)));

fn __do_tag(s: ints, next_pos: int, arg: int, is_u64: int) -> ints =
    let sp = ints_get(s, 1004, 0) in
    let sd = ints_get(s, 257, 0) in
    let bad_tag = (sd == 1 ? (is_u64 == 1 ? 1 : (arg != 42 ? 1 : 0)) : 0) in
    bad_tag == 1 ? fail_s(s, 10) :
    (sp >= 8 ? fail_s(s, 31) :
    __push_frame(ints_set(s, 1002, next_pos), 4, 1));

fn __do_simple(s: ints, ai: int, pos: int, hdr: int, buf_len: int) -> ints =
    let sd = ints_get(s, 257, 0) in
    (ai == 20 ? __after_prim(s, pos + hdr) :
    (ai == 21 ? __after_prim(s, pos + hdr) :
    (ai == 22 ? __after_prim(s, pos + hdr) :
    (ai == 23 ? (sd == 1 ? fail_s(s, 11) : __after_prim(s, pos + hdr)) :
    (ai == 24 ? __do_simple24(s, pos, buf_len, sd) :
    (ai >= 25 ? (pos + hdr > buf_len ? fail_s(s, 1) : __after_prim(s, pos + hdr)) :
    (sd == 1 ? fail_s(s, 11) : __after_prim(s, pos + hdr))))))));

fn __do_simple24(s: ints, pos: int, buf_len: int, sd: int) -> ints =
    pos + 2 > buf_len ? fail_s(s, 1) :
    (ints_get(s, pos + 1, 0) < 32 ? fail_s(s, 4) :
    (sd == 1 ? fail_s(s, 11) : __after_prim(s, pos + 2)));

fn __parse_item_hdr(s: ints, pos: int, buf_len: int) -> ints =
    let items = ints_get(s, 1003, 0) + 1 in
    let s1 = ints_set(s, 1003, items) in
    items > 64 ? fail_s(s1, 30) : __parse_item_hdr_b(s1, pos, buf_len);

fn __parse_item_hdr_b(s: ints, pos: int, buf_len: int) -> ints =
    let s0 = __mark_key_start_if_map(s, pos) in
    let ib = ints_get(s0, pos, 0) in
    let mt = ib >> 5 in
    let ai = ib & 31 in
    (ai >= 28 ? (ai == 31 ? fail_s(s0, 3) : fail_s(s0, 2)) :
    (ai < 24 ? __dispatch_mt(s0, mt, ai, 1, ai, pos, buf_len, 0) :
    (ai == 24 ? __hdr_ai24(s0, mt, pos, buf_len) :
    (ai == 25 ? __hdr_ai25(s0, mt, pos, buf_len) :
    (ai == 26 ? __hdr_ai26(s0, mt, pos, buf_len) :
    __hdr_ai27(s0, mt, pos, buf_len))))));

fn __hdr_ai24(s: ints, mt: int, pos: int, buf_len: int) -> ints =
    pos + 2 > buf_len ? fail_s(s, 1) :
    (mt == 7 ? __dispatch_mt(s, 7, 24, 2, 0, pos, buf_len, 0) :
    (ints_get(s, pos + 1, 0) < 24 ? fail_s(s, 4) :
    __dispatch_mt(s, mt, 24, 2, ints_get(s, pos + 1, 0), pos, buf_len, 0)));

fn __hdr_ai25(s: ints, mt: int, pos: int, buf_len: int) -> ints =
    pos + 3 > buf_len ? fail_s(s, 1) :
    (mt == 7 ? __dispatch_mt(s, 7, 25, 3, 0, pos, buf_len, 0) :
    ((ints_get(s, pos + 1, 0) * 256 + ints_get(s, pos + 2, 0)) < 256 ? fail_s(s, 4) :
    __dispatch_mt(s, mt, 25, 3, ints_get(s, pos + 1, 0) * 256 + ints_get(s, pos + 2, 0), pos, buf_len, 0)));

fn __hdr_ai26(s: ints, mt: int, pos: int, buf_len: int) -> ints =
    pos + 5 > buf_len ? fail_s(s, 1) :
    (mt == 7 ? __dispatch_mt(s, 7, 26, 5, 0, pos, buf_len, 0) :
    ((ints_get(s, pos + 1, 0) * 256 + ints_get(s, pos + 2, 0)) == 0 ? fail_s(s, 4) :
    (ints_get(s, pos + 1, 0) >= 128 ? fail_s(s, 5) :
    __dispatch_mt(s, mt, 26, 5, (ints_get(s, pos + 1, 0) * 256 + ints_get(s, pos + 2, 0)) * 65536 + (ints_get(s, pos + 3, 0) * 256 + ints_get(s, pos + 4, 0)), pos, buf_len, 0))));

fn __hdr_ai27(s: ints, mt: int, pos: int, buf_len: int) -> ints =
    pos + 9 > buf_len ? fail_s(s, 1) :
    (mt == 7 ? __dispatch_mt(s, 7, 27, 9, 0, pos, buf_len, 0) :
    (((ints_get(s, pos + 1, 0) | ints_get(s, pos + 2, 0) | ints_get(s, pos + 3, 0) | ints_get(s, pos + 4, 0)) == 0) ? fail_s(s, 4) :
    __dispatch_mt(s, mt, 27, 9, 0, pos, buf_len, 1)));

fn __phase_item(s: ints) -> ints =
    let pos = ints_get(s, 1002, 0) in
    let buf_len = ints_get(s, 256, 0) in
    let sp = ints_get(s, 1004, 0) in
    let rdone = ints_get(s, 1005, 0) in
    (pos >= buf_len ? (sp > 0 ? fail_s(s, 1) : s) : (rdone == 1 ? fail_s(s, 6) : __parse_item_hdr(s, pos, buf_len)));

fn __phase_utf8(s: ints) -> ints =
    let cur = ints_get(s, 1011, 0) in
    let endp = ints_get(s, 1012, 0) in
    let b = ints_get(s, cur, 0) in
    let bad = (b < 32 ? 1 : (b == 127 ? 1 : (b == 192 ? 1 : (b == 193 ? 1 : (b >= 245 ? 1 : 0))))) in
    bad == 1 ? fail_s(s, 20) :
    (cur + 1 >= endp ? __after_prim(ints_set(s, 1010, 0), endp) : ints_set(s, 1011, cur + 1));

fn __phase_keycmp(s: ints) -> ints =
    let po = ints_get(s, 1013, 0) in
    let co = ints_get(s, 1014, 0) in
    let kl = ints_get(s, 1015, 0) in
    let ki = ints_get(s, 1016, 0) in
    let sp = ints_get(s, 1004, 0) in
    let fb = 1100 + (sp - 1) * 5 in
    let pb = ints_get(s, po + ki, 0) in
    let cb = ints_get(s, co + ki, 0) in
    cb < pb ? fail_s(s, 12) :
    (cb > pb ? __set_map_val(s, fb, ints_get(s, 1017, 0), kl) :
    (ki + 1 >= kl ? fail_s(s, 13) : ints_set(s, 1016, ki + 1)));

fn __phase_pop(s: ints) -> ints =
    let s1 = ints_set(s, 1010, 0) in
    __begin_finish_chain(s1);

fn __cbor_step(s: ints, _k: int) -> ints =
    let ok = ints_get(s, 1000, 0) in
    let ph = ints_get(s, 1010, 0) in
    ok == 0 ? s :
    (ph == 0 ? __phase_item(s) :
    (ph == 1 ? __phase_utf8(s) :
    (ph == 2 ? __phase_keycmp(s) : __phase_pop(s))));

fn __reset_cbor(s: ints) -> ints =
    let s1 = ints_set(s, 1000, 1) in
    let s2 = ints_set(s1, 1001, 0) in
    let s3 = ints_set(s2, 1002, 0) in
    let s4 = ints_set(s3, 1003, 0) in
    let s5 = ints_set(s4, 1004, 0) in
    let s6 = ints_set(s5, 1005, 0) in
    ints_set(s6, 1010, 0);

fn __check_eof(s: ints) -> ints =
    let ok = ints_get(s, 1000, 0) in
    let ph = ints_get(s, 1010, 0) in
    let sp = ints_get(s, 1004, 0) in
    let pos = ints_get(s, 1002, 0) in
    let buf_len = ints_get(s, 256, 0) in
    ok == 0 ? s :
    (ph != 0 ? fail_s(s, 1) :
    (sp != 0 ? fail_s(s, 1) :
    (pos != buf_len ? fail_s(s, 6) : s)));

fn validate_cbor_s(s: ints) -> ints =
    let s1 = __reset_cbor(s) in
    let buf_len = ints_get(s1, 256, 0) in
    buf_len <= 0 ? fail_s(s1, 1) : __check_eof(iterate(__cbor_step, 200, s1));

fn __record_result(s: ints, slot: int, exp_v: int, exp_e: int, grp: int) -> ints =
    let got_v = ints_get(s, 1000, 0) in
    let got_e = ints_get(s, 1001, 0) in
    let ok = (got_v == exp_v ? (got_e == exp_e ? 1 : 0) : 0) in
    let s1 = ints_set(s, 7944 + slot, ok) in
    let gslot = grp == 0 ? 1028 : (grp == 1 ? 1029 : (grp == 2 ? 1030 : 1031)) in
    let gcur = ints_get(s1, gslot, 0) in
    ints_set(s1, gslot, ok == 1 ? gcur : 0);

fn __sum_pass_step(s: ints, k: int) -> ints =
    ints_get(s, 7944 + k, 0) == 1 ? ints_set(s, 1026, ints_get(s, 1026, 0) + 1) : s;

// t01_uint_0
fn __load_b_0(s: ints) -> ints =
    ints_set(s, 0, 0);
fn __run_t_0(s: ints) -> ints =
    let s1 = __load_b_0(s) in
    let s2 = ints_set(s1, 256, 1) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 0, 1, 0, 0);

// t02_uint_23
fn __load_b_1(s: ints) -> ints =
    ints_set(s, 0, 23);
fn __run_t_1(s: ints) -> ints =
    let s1 = __load_b_1(s) in
    let s2 = ints_set(s1, 256, 1) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 1, 1, 0, 0);

// t03_uint_24
fn __load_b_2(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 24) in
    ints_set(__b0, 1, 24);
fn __run_t_2(s: ints) -> ints =
    let s1 = __load_b_2(s) in
    let s2 = ints_set(s1, 256, 2) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 2, 1, 0, 0);

// t04_uint_256
fn __load_b_3(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 25) in
    let __b1 = ints_set(__b0, 1, 1) in
    ints_set(__b1, 2, 0);
fn __run_t_3(s: ints) -> ints =
    let s1 = __load_b_3(s) in
    let s2 = ints_set(s1, 256, 3) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 3, 1, 0, 0);

// t05_uint_65536
fn __load_b_4(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 26) in
    let __b1 = ints_set(__b0, 1, 0) in
    let __b2 = ints_set(__b1, 2, 1) in
    let __b3 = ints_set(__b2, 3, 0) in
    ints_set(__b3, 4, 0);
fn __run_t_4(s: ints) -> ints =
    let s1 = __load_b_4(s) in
    let s2 = ints_set(s1, 256, 5) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 4, 1, 0, 0);

// t06_uint_2p32
fn __load_b_5(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 27) in
    let __b1 = ints_set(__b0, 1, 0) in
    let __b2 = ints_set(__b1, 2, 0) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    ints_set(__b7, 8, 0);
fn __run_t_5(s: ints) -> ints =
    let s1 = __load_b_5(s) in
    let s2 = ints_set(s1, 256, 9) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 5, 1, 0, 0);

// t07_nint_m1
fn __load_b_6(s: ints) -> ints =
    ints_set(s, 0, 32);
fn __run_t_6(s: ints) -> ints =
    let s1 = __load_b_6(s) in
    let s2 = ints_set(s1, 256, 1) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 6, 1, 0, 0);

// t08_nc_u8_5
fn __load_b_7(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 24) in
    ints_set(__b0, 1, 5);
fn __run_t_7(s: ints) -> ints =
    let s1 = __load_b_7(s) in
    let s2 = ints_set(s1, 256, 2) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 7, 0, 4, 0);

// t09_nc_u8_23
fn __load_b_8(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 24) in
    ints_set(__b0, 1, 23);
fn __run_t_8(s: ints) -> ints =
    let s1 = __load_b_8(s) in
    let s2 = ints_set(s1, 256, 2) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 8, 0, 4, 0);

// t10_nc_u16_ff
fn __load_b_9(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 25) in
    let __b1 = ints_set(__b0, 1, 0) in
    ints_set(__b1, 2, 255);
fn __run_t_9(s: ints) -> ints =
    let s1 = __load_b_9(s) in
    let s2 = ints_set(s1, 256, 3) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 9, 0, 4, 0);

// t11_nc_u32_ffff
fn __load_b_10(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 26) in
    let __b1 = ints_set(__b0, 1, 0) in
    let __b2 = ints_set(__b1, 2, 0) in
    let __b3 = ints_set(__b2, 3, 255) in
    ints_set(__b3, 4, 255);
fn __run_t_10(s: ints) -> ints =
    let s1 = __load_b_10(s) in
    let s2 = ints_set(s1, 256, 5) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 10, 0, 4, 0);

// t12_nc_u64_u32
fn __load_b_11(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 27) in
    let __b1 = ints_set(__b0, 1, 0) in
    let __b2 = ints_set(__b1, 2, 0) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 1) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    ints_set(__b7, 8, 0);
fn __run_t_11(s: ints) -> ints =
    let s1 = __load_b_11(s) in
    let s2 = ints_set(s1, 256, 9) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 11, 0, 4, 0);

// t13_nc_nint_5
fn __load_b_12(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 56) in
    ints_set(__b0, 1, 5);
fn __run_t_12(s: ints) -> ints =
    let s1 = __load_b_12(s) in
    let s2 = ints_set(s1, 256, 2) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 12, 0, 4, 0);

// t14_trunc_u8
fn __load_b_13(s: ints) -> ints =
    ints_set(s, 0, 24);
fn __run_t_13(s: ints) -> ints =
    let s1 = __load_b_13(s) in
    let s2 = ints_set(s1, 256, 1) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 13, 0, 1, 0);

// t15_empty
fn __load_b_14(s: ints) -> ints =
    s;
fn __run_t_14(s: ints) -> ints =
    let s1 = __load_b_14(s) in
    let s2 = ints_set(s1, 256, 0) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 14, 0, 1, 1);

// t16_trailing
fn __load_b_15(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 0) in
    ints_set(__b0, 1, 1);
fn __run_t_15(s: ints) -> ints =
    let s1 = __load_b_15(s) in
    let s2 = ints_set(s1, 256, 2) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 15, 0, 6, 1);

// t17_res_ai_28
fn __load_b_16(s: ints) -> ints =
    ints_set(s, 0, 28);
fn __run_t_16(s: ints) -> ints =
    let s1 = __load_b_16(s) in
    let s2 = ints_set(s1, 256, 1) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 16, 0, 2, 1);

// t18_res_ai_29
fn __load_b_17(s: ints) -> ints =
    ints_set(s, 0, 29);
fn __run_t_17(s: ints) -> ints =
    let s1 = __load_b_17(s) in
    let s2 = ints_set(s1, 256, 1) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 17, 0, 2, 1);

// t19_res_ai_30
fn __load_b_18(s: ints) -> ints =
    ints_set(s, 0, 30);
fn __run_t_18(s: ints) -> ints =
    let s1 = __load_b_18(s) in
    let s2 = ints_set(s1, 256, 1) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 18, 0, 2, 1);

// t20_indef_bstr
fn __load_b_19(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 95) in
    ints_set(__b0, 1, 255);
fn __run_t_19(s: ints) -> ints =
    let s1 = __load_b_19(s) in
    let s2 = ints_set(s1, 256, 2) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 19, 0, 3, 1);

// t21_indef_arr
fn __load_b_20(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 159) in
    let __b1 = ints_set(__b0, 1, 1) in
    ints_set(__b1, 2, 255);
fn __run_t_20(s: ints) -> ints =
    let s1 = __load_b_20(s) in
    let s2 = ints_set(s1, 256, 3) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 20, 0, 3, 1);

// t22_indef_map
fn __load_b_21(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 191) in
    ints_set(__b0, 1, 255);
fn __run_t_21(s: ints) -> ints =
    let s1 = __load_b_21(s) in
    let s2 = ints_set(s1, 256, 2) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 21, 0, 3, 1);

// t23_tag42_ok
fn __load_b_22(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 216) in
    let __b1 = ints_set(__b0, 1, 42) in
    let __b2 = ints_set(__b1, 2, 73) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 113) in
    let __b6 = ints_set(__b5, 6, 18) in
    let __b7 = ints_set(__b6, 7, 32) in
    let __b8 = ints_set(__b7, 8, 170) in
    let __b9 = ints_set(__b8, 9, 170) in
    let __b10 = ints_set(__b9, 10, 170) in
    ints_set(__b10, 11, 170);
fn __run_t_22(s: ints) -> ints =
    let s1 = __load_b_22(s) in
    let s2 = ints_set(s1, 256, 12) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 22, 1, 0, 2);

// t24_tag0_rej
fn __load_b_23(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 192) in
    let __b1 = ints_set(__b0, 1, 106) in
    let __b2 = ints_set(__b1, 2, 50) in
    let __b3 = ints_set(__b2, 3, 48) in
    let __b4 = ints_set(__b3, 4, 50) in
    let __b5 = ints_set(__b4, 5, 54) in
    let __b6 = ints_set(__b5, 6, 45) in
    let __b7 = ints_set(__b6, 7, 48) in
    let __b8 = ints_set(__b7, 8, 49) in
    let __b9 = ints_set(__b8, 9, 45) in
    let __b10 = ints_set(__b9, 10, 48) in
    ints_set(__b10, 11, 49);
fn __run_t_23(s: ints) -> ints =
    let s1 = __load_b_23(s) in
    let s2 = ints_set(s1, 256, 12) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 23, 0, 10, 2);

// t25_tag1_rej
fn __load_b_24(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 193) in
    ints_set(__b0, 1, 1);
fn __run_t_24(s: ints) -> ints =
    let s1 = __load_b_24(s) in
    let s2 = ints_set(s1, 256, 2) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 24, 0, 10, 2);

// t26_tag24_rej
fn __load_b_25(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 216) in
    let __b1 = ints_set(__b0, 1, 24) in
    let __b2 = ints_set(__b1, 2, 65) in
    ints_set(__b2, 3, 0);
fn __run_t_25(s: ints) -> ints =
    let s1 = __load_b_25(s) in
    let s2 = ints_set(s1, 256, 4) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 25, 0, 10, 2);

// t27_tag0_nonstrict
fn __load_b_26(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 192) in
    let __b1 = ints_set(__b0, 1, 98) in
    let __b2 = ints_set(__b1, 2, 111) in
    ints_set(__b2, 3, 107);
fn __run_t_26(s: ints) -> ints =
    let s1 = __load_b_26(s) in
    let s2 = ints_set(s1, 256, 4) in
    let s3 = ints_set(s2, 257, 0) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 26, 1, 0, 2);

// t28_simple_ok
fn __load_b_27(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 131) in
    let __b1 = ints_set(__b0, 1, 245) in
    let __b2 = ints_set(__b1, 2, 244) in
    ints_set(__b2, 3, 246);
fn __run_t_27(s: ints) -> ints =
    let s1 = __load_b_27(s) in
    let s2 = ints_set(s1, 256, 4) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 27, 1, 0, 2);

// t29_undef_rej
fn __load_b_28(s: ints) -> ints =
    ints_set(s, 0, 247);
fn __run_t_28(s: ints) -> ints =
    let s1 = __load_b_28(s) in
    let s2 = ints_set(s1, 256, 1) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 28, 0, 11, 2);

// t30_tstr_ok
fn __load_b_29(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 101) in
    let __b1 = ints_set(__b0, 1, 104) in
    let __b2 = ints_set(__b1, 2, 101) in
    let __b3 = ints_set(__b2, 3, 108) in
    let __b4 = ints_set(__b3, 4, 108) in
    ints_set(__b4, 5, 111);
fn __run_t_29(s: ints) -> ints =
    let s1 = __load_b_29(s) in
    let s2 = ints_set(s1, 256, 6) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 29, 1, 0, 2);

// t31_tstr_nul
fn __load_b_30(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 99) in
    let __b1 = ints_set(__b0, 1, 97) in
    let __b2 = ints_set(__b1, 2, 0) in
    ints_set(__b2, 3, 98);
fn __run_t_30(s: ints) -> ints =
    let s1 = __load_b_30(s) in
    let s2 = ints_set(s1, 256, 4) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 30, 0, 20, 2);

// t32_tstr_ctrl
fn __load_b_31(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 99) in
    let __b1 = ints_set(__b0, 1, 97) in
    let __b2 = ints_set(__b1, 2, 7) in
    ints_set(__b2, 3, 98);
fn __run_t_31(s: ints) -> ints =
    let s1 = __load_b_31(s) in
    let s2 = ints_set(s1, 256, 4) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 31, 0, 20, 2);

// t33_map_empty
fn __load_b_32(s: ints) -> ints =
    ints_set(s, 0, 160);
fn __run_t_32(s: ints) -> ints =
    let s1 = __load_b_32(s) in
    let s2 = ints_set(s1, 256, 1) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 32, 1, 0, 3);

// t34_map_sorted
fn __load_b_33(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 163) in
    let __b1 = ints_set(__b0, 1, 97) in
    let __b2 = ints_set(__b1, 2, 97) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 97) in
    let __b5 = ints_set(__b4, 5, 98) in
    let __b6 = ints_set(__b5, 6, 2) in
    let __b7 = ints_set(__b6, 7, 98) in
    let __b8 = ints_set(__b7, 8, 97) in
    let __b9 = ints_set(__b8, 9, 97) in
    ints_set(__b9, 10, 3);
fn __run_t_33(s: ints) -> ints =
    let s1 = __load_b_33(s) in
    let s2 = ints_set(s1, 256, 11) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 33, 1, 0, 3);

// t35_map_bad_lex
fn __load_b_34(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 162) in
    let __b1 = ints_set(__b0, 1, 97) in
    let __b2 = ints_set(__b1, 2, 98) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 97) in
    let __b5 = ints_set(__b4, 5, 97) in
    ints_set(__b5, 6, 2);
fn __run_t_34(s: ints) -> ints =
    let s1 = __load_b_34(s) in
    let s2 = ints_set(s1, 256, 7) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 34, 0, 12, 3);

// t36_map_bad_len
fn __load_b_35(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 162) in
    let __b1 = ints_set(__b0, 1, 98) in
    let __b2 = ints_set(__b1, 2, 97) in
    let __b3 = ints_set(__b2, 3, 97) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 97) in
    let __b6 = ints_set(__b5, 6, 98) in
    ints_set(__b6, 7, 2);
fn __run_t_35(s: ints) -> ints =
    let s1 = __load_b_35(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 35, 0, 12, 3);

// t37_map_dup_key
fn __load_b_36(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 162) in
    let __b1 = ints_set(__b0, 1, 97) in
    let __b2 = ints_set(__b1, 2, 97) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 97) in
    let __b5 = ints_set(__b4, 5, 97) in
    ints_set(__b5, 6, 2);
fn __run_t_36(s: ints) -> ints =
    let s1 = __load_b_36(s) in
    let s2 = ints_set(s1, 256, 7) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 36, 0, 13, 3);

// t38_map_unclosed
fn __load_b_37(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 161) in
    let __b1 = ints_set(__b0, 1, 97) in
    ints_set(__b1, 2, 97);
fn __run_t_37(s: ints) -> ints =
    let s1 = __load_b_37(s) in
    let s2 = ints_set(s1, 256, 3) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 37, 0, 1, 3);

// t39_depth_8_ok
fn __load_b_38(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 129) in
    let __b1 = ints_set(__b0, 1, 129) in
    let __b2 = ints_set(__b1, 2, 129) in
    let __b3 = ints_set(__b2, 3, 129) in
    let __b4 = ints_set(__b3, 4, 129) in
    let __b5 = ints_set(__b4, 5, 129) in
    let __b6 = ints_set(__b5, 6, 129) in
    let __b7 = ints_set(__b6, 7, 129) in
    ints_set(__b7, 8, 0);
fn __run_t_38(s: ints) -> ints =
    let s1 = __load_b_38(s) in
    let s2 = ints_set(s1, 256, 9) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 38, 1, 0, 4);

// t40_depth_9_rej
fn __load_b_39(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 129) in
    let __b1 = ints_set(__b0, 1, 129) in
    let __b2 = ints_set(__b1, 2, 129) in
    let __b3 = ints_set(__b2, 3, 129) in
    let __b4 = ints_set(__b3, 4, 129) in
    let __b5 = ints_set(__b4, 5, 129) in
    let __b6 = ints_set(__b5, 6, 129) in
    let __b7 = ints_set(__b6, 7, 129) in
    let __b8 = ints_set(__b7, 8, 129) in
    ints_set(__b8, 9, 0);
fn __run_t_39(s: ints) -> ints =
    let s1 = __load_b_39(s) in
    let s2 = ints_set(s1, 256, 10) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 39, 0, 31, 4);

// t41_items_64_ok
fn __load_b_40_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 152) in
    let __b1 = ints_set(__b0, 1, 63) in
    let __b2 = ints_set(__b1, 2, 1) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 1) in
    let __b6 = ints_set(__b5, 6, 1) in
    let __b7 = ints_set(__b6, 7, 1) in
    let __b8 = ints_set(__b7, 8, 1) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 1) in
    let __b11 = ints_set(__b10, 11, 1) in
    let __b12 = ints_set(__b11, 12, 1) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 1) in
    ints_set(__b14, 15, 1);
fn __load_b_40_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 1) in
    let __b1 = ints_set(__b0, 17, 1) in
    let __b2 = ints_set(__b1, 18, 1) in
    let __b3 = ints_set(__b2, 19, 1) in
    let __b4 = ints_set(__b3, 20, 1) in
    let __b5 = ints_set(__b4, 21, 1) in
    let __b6 = ints_set(__b5, 22, 1) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 1) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 1) in
    let __b11 = ints_set(__b10, 27, 1) in
    let __b12 = ints_set(__b11, 28, 1) in
    let __b13 = ints_set(__b12, 29, 1) in
    let __b14 = ints_set(__b13, 30, 1) in
    ints_set(__b14, 31, 1);
fn __load_b_40_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 1) in
    let __b1 = ints_set(__b0, 33, 1) in
    let __b2 = ints_set(__b1, 34, 1) in
    let __b3 = ints_set(__b2, 35, 1) in
    let __b4 = ints_set(__b3, 36, 1) in
    let __b5 = ints_set(__b4, 37, 1) in
    let __b6 = ints_set(__b5, 38, 1) in
    let __b7 = ints_set(__b6, 39, 1) in
    let __b8 = ints_set(__b7, 40, 1) in
    let __b9 = ints_set(__b8, 41, 1) in
    let __b10 = ints_set(__b9, 42, 1) in
    let __b11 = ints_set(__b10, 43, 1) in
    let __b12 = ints_set(__b11, 44, 1) in
    let __b13 = ints_set(__b12, 45, 1) in
    let __b14 = ints_set(__b13, 46, 1) in
    ints_set(__b14, 47, 1);
fn __load_b_40_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 1) in
    let __b1 = ints_set(__b0, 49, 1) in
    let __b2 = ints_set(__b1, 50, 1) in
    let __b3 = ints_set(__b2, 51, 1) in
    let __b4 = ints_set(__b3, 52, 1) in
    let __b5 = ints_set(__b4, 53, 1) in
    let __b6 = ints_set(__b5, 54, 1) in
    let __b7 = ints_set(__b6, 55, 1) in
    let __b8 = ints_set(__b7, 56, 1) in
    let __b9 = ints_set(__b8, 57, 1) in
    let __b10 = ints_set(__b9, 58, 1) in
    let __b11 = ints_set(__b10, 59, 1) in
    let __b12 = ints_set(__b11, 60, 1) in
    let __b13 = ints_set(__b12, 61, 1) in
    let __b14 = ints_set(__b13, 62, 1) in
    ints_set(__b14, 63, 1);
fn __load_b_40_c4(s: ints) -> ints =
    ints_set(s, 64, 1);
fn __load_b_40(s: ints) -> ints =
    let __s0 = __load_b_40_c0(s) in
    let __s1 = __load_b_40_c1(__s0) in
    let __s2 = __load_b_40_c2(__s1) in
    let __s3 = __load_b_40_c3(__s2) in
    __load_b_40_c4(__s3);
fn __run_t_40(s: ints) -> ints =
    let s1 = __load_b_40(s) in
    let s2 = ints_set(s1, 256, 65) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 40, 1, 0, 4);

// t42_items_65_rej
fn __load_b_41_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 152) in
    let __b1 = ints_set(__b0, 1, 64) in
    let __b2 = ints_set(__b1, 2, 1) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 1) in
    let __b6 = ints_set(__b5, 6, 1) in
    let __b7 = ints_set(__b6, 7, 1) in
    let __b8 = ints_set(__b7, 8, 1) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 1) in
    let __b11 = ints_set(__b10, 11, 1) in
    let __b12 = ints_set(__b11, 12, 1) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 1) in
    ints_set(__b14, 15, 1);
fn __load_b_41_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 1) in
    let __b1 = ints_set(__b0, 17, 1) in
    let __b2 = ints_set(__b1, 18, 1) in
    let __b3 = ints_set(__b2, 19, 1) in
    let __b4 = ints_set(__b3, 20, 1) in
    let __b5 = ints_set(__b4, 21, 1) in
    let __b6 = ints_set(__b5, 22, 1) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 1) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 1) in
    let __b11 = ints_set(__b10, 27, 1) in
    let __b12 = ints_set(__b11, 28, 1) in
    let __b13 = ints_set(__b12, 29, 1) in
    let __b14 = ints_set(__b13, 30, 1) in
    ints_set(__b14, 31, 1);
fn __load_b_41_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 1) in
    let __b1 = ints_set(__b0, 33, 1) in
    let __b2 = ints_set(__b1, 34, 1) in
    let __b3 = ints_set(__b2, 35, 1) in
    let __b4 = ints_set(__b3, 36, 1) in
    let __b5 = ints_set(__b4, 37, 1) in
    let __b6 = ints_set(__b5, 38, 1) in
    let __b7 = ints_set(__b6, 39, 1) in
    let __b8 = ints_set(__b7, 40, 1) in
    let __b9 = ints_set(__b8, 41, 1) in
    let __b10 = ints_set(__b9, 42, 1) in
    let __b11 = ints_set(__b10, 43, 1) in
    let __b12 = ints_set(__b11, 44, 1) in
    let __b13 = ints_set(__b12, 45, 1) in
    let __b14 = ints_set(__b13, 46, 1) in
    ints_set(__b14, 47, 1);
fn __load_b_41_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 1) in
    let __b1 = ints_set(__b0, 49, 1) in
    let __b2 = ints_set(__b1, 50, 1) in
    let __b3 = ints_set(__b2, 51, 1) in
    let __b4 = ints_set(__b3, 52, 1) in
    let __b5 = ints_set(__b4, 53, 1) in
    let __b6 = ints_set(__b5, 54, 1) in
    let __b7 = ints_set(__b6, 55, 1) in
    let __b8 = ints_set(__b7, 56, 1) in
    let __b9 = ints_set(__b8, 57, 1) in
    let __b10 = ints_set(__b9, 58, 1) in
    let __b11 = ints_set(__b10, 59, 1) in
    let __b12 = ints_set(__b11, 60, 1) in
    let __b13 = ints_set(__b12, 61, 1) in
    let __b14 = ints_set(__b13, 62, 1) in
    ints_set(__b14, 63, 1);
fn __load_b_41_c4(s: ints) -> ints =
    let __b0 = ints_set(s, 64, 1) in
    ints_set(__b0, 65, 1);
fn __load_b_41(s: ints) -> ints =
    let __s0 = __load_b_41_c0(s) in
    let __s1 = __load_b_41_c1(__s0) in
    let __s2 = __load_b_41_c2(__s1) in
    let __s3 = __load_b_41_c3(__s2) in
    __load_b_41_c4(__s3);
fn __run_t_41(s: ints) -> ints =
    let s1 = __load_b_41(s) in
    let s2 = ints_set(s1, 256, 66) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 41, 0, 30, 4);

// t43_bad_utf8_c0
fn __load_b_42(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 97) in
    ints_set(__b0, 1, 192);
fn __run_t_42(s: ints) -> ints =
    let s1 = __load_b_42(s) in
    let s2 = ints_set(s1, 256, 2) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 42, 0, 20, 4);

// t44_trunc_bstr
fn __load_b_43(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 68) in
    let __b1 = ints_set(__b0, 1, 1) in
    ints_set(__b1, 2, 2);
fn __run_t_43(s: ints) -> ints =
    let s1 = __load_b_43(s) in
    let s2 = ints_set(s1, 256, 3) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = validate_cbor_s(s4) in
    __record_result(s5, 43, 0, 1, 4);

fn __batch_0(s: ints) -> ints =
    let __c0 = __run_t_0(s) in
    let __c1 = __run_t_1(__c0) in
    let __c2 = __run_t_2(__c1) in
    let __c3 = __run_t_3(__c2) in
    let __c4 = __run_t_4(__c3) in
    let __c5 = __run_t_5(__c4) in
    let __c6 = __run_t_6(__c5) in
    let __c7 = __run_t_7(__c6) in
    let __c8 = __run_t_8(__c7) in
    let __c9 = __run_t_9(__c8) in
    __run_t_10(__c9);

fn __batch_1(s: ints) -> ints =
    let __c11 = __run_t_11(s) in
    let __c12 = __run_t_12(__c11) in
    let __c13 = __run_t_13(__c12) in
    let __c14 = __run_t_14(__c13) in
    let __c15 = __run_t_15(__c14) in
    let __c16 = __run_t_16(__c15) in
    let __c17 = __run_t_17(__c16) in
    let __c18 = __run_t_18(__c17) in
    let __c19 = __run_t_19(__c18) in
    let __c20 = __run_t_20(__c19) in
    __run_t_21(__c20);

fn __batch_2(s: ints) -> ints =
    let __c22 = __run_t_22(s) in
    let __c23 = __run_t_23(__c22) in
    let __c24 = __run_t_24(__c23) in
    let __c25 = __run_t_25(__c24) in
    let __c26 = __run_t_26(__c25) in
    let __c27 = __run_t_27(__c26) in
    let __c28 = __run_t_28(__c27) in
    let __c29 = __run_t_29(__c28) in
    let __c30 = __run_t_30(__c29) in
    let __c31 = __run_t_31(__c30) in
    __run_t_32(__c31);

fn __batch_3(s: ints) -> ints =
    let __c33 = __run_t_33(s) in
    let __c34 = __run_t_34(__c33) in
    let __c35 = __run_t_35(__c34) in
    let __c36 = __run_t_36(__c35) in
    let __c37 = __run_t_37(__c36) in
    let __c38 = __run_t_38(__c37) in
    let __c39 = __run_t_39(__c38) in
    let __c40 = __run_t_40(__c39) in
    let __c41 = __run_t_41(__c40) in
    let __c42 = __run_t_42(__c41) in
    __run_t_43(__c42);

fn __finalize(s: ints) -> ints =
    let s0 = iterate(__sum_pass_step, 44, ints_set(s, 1026, 0)) in
    let pc = ints_get(s0, 1026, 0) in
    let tc = 44 in
    let c_ok = ints_get(s0, 1028, 0) in
    let f_ok = ints_get(s0, 1029, 0) in
    let d_ok = ints_get(s0, 1030, 0) in
    let m_ok = ints_get(s0, 1031, 0) in
    let all_ok = (pc == tc ? (c_ok == 1 ? (f_ok == 1 ? (d_ok == 1 ? (m_ok == 1 ? 1 : 0) : 0) : 0) : 0) : 0) in
    let s1 = ints_set(s0, 7936, 1128419154) in
    let s2 = ints_set(s1, 7937, all_ok) in
    let s3 = ints_set(s2, 7938, pc) in
    let s4 = ints_set(s3, 7939, tc) in
    let s5 = ints_set(s4, 7940, c_ok) in
    let s6 = ints_set(s5, 7941, f_ok) in
    let s7 = ints_set(s6, 7942, d_ok) in
    ints_set(s7, 7943, m_ok);

fn main(s: ints) -> ints =
    let s1 = ints_set(s, 1026, 0) in
    let s2 = ints_set(s1, 1028, 1) in
    let s3 = ints_set(s2, 1029, 1) in
    let s4 = ints_set(s3, 1030, 1) in
    let s5 = ints_set(s4, 1031, 1) in
    let s6 = __batch_0(s5) in
    let s7 = __batch_1(s6) in
    let s8 = __batch_2(s7) in
    let s9 = __batch_3(s8) in
    __finalize(s9);
