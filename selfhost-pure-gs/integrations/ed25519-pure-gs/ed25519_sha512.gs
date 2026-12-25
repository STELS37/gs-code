// Pure-GS Zero-Libc SHA-512 (RFC 6234 / FIPS 180-4)
// Uses (hi, lo) u32 pairs stored as signed i32 in linear `ints`.
// Disjoint workspace: s[0..1023]
//   0..15    : chaining value H[0..7] (hi, lo)
//   16..31   : working state a..h (hi, lo)
//   32..63   : rolling message schedule W[0..15] (hi, lo)
//   64..223  : round constants K[0..79] (hi, lo)
//   224..287 : output digest bytes (64 B, big-endian)
//   288..415 : 128-byte block buffer / padding scratch
//   416      : ok flag (1=ok, 0=err)
//   417      : saved msg_off
//   418      : saved msg_len
//   419      : current block offset
//   420      : num blocks
//   512..1023: staged message bytes (up to 512 B)
import std/binary

fn s512_i32(x:int) -> int =
  let v = u32(x) in v >= 2147483648 ? v - 4294967296 : v;

fn s512_get(s:ints, i:int) -> int = u32(ints_get(s, i, 0));

fn s512_set64(s:ints, off:int, hi:int, lo:int) -> ints =
  ints_set(ints_set(s, off, s512_i32(hi)), off + 1, s512_i32(lo));

fn s512_add_lo(a_lo:int, b_lo:int) -> int = u32_add(a_lo, b_lo);
fn s512_add_hi(a_hi:int, a_lo:int, b_hi:int, b_lo:int) -> int =
  u32_add(u32_add(a_hi, b_hi), u32(u32_add(a_lo, b_lo)) < u32(a_lo) ? 1 : 0);

fn s512_rotr_hi(hi:int, lo:int, n:int) -> int =
  n == 32 ? lo :
  n < 32 ? u32_or(u32_shr(hi, n), u32_shl(lo, 32 - n)) :
  u32_or(u32_shr(lo, n - 32), u32_shl(hi, 64 - n));

fn s512_rotr_lo(hi:int, lo:int, n:int) -> int =
  n == 32 ? hi :
  n < 32 ? u32_or(u32_shr(lo, n), u32_shl(hi, 32 - n)) :
  u32_or(u32_shr(hi, n - 32), u32_shl(lo, 64 - n));

fn s512_shr_hi(hi:int, n:int) -> int = u32_shr(hi, n);
fn s512_shr_lo(hi:int, lo:int, n:int) -> int = u32_or(u32_shr(lo, n), u32_shl(hi, 32 - n));

fn s512_xor3(a:int, b:int, c:int) -> int = u32_xor(u32_xor(a, b), c);
fn s512_ch(e:int, f:int, g:int) -> int = u32_xor(g, u32_and(e, u32_xor(f, g)));
fn s512_maj(a:int, b:int, c:int) -> int = u32_or(u32_and(a, b), u32_and(c, u32_or(a, b)));

fn s512_big0_hi(h:int, l:int) -> int =
  s512_xor3(s512_rotr_hi(h, l, 28), s512_rotr_hi(h, l, 34), s512_rotr_hi(h, l, 39));
fn s512_big0_lo(h:int, l:int) -> int =
  s512_xor3(s512_rotr_lo(h, l, 28), s512_rotr_lo(h, l, 34), s512_rotr_lo(h, l, 39));

fn s512_big1_hi(h:int, l:int) -> int =
  s512_xor3(s512_rotr_hi(h, l, 14), s512_rotr_hi(h, l, 18), s512_rotr_hi(h, l, 41));
fn s512_big1_lo(h:int, l:int) -> int =
  s512_xor3(s512_rotr_lo(h, l, 14), s512_rotr_lo(h, l, 18), s512_rotr_lo(h, l, 41));

