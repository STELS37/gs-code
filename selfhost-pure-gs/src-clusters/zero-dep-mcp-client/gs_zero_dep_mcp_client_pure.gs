// Pure-GS Zero-Libc Core: gs_zero_dep_mcp_client_pure
// Full deterministic port of selfhost-pure-gs/src-clusters/zero-dep-mcp-client/gs_zero_dep_mcp_client.c
// using linear single-use `ints` bindings and iterative `iterate` loops (zero recursion).
//
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE):
//   s[0..1023]    : Input A bytes (0..255 each, max 1024 bytes)
//   s[1024..1535] : Input B bytes (0..255 each, max 512 bytes)
//   s[1536..1791] : Iterative JSON parser stack (up to 64 frames x 4 words, MAX_JSON_DEPTH=32)
//   s[1792..2047] : Parser state & scratch (zeroed per call)
//   s[2048]       : magic 1296257073 ("MCP1")
//   s[2049]       : op
//                     1 = is-safe-env-line (A -> aux0=0|1)
//                     2 = filter-env       (A newline-separated -> filtered lines + aux0=kept)
//                     3 = frame-initialized (-> JSON line)
//                     4 = frame-init       (arg0=id, A=name, B=version -> JSON line)
//                     5 = frame-req        (arg0=id, A=method, B=params_json or "{}" -> JSON line)
//                     6 = frame-tools-call (arg0=id, A=name, B=args_json or "{}" -> JSON line)
//                     7 = validate-msg     (A -> JSON line + aux0=kind, aux1=id_is_str, aux2=err_has_msg, aux5=num_or_code)
//                     8 = validate-stream  (A newline-separated -> JSON summary or error + aux0..aux4)
//                    99 = selftest         (internal checks -> aux0=passed, aux1=total)
//   s[2050]       : lenA (0..1024)
//   s[2051]       : lenB (0..512)
//   s[2052]       : flags (must be 0)
//   s[2053]       : arg0 (positive integer id for op 4/5/6)
//   s[2054]       : arg1 (reserved, must be 0)
//   s[2560..3967] : Output bytes (max 1408 bytes)
//   s[3968]       : ok (1=PASS, 0=FAIL)
//   s[3969]       : err_code (0=OK)
//   s[3970]       : out_len
//   s[3971]       : aux0
//   s[3972]       : aux1
//   s[3973]       : aux2
//   s[3974]       : aux3
//   s[3975]       : aux4
//   s[3976]       : aux5

fn mcp_magic() -> int = 1296257073;
fn mcp_in_a() -> int = 0;
fn mcp_in_b() -> int = 1024;
fn mcp_stk() -> int = 1536;
fn mcp_st() -> int = 1792;
fn mcp_out() -> int = 2560;
fn mcp_cap() -> int = 1408;

// State slots relative to mcp_st() = 1792
// 1792: pos (cursor in input)
// 1793: len (end offset in input)
// 1794: base (start offset of slice in s)
// 1795: err (0=ok, 10..43=error code)
// 1796: done (0=running, 1=done)
// 1797: sp (stack pointer in frames, 0..64)
// 1798: has_jsonrpc
// 1799: jsonrpc_ok
// 1800: has_id
// 1801: has_method
// 1802: has_result
// 1803: has_error
// 1804: id_is_str
// 1805: id_num
// 1806: id_s0
// 1807: id_sl
// 1808: method_s0
// 1809: method_sl
// 1810: err_code_val
// 1811: err_has_msg
// 1812: str_s0
// 1813: str_sl
// 1814: num_is_int
// 1815: num_val
// 1816: out_cur
// 1817: line_idx (for filter-env / validate-stream)
// 1818: stream_lines
// 1819: stream_res
// 1820: stream_err
// 1821: stream_not
// 1822: stream_req
// 1823: stream_failed
// 1824: kept_count
// 1825: selftest_pass
// 1826: tmp_k0
// 1827: tmp_kl
// 1828: tmp_v0
// 1829: tmp_vl
// 1830: err_got_code
// 1831: kind (1=result, 2=error, 3=notification, 4=request)

fn mcp_b(s:ints, off:int) -> int =
  ints_get(s, off, 0) & 255;

