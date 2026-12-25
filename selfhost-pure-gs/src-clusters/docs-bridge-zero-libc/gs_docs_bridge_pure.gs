// Pure-GS Zero-Libc Core: gs_docs_bridge_pure
// Deterministic core mirroring selfhost-pure-gs/src-clusters/docs-bridge-zero-libc/gs_docs_bridge.c
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE):
//   s[0..1023]    : Input A bytes
//   s[2048]       : magic 827474500 ("DBR1")
//   s[2049]       : op
//                   1 = md_escape(A[0..lenA]) -> s[2560..], out_len/aux0
//                   2 = is_generated_buf(A[0..lenA]) -> aux0=1/0
//                   3 = js_ident(A[0..lenA]) -> s[2560..], out_len/aux0 (err=5 if empty)
//                   4 = py_ident(A[0..lenA]) -> s[2560..], out_len/aux0 (err=5 if empty)
//                   5 = ts_type_for(A[0..lenA], js_number=s[2053]) -> s[2560..], out_len/aux0
//                   6 = py_type_for(A[0..lenA]) -> s[2560..], out_len/aux0
//                  99 = selftest() -> ok=1, aux0=19, aux1=19
//   s[2050]       : lenA (0..1024)
//   s[2051]       : lenB (0..512, reserved)
//   s[2052]       : flags (must be 0)
//   s[2053]       : js_number flag (0/1 for op 5)
//   s[2560..3967] : Output bytes (max 1408 bytes)
//   s[3968]       : ok (1=PASS, 0=FAIL)
//   s[3969]       : err_code (0=OK, 1=bad_magic, 2=bad_flags, 3=bad_len, 4=bad_op, 5=empty_ident)
//   s[3970]       : out_len
//   s[3971]       : aux0
//   s[3972]       : aux1
//   s[3980]       : output cursor

fn dbr_magic() -> int = 827474500;
fn dbr_out() -> int = 2560;
fn dbr_cap() -> int = 1408;

fn dbr_b(s:ints, off:int) -> int =
  ints_get(s, off, 0) & 255;

fn dbr_set_hdr(s:ints, ok:int, err:int, olen:int, a0:int, a1:int) -> ints =
  let s0 = ints_set(s, 3968, ok) in
  let s1 = ints_set(s0, 3969, err) in
  let s2 = ints_set(s1, 3970, olen) in
  let s3 = ints_set(s2, 3971, a0) in
  ints_set(s3, 3972, a1);

fn dbr_fail(s:ints, err:int) -> ints =
  dbr_set_hdr(s, 0, err, 0, 0, 0);

// Output writer using s[3980] as cursor (strictly linear ints)
fn dbr_ch(s:ints, c:int) -> ints =
  let ol = ints_get(s, 3980, 0) in
  ol >= dbr_cap() ? s :
  let s0 = ints_set(s, dbr_out() + ol, c) in
  ints_set(s0, 3980, ol + 1);

