import "std/arena.gs"
import "std/codec_json.gs"

// MYVPN-FLEET-BRIDGE-AND-WRAPPER-ZERO-LIBC-CUTOVER (salts=134821..134840)
// Pure-GS zero-libc replacement for de2:/usr/local/sbin/myvpn-check-retention-freshness.py
// Called as ExecStartPost of myvpn-release-retention-publish.service.
// Opens JSON with O_RDONLY|O_NOFOLLOW (131072), checks S_ISREG, reads clock_gettime(CLOCK_REALTIME),
// parses schema, expires_at, source_sync_at, and top-level releases[] count.
// Exit: 0=OK (schema==myvpn-release-retention/v1 && ttl_rem_s>=3600), 1=policy/json fail, 2=io/arg/symlink error.

/// Return module-unique salt constant for symbol separation.
fn fw_retention_freshness_salt() -> int = 134822;

/// Open path read-only with O_NOFOLLOW semantics.
effect(openat)        fn rf_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Invoke fstat syscall on open file descriptor fd.
effect(fstat)         fn rf_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
/// Read up to n bytes from fd into buf.
effect(read)          fn rf_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Write up to n bytes from buf to fd.
/// Close open file descriptor fd.
effect(close)         fn rf_close(fd:int) -> int = sys_close(fd);
/// Read realtime clock seconds into timespec buffer ts.
effect(clock_gettime) fn rf_clock_rt(ts:int) -> int = sys_clock_gettime(0, ts);
/// Allocate n bytes of anonymous read-write memory.

/// Load masked unsigned byte at buffer offset i.
effect(mmap) fn rf_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Store masked low byte b at buffer offset i.
effect(mmap) fn rf_sb(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
/// Write little-endian 64-bit integer v at buffer offset o.
effect(mmap) fn rf_w64(p:int, o:int, v:int) -> int = let _w = buf_set_u64(p, o, v) in (_w & 0);

/// Read little-endian 32-bit unsigned integer from buffer offset o.
effect(mmap) fn rf_u32(p:int, o:int) -> int =
  rf_ub(p, o) | (rf_ub(p, o + 1) << 8) | (rf_ub(p, o + 2) << 16) | (rf_ub(p, o + 3) << 24);

/// Iteration step locating NUL terminator of string p.
effect(mmap) fn rf_strlen_step(ctx:int, i:int) -> int =
  buf_u64(ctx, 8) != 0 ? ctx :
  (rf_ub(buf_u64(ctx, 0), i) == 0 ?
     (let _1 = rf_w64(ctx, 8, 1) in let _2 = rf_w64(ctx, 16, i) in ctx + ((_1 + _2) & 0)) : ctx);

/// Return length of C string p capped at maxn bytes.
effect(mmap) fn rf_strlen(p:int, maxn:int) -> int =
  let ctx = sys_mmap_rw(32) in
  let _0 = rf_w64(ctx, 0, p) in let _1 = rf_w64(ctx, 8, 0) in let _2 = rf_w64(ctx, 16, maxn) in
  let c1 = iterate(rf_strlen_step, maxn, ctx + ((_0 + _1 + _2) & 0)) in
  buf_u64(c1, 16);

/// Iteration step comparing one byte pair of two C strings.
effect(mmap) fn rf_streq_step(ctx:int, i:int) -> int =
  buf_u64(ctx, 16) != 1 ? ctx :
  (let ca = rf_ub(buf_u64(ctx, 0), i) in
   let cb = rf_ub(buf_u64(ctx, 8), i) in
   ca != cb ? (let _z = rf_w64(ctx, 16, 0) in ctx + (_z & 0)) :
   ca == 0 ? (let _z = rf_w64(ctx, 16, 2) in ctx + (_z & 0)) : ctx);

/// Return 1 if NUL-terminated C strings a and b are equal.
effect(mmap) fn rf_streq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let ctx = sys_mmap_rw(32) in
   let _0 = rf_w64(ctx, 0, a) in let _1 = rf_w64(ctx, 8, b) in let _2 = rf_w64(ctx, 16, 1) in
   let c1 = iterate(rf_streq_step, 128, ctx + ((_0 + _1 + _2) & 0)) in
   let r = buf_u64(c1, 16) in
   (r == 2 || r == 1) ? 1 : 0);