fn mcp_set_hdr(s:ints, ok:int, err:int, olen:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> ints =
  let s0 = ints_set(s, 3968, ok) in
  let s1 = ints_set(s0, 3969, err) in
  let s2 = ints_set(s1, 3970, olen) in
  let s3 = ints_set(s2, 3971, a0) in
  let s4 = ints_set(s3, 3972, a1) in
  let s5 = ints_set(s4, 3973, a2) in
  let s6 = ints_set(s5, 3974, a3) in
  let s7 = ints_set(s6, 3975, a4) in
  ints_set(s7, 3976, a5);

fn mcp_fail(s:ints, err:int) -> ints =
  mcp_set_hdr(s, 0, err, 0, 0, 0, 0, 0, 0, 0);

// Output buffer helpers (linear s, cursor at 1816)
fn mcp_ch(s:ints, c:int) -> ints =
  let ol = ints_get(s, 1816, 0) in
  (ol >= mcp_cap()) ? s :
  let s0 = ints_set(s, mcp_out() + ol, c & 255) in
  ints_set(s0, 1816, ol + 1);

fn mcp_c2(s:ints, a:int, b:int) -> ints =
  mcp_ch(mcp_ch(s, a), b);

fn mcp_c3(s:ints, a:int, b:int, c:int) -> ints =
  mcp_ch(mcp_c2(s, a, b), c);

fn mcp_c4(s:ints, a:int, b:int, c:int, d:int) -> ints =
  mcp_c2(mcp_c2(s, a, b), c, d);

fn mcp_c5(s:ints, a:int, b:int, c:int, d:int, e:int) -> ints =
  mcp_ch(mcp_c4(s, a, b, c, d), e);

fn mcp_c6(s:ints, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  mcp_c3(mcp_c3(s, a, b, c), d, e, f);

fn mcp_c7(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints =
  mcp_ch(mcp_c6(s, a, b, c, d, e, f), g);

fn mcp_c8(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  mcp_c4(mcp_c4(s, a, b, c, d), e, f, g, h);

fn mcp_hex(n:int) -> int =
  let d = n & 15 in
  (d < 10) ? (48 + d) : (87 + d);

fn mcp_json_esc_ch(s:ints, c:int) -> ints =
  (c == 34) ? mcp_c2(s, 92, 34) :
  (c == 92) ? mcp_c2(s, 92, 92) :
  (c == 10) ? mcp_c2(s, 92, 110) :
  (c == 13) ? mcp_c2(s, 92, 114) :
  (c == 9)  ? mcp_c2(s, 92, 116) :
  (c < 32)  ? mcp_c6(s, 92, 117, 48, 48, mcp_hex(c >> 4), mcp_hex(c)) :
  mcp_ch(s, c);

fn mcp_json_str_step(s:ints, i:int, base:int) -> ints =
  mcp_json_esc_ch(s, mcp_b(s, base + i));

fn mcp_out_json_str(s:ints, base:int, n:int) -> ints =
  let s0 = mcp_ch(s, 34) in
  let s1 = iterate(mcp_json_str_step, n, s0, base) in
  mcp_ch(s1, 34);

fn mcp_copy_raw_step(s:ints, i:int, base:int) -> ints =
  mcp_ch(s, mcp_b(s, base + i));

fn mcp_out_raw(s:ints, base:int, n:int) -> ints =
  iterate(mcp_copy_raw_step, n, s, base);

// Emit unsigned integer in base 10 (up to 20 digits) using scratch at 1840..1859
fn mcp_digits_step(s:ints, i:int, dummy:int) -> ints =
  let rem = ints_get(s, 1860, 0) in
  let cnt = ints_get(s, 1861, 0) in
  (rem == 0) ? s :
  let q = rem / 10 in
  let d = rem - q * 10 in
  let s0 = ints_set(s, 1840 + cnt, 48 + d) in
  let s1 = ints_set(s0, 1860, q) in
  ints_set(s1, 1861, cnt + 1);

fn mcp_emit_digits_rev(s:ints, i:int, cnt:int) -> ints =
  mcp_ch(s, ints_get(s, 1840 + (cnt - 1 - i), 48));

fn mcp_out_int_emit(s3:ints) -> ints =
  let cnt = ints_get(s3, 1861, 0) in
  iterate(mcp_emit_digits_rev, cnt, s3, cnt);

fn mcp_out_int(s:ints, val:int) -> ints =
  (val == 0) ? mcp_ch(s, 48) :
  let neg = (val < 0) ? 1 : 0 in
  let s0 = (neg != 0) ? mcp_ch(s, 45) : s in
  let mag = (neg != 0) ? (0 - val) : val in
  let s1 = ints_set(s0, 1860, mag) in
  let s2 = ints_set(s1, 1861, 0) in
  mcp_out_int_emit(iterate(mcp_digits_step, 20, s2, 0));

// Exact string literals emitted to output buffer
fn mcp_lit_jsonrpc(s:ints) -> ints =
  // {"jsonrpc":"2.0"
  let s0 = mcp_c8(s, 123, 34, 106, 115, 111, 110, 114, 112) in
  mcp_c8(s0, 99, 34, 58, 34, 50, 46, 48, 34);

fn mcp_lit_id_key(s:ints) -> ints =
  // ,"id":
  mcp_c6(s, 44, 34, 105, 100, 34, 58);

fn mcp_lit_method_key(s:ints) -> ints =
  // ,"method":
  let s0 = mcp_c6(s, 44, 34, 109, 101, 116, 104) in
  mcp_c4(s0, 111, 100, 34, 58);

fn mcp_lit_params_key(s:ints) -> ints =
  // ,"params":
  let s0 = mcp_c6(s, 44, 34, 112, 97, 114, 97) in
  mcp_c4(s0, 109, 115, 34, 58);

fn mcp_lit_ok_true(s:ints) -> ints =
  // {"ok":true
  let s0 = mcp_c6(s, 123, 34, 111, 107, 34, 58) in
  mcp_c4(s0, 116, 114, 117, 101);

fn mcp_lit_ok_false(s:ints) -> ints =
  // {"ok":false
  let s0 = mcp_c6(s, 123, 34, 111, 107, 34, 58) in
  mcp_c5(s0, 102, 97, 108, 115, 101);

fn mcp_lit_error_key(s:ints) -> ints =
  // ,"error":"
  let s0 = mcp_c6(s, 44, 34, 101, 114, 114, 111) in
  mcp_c4(s0, 114, 34, 58, 34);

fn mcp_lit_kind_result(s:ints) -> ints =
  // ,"kind":"result"
  let s0 = mcp_c8(s, 44, 34, 107, 105, 110, 100, 34, 58) in
  mcp_c8(s0, 34, 114, 101, 115, 117, 108, 116, 34);

fn mcp_lit_kind_error(s:ints) -> ints =
  // ,"kind":"error"
  let s0 = mcp_c8(s, 44, 34, 107, 105, 110, 100, 34, 58) in
  let s1 = mcp_c5(s0, 34, 101, 114, 114, 111) in
  mcp_c2(s1, 114, 34);

fn mcp_lit_kind_notif(s:ints) -> ints =
  // ,"kind":"notification"
  let s0 = mcp_c8(s, 44, 34, 107, 105, 110, 100, 34, 58) in
  let s1 = mcp_c8(s0, 34, 110, 111, 116, 105, 102, 105, 99) in
  mcp_c6(s1, 97, 116, 105, 111, 110, 34);

fn mcp_lit_kind_req(s:ints) -> ints =
  // ,"kind":"request"
  let s0 = mcp_c8(s, 44, 34, 107, 105, 110, 100, 34, 58) in
  let s1 = mcp_c5(s0, 34, 114, 101, 113, 117) in
  mcp_c4(s1, 101, 115, 116, 34);

fn mcp_lit_notif_init(s:ints) -> ints =
  // {"jsonrpc":"2.0","method":"notifications/initialized"}\n
  let s0 = mcp_lit_jsonrpc(s) in
  let s1 = mcp_lit_method_key(s0) in
  let s2 = mcp_c8(s1, 34, 110, 111, 116, 105, 102, 105, 99) in
  let s3 = mcp_c8(s2, 97, 116, 105, 111, 110, 115, 47, 105) in
  let s4 = mcp_c8(s3, 110, 105, 116, 105, 97, 108, 105, 122) in
  mcp_c5(s4, 101, 100, 34, 125, 10);

fn mcp_err_name_emit(s:ints, code:int) -> ints =
  (code == 10) ? mcp_c5(mcp_c8(s, 101, 109, 112, 116, 121, 95, 109, 101), 115, 115, 97, 103, 101) :
  (code == 11) ? mcp_c3(mcp_c6(mcp_c6(s, 110, 111, 116, 95, 106, 115), 111, 110, 95, 111, 98, 106), 101, 99, 116) :
  (code == 12) ? mcp_c3(mcp_c6(mcp_c6(mcp_c8(s, 109, 105, 115, 115, 105, 110, 103, 95), 106, 115, 111, 110, 114, 112), 99, 95, 118, 101, 114, 115), 105, 111, 110) :
  (code == 13) ? mcp_c3(mcp_c6(mcp_c6(mcp_c8(s, 105, 110, 118, 97, 108, 105, 100, 95), 106, 115, 111, 110, 114, 112), 99, 95, 118, 101, 114, 115), 105, 111, 110) :
  (code == 14) ? mcp_c3(mcp_c6(mcp_c6(s, 101, 120, 112, 101, 99, 116), 101, 100, 95, 115, 116, 114), 105, 110, 103) :
  (code == 15) ? mcp_c6(mcp_c8(mcp_c8(s, 117, 110, 101, 115, 99, 97, 112, 101), 100, 95, 99, 111, 110, 116, 114, 111), 108, 95, 99, 104, 97, 114) :
  (code == 16) ? mcp_c3(mcp_c8(mcp_c8(s, 117, 110, 116, 101, 114, 109, 105, 110), 97, 116, 101, 100, 95, 101, 115, 99), 97, 112, 101) :
  (code == 17) ? mcp_c6(mcp_c6(mcp_c6(s, 98, 97, 100, 95, 117, 110), 105, 99, 111, 100, 101, 95), 101, 115, 99, 97, 112, 101) :
  (code == 18) ? mcp_c6(mcp_c8(s, 105, 110, 118, 97, 108, 105, 100, 95), 101, 115, 99, 97, 112, 101) :
  (code == 19) ? mcp_c3(mcp_c8(mcp_c8(s, 117, 110, 116, 101, 114, 109, 105, 110), 97, 116, 101, 100, 95, 115, 116, 114), 105, 110, 103) :
  (code == 20) ? mcp_c6(mcp_c8(s, 101, 120, 112, 101, 99, 116, 101, 100), 95, 99, 111, 108, 111, 110) :
  (code == 21) ? mcp_c2(mcp_c8(s, 105, 110, 118, 97, 108, 105, 100, 95), 105, 100) :
  (code == 22) ? mcp_c6(mcp_c8(s, 105, 110, 118, 97, 108, 105, 100, 95), 109, 101, 116, 104, 111, 100) :
  (code == 23) ? mcp_c6(mcp_c8(s, 105, 110, 118, 97, 108, 105, 100, 95), 110, 117, 109, 98, 101, 114) :
  (code == 24) ? mcp_c3(mcp_c8(mcp_c8(s, 108, 101, 97, 100, 105, 110, 103, 95), 122, 101, 114, 111, 95, 110, 117, 109), 98, 101, 114) :
  (code == 25) ? mcp_c3(mcp_c8(mcp_c8(s, 105, 110, 118, 97, 108, 105, 100, 95), 110, 117, 109, 98, 101, 114, 95, 102), 114, 97, 99) :
  (code == 26) ? mcp_c2(mcp_c8(mcp_c8(s, 105, 110, 118, 97, 108, 105, 100, 95), 110, 117, 109, 98, 101, 114, 95, 101), 120, 112) :
  (code == 27) ? mcp_c2(mcp_c8(mcp_c8(s, 109, 97, 120, 95, 100, 101, 112, 116), 104, 95, 101, 120, 99, 101, 101, 100), 101, 100) :
  (code == 28) ? mcp_c6(mcp_c8(s, 117, 110, 101, 120, 112, 101, 99, 116), 101, 100, 95, 101, 111, 102) :
  (code == 29) ? mcp_c3(mcp_c8(mcp_c8(s, 117, 110, 116, 101, 114, 109, 105, 110), 97, 116, 101, 100, 95, 111, 98, 106), 101, 99, 116) :
  (code == 30) ? mcp_c2(mcp_c8(mcp_c8(s, 117, 110, 116, 101, 114, 109, 105, 110), 97, 116, 101, 100, 95, 97, 114, 114), 97, 121) :
  (code == 31) ? mcp_c7(mcp_c8(mcp_c8(s, 101, 120, 112, 101, 99, 116, 101, 100), 95, 99, 111, 109, 109, 97, 95, 111), 114, 95, 98, 114, 97, 99, 101) :
  (code == 32) ? mcp_ch(mcp_c8(mcp_c8(mcp_c8(s, 101, 120, 112, 101, 99, 116, 101, 100), 95, 99, 111, 109, 109, 97, 95, 111), 114, 95, 98, 114, 97, 99, 107, 101), 116) :
  (code == 33) ? mcp_ch(mcp_c6(mcp_c8(s, 105, 110, 118, 97, 108, 105, 100, 95), 108, 105, 116, 101, 114, 97), 108) :
  (code == 34) ? mcp_c8(mcp_c8(s, 117, 110, 101, 120, 112, 101, 99, 116), 101, 100, 95, 116, 111, 107, 101, 110) :
  (code == 35) ? mcp_c8(mcp_c8(s, 101, 114, 114, 111, 114, 95, 110, 111), 116, 95, 111, 98, 106, 101, 99, 116) :
  (code == 36) ? mcp_c2(mcp_c8(mcp_c8(s, 101, 114, 114, 111, 114, 95, 109, 105), 115, 115, 105, 110, 103, 95, 99, 111), 100, 101) :
  (code == 37) ? mcp_c2(mcp_c8(mcp_c8(s, 101, 114, 114, 111, 114, 95, 99, 111), 100, 101, 95, 110, 111, 116, 95, 105), 110, 116) :
  (code == 38) ? mcp_c8(mcp_c8(mcp_c8(s, 101, 114, 114, 111, 114, 95, 109, 101), 115, 115, 97, 103, 101, 95, 110, 111), 116, 95, 115, 116, 114, 105, 110, 103) :
  (code == 39) ? mcp_c8(mcp_c8(s, 116, 114, 97, 105, 108, 105, 110, 103), 95, 103, 97, 114, 98, 97, 103, 101) :
  (code == 40) ? mcp_c2(mcp_c8(mcp_c8(mcp_c8(s, 97, 109, 98, 105, 103, 117, 111, 117), 115, 95, 114, 101, 115, 117, 108, 116), 95, 97, 110, 100, 95, 101, 114, 114), 111, 114) :
  (code == 41) ? mcp_c5(mcp_c8(mcp_c8(mcp_c8(s, 97, 109, 98, 105, 103, 117, 111, 117), 115, 95, 109, 101, 116, 104, 111, 100), 95, 97, 110, 100, 95, 114, 101, 115), 112, 111, 110, 115, 101) :
  (code == 42) ? mcp_c3(mcp_c8(mcp_c8(s, 114, 101, 115, 112, 111, 110, 115, 101), 95, 109, 105, 115, 115, 105, 110, 103), 95, 105, 100) :
  (code == 43) ? mcp_c8(mcp_c8(s, 105, 110, 118, 97, 108, 105, 100, 95), 101, 110, 118, 101, 108, 111, 112, 101) :
  mcp_ch(mcp_c6(s, 105, 110, 118, 97, 108, 105), 100);

// --- getDefaultEnvironment allowlist (16 exact keys + GS_CODE_ / XDG_ prefixes) ---

fn mcp_eq_c4(s:ints, off:int, a:int, b:int, c:int, d:int) -> int =
  (mcp_b(s, off) != a) ? 0 : (mcp_b(s, off + 1) != b) ? 0 : (mcp_b(s, off + 2) != c) ? 0 : (mcp_b(s, off + 3) == d) ? 1 : 0;

fn mcp_eq_c3(s:ints, off:int, a:int, b:int, c:int) -> int =
  (mcp_b(s, off) != a) ? 0 : (mcp_b(s, off + 1) != b) ? 0 : (mcp_b(s, off + 2) == c) ? 1 : 0;

fn mcp_is_allowed_env_key(s:ints, off:int, kl:int) -> int =
  // Prefix checks: GS_CODE_ (8) / XDG_ (4)
  ((kl >= 8) ? ((mcp_eq_c4(s, off, 71, 83, 95, 67) != 0) ? mcp_eq_c4(s, off + 4, 79, 68, 69, 95) : 0) : 0) != 0 ? 1 :
  ((kl >= 4) ? mcp_eq_c4(s, off, 88, 68, 71, 95) : 0) != 0 ? 1 :
  (kl == 3) ? mcp_eq_c3(s, off, 84, 77, 80) :
  (kl == 4) ? (
    (mcp_eq_c4(s, off, 72, 79, 77, 69) != 0) ? 1 :
    (mcp_eq_c4(s, off, 80, 65, 84, 72) != 0) ? 1 :
    (mcp_eq_c4(s, off, 84, 69, 82, 77) != 0) ? 1 :
    (mcp_eq_c4(s, off, 85, 83, 69, 82) != 0) ? 1 :
    (mcp_eq_c4(s, off, 84, 69, 77, 80) != 0) ? 1 :
    mcp_eq_c4(s, off, 76, 65, 78, 71)
  ) :
  (kl == 5) ? ((mcp_eq_c4(s, off, 83, 72, 69, 76) != 0) ? ((mcp_b(s, off + 4) == 76) ? 1 : 0) : 0) :
  (kl == 6) ? (
    ((mcp_eq_c4(s, off, 84, 77, 80, 68) != 0) ? ((mcp_b(s, off + 4) == 73) ? ((mcp_b(s, off + 5) == 82) ? 1 : 0) : 0) : 0) != 0 ? 1 :
    ((mcp_eq_c4(s, off, 76, 67, 95, 65) != 0) ? ((mcp_b(s, off + 4) == 76) ? ((mcp_b(s, off + 5) == 76) ? 1 : 0) : 0) : 0)
  ) :
  (kl == 7) ? ((mcp_eq_c4(s, off, 76, 79, 71, 78) != 0) ? mcp_eq_c3(s, off + 4, 65, 77, 69) : 0) :
  (kl == 8) ? (
    ((mcp_eq_c4(s, off, 76, 67, 95, 67) != 0) ? mcp_eq_c4(s, off + 4, 84, 89, 80, 69) : 0) != 0 ? 1 :
    ((mcp_eq_c4(s, off, 78, 79, 68, 69) != 0) ? mcp_eq_c4(s, off + 4, 95, 69, 78, 86) : 0) != 0 ? 1 :
    ((mcp_eq_c4(s, off, 78, 79, 95, 67) != 0) ? mcp_eq_c4(s, off + 4, 79, 76, 79, 82) : 0)
  ) :
  (kl == 11) ? ((mcp_eq_c4(s, off, 70, 79, 82, 67) != 0) ? ((mcp_eq_c4(s, off + 4, 69, 95, 67, 79) != 0) ? mcp_eq_c3(s, off + 8, 76, 79, 82) : 0) : 0) :
  (kl == 12) ? ((mcp_eq_c4(s, off, 78, 79, 68, 69) != 0) ? ((mcp_eq_c4(s, off + 4, 95, 79, 80, 84) != 0) ? mcp_eq_c4(s, off + 8, 73, 79, 78, 83) : 0) : 0) :
  0;

fn mcp_find_eq_s_step(s:ints, i:int, base:int) -> ints =
  (ints_get(s, 1871, 0) >= 0) ? s :
  (mcp_b(s, base + i) == 61) ? ints_set(s, 1871, i) : s;

fn mcp_safe_env_after_eq(s:ints, off:int, len:int) -> ints =
  let eq = ints_get(s, 1871, 0) in
  (eq <= 0) ? ints_set(s, 1870, 0) :
  (mcp_is_allowed_env_key(s, off, eq) == 0) ? ints_set(s, 1870, 0) :
  ((len - (eq + 1)) < 2) ? ints_set(s, 1870, 1) :
  (mcp_b(s, off + eq + 1) != 40) ? ints_set(s, 1870, 1) :
  (mcp_b(s, off + eq + 2) == 41) ? ints_set(s, 1870, 0) : ints_set(s, 1870, 1);

fn mcp_is_safe_env_s(s:ints, off:int, len:int) -> ints =
  (len <= 0) ? ints_set(s, 1870, 0) :
  let s0 = iterate(mcp_find_eq_s_step, len, ints_set(s, 1871, (0 - 1)), off) in
  mcp_safe_env_after_eq(s0, off, len);

fn mcp_find_nl_s_step(s:ints, i:int, base:int) -> ints =
  (ints_get(s, 1873, 0) != 0) ? s :
  (mcp_b(s, base + i) == 10) ? ints_set(ints_set(s, 1872, base + i), 1873, 1) : s;

fn mcp_find_nl_s(s:ints, base:int, total:int) -> ints =
  let s0 = ints_set(ints_set(s, 1872, total), 1873, 0) in
  iterate(mcp_find_nl_s_step, total - base, s0, base);

fn mcp_inc_slot(s:ints, slot:int) -> ints = ints_set(s, slot, ints_get(s, slot, 0) + 1);

fn mcp_filter_emit_if_safe(s:ints, i:int, le:int, next_i:int) -> ints =
  (ints_get(s, 1870, 0) == 0) ? ints_set(s, 1817, next_i) :
  let s2 = mcp_out_raw(s, i, le - i) in
  let s3 = mcp_ch(s2, 10) in
  let s4 = mcp_inc_slot(s3, 1824) in
  ints_set(s4, 1817, next_i);

fn mcp_filter_after_nl(s:ints, i:int, total:int) -> ints =
  let le0 = ints_get(s, 1872, total) in
  let le = (le0 > i) ? ((mcp_b(s, le0 - 1) == 13) ? (le0 - 1) : le0) : le0 in
  let next_i = (le0 < total) ? (le0 + 1) : total in
  let s1 = mcp_is_safe_env_s(s, i, le - i) in
  mcp_filter_emit_if_safe(s1, i, le, next_i);

fn mcp_filter_env_step(s:ints, iter:int, total:int) -> ints =
  let i = ints_get(s, 1817, 0) in
  (i >= total) ? s :
  let s0 = mcp_find_nl_s(s, i, total) in
  mcp_filter_after_nl(s0, i, total);

// --- Strict Iterative JSON Scanner (no recursion, MAX_JSON_DEPTH=32) ---

fn mcp_is_ws(c:int) -> int =
  (c == 32) ? 1 : (c == 9) ? 1 : (c == 13) ? 1 : (c == 10) ? 1 : 0;

fn mcp_is_hex(c:int) -> int =
  (c < 48) ? 0 : (c <= 57) ? 1 : (c < 65) ? 0 : (c <= 70) ? 1 : (c < 97) ? 0 : (c <= 102) ? 1 : 0;

fn mcp_is_digit(c:int) -> int =
  (c < 48) ? 0 : (c <= 57) ? 1 : 0;

fn mcp_skip_ws_step(s:ints, i:int, dummy:int) -> ints =
  let pos = ints_get(s, 1792, 0) in
  let lim = ints_get(s, 1793, 0) in
  (pos >= lim) ? s :
  (mcp_is_ws(mcp_b(s, pos)) == 0) ? s :
  ints_set(s, 1792, pos + 1);

fn mcp_skip_ws(s:ints) -> ints =
  let lim = ints_get(s, 1793, 0) in
  let pos = ints_get(s, 1792, 0) in
  let rem = (lim > pos) ? (lim - pos) : 0 in
  iterate(mcp_skip_ws_step, rem, s, 0);

// Parse JSON string starting at pos; stores s0 at 1812, sl at 1813; sets err=14..19 on failure
fn mcp_parse_str_step(s:ints, i:int, dummy:int) -> ints =
  (ints_get(s, 1874, 0) != 0) ? s :
  let pos = ints_get(s, 1792, 0) in
  let lim = ints_get(s, 1793, 0) in
  (pos >= lim) ? ints_set(ints_set(s, 1795, 19), 1874, 1) :
  let ch = mcp_b(s, pos) in
  (ch == 34) ? (
    let s0 = ints_set(s, 1813, pos - ints_get(s, 1812, 0)) in
    let s1 = ints_set(s0, 1792, pos + 1) in
    ints_set(s1, 1874, 1)
  ) :
  (ch < 32) ? ints_set(ints_set(s, 1795, 15), 1874, 1) :
  (ch == 92) ? (
    ((pos + 1) >= lim) ? ints_set(ints_set(s, 1795, 16), 1874, 1) :
    let e = mcp_b(s, pos + 1) in
    ((e == 34) ? 1 : (e == 92) ? 1 : (e == 47) ? 1 : (e == 98) ? 1 : (e == 102) ? 1 : (e == 110) ? 1 : (e == 114) ? 1 : (e == 116) ? 1 : 0) == 1 ?
      ints_set(s, 1792, pos + 2) :
    (e == 117) ? (
      ((pos + 6) > lim) ? ints_set(ints_set(s, 1795, 17), 1874, 1) :
      ((mcp_is_hex(mcp_b(s, pos + 2)) == 0) ? 1 : (mcp_is_hex(mcp_b(s, pos + 3)) == 0) ? 1 :
       (mcp_is_hex(mcp_b(s, pos + 4)) == 0) ? 1 : (mcp_is_hex(mcp_b(s, pos + 5)) == 0) ? 1 : 0) == 1 ?
        ints_set(ints_set(s, 1795, 17), 1874, 1) :
      ints_set(s, 1792, pos + 6)
    ) :
    ints_set(ints_set(s, 1795, 18), 1874, 1)
  ) :
  ints_set(s, 1792, pos + 1);

fn mcp_parse_str_fin(s:ints) -> ints =
  (ints_get(s, 1874, 0) != 0) ? s : (ints_get(s, 1795, 0) != 0) ? s : ints_set(s, 1795, 19);

fn mcp_parse_str(s:ints) -> ints =
  let pos = ints_get(s, 1792, 0) in
  let lim = ints_get(s, 1793, 0) in
  (pos >= lim) ? ints_set(s, 1795, 14) : (mcp_b(s, pos) != 34) ? ints_set(s, 1795, 14) :
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 1792, pos + 1), 1812, pos + 1), 1813, 0), 1874, 0) in
  mcp_parse_str_fin(iterate(mcp_parse_str_step, lim - pos, s0, 0));