fn s512_sml0_hi(h:int, l:int) -> int =
  s512_xor3(s512_rotr_hi(h, l, 1), s512_rotr_hi(h, l, 8), s512_shr_hi(h, 7));
fn s512_sml0_lo(h:int, l:int) -> int =
  s512_xor3(s512_rotr_lo(h, l, 1), s512_rotr_lo(h, l, 8), s512_shr_lo(h, l, 7));

fn s512_sml1_hi(h:int, l:int) -> int =
  s512_xor3(s512_rotr_hi(h, l, 19), s512_rotr_hi(h, l, 61), s512_shr_hi(h, 6));
fn s512_sml1_lo(h:int, l:int) -> int =
  s512_xor3(s512_rotr_lo(h, l, 19), s512_rotr_lo(h, l, 61), s512_shr_lo(h, l, 6));

fn sha512_k_hi_0(i:int) -> int =
  i==0?1116352408:i==1?1899447441:i==2?3049323471:i==3?3921009573:i==4?961987163:i==5?1508970993:i==6?2453635748:i==7?2870763221:i==8?3624381080:i==9?310598401:i==10?607225278:i==11?1426881987:i==12?1925078388:i==13?2162078206:i==14?2614888103:i==15?3248222580:i==16?3835390401:i==17?4022224774:i==18?264347078:604807628;

fn sha512_k_hi_1(i:int) -> int =
  i==20?770255983:i==21?1249150122:i==22?1555081692:i==23?1996064986:i==24?2554220882:i==25?2821834349:i==26?2952996808:i==27?3210313671:i==28?3336571891:i==29?3584528711:i==30?113926993:i==31?338241895:i==32?666307205:i==33?773529912:i==34?1294757372:i==35?1396182291:i==36?1695183700:i==37?1986661051:i==38?2177026350:2456956037;

fn sha512_k_hi_2(i:int) -> int =
  i==40?2730485921:i==41?2820302411:i==42?3259730800:i==43?3345764771:i==44?3516065817:i==45?3600352804:i==46?4094571909:i==47?275423344:i==48?430227734:i==49?506948616:i==50?659060556:i==51?883997877:i==52?958139571:i==53?1322822218:i==54?1537002063:i==55?1747873779:i==56?1955562222:i==57?2024104815:i==58?2227730452:2361852424;

fn sha512_k_hi_3(i:int) -> int =
  i==60?2428436474:i==61?2756734187:i==62?3204031479:i==63?3329325298:i==64?3391569614:i==65?3515267271:i==66?3940187606:i==67?4118630271:i==68?116418474:i==69?174292421:i==70?289380356:i==71?460393269:i==72?685471733:i==73?852142971:i==74?1017036298:i==75?1126000580:i==76?1288033470:i==77?1501505948:i==78?1607167915:1816402316;

fn sha512_k_hi(i:int) -> int =
  i < 20 ? sha512_k_hi_0(i) :
  i < 40 ? sha512_k_hi_1(i) :
  i < 60 ? sha512_k_hi_2(i) : sha512_k_hi_3(i);

fn sha512_k_lo_0(i:int) -> int =
  i==0?3609767458:i==1?602891725:i==2?3964484399:i==3?2173295548:i==4?4081628472:i==5?3053834265:i==6?2937671579:i==7?3664609560:i==8?2734883394:i==9?1164996542:i==10?1323610764:i==11?3590304994:i==12?4068182383:i==13?991336113:i==14?633803317:i==15?3479774868:i==16?2666613458:i==17?944711139:i==18?2341262773:2007800933;

fn sha512_k_lo_1(i:int) -> int =
  i==20?1495990901:i==21?1856431235:i==22?3175218132:i==23?2198950837:i==24?3999719339:i==25?766784016:i==26?2566594879:i==27?3203337956:i==28?1034457026:i==29?2466948901:i==30?3758326383:i==31?168717936:i==32?1188179964:i==33?1546045734:i==34?1522805485:i==35?2643833823:i==36?2343527390:i==37?1014477480:i==38?1206759142:344077627;

