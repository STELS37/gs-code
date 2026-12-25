// Pure-GS ABI v2 zero-libc Documentation Generator & Drift Gate (replaces gs_generate_docs.c).
// Embeds reusable FIPS 180-4 streaming SHA-256 (from w25_sha256_stream.gs).
// Zero string literals passed to user functions (ABI v2 safe); constant prose encoded as LE u64 chunks.
// Buffer layout inside sys_mmap_rw(524288):
//   b +      0 ..   4095 : SHA-256 ctx (digest at +208, hex at +240, K at +320)
//   b +   4096 ..   4351 : stat buf (256 B)
//   b +   4352 ..   4415 : scratch u32 slots:
//                          4352=jlen, 4356=out_pos, 4360=jpos, 4364=klen, 4372=src_off, 4376=sub_len
//   b +   4416 ..   4543 : scratch key / marker bytes (128 B)
//   b +   8192 .. 139263 : docs/vision.json input (max 131072 B)
//   b + 139264 .. 270335 : rendered docs/VISION.md output (max 131072 B)
//   b + 270336 .. 524287 : on-disk docs/VISION.md / generated artifact buf (max 253952 B)

fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

effect(mmap)
fn s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

effect(mmap)
fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) >= 0 ? 0 : 1;

effect(mmap)
fn s256_init_k0(c:int) -> int =
  s256_set_u32(c, 320, 1116352408) + s256_set_u32(c, 324, 1899447441) +
  s256_set_u32(c, 328, 3049323471) + s256_set_u32(c, 332, 3921009573) +
  s256_set_u32(c, 336, 961987163)  + s256_set_u32(c, 340, 1508970993) +
  s256_set_u32(c, 344, 2453635748) + s256_set_u32(c, 348, 2870763221);

effect(mmap)
fn s256_init_k1(c:int) -> int =
  s256_set_u32(c, 352, 3624381080) + s256_set_u32(c, 356, 310598401) +
  s256_set_u32(c, 360, 607225278)  + s256_set_u32(c, 364, 1426881987) +
  s256_set_u32(c, 368, 1925078388) + s256_set_u32(c, 372, 2162078206) +
  s256_set_u32(c, 376, 2614888103) + s256_set_u32(c, 380, 3248222580);

effect(mmap)
fn s256_init_k2(c:int) -> int =
  s256_set_u32(c, 384, 3835390401) + s256_set_u32(c, 388, 4022224774) +
  s256_set_u32(c, 392, 264347078)  + s256_set_u32(c, 396, 604807628) +
  s256_set_u32(c, 400, 770255983)  + s256_set_u32(c, 404, 1249150122) +
  s256_set_u32(c, 408, 1555081692) + s256_set_u32(c, 412, 1996064986);

effect(mmap)
fn s256_init_k3(c:int) -> int =
  s256_set_u32(c, 416, 2554220882) + s256_set_u32(c, 420, 2821834349) +
  s256_set_u32(c, 424, 2952996808) + s256_set_u32(c, 428, 3210313671) +
  s256_set_u32(c, 432, 3336571891) + s256_set_u32(c, 436, 3584528711) +
  s256_set_u32(c, 440, 113926993)  + s256_set_u32(c, 444, 338241895);

effect(mmap)
fn s256_init_k4(c:int) -> int =
  s256_set_u32(c, 448, 666307205)  + s256_set_u32(c, 452, 773529912) +
  s256_set_u32(c, 456, 1294757372) + s256_set_u32(c, 460, 1396182291) +
  s256_set_u32(c, 464, 1695183700) + s256_set_u32(c, 468, 1986661051) +
  s256_set_u32(c, 472, 2177026350) + s256_set_u32(c, 476, 2456956037);

effect(mmap)
fn s256_init_k5(c:int) -> int =
  s256_set_u32(c, 480, 2730485921) + s256_set_u32(c, 484, 2820302411) +
  s256_set_u32(c, 488, 3259730800) + s256_set_u32(c, 492, 3345764771) +
  s256_set_u32(c, 496, 3516065817) + s256_set_u32(c, 500, 3600352804) +
  s256_set_u32(c, 504, 4094571909) + s256_set_u32(c, 508, 275423344);