fn mcp_skip_digits_step(s:ints, i:int, dummy:int) -> ints =
  let pos = ints_get(s, 1792, 0) in
  let lim = ints_get(s, 1793, 0) in
  (pos >= lim) ? s :
  (mcp_is_digit(mcp_b(s, pos)) == 0) ? s :
  ints_set(s, 1792, pos + 1);

fn mcp_parse_num_mag_step(s:ints, i:int, start_end:int) -> ints =
  let pos = ints_get(s, 1862, 0) in
  (pos >= start_end) ? s :
  (ints_get(s, 1864, 0) != 0) ? s :
  let d = mcp_b(s, pos) - 48 in
  let mag = ints_get(s, 1863, 0) in
  (mag > 922337203685477580) ? ints_set(s, 1864, 1) : ((mag == 922337203685477580) ? ((d > 7) ? 1 : 0) : 0) == 1 ? ints_set(s, 1864, 1) :
  let s0 = ints_set(s, 1863, mag * 10 + d) in
  ints_set(s0, 1862, pos + 1);

fn mcp_num_int(s:ints, p0:int, lim:int) -> ints =
  (p0 >= lim) ? ints_set(s, 1795, 23) :
  (mcp_b(s, p0) == 48) ? (
    ((p0 + 1) >= lim) ? ints_set(s, 1792, p0 + 1) :
    (mcp_is_digit(mcp_b(s, p0 + 1)) != 0) ? ints_set(s, 1795, 24) :
    ints_set(s, 1792, p0 + 1)
  ) :
  (mcp_is_digit(mcp_b(s, p0)) != 0) ? iterate(mcp_skip_digits_step, lim - (p0 + 1), ints_set(s, 1792, p0 + 1), 0) :
  ints_set(s, 1795, 23);