fn sha512_k_lo_2(i:int) -> int =
  i==40?1290863460:i==41?3158454273:i==42?3505952657:i==43?106217008:i==44?3606008344:i==45?1432725776:i==46?1467031594:i==47?851169720:i==48?3100823752:i==49?1363258195:i==50?3750685593:i==51?3785050280:i==52?3318307427:i==53?3812723403:i==54?2003034995:i==55?3602036899:i==56?1575990012:i==57?1125592928:i==58?2716904306:442776044;

fn sha512_k_lo_3(i:int) -> int =
  i==60?593698344:i==61?3733110249:i==62?2999351573:i==63?3815920427:i==64?3928383900:i==65?566280711:i==66?3454069534:i==67?4000239992:i==68?1914138554:i==69?2731055270:i==70?3203993006:i==71?320620315:i==72?587496836:i==73?1086792851:i==74?365543100:i==75?2618297676:i==76?3409855158:i==77?4234509866:i==78?987167468:1246189591;

fn sha512_k_lo(i:int) -> int =
  i < 20 ? sha512_k_lo_0(i) :
  i < 40 ? sha512_k_lo_1(i) :
  i < 60 ? sha512_k_lo_2(i) : sha512_k_lo_3(i);


fn s512_init_iv(s:ints) -> ints =
  let s0 = s512_set64(s, 0, 1779033703, 4089235720) in
  let s1 = s512_set64(s0, 2, 3144134277, 2227873595) in
  let s2 = s512_set64(s1, 4, 1013904242, 4271175723) in
  let s3 = s512_set64(s2, 6, 2773480762, 1595750129) in
  let s4 = s512_set64(s3, 8, 1359893119, 2917565137) in
  let s5 = s512_set64(s4, 10, 2600822924, 725511199) in
  let s6 = s512_set64(s5, 12, 528734635, 4215389547) in
  s512_set64(s6, 14, 1541459225, 327033209);

fn s512_init_k_step(s:ints, i:int) -> ints =
  s512_set64(s, 64 + i * 2, sha512_k_hi(i), sha512_k_lo(i));

fn s512_init(s:ints) -> ints =
  iterate(s512_init_k_step, 80, s512_init_iv(s));

fn s512_load_w_step(s:ints, i:int) -> ints =
  let o = 288 + i * 8 in
  let b0 = u32_and(ints_get(s, o, 0), 255) in
  let b1 = u32_and(ints_get(s, o + 1, 0), 255) in
  let b2 = u32_and(ints_get(s, o + 2, 0), 255) in
  let b3 = u32_and(ints_get(s, o + 3, 0), 255) in
  let b4 = u32_and(ints_get(s, o + 4, 0), 255) in
  let b5 = u32_and(ints_get(s, o + 5, 0), 255) in
  let b6 = u32_and(ints_get(s, o + 6, 0), 255) in
  let b7 = u32_and(ints_get(s, o + 7, 0), 255) in
  let hi = u32_or(u32_or(u32_shl(b0, 24), u32_shl(b1, 16)), u32_or(u32_shl(b2, 8), b3)) in
  let lo = u32_or(u32_or(u32_shl(b4, 24), u32_shl(b5, 16)), u32_or(u32_shl(b6, 8), b7)) in
  s512_set64(s, 32 + i * 2, hi, lo);

fn s512_begin_step(s:ints, i:int) -> ints =
  ints_set(s, 16 + i, ints_get(s, i, 0));