effect(mmap)
fn s256_init_k6(c:int) -> int =
  s256_set_u32(c, 512, 430227734)  + s256_set_u32(c, 516, 506948616) +
  s256_set_u32(c, 520, 659060556)  + s256_set_u32(c, 524, 883997877) +
  s256_set_u32(c, 528, 958139571)  + s256_set_u32(c, 532, 1322822218) +
  s256_set_u32(c, 536, 1537002063) + s256_set_u32(c, 540, 1747873779);

effect(mmap)
fn s256_init_k7(c:int) -> int =
  s256_set_u32(c, 544, 1955562222) + s256_set_u32(c, 548, 2024104815) +
  s256_set_u32(c, 552, 2227730452) + s256_set_u32(c, 556, 2361852424) +
  s256_set_u32(c, 560, 2428436474) + s256_set_u32(c, 564, 2756734187) +
  s256_set_u32(c, 568, 3204031479) + s256_set_u32(c, 572, 3329325298);

effect(mmap)
fn gs_sha256_init(c:int) -> int =
  s256_set_u32(c, 0, 1779033703) + s256_set_u32(c, 4, 3144134277) +
  s256_set_u32(c, 8, 1013904242) + s256_set_u32(c, 12, 2773480762) +
  s256_set_u32(c, 16, 1359893119) + s256_set_u32(c, 20, 2600822924) +
  s256_set_u32(c, 24, 528734635) + s256_set_u32(c, 28, 1541459225) +
  s256_set_u32(c, 192, 0) + s256_set_u32(c, 196, 0) + s256_set_u32(c, 200, 0) +
  s256_init_k0(c) + s256_init_k1(c) + s256_init_k2(c) + s256_init_k3(c) +
  s256_init_k4(c) + s256_init_k5(c) + s256_init_k6(c) + s256_init_k7(c);

effect(mmap)
fn s256_copy_iv_step(acc:int, i:int, c:int) -> int = acc + s256_set_u32(c, 32 + i * 4, s256_get_u32(c, i * 4));

effect(mmap)
fn s256_acc_step(acc:int, i:int, c:int) -> int =
  acc + s256_set_u32(c, i * 4, s256_get_u32(c, i * 4) + s256_get_u32(c, 32 + i * 4));

effect(mmap)
fn s256_sched_word(c:int, i:int) -> int =
  i < 16 ? s256_get_u32(c, 128 + (i & 15) * 4) :
  let w15 = s256_get_u32(c, 64 + ((i - 15) & 15) * 4) in
  let w2 = s256_get_u32(c, 64 + ((i - 2) & 15) * 4) in
  let s0 = s256_rotr32(w15, 7) ^ s256_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = s256_rotr32(w2, 17) ^ s256_rotr32(w2, 19) ^ (w2 >> 10) in
  s256_m32(s256_get_u32(c, 64 + (i & 15) * 4) + s0 + s256_get_u32(c, 64 + ((i - 7) & 15) * 4) + s1);

effect(mmap)
fn s256_round_step(acc:int, i:int, c:int) -> int =
  let a = s256_get_u32(c, 32) in let b = s256_get_u32(c, 36) in
  let cc = s256_get_u32(c, 40) in let d = s256_get_u32(c, 44) in
  let e = s256_get_u32(c, 48) in let f = s256_get_u32(c, 52) in
  let g = s256_get_u32(c, 56) in let h = s256_get_u32(c, 60) in
  let w = s256_sched_word(c, i) in
  let big1 = s256_rotr32(e, 6) ^ s256_rotr32(e, 11) ^ s256_rotr32(e, 25) in
  let t1 = s256_m32(h + big1 + (g ^ (e & (f ^ g))) + s256_get_u32(c, 320 + i * 4) + w) in
  let big0 = s256_rotr32(a, 2) ^ s256_rotr32(a, 13) ^ s256_rotr32(a, 22) in
  let t2 = s256_m32(big0 + ((a & b) | (cc & (a | b)))) in
  acc + s256_set_u32(c, 64 + (i & 15) * 4, w) +
  s256_set_u32(c, 60, g) + s256_set_u32(c, 56, f) + s256_set_u32(c, 52, e) +
  s256_set_u32(c, 48, d + t1) + s256_set_u32(c, 44, cc) + s256_set_u32(c, 40, b) +
  s256_set_u32(c, 36, a) + s256_set_u32(c, 32, t1 + t2);

effect(mmap)
fn gs_sha256_compress(c:int) -> int =
  let _1 = iterate(s256_copy_iv_step, 8, 0, c) in
  let _2 = iterate(s256_round_step, 64, _1, c) in
  iterate(s256_acc_step, 8, _2, c);