fn mcp_num_frac(s:ints, lim:int) -> ints =
  (ints_get(s, 1795, 0) != 0) ? s :
  let p = ints_get(s, 1792, 0) in
  (p >= lim) ? s :
  (mcp_b(s, p) != 46) ? s :
  ((p + 1) >= lim) ? ints_set(s, 1795, 25) :
  (mcp_is_digit(mcp_b(s, p + 1)) == 0) ? ints_set(s, 1795, 25) :
  iterate(mcp_skip_digits_step, lim - (p + 2), ints_set(ints_set(s, 1869, 1), 1792, p + 2), 0);

fn mcp_num_exp(s:ints, lim:int) -> ints =
  (ints_get(s, 1795, 0) != 0) ? s :
  let p = ints_get(s, 1792, 0) in
  (p >= lim) ? s :
  let ch = mcp_b(s, p) in
  ((ch != 101) ? ((ch != 69) ? 1 : 0) : 0) != 0 ? s :
  let pe0 = p + 1 in
  let pe1 = (pe0 >= lim) ? pe0 : (mcp_b(s, pe0) == 43) ? (pe0 + 1) : (mcp_b(s, pe0) == 45) ? (pe0 + 1) : pe0 in
  (pe1 >= lim) ? ints_set(s, 1795, 26) :
  (mcp_is_digit(mcp_b(s, pe1)) == 0) ? ints_set(s, 1795, 26) :
  iterate(mcp_skip_digits_step, lim - (pe1 + 1), ints_set(ints_set(s, 1869, 1), 1792, pe1 + 1), 0);

fn mcp_num_mag_fin(s1:ints, neg:int) -> ints =
  (ints_get(s1, 1864, 0) != 0) ? ints_set(s1, 1814, 0) :
  let mag = ints_get(s1, 1863, 0) in
  let val = (neg != 0) ? (0 - mag) : mag in
  ints_set(ints_set(s1, 1814, 1), 1815, val);

fn mcp_num_mag(s:ints, d_start:int, p_int_end:int, neg:int) -> ints =
  (ints_get(s, 1795, 0) != 0) ? s :
  (ints_get(s, 1869, 0) != 0) ? ints_set(s, 1814, 0) :
  let s0 = ints_set(ints_set(ints_set(s, 1862, d_start), 1863, 0), 1864, 0) in
  mcp_num_mag_fin(iterate(mcp_parse_num_mag_step, p_int_end - d_start, s0, p_int_end), neg);

fn mcp_parse_num_after_int(s1:ints, p0:int, lim:int, neg:int) -> ints =
  let p_int_end = ints_get(s1, 1792, 0) in
  let s2 = mcp_num_frac(s1, lim) in
  let s3 = mcp_num_exp(s2, lim) in
  mcp_num_mag(s3, p0, p_int_end, neg);

fn mcp_parse_num(s:ints) -> ints =
  let start = ints_get(s, 1792, 0) in
  let lim = ints_get(s, 1793, 0) in
  let neg = (start < lim) ? ((mcp_b(s, start) == 45) ? 1 : 0) : 0 in
  let p0 = start + neg in
  let s0 = ints_set(s, 1869, 0) in
  mcp_parse_num_after_int(mcp_num_int(s0, p0, lim), p0, lim, neg);

// Iterative j_skip_value using stack at mcp_stk() = 1536
// Frame encoding in s[1536 + sp]: 1=object_expect_key_or_end, 2=object_expect_comma_or_end,
//                                    3=array_expect_val_or_end, 4=array_expect_comma_or_end
fn mcp_skip_val_after_num(s1:ints) -> ints = (ints_get(s1, 1795, 0) != 0) ? s1 : ints_set(s1, 1865, 1);

fn mcp_skip_val_step(s:ints, i:int, init_depth:int) -> ints =
  (ints_get(s, 1795, 0) != 0) ? s :
  let mode = ints_get(s, 1865, 0) in
  (mode == 2) ? s :
  let pos = ints_get(s, 1792, 0) in
  let lim = ints_get(s, 1793, 0) in
  let sp = ints_get(s, 1797, 0) in
  (mode == 3) ? (
    (pos >= lim) ? ints_set(s, 1795, 19) :
    let ch = mcp_b(s, pos) in
    (ch == 34) ? ints_set(ints_set(s, 1792, pos + 1), 1865, ints_get(s, 1876, 1)) :
    (ch < 32) ? ints_set(s, 1795, 15) :
    (ch == 92) ? ints_set(ints_set(s, 1792, pos + 1), 1865, 4) :
    ints_set(s, 1792, pos + 1)
  ) : (mode == 4) ? (
    (pos >= lim) ? ints_set(s, 1795, 16) :
    let e = mcp_b(s, pos) in
    (e == 117) ? ints_set(ints_set(ints_set(s, 1792, pos + 1), 1877, 4), 1865, 5) :
    ((e == 34) ? 1 : (e == 92) ? 1 : (e == 47) ? 1 : (e == 98) ? 1 : (e == 102) ? 1 : (e == 110) ? 1 : (e == 114) ? 1 : (e == 116) ? 1 : 0) != 0 ?
      ints_set(ints_set(s, 1792, pos + 1), 1865, 3) :
    ints_set(s, 1795, 18)
  ) : (mode == 5) ? (
    (pos >= lim) ? ints_set(s, 1795, 17) :
    (mcp_is_hex(mcp_b(s, pos)) == 0) ? ints_set(s, 1795, 17) :
    let rem = ints_get(s, 1877, 0) - 1 in
    ints_set(ints_set(ints_set(s, 1792, pos + 1), 1877, rem), 1865, (rem == 0) ? 3 : 5)
  ) : (mode == 6) ? (
    ((pos < lim) ? mcp_is_ws(mcp_b(s, pos)) : 0) != 0 ? ints_set(s, 1792, pos + 1) :
    ((pos >= lim) ? 1 : (mcp_b(s, pos) != 58) ? 1 : 0) != 0 ? ints_set(s, 1795, 20) :
    ints_set(ints_set(s, 1792, pos + 1), 1865, 0)
  ) : (mode == 1) ? (
    (sp == 0) ? ints_set(s, 1865, 2) :
    ((pos < lim) ? mcp_is_ws(mcp_b(s, pos)) : 0) != 0 ? ints_set(s, 1792, pos + 1) :
    let top = ints_get(s, mcp_stk() + sp - 1, 0) in
    (top == 1) ? (
      (pos >= lim) ? ints_set(s, 1795, 29) :
      let ch = mcp_b(s, pos) in
      (ch == 125) ? ints_set(ints_set(s, 1792, pos + 1), 1797, sp - 1) :
      (ch == 44) ? ints_set(ints_set(ints_set(s, 1792, pos + 1), 1878, 0), 1865, 7) :
      ints_set(s, 1795, 31)
    ) : (
      (pos >= lim) ? ints_set(s, 1795, 30) :
      let ch = mcp_b(s, pos) in
      (ch == 93) ? ints_set(ints_set(s, 1792, pos + 1), 1797, sp - 1) :
      (ch == 44) ? ints_set(ints_set(s, 1792, pos + 1), 1865, 0) :
      ints_set(s, 1795, 32)
    )
  ) : (mode == 7) ? (
    ((pos < lim) ? mcp_is_ws(mcp_b(s, pos)) : 0) != 0 ? ints_set(s, 1792, pos + 1) :
    (pos >= lim) ? ints_set(s, 1795, 29) :
    (mcp_b(s, pos) == 125) ? (
      (ints_get(s, 1878, 0) != 0) ? ints_set(ints_set(ints_set(s, 1792, pos + 1), 1797, sp - 1), 1865, 1) :
      ints_set(s, 1795, 14)
    ) :
    (mcp_b(s, pos) != 34) ? ints_set(s, 1795, 14) :
    ints_set(ints_set(ints_set(s, 1792, pos + 1), 1876, 6), 1865, 3)
  ) : (
    // mode == 0: parse value
    ((pos < lim) ? mcp_is_ws(mcp_b(s, pos)) : 0) != 0 ? ints_set(s, 1792, pos + 1) :
    ((init_depth + sp) > 32) ? ints_set(s, 1795, 27) :
    (pos >= lim) ? ints_set(s, 1795, 28) :
    let ch = mcp_b(s, pos) in
    (ch == 34) ? ints_set(ints_set(ints_set(s, 1792, pos + 1), 1876, 1), 1865, 3) :
    (ch == 123) ? (
      let s0 = ints_set(ints_set(s, mcp_stk() + sp, 1), 1797, sp + 1) in
      ints_set(ints_set(ints_set(s0, 1792, pos + 1), 1878, 1), 1865, 7)
    ) : (ch == 91) ? (
      let s0 = ints_set(ints_set(s, mcp_stk() + sp, 2), 1797, sp + 1) in
      ints_set(ints_set(s0, 1792, pos + 1), 1865, 8)
    ) : (ch == 116) ? (
      (((pos + 4) <= lim) ? mcp_eq_c4(s, pos, 116, 114, 117, 101) : 0) != 0 ?
        ints_set(ints_set(s, 1792, pos + 4), 1865, 1) : ints_set(s, 1795, 33)
    ) : (ch == 102) ? (
      (((pos + 5) <= lim) ? ((mcp_eq_c4(s, pos, 102, 97, 108, 115) != 0) ? ((mcp_b(s, pos + 4) == 101) ? 1 : 0) : 0) : 0) != 0 ?
        ints_set(ints_set(s, 1792, pos + 5), 1865, 1) : ints_set(s, 1795, 33)
    ) : (ch == 110) ? (
      (((pos + 4) <= lim) ? mcp_eq_c4(s, pos, 110, 117, 108, 108) : 0) != 0 ?
        ints_set(ints_set(s, 1792, pos + 4), 1865, 1) : ints_set(s, 1795, 33)
    ) : ((ch == 45) ? 1 : mcp_is_digit(ch)) != 0 ? mcp_skip_val_after_num(mcp_parse_num(s)) :
    ints_set(s, 1795, 34)
  );