// String builders
/// Write default retention status JSON path into buffer b.
effect(mmap) fn s_default_path(b:int) -> int =
  // "/var/www/html/vpn/release-retention.json" (40 bytes + NUL)
  let _0 = (buf_set_u64(b, 0, 8608480258408150575) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8 = (buf_set_u64(b, 8, 8103716722239105071) & 0) in let _9 = 0 in let _10 = 0 in let _11 = 0 in
  let _12 = 0 in let _13 = 0 in let _14 = 0 in let _15 = 0 in
  let _16 = (buf_set_u64(b, 16, 8314037903335501678) & 0) in let _17 = 0 in let _18 = 0 in let _19 = 0 in
  let _20 = 0 in let _21 = 0 in let _22 = 0 in let _23 = 0 in
  let _24 = (buf_set_u64(b, 24, 8389754706430405989) & 0) in let _25 = 0 in let _26 = 0 in let _27 = 0 in
  let _28 = 0 in let _29 = 0 in let _30 = 0 in let _31 = 0 in
  let _32 = (buf_set_u64(b, 32, 7957705966469672809) & 0) in let _33 = 0 in let _34 = 0 in let _35 = 0 in
  let _36 = 0 in let _37 = 0 in let _38 = 0 in let _39 = 0 in
  let _40=buf_set_byte(b, 40, 0) in
  40 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_27+_28+_29+_30+_31+_32+_33+_34+_35+_36+_37+_38+_39+_40)&0);

/// Write expected retention JSON schema identifier into buffer b.
effect(mmap) fn s_expected_schema(b:int) -> int =
  // "myvpn-release-retention/v1" (26 bytes + NUL)
  let _0 = (buf_set_u64(b, 0, 7309955097532201325) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8 = (buf_set_u64(b, 8, 7309955058926445932) & 0) in let _9 = 0 in let _10 = 0 in let _11 = 0 in
  let _12 = 0 in let _13 = 0 in let _14 = 0 in let _15 = 0 in
  let _16 = (buf_set_u64(b, 16, 3417791665936426356) & 0) in let _17 = 0 in let _18 = 0 in let _19 = 0 in
  let _20 = 0 in let _21 = 0 in let _22 = 0 in let _23 = 0 in
  let _24=buf_set_byte(b, 24, 118) in let _25=buf_set_byte(b, 25, 49) in let _26=buf_set_byte(b, 26, 0) in
  26 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26)&0);

/// Write --selftest CLI flag literal into buffer b.
effect(mmap) fn s_selftest(b:int) -> int =
  let _0 = (buf_set_u64(b, 0, 7310580710873705773) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8=buf_set_byte(b, 8, 115) in let _9=buf_set_byte(b, 9, 116) in let _10=buf_set_byte(b, 10, 0) in
  10 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10)&0);

/// Write JSON schema key literal into buffer b.
effect(mmap) fn s_k_schema(b:int) -> int =
  let _0 = (buf_set_u64(b, 0, 2477381552340955938) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  8 + ((_0+_1+_2+_3+_4+_5+_6+_7)&0);

/// Write JSON expiry timestamp key literal into buffer b.
effect(mmap) fn s_k_exp(b:int) -> int =
  let _0 = (buf_set_u64(b, 0, 8315178084193559842) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8=buf_set_byte(b, 8, 95) in let _9=buf_set_byte(b, 9, 97) in let _10=buf_set_byte(b, 10, 116) in let _11=buf_set_byte(b, 11, 34) in
  12 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11)&0);

/// Write JSON last-sync key literal into buffer b.
effect(mmap) fn s_k_sync(b:int) -> int =
  let _0 = (buf_set_u64(b, 0, 6874009749498589986) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8 = (buf_set_u64(b, 8, 2482716356905957747) & 0) in let _9 = 0 in let _10 = 0 in let _11 = 0 in
  let _12 = 0 in let _13 = 0 in let _14 = 0 in let _15 = 0 in
  16 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15)&0);

/// Write JSON releases array key literal into buffer b.
effect(mmap) fn s_k_rel(b:int) -> int =
  let _0 = (buf_set_u64(b, 0, 7310293708390625826) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8=buf_set_byte(b, 8, 115) in let _9=buf_set_byte(b, 9, 34) in
  10 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9)&0);

