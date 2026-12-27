import "std/arena.gs"
import "std/slice.gs"
// std/arena.gs — std/kit Layer 2 core: syscalls, bump allocator, Slice{ptr,len}, StrBuf.
// Pure-GS zero-libc; uses iterate(step_fn, count, init_acc, ctx) where step_fn(acc, i, ctx) -> acc.
// Avoids colliding with shared_sha256_pure.gs helpers (rd_u*_le, s256_*).

// --- Bump allocator (header 32 B: a+0=cap, a+8=cur, a+16=alloc_count, a+24=hwm) ---

// --- Slice{ptr, len} (16 B: s+0=ptr, s+8=len) ---

// --- Memory / string iterate(step_fn, count, acc, ctx) helpers ---

// Parse signed integer at buf+off. scr (32 B): scr+0=acc(u64), scr+8=ok(u32), scr+12=done(u32)

// --- StrBuf (24 B header: sb+0=buf_ptr, sb+8=len, sb+16=cap) ---

// --- write_all_fd ---

// --- Ergonomic ASCII & path builders (zero-libc) ---

// --- Mission 4.1: safe ByteSlice allocation & remaining-capacity helpers ---

// Allocates sz bytes from arena a and writes {ptr, sz} into out_hdr (16 B).
// Returns 0 on OK, 401 on invalid sz/out_hdr, 402 on invalid arena or OOM.




/// W21 a49a0a mem cpy (dst, src, n, tmp) -> int.
fn w21_a49a0a_mem_cpy(dst:int, src:int, n:int, tmp:int) -> int =
  n <= 0 ? 0 :
  let u = bslice_put_u64_le(tmp, 0, src) + bslice_put_u64_le(tmp, 8, dst) in
  iterate(bslice_cpy_step, n + u * 0, 0, tmp);

/// W21 a49a0a mem eq (a, b, n, tmp) -> int.
fn w21_a49a0a_mem_eq(a:int, b:int, n:int, tmp:int) -> int =
  let u = bslice_put_u64_le(tmp, 0, a) + bslice_put_u64_le(tmp, 8, b) in
  iterate(bslice_eq_step, n + u * 0, 1, tmp);

/// W23 gs test cap bpf standalone a49a0a find sub (hay, hlen, ndl, nlen, st) -> int.

/// W21 a49a0a fmt digits step (acc, i, st) -> int.

/// W21 a49a0a rev digits step (acc, i, st) -> int.

effect(fs_rw, mem) fn emit_u64(fd:int, st:int, sz:int) -> int =
  sz == 0 ? (
    let w0 = buf_set_byte(st, 64, 48) in
    let r = sys_write(fd, st + 64, 1 + w0 * 0) in
    0 + r * 0
  ) :
  let u0 = bslice_put_u64_le(st, 16, sz) in
  let cnt = iterate(bslice_fmt_digits_step, 24 + u0 * 0, 0, st) in
  let u1 = bslice_put_u64_le(st, 24, cnt) in
  let u2 = iterate(bslice_rev_digits_step, cnt + u1 * 0, 0, st) in
  let r = sys_write(fd, st + u2 * 0 + 64, cnt) in
  0 + r * 0;

effect(fs_rw, mem) fn emit_cstr(fd:int, s:int) -> int =
  let n = bslice_cstr_len(s, 4096) in
  sys_write(fd, s, n);

/// W21 a49a0a read all fd (fd, dst, cap, st) -> int.

/// W21 a49a0a fail msg (msg, rc) -> int.

/// W21 a49a0a has tok (ctx, tok, tlen) -> int.
fn w21_a49a0a_has_tok(ctx:int, tok:int, tlen:int) -> int =
  bslice_find_sub(bslice_get_u64_le(ctx, 48), bslice_get_u64_le(ctx, 96), tok, tlen, bslice_get_u64_le(ctx, 8) + 64);