fn mcp_skip_val_step2(s:ints, i:int, init_depth:int) -> ints =
  (ints_get(s, 1795, 0) != 0) ? s :
  let mode = ints_get(s, 1865, 0) in
  (mode == 8) ? (
    let pos = ints_get(s, 1792, 0) in
    let lim = ints_get(s, 1793, 0) in
    ((pos < lim) ? mcp_is_ws(mcp_b(s, pos)) : 0) != 0 ? ints_set(s, 1792, pos + 1) :
    ((pos < lim) ? ((mcp_b(s, pos) == 93) ? 1 : 0) : 0) != 0 ?
      ints_set(ints_set(ints_set(s, 1792, pos + 1), 1797, ints_get(s, 1797, 0) - 1), 1865, 1) :
    ints_set(s, 1865, 0)
  ) : mcp_skip_val_step(s, i, init_depth);

fn mcp_skip_val_fin(s1:ints) -> ints =
  (ints_get(s1, 1795, 0) != 0) ? s1 : (ints_get(s1, 1865, 0) != 2) ? ints_set(s1, 1795, 29) : s1;

fn mcp_skip_value(s:ints, init_depth:int) -> ints =
  let lim = ints_get(s, 1793, 0) in
  let pos = ints_get(s, 1792, 0) in
  let max_it = (lim > pos) ? ((lim - pos) * 4 + 8) : 8 in
  let s0 = ints_set(ints_set(ints_set(s, 1797, 0), 1865, 0), 1878, 0) in
  mcp_skip_val_fin(iterate(mcp_skip_val_step2, max_it, s0, init_depth));

fn mcp_raw_obj_end(s3:ints, end_pos:int) -> ints =
  ints_set(s3, 1870, (ints_get(s3, 1792, 0) == end_pos) ? 1 : 0);

fn mcp_raw_obj_after_val(s2:ints, end_pos:int) -> ints =
  (ints_get(s2, 1795, 0) != 0) ? ints_set(s2, 1870, 0) :
  mcp_raw_obj_end(mcp_skip_ws(s2), end_pos);

fn mcp_raw_obj_after_ws(s1:ints, end_pos:int) -> ints =
  let pos = ints_get(s1, 1792, 0) in
  (pos >= end_pos) ? ints_set(s1, 1870, 0) :
  (mcp_b(s1, pos) != 123) ? ints_set(s1, 1870, 0) :
  mcp_raw_obj_after_val(mcp_skip_value(s1, 0), end_pos);

fn mcp_validate_raw_json_obj_s(s:ints, base:int, n:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, 1792, base), 1793, base + n), 1795, 0) in
  mcp_raw_obj_after_ws(mcp_skip_ws(s0), base + n);

// Key matching helpers for JSON-RPC envelope & error object
fn mcp_key_eq_code(s:ints, k0:int, kl:int) -> int =
  (kl != 4) ? 0 : mcp_eq_c4(s, k0, 99, 111, 100, 101);

fn mcp_key_eq_message(s:ints, k0:int, kl:int) -> int =
  (kl != 7) ? 0 : (mcp_eq_c4(s, k0, 109, 101, 115, 115) != 0) ? mcp_eq_c3(s, k0 + 4, 97, 103, 101) : 0;

fn mcp_key_eq_jsonrpc(s:ints, k0:int, kl:int) -> int =
  (kl != 7) ? 0 : (mcp_eq_c4(s, k0, 106, 115, 111, 110) != 0) ? mcp_eq_c3(s, k0 + 4, 114, 112, 99) : 0;

fn mcp_key_eq_id(s:ints, k0:int, kl:int) -> int =
  (kl != 2) ? 0 : (mcp_b(s, k0) != 105) ? 0 : (mcp_b(s, k0 + 1) == 100) ? 1 : 0;

fn mcp_key_eq_method(s:ints, k0:int, kl:int) -> int =
  (kl != 6) ? 0 : (mcp_eq_c4(s, k0, 109, 101, 116, 104) == 0) ? 0 : (mcp_b(s, k0 + 4) != 111) ? 0 : (mcp_b(s, k0 + 5) == 100) ? 1 : 0;

fn mcp_key_eq_result(s:ints, k0:int, kl:int) -> int =
  (kl != 6) ? 0 : (mcp_eq_c4(s, k0, 114, 101, 115, 117) == 0) ? 0 : (mcp_b(s, k0 + 4) != 108) ? 0 : (mcp_b(s, k0 + 5) == 116) ? 1 : 0;

fn mcp_key_eq_error(s:ints, k0:int, kl:int) -> int =
  (kl != 5) ? 0 : (mcp_eq_c4(s, k0, 101, 114, 114, 111) == 0) ? 0 : (mcp_b(s, k0 + 4) == 114) ? 1 : 0;

fn mcp_err_field_code_fin(sa:ints) -> ints =
  (ints_get(sa, 1795, 0) != 0) ? sa :
  (ints_get(sa, 1814, 0) == 0) ? ints_set(sa, 1795, 37) :
  let val = ints_get(sa, 1815, 0) in
  ints_set(ints_set(sa, 1830, 1), 1810, val);

fn mcp_err_field_code(s:ints) -> ints =
  let p = ints_get(s, 1792, 0) in
  let lim = ints_get(s, 1793, 0) in
  ((p >= lim) ? 1 : (((mcp_b(s, p) == 45) ? 1 : mcp_is_digit(mcp_b(s, p))) == 0) ? 1 : 0) != 0 ?
    ints_set(s, 1795, 37) :
  mcp_err_field_code_fin(mcp_parse_num(s));

fn mcp_err_field_msg_fin(sa:ints) -> ints =
  (ints_get(sa, 1795, 0) != 0) ? sa : ints_set(sa, 1811, 1);

fn mcp_err_field_msg(s:ints) -> ints =
  let p = ints_get(s, 1792, 0) in
  ((p >= ints_get(s, 1793, 0)) ? 1 : (mcp_b(s, p) != 34) ? 1 : 0) != 0 ?
    ints_set(s, 1795, 38) :
  mcp_err_field_msg_fin(mcp_parse_str(s));

fn mcp_obj_after_val_ws(s5:ints, done_slot:int) -> ints =
  (ints_get(s5, 1795, 0) != 0) ? s5 :
  let p5 = ints_get(s5, 1792, 0) in
  (p5 >= ints_get(s5, 1793, 0)) ? ints_set(s5, 1795, 29) :
  (mcp_b(s5, p5) == 125) ? ints_set(ints_set(s5, 1792, p5 + 1), done_slot, 1) :
  (mcp_b(s5, p5) == 44) ? ints_set(s5, 1792, p5 + 1) :
  ints_set(s5, 1795, 31);

fn mcp_obj_after_val(s:ints, done_slot:int) -> ints =
  (ints_get(s, 1795, 0) != 0) ? s :
  mcp_obj_after_val_ws(mcp_skip_ws(s), done_slot);

fn mcp_key_colon_ws2(s2:ints) -> ints =
  let p2 = ints_get(s2, 1792, 0) in
  ((p2 >= ints_get(s2, 1793, 0)) ? 1 : (mcp_b(s2, p2) != 58) ? 1 : 0) != 0 ? ints_set(s2, 1795, 20) :
  mcp_skip_ws(ints_set(s2, 1792, p2 + 1));

fn mcp_key_colon_after_str(s1:ints) -> ints =
  (ints_get(s1, 1795, 0) != 0) ? s1 :
  let k0 = ints_get(s1, 1812, 0) in
  let kl = ints_get(s1, 1813, 0) in
  mcp_key_colon_ws2(mcp_skip_ws(ints_set(ints_set(s1, 1826, k0), 1827, kl)));

fn mcp_parse_key_colon(s:ints) -> ints =
  mcp_key_colon_after_str(mcp_parse_str(mcp_skip_ws(s)));

fn mcp_err_step_after_key(s3:ints) -> ints =
  (ints_get(s3, 1795, 0) != 0) ? s3 :
  let k0 = ints_get(s3, 1826, 0) in
  let kl = ints_get(s3, 1827, 0) in
  let s4 = (mcp_key_eq_code(s3, k0, kl) != 0) ? mcp_err_field_code(s3) :
           (mcp_key_eq_message(s3, k0, kl) != 0) ? mcp_err_field_msg(s3) :
           mcp_skip_value(s3, 2) in
  mcp_obj_after_val(s4, 1866);

