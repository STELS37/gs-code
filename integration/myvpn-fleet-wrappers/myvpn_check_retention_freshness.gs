// MYVPN-FLEET-BRIDGE-AND-WRAPPER-ZERO-LIBC-CUTOVER (salts=134821..134840)
// Pure-GS zero-libc replacement for de2:/usr/local/sbin/myvpn-check-retention-freshness.py
// Called as ExecStartPost of myvpn-release-retention-publish.service.
// Opens JSON with O_RDONLY|O_NOFOLLOW (131072), checks S_ISREG, reads clock_gettime(CLOCK_REALTIME),
// parses schema, expires_at, source_sync_at, and top-level releases[] count.
// Exit: 0=OK (schema==myvpn-release-retention/v1 && ttl_rem_s>=3600), 1=policy/json fail, 2=io/arg/symlink error.

fn fw_retention_freshness_salt() -> int = 134822;

effect(openat)        fn rf_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(fstat)         fn rf_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read)          fn rf_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write)         fn rf_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close)         fn rf_close(fd:int) -> int = sys_close(fd);
effect(clock_gettime) fn rf_clock_rt(ts:int) -> int = sys_clock_gettime(0, ts);
effect(mmap)          fn rf_mmap_rw(n:int) -> int = sys_mmap_rw(n);

effect(mmap) fn rf_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
effect(mmap) fn rf_sb(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
effect(mmap) fn rf_r64(p:int, o:int) -> int = buf_u64(p, o);
effect(mmap) fn rf_w64(p:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(p, o + 0, v & 255) in
  let _1 = buf_set_byte(p, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(p, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(p, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap) fn rf_u32(p:int, o:int) -> int =
  rf_ub(p, o) | (rf_ub(p, o + 1) << 8) | (rf_ub(p, o + 2) << 16) | (rf_ub(p, o + 3) << 24);

effect(mmap) fn rf_strlen_step(ctx:int, i:int) -> int =
  rf_r64(ctx, 8) != 0 ? ctx :
  (rf_ub(rf_r64(ctx, 0), i) == 0 ?
     (let _1 = rf_w64(ctx, 8, 1) in let _2 = rf_w64(ctx, 16, i) in ctx + ((_1 + _2) & 0)) : ctx);

effect(mmap) fn rf_strlen(p:int, maxn:int) -> int =
  let ctx = rf_mmap_rw(32) in
  let _0 = rf_w64(ctx, 0, p) in let _1 = rf_w64(ctx, 8, 0) in let _2 = rf_w64(ctx, 16, maxn) in
  let c1 = iterate(rf_strlen_step, maxn, ctx + ((_0 + _1 + _2) & 0)) in
  rf_r64(c1, 16);

effect(mmap) fn rf_streq_step(ctx:int, i:int) -> int =
  rf_r64(ctx, 16) != 1 ? ctx :
  (let ca = rf_ub(rf_r64(ctx, 0), i) in
   let cb = rf_ub(rf_r64(ctx, 8), i) in
   ca != cb ? (let _z = rf_w64(ctx, 16, 0) in ctx + (_z & 0)) :
   ca == 0 ? (let _z = rf_w64(ctx, 16, 2) in ctx + (_z & 0)) : ctx);

effect(mmap) fn rf_streq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let ctx = rf_mmap_rw(32) in
   let _0 = rf_w64(ctx, 0, a) in let _1 = rf_w64(ctx, 8, b) in let _2 = rf_w64(ctx, 16, 1) in
   let c1 = iterate(rf_streq_step, 128, ctx + ((_0 + _1 + _2) & 0)) in
   let r = rf_r64(c1, 16) in
   (r == 2 || r == 1) ? 1 : 0);

// String builders
effect(mmap) fn s_default_path(b:int) -> int =
  // "/var/www/html/vpn/release-retention.json" (40 bytes + NUL)
  let _0=rf_sb(b,0,47) in let _1=rf_sb(b,1,118) in let _2=rf_sb(b,2,97) in let _3=rf_sb(b,3,114) in
  let _4=rf_sb(b,4,47) in let _5=rf_sb(b,5,119) in let _6=rf_sb(b,6,119) in let _7=rf_sb(b,7,119) in
  let _8=rf_sb(b,8,47) in let _9=rf_sb(b,9,104) in let _10=rf_sb(b,10,116) in let _11=rf_sb(b,11,109) in
  let _12=rf_sb(b,12,108) in let _13=rf_sb(b,13,47) in let _14=rf_sb(b,14,118) in let _15=rf_sb(b,15,112) in
  let _16=rf_sb(b,16,110) in let _17=rf_sb(b,17,47) in let _18=rf_sb(b,18,114) in let _19=rf_sb(b,19,101) in
  let _20=rf_sb(b,20,108) in let _21=rf_sb(b,21,101) in let _22=rf_sb(b,22,97) in let _23=rf_sb(b,23,115) in
  let _24=rf_sb(b,24,101) in let _25=rf_sb(b,25,45) in let _26=rf_sb(b,26,114) in let _27=rf_sb(b,27,101) in
  let _28=rf_sb(b,28,116) in let _29=rf_sb(b,29,101) in let _30=rf_sb(b,30,110) in let _31=rf_sb(b,31,116) in
  let _32=rf_sb(b,32,105) in let _33=rf_sb(b,33,111) in let _34=rf_sb(b,34,110) in let _35=rf_sb(b,35,46) in
  let _36=rf_sb(b,36,106) in let _37=rf_sb(b,37,115) in let _38=rf_sb(b,38,111) in let _39=rf_sb(b,39,110) in
  let _40=rf_sb(b,40,0) in
  40 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_27+_28+_29+_30+_31+_32+_33+_34+_35+_36+_37+_38+_39+_40)&0);

effect(mmap) fn s_expected_schema(b:int) -> int =
  // "myvpn-release-retention/v1" (26 bytes + NUL)
  let _0=rf_sb(b,0,109) in let _1=rf_sb(b,1,121) in let _2=rf_sb(b,2,118) in let _3=rf_sb(b,3,112) in
  let _4=rf_sb(b,4,110) in let _5=rf_sb(b,5,45) in let _6=rf_sb(b,6,114) in let _7=rf_sb(b,7,101) in
  let _8=rf_sb(b,8,108) in let _9=rf_sb(b,9,101) in let _10=rf_sb(b,10,97) in let _11=rf_sb(b,11,115) in
  let _12=rf_sb(b,12,101) in let _13=rf_sb(b,13,45) in let _14=rf_sb(b,14,114) in let _15=rf_sb(b,15,101) in
  let _16=rf_sb(b,16,116) in let _17=rf_sb(b,17,101) in let _18=rf_sb(b,18,110) in let _19=rf_sb(b,19,116) in
  let _20=rf_sb(b,20,105) in let _21=rf_sb(b,21,111) in let _22=rf_sb(b,22,110) in let _23=rf_sb(b,23,47) in
  let _24=rf_sb(b,24,118) in let _25=rf_sb(b,25,49) in let _26=rf_sb(b,26,0) in
  26 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26)&0);