/// W21 a49a0a set b (p, off, v) -> int.
fn w21_a49a0a_set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
/// W21 a49a0a init c 0 (p) -> int.
fn w21_a49a0a_init_c_0(p:int) -> int = buf_set_u64(p, 0, 29400045130965551) + buf_set_u64(p, 8, 4415872074128581421) + buf_set_u64(p, 16, 7165064483209180463) + buf_set_u64(p, 24, 4210418573198191713);
/// W21 a49a0a init c 1 (p) -> int.
fn w21_a49a0a_init_c_1(p:int) -> int = buf_set_u64(p, 32, 7165064483209180463) + buf_set_u64(p, 40, 3403153867329727585) + buf_set_u64(p, 48, 7955998463583482741) + buf_set_u64(p, 56, 7593684090309914426);
/// W21 a49a0a init c 2 (p) -> int.
fn w21_a49a0a_init_c_2(p:int) -> int = buf_set_u64(p, 64, 4210418573198178926) + buf_set_u64(p, 72, 8387236326737011247) + buf_set_u64(p, 80, 4418629624148602144) + buf_set_u64(p, 88, 8030604434708001583);
/// W21 a49a0a init c 3 (p) -> int.
fn w21_a49a0a_init_c_3(p:int) -> int = buf_set_u64(p, 96, 8315667409883325802) + buf_set_u64(p, 104, 6278083187217228589) + buf_set_u64(p, 112, 8315667396882083645) + buf_set_u64(p, 120, 3271425747425780525);
/// W21 a49a0a init c 4 (p) -> int.
fn w21_a49a0a_init_c_4(p:int) -> int = buf_set_u64(p, 128, 3251719267895948130) + buf_set_u64(p, 136, 4261064010148898418) + buf_set_u64(p, 144, 3251724727943392544) + buf_set_u64(p, 152, 8462315751144038512);
/// W21 a49a0a init c 5 (p) -> int.
fn w21_a49a0a_init_c_5(p:int) -> int = buf_set_u64(p, 160, 6279181301869274482) + buf_set_u64(p, 168, 2315468569715241007) + buf_set_u64(p, 176, 3561891476870210594) + buf_set_u64(p, 184, 7020319445455347746);
/// W21 a49a0a init c 6 (p) -> int.
fn w21_a49a0a_init_c_6(p:int) -> int = buf_set_u64(p, 192, 5639992312108036718) + buf_set_u64(p, 200, 8242558390096896573) + buf_set_u64(p, 208, 3275074807526617193) + buf_set_u64(p, 216, 3271425746302689635);
/// W21 a49a0a init c 7 (p) -> int.
fn w21_a49a0a_init_c_7(p:int) -> int = buf_set_u64(p, 224, 4261083041355425127) + buf_set_u64(p, 232, 5918893456972926240) + buf_set_u64(p, 240, 7308339910404498735) + buf_set_u64(p, 248, 8027997771458097011);
/// W21 a49a0a init c 8 (p) -> int.
fn w21_a49a0a_init_c_8(p:int) -> int = buf_set_u64(p, 256, 7305798977971385133) + buf_set_u64(p, 264, 8315164890018966831) + buf_set_u64(p, 272, 4261089622402674292) + buf_set_u64(p, 280, 5918893456789492512);
/// W21 a49a0a init c 9 (p) -> int.
fn w21_a49a0a_init_c_9(p:int) -> int = buf_set_u64(p, 288, 7308339910404498735) + buf_set_u64(p, 296, 8027997771458097011) + buf_set_u64(p, 304, 7305798977971385133) + buf_set_u64(p, 312, 6876831014646276911);
/// W21 a49a0a init c 10 (p) -> int.
fn w21_a49a0a_init_c_10(p:int) -> int = buf_set_u64(p, 320, 7953766455783616610) + buf_set_u64(p, 328, 7146761183673737572) + buf_set_u64(p, 336, 4416977100546784034) + buf_set_u64(p, 344, 7598244867693749282);
/// W21 a49a0a init c 11 (p) -> int.
fn w21_a49a0a_init_c_11(p:int) -> int = buf_set_u64(p, 352, 7310034269868618864) + buf_set_u64(p, 360, 8241432730126214957) + buf_set_u64(p, 368, 8313474983378906213) + buf_set_u64(p, 376, 2478787826740388197);
/// W21 a49a0a init c 12 (p) -> int.
fn w21_a49a0a_init_c_12(p:int) -> int = buf_set_u64(p, 384, 2603710975463202875) + buf_set_u64(p, 392, 8027778951532457810) + buf_set_u64(p, 400, 3271146553073300595) + buf_set_u64(p, 408, 7435282908709876583);
/// W21 a49a0a init c 13 (p) -> int.
fn w21_a49a0a_init_c_13(p:int) -> int = buf_set_u64(p, 416, 8675445219462045555) + buf_set_u64(p, 424, 4261080813185950565) + buf_set_u64(p, 432, 2334681474402512928) + buf_set_u64(p, 440, 2478507435164334887);
/// W21 a49a0a init c 14 (p) -> int.
fn w21_a49a0a_init_c_14(p:int) -> int = buf_set_u64(p, 448, 2462380910790713914) + buf_set_u64(p, 456, 2475636339810263395) + buf_set_u64(p, 464, 8103229620552229219) + buf_set_u64(p, 472, 4210972729994388017);
/// W21 a49a0a init c 15 (p) -> int.
fn w21_a49a0a_init_c_15(p:int) -> int = buf_set_u64(p, 480, 6664585425856067685) + buf_set_u64(p, 488, 6279181302337906542) + buf_set_u64(p, 496, 8030879308016869935) + buf_set_u64(p, 504, 8295743115314799214);
/// W21 a49a0a init c 16 (p) -> int.
fn w21_a49a0a_init_c_16(p:int) -> int = buf_set_u64(p, 512, 2471989417324191848) + buf_set_u64(p, 520, 7233170431998698016) + buf_set_u64(p, 528, 2459003254255872558) + buf_set_u64(p, 536, 7507047998295070500);
/// W21 a49a0a init c 17 (p) -> int.
fn w21_a49a0a_init_c_17(p:int) -> int = buf_set_u64(p, 544, 3420032447998205986) + buf_set_u64(p, 552, 2755695136836711790) + buf_set_u64(p, 560, 2336916755951139633) + buf_set_u64(p, 568, 2322505147813034085);
/// W21 a49a0a init c 18 (p) -> int.
fn w21_a49a0a_init_c_18(p:int) -> int = buf_set_u64(p, 576, 8391162080152742246) + buf_set_u64(p, 584, 2603679153494434080) + buf_set_u64(p, 592, 2479282603532889943) + buf_set_u64(p, 600, 5126259798441140283);
/// W21 a49a0a init c 19 (p) -> int.
fn w21_a49a0a_init_c_19(p:int) -> int = buf_set_u64(p, 608, 4705456914658643525) + buf_set_u64(p, 616, 8083775668856300110) + buf_set_u64(p, 624, 6877954508314735221) + buf_set_u64(p, 632, 6874305449037947235);
/// W21 a49a0a init c 20 (p) -> int.
fn w21_a49a0a_init_c_20(p:int) -> int = buf_set_u64(p, 640, 3251636761812428135) + buf_set_u64(p, 648, 7308332183992823853) + buf_set_u64(p, 656, 8532963832718782496) + buf_set_u64(p, 664, 5126259798441140283);
/// W21 a49a0a init c 21 (p) -> int.
fn w21_a49a0a_init_c_21(p:int) -> int = buf_set_u64(p, 672, 4705456914658643525) + buf_set_u64(p, 680, 8083775668856300110) + buf_set_u64(p, 688, 6877954508331512437) + buf_set_u64(p, 696, 6874305449037947235);
/// W21 a49a0a init c 22 (p) -> int.
fn w21_a49a0a_init_c_22(p:int) -> int = buf_set_u64(p, 704, 3251636761812428135) + buf_set_u64(p, 712, 7308332183992823853) + buf_set_u64(p, 720, 8532963832718782496) + buf_set_u64(p, 728, 5126259798441140283);
/// W21 a49a0a init c 23 (p) -> int.
fn w21_a49a0a_init_c_23(p:int) -> int = buf_set_u64(p, 736, 4705456914658643525) + buf_set_u64(p, 744, 7867602886742516302) + buf_set_u64(p, 752, 7160568819552972385) + buf_set_u64(p, 760, 7448784941566881889);
/// W21 a49a0a init c 24 (p) -> int.
fn w21_a49a0a_init_c_24(p:int) -> int = buf_set_u64(p, 768, 3255293437807586917) + buf_set_u64(p, 776, 2334391181807415920) + buf_set_u64(p, 784, 8391162021251277165) + buf_set_u64(p, 792, 5126259798441140283);
/// W21 a49a0a init c 25 (p) -> int.
fn w21_a49a0a_init_c_25(p:int) -> int = buf_set_u64(p, 800, 4705456914658643525) + buf_set_u64(p, 808, 7867602886742516302) + buf_set_u64(p, 816, 7160568819553037921) + buf_set_u64(p, 824, 7448784941566881889);
/// W21 a49a0a init c 26 (p) -> int.
fn w21_a49a0a_init_c_26(p:int) -> int = buf_set_u64(p, 832, 3255293437807586917) + buf_set_u64(p, 840, 2334391181807415920) + buf_set_u64(p, 848, 8391162021251277165) + buf_set_u64(p, 856, 2459093435516461115);
/// W21 a49a0a init c 27 (p) -> int.
fn w21_a49a0a_init_c_27(p:int) -> int = buf_set_u64(p, 864, 2603175478787581988) + buf_set_u64(p, 872, 8299339305055241555) + buf_set_u64(p, 880, 6279179197654131048) + buf_set_u64(p, 888, 7435215821593735215);
/// W21 a49a0a init c 28 (p) -> int.
fn w21_a49a0a_init_c_28(p:int) -> int = buf_set_u64(p, 896, 8098140016240451443) + buf_set_u64(p, 904, 2983685804815507302) + buf_set_u64(p, 912, 2605372113422196770) + buf_set_u64(p, 920, 4703256800484806213);
/// W21 a49a0a init c 29 (p) -> int.
fn w21_a49a0a_init_c_29(p:int) -> int = buf_set_u64(p, 928, 3630297618525790284) + buf_set_u64(p, 936, 8462315751143913013) + buf_set_u64(p, 944, 7160568819553035634) + buf_set_u64(p, 952, 7448784941566881889);
/// W21 a49a0a init c 30 (p) -> int.
fn w21_a49a0a_init_c_30(p:int) -> int = buf_set_u64(p, 960, 2322487594076499557) + buf_set_u64(p, 968, 2892474383466718580) + buf_set_u64(p, 976, 4995376132989535524) + buf_set_u64(p, 984, 7018986657124731969);
/// W21 a49a0a init c 31 (p) -> int.
fn w21_a49a0a_init_c_31(p:int) -> int = buf_set_u64(p, 992, 7867602886710408498) + buf_set_u64(p, 1000, 7160568819552972385) + buf_set_u64(p, 1008, 7448784941566881889) + buf_set_u64(p, 1016, 4404557996805221989);
/// W21 a49a0a init c 32 (p) -> int.
fn w21_a49a0a_init_c_32(p:int) -> int = buf_set_u64(p, 1024, 6218984157039829536) + buf_set_u64(p, 1032, 3251682774181159968) + buf_set_u64(p, 1040, 2321101148454941485) + buf_set_u64(p, 1048, 3400902033340847908);
/// W21 a49a0a init c 33 (p) -> int.
fn w21_a49a0a_init_c_33(p:int) -> int = buf_set_u64(p, 1056, 7088507902085788519) + buf_set_u64(p, 1064, 7507059010678253168) + buf_set_u64(p, 1072, 2467205424986399273) + buf_set_u64(p, 1080, 7596557122782850605);
/// W21 a49a0a init c 34 (p) -> int.
fn w21_a49a0a_init_c_34(p:int) -> int = buf_set_u64(p, 1088, 7598805624057307234) + buf_set_u64(p, 1096, 7362576645442314339) + buf_set_u64(p, 1104, 7953766455884214886) + buf_set_u64(p, 1112, 7955095408994052452);
/// W21 a49a0a init c 35 (p) -> int.
fn w21_a49a0a_init_c_35(p:int) -> int = buf_set_u64(p, 1120, 7598817671477603695) + buf_set_u64(p, 1128, 8299412208265011310) + buf_set_u64(p, 1136, 8030604425932530036) + buf_set_u64(p, 1144, 3251724753981105524);
/// W21 a49a0a init c 36 (p) -> int.
fn w21_a49a0a_init_c_36(p:int) -> int = buf_set_u64(p, 1152, 7960520677565361766) + buf_set_u64(p, 1160, 8319678406743713891) + buf_set_u64(p, 1168, 3270860628632171821) + buf_set_u64(p, 1176, 4261095076893188468);