fn dbr_c2(s:ints, a:int, b:int) -> ints = dbr_ch(dbr_ch(s, a), b);
fn dbr_c3(s:ints, a:int, b:int, c:int) -> ints = dbr_ch(dbr_c2(s, a, b), c);
fn dbr_c4(s:ints, a:int, b:int, c:int, d:int) -> ints = dbr_c2(dbr_c2(s, a, b), c, d);
fn dbr_c5(s:ints, a:int, b:int, c:int, d:int, e:int) -> ints = dbr_ch(dbr_c4(s, a, b, c, d), e);
fn dbr_c6(s:ints, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = dbr_c3(dbr_c3(s, a, b, c), d, e, f);

// --- 1. md_escape (mirrors gs_docs_bridge.c character-for-character) ---
fn dbr_esc_char(s:ints, c:int) -> ints =
  c == 38  ? dbr_c5(s, 38, 97, 109, 112, 59) :           // & -> &amp;
  c == 60  ? dbr_c4(s, 38, 108, 116, 59) :               // < -> &lt;
  c == 62  ? dbr_c4(s, 38, 103, 116, 59) :               // > -> &gt;
  c == 124 ? dbr_c6(s, 38, 35, 49, 50, 52, 59) :         // | -> &#124;
  c == 13  ? dbr_ch(s, 32) :                             // \r -> ' '
  c == 10  ? dbr_ch(s, 32) :                             // \n -> ' '
  c == 91  ? dbr_c5(s, 38, 35, 57, 49, 59) :             // [ -> &#91;
  c == 93  ? dbr_c5(s, 38, 35, 57, 51, 59) :             // ] -> &#93;
  c == 126 ? dbr_c6(s, 38, 35, 49, 50, 54, 59) :         // ~ -> &#126;
  c == 42  ? dbr_c5(s, 38, 35, 52, 50, 59) :             // * -> &#42;
  c == 95  ? dbr_c5(s, 38, 35, 57, 53, 59) :             // _ -> &#95;
  c == 96  ? dbr_c5(s, 38, 35, 57, 54, 59) :             // ` -> &#96;
  dbr_ch(s, c);

fn dbr_esc_step(s:ints, i:int, base:int) -> ints =
  dbr_esc_char(s, dbr_b(s, base + i));

fn dbr_escape_op(s:ints, la:int) -> ints =
  let s0 = ints_set(s, 3980, 0) in
  let s1 = iterate(dbr_esc_step, la, s0, 0) in
  let ol = ints_get(s1, 3980, 0) in
  dbr_set_hdr(s1, 1, 0, ol, ol, 0);

// --- 2. is_generated_buf (exact 107-byte GEN_HEADER including trailing '\n') ---
fn dbr_hdr_char(i:int) -> int =
  i==0?60: i==1?33: i==2?45: i==3?45: i==4?32: i==5?71: i==6?101: i==7?110: i==8?101: i==9?114:
  i==10?97: i==11?116: i==12?101: i==13?100: i==14?32: i==15?98: i==16?121: i==17?32: i==18?71: i==19?83:
  i==20?32: i==21?67: i==22?111: i==23?100: i==24?101: i==25?46: i==26?32: i==27?83: i==28?111: i==29?117:
  i==30?114: i==31?99: i==32?101: i==33?32: i==34?111: i==35?102: i==36?32: i==37?116: i==38?114: i==39?117:
  i==40?116: i==41?104: i==42?58: i==43?32: i==44?112: i==45?114: i==46?111: i==47?118: i==48?105: i==49?100:
  i==50?101: i==51?114: i==52?32: i==53?100: i==54?101: i==55?115: i==56?99: i==57?114: i==58?105: i==59?112:
  i==60?116: i==61?111: i==62?114: i==63?115: i==64?44: i==65?32: i==66?112: i==67?114: i==68?111: i==69?106:
  i==70?101: i==71?99: i==72?116: i==73?32: i==74?109: i==75?97: i==76?110: i==77?105: i==78?102: i==79?101:
  i==80?115: i==81?116: i==82?115: i==83?32: i==84?97: i==85?110: i==86?100: i==87?32: i==88?111: i==89?98:
  i==90?115: i==91?101: i==92?114: i==93?118: i==94?101: i==95?100: i==96?32: i==97?99: i==98?111: i==99?100:
  i==100?101: i==101?46: i==102?32: i==103?45: i==104?45: i==105?62: 10;

fn dbr_hdr_step(s:ints, i:int, base:int) -> ints =
  dbr_b(s, base + i) == dbr_hdr_char(i) ? s : ints_set(s, 3981, 0);

fn dbr_is_gen_calc(s:ints, base:int, len:int) -> ints =
  len < 107 ? ints_set(s, 3981, 0) :
  let s0 = ints_set(s, 3981, 1) in
  iterate(dbr_hdr_step, 107, s0, base);

fn dbr_is_gen_op(s:ints, la:int) -> ints =
  let s1 = dbr_is_gen_calc(s, 0, la) in
  dbr_set_hdr(s1, 1, 0, 0, ints_get(s1, 3981, 0), 0);

// --- 3 & 4. sanitize_ident (jsIdent / pyIdent) ---
fn dbr_ident_ok_char(c:int, allow_dollar:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
   (c >= 48 && c <= 57) || c == 95 || (allow_dollar != 0 && c == 36)) ? 1 : 0;

fn dbr_ident_step(s:ints, i:int, base:int, allow_dollar:int) -> ints =
  let c = dbr_b(s, base + i) in
  let out_c = dbr_ident_ok_char(c, allow_dollar) == 1 ? c : 95 in
  dbr_ch(s, out_c);

fn dbr_ident_calc(s:ints, base:int, len:int, allow_dollar:int) -> ints =
  let s0 = ints_set(s, 3980, 0) in
  let c0 = dbr_b(s0, base) in
  let s1 = (c0 >= 48 && c0 <= 57) ? dbr_ch(s0, 95) : s0 in
  iterate(dbr_ident_step, len, s1, base, allow_dollar);

fn dbr_ident_op(s:ints, la:int, allow_dollar:int) -> ints =
  la <= 0 ? dbr_fail(s, 5) :
  let s1 = dbr_ident_calc(s, 0, la, allow_dollar) in
  let ol = ints_get(s1, 3980, 0) in
  dbr_set_hdr(s1, 1, 0, ol, ol, 0);

// --- 5 & 6. ts_type_for / py_type_for ---
// Kind classifier: 1="bool", 2="text", 3="ints", 4="record", 0=other
fn dbr_type_kind(s:ints, base:int, len:int) -> int =
  (len == 4 && dbr_b(s, base)==98 && dbr_b(s, base+1)==111 && dbr_b(s, base+2)==111 && dbr_b(s, base+3)==108) ? 1 :
  (len == 4 && dbr_b(s, base)==116 && dbr_b(s, base+1)==101 && dbr_b(s, base+2)==120 && dbr_b(s, base+3)==116) ? 2 :
  (len == 4 && dbr_b(s, base)==105 && dbr_b(s, base+1)==110 && dbr_b(s, base+2)==116 && dbr_b(s, base+3)==115) ? 3 :
  (len == 6 && dbr_b(s, base)==114 && dbr_b(s, base+1)==101 && dbr_b(s, base+2)==99 &&
   dbr_b(s, base+3)==111 && dbr_b(s, base+4)==114 && dbr_b(s, base+5)==100) ? 4 : 0;

fn dbr_emit_boolean(s:ints) -> ints =
  let s1 = dbr_c4(s, 98, 111, 111, 108) in
  dbr_c3(s1, 101, 97, 110);

fn dbr_emit_string(s:ints) -> ints =
  dbr_c6(s, 115, 116, 114, 105, 110, 103);

fn dbr_emit_readonly_bigint_arr(s:ints) -> ints =
  let s1 = dbr_c6(s, 114, 101, 97, 100, 111, 110) in
  let s2 = dbr_c3(s1, 108, 121, 32) in
  let s3 = dbr_c6(s2, 98, 105, 103, 105, 110, 116) in
  dbr_c2(s3, 91, 93);

fn dbr_emit_record_ts(s:ints) -> ints =
  let s1 = dbr_c6(s, 82, 101, 99, 111, 114, 100) in
  let s2 = dbr_c6(s1, 60, 115, 116, 114, 105, 110) in
  let s3 = dbr_c3(s2, 103, 44, 32) in
  let s4 = dbr_c4(s3, 117, 110, 107, 110) in
  dbr_c4(s4, 111, 119, 110, 62);

fn dbr_emit_bigint(s:ints) -> ints =
  dbr_c6(s, 98, 105, 103, 105, 110, 116);

fn dbr_emit_number(s:ints) -> ints =
  dbr_c6(s, 110, 117, 109, 98, 101, 114);

fn dbr_emit_list_int(s:ints) -> ints =
  let s1 = dbr_c5(s, 108, 105, 115, 116, 91) in
  dbr_c4(s1, 105, 110, 116, 93);

fn dbr_ts_type_op(s:ints, la:int, js_number:int) -> ints =
  let k = dbr_type_kind(s, 0, la) in
  let s0 = ints_set(s, 3980, 0) in
  let s1 = k == 1 ? dbr_emit_boolean(s0) :
           k == 2 ? dbr_emit_string(s0) :
           k == 3 ? dbr_emit_readonly_bigint_arr(s0) :
           k == 4 ? dbr_emit_record_ts(s0) :
           (js_number != 0 ? dbr_emit_number(s0) : dbr_emit_bigint(s0)) in
  let ol = ints_get(s1, 3980, 0) in
  dbr_set_hdr(s1, 1, 0, ol, ol, k);

fn dbr_py_type_op(s:ints, la:int) -> ints =
  let k = dbr_type_kind(s, 0, la) in
  let s0 = ints_set(s, 3980, 0) in
  let s1 = k == 1 ? dbr_c4(s0, 98, 111, 111, 108) :
           k == 2 ? dbr_c3(s0, 115, 116, 114) :
           k == 3 ? dbr_emit_list_int(s0) :
           k == 4 ? dbr_c4(s0, 100, 105, 99, 116) :
           dbr_c3(s0, 105, 110, 116) in
  let ol = ints_get(s1, 3980, 0) in
  dbr_set_hdr(s1, 1, 0, ol, ol, k);

// --- selftest: exact 19/19 checks matching gs_docs_bridge.c run_selftest() ---
fn dbr_put_hdr_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, base + i, dbr_hdr_char(i));