effect(mmap) fn s_selftest(b:int) -> int =
  let _0=rf_sb(b,0,45) in let _1=rf_sb(b,1,45) in let _2=rf_sb(b,2,115) in let _3=rf_sb(b,3,101) in
  let _4=rf_sb(b,4,108) in let _5=rf_sb(b,5,102) in let _6=rf_sb(b,6,116) in let _7=rf_sb(b,7,101) in
  let _8=rf_sb(b,8,115) in let _9=rf_sb(b,9,116) in let _10=rf_sb(b,10,0) in
  10 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10)&0);

effect(mmap) fn s_k_schema(b:int) -> int =
  let _0=rf_sb(b,0,34) in let _1=rf_sb(b,1,115) in let _2=rf_sb(b,2,99) in let _3=rf_sb(b,3,104) in
  let _4=rf_sb(b,4,101) in let _5=rf_sb(b,5,109) in let _6=rf_sb(b,6,97) in let _7=rf_sb(b,7,34) in
  8 + ((_0+_1+_2+_3+_4+_5+_6+_7)&0);

effect(mmap) fn s_k_exp(b:int) -> int =
  let _0=rf_sb(b,0,34) in let _1=rf_sb(b,1,101) in let _2=rf_sb(b,2,120) in let _3=rf_sb(b,3,112) in
  let _4=rf_sb(b,4,105) in let _5=rf_sb(b,5,114) in let _6=rf_sb(b,6,101) in let _7=rf_sb(b,7,115) in
  let _8=rf_sb(b,8,95) in let _9=rf_sb(b,9,97) in let _10=rf_sb(b,10,116) in let _11=rf_sb(b,11,34) in
  12 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11)&0);

effect(mmap) fn s_k_sync(b:int) -> int =
  let _0=rf_sb(b,0,34) in let _1=rf_sb(b,1,115) in let _2=rf_sb(b,2,111) in let _3=rf_sb(b,3,117) in
  let _4=rf_sb(b,4,114) in let _5=rf_sb(b,5,99) in let _6=rf_sb(b,6,101) in let _7=rf_sb(b,7,95) in
  let _8=rf_sb(b,8,115) in let _9=rf_sb(b,9,121) in let _10=rf_sb(b,10,110) in let _11=rf_sb(b,11,99) in
  let _12=rf_sb(b,12,95) in let _13=rf_sb(b,13,97) in let _14=rf_sb(b,14,116) in let _15=rf_sb(b,15,34) in
  16 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15)&0);