fn mcp_err_step(s:ints, i:int, dummy:int) -> ints =
  (ints_get(s, 1795, 0) != 0) ? s :
  (ints_get(s, 1866, 0) != 0) ? s :
  mcp_err_step_after_key(mcp_parse_key_colon(s));

fn mcp_err_obj_fin(s2:ints) -> ints =
  (ints_get(s2, 1795, 0) != 0) ? s2 :
  (ints_get(s2, 1866, 0) == 0) ? ints_set(s2, 1795, 29) :
  (ints_get(s2, 1830, 0) == 0) ? ints_set(s2, 1795, 36) : s2;

fn mcp_err_obj_after_open(s1:ints) -> ints =
  let p2 = ints_get(s1, 1792, 0) in
  let lim = ints_get(s1, 1793, 0) in
  ((p2 < lim) ? ((mcp_b(s1, p2) == 125) ? 1 : 0) : 0) != 0 ? ints_set(s1, 1795, 36) :
  let s_init = ints_set(s1, 1866, 0) in
  mcp_err_obj_fin(iterate(mcp_err_step, (lim > p2) ? (lim - p2 + 1) : 1, s_init, 0));

fn mcp_err_obj_after_ws(s0:ints) -> ints =
  let p1 = ints_get(s0, 1792, 0) in
  ((p1 >= ints_get(s0, 1793, 0)) ? 1 : (mcp_b(s0, p1) != 123) ? 1 : 0) != 0 ?
    ints_set(s0, 1795, 35) :
  mcp_err_obj_after_open(mcp_skip_ws(ints_set(s0, 1792, p1 + 1)));

fn mcp_parse_error_obj(s:ints) -> ints =
  mcp_err_obj_after_ws(mcp_skip_ws(ints_set(ints_set(ints_set(s, 1830, 0), 1811, 0), 1810, 0)));

fn mcp_rpc_jsonrpc_fin(sa:ints) -> ints =
  (ints_get(sa, 1795, 0) != 0) ? sa :
  let s0 = ints_get(sa, 1812, 0) in
  let sl = ints_get(sa, 1813, 0) in
  let s_set = ints_set(sa, 1798, 1) in
  (sl != 3) ? s_set :
  (mcp_eq_c3(s_set, s0, 50, 46, 48) != 0) ? ints_set(s_set, 1799, 1) : s_set;

fn mcp_rpc_field_jsonrpc(s:ints) -> ints =
  mcp_rpc_jsonrpc_fin(mcp_parse_str(s));

fn mcp_rpc_id_str_fin(sa:ints) -> ints =
  (ints_get(sa, 1795, 0) != 0) ? sa :
  let id_s0 = ints_get(sa, 1812, 0) in
  let id_sl = ints_get(sa, 1813, 0) in
  (id_sl == 0) ? ints_set(sa, 1795, 21) :
  ints_set(ints_set(ints_set(ints_set(sa, 1800, 1), 1804, 1), 1806, id_s0), 1807, id_sl);

fn mcp_rpc_id_num_fin(sa:ints) -> ints =
  (ints_get(sa, 1795, 0) != 0) ? sa :
  (ints_get(sa, 1814, 0) == 0) ? ints_set(sa, 1795, 21) :
  let val = ints_get(sa, 1815, 0) in
  ints_set(ints_set(ints_set(sa, 1800, 1), 1804, 0), 1805, val);

fn mcp_rpc_field_id(s:ints) -> ints =
  let vp = ints_get(s, 1792, 0) in
  (vp >= ints_get(s, 1793, 0)) ? ints_set(s, 1795, 21) :
  let vc = mcp_b(s, vp) in
  (vc == 34) ? mcp_rpc_id_str_fin(mcp_parse_str(s)) :
  ((vc == 45) ? 1 : mcp_is_digit(vc)) != 0 ? mcp_rpc_id_num_fin(mcp_parse_num(s)) :
  ints_set(s, 1795, 21);

fn mcp_rpc_method_fin(sa:ints) -> ints =
  (ints_get(sa, 1795, 0) != 0) ? sa :
  let ms0 = ints_get(sa, 1812, 0) in
  let msl = ints_get(sa, 1813, 0) in
  (msl == 0) ? ints_set(sa, 1795, 22) :
  ints_set(ints_set(ints_set(sa, 1801, 1), 1808, ms0), 1809, msl);

fn mcp_rpc_field_method(s:ints) -> ints =
  mcp_rpc_method_fin(mcp_parse_str(s));

fn mcp_rpc_error_fin(sa:ints) -> ints =
  (ints_get(sa, 1795, 0) != 0) ? sa : ints_set(sa, 1803, 1);

fn mcp_rpc_other_fin(sa:ints, k0:int, kl:int) -> ints =
  (ints_get(sa, 1795, 0) != 0) ? sa :
  (mcp_key_eq_result(sa, k0, kl) != 0) ? ints_set(sa, 1802, 1) : sa;

fn mcp_val_rpc_after_key(s3:ints) -> ints =
  (ints_get(s3, 1795, 0) != 0) ? s3 :
  let k0 = ints_get(s3, 1826, 0) in
  let kl = ints_get(s3, 1827, 0) in
  let s4 = (mcp_key_eq_jsonrpc(s3, k0, kl) != 0) ? mcp_rpc_field_jsonrpc(s3) :
           (mcp_key_eq_id(s3, k0, kl) != 0) ? mcp_rpc_field_id(s3) :
           (mcp_key_eq_method(s3, k0, kl) != 0) ? mcp_rpc_field_method(s3) :
           (mcp_key_eq_error(s3, k0, kl) != 0) ? mcp_rpc_error_fin(mcp_parse_error_obj(s3)) :
           mcp_rpc_other_fin(mcp_skip_value(s3, 1), k0, kl) in
  mcp_obj_after_val(s4, 1796);

fn mcp_val_rpc_step(s:ints, i:int, dummy:int) -> ints =
  (ints_get(s, 1795, 0) != 0) ? s :
  (ints_get(s, 1796, 0) != 0) ? s :
  mcp_val_rpc_after_key(mcp_parse_key_colon(s));

fn mcp_val_rpc_classify(s5:ints, lim:int) -> ints =
  (ints_get(s5, 1792, 0) != lim) ? ints_set(s5, 1795, 39) :
  (ints_get(s5, 1798, 0) == 0) ? ints_set(s5, 1795, 13) :
  (ints_get(s5, 1799, 0) == 0) ? ints_set(s5, 1795, 13) :
  let hr = ints_get(s5, 1802, 0) in
  let he = ints_get(s5, 1803, 0) in
  let hm = ints_get(s5, 1801, 0) in
  let hi = ints_get(s5, 1800, 0) in
  ((hr != 0) ? ((he != 0) ? 1 : 0) : 0) != 0 ? ints_set(s5, 1795, 40) :
  ((hm != 0) ? ((hr != 0) ? 1 : (he != 0) ? 1 : 0) : 0) != 0 ? ints_set(s5, 1795, 41) :
  ((hr != 0) ? 1 : (he != 0) ? 1 : 0) != 0 ? (
    (hi == 0) ? ints_set(s5, 1795, 42) :
    ints_set(s5, 1831, (hr != 0) ? 1 : 2)
  ) :
  (hm != 0) ? ints_set(s5, 1831, (hi != 0) ? 4 : 3) :
  ints_set(s5, 1795, 43);

fn mcp_val_rpc_after_loop(s4:ints, lim:int) -> ints =
  (ints_get(s4, 1795, 0) != 0) ? s4 :
  (ints_get(s4, 1796, 0) == 0) ? ints_set(s4, 1795, 29) :
  mcp_val_rpc_classify(mcp_skip_ws(s4), lim);

fn mcp_val_rpc_after_open(s3:ints, lim:int) -> ints =
  let p5 = ints_get(s3, 1792, 0) in
  ((p5 < lim) ? ((mcp_b(s3, p5) == 125) ? 1 : 0) : 0) != 0 ? ints_set(s3, 1795, 12) :
  mcp_val_rpc_after_loop(iterate(mcp_val_rpc_step, (lim > p5) ? (lim - p5 + 1) : 1, s3, 0), lim);

fn mcp_val_rpc_after_ws(s2:ints, lim:int) -> ints =
  let p4 = ints_get(s2, 1792, 0) in
  (p4 >= lim) ? ints_set(s2, 1795, 10) :
  (mcp_b(s2, p4) != 123) ? ints_set(s2, 1795, 11) :
  mcp_val_rpc_after_open(mcp_skip_ws(ints_set(s2, 1792, p4 + 1)), lim);

fn mcp_clear_rpc_step(s:ints, i:int, dummy:int) -> ints = (i < 24) ? ints_set(s, 1792 + i, 0) : (i >= 38) ? ints_set(s, 1792 + i, 0) : s;

fn mcp_validate_rpc_slice(s:ints, base:int, n:int) -> ints =
  let s0 = iterate(mcp_clear_rpc_step, 40, s, 0) in
  let s1 = ints_set(ints_set(ints_set(s0, 1792, base), 1793, base + n), 1794, base) in
  mcp_val_rpc_after_ws(mcp_skip_ws(s1), base + n);

fn mcp_op_is_safe_env(s:ints, la:int) -> ints =
  (la > 1024) ? mcp_fail(s, 4) :
  let s0 = mcp_is_safe_env_s(s, 0, la) in
  mcp_set_hdr(s0, 1, 0, 0, ints_get(s0, 1870, 0), 0, 0, 0, 0, 0);

fn mcp_op_filter_env(s:ints, la:int) -> ints =
  (la > 1024) ? mcp_fail(s, 4) :
  let s0 = ints_set(s, 1816, 0) in
  let s1 = ints_set(s0, 1817, 0) in
  let s2 = ints_set(s1, 1824, 0) in
  let s3 = iterate(mcp_filter_env_step, la + 1, s2, la) in
  let ol = ints_get(s3, 1816, 0) in
  let kept = ints_get(s3, 1824, 0) in
  mcp_set_hdr(s3, 1, 0, ol, kept, 0, 0, 0, 0, 0);

