// Standalone Pure-GS Zero-Libc W3C Trace Context, Baggage & GCRA/Token-Bucket Gate
// Subsystem: selfhost-pure-gs/integrations/tracecontext-gcra-pure-gs/tracecontext_gcra_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1079] : Metadata & error code
//     1024 = err_code (0=OK, 1=EMPTY, 2=BAD_LEN, 3=BAD_VERSION, 4=BAD_DELIM,
//                      5=BAD_HEX, 6=ZERO_TRACE_ID, 7=ZERO_PARENT_ID,
//                      8=BAD_KEY, 9=BAD_VAL, 10=DUP_KEY, 11=TOO_MANY_PAIRS,
//                      12=CTRL_BYTE, 13=BAD_BAGGAGE, 14=NEG_INPUT, 15=OVERFLOW)
//     1025 = trace_flags, 1026 = sampled_flag (flags & 1), 1027 = pair_count
//     1028 = gcra_tat, 1029 = gcra_allow, 1030 = gcra_retry_after
//     1031 = tb_tokens, 1032 = tb_last_ts, 1033 = tb_allow, 1034 = tb_retry_after
//     1035..1055 = internal cursors/flags
//   s[2048..2079] : Key hashes (max 32 keys for duplicate detection)
//   s[2080..2111] : Key lengths (max 32 keys)
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, tc_ok, gcra_ok, abi_ver, magic)
//     magic = 1413695043 (0x54434743 "TCGC"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 0, 96), 1024, 32), 2048, 64);

fn is_lhex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;
fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) : (c - 87);

fn is_ctrl(c:int) -> int = (c < 32 || c == 127) ? 1 : 0;

// W3C tracestate key char: [a-z0-9_\-*/]
fn is_ts_key_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57)) ? 1 : 0;
fn is_ts_key_char(c:int) -> int =
  (is_ts_key_start(c) == 1 || c == 95 || c == 45 || c == 42 || c == 47) ? 1 : 0;

// W3C tracestate value char: 0x20..0x7E except ',' (44) and '=' (61)
fn is_ts_val_char(c:int) -> int =
  (c >= 32 && c <= 126 && c != 44 && c != 61) ? 1 : 0;

// RFC 7230 token char for Baggage keys (subset safe ASCII)
fn is_bag_key_char(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) ||
   c == 95 || c == 45 || c == 46 || c == 33 || c == 35 || c == 36 ||
   c == 37 || c == 38 || c == 39 || c == 42 || c == 43 || c == 94 ||
   c == 96 || c == 124 || c == 126) ? 1 : 0;

// ---------------------------------------------------------------------------
// 1. W3C traceparent parser & validator
//    Format: 00-<32-lhex>-<16-lhex>-<2-lhex> (length == 55)
// ---------------------------------------------------------------------------
fn tp_hex_step(s:ints, i:int, packed:int) -> ints =
  let base = packed / 100 in
  let nz_slot = packed - (base * 100) in
  let c = b(s, base + i) in
  is_lhex(c) == 0 ? set_err(s, 5) :
  (c != 48 ? w(s, 1024 + nz_slot, 1) : s);

fn tp_check_fields(s:ints) -> ints =
  let s1 = iterate(tp_hex_step, 32, s, 300 + 11) in
  let s2 = iterate(tp_hex_step, 16, s1, 3600 + 12) in
  let s3 = (is_lhex(b(s2, 53)) == 1 && is_lhex(b(s2, 54)) == 1) ? s2 : set_err(s2, 5) in
  r(s3, 1024) != 0 ? s3 :
  r(s3, 1035) == 0 ? set_err(s3, 6) :
  r(s3, 1036) == 0 ? set_err(s3, 7) :
  let flags = (hex_val(b(s3, 53)) * 16) + hex_val(b(s3, 54)) in
  w(w(s3, 1025, flags), 1026, flags & 1);