effect(mmap) fn s_k_rel(b:int) -> int =
  let _0=rf_sb(b,0,34) in let _1=rf_sb(b,1,114) in let _2=rf_sb(b,2,101) in let _3=rf_sb(b,3,108) in
  let _4=rf_sb(b,4,101) in let _5=rf_sb(b,5,97) in let _6=rf_sb(b,6,115) in let _7=rf_sb(b,7,101) in
  let _8=rf_sb(b,8,115) in let _9=rf_sb(b,9,34) in
  10 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9)&0);

// Output prefixes
effect(mmap) fn s_p_path(b:int) -> int =
  let _0=rf_sb(b,0,112) in let _1=rf_sb(b,1,97) in let _2=rf_sb(b,2,116) in
  let _3=rf_sb(b,3,104) in let _4=rf_sb(b,4,61) in 5+((_0+_1+_2+_3+_4)&0);
effect(mmap) fn s_p_schema(b:int) -> int =
  let _0=rf_sb(b,0,32) in let _1=rf_sb(b,1,115) in let _2=rf_sb(b,2,99) in let _3=rf_sb(b,3,104) in
  let _4=rf_sb(b,4,101) in let _5=rf_sb(b,5,109) in let _6=rf_sb(b,6,97) in let _7=rf_sb(b,7,61) in
  8+((_0+_1+_2+_3+_4+_5+_6+_7)&0);
effect(mmap) fn s_p_rel(b:int) -> int =
  let _0=rf_sb(b,0,32) in let _1=rf_sb(b,1,114) in let _2=rf_sb(b,2,101) in let _3=rf_sb(b,3,108) in
  let _4=rf_sb(b,4,101) in let _5=rf_sb(b,5,97) in let _6=rf_sb(b,6,115) in let _7=rf_sb(b,7,101) in
  let _8=rf_sb(b,8,115) in let _9=rf_sb(b,9,61) in 10+((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9)&0);
effect(mmap) fn s_p_ttl(b:int) -> int =
  let _0=rf_sb(b,0,32) in let _1=rf_sb(b,1,116) in let _2=rf_sb(b,2,116) in let _3=rf_sb(b,3,108) in
  let _4=rf_sb(b,4,95) in let _5=rf_sb(b,5,114) in let _6=rf_sb(b,6,101) in let _7=rf_sb(b,7,109) in
  let _8=rf_sb(b,8,95) in let _9=rf_sb(b,9,115) in let _10=rf_sb(b,10,61) in
  11+((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10)&0);
effect(mmap) fn s_p_sync(b:int) -> int =
  let _0=rf_sb(b,0,32) in let _1=rf_sb(b,1,115) in let _2=rf_sb(b,2,121) in let _3=rf_sb(b,3,110) in
  let _4=rf_sb(b,4,99) in let _5=rf_sb(b,5,95) in let _6=rf_sb(b,6,97) in let _7=rf_sb(b,7,103) in
  let _8=rf_sb(b,8,101) in let _9=rf_sb(b,9,95) in let _10=rf_sb(b,10,115) in let _11=rf_sb(b,11,61) in
  12+((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11)&0);
effect(mmap) fn s_st_ok(b:int) -> int =
  // "MYVPN_RETENTION_FRESHNESS_SELFTEST=PASS 8/8\n" (44 bytes)
  let _0=rf_sb(b,0,77) in let _1=rf_sb(b,1,89) in let _2=rf_sb(b,2,86) in let _3=rf_sb(b,3,80) in
  let _4=rf_sb(b,4,78) in let _5=rf_sb(b,5,95) in let _6=rf_sb(b,6,82) in let _7=rf_sb(b,7,69) in
  let _8=rf_sb(b,8,84) in let _9=rf_sb(b,9,69) in let _10=rf_sb(b,10,78) in let _11=rf_sb(b,11,84) in
  let _12=rf_sb(b,12,73) in let _13=rf_sb(b,13,79) in let _14=rf_sb(b,14,78) in let _15=rf_sb(b,15,95) in
  let _16=rf_sb(b,16,70) in let _17=rf_sb(b,17,82) in let _18=rf_sb(b,18,69) in let _19=rf_sb(b,19,83) in
  let _20=rf_sb(b,20,72) in let _21=rf_sb(b,21,78) in let _22=rf_sb(b,22,69) in let _23=rf_sb(b,23,83) in
  let _24=rf_sb(b,24,83) in let _25=rf_sb(b,25,95) in let _26=rf_sb(b,26,83) in let _27=rf_sb(b,27,69) in
  let _28=rf_sb(b,28,76) in let _29=rf_sb(b,29,70) in let _30=rf_sb(b,30,84) in let _31=rf_sb(b,31,69) in
  let _32=rf_sb(b,32,83) in let _33=rf_sb(b,33,84) in let _34=rf_sb(b,34,61) in let _35=rf_sb(b,35,80) in
  let _36=rf_sb(b,36,65) in let _37=rf_sb(b,37,83) in let _38=rf_sb(b,38,83) in let _39=rf_sb(b,39,32) in
  let _40=rf_sb(b,40,56) in let _41=rf_sb(b,41,47) in let _42=rf_sb(b,42,56) in let _43=rf_sb(b,43,10) in
  44 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_27+_28+_29+_30+_31+_32+_33+_34+_35+_36+_37+_38+_39+_40+_41+_42+_43)&0);