fn s512_sched_word(s:ints, i:int) -> ints =
  let j = u32_and(i, 15) in
  let i2 = u32_and(i - 2, 15) in
  let i7 = u32_and(i - 7, 15) in
  let i15 = u32_and(i - 15, 15) in
  let w2h = s512_get(s, 32 + i2 * 2) in
  let w2l = s512_get(s, 32 + i2 * 2 + 1) in
  let w7h = s512_get(s, 32 + i7 * 2) in
  let w7l = s512_get(s, 32 + i7 * 2 + 1) in
  let w15h = s512_get(s, 32 + i15 * 2) in
  let w15l = s512_get(s, 32 + i15 * 2 + 1) in
  let wjh = s512_get(s, 32 + j * 2) in
  let wjl = s512_get(s, 32 + j * 2 + 1) in
  let s1h = s512_sml1_hi(w2h, w2l) in
  let s1l = s512_sml1_lo(w2h, w2l) in
  let s0h = s512_sml0_hi(w15h, w15l) in
  let s0l = s512_sml0_lo(w15h, w15l) in
  let p1l = s512_add_lo(s1l, w7l) in
  let p1h = s512_add_hi(s1h, s1l, w7h, w7l) in
  let p2l = s512_add_lo(s0l, wjl) in
  let p2h = s512_add_hi(s0h, s0l, wjh, wjl) in
  let wl = s512_add_lo(p1l, p2l) in
  let wh = s512_add_hi(p1h, p1l, p2h, p2l) in
  s512_set64(s, 32 + j * 2, wh, wl);

fn s512_round_core(s0:ints, i:int) -> ints =
  let j = u32_and(i, 15) in
  let wh = s512_get(s0, 32 + j * 2) in
  let wl = s512_get(s0, 32 + j * 2 + 1) in
  let kh = s512_get(s0, 64 + i * 2) in
  let kl = s512_get(s0, 64 + i * 2 + 1) in
  let ah = s512_get(s0, 16) in
  let al = s512_get(s0, 17) in
  let bh = s512_get(s0, 18) in
  let bl = s512_get(s0, 19) in
  let ch = s512_get(s0, 20) in
  let cl = s512_get(s0, 21) in
  let dh = s512_get(s0, 22) in
  let dl = s512_get(s0, 23) in
  let eh = s512_get(s0, 24) in
  let el = s512_get(s0, 25) in
  let fh = s512_get(s0, 26) in
  let fl = s512_get(s0, 27) in
  let gh = s512_get(s0, 28) in
  let gl = s512_get(s0, 29) in
  let hh = s512_get(s0, 30) in
  let hl = s512_get(s0, 31) in
  let b1h = s512_big1_hi(eh, el) in
  let b1l = s512_big1_lo(eh, el) in
  let chh = s512_ch(eh, fh, gh) in
  let chl = s512_ch(el, fl, gl) in
  let t1al = s512_add_lo(hl, b1l) in
  let t1ah = s512_add_hi(hh, hl, b1h, b1l) in
  let t1bl = s512_add_lo(t1al, chl) in
  let t1bh = s512_add_hi(t1ah, t1al, chh, chl) in
  let t1cl = s512_add_lo(t1bl, kl) in
  let t1ch = s512_add_hi(t1bh, t1bl, kh, kl) in
  let t1l = s512_add_lo(t1cl, wl) in
  let t1h = s512_add_hi(t1ch, t1cl, wh, wl) in
  let b0h = s512_big0_hi(ah, al) in
  let b0l = s512_big0_lo(ah, al) in
  let mjh = s512_maj(ah, bh, ch) in
  let mjl = s512_maj(al, bl, cl) in
  let t2l = s512_add_lo(b0l, mjl) in
  let t2h = s512_add_hi(b0h, b0l, mjh, mjl) in
  let neh = s512_add_hi(dh, dl, t1h, t1l) in
  let nel = s512_add_lo(dl, t1l) in
  let nah = s512_add_hi(t1h, t1l, t2h, t2l) in
  let nal = s512_add_lo(t1l, t2l) in
  let s1 = s512_set64(s0, 30, gh, gl) in
  let s2 = s512_set64(s1, 28, fh, fl) in
  let s3 = s512_set64(s2, 26, eh, el) in
  let s4 = s512_set64(s3, 24, neh, nel) in
  let s5 = s512_set64(s4, 22, ch, cl) in
  let s6 = s512_set64(s5, 20, bh, bl) in
  let s7 = s512_set64(s6, 18, ah, al) in
  s512_set64(s7, 16, nah, nal);