fn traceparent_parse(s:ints, len:int) -> ints =
  len <= 0 ? set_err(s, 1) :
  len != 55 ? set_err(s, 2) :
  (b(s, 0) != 48 || b(s, 1) != 48) ? set_err(s, 3) :
  (b(s, 2) != 45 || b(s, 35) != 45 || b(s, 52) != 45) ? set_err(s, 4) :
  tp_check_fields(w(w(s, 1035, 0), 1036, 0));

// ---------------------------------------------------------------------------
// 2. W3C tracestate & Baggage parser (key=val, comma-separated, dedup, limit)
//    mode: 0=tracestate, 1=baggage
//    1035 = cur_state (0=key_start, 1=key, 2=val)
//    1036 = cur_hash, 1037 = cur_klen, 1038 = cur_vlen
//    1039 = mode, 1040 = max_pairs, 1041 = dup_flag
// ---------------------------------------------------------------------------
fn dup_step(s:ints, i:int, count:int) -> ints =
  i >= count ? s :
  (r(s, 2048 + i) == r(s, 1036) && r(s, 2080 + i) == r(s, 1037)) ?
    w(s, 1041, 1) : s;

fn finish_pair(s:ints) -> ints =
  let pc = r(s, 1027) in
  let vlen = r(s, 1038) in
  let mode = r(s, 1039) in
  r(s, 1024) != 0 ? s :
  r(s, 1035) != 2 ? set_err(s, mode == 0 ? 9 : 13) :
  vlen == 0 ? set_err(s, mode == 0 ? 9 : 13) :
  pc >= r(s, 1040) ? set_err(s, 11) :
  let s1 = iterate(dup_step, pc, w(s, 1041, 0), pc) in
  r(s1, 1041) == 1 ? set_err(s1, 10) :
  w(w(w(w(w(w(w(s1, 2048 + pc, r(s1, 1036)), 2080 + pc, r(s1, 1037)),
        1027, pc + 1), 1035, 0), 1036, 0), 1037, 0), 1038, 0);

fn kv_add_key_char(s:ints, c:int) -> ints =
  let h = ((r(s, 1036) * 31) + c) & 1073741823 in
  w(w(w(s, 1036, h), 1037, r(s, 1037) + 1), 1035, 1);

fn kv_step_char(s:ints, c:int) -> ints =
  let st = r(s, 1035) in
  let mode = r(s, 1039) in
  r(s, 1024) != 0 ? s :
  is_ctrl(c) == 1 ? set_err(s, 12) :
  c == 44 ? finish_pair(s) :
  st == 0 ? (
    c == 61 ? set_err(s, 8) :
    (mode == 0 ? is_ts_key_start(c) : is_bag_key_char(c)) == 1 ?
      kv_add_key_char(s, c) : set_err(s, 8)
  ) :
  st == 1 ? (
    c == 61 ? w(s, 1035, 2) :
    (mode == 0 ? is_ts_key_char(c) : is_bag_key_char(c)) == 1 ?
      kv_add_key_char(s, c) : set_err(s, 8)
  ) :
  (mode == 0 ? (is_ts_val_char(c) == 1 ? w(s, 1038, r(s, 1038) + 1) : set_err(s, 9))
             : (c == 61 ? set_err(s, 13) : w(s, 1038, r(s, 1038) + 1)));

fn kv_step(s:ints, i:int, len:int) -> ints =
  i >= len ? s : kv_step_char(s, b(s, i));

fn kv_init(s:ints, mode:int, max_pairs:int) -> ints =
  w(w(w(w(w(w(w(s, 1027, 0), 1035, 0), 1036, 0), 1037, 0), 1038, 0), 1039, mode), 1040, max_pairs);

fn kv_list_parse(s:ints, len:int, mode:int, max_pairs:int) -> ints =
  len <= 0 ? set_err(s, 1) :
  finish_pair(iterate(kv_step, len, kv_init(s, mode, max_pairs), len));