effect(mmap) fn s_st_fail(b:int) -> int =
  // "MYVPN_RETENTION_FRESHNESS_SELFTEST=FAIL\n" (40 bytes)
  let _0=rf_sb(b,0,77) in let _1=rf_sb(b,1,89) in let _2=rf_sb(b,2,86) in let _3=rf_sb(b,3,80) in
  let _4=rf_sb(b,4,78) in let _5=rf_sb(b,5,95) in let _6=rf_sb(b,6,82) in let _7=rf_sb(b,7,69) in
  let _8=rf_sb(b,8,84) in let _9=rf_sb(b,9,69) in let _10=rf_sb(b,10,78) in let _11=rf_sb(b,11,84) in
  let _12=rf_sb(b,12,73) in let _13=rf_sb(b,13,79) in let _14=rf_sb(b,14,78) in let _15=rf_sb(b,15,95) in
  let _16=rf_sb(b,16,70) in let _17=rf_sb(b,17,82) in let _18=rf_sb(b,18,69) in let _19=rf_sb(b,19,83) in
  let _20=rf_sb(b,20,72) in let _21=rf_sb(b,21,78) in let _22=rf_sb(b,22,69) in let _23=rf_sb(b,23,83) in
  let _24=rf_sb(b,24,83) in let _25=rf_sb(b,25,95) in let _26=rf_sb(b,26,83) in let _27=rf_sb(b,27,69) in
  let _28=rf_sb(b,28,76) in let _29=rf_sb(b,29,70) in let _30=rf_sb(b,30,84) in let _31=rf_sb(b,31,69) in
  let _32=rf_sb(b,32,83) in let _33=rf_sb(b,33,84) in let _34=rf_sb(b,34,61) in let _35=rf_sb(b,35,70) in
  let _36=rf_sb(b,36,65) in let _37=rf_sb(b,37,73) in let _38=rf_sb(b,38,76) in let _39=rf_sb(b,39,10) in
  40 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_27+_28+_29+_30+_31+_32+_33+_34+_35+_36+_37+_38+_39)&0);

// JSON search helpers (match key at top-level or anywhere with exact key token + ':')
effect(mmap) fn rf_match_at_step(ctx:int, i:int) -> int =
  rf_r64(ctx, 24) == 0 ? ctx :
  (let buf = rf_r64(ctx, 0) in let pos = rf_r64(ctx, 8) in let key = rf_r64(ctx, 16) in
   rf_ub(buf, pos + i) == rf_ub(key, i) ? ctx : (let _z = rf_w64(ctx, 24, 0) in ctx + (_z & 0)));

effect(mmap) fn rf_match_at(buf:int, pos:int, key:int, klen:int) -> int =
  let ctx = rf_mmap_rw(32) in
  let _0 = rf_w64(ctx, 0, buf) in let _1 = rf_w64(ctx, 8, pos) in
  let _2 = rf_w64(ctx, 16, key) in let _3 = rf_w64(ctx, 24, 1) in
  let c1 = iterate(rf_match_at_step, klen, ctx + ((_0+_1+_2+_3)&0)) in
  rf_r64(c1, 24);