fn mcp_op_frame_initialized(s:ints) -> ints =
  let s0 = ints_set(s, 1816, 0) in
  let s1 = mcp_lit_notif_init(s0) in
  let ol = ints_get(s1, 1816, 0) in
  mcp_set_hdr(s1, 1, 0, ol, 0, 0, 0, 0, 0, 0);

fn mcp_op_frame_init(s:ints, id:int, la:int, lb:int) -> ints =
  (id <= 0) ? mcp_fail(s, 5) : (la <= 0) ? mcp_fail(s, 5) : (la > 512) ? mcp_fail(s, 5) : (lb <= 0) ? mcp_fail(s, 5) : (lb > 512) ? mcp_fail(s, 5) :
  let s0 = ints_set(s, 1816, 0) in
  let s1 = mcp_lit_jsonrpc(s0) in
  let s2 = mcp_lit_id_key(s1) in
  let s3 = mcp_out_int(s2, id) in
  let s4 = mcp_lit_method_key(s3) in
  // "initialize"
  let s5 = mcp_c8(s4, 34, 105, 110, 105, 116, 105, 97, 108) in
  let s6 = mcp_c4(s5, 105, 122, 101, 34) in
  let s7 = mcp_lit_params_key(s6) in
  // {"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":
  let s8 = mcp_c8(s7, 123, 34, 112, 114, 111, 116, 111, 99) in
  let s9 = mcp_c8(s8, 111, 108, 86, 101, 114, 115, 105, 111) in
  let s10 = mcp_c8(s9, 110, 34, 58, 34, 50, 48, 50, 52) in
  let s11 = mcp_c8(s10, 45, 49, 49, 45, 48, 53, 34, 44) in
  let s12 = mcp_c8(s11, 34, 99, 97, 112, 97, 98, 105, 108) in
  let s13 = mcp_c8(s12, 105, 116, 105, 101, 115, 34, 58, 123) in
  let s14 = mcp_c8(s13, 125, 44, 34, 99, 108, 105, 101, 110) in
  let s15 = mcp_c8(s14, 116, 73, 110, 102, 111, 34, 58, 123) in
  let s16 = mcp_c8(s15, 34, 110, 97, 109, 101, 34, 58, 34) in
  let s17 = iterate(mcp_json_str_step, la, s16, mcp_in_a()) in
  let s18 = mcp_c2(s17, 34, 44) in
  let s19 = mcp_c8(s18, 34, 118, 101, 114, 115, 105, 111, 110) in
  let s20 = mcp_c2(s19, 34, 58) in
  let s21 = mcp_out_json_str(s20, mcp_in_b(), lb) in
  let s22 = mcp_c4(s21, 125, 125, 125, 10) in
  mcp_set_hdr(s22, 1, 0, ints_get(s22, 1816, 0), id, 0, 0, 0, 0, 0);

fn mcp_op_frame_req(s:ints, id:int, la:int, lb:int) -> ints =
  (id <= 0) ? mcp_fail(s, 5) : (la <= 0) ? mcp_fail(s, 5) : (la > 512) ? mcp_fail(s, 5) : (lb > 512) ? mcp_fail(s, 5) :
  let sv = (lb == 0) ? ints_set(s, 1870, 1) : mcp_validate_raw_json_obj_s(s, mcp_in_b(), lb) in
  (ints_get(sv, 1870, 0) == 0) ? mcp_fail(sv, 6) :
  let s0 = ints_set(sv, 1816, 0) in
  let s1 = mcp_lit_jsonrpc(s0) in
  let s2 = mcp_lit_id_key(s1) in
  let s3 = mcp_out_int(s2, id) in
  let s4 = mcp_lit_method_key(s3) in
  let s5 = mcp_out_json_str(s4, mcp_in_a(), la) in
  let s6 = mcp_lit_params_key(s5) in
  let s7 = (lb == 0) ? mcp_c2(s6, 123, 125) : mcp_out_raw(s6, mcp_in_b(), lb) in
  let s8 = mcp_c2(s7, 125, 10) in
  mcp_set_hdr(s8, 1, 0, ints_get(s8, 1816, 0), id, 0, 0, 0, 0, 0);

fn mcp_op_frame_tools_call(s:ints, id:int, la:int, lb:int) -> ints =
  (id <= 0) ? mcp_fail(s, 5) : (la <= 0) ? mcp_fail(s, 5) : (la > 512) ? mcp_fail(s, 5) : (lb > 512) ? mcp_fail(s, 5) :
  let sv = (lb == 0) ? ints_set(s, 1870, 1) : mcp_validate_raw_json_obj_s(s, mcp_in_b(), lb) in
  (ints_get(sv, 1870, 0) == 0) ? mcp_fail(sv, 6) :
  let s0 = ints_set(sv, 1816, 0) in
  let s1 = mcp_lit_jsonrpc(s0) in
  let s2 = mcp_lit_id_key(s1) in
  let s3 = mcp_out_int(s2, id) in
  let s4 = mcp_lit_method_key(s3) in
  let s5 = mcp_c8(s4, 34, 116, 111, 111, 108, 115, 47, 99) in
  let s6 = mcp_c5(s5, 97, 108, 108, 34, 44) in
  // "params":{"name":
  let s7 = mcp_c8(s6, 34, 112, 97, 114, 97, 109, 115, 34) in
  let s8 = mcp_c8(s7, 58, 123, 34, 110, 97, 109, 101, 34) in
  let s9 = mcp_ch(s8, 58) in
  let s10 = mcp_out_json_str(s9, mcp_in_a(), la) in
  // ,"arguments":
  let s11 = mcp_c8(s10, 44, 34, 97, 114, 103, 117, 109, 101) in
  let s12 = mcp_c5(s11, 110, 116, 115, 34, 58) in
  let s13 = (lb == 0) ? mcp_c2(s12, 123, 125) : mcp_out_raw(s12, mcp_in_b(), lb) in
  let s14 = mcp_c3(s13, 125, 125, 10) in
  mcp_set_hdr(s14, 1, 0, ints_get(s14, 1816, 0), id, 0, 0, 0, 0, 0);

fn mcp_format_val_msg(s0:ints) -> ints =
  let err = ints_get(s0, 1795, 0) in
  let s1 = ints_set(s0, 1816, 0) in
  (err != 0) ? (
    let s2 = mcp_lit_ok_false(s1) in
    let s3 = mcp_lit_error_key(s2) in
    let s4 = mcp_err_name_emit(s3, err) in
    let s5 = mcp_c3(s4, 34, 125, 10) in
    mcp_set_hdr(s5, 0, err, ints_get(s5, 1816, 0), 0, 0, 0, 0, 0, 0)
  ) : (
    let kind = ints_get(s1, 1831, 0) in
    let id_is_str = ints_get(s1, 1804, 0) in
    let id_num = ints_get(s1, 1805, 0) in
    let id_s0 = ints_get(s1, 1806, 0) in
    let id_sl = ints_get(s1, 1807, 0) in
    let ms0 = ints_get(s1, 1808, 0) in
    let msl = ints_get(s1, 1809, 0) in
    let ecode = ints_get(s1, 1810, 0) in
    let ehmsg = ints_get(s1, 1811, 0) in
    let s2 = mcp_lit_ok_true(s1) in
    let s3 = (kind == 1) ? mcp_lit_kind_result(s2) :
             (kind == 2) ? mcp_lit_kind_error(s2) :
             (kind == 3) ? mcp_lit_kind_notif(s2) :
             mcp_lit_kind_req(s2) in
    let s4 = (kind == 3) ? s3 : (
      let sa = mcp_lit_id_key(s3) in
      (id_is_str != 0) ? mcp_out_json_str(sa, id_s0, id_sl) : mcp_out_int(sa, id_num)
    ) in
    let s5 = ((kind == 3) ? 1 : (kind == 4) ? 1 : 0) == 1 ? (
      let sa = mcp_lit_method_key(s4) in
      mcp_out_json_str(sa, ms0, msl)
    ) : s4 in
    let s6 = (kind != 2) ? s5 : (
      let sa = mcp_c8(s5, 44, 34, 99, 111, 100, 101, 34, 58) in
      let sb = mcp_out_int(sa, ecode) in
      let sc = mcp_c8(sb, 44, 34, 104, 97, 115, 77, 101, 115) in
      let sd = mcp_c6(sc, 115, 97, 103, 101, 34, 58) in
      (ehmsg != 0) ? mcp_c4(sd, 116, 114, 117, 101) : mcp_c5(sd, 102, 97, 108, 115, 101)
    ) in
    let s7 = mcp_c2(s6, 125, 10) in
    let aux5 = (kind == 2) ? ecode : ((kind == 3) ? 0 : id_num) in
    mcp_set_hdr(s7, 1, 0, ints_get(s7, 1816, 0), kind, id_is_str, ehmsg, 0, 0, aux5)
  );

fn mcp_trim_left_s_step(s:ints, i:int, dummy:int) -> ints =
  let ls = ints_get(s, 1868, 0) in
  let le = ints_get(s, 1867, 0) in
  (ls >= le) ? s :
  let c = mcp_b(s, ls) in
  (c == 32) ? ints_set(s, 1868, ls + 1) : (c == 9) ? ints_set(s, 1868, ls + 1) : s;

fn mcp_trim_right_s_step(s:ints, i:int, dummy:int) -> ints =
  let ls = ints_get(s, 1868, 0) in
  let le = ints_get(s, 1867, 0) in
  (le <= ls) ? s :
  let c = mcp_b(s, le - 1) in
  (c == 13) ? ints_set(s, 1867, le - 1) : (c == 32) ? ints_set(s, 1867, le - 1) : (c == 9) ? ints_set(s, 1867, le - 1) : s;