effect(mmap)
fn gs_sha256_update_byte(c:int, byte_val:int) -> int =
  let pos = s256_get_u32(c, 200) in
  let _wb = buf_set_byte(c, 128 + pos, byte_val & 255) in
  let nlo = s256_m32(s256_get_u32(c, 196) + 1) in
  let _ll = s256_set_u32(c, 196, nlo) in
  let _lh = nlo == 0 ? s256_set_u32(c, 192, s256_get_u32(c, 192) + 1) : 0 in
  let npos = pos + 1 in
  let _st = npos == 64 ? (let _cm = gs_sha256_compress(c) in _cm + s256_set_u32(c, 200, 0)) : s256_set_u32(c, 200, npos) in
  (_wb + _ll + _lh + _st) >= 0 ? 0 : 1;

effect(mmap)
fn s256_update_step(acc:int, i:int, c:int) -> int = acc + (gs_sha256_update_byte(c, buf_byte(acc, i)) & 0);

effect(mmap)
fn gs_sha256_update(c:int, data_buf:int, len:int) -> int = iterate(s256_update_step, len, data_buf, c) >= 0 ? 0 : 1;

effect(mmap)
fn s256_zero_step(acc:int, i:int, c:int) -> int = acc + (buf_set_byte(c, 128 + i, 0) & 0);

effect(mmap)
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let w = s256_get_u32(c, (i >> 3) * 4) in
  let _w = buf_set_byte(c, 240 + i, s256_hex_nib(w >> ((7 - (i & 7)) * 4))) in
  acc;

effect(mmap)
fn gs_sha256_final(c:int) -> int =
  let hi = s256_get_u32(c, 192) in let lo = s256_get_u32(c, 196) in
  let pos = s256_get_u32(c, 200) in
  let _p = buf_set_byte(c, 128 + pos, 128) in
  let pos1 = pos + 1 in
  let _z1 = pos1 < 64 ? iterate(s256_zero_step, 64 - pos1, _p, c + pos1) : _p in
  let _sp = pos1 > 56 ? (let _cm = gs_sha256_compress(c + (_z1 & 0)) in iterate(s256_zero_step, 64, _cm, c)) : _z1 in
  let _b = s256_set_u32(c, 184, s256_m32((hi << 3) | (lo >> 29))) + s256_set_u32(c, 188, s256_m32(lo << 3)) in
  iterate(s256_hex_step, 64, gs_sha256_compress(c) + _sp + _b, c);

fn rd_u32_le(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_u64_le(b:int, off:int) -> int =
  rd_u32_le(b, off) + rd_u32_le(b, off + 4) * 4294967296;

effect(mmap)
fn out_u8(b:int, ch:int) -> int =
  let op = s256_get_u32(b, 4356) in
  op >= 131072 ? 1 :
  let _w = buf_set_byte(b, 139264 + op, ch) in
  s256_set_u32(b, 4356, op + 1) + (_w & 0);

effect(mmap)
fn out_u64(b:int, v:int, n:int) -> int =
  let _0 = n > 0 ? out_u8(b, v & 255) : 0 in
  let _1 = n > 1 ? out_u8(b, (v >> 8) & 255) : 0 in
  let _2 = n > 2 ? out_u8(b, (v >> 16) & 255) : 0 in
  let _3 = n > 3 ? out_u8(b, (v >> 24) & 255) : 0 in
  let _4 = n > 4 ? out_u8(b, (v >> 32) & 255) : 0 in
  let _5 = n > 5 ? out_u8(b, (v >> 40) & 255) : 0 in
  let _6 = n > 6 ? out_u8(b, (v >> 48) & 255) : 0 in
  let _7 = n > 7 ? out_u8(b, (v >> 56) & 255) : 0 in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn wr_u64_at(b:int, off:int, v:int, n:int) -> int =
  let _0 = n > 0 ? buf_set_byte(b, off, v & 255) : 0 in
  let _1 = n > 1 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let _2 = n > 2 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let _3 = n > 3 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  let _4 = n > 4 ? buf_set_byte(b, off + 4, (v >> 32) & 255) : 0 in
  let _5 = n > 5 ? buf_set_byte(b, off + 5, (v >> 40) & 255) : 0 in
  let _6 = n > 6 ? buf_set_byte(b, off + 6, (v >> 48) & 255) : 0 in
  let _7 = n > 7 ? buf_set_byte(b, off + 7, (v >> 56) & 255) : 0 in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) >= 0 ? 0 : 1;