// Find key at brace/bracket depth == 1, returning index right after ':' (or -1)
// ctx: 0=buf, 8=len, 16=key, 24=klen, 32=depth, 40=in_str, 48=esc, 56=found_pos
effect(mmap) fn rf_find_key_step(ctx:int, i:int) -> int =
  rf_r64(ctx, 56) >= 0 ? ctx :
  (let buf = rf_r64(ctx, 0) in
   let len = rf_r64(ctx, 8) in
   let klen = rf_r64(ctx, 24) in
   let depth = rf_r64(ctx, 32) in
   let in_str = rf_r64(ctx, 40) in
   let esc = rf_r64(ctx, 48) in
   let c = rf_ub(buf, i) in
   esc == 1 ? (let _z = rf_w64(ctx, 48, 0) in ctx + (_z & 0)) :
   (in_str == 1 ?
     (c == 92 ? (let _z = rf_w64(ctx, 48, 1) in ctx + (_z & 0)) :
      c == 34 ? (let _z = rf_w64(ctx, 40, 0) in ctx + (_z & 0)) : ctx) :
     (c == 34 ?
       ((depth == 1 && i + klen < len && rf_match_at(buf, i, rf_r64(ctx, 16), klen) == 1) ?
          (let _z = rf_w64(ctx, 56, i + klen) in ctx + (_z & 0)) :
          (let _z = rf_w64(ctx, 40, 1) in ctx + (_z & 0))) :
      (c == 123 || c == 91) ? (let _z = rf_w64(ctx, 32, depth + 1) in ctx + (_z & 0)) :
      (c == 125 || c == 93) ? (let _z = rf_w64(ctx, 32, depth > 0 ? depth - 1 : 0) in ctx + (_z & 0)) :
      ctx)));

effect(mmap) fn rf_skip_ws_colon_step(ctx:int, _i:int) -> int =
  let p = rf_r64(ctx, 8) in
  let len = rf_r64(ctx, 16) in
  (rf_r64(ctx, 24) != 0 || p >= len) ? ctx :
  (let c = rf_ub(rf_r64(ctx, 0), p) in
   (c == 32 || c == 9 || c == 10 || c == 13 || c == 58) ?
     (let _z = rf_w64(ctx, 8, p + 1) in ctx + (_z & 0)) :
     (let _z = rf_w64(ctx, 24, 1) in ctx + (_z & 0)));

effect(mmap) fn rf_find_val(buf:int, len:int, key:int, klen:int) -> int =
  let ctx = rf_mmap_rw(64) in
  let _0=rf_w64(ctx,0,buf) in let _1=rf_w64(ctx,8,len) in let _2=rf_w64(ctx,16,key) in
  let _3=rf_w64(ctx,24,klen) in let _4=rf_w64(ctx,32,0) in let _5=rf_w64(ctx,40,0) in
  let _6=rf_w64(ctx,48,0) in let _7=rf_w64(ctx,56,0-1) in
  let c1 = iterate(rf_find_key_step, len, ctx + ((_0+_1+_2+_3+_4+_5+_6+_7)&0)) in
  let fp = rf_r64(c1, 56) in
  fp < 0 ? (0 - 1) :
  (let wctx = rf_mmap_rw(32) in
   let _a=rf_w64(wctx,0,buf) in let _b=rf_w64(wctx,8,fp) in
   let _c=rf_w64(wctx,16,len) in let _d=rf_w64(wctx,24,0) in
   let c2 = iterate(rf_skip_ws_colon_step, 32, wctx + ((_a+_b+_c+_d)&0)) in
   rf_r64(c2, 8));

// Parse non-negative integer prefix at buf+pos
effect(mmap) fn rf_parse_int_step(ctx:int, _i:int) -> int =
  rf_r64(ctx, 24) != 0 ? ctx :
  (let p = rf_r64(ctx, 8) in
   let len = rf_r64(ctx, 16) in
   p >= len ? (let _z = rf_w64(ctx, 24, 1) in ctx + (_z & 0)) :
   (let c = rf_ub(rf_r64(ctx, 0), p) in
    (c >= 48 && c <= 57) ?
      (let v = rf_r64(ctx, 32) in
       let _1 = rf_w64(ctx, 32, v * 10 + (c - 48)) in
       let _2 = rf_w64(ctx, 8, p + 1) in
       let _3 = rf_w64(ctx, 40, 1) in
       ctx + ((_1+_2+_3)&0)) :
      (let _z = rf_w64(ctx, 24, 1) in ctx + (_z & 0))));

effect(mmap) fn rf_parse_int(buf:int, len:int, pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let ctx = rf_mmap_rw(64) in
   let _0=rf_w64(ctx,0,buf) in let _1=rf_w64(ctx,8,pos) in let _2=rf_w64(ctx,16,len) in
   let _3=rf_w64(ctx,24,0) in let _4=rf_w64(ctx,32,0) in let _5=rf_w64(ctx,40,0) in
   let c1 = iterate(rf_parse_int_step, 32, ctx + ((_0+_1+_2+_3+_4+_5)&0)) in
   rf_r64(c1, 40) == 1 ? rf_r64(c1, 32) : (0 - 1));