fn mcp_stream_finish_line(s:ints, single:int, ln:int) -> ints =
  (single != 0) ? mcp_format_val_msg(s) :
  let err = ints_get(s, 1795, 0) in
  (err != 0) ? (
    let s5 = ints_set(s, 1823, err) in
    let s6 = ints_set(s5, 1816, 0) in
    let s7 = mcp_lit_ok_false(s6) in
    let s8 = mcp_c8(s7, 44, 34, 108, 105, 110, 101, 34, 58) in
    let s9 = mcp_out_int(s8, ln) in
    let s10 = mcp_lit_error_key(s9) in
    let s11 = mcp_err_name_emit(s10, err) in
    mcp_c3(s11, 34, 125, 10)
  ) :
  let k = ints_get(s, 1831, 0) in
  (k == 1) ? mcp_inc_slot(s, 1819) :
  (k == 2) ? mcp_inc_slot(s, 1820) :
  (k == 3) ? mcp_inc_slot(s, 1821) :
  mcp_inc_slot(s, 1822);

fn mcp_stream_validate_trimmed(s:ints, single:int) -> ints =
  let ls = ints_get(s, 1868, 0) in
  let le = ints_get(s, 1867, 0) in
  let empty_line = (single == 0) ? ((ls == le) ? 1 : 0) : 0 in
  (empty_line != 0) ? s :
  let ln = ints_get(s, 1818, 0) + 1 in
  let s3 = ints_set(s, 1818, ln) in
  let s4 = mcp_validate_rpc_slice(s3, ls, le - ls) in
  mcp_stream_finish_line(s4, single, ln);

fn mcp_stream_trim_left(s:ints, i:int, single:int) -> ints =
  let trim_n2 = (single != 0) ? 0 : (ints_get(s, 1867, 0) - i) in
  let s2 = iterate(mcp_trim_left_s_step, trim_n2, s, 0) in
  mcp_stream_validate_trimmed(s2, single);

fn mcp_stream_after_nl(s:ints, i:int, total:int, single:int) -> ints =
  let le0 = (single != 0) ? total : ints_get(s, 1872, total) in
  let next_i = (single != 0) ? total : ((le0 < total) ? (le0 + 1) : total) in
  let s1 = ints_set(ints_set(ints_set(s, 1868, i), 1867, le0), 1817, next_i) in
  let trim_n = (single != 0) ? 0 : (le0 - i) in
  let s1a = iterate(mcp_trim_right_s_step, trim_n, s1, 0) in
  mcp_stream_trim_left(s1a, i, single);

fn mcp_stream_step(s:ints, iter:int, total:int) -> ints =
  let done = ints_get(s, 1823, 0) in
  let single = ints_get(s, 1875, 0) in
  let i = ints_get(s, 1817, 0) in
  let stop = (done != 0) ? 1 : (single == 0) ? ((i >= total) ? 1 : 0) : ((ints_get(s, 1818, 0) > 0) ? 1 : 0) in
  (stop != 0) ? s :
  let s0 = mcp_find_nl_s(s, i, total) in
  mcp_stream_after_nl(s0, i, total, single);

fn mcp_op_validate_unified(
s:ints, la:int, single:int) -> ints =
  (la > 1024) ? mcp_fail(s, 4) :
  let s0 = ints_set(ints_set(ints_set(s, 1817, 0), 1818, 0), 1819, 0) in
  let s1 = ints_set(ints_set(ints_set(s0, 1820, 0), 1821, 0), 1822, 0) in
  let s2 = ints_set(ints_set(s1, 1823, 0), 1875, single) in
  let s3 = iterate(mcp_stream_step, (single != 0) ? 1 : (la + 1), s2, la) in
  (single != 0) ? s3 :
  let failed = ints_get(s3, 1823, 0) in
  let lines = ints_get(s3, 1818, 0) in
  let r_res = ints_get(s3, 1819, 0) in
  let r_err = ints_get(s3, 1820, 0) in
  let r_not = ints_get(s3, 1821, 0) in
  let r_req = ints_get(s3, 1822, 0) in
  (failed != 0) ? mcp_set_hdr(s3, 0, failed, ints_get(s3, 1816, 0), lines, r_res, r_err, r_not, r_req, lines) :
  let s4 = ints_set(s3, 1816, 0) in
  let s5 = mcp_lit_ok_true(s4) in
  // ,"lines":
  let s6 = mcp_c8(s5, 44, 34, 108, 105, 110, 101, 115, 34) in
  let s7 = mcp_out_int(mcp_ch(s6, 58), lines) in
  // ,"results":
  let s8 = mcp_c8(s7, 44, 34, 114, 101, 115, 117, 108, 116) in
  let s9 = mcp_out_int(mcp_c3(s8, 115, 34, 58), r_res) in
  // ,"errors":
  let s10 = mcp_c8(s9, 44, 34, 101, 114, 114, 111, 114, 115) in
  let s11 = mcp_out_int(mcp_c2(s10, 34, 58), r_err) in
  // ,"notifications":
  let s12 = mcp_c8(s11, 44, 34, 110, 111, 116, 105, 102, 105) in
  let s13 = mcp_c8(s12, 99, 97, 116, 105, 111, 110, 115, 34) in
  let s14 = mcp_out_int(mcp_ch(s13, 58), r_not) in
  // ,"requests":
  let s15 = mcp_c8(s14, 44, 34, 114, 101, 113, 117, 101, 115) in
  let s16 = mcp_out_int(mcp_c4(s15, 116, 115, 34, 58), r_req) in
  let s17 = mcp_c2(s16, 125, 10) in
  mcp_set_hdr(s17, 1, 0, ints_get(s17, 1816, 0), lines, r_res, r_err, r_not, r_req, 0);

// --- Self-test (mirrors run_selftest() in gs_zero_dep_mcp_client.c) ---

fn mcp_put_env1(s:ints) -> ints =
  // "PATH=/usr/bin" (13)
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 0, 80), 1, 65), 2, 84), 3, 72) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, 4, 61), 5, 47), 6, 117), 7, 115) in
  ints_set(ints_set(ints_set(ints_set(ints_set(s1, 8, 114), 9, 47), 10, 98), 11, 105), 12, 110);

fn mcp_put_env2(s:ints) -> ints =
  // "GS_CODE_FOO=bar" (15)
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 0, 71), 1, 83), 2, 95), 3, 67) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, 4, 79), 5, 68), 6, 69), 7, 95) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 8, 70), 9, 79), 10, 79), 11, 61) in
  ints_set(ints_set(ints_set(s2, 12, 98), 13, 97), 14, 114);

fn mcp_put_env3(s:ints) -> ints =
  // "XDG_CACHE=1" (11)
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 0, 88), 1, 68), 2, 71), 3, 95) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, 4, 67), 5, 65), 6, 67), 7, 72) in
  ints_set(ints_set(ints_set(s1, 8, 69), 9, 61), 10, 49);

fn mcp_put_env4(s:ints) -> ints =
  // "SECRET_TOKEN=x" (14)
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 0, 83), 1, 69), 2, 67), 3, 82) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, 4, 69), 5, 84), 6, 95), 7, 84) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 8, 79), 9, 75), 10, 69), 11, 78) in
  ints_set(ints_set(s2, 12, 61), 13, 120);

fn mcp_put_env5(s:ints) -> ints =
  // "HOME=() {}" (10) - Shellshock guard
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 0, 72), 1, 79), 2, 77), 3, 69) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, 4, 61), 5, 40), 6, 41), 7, 32) in
  ints_set(ints_set(s1, 8, 123), 9, 125);

fn mcp_op_selftest(s:ints) -> ints =
  let sa = mcp_is_safe_env_s(mcp_put_env1(s), 0, 13) in
  let c1 = ints_get(sa, 1870, 0) in
  let sb = mcp_is_safe_env_s(mcp_put_env2(sa), 0, 15) in
  let c2 = ints_get(sb, 1870, 0) in
  let sc = mcp_is_safe_env_s(mcp_put_env3(sb), 0, 11) in
  let c3 = ints_get(sc, 1870, 0) in
  let sd = mcp_is_safe_env_s(mcp_put_env4(sc), 0, 14) in
  let c4 = (ints_get(sd, 1870, 0) == 0) ? 1 : 0 in
  let se = mcp_is_safe_env_s(mcp_put_env5(sd), 0, 10) in
  let c5 = (ints_get(se, 1870, 0) == 0) ? 1 : 0 in
  let sf = mcp_op_frame_initialized(se) in
  let c6 = (ints_get(sf, 3970, 0) == 55) ? 1 : 0 in
  let s7 = mcp_validate_raw_json_obj_s(ints_set(ints_set(sf, 0, 123), 1, 125), 0, 2) in
  let c7 = ints_get(s7, 1870, 0) in
  let s8 = mcp_validate_raw_json_obj_s(ints_set(ints_set(s7, 0, 91), 1, 93), 0, 2) in
  let c8 = (ints_get(s8, 1870, 0) == 0) ? 1 : 0 in
  let passed = c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 in
  mcp_set_hdr(s8, (passed == 8) ? 1 : 0, (passed == 8) ? 0 : 99, 0, passed, 8, 0, 0, 0, 0);

fn main(s:ints) -> ints =
  let magic = ints_get(s, 2048, 0) in
  let op = ints_get(s, 2049, 0) in
  let la = ints_get(s, 2050, 0) in
  let lb = ints_get(s, 2051, 0) in
  let flags = ints_get(s, 2052, 0) in
  let arg0 = ints_get(s, 2053, 0) in
  let arg1 = ints_get(s, 2054, 0) in
  (magic != mcp_magic()) ? mcp_fail(s, 1) :
  (flags != 0) ? mcp_fail(s, 3) : (arg1 != 0) ? mcp_fail(s, 3) :
  (la < 0) ? mcp_fail(s, 4) : (la > 1024) ? mcp_fail(s, 4) : (lb < 0) ? mcp_fail(s, 4) : (lb > 512) ? mcp_fail(s, 4) :
  (op == 1)  ? mcp_op_is_safe_env(s, la) :
  (op == 2)  ? mcp_op_filter_env(s, la) :
  (op == 3)  ? mcp_op_frame_initialized(s) :
  (op == 4)  ? mcp_op_frame_init(s, arg0, la, lb) :
  (op == 5)  ? mcp_op_frame_req(s, arg0, la, lb) :
  (op == 6)  ? mcp_op_frame_tools_call(s, arg0, la, lb) :
  (op == 7)  ? mcp_op_validate_unified(s, la, 1) :
  (op == 8)  ? mcp_op_validate_unified(s, la, 0) :
  (op == 99) ? mcp_op_selftest(s) :
  mcp_fail(s, 2);