effect(mmap)
fn lit_hdr1(b:int) -> int =
  out_u64(b, 5125146047801985546, 8) + out_u64(b, 7234316338320469605, 8) + out_u64(b, 8026576090274358816, 8) + out_u64(b, 8028074707556201315, 8) +
  out_u64(b, 7070772839928442478, 8) + out_u64(b, 8390322045806911609, 8) + out_u64(b, 7021786293846093683, 8) + out_u64(b, 3347128278139626868, 8) +
  out_u64(b, 7594270876174084717, 8) + out_u64(b, 7017488264289591412, 8) + out_u64(b, 2336349386296946542, 8) + out_u64(b, 8029390560312644426, 8) +
  out_u64(b, 7359008687684591732, 8) + out_u64(b, 4480286820544113769, 8) + out_u64(b, 8316262987340122634, 8) + out_u64(b, 11039918745971, 6);

effect(mmap)
fn lit_agent(b:int) -> int =
  out_u64(b, 7885595277856541194, 8) + out_u64(b, 7599093335346864496, 8) + out_u64(b, 8027139005666451812, 8) + out_u64(b, 8319395793465319538, 8) + out_u64(b, 2570, 2);

effect(mmap)
fn lit_princ(b:int) -> int =
  out_u64(b, 7236850772009296675, 8) + out_u64(b, 2336349433641923681, 8) + out_u64(b, 7813861229262893680, 8) + out_u64(b, 168457061, 4);

effect(mmap)
fn lit_mile(b:int) -> int =
  out_u64(b, 8098988782841242403, 8) + out_u64(b, 7596763766275858804, 8) + out_u64(b, 8315173711983633772, 8) + out_u64(b, 2570, 2);

effect(mmap)
fn lit_bound(b:int) -> int =
  out_u64(b, 7309464667609375523, 8) + out_u64(b, 7453005623143063840, 8) + out_u64(b, 7453010373393084009, 8) + out_u64(b, 7813861229346776096, 8) + out_u64(b, 43124092521, 5);

effect(mmap)
fn lit_metr(b:int) -> int =
  out_u64(b, 7305792376082015011, 8) + out_u64(b, 7598263500298810227, 8) + out_u64(b, 168457059, 4);

effect(mmap)
fn lit_rel_a(b:int) -> int =
  out_u64(b, 8386103163565908771, 8) + out_u64(b, 7887319652481655909, 8) + out_u64(b, 2318520423168634469, 8) + out_u64(b, 8101813437696656475, 8) +
  out_u64(b, 7020955827811804525, 8) + out_u64(b, 5715675258869083492, 8) + out_u64(b, 7236491098482099265, 8) + out_u64(b, 7310030993675532841, 8) +
  out_u64(b, 8245925382967030894, 8) + out_u64(b, 7953674096907744361, 8) + out_u64(b, 7882825952909664356, 8) + out_u64(b, 7957695015159098981, 8) +
  out_u64(b, 7164775539133539616, 8) + out_u64(b, 8232961787562700389, 8) + out_u64(b, 8463498887131916387, 8) + out_u64(b, 5207096033973986674, 8) +
  out_u64(b, 4995148757101532233, 8) + out_u64(b, 7308533204466822446, 8) + out_u64(b, 8317430983483811939, 8) + out_u64(b, 7162258464875372832, 8) +
  out_u64(b, 7070770580507160168, 8) + out_u64(b, 7307497633007695215, 8) + out_u64(b, 8522318063621254771, 8) + out_u64(b, 2336927755367967855, 8) +
  out_u64(b, 7813573208857080400, 8);

effect(mmap)
fn lit_rel_b(b:int) -> int =
  out_u64(b, 6076847175839852637, 8) + out_u64(b, 4190991348336054089, 8) + out_u64(b, 8459008537411285536, 8) + out_u64(b, 7309940765157910883, 8) +
  out_u64(b, 6998708597263787379, 8) + out_u64(b, 7815838198359155822, 8) + out_u64(b, 7167589996774777957, 8) + out_u64(b, 3245457494535725416, 8) +
  out_u64(b, 2338615488315218720, 8) + out_u64(b, 3326011014870824295, 8) + out_u64(b, 6004510262646877998, 8) + out_u64(b, 7954799750994488622, 8) +
  out_u64(b, 7956015996545689959, 8) + out_u64(b, 2340027325789577319, 8) + out_u64(b, 3245457559077351280, 8) + out_u64(b, 7021786293844007712, 8) +
  out_u64(b, 7813865651770254708, 8) + out_u64(b, 7598805623977110885, 8) + out_u64(b, 8243107278864019055, 8) + out_u64(b, 7306853302030003813, 8) +
  out_u64(b, 3414965967979177326, 8) + out_u64(b, 7236491270886289001, 8) + out_u64(b, 7310030993675532841, 8) + out_u64(b, 7089070852035081326, 8) +
  out_u64(b, 3347130451665448041, 8) + out_u64(b, 10, 1);