// Extract JSON string starting at '"' into out (max 63 chars)
effect(mmap) fn rf_parse_str_step(ctx:int, i:int) -> int =
  rf_r64(ctx, 24) != 0 ? ctx :
  (let p = rf_r64(ctx, 8) + 1 + i in
   let len = rf_r64(ctx, 16) in
   let out = rf_r64(ctx, 32) in
   p >= len ? (let _z = rf_w64(ctx, 24, 1) in ctx + (_z & 0)) :
   (let c = rf_ub(rf_r64(ctx, 0), p) in
    c == 34 ?
      (let _1 = rf_sb(out, i, 0) in let _2 = rf_w64(ctx, 24, 1) in
       let _3 = rf_w64(ctx, 40, i) in ctx + ((_1+_2+_3)&0)) :
      (let _1 = rf_sb(out, i, c) in let _2 = rf_w64(ctx, 40, i + 1) in
       ctx + ((_1+_2)&0))));

effect(mmap) fn rf_parse_str(buf:int, len:int, pos:int, out:int) -> int =
  (pos < 0 || pos >= len || rf_ub(buf, pos) != 34) ? 0 :
  (let ctx = rf_mmap_rw(64) in
   let _0=rf_w64(ctx,0,buf) in let _1=rf_w64(ctx,8,pos) in let _2=rf_w64(ctx,16,len) in
   let _3=rf_w64(ctx,24,0) in let _4=rf_w64(ctx,32,out) in let _5=rf_w64(ctx,40,0) in
   let c1 = iterate(rf_parse_str_step, 63, ctx + ((_0+_1+_2+_3+_4+_5)&0)) in
   let sl = rf_r64(c1, 40) in
   let _z = rf_sb(out, sl, 0) in
   sl + (_z & 0));

// Count elements in JSON array starting at '['
// ctx: 0=buf, 8=pos, 16=len, 24=done, 32=depth, 40=in_str, 48=esc, 56=has_elem, 64=commas
effect(mmap) fn rf_count_arr_step(ctx:int, _i:int) -> int =
  rf_r64(ctx, 24) != 0 ? ctx :
  (let p = rf_r64(ctx, 8) in
   let len = rf_r64(ctx, 16) in
   p >= len ? (let _z = rf_w64(ctx, 24, 1) in ctx + (_z & 0)) :
   (let _np = rf_w64(ctx, 8, p + 1) in
    let c = rf_ub(rf_r64(ctx, 0), p) in
    let depth = rf_r64(ctx, 32) in
    let in_str = rf_r64(ctx, 40) in
    let esc = rf_r64(ctx, 48) in
    esc == 1 ? (let _z = rf_w64(ctx, 48, 0) in ctx + ((_np+_z)&0)) :
    (in_str == 1 ?
      (c == 92 ? (let _z = rf_w64(ctx, 48, 1) in ctx + ((_np+_z)&0)) :
       c == 34 ? (let _z = rf_w64(ctx, 40, 0) in ctx + ((_np+_z)&0)) : ctx + (_np & 0)) :
      (c == 34 ? (let _1 = rf_w64(ctx, 40, 1) in let _2 = depth == 1 ? rf_w64(ctx, 56, 1) : 0 in ctx + ((_np+_1+_2)&0)) :
       (c == 91 || c == 123) ? (let _1 = depth == 1 ? rf_w64(ctx, 56, 1) : 0 in let _2 = rf_w64(ctx, 32, depth + 1) in ctx + ((_np+_1+_2)&0)) :
       (c == 93 || c == 125) ?
         (depth <= 1 ? (let _z = rf_w64(ctx, 24, 1) in ctx + ((_np+_z)&0)) :
                       (let _z = rf_w64(ctx, 32, depth - 1) in ctx + ((_np+_z)&0))) :
       (c == 44 && depth == 1) ? (let _z = rf_w64(ctx, 64, rf_r64(ctx, 64) + 1) in ctx + ((_np+_z)&0)) :
       (depth == 1 && c != 32 && c != 9 && c != 10 && c != 13) ?
         (let _z = rf_w64(ctx, 56, 1) in ctx + ((_np+_z)&0)) :
       ctx + (_np & 0)))));