// ---------------------------------------------------------------------------
// 3. Deterministic GCRA Rate-Limiter
//    MAX_SAFE = 1000000000 (1e9)
//    tau = emission_interval * burst
// ---------------------------------------------------------------------------
fn gcra_step(s:ints, now:int, emit_t:int, burst:int) -> ints =
  let max_safe = 1000000000 in
  (now < 0 || emit_t <= 0 || burst < 0) ? w(set_err(s, 14), 1029, 0) :
  (now > max_safe || emit_t > max_safe || burst > max_safe) ? w(set_err(s, 15), 1029, 0) :
  (emit_t > (max_safe / (burst == 0 ? 1 : burst))) ? w(set_err(s, 15), 1029, 0) :
  let tau = emit_t * burst in
  let tat = r(s, 1028) in
  let tat_base = tat > now ? tat : now in
  let allow_at = tat_base - tau in
  now >= allow_at ?
    w(w(w(s, 1028, tat_base + emit_t), 1029, 1), 1030, 0) :
    w(w(s, 1029, 0), 1030, allow_at - now);

// ---------------------------------------------------------------------------
// 4. Deterministic Token-Bucket Rate-Limiter
// ---------------------------------------------------------------------------
fn tb_init(s:ints, cap:int, tokens:int, ts:int) -> ints =
  w(w(s, 1031, tokens > cap ? cap : tokens), 1032, ts);

fn tb_consume(s:ints, now:int, cap:int, rate:int, cost:int) -> ints =
  let max_safe = 1000000000 in
  (now < 0 || cap <= 0 || rate <= 0 || cost < 0) ? w(set_err(s, 14), 1033, 0) :
  (now > max_safe || cap > max_safe || rate > max_safe) ? w(set_err(s, 15), 1033, 0) :
  let last = r(s, 1032) in
  let elapsed = now > last ? (now - last) : 0 in
  (elapsed > 0 && rate > (max_safe / elapsed)) ? w(set_err(s, 15), 1033, 0) :
  let added = elapsed * rate in
  let cur = r(s, 1031) + added in
  let avail = cur > cap ? cap : cur in
  let new_last = now > last ? now : last in
  avail >= cost ?
    w(w(w(w(s, 1031, avail - cost), 1032, new_last), 1033, 1), 1034, 0) :
    let deficit = cost - avail in
    let retry = (deficit + rate - 1) / rate in
    w(w(w(w(s, 1031, avail), 1032, new_last), 1033, 0), 1034, retry);