// Output prefixes
/// Write output field label for path into buffer b.
effect(mmap) fn s_p_path(b:int) -> int =
  let _0=buf_set_byte(b, 0, 112) in let _1=buf_set_byte(b, 1, 97) in let _2=buf_set_byte(b, 2, 116) in
  let _3=buf_set_byte(b, 3, 104) in let _4=buf_set_byte(b, 4, 61) in 5+((_0+_1+_2+_3+_4)&0);
/// Write output field label for schema into buffer b.
effect(mmap) fn s_p_schema(b:int) -> int =
  let _0 = (buf_set_u64(b, 0, 4422936591365010208) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  8+((_0+_1+_2+_3+_4+_5+_6+_7)&0);
/// Write output field label for releases into buffer b.
effect(mmap) fn s_p_rel(b:int) -> int =
  let _0 = (buf_set_u64(b, 0, 7310293708390625824) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8=buf_set_byte(b, 8, 115) in let _9=buf_set_byte(b, 9, 61) in 10+((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9)&0);
/// Write output field label for TTL into buffer b.
effect(mmap) fn s_p_ttl(b:int) -> int =
  let _0 = (buf_set_u64(b, 0, 7882832476948952096) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8=buf_set_byte(b, 8, 95) in let _9=buf_set_byte(b, 9, 115) in let _10=buf_set_byte(b, 10, 61) in
  11+((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10)&0);
/// Write output field label for sync age into buffer b.
effect(mmap) fn s_p_sync(b:int) -> int =
  let _0 = (buf_set_u64(b, 0, 7449340139307365152) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8=buf_set_byte(b, 8, 101) in let _9=buf_set_byte(b, 9, 95) in let _10=buf_set_byte(b, 10, 115) in let _11=buf_set_byte(b, 11, 61) in
  12+((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11)&0);
/// Write OK status label literal into buffer b.
effect(mmap) fn s_st_ok(b:int) -> int =
  // "MYVPN_RETENTION_FRESHNESS_SELFTEST=PASS 8/8\n" (44 bytes)
  let _0 = (buf_set_u64(b, 0, 4995159726667225421) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8 = (buf_set_u64(b, 8, 6867513658152207700) & 0) in let _9 = 0 in let _10 = 0 in let _11 = 0 in
  let _12 = 0 in let _13 = 0 in let _14 = 0 in let _15 = 0 in
  let _16 = (buf_set_u64(b, 16, 6000288151082717766) & 0) in let _17 = 0 in let _18 = 0 in let _19 = 0 in
  let _20 = 0 in let _21 = 0 in let _22 = 0 in let _23 = 0 in
  let _24 = (buf_set_u64(b, 24, 4995695180055273299) & 0) in let _25 = 0 in let _26 = 0 in let _27 = 0 in
  let _28 = 0 in let _29 = 0 in let _30 = 0 in let _31 = 0 in
  let _32 = (buf_set_u64(b, 32, 2329296972264854611) & 0) in let _33 = 0 in let _34 = 0 in let _35 = 0 in
  let _36 = 0 in let _37 = 0 in let _38 = 0 in let _39 = 0 in
  let _40=buf_set_byte(b, 40, 56) in let _41=buf_set_byte(b, 41, 47) in let _42=buf_set_byte(b, 42, 56) in let _43=buf_set_byte(b, 43, 10) in
  44 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_27+_28+_29+_30+_31+_32+_33+_34+_35+_36+_37+_38+_39+_40+_41+_42+_43)&0);
/// Write FAIL status label literal into buffer b.
effect(mmap) fn s_st_fail(b:int) -> int =
  // "MYVPN_RETENTION_FRESHNESS_SELFTEST=FAIL\n" (40 bytes)
  let _0 = (buf_set_u64(b, 0, 4995159726667225421) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8 = (buf_set_u64(b, 8, 6867513658152207700) & 0) in let _9 = 0 in let _10 = 0 in let _11 = 0 in
  let _12 = 0 in let _13 = 0 in let _14 = 0 in let _15 = 0 in
  let _16 = (buf_set_u64(b, 16, 6000288151082717766) & 0) in let _17 = 0 in let _18 = 0 in let _19 = 0 in
  let _20 = 0 in let _21 = 0 in let _22 = 0 in let _23 = 0 in
  let _24 = (buf_set_u64(b, 24, 4995695180055273299) & 0) in let _25 = 0 in let _26 = 0 in let _27 = 0 in
  let _28 = 0 in let _29 = 0 in let _30 = 0 in let _31 = 0 in
  let _32 = (buf_set_u64(b, 32, 742048583309415507) & 0) in let _33 = 0 in let _34 = 0 in let _35 = 0 in
  let _36 = 0 in let _37 = 0 in let _38 = 0 in let _39 = 0 in
  40 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_27+_28+_29+_30+_31+_32+_33+_34+_35+_36+_37+_38+_39)&0);

/// [retention freshness] Copy unquoted key bytes from quoted key+1 into dst.
effect(mmap) fn rf_strip_key_step(dst:int, i:int, src:int) -> int =
  let _w = rf_sb(dst, i, rf_ub(src, i + 1)) in
  dst + (_w & 0);

/// [retention freshness] Find top-level JSON value offset via canonical std/codec_json.gs (fail-closed -1).
effect(mmap) fn rf_find_val(buf:int, len:int, key:int, klen:int) -> int =
  (len <= 0 || klen < 3 || klen > 66 || rf_ub(key, 0) != 34 || rf_ub(key, klen - 1) != 34) ? (0 - 1) :
  (let mem = sys_mmap_rw(256) in
   let uk = mem + 0 in
   let sl = mem + 128 in
   let scr = mem + 160 in
   let n = klen - 2 in
   let _c = iterate(rf_strip_key_step, n, uk, key) in
   let _z = buf_set_byte(uk, n, 0) in
   let slp = slice_make(sl, buf, len) in
   let voff0 = json_find_val_off(slp, uk + ((_c + _z) & 0), scr) in
   voff0 < 0 ? (0 - 1) : j_skip_ws_at(buf, voff0, len, scr));

/// [retention freshness] Parse non-negative integer at buf+pos via canonical std/codec_json.gs (fail-closed -1).
effect(mmap) fn rf_parse_int(buf:int, len:int, pos:int) -> int =
  (pos < 0 || pos >= len) ? (0 - 1) :
  (let scr = sys_mmap_rw(64) in
   let v = k_parse_i64(buf, pos, len - pos, scr) in
   (k_get_u32_le(scr, 8) == 1 && v >= 0) ? v : (0 - 1));

/// [retention freshness] Build escaped-quote regression JSON: {"a":"x\"y","expires_at":777} (28 bytes).
effect(mmap) fn rf_build_esc_json(b:int) -> int =
  let _0 = (buf_set_u64(b, 0, 6663113281774887547) & 0) in let _1 = 0 in let _2 = 0 in let _3 = 0 in
  let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in
  let _8=buf_set_byte(b, 8, 34) in let _9=buf_set_byte(b, 9, 121) in let _10=buf_set_byte(b, 10, 34) in let _11=buf_set_byte(b, 11, 44) in
  let _12=s_k_exp(b+12) in let _13=rf_sb(b,24,58) in
  let _14=buf_set_byte(b, 25, 55) in let _15=buf_set_byte(b, 26, 55) in let _16=buf_set_byte(b, 27, 55) in let _17=buf_set_byte(b, 28, 125) in
  29 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17)&0);