effect(mmap) fn rf_count_arr(buf:int, len:int, pos:int) -> int =
  (pos < 0 || pos >= len || rf_ub(buf, pos) != 91) ? 0 :
  (let ctx = rf_mmap_rw(80) in
   let _0=rf_w64(ctx,0,buf) in let _1=rf_w64(ctx,8,pos) in let _2=rf_w64(ctx,16,len) in
   let _3=rf_w64(ctx,24,0) in let _4=rf_w64(ctx,32,0) in let _5=rf_w64(ctx,40,0) in
   let _6=rf_w64(ctx,48,0) in let _7=rf_w64(ctx,56,0) in let _8=rf_w64(ctx,64,0) in
   let c1 = iterate(rf_count_arr_step, len - pos, ctx + ((_0+_1+_2+_3+_4+_5+_6+_7+_8)&0)) in
   rf_r64(c1, 56) == 0 ? 0 : (rf_r64(c1, 64) + 1));

effect(mmap, write) fn rf_emit_u64_step(ctx:int, _i:int) -> int =
  let v = rf_r64(ctx, 0) in let started = rf_r64(ctx, 8) in
  let div = rf_r64(ctx, 16) in let fd = rf_r64(ctx, 24) in let tmp = rf_r64(ctx, 32) in
  let d = (v / div) % 10 in
  let _0 = rf_w64(ctx, 16, div > 1 ? (div / 10) : 1) in
  (started == 1 || d > 0 || div == 1) ?
    (let _1 = rf_w64(ctx, 8, 1) in let _2 = rf_sb(tmp, 0, 48 + d) in
     let _w = rf_write(fd, tmp, 1) in ctx + ((_0+_1+_2+_w)&0)) :
    ctx + (_0 & 0);

effect(mmap, write) fn rf_emit_i64(fd:int, v:int) -> int =
  let tmp = rf_mmap_rw(16) in
  let ctx = rf_mmap_rw(64) in
  let neg = v < 0 ? 1 : 0 in
  let av = neg == 1 ? (0 - v) : v in
  let _wm = neg == 1 ? (let _s = rf_sb(tmp, 0, 45) in rf_write(fd, tmp, 1) + (_s & 0)) : 0 in
  let _0=rf_w64(ctx,0,av) in let _1=rf_w64(ctx,8,0) in let _2=rf_w64(ctx,16,1000000000000000000) in
  let _3=rf_w64(ctx,24,fd) in let _4=rf_w64(ctx,32,tmp) in
  let _c = iterate(rf_emit_u64_step, 19, ctx + ((_0+_1+_2+_3+_4)&0)) in
  (_wm + _c) & 0;

// Evaluate parsed buffer against now_sec. Returns 0=OK, 1=FAIL.
effect(mmap, write) fn rf_eval(path:int, buf:int, len:int, now_s:int, emit:int) -> int =
  let mem = rf_mmap_rw(1024) in
  let kb = mem + 0 in
  let sb = mem + 128 in
  let exp_s = mem + 256 in
  let ob = mem + 384 in
  let nl = mem + 512 in
  let _nl = rf_sb(nl, 0, 10) in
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
    (let _w0 = rf_write(1, ob, s_p_path(ob)) in
     let _w1 = rf_write(1, path, rf_strlen(path, 256)) in
     let _w2 = rf_write(1, ob, s_p_schema(ob)) in
     let _w3 = rf_write(1, sb, sl) in
     let _w4 = rf_write(1, ob, s_p_rel(ob)) in
     let _w5 = rf_emit_i64(1, rel_cnt) in
     let _w6 = rf_write(1, ob, s_p_ttl(ob)) in
     let _w7 = rf_emit_i64(1, rem) in
     let _w8 = rf_write(1, ob, s_p_sync(ob)) in
     let _w9 = rf_emit_i64(1, sync_age) in
     let _wa = rf_write(1, nl, 1) in
     (_w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8+_w9+_wa) & 0) in
  (ok_schema == 1 && ok_ttl == 1) ?
    (0 + ((_nl+_les+_pr)&0)) :
    (1 + ((_nl+_les+_pr)&0));