// ---------------------------------------------------------------------------
// Buffer writers & check helpers
// ---------------------------------------------------------------------------
fn wb1(s:ints, i:int, v:int) -> ints = w(s, i, v);
fn wb4(s:ints, i:int, a:int, b1:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a), i+1, b1), i+2, c), i+3, d);
fn wb8(s:ints, i:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> ints =
  wb4(wb4(s, i, a0, a1, a2, a3), i+4, a4, a5, a6, a7);

fn chk_eq(s:ints, id:int, slot:int, want:int) -> ints =
  w(s, 7943 + id, r(s, slot) == want ? 1 : 0);

fn chk_eq2(s:ints, id:int, sl1:int, w1:int, sl2:int, w2:int) -> ints =
  w(s, 7943 + id, (r(s, sl1) == w1 && r(s, sl2) == w2) ? 1 : 0);

fn chk_eq3(s:ints, id:int, sl1:int, w1:int, sl2:int, w2:int, sl3:int, w3:int) -> ints =
  w(s, 7943 + id, (r(s, sl1) == w1 && r(s, sl2) == w2 && r(s, sl3) == w3) ? 1 : 0);

// Write valid traceparent: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
fn put_valid_tp(s:ints, flags_hi:int, flags_lo:int) -> ints =
  let s1 = wb8(wb4(reset_state(s), 0, 48, 48, 45, 52), 4, 98, 102, 57, 50, 102, 51, 53, 55) in
  let s2 = wb8(wb8(s1, 12, 55, 98, 51, 52, 100, 97, 54, 97), 20, 51, 99, 101, 57, 50, 57, 100, 48) in
  let s3 = wb8(wb8(s2, 28, 101, 48, 101, 52, 55, 51, 54, 45), 36, 48, 48, 102, 48, 54, 55, 97, 97) in
  let s4 = wb8(s3, 44, 48, 98, 97, 57, 48, 50, 98, 55) in
  wb1(wb1(wb1(s4, 52, 45), 53, flags_hi), 54, flags_lo);

fn fill_zero_ascii(s:ints, i:int, base:int) -> ints = w(s, base + i, 48);

// ---------------------------------------------------------------------------
// Checks 1..10: W3C traceparent
// ---------------------------------------------------------------------------
fn run_c1_c10(s:ints) -> ints =
  let s1 = chk_eq3(traceparent_parse(put_valid_tp(s, 48, 49), 55), 1, 1024, 0, 1025, 1, 1026, 1) in
  let s2 = chk_eq3(traceparent_parse(put_valid_tp(s1, 48, 48), 55), 2, 1024, 0, 1025, 0, 1026, 0) in
  let s3 = chk_eq(traceparent_parse(put_valid_tp(s2, 48, 49), 54), 3, 1024, 2) in
  let s4 = chk_eq(traceparent_parse(reset_state(s3), 0), 4, 1024, 1) in
  let s5 = chk_eq(traceparent_parse(wb1(put_valid_tp(s4, 48, 49), 1, 49), 55), 5, 1024, 3) in
  let s6 = chk_eq(traceparent_parse(wb1(put_valid_tp(s5, 48, 49), 35, 95), 55), 6, 1024, 4) in
  let s7 = chk_eq(traceparent_parse(wb1(put_valid_tp(s6, 48, 49), 5, 65), 55), 7, 1024, 5) in
  let s8 = chk_eq(traceparent_parse(wb1(put_valid_tp(s7, 48, 49), 38, 103), 55), 8, 1024, 5) in
  let s9 = chk_eq(traceparent_parse(iterate(fill_zero_ascii, 32, put_valid_tp(s8, 48, 49), 3), 55), 9, 1024, 6) in
  chk_eq(traceparent_parse(iterate(fill_zero_ascii, 16, put_valid_tp(s9, 48, 49), 36), 55), 10, 1024, 7);

// ---------------------------------------------------------------------------
// Checks 11..18: W3C tracestate
// ---------------------------------------------------------------------------
fn run_c11_c18(s:ints) -> ints =
  let s1 = chk_eq2(kv_list_parse(wb4(wb1(wb1(reset_state(s), 4, 61), 5, 49), 0, 114, 111, 106, 111), 6, 0, 32), 11, 1024, 0, 1027, 1) in
  let s2 = chk_eq2(kv_list_parse(wb8(reset_state(s1), 0, 97, 61, 49, 44, 98, 61, 50, 0), 7, 0, 32), 12, 1024, 0, 1027, 2) in
  let s3 = chk_eq(kv_list_parse(wb4(reset_state(s2), 0, 61, 49, 0, 0), 2, 0, 32), 13, 1024, 8) in
  let s4 = chk_eq(kv_list_parse(wb4(reset_state(s3), 0, 65, 61, 49, 0), 3, 0, 32), 14, 1024, 8) in
  let s5 = chk_eq(kv_list_parse(wb4(reset_state(s4), 0, 97, 61, 10, 0), 3, 0, 32), 15, 1024, 12) in
  let s6 = chk_eq(kv_list_parse(wb8(reset_state(s5), 0, 97, 61, 49, 44, 97, 61, 50, 0), 7, 0, 32), 16, 1024, 10) in
  let s7 = chk_eq(kv_list_parse(wb4(wb8(reset_state(s6), 0, 97, 61, 49, 44, 98, 61, 50, 44), 8, 99, 61, 51, 0), 11, 0, 2), 17, 1024, 11) in
  chk_eq(kv_list_parse(wb4(reset_state(s7), 0, 97, 98, 99, 0), 3, 0, 32), 18, 1024, 9);

// ---------------------------------------------------------------------------
// Checks 19..22: W3C Baggage
// ---------------------------------------------------------------------------
fn run_c19_c22(s:ints) -> ints =
  let s1 = chk_eq2(kv_list_parse(wb8(reset_state(s), 0, 85, 61, 49, 44, 84, 61, 50, 0), 7, 1, 32), 19, 1024, 0, 1027, 2) in
  let s2 = chk_eq(kv_list_parse(wb4(reset_state(s1), 0, 85, 61, 13, 0), 3, 1, 32), 20, 1024, 12) in
  let s3 = chk_eq(kv_list_parse(wb4(reset_state(s2), 0, 110, 111, 118, 0), 3, 1, 32), 21, 1024, 13) in
  chk_eq(kv_list_parse(wb8(reset_state(s3), 0, 107, 61, 49, 44, 107, 61, 50, 0), 7, 1, 32), 22, 1024, 10);

// ---------------------------------------------------------------------------
// Checks 23..32: Deterministic GCRA Rate-Limiter
// ---------------------------------------------------------------------------
fn run_c23_c32(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = chk_eq3(gcra_step(s0, 0, 10, 2), 23, 1029, 1, 1028, 10, 1030, 0) in
  let s2 = chk_eq3(gcra_step(s1, 0, 10, 2), 24, 1029, 1, 1028, 20, 1030, 0) in
  let s3 = chk_eq3(gcra_step(s2, 0, 10, 2), 25, 1029, 1, 1028, 30, 1030, 0) in
  let s4 = chk_eq3(gcra_step(s3, 0, 10, 2), 26, 1029, 0, 1028, 30, 1030, 10) in
  let s5 = chk_eq3(gcra_step(s4, 10, 10, 2), 27, 1029, 1, 1028, 40, 1030, 0) in
  let s6 = chk_eq3(gcra_step(s5, 5, 10, 2), 28, 1029, 0, 1028, 40, 1030, 15) in
  let s7 = chk_eq3(gcra_step(s6, 100, 10, 2), 29, 1029, 1, 1028, 110, 1030, 0) in
  let s8 = chk_eq2(gcra_step(reset_state(s7), -1, 10, 2), 30, 1024, 14, 1029, 0) in
  let s9 = chk_eq2(gcra_step(reset_state(s8), 0, 0, 2), 31, 1024, 14, 1029, 0) in
  chk_eq2(gcra_step(reset_state(s9), 0, 100000, 100000), 32, 1024, 15, 1029, 0);

// ---------------------------------------------------------------------------
// Checks 33..40: Deterministic Token-Bucket Rate-Limiter
// ---------------------------------------------------------------------------
fn run_c33_c40(s:ints) -> ints =
  let s1 = chk_eq3(tb_consume(tb_init(reset_state(s), 10, 10, 0), 0, 10, 1, 4), 33, 1033, 1, 1031, 6, 1034, 0) in
  let s2 = chk_eq3(tb_consume(s1, 0, 10, 1, 6), 34, 1033, 1, 1031, 0, 1034, 0) in
  let s3 = chk_eq3(tb_consume(s2, 0, 10, 1, 1), 35, 1033, 0, 1031, 0, 1034, 1) in
  let s4 = chk_eq2(tb_consume(s3, 5, 10, 2, 3), 36, 1033, 1, 1031, 7) in
  let s5 = chk_eq2(tb_consume(s4, 100, 10, 2, 0), 37, 1033, 1, 1031, 10) in
  let s6 = chk_eq2(tb_consume(s5, 50, 10, 2, 0), 38, 1033, 1, 1031, 10) in
  let s7 = chk_eq2(tb_consume(reset_state(s6), -5, 10, 1, 1), 39, 1024, 14, 1033, 0) in
  chk_eq2(tb_consume(tb_init(reset_state(s7), 10, 10, 0), 1000000, 10, 1000000, 1), 40, 1024, 15, 1033, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1413695043);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c33_c40(run_c23_c32(run_c19_c22(run_c11_c18(run_c1_c10(zero_range(s, 7936, 48)))))), 0));