/// [retention freshness] Build nested-object regression JSON: {"n":{"expires_at":999},"expires_at":1234} (42 bytes).
effect(mmap) fn rf_build_nest_json(b:int) -> int =
  let _0=buf_set_byte(b, 0, 123) in let _1=buf_set_byte(b, 1, 34) in let _2=buf_set_byte(b, 2, 110) in let _3=buf_set_byte(b, 3, 34) in
  let _4=buf_set_byte(b, 4, 58) in let _5=buf_set_byte(b, 5, 123) in
  let _6=s_k_exp(b+6) in let _7=rf_sb(b,18,58) in
  let _8=buf_set_byte(b, 19, 57) in let _9=buf_set_byte(b, 20, 57) in let _10=buf_set_byte(b, 21, 57) in
  let _11=buf_set_byte(b, 22, 125) in let _12=buf_set_byte(b, 23, 44) in
  let _13=s_k_exp(b+24) in let _14=rf_sb(b,36,58) in
  let _15=buf_set_byte(b, 37, 49) in let _16=buf_set_byte(b, 38, 50) in let _17=buf_set_byte(b, 39, 51) in let _18=buf_set_byte(b, 40, 52) in let _19=buf_set_byte(b, 41, 125) in
  42 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19)&0);

// Extract JSON string starting at '"' into out (max 63 chars)
/// Iteration step copying quoted JSON string characters.
effect(mmap) fn rf_parse_str_step(ctx:int, i:int) -> int =
  buf_u64(ctx, 24) != 0 ? ctx :
  (let p = buf_u64(ctx, 8) + 1 + i in
   let len = buf_u64(ctx, 16) in
   let out = buf_u64(ctx, 32) in
   p >= len ? (let _z = rf_w64(ctx, 24, 1) in ctx + (_z & 0)) :
   (let c = rf_ub(buf_u64(ctx, 0), p) in
    c == 34 ?
      (let _1 = rf_sb(out, i, 0) in let _2 = rf_w64(ctx, 24, 1) in
       let _3 = rf_w64(ctx, 40, i) in ctx + ((_1+_2+_3)&0)) :
      (let _1 = rf_sb(out, i, c) in let _2 = rf_w64(ctx, 40, i + 1) in
       ctx + ((_1+_2)&0))));