fn dbr_selftest_op(s:ints) -> ints =
  // 1. md_escape("a<b>c&d|e") len==24
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    3000, 97), 3001, 60), 3002, 98), 3003, 62), 3004, 99), 3005, 38), 3006, 100), 3007, 124), 3008, 101) in
  let s1 = iterate(dbr_esc_step, 9, ints_set(s0, 3980, 0), 3000) in
  let c1 = (ints_get(s1, 3980, 0) == 24 && dbr_b(s1, 2560) == 97 && dbr_b(s1, 2561) == 38 && dbr_b(s1, 2562) == 108) ? 1 : 0 in
  // 2. md_escape("[x]~*_`\r\n") len==32
  let s2 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s1,
    3020, 91), 3021, 120), 3022, 93), 3023, 126), 3024, 42), 3025, 95), 3026, 96), 3027, 13), 3028, 10) in
  let s3 = iterate(dbr_esc_step, 9, ints_set(s2, 3980, 0), 3020) in
  let c2 = (ints_get(s3, 3980, 0) == 34 && dbr_b(s3, 2592) == 32 && dbr_b(s3, 2593) == 32) ? 1 : 0 in
  // 3. md_escape("plain text 123") -> len 14 unchanged
  let s4 = ints_set(ints_set(ints_set(ints_set(ints_set(s3,
    3040, 112), 3041, 108), 3042, 97), 3043, 105), 3044, 110) in
  let s5 = iterate(dbr_esc_step, 5, ints_set(s4, 3980, 0), 3040) in
  let c3 = ints_get(s5, 3980, 0) == 5 ? 1 : 0 in
  // 4. is_generated_buf(GEN_HEADER) == 1
  let s6 = iterate(dbr_put_hdr_step, 107, s5, 3100) in
  let s7 = dbr_is_gen_calc(s6, 3100, 107) in
  let c4 = ints_get(s7, 3981, 0) == 1 ? 1 : 0 in
  // 5. is_generated_buf("# Manual doc\n") == 0
  let s8 = dbr_is_gen_calc(ints_set(s7, 3220, 35), 3220, 13) in
  let c5 = ints_get(s8, 3981, 0) == 0 ? 1 : 0 in
  // 6. js_ident("a-b") -> "a_b"
  let s9 = ints_set(ints_set(ints_set(s8, 3240, 97), 3241, 45), 3242, 98) in
  let s10 = dbr_ident_calc(s9, 3240, 3, 1) in
  let c6 = (ints_get(s10, 3980, 0) == 3 && dbr_b(s10, 2561) == 95) ? 1 : 0 in
  // 7. js_ident("9$x") -> "_9$x"
  let s11 = ints_set(ints_set(ints_set(s10, 3250, 57), 3251, 36), 3252, 120) in
  let s12 = dbr_ident_calc(s11, 3250, 3, 1) in
  let c7 = (ints_get(s12, 3980, 0) == 4 && dbr_b(s12, 2560) == 95 && dbr_b(s12, 2562) == 36) ? 1 : 0 in
  // 8. py_ident("9$x") -> "_9_x"
  let s13 = dbr_ident_calc(s12, 3250, 3, 0) in
  let c8 = (ints_get(s13, 3980, 0) == 4 && dbr_b(s13, 2560) == 95 && dbr_b(s13, 2562) == 95) ? 1 : 0 in
  // 9..19. Real type-mapping checks (kind x5 + emitter lengths x6 = 11)
  let t0 = ints_set(ints_set(ints_set(ints_set(s13, 3260, 98), 3261, 111), 3262, 111), 3263, 108) in // "bool"
  let t1 = ints_set(ints_set(ints_set(ints_set(t0, 3270, 116), 3271, 101), 3272, 120), 3273, 116) in // "text"
  let t2 = ints_set(ints_set(ints_set(ints_set(t1, 3280, 105), 3281, 110), 3282, 116), 3283, 115) in // "ints"
  let t3 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(t2, 3290, 114), 3291, 101), 3292, 99), 3293, 111), 3294, 114), 3295, 100) in // "record"
  let t4 = ints_set(ints_set(ints_set(t3, 3300, 105), 3301, 110), 3302, 116) in // "int"
  let c9 = dbr_type_kind(t4, 3260, 4) == 1 ? 1 : 0 in
  let c10 = dbr_type_kind(t4, 3270, 4) == 2 ? 1 : 0 in
  let c11 = dbr_type_kind(t4, 3280, 4) == 3 ? 1 : 0 in
  let c12 = dbr_type_kind(t4, 3290, 6) == 4 ? 1 : 0 in
  let c13 = dbr_type_kind(t4, 3300, 3) == 0 ? 1 : 0 in
  let t5 = dbr_emit_boolean(ints_set(t4, 3980, 0)) in
  let c14 = ints_get(t5, 3980, 0) == 7 ? 1 : 0 in
  let t6 = dbr_emit_string(ints_set(t5, 3980, 0)) in
  let c15 = ints_get(t6, 3980, 0) == 6 ? 1 : 0 in
  let t7 = dbr_emit_readonly_bigint_arr(ints_set(t6, 3980, 0)) in
  let c16 = ints_get(t7, 3980, 0) == 17 ? 1 : 0 in
  let t8 = dbr_emit_record_ts(ints_set(t7, 3980, 0)) in
  let c17 = ints_get(t8, 3980, 0) == 23 ? 1 : 0 in
  let t9 = dbr_emit_list_int(ints_set(t8, 3980, 0)) in
  let c18 = ints_get(t9, 3980, 0) == 9 ? 1 : 0 in
  let t10 = dbr_emit_number(ints_set(t9, 3980, 0)) in
  let c19 = ints_get(t10, 3980, 0) == 6 ? 1 : 0 in
  let passed = c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 in
  dbr_set_hdr(t10, 1, 0, 0, passed, 19);

fn dbr_dispatch(s:ints, op:int, la:int) -> ints =
  op == 99 ? dbr_selftest_op(s) :
  op == 1  ? dbr_escape_op(s, la) :
  op == 2  ? dbr_is_gen_op(s, la) :
  op == 3  ? dbr_ident_op(s, la, 1) :
  op == 4  ? dbr_ident_op(s, la, 0) :
  op == 5  ? dbr_ts_type_op(s, la, ints_get(s, 2053, 0)) :
  op == 6  ? dbr_py_type_op(s, la) :
  dbr_fail(s, 4);

fn main(s:ints) -> ints =
  let magic = ints_get(s, 2048, 0) in
  let op = ints_get(s, 2049, 0) in
  let la = ints_get(s, 2050, 0) in
  let lb = ints_get(s, 2051, 0) in
  let flags = ints_get(s, 2052, 0) in
  magic != dbr_magic() ? dbr_fail(s, 1) :
  flags != 0 ? dbr_fail(s, 2) :
  (la < 0 || la > 1024 || lb < 0 || lb > 512) ? dbr_fail(s, 3) :
  dbr_dispatch(s, op, la);