// Write test JSON: {"schema":"myvpn-release-retention/v1","expires_at":10000,"source_sync_at":9000,"releases":[{"a":[1,2]},{"b":3}]}
effect(mmap) fn rf_build_test_json(b:int, exp_d:int, bad_sch:int, nrel:int) -> int =
  let _0=rf_sb(b,0,123) in
  let _1=s_k_schema(b+1) in
  let _2=rf_sb(b,9,58) in let _3=rf_sb(b,10,34) in
  let _4=s_expected_schema(b+11) in
  let _5=bad_sch == 1 ? rf_sb(b, 36, 50) : 0 in
  let _6=rf_sb(b,37,34) in let _7=rf_sb(b,38,44) in
  let _8=s_k_exp(b+39) in
  let _9=rf_sb(b,51,58) in
  // 5 digits for expires_at: 10000 or 13600 or 13599
  let _e0=rf_sb(b,52,49) in
  let _e1=rf_sb(b,53,exp_d==0?48:51) in
  let _e2=rf_sb(b,54,exp_d==1?54:53) in
  let _e3=rf_sb(b,55,exp_d==2?57:48) in
  let _e4=rf_sb(b,56,exp_d==2?57:48) in
  let _10=rf_sb(b,57,44) in
  let _11=s_k_sync(b+58) in
  let _12=rf_sb(b,74,58) in
  let _s0=rf_sb(b,75,57) in let _s1=rf_sb(b,76,48) in let _s2=rf_sb(b,77,48) in let _s3=rf_sb(b,78,48) in
  let _13=rf_sb(b,79,44) in
  let _14=s_k_rel(b+80) in
  let _15=rf_sb(b,90,58) in let _16=rf_sb(b,91,91) in
  let _r0 = nrel == 0 ?
    (let _c0=rf_sb(b,92,93) in let _c1=rf_sb(b,93,125) in 94 + ((_c0+_c1)&0)) :
    (nrel == 1 ?
      (let _c0=rf_sb(b,92,123) in let _c1=rf_sb(b,93,125) in let _c2=rf_sb(b,94,93) in let _c3=rf_sb(b,95,125) in 96 + ((_c0+_c1+_c2+_c3)&0)) :
      (let _c0=rf_sb(b,92,123) in let _c1=rf_sb(b,93,34) in let _c2=rf_sb(b,94,97) in let _c3=rf_sb(b,95,34) in
       let _c4=rf_sb(b,96,58) in let _c5=rf_sb(b,97,91) in let _c6=rf_sb(b,98,49) in let _c7=rf_sb(b,99,44) in
       let _c8=rf_sb(b,100,50) in let _c9=rf_sb(b,101,93) in let _ca=rf_sb(b,102,125) in let _cb=rf_sb(b,103,44) in
       let _cc=rf_sb(b,104,123) in let _cd=rf_sb(b,105,125) in let _ce=rf_sb(b,106,93) in let _cf=rf_sb(b,107,125) in
       108 + ((_c0+_c1+_c2+_c3+_c4+_c5+_c6+_c7+_c8+_c9+_ca+_cb+_cc+_cd+_ce+_cf)&0)));
  _r0 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_e0+_e1+_e2+_e3+_e4+_10+_11+_12+_s0+_s1+_s2+_s3+_13+_14+_15+_16)&0);

effect(mmap, write) fn rf_selftest() -> int =
  let mem = rf_mmap_rw(2048) in
  let b = mem + 0 in let ob = mem + 512 in let p = mem + 768 in
  let _p = rf_sb(p, 0, 116) in let _pz = rf_sb(p, 1, 0) in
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
  let sum = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + ((_p+_pz)&0) in
  sum == 8 ?
    (let _w = rf_write(1, ob, s_st_ok(ob)) in 0 + (_w & 0)) :
    (let _w = rf_write(2, ob, s_st_fail(ob)) in 1 + (_w & 0));

effect(openat, fstat, read, write, close, clock_gettime, mmap) fn rf_run_file(path:int) -> int =
  let fd = rf_open_ro_nf(path) in
  fd < 0 ? 2 :
  (let st = rf_mmap_rw(256) in
   let sr = rf_fstat(fd, st) in
   sr != 0 ? (let _c = rf_close(fd) in 2 + (_c & 0)) :
   (let mode = rf_u32(st, 24) in
    let sz = rf_r64(st, 48) in
    ((mode & 61440) != 32768 || sz < 2 || sz > 1048576) ?
      (let _c = rf_close(fd) in 2 + (_c & 0)) :
      (let buf = rf_mmap_rw(sz + 64) in
       let nr = rf_read(fd, buf, sz) in
       let _c = rf_close(fd) in
       nr != sz ? (2 + (_c & 0)) :
       (let ts = rf_mmap_rw(32) in
        let tr = rf_clock_rt(ts) in
        tr != 0 ? (2 + ((_c + tr) & 0)) :
        rf_eval(path, buf, nr, rf_r64(ts, 0), 1) + ((_c + tr) & 0)))));

effect(openat, fstat, read, write, close, clock_gettime, mmap) fn rf_main() -> int =
  let mem = rf_mmap_rw(256) in
  let argc = cli_argc() in
  argc == 1 ?
    (let _l = s_default_path(mem) in rf_run_file(mem) + (_l & 0)) :
  (let _lst = s_selftest(mem) in
   (argc == 2 && rf_streq(cli_argv_ptr(1), mem) == 1) ?
     rf_selftest() + (_lst & 0) :
     (argc == 2 ? rf_run_file(cli_argv_ptr(1)) + (_lst & 0) : 2));

fn main() -> int = rf_main();