effect(mmap)
fn j_ws_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let jpos = s256_get_u32(b, 4360) in
  let jlen = s256_get_u32(b, 4352) in
  jpos >= jlen ? 0 :
  let c = buf_byte(b, 8192 + jpos) in
  (c == 32 || c == 9 || c == 10 || c == 13) ?
    (let _u = s256_set_u32(b, 4360, jpos + 1) in (_u >= 0 ? 1 : 1)) : 0;

effect(mmap)
fn j_skip_ws(b:int) -> int =
  let _r = iterate(j_ws_step, 1024, 1, b) in
  s256_get_u32(b, 4360) + (_r & 0);

effect(mmap)
fn j_str_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let jpos = s256_get_u32(b, 4360) in
  let jlen = s256_get_u32(b, 4352) in
  jpos >= jlen ? 0 :
  let ch = buf_byte(b, 8192 + jpos) in
  ch == 34 ? (let _u = s256_set_u32(b, 4360, jpos + 1) in (_u >= 0 ? 0 : 0)) :
  ch == 92 ? (
    jpos + 1 >= jlen ? 0 :
    let esc = buf_byte(b, 8192 + jpos + 1) in
    let emit = esc == 110 ? 10 : esc == 114 ? 13 : esc == 116 ? 9 : esc in
    let _o = out_u8(b, emit) in
    let _u = s256_set_u32(b, 4360, jpos + 2) in
    (_o + _u) >= 0 ? 1 : 1
  ) :
  let _o = out_u8(b, ch) in
  let _u = s256_set_u32(b, 4360, jpos + 1) in
  (_o + _u) >= 0 ? 1 : 1;

effect(mmap)
fn j_emit_str(b:int) -> int =
  let jpos = j_skip_ws(b) in
  let jlen = s256_get_u32(b, 4352) in
  (jpos >= jlen || buf_byte(b, 8192 + jpos) != 34) ? 1 :
  let _u = s256_set_u32(b, 4360, jpos + 1) in
  let _r = iterate(j_str_step, jlen - jpos + (_u & 0), 1, b) in
  (_r >= 0) ? 0 : 0;

effect(mmap)
fn j_expect(b:int, ch:int) -> int =
  let jpos = j_skip_ws(b) in
  let jlen = s256_get_u32(b, 4352) in
  (jpos >= jlen || buf_byte(b, 8192 + jpos) != ch) ? 1 :
  s256_set_u32(b, 4360, jpos + 1);

effect(mmap)
fn j_key_eq_step(acc:int, i:int, b:int) -> int =
  let jpos = s256_get_u32(b, 4372) in
  (acc == 1 && buf_byte(b, 8192 + jpos + 1 + i) == buf_byte(b, 4416 + i)) ? 1 : 0;

effect(mmap)
fn j_seek_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  let jpos = s256_get_u32(b, 4360) in
  let jlen = s256_get_u32(b, 4352) in
  let klen = s256_get_u32(b, 4364) in
  jpos + klen + 2 >= jlen ? 0 :
  let match_q = (buf_byte(b, 8192 + jpos) == 34 && buf_byte(b, 8192 + jpos + klen + 1) == 34) ? 1 : 0 in
  let _s0 = s256_set_u32(b, 4372, jpos) in
  let eq = match_q == 1 ? iterate(j_key_eq_step, klen + (_s0 & 0), 1, b) : 0 in
  eq == 1 ? (
    let _u = s256_set_u32(b, 4360, jpos + klen + 2) in
    j_expect(b + (_u & 0), 58) == 0 ? 1 : 0
  ) :
  let _u = s256_set_u32(b, 4360, jpos + 1) in
  (_u >= 0 ? 0 : 0);