fn s512_round_step(s:ints, i:int) -> ints =
  i < 16 ? s512_round_core(s, i) : s512_round_core(s512_sched_word(s, i), i);

fn s512_add_h_step(s:ints, i:int) -> ints =
  let ah = s512_get(s, i * 2) in
  let al = s512_get(s, i * 2 + 1) in
  let bh = s512_get(s, 16 + i * 2) in
  let bl = s512_get(s, 16 + i * 2 + 1) in
  s512_set64(s, i * 2, s512_add_hi(ah, al, bh, bl), s512_add_lo(al, bl));

fn s512_compress_buf(s:ints) -> ints =
  let s0 = iterate(s512_load_w_step, 16, s) in
  let s1 = iterate(s512_begin_step, 16, s0) in
  let s2 = iterate(s512_round_step, 80, s1) in
  iterate(s512_add_h_step, 8, s2);

fn s512_fill_block_step(s:ints, i:int) -> ints =
  let msg_len = ints_get(s, 418, 0) in
  let blk = ints_get(s, 419, 0) in
  let nblk = ints_get(s, 420, 0) in
  let pos = blk * 128 + i in
  let bit_len = msg_len * 8 in
  let v =
    pos < msg_len ? (ints_get(s, 512 + pos, 0) & 255) :
    pos == msg_len ? 128 :
    (blk == nblk - 1 && i >= 124) ?
      u32_and(u32_shr(bit_len, (127 - i) * 8), 255) :
    0 in
  ints_set(s, 288 + i, v);

fn s512_block_step(s:ints, blk:int) -> ints =
  let s0 = ints_set(s, 419, blk) in
  let s1 = iterate(s512_fill_block_step, 128, s0) in
  s512_compress_buf(s1);

fn s512_emit_word_step(s:ints, i:int) -> ints =
  let hi = s512_get(s, i * 2) in
  let lo = s512_get(s, i * 2 + 1) in
  let o = 224 + i * 8 in
  let s0 = ints_set(s, o + 0, u32_and(u32_shr(hi, 24), 255)) in
  let s1 = ints_set(s0, o + 1, u32_and(u32_shr(hi, 16), 255)) in
  let s2 = ints_set(s1, o + 2, u32_and(u32_shr(hi, 8), 255)) in
  let s3 = ints_set(s2, o + 3, u32_and(hi, 255)) in
  let s4 = ints_set(s3, o + 4, u32_and(u32_shr(lo, 24), 255)) in
  let s5 = ints_set(s4, o + 5, u32_and(u32_shr(lo, 16), 255)) in
  let s6 = ints_set(s5, o + 6, u32_and(u32_shr(lo, 8), 255)) in
  ints_set(s6, o + 7, u32_and(lo, 255));

fn s512_stage_step(s:ints, i:int, src:int) -> ints =
  ints_set(s, 512 + i, ints_get(s, src + i, 0) & 255);

fn s512_copy_out_step(s:ints, i:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, 224 + i, 0) & 255);

// Public API: compute SHA-512 of s[msg_off .. msg_off+msg_len) -> s[out_off .. out_off+64)
// Supports msg_len in 0..512 bytes.
fn ed_sha512(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  (msg_len < 0 || msg_len > 512) ? ints_set(s, 416, 0) :
  let nblk = (msg_len + 17 + 127) / 128 in
  let s0 = s512_init(s) in
  let s1 = ints_set(ints_set(ints_set(s0, 416, 1), 418, msg_len), 420, nblk) in
  let s2 = msg_len == 0 ? s1 : iterate(s512_stage_step, msg_len, s1, msg_off) in
  let s3 = iterate(s512_block_step, nblk, s2) in
  let s4 = iterate(s512_emit_word_step, 8, s3) in
  iterate(s512_copy_out_step, 64, s4, out_off);