/// Parse JSON string value starting at pos into out buffer.
effect(mmap) fn rf_parse_str(buf:int, len:int, pos:int, out:int) -> int =
  (pos < 0 || pos >= len || rf_ub(buf, pos) != 34) ? 0 :
  (let ctx = sys_mmap_rw(64) in
   let _0=rf_w64(ctx,0,buf) in let _1=rf_w64(ctx,8,pos) in let _2=rf_w64(ctx,16,len) in
   let _3=rf_w64(ctx,24,0) in let _4=rf_w64(ctx,32,out) in let _5=rf_w64(ctx,40,0) in
   let c1 = iterate(rf_parse_str_step, 63, ctx + ((_0+_1+_2+_3+_4+_5)&0)) in
   let sl = buf_u64(c1, 40) in
   let _z = buf_set_byte(out, sl, 0) in
   sl + (_z & 0));

// Count elements in JSON array starting at '['
// ctx: 0=buf, 8=pos, 16=len, 24=done, 32=depth, 40=in_str, 48=esc, 56=has_elem, 64=commas
/// Iteration step counting elements in a JSON array slice.
effect(mmap) fn rf_count_arr_step(ctx:int, _i:int) -> int =
  buf_u64(ctx, 24) != 0 ? ctx :
  (let p = buf_u64(ctx, 8) in
   let len = buf_u64(ctx, 16) in
   p >= len ? (let _z = rf_w64(ctx, 24, 1) in ctx + (_z & 0)) :
   (let _np = rf_w64(ctx, 8, p + 1) in
    let c = rf_ub(buf_u64(ctx, 0), p) in
    let depth = buf_u64(ctx, 32) in
    let in_str = buf_u64(ctx, 40) in
    let esc = buf_u64(ctx, 48) in
    esc == 1 ? (let _z = rf_w64(ctx, 48, 0) in ctx + ((_np+_z)&0)) :
    (in_str == 1 ?
      (c == 92 ? (let _z = rf_w64(ctx, 48, 1) in ctx + ((_np+_z)&0)) :
       c == 34 ? (let _z = rf_w64(ctx, 40, 0) in ctx + ((_np+_z)&0)) : ctx + (_np & 0)) :
      (c == 34 ? (let _1 = rf_w64(ctx, 40, 1) in let _2 = depth == 1 ? rf_w64(ctx, 56, 1) : 0 in ctx + ((_np+_1+_2)&0)) :
       (c == 91 || c == 123) ? (let _1 = depth == 1 ? rf_w64(ctx, 56, 1) : 0 in let _2 = rf_w64(ctx, 32, depth + 1) in ctx + ((_np+_1+_2)&0)) :
       (c == 93 || c == 125) ?
         (depth <= 1 ? (let _z = rf_w64(ctx, 24, 1) in ctx + ((_np+_z)&0)) :
                       (let _z = rf_w64(ctx, 32, depth - 1) in ctx + ((_np+_z)&0))) :
       (c == 44 && depth == 1) ? (let _z = rf_w64(ctx, 64, buf_u64(ctx, 64) + 1) in ctx + ((_np+_z)&0)) :
       (depth == 1 && c != 32 && c != 9 && c != 10 && c != 13) ?
         (let _z = rf_w64(ctx, 56, 1) in ctx + ((_np+_z)&0)) :
       ctx + (_np & 0)))));