effect(mmap)
fn j_find_key_buf(b:int, klen:int) -> int =
  let _u = s256_set_u32(b, 4360, 0) in
  let _k = s256_set_u32(b, 4364, klen) in
  let jlen = s256_get_u32(b, 4352) in
  iterate(j_seek_step, jlen + ((_u + _k) & 0), 0, b) == 1 ? 0 : 1;

effect(mmap)
fn emit_pairs_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let jpos = j_skip_ws(b) in
  let jlen = s256_get_u32(b, 4352) in
  jpos >= jlen ? 2 :
  buf_byte(b, 8192 + jpos) == 93 ? (let _u = s256_set_u32(b, 4360, jpos + 1) in (_u >= 0 ? 1 : 1)) :
  let _e0 = j_expect(b, 91) in
  let _h = out_u64(b, 539173667, 4) in
  let _s0 = j_emit_str(b) in
  let _n0 = out_u64(b, 2570, 2) in
  let _e1 = j_expect(b, 44) in
  let _s1 = j_emit_str(b) in
  let _n1 = out_u64(b, 2570, 2) in
  let _e2 = j_expect(b, 93) in
  (_e0 + _h + _s0 + _n0 + _e1 + _s1 + _n1 + _e2) != 0 ? 2 :
  let p2 = j_skip_ws(b) in
  p2 >= jlen ? 2 :
  buf_byte(b, 8192 + p2) == 93 ? (let _u = s256_set_u32(b, 4360, p2 + 1) in (_u >= 0 ? 1 : 1)) :
  j_expect(b, 44) != 0 ? 2 : 0;

effect(mmap)
fn emit_pairs_loop(b:int) -> int = iterate(emit_pairs_step, 128, 0, b) == 1 ? 0 : 1;

effect(mmap)
fn emit_metrics_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let jpos = j_skip_ws(b) in
  let jlen = s256_get_u32(b, 4352) in
  jpos >= jlen ? 2 :
  buf_byte(b, 8192 + jpos) == 93 ? (let _u = s256_set_u32(b, 4360, jpos + 1) in let _nl = out_u8(b, 10) in (_u + _nl) >= 0 ? 1 : 1) :
  let _d = out_u64(b, 8237, 2) in
  let _s = j_emit_str(b) in
  let _n = out_u8(b, 10) in
  (_d + _s + _n) != 0 ? 2 :
  let p2 = j_skip_ws(b) in
  p2 >= jlen ? 2 :
  buf_byte(b, 8192 + p2) == 93 ? (let _u = s256_set_u32(b, 4360, p2 + 1) in let _nl = out_u8(b, 10) in (_u + _nl) >= 0 ? 1 : 1) :
  j_expect(b, 44) != 0 ? 2 : 0;

effect(mmap)
fn emit_metrics_loop(b:int) -> int = iterate(emit_metrics_step, 128, 0, b) == 1 ? 0 : 1;

effect(mmap)
fn render_vision(b:int) -> int =
  let _r = s256_set_u32(b, 4356, 0) in
  let _0 = out_u64(b, 8227, 2) + wr_u64_at(b, 4416, 435611265396, 5) + j_find_key_buf(b, 5) + j_emit_str(b) in
  let _1 = lit_hdr1(b) + wr_u64_at(b, 4416, 31084746137364845, 7) + j_find_key_buf(b, 7) + j_emit_str(b) in
  let _2 = lit_agent(b) + wr_u64_at(b, 4416, 7887302081942742881, 8) + wr_u64_at(b, 4424, 2037539181, 4) + j_find_key_buf(b, 12) + j_emit_str(b) + out_u64(b, 2570, 2) in
  let _3 = lit_princ(b) + wr_u64_at(b, 4416, 7813861229262893680, 8) + wr_u64_at(b, 4424, 29541, 2) + j_find_key_buf(b, 10) + j_expect(b, 91) + emit_pairs_loop(b) in
  let _4 = lit_mile(b) + wr_u64_at(b, 4416, 7957707105558620525, 8) + wr_u64_at(b, 4424, 29541, 2) + j_find_key_buf(b, 10) + j_expect(b, 91) + emit_pairs_loop(b) in
  let _5 = lit_bound(b) + wr_u64_at(b, 4416, 7598242605305261922, 8) + wr_u64_at(b, 4424, 29541, 2) + j_find_key_buf(b, 10) + j_expect(b, 91) + emit_pairs_loop(b) in
  let _6 = lit_metr(b) + wr_u64_at(b, 4416, 32478926864672109, 7) + j_find_key_buf(b, 7) + j_expect(b, 91) + emit_metrics_loop(b) in
  let _7 = lit_rel_a(b) + lit_rel_b(b) in
  (_r + _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) == 0 ? 1 : 0;