/// Count elements inside JSON array beginning at pos.
effect(mmap) fn rf_count_arr(buf:int, len:int, pos:int) -> int =
  (pos < 0 || pos >= len || rf_ub(buf, pos) != 91) ? 0 :
  (let ctx = sys_mmap_rw(80) in
   let _0=rf_w64(ctx,0,buf) in let _1=rf_w64(ctx,8,pos) in let _2=rf_w64(ctx,16,len) in
   let _3=rf_w64(ctx,24,0) in let _4=rf_w64(ctx,32,0) in let _5=rf_w64(ctx,40,0) in
   let _6=rf_w64(ctx,48,0) in let _7=rf_w64(ctx,56,0) in let _8=rf_w64(ctx,64,0) in
   let c1 = iterate(rf_count_arr_step, len - pos, ctx + ((_0+_1+_2+_3+_4+_5+_6+_7+_8)&0)) in
   buf_u64(c1, 56) == 0 ? 0 : (buf_u64(c1, 64) + 1));

/// Iteration step formatting decimal digits of integer v.
effect(mmap, write) fn rf_emit_u64_step(ctx:int, _i:int) -> int =
  let v = buf_u64(ctx, 0) in let started = buf_u64(ctx, 8) in
  let div = buf_u64(ctx, 16) in let fd = buf_u64(ctx, 24) in let tmp = buf_u64(ctx, 32) in
  let d = (v / div) % 10 in
  let _0 = rf_w64(ctx, 16, div > 1 ? (div / 10) : 1) in
  (started == 1 || d > 0 || div == 1) ?
    (let _1 = rf_w64(ctx, 8, 1) in let _2 = rf_sb(tmp, 0, 48 + d) in
     let _w = sys_write(fd, tmp, 1) in ctx + ((_0+_1+_2+_w)&0)) :
    ctx + (_0 & 0);

/// Format signed 64-bit integer v as decimal and write to fd.
effect(mmap, write) fn rf_emit_i64(fd:int, v:int) -> int =
  let tmp = sys_mmap_rw(16) in
  let ctx = sys_mmap_rw(64) in
  let neg = v < 0 ? 1 : 0 in
  let av = neg == 1 ? (0 - v) : v in
  let _wm = neg == 1 ? (let _s = rf_sb(tmp, 0, 45) in sys_write(fd, tmp, 1) + (_s & 0)) : 0 in
  let _0=rf_w64(ctx,0,av) in let _1=rf_w64(ctx,8,0) in let _2=rf_w64(ctx,16,1000000000000000000) in
  let _3=rf_w64(ctx,24,fd) in let _4=rf_w64(ctx,32,tmp) in
  let _c = iterate(rf_emit_u64_step, 19, ctx + ((_0+_1+_2+_3+_4)&0)) in
  (_wm + _c) & 0;

// Evaluate parsed buffer against now_sec. Returns 0=OK, 1=FAIL.
/// Evaluate retention JSON schema, expiry TTL, and release count.
effect(mmap, write) fn rf_eval(path:int, buf:int, len:int, now_s:int, emit:int) -> int =
  let mem = sys_mmap_rw(1024) in
  let kb = mem + 0 in
  let sb = mem + 128 in
  let exp_s = mem + 256 in
  let ob = mem + 384 in
  let nl = mem + 512 in
  let _nl = buf_set_byte(nl, 0, 10) in
  let ks = s_k_schema(kb) in
  let sv = rf_find_val(buf, len, kb, ks) in
  let sl = rf_parse_str(buf, len, sv, sb) in
  let ke = s_k_exp(kb) in
  let exp_at = rf_parse_int(buf, len, rf_find_val(buf, len, kb, ke)) in
  let ksy = s_k_sync(kb) in
  let sync_at = rf_parse_int(buf, len, rf_find_val(buf, len, kb, ksy)) in
  let kr = s_k_rel(kb) in
  let rel_cnt = rf_count_arr(buf, len, rf_find_val(buf, len, kb, kr)) in
  let rem = exp_at - now_s in
  let sync_age = now_s - sync_at in
  let _les = s_expected_schema(exp_s) in
  let ok_schema = (sl > 0 && rf_streq(sb, exp_s) == 1) ? 1 : 0 in
  let ok_ttl = (exp_at > 0 && rem >= 3600) ? 1 : 0 in
  let _pr = emit == 0 ? 0 :
    (let _w0 = sys_write(1, ob, s_p_path(ob)) in
     let _w1 = sys_write(1, path, rf_strlen(path, 256)) in
     let _w2 = sys_write(1, ob, s_p_schema(ob)) in
     let _w3 = sys_write(1, sb, sl) in
     let _w4 = sys_write(1, ob, s_p_rel(ob)) in
     let _w5 = rf_emit_i64(1, rel_cnt) in
     let _w6 = sys_write(1, ob, s_p_ttl(ob)) in
     let _w7 = rf_emit_i64(1, rem) in
     let _w8 = sys_write(1, ob, s_p_sync(ob)) in
     let _w9 = rf_emit_i64(1, sync_age) in
     let _wa = sys_write(1, nl, 1) in
     (_w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8+_w9+_wa) & 0) in
  (ok_schema == 1 && ok_ttl == 1) ?
    (0 + ((_nl+_les+_pr)&0)) :
    (1 + ((_nl+_les+_pr)&0));

// Write test JSON: {"schema":"myvpn-release-retention/v1","expires_at":10000,"source_sync_at":9000,"releases":[{"a":[1,2]},{"b":3}]}
/// Synthesize retention test JSON payload with configurable faults.
effect(mmap) fn rf_build_test_json(b:int, exp_d:int, bad_sch:int, nrel:int) -> int =
  let _0=buf_set_byte(b, 0, 123) in
  let _1=s_k_schema(b+1) in
  let _2=buf_set_byte(b, 9, 58) in let _3=buf_set_byte(b, 10, 34) in
  let _4=s_expected_schema(b+11) in
  let _5=bad_sch == 1 ? rf_sb(b, 36, 50) : 0 in
  let _6=buf_set_byte(b, 37, 34) in let _7=buf_set_byte(b, 38, 44) in
  let _8=s_k_exp(b+39) in
  let _9=buf_set_byte(b, 51, 58) in
  // 5 digits for expires_at: 10000 or 13600 or 13599
  let _e0=buf_set_byte(b, 52, 49) in
  let _e1=rf_sb(b,53,exp_d==0?48:51) in
  let _e2=rf_sb(b,54,exp_d==1?54:53) in
  let _e3=rf_sb(b,55,exp_d==2?57:48) in
  let _e4=rf_sb(b,56,exp_d==2?57:48) in
  let _10=buf_set_byte(b, 57, 44) in
  let _11=s_k_sync(b+58) in
  let _12=buf_set_byte(b, 74, 58) in
  let _s0=buf_set_byte(b, 75, 57) in let _s1=buf_set_byte(b, 76, 48) in let _s2=buf_set_byte(b, 77, 48) in let _s3=buf_set_byte(b, 78, 48) in
  let _13=buf_set_byte(b, 79, 44) in
  let _14=s_k_rel(b+80) in
  let _15=buf_set_byte(b, 90, 58) in let _16=buf_set_byte(b, 91, 91) in
  let _r0 = nrel == 0 ?
    (let _c0=rf_sb(b,92,93) in let _c1=rf_sb(b,93,125) in 94 + ((_c0+_c1)&0)) :
    (nrel == 1 ?
      (let _c0=rf_sb(b,92,123) in let _c1=rf_sb(b,93,125) in let _c2=rf_sb(b,94,93) in let _c3=rf_sb(b,95,125) in 96 + ((_c0+_c1+_c2+_c3)&0)) :
      (let _c0 = (buf_set_u64(b, 92, 3184426716770673275) & 0) in let _c1 = 0 in let _c2 = 0 in let _c3 = 0 in
       let _c4 = 0 in let _c5 = 0 in let _c6 = 0 in let _c7 = 0 in
       let _c8 = (buf_set_u64(b, 100, 9033514395555945778) & 0) in let _c9 = 0 in let _ca = 0 in let _cb = 0 in
       let _cc = 0 in let _cd = 0 in let _ce = 0 in let _cf = 0 in
       108 + ((_c0+_c1+_c2+_c3+_c4+_c5+_c6+_c7+_c8+_c9+_ca+_cb+_cc+_cd+_ce+_cf)&0)));
  _r0 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_e0+_e1+_e2+_e3+_e4+_10+_11+_12+_s0+_s1+_s2+_s3+_13+_14+_15+_16)&0);