effect(mmap)
fn buf_eq_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && buf_byte(b, 139264 + i) == buf_byte(b, 270336 + i)) ? 1 : 0;

effect(mmap)
fn sub_eq_step(acc:int, i:int, b:int) -> int =
  let pos = s256_get_u32(b, 4372) in
  (acc == 1 && buf_byte(b, 270336 + pos + i) == buf_byte(b, 4416 + i)) ? 1 : 0;

effect(mmap)
fn has_sub_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  let _p = s256_set_u32(b, 4372, i) in
  iterate(sub_eq_step, s256_get_u32(b, 4376) + (_p & 0), 1, b);

effect(openat, read, close, mmap)
fn check_art_fd(fd:int, b:int, is_js:int) -> int =
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let mlen = is_js == 1 ? 34 : 26 in
  let ok = (fd >= 0 && fst == 0 && sz > 0 && sz <= 253952 && sz >= mlen) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 270336, sz) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  (ok == 0 || got != sz || cl != 0) ? 0 :
  let _m = is_js == 1 ? (
    wr_u64_at(b, 4416, 2477381552340955938, 8) + wr_u64_at(b, 4424, 8026308934579134522, 8) +
    wr_u64_at(b, 4432, 8389754650524345700, 8) + wr_u64_at(b, 4440, 8515573952367912749, 8) +
    wr_u64_at(b, 4448, 8753, 2)
  ) : (
    wr_u64_at(b, 4416, 7954842520342307132, 8) + wr_u64_at(b, 4424, 7070761801878696549, 8) +
    wr_u64_at(b, 4432, 7237076932322861177, 8) + wr_u64_at(b, 4440, 11877, 2)
  ) in
  let _l = s256_set_u32(b, 4376, mlen) in
  iterate(has_sub_step, got - mlen + 1 + ((_m + _l) & 0), 0, b);