/// Run built-in retention freshness parser and TTL self-tests.
effect(mmap, write) fn rf_selftest() -> int =
  let mem = sys_mmap_rw(2048) in
  let b = mem + 0 in let ob = mem + 512 in let p = mem + 768 in
  let _p = buf_set_byte(p, 0, 116) in let _pz = buf_set_byte(p, 1, 0) in
  let l1 = rf_build_test_json(b, 1, 0, 2) in // expires=13600, now=10000 -> rem=3600 PASS
  let t1 = rf_eval(p, b, l1, 10000, 0) == 0 ? 1 : 0 in
  let l2 = rf_build_test_json(b, 2, 0, 2) in // expires=13599, now=10000 -> rem=3599 FAIL
  let t2 = rf_eval(p, b, l2, 10000, 0) == 1 ? 1 : 0 in
  let l3 = rf_build_test_json(b, 1, 1, 2) in // bad schema v2 FAIL
  let t3 = rf_eval(p, b, l3, 10000, 0) == 1 ? 1 : 0 in
  let l4 = rf_build_test_json(b, 0, 0, 0) in // releases=0
  let kb = mem + 1024 in let kr = s_k_rel(kb) in
  let t4 = rf_count_arr(b, l4, rf_find_val(b, l4, kb, kr)) == 0 ? 1 : 0 in
  let l5 = rf_build_test_json(b, 0, 0, 1) in // releases=1
  let t5 = rf_count_arr(b, l5, rf_find_val(b, l5, kb, kr)) == 1 ? 1 : 0 in
  let l6 = rf_build_test_json(b, 1, 0, 2) in // releases=2 with nested comma inside [1,2]
  let t6 = rf_count_arr(b, l6, rf_find_val(b, l6, kb, kr)) == 2 ? 1 : 0 in
  let t7 = fw_retention_freshness_salt() == 134822 ? 1 : 0 in
  let t8 = rf_parse_int(b, l6, rf_find_val(b, l6, kb, s_k_exp(kb))) == 13600 ? 1 : 0 in
  let l9 = rf_build_esc_json(b) in
  let t9 = rf_parse_int(b, l9, rf_find_val(b, l9, kb, s_k_exp(kb))) == 777 ? 1 : 0 in
  let l10 = rf_build_nest_json(b) in
  let t10 = rf_parse_int(b, l10, rf_find_val(b, l10, kb, s_k_exp(kb))) == 1234 ? 1 : 0 in
  let sum = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + ((_p+_pz)&0) in
  sum == 10 ?
    (let _w = sys_write(1, ob, s_st_ok(ob)) in 0 + (_w & 0)) :
    (let _w = sys_write(2, ob, s_st_fail(ob)) in 1 + (_w & 0));

/// Read retention JSON file at path and evaluate freshness.
effect(openat, fstat, read, write, close, clock_gettime, mmap) fn rf_run_file(path:int) -> int =
  let fd = rf_open_ro_nf(path) in
  fd < 0 ? 2 :
  (let st = sys_mmap_rw(256) in
   let sr = rf_fstat(fd, st) in
   sr != 0 ? (let _c = rf_close(fd) in 2 + (_c & 0)) :
   (let mode = rf_u32(st, 24) in
    let sz = buf_u64(st, 48) in
    ((mode & 61440) != 32768 || sz < 2 || sz > 1048576) ?
      (let _c = rf_close(fd) in 2 + (_c & 0)) :
      (let buf = sys_mmap_rw(sz + 64) in
       let nr = rf_read(fd, buf, sz) in
       let _c = rf_close(fd) in
       nr != sz ? (2 + (_c & 0)) :
       (let ts = sys_mmap_rw(32) in
        let tr = rf_clock_rt(ts) in
        tr != 0 ? (2 + ((_c + tr) & 0)) :
        rf_eval(path, buf, nr, buf_u64(ts, 0), 1) + ((_c + tr) & 0)))));

/// Parse CLI arguments and dispatch selftest or file check.
effect(openat, fstat, read, write, close, clock_gettime, mmap) fn rf_main() -> int =
  let mem = sys_mmap_rw(256) in
  let argc = cli_argc() in
  argc == 1 ?
    (let _l = s_default_path(mem) in rf_run_file(mem) + (_l & 0)) :
  (let _lst = s_selftest(mem) in
   (argc == 2 && rf_streq(cli_argv_ptr(1), mem) == 1) ?
     rf_selftest() + (_lst & 0) :
     (argc == 2 ? rf_run_file(cli_argv_ptr(1)) + (_lst & 0) : 2));

/// Entry point delegating execution to rf_main.
fn main() -> int = rf_main();