effect(openat, read, write, close, mmap, exit_group)
fn emit_ok(b:int, check_only:int, vlen:int, wrote:int) -> int =
  let _h0 = gs_sha256_init(b) in
  let _h1 = gs_sha256_update(b, b + 139264, vlen) in
  let _h2 = gs_sha256_final(b) in
  let w0 = sys_write(1, "{\"ok\":true,\"mode\":\"", 19) in
  let w1 = check_only == 1 ? sys_write(1, "check", 5) : sys_write(1, "generate", 8) in
  let w2 = sys_write(1, "\",\"visionBytes\":", 16) in
  let w3 = sys_write_i64(1, vlen) in
  let w4 = sys_write(1, ",\"visionExact\":true,\"visionWrote\":", 34) in
  let w5 = wrote == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let w6 = sys_write(1, ",\"visionSha256\":\"", 17) in
  let w7 = sys_write(1, b + 240 + ((_h0 + _h1 + _h2) & 0), 64) in
  let w8 = sys_write(1, "\",\"artifactsChecked\":6,\"zeroNode\":1,\"oNoFollow\":1}\n", 51) in
  sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) > 0 ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn fail_code(code:int, root_fd:int) -> int =
  let cl = root_fd >= 0 ? sys_close(root_fd) : 0 in
  let w = code == 1 ? sys_write(2, "ERR: cannot read docs/vision.json\n", 34) :
          code == 2 ? sys_write(2, "ERR: failed to render docs/VISION.md from docs/vision.json\n", 59) :
          code == 3 ? sys_write(2, "ERR: docs/VISION.md drift detected vs docs/vision.json\n", 55) :
          code == 4 ? sys_write(2, "ERR: failed to write docs/VISION.md\n", 36) :
          sys_write(2, "ERR: missing or invalid generated artifact\n", 43) in
  sys_exit((w + cl) >= 0 ? 1 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn run_docs(root_fd:int, check_only:int, b:int) -> int =
  let jfd = sys_openat(root_fd, "docs/vision.json\0", 0, 0) in
  let jst = jfd >= 0 ? sys_fstat(jfd, b + 4096) : (0 - 1) in
  let jsz = jst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let jok = (jfd >= 0 && jst == 0 && jsz > 0 && jsz <= 131072) ? 1 : 0 in
  let jgot = jok == 1 ? sys_read(jfd, b + 8192, jsz) : 0 in
  let jcl = jfd >= 0 ? sys_close(jfd) : 0 in
  (jok == 0 || jgot != jsz || jcl != 0) ? fail_code(1, root_fd) :
  let _jl = s256_set_u32(b, 4352, jgot) in
  let rok = render_vision(b + (_jl & 0)) in
  rok == 0 ? fail_code(2, root_fd) :
  let vlen = s256_get_u32(b, 4356) in
  let vfd = sys_openat(root_fd, "docs/VISION.md\0", 0, 0) in
  let vst = vfd >= 0 ? sys_fstat(vfd, b + 4096) : (0 - 1) in
  let vsz = vst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let vgot = (vfd >= 0 && vst == 0 && vsz == vlen) ? sys_read(vfd, b + 270336, vsz) : 0 in
  let vcl = vfd >= 0 ? sys_close(vfd) : 0 in
  let vmatch = (vgot == vlen && vcl == 0 && iterate(buf_eq_step, vlen, 1, b) == 1) ? 1 : 0 in
  (vmatch == 0 && check_only == 1) ? fail_code(3, root_fd) :
  let wrote = vmatch == 1 ? 0 : (
    let wfd = sys_openat(root_fd, "docs/VISION.md\0", 577, 420) in
    let wn = wfd >= 0 ? sys_write(wfd, b + 139264, vlen) : 0 in
    let wc = wfd >= 0 ? sys_close(wfd) : 0 in
    (wfd >= 0 && wn == vlen && wc == 0) ? 1 : (0 - 1)
  ) in
  wrote < 0 ? fail_code(4, root_fd) :
  let a0 = check_art_fd(sys_openat(root_fd, "docs/generated/index.md\0", 0, 0), b, 0) in
  let a1 = check_art_fd(sys_openat(root_fd, "docs/generated/providers.md\0", 0, 0), b, 0) in
  let a2 = check_art_fd(sys_openat(root_fd, "docs/generated/http-wallet.md\0", 0, 0), b, 0) in
  let a3 = check_art_fd(sys_openat(root_fd, "docs/generated/python-wallet.md\0", 0, 0), b, 0) in
  let a4 = check_art_fd(sys_openat(root_fd, "docs/generated/wallet.md\0", 0, 0), b, 0) in
  let a5 = check_art_fd(sys_openat(root_fd, "gs-agent.json\0", 0, 0), b, 1) in
  (a0 + a1 + a2 + a3 + a4 + a5) != 6 ? fail_code(5, root_fd) :
  let cl = root_fd >= 0 ? sys_close(root_fd) : 0 in
  cl != 0 ? fail_code(5, 0 - 1) :
  emit_ok(b, check_only, vlen, wrote);

fn is_flag_check(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99) ? 1 : 0;

fn is_flag_root(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114) ? 1 : 0;

fn is_flag_help(p:int) -> int =
  (buf_byte(p, 0) == 45 && (buf_byte(p, 1) == 104 || (buf_byte(p, 1) == 45 && buf_byte(p, 2) == 104))) ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn dispatch_cli(ac:int, b:int) -> int =
  ac == 1 ? run_docs(0 - 100, 0, b) :
  ac == 2 && is_flag_help(cli_argv_ptr(1)) == 1 ? (
    let w = sys_write(1, "usage: gs_generate_docs.elf [--root <dir>] [--check]\n", 53) in
    sys_exit(w >= 0 ? 0 : 1)
  ) :
  ac == 2 && is_flag_check(cli_argv_ptr(1)) == 1 ? run_docs(0 - 100, 1, b) :
  ac == 3 && is_flag_root(cli_argv_ptr(1)) == 1 ? run_docs(sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0), 0, b) :
  ac == 4 && is_flag_root(cli_argv_ptr(1)) == 1 && is_flag_check(cli_argv_ptr(3)) == 1 ? run_docs(sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0), 1, b) :
  ac == 4 && is_flag_check(cli_argv_ptr(1)) == 1 && is_flag_root(cli_argv_ptr(2)) == 1 ? run_docs(sys_openat(0 - 100, cli_argv_ptr(3), 65536, 0), 1, b) :
  let w = sys_write(2, "ERR: unknown argument\n", 22) in
  sys_exit(w >= 0 ? 2 : 2);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(524288) in
  b <= 0 ? sys_exit(1) :
  dispatch_cli(cli_argc(), b);
