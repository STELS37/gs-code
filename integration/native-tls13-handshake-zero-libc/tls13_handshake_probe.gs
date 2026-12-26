// Pure-GS zero-libc RFC 8446 / RFC 8448 TLS 1.3 handshake & record-layer probe.
// Replaces integration/native-tls13-handshake-zero-libc/tls13_handshake_probe.c.

effect(mmap)
fn rd8(b:int, o:int) -> int =
  buf_byte(b, o);

effect(mmap)
fn wr8(b:int, o:int, v:int) -> int =
  buf_set_byte(b, o, v & 255);

effect(mmap)
fn rd32(b:int, o:int) -> int =
  (buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24)) & 4294967295;

effect(mmap)
fn wr32(b:int, o:int, v:int) -> int =
  let _s0 = wr8(b, o, v) in (_s0 != 999999999 ? (let _s1 = wr8(b, o + 1, v >> 8) in (_s1 != 999999999 ? (let _s2 = wr8(b, o + 2, v >> 16) in (_s2 != 999999999 ? (let _s3 = wr8(b, o + 3, v >> 24) in (_s3 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn rd32be(b:int, o:int) -> int =
  ((buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3)) & 4294967295;

effect(mmap)
fn wr32be(b:int, o:int, v:int) -> int =
  let _s0 = wr8(b, o, v >> 24) in (_s0 != 999999999 ? (let _s1 = wr8(b, o + 1, v >> 16) in (_s1 != 999999999 ? (let _s2 = wr8(b, o + 2, v >> 8) in (_s2 != 999999999 ? (let _s3 = wr8(b, o + 3, v) in (_s3 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn rd16be(b:int, o:int) -> int =
  (buf_byte(b, o) << 8) | buf_byte(b, o + 1);

effect(mmap)
fn wr16be(b:int, o:int, v:int) -> int =
  let _s0 = wr8(b, o, v >> 8) in (_s0 != 999999999 ? (let _s1 = wr8(b, o + 1, v) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn rd24be(b:int, o:int) -> int =
  (buf_byte(b, o) << 16) | (buf_byte(b, o + 1) << 8) | buf_byte(b, o + 2);

effect(mmap)
fn wr24be(b:int, o:int, v:int) -> int =
  let _s0 = wr8(b, o, v >> 16) in (_s0 != 999999999 ? (let _s1 = wr8(b, o + 1, v >> 8) in (_s1 != 999999999 ? (let _s2 = wr8(b, o + 2, v) in (_s2 != 999999999 ? (b) : 0)) : 0)) : 0);

effect(mmap)
fn rd64(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24) | (buf_byte(b, o + 4) << 32) | (buf_byte(b, o + 5) << 40) | (buf_byte(b, o + 6) << 48) | (buf_byte(b, o + 7) << 56);

effect(mmap)
fn wr64(b:int, o:int, v:int) -> int =
  let _s0 = wr8(b, o, v) in (_s0 != 999999999 ? (let _s1 = wr8(b, o + 1, v >> 8) in (_s1 != 999999999 ? (let _s2 = wr8(b, o + 2, v >> 16) in (_s2 != 999999999 ? (let _s3 = wr8(b, o + 3, v >> 24) in (_s3 != 999999999 ? (let _s4 = wr8(b, o + 4, v >> 32) in (_s4 != 999999999 ? (let _s5 = wr8(b, o + 5, v >> 40) in (_s5 != 999999999 ? (let _s6 = wr8(b, o + 6, v >> 48) in (_s6 != 999999999 ? (let _s7 = wr8(b, o + 7, v >> 56) in (_s7 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

fn u32(x:int) -> int =
  x & 4294967295;

fn rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in ((u >> n) | (u << (32 - n))) & 4294967295;

effect(mmap)
fn mem_zero_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16496) in
  let n = rd64(b, 16336) in
  (i < n ? (
  let _s0 = wr8(b, rd64(b, 16376) + i, 0) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16496, i + 1) in (_s1 != 999999999 ? (b) : 0)) : 0)
  ) : b);

effect(mmap)
fn mem_zero(b:int, dst:int, n:int) -> int =
  let _s0 = wr64(b, 16376, dst) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16336, n) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16496, 0) in (_s2 != 999999999 ? (let _s3 = iterate(mem_zero_step, n, b) in (_s3 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn mem_copy_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16496) in
  let n = rd64(b, 16336) in
  (i < n ? (
    let v = rd8(b, rd64(b, 16368) + i) in
  let _s0 = wr8(b, rd64(b, 16376) + i, v) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16496, i + 1) in (_s1 != 999999999 ? (b) : 0)) : 0)
  ) : b);

effect(mmap)
fn mem_copy(b:int, dst:int, src:int, n:int) -> int =
  let _s0 = wr64(b, 16376, dst) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16368, src) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16336, n) in (_s2 != 999999999 ? (let _s3 = wr64(b, 16496, 0) in (_s3 != 999999999 ? (let _s4 = iterate(mem_copy_step, n, b) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn mem_eq_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16496) in
  let n = rd64(b, 16336) in
  (i < n ? (
    let a = rd8(b, rd64(b, 16368) + i) in
    let c = rd8(b, rd64(b, 16376) + i) in
  let _s0 = (a != c ? wr64(b, 16360, 0) : 0) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16496, i + 1) in (_s1 != 999999999 ? (b) : 0)) : 0)
  ) : b);

effect(mmap)
fn mem_eq(b:int, a:int, c:int, n:int) -> int =
  let _s0 = wr64(b, 16368, a) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16376, c) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16336, n) in (_s2 != 999999999 ? (let _s3 = wr64(b, 16496, 0) in (_s3 != 999999999 ? (let _s4 = wr64(b, 16360, 1) in (_s4 != 999999999 ? (let _s5 = iterate(mem_eq_step, n, b) in (_s5 != 999999999 ? (rd64(b, 16360)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_sbox(b:int) -> int =
  let _s0 = wr32(b, 0, 2071428195) in (_s0 != 999999999 ? (let _s1 = wr32(b, 4, 3312413682) in (_s1 != 999999999 ? (let _s2 = wr64(b, 8, 8551165804142854448) in (_s2 != 999999999 ? (let _s3 = wr32(b, 16, 2110358218) in (_s3 != 999999999 ? (let _s4 = wr32(b, 20, 4031207930) in (_s4 != 999999999 ? (let _s5 = wr32(b, 24, 2946684077) in (_s5 != 999999999 ? (let _s6 = wr32(b, 28, 3228738716) in (_s6 != 999999999 ? (let _s7 = wr32(b, 32, 647232951) in (_s7 != 999999999 ? (let _s8 = wr32(b, 36, 3438755638) in (_s8 != 999999999 ? (let _s9 = wr64(b, 40, 1527239732556571956) in (_s9 != 999999999 ? (let _s10 = wr32(b, 48, 3273901828) in (_s10 != 999999999 ? (let _s11 = wr32(b, 52, 2584057368) in (_s11 != 999999999 ? (let _s12 = wr64(b, 56, 8480884942362907143) in (_s12 != 999999999 ? (let _s13 = wr32(b, 64, 439124745) in (_s13 != 999999999 ? (let _s14 = wr32(b, 68, 2690280987) in (_s14 != 999999999 ? (let _s15 = wr32(b, 72, 3017161554) in (_s15 != 999999999 ? (let _s16 = wr32(b, 76, 2217730857) in (_s16 != 999999999 ? (let _s17 = wr64(b, 80, 6607339346674635091) in (_s17 != 999999999 ? (let _s18 = wr32(b, 88, 968805226) in (_s18 != 999999999 ? (let _s19 = wr32(b, 92, 3478670410) in (_s19 != 999999999 ? (let _s20 = wr32(b, 96, 4222283728) in (_s20 != 999999999 ? (let _s21 = wr32(b, 100, 2234731843) in (_s21 != 999999999 ? (let _s22 = wr32(b, 104, 2130901317) in (_s22 != 999999999 ? (let _s23 = wr32(b, 108, 2829007952) in (_s23 != 999999999 ? (let _s24 = wr32(b, 112, 2403378001) in (_s24 != 999999999 ? (let _s25 = wr32(b, 116, 4114128274) in (_s25 != 999999999 ? (let _s26 = wr32(b, 120, 567981756) in (_s26 != 999999999 ? (let _s27 = wr32(b, 124, 3539205904) in (_s27 != 999999999 ? (let _s28 = wr64(b, 128, 1676631399527025869) in (_s28 != 999999999 ? (let _s29 = wr64(b, 136, 8293762873889302468) in (_s29 != 999999999 ? (let _s30 = wr32(b, 144, 3696197984) in (_s30 != 999999999 ? (let _s31 = wr32(b, 148, 2291149346) in (_s31 != 999999999 ? (let _s32 = wr32(b, 152, 347663942) in (_s32 != 999999999 ? (let _s33 = wr32(b, 156, 3674955486) in (_s33 != 999999999 ? (let _s34 = wr64(b, 160, 6639438661424919264) in (_s34 != 999999999 ? (let _s35 = wr64(b, 168, 8783309624937599938) in (_s35 != 999999999 ? (let _s36 = wr32(b, 176, 1832372455) in (_s36 != 999999999 ? (let _s37 = wr32(b, 180, 2840515981) in (_s37 != 999999999 ? (let _s38 = wr64(b, 184, 625571976403244652) in (_s38 != 999999999 ? (let _s39 = wr32(b, 192, 774207674) in (_s39 != 999999999 ? (let _s40 = wr32(b, 196, 3333727772) in (_s40 != 999999999 ? (let _s41 = wr32(b, 200, 527752680) in (_s41 != 999999999 ? (let _s42 = wr32(b, 204, 2324413771) in (_s42 != 999999999 ? (let _s43 = wr64(b, 208, 1078052770297495152) in (_s43 != 999999999 ? (let _s44 = wr32(b, 216, 3109500257) in (_s44 != 999999999 ? (let _s45 = wr32(b, 220, 2652750214) in (_s45 != 999999999 ? (let _s46 = wr32(b, 224, 295237857) in (_s46 != 999999999 ? (let _s47 = wr32(b, 228, 2492389737) in (_s47 != 999999999 ? (let _s48 = wr32(b, 232, 3917946523) in (_s48 != 999999999 ? (let _s49 = wr32(b, 236, 3743962574) in (_s49 != 999999999 ? (let _s50 = wr64(b, 240, 7512820836647674252) in (_s50 != 999999999 ? (let _s51 = wr64(b, 248, 1637996004624931137) in (_s51 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_sha_k(b:int) -> int =
  let _s0 = wr64(b, 256, 8158064640682241944) in (_s0 != 999999999 ? (let _s1 = wr32(b, 264, 3049323471) in (_s1 != 999999999 ? (let _s2 = wr32(b, 268, 3921009573) in (_s2 != 999999999 ? (let _s3 = wr64(b, 272, 6480981066509632091) in (_s3 != 999999999 ? (let _s4 = wr32(b, 280, 2453635748) in (_s4 != 999999999 ? (let _s5 = wr32(b, 284, 2870763221) in (_s5 != 999999999 ? (let _s6 = wr64(b, 288, 1334009978109274776) in (_s6 != 999999999 ? (let _s7 = wr64(b, 296, 6128411470023722430) in (_s7 != 999999999 ? (let _s8 = wr32(b, 304, 1925078388) in (_s8 != 999999999 ? (let _s9 = wr32(b, 308, 2162078206) in (_s9 != 999999999 ? (let _s10 = wr32(b, 312, 2614888103) in (_s10 != 999999999 ? (let _s11 = wr32(b, 316, 3248222580) in (_s11 != 999999999 ? (let _s12 = wr32(b, 320, 3835390401) in (_s12 != 999999999 ? (let _s13 = wr32(b, 324, 4022224774) in (_s13 != 999999999 ? (let _s14 = wr64(b, 328, 2597628982895680966) in (_s14 != 999999999 ? (let _s15 = wr64(b, 336, 5365058922554666095) in (_s15 != 999999999 ? (let _s16 = wr64(b, 344, 8573033837115779548) in (_s16 != 999999999 ? (let _s17 = wr32(b, 352, 2554220882) in (_s17 != 999999999 ? (let _s18 = wr32(b, 356, 2821834349) in (_s18 != 999999999 ? (let _s19 = wr32(b, 360, 2952996808) in (_s19 != 999999999 ? (let _s20 = wr32(b, 364, 3210313671) in (_s20 != 999999999 ? (let _s21 = wr32(b, 368, 3336571891) in (_s21 != 999999999 ? (let _s22 = wr32(b, 372, 3584528711) in (_s22 != 999999999 ? (let _s23 = wr64(b, 376, 1452737877275992913) in (_s23 != 999999999 ? (let _s24 = wr64(b, 384, 3322285675184065157) in (_s24 != 999999999 ? (let _s25 = wr64(b, 392, 5996557280394112508) in (_s25 != 999999999 ? (let _s26 = wr64(b, 400, 8532644243977171796) in (_s26 != 999999999 ? (let _s27 = wr32(b, 408, 2177026350) in (_s27 != 999999999 ? (let _s28 = wr32(b, 412, 2456956037) in (_s28 != 999999999 ? (let _s29 = wr32(b, 416, 2730485921) in (_s29 != 999999999 ? (let _s30 = wr32(b, 420, 2820302411) in (_s30 != 999999999 ? (let _s31 = wr32(b, 424, 3259730800) in (_s31 != 999999999 ? (let _s32 = wr32(b, 428, 3345764771) in (_s32 != 999999999 ? (let _s33 = wr32(b, 432, 3516065817) in (_s33 != 999999999 ? (let _s34 = wr32(b, 436, 3600352804) in (_s34 != 999999999 ? (let _s35 = wr64(b, 440, 1182934259129529733) in (_s35 != 999999999 ? (let _s36 = wr64(b, 448, 2177327726902690070) in (_s36 != 999999999 ? (let _s37 = wr64(b, 456, 3796741972107491148) in (_s37 != 999999999 ? (let _s38 = wr64(b, 464, 5681478165690322099) in (_s38 != 999999999 ? (let _s39 = wr64(b, 472, 7507060719877933647) in (_s39 != 999999999 ? (let _s40 = wr64(b, 480, 8693463986056692462) in (_s40 != 999999999 ? (let _s41 = wr32(b, 488, 2227730452) in (_s41 != 999999999 ? (let _s42 = wr32(b, 492, 2361852424) in (_s42 != 999999999 ? (let _s43 = wr32(b, 496, 2428436474) in (_s43 != 999999999 ? (let _s44 = wr32(b, 500, 2756734187) in (_s44 != 999999999 ? (let _s45 = wr32(b, 504, 3204031479) in (_s45 != 999999999 ? (let _s46 = wr32(b, 508, 3329325298) in (_s46 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_rcon(b:int) -> int =
  let _s0 = wr8(b, 512, 1) in (_s0 != 999999999 ? (let _s1 = wr8(b, 513, 2) in (_s1 != 999999999 ? (let _s2 = wr8(b, 514, 4) in (_s2 != 999999999 ? (let _s3 = wr8(b, 515, 8) in (_s3 != 999999999 ? (let _s4 = wr8(b, 516, 16) in (_s4 != 999999999 ? (let _s5 = wr8(b, 517, 32) in (_s5 != 999999999 ? (let _s6 = wr8(b, 518, 64) in (_s6 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_hrr_rand(b:int) -> int =
  let _s0 = wr64(b, 528, 1252452481681400271) in (_s0 != 999999999 ? (let _s1 = wr32(b, 536, 42737086) in (_s1 != 999999999 ? (let _s2 = wr32(b, 540, 2444780830) in (_s2 != 999999999 ? (let _s3 = wr64(b, 544, 6813026469335376578) in (_s3 != 999999999 ? (let _s4 = wr32(b, 552, 3792281095) in (_s4 != 999999999 ? (let _s5 = wr32(b, 556, 2620631240) in (_s5 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_sha_h0(b:int) -> int =
  let _s0 = wr32(b, 560, 1779033703) in (_s0 != 999999999 ? (let _s1 = wr32(b, 564, 3144134277) in (_s1 != 999999999 ? (let _s2 = wr32(b, 568, 1013904242) in (_s2 != 999999999 ? (let _s3 = wr32(b, 572, 2773480762) in (_s3 != 999999999 ? (let _s4 = wr32(b, 576, 1359893119) in (_s4 != 999999999 ? (let _s5 = wr32(b, 580, 2600822924) in (_s5 != 999999999 ? (let _s6 = wr64(b, 584, 6620516960021240235) in (_s6 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_hrr_magic(b:int) -> int =
  let _s0 = wr64(b, 13000, 8387200519561307464) in (_s0 != 999999999 ? (let _s1 = wr64(b, 13008, 8315181416901146994) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13016, 116) in (_s2 != 999999999 ? (b) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_derived(b:int) -> int =
  let _s0 = wr8(b, 13024, 100) in (_s0 != 999999999 ? (let _s1 = wr8(b, 13025, 101) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13026, 114) in (_s2 != 999999999 ? (let _s3 = wr8(b, 13027, 105) in (_s3 != 999999999 ? (let _s4 = wr8(b, 13028, 118) in (_s4 != 999999999 ? (let _s5 = wr8(b, 13029, 101) in (_s5 != 999999999 ? (let _s6 = wr8(b, 13030, 100) in (_s6 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_c_hs(b:int) -> int =
  let _s0 = wr64(b, 13032, 7021802451748003939) in (_s0 != 999999999 ? (let _s1 = wr8(b, 13040, 102) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13041, 102) in (_s2 != 999999999 ? (let _s3 = wr8(b, 13042, 105) in (_s3 != 999999999 ? (let _s4 = wr8(b, 13043, 99) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_s_hs(b:int) -> int =
  let _s0 = wr64(b, 13048, 7021802451748003955) in (_s0 != 999999999 ? (let _s1 = wr8(b, 13056, 102) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13057, 102) in (_s2 != 999999999 ? (let _s3 = wr8(b, 13058, 105) in (_s3 != 999999999 ? (let _s4 = wr8(b, 13059, 99) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_c_ap(b:int) -> int =
  let _s0 = wr64(b, 13064, 7021802451697213539) in (_s0 != 999999999 ? (let _s1 = wr8(b, 13072, 102) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13073, 102) in (_s2 != 999999999 ? (let _s3 = wr8(b, 13074, 105) in (_s3 != 999999999 ? (let _s4 = wr8(b, 13075, 99) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_s_ap(b:int) -> int =
  let _s0 = wr64(b, 13080, 7021802451697213555) in (_s0 != 999999999 ? (let _s1 = wr8(b, 13088, 102) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13089, 102) in (_s2 != 999999999 ? (let _s3 = wr8(b, 13090, 105) in (_s3 != 999999999 ? (let _s4 = wr8(b, 13091, 99) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_key(b:int) -> int =
  let _s0 = wr8(b, 13096, 107) in (_s0 != 999999999 ? (let _s1 = wr8(b, 13097, 101) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13098, 121) in (_s2 != 999999999 ? (b) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_iv(b:int) -> int =
  let _s0 = wr8(b, 13104, 105) in (_s0 != 999999999 ? (let _s1 = wr8(b, 13105, 118) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn init_str_finished(b:int) -> int =
  let _s0 = wr64(b, 13112, 7234303221339941222) in (_s0 != 999999999 ? (b) : 0);

effect(mmap)
fn init_str_tls13_pfx(b:int) -> int =
  let _s0 = wr8(b, 13120, 116) in (_s0 != 999999999 ? (let _s1 = wr8(b, 13121, 108) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13122, 115) in (_s2 != 999999999 ? (let _s3 = wr8(b, 13123, 49) in (_s3 != 999999999 ? (let _s4 = wr8(b, 13124, 51) in (_s4 != 999999999 ? (let _s5 = wr8(b, 13125, 32) in (_s5 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_msg0(b:int) -> int =
  let _s0 = wr64(b, 13128, 7018130145941931335) in (_s0 != 999999999 ? (let _s1 = wr64(b, 13136, 5788344089836024940) in (_s1 != 999999999 ? (let _s2 = wr64(b, 13144, 724246166852481327) in (_s2 != 999999999 ? (b) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_msg1(b:int) -> int =
  let _s0 = wr8(b, 13152, 112) in (_s0 != 999999999 ? (let _s1 = wr8(b, 13153, 111) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13154, 110) in (_s2 != 999999999 ? (let _s3 = wr8(b, 13155, 103) in (_s3 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_out_pfx(b:int) -> int =
  let _s0 = wr64(b, 13160, 4704114484263996500) in (_s0 != 999999999 ? (let _s1 = wr64(b, 13168, 6864975950754563150) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13176, 80) in (_s2 != 999999999 ? (let _s3 = wr8(b, 13177, 82) in (_s3 != 999999999 ? (let _s4 = wr8(b, 13178, 79) in (_s4 != 999999999 ? (let _s5 = wr8(b, 13179, 66) in (_s5 != 999999999 ? (let _s6 = wr8(b, 13180, 69) in (_s6 != 999999999 ? (let _s7 = wr8(b, 13181, 61) in (_s7 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_out_pass(b:int) -> int =
  let _s0 = wr64(b, 13184, 7307199385896698192) in (_s0 != 999999999 ? (let _s1 = wr8(b, 13192, 99) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13193, 107) in (_s2 != 999999999 ? (let _s3 = wr8(b, 13194, 115) in (_s3 != 999999999 ? (let _s4 = wr8(b, 13195, 61) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_out_fail(b:int) -> int =
  let _s0 = wr64(b, 13200, 7307199385778602310) in (_s0 != 999999999 ? (let _s1 = wr8(b, 13208, 99) in (_s1 != 999999999 ? (let _s2 = wr8(b, 13209, 107) in (_s2 != 999999999 ? (let _s3 = wr8(b, 13210, 115) in (_s3 != 999999999 ? (let _s4 = wr8(b, 13211, 61) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_exp_empty(b:int) -> int =
  let _s0 = wr64(b, 13216, 1449310910991872227) in (_s0 != 999999999 ? (let _s1 = wr64(b, 13224, 2646268962349054874) in (_s1 != 999999999 ? (let _s2 = wr64(b, 13232, 5517924826087534119) in (_s2 != 999999999 ? (let _s3 = wr64(b, 13240, 6176777564751238564) in (_s3 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_exp_hrr(b:int) -> int =
  let _s0 = wr64(b, 13248, 1252452481681400271) in (_s0 != 999999999 ? (let _s1 = wr32(b, 13256, 42737086) in (_s1 != 999999999 ? (let _s2 = wr32(b, 13260, 2444780830) in (_s2 != 999999999 ? (let _s3 = wr64(b, 13264, 6813026469335376578) in (_s3 != 999999999 ? (let _s4 = wr32(b, 13272, 3792281095) in (_s4 != 999999999 ? (let _s5 = wr32(b, 13276, 2620631240) in (_s5 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_exp_early(b:int) -> int =
  let _s0 = wr64(b, 13280, 4305580195018616115) in (_s0 != 999999999 ? (let _s1 = wr32(b, 13288, 2563630601) in (_s1 != 999999999 ? (let _s2 = wr32(b, 13292, 3792464019) in (_s2 != 999999999 ? (let _s3 = wr64(b, 13296, 6928259891776957712) in (_s3 != 999999999 ? (let _s4 = wr64(b, 13304, 3096630399454851809) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_exp_derived(b:int) -> int =
  let _s0 = wr32(b, 13312, 2702517871) in (_s0 != 999999999 ? (let _s1 = wr32(b, 13316, 3305293576) in (_s1 != 999999999 ? (let _s2 = wr32(b, 13320, 4233400167) in (_s2 != 999999999 ? (let _s3 = wr32(b, 13324, 2545334941) in (_s3 != 999999999 ? (let _s4 = wr64(b, 13328, 875185537855963158) in (_s4 != 999999999 ? (let _s5 = wr32(b, 13336, 1472457451) in (_s5 != 999999999 ? (let _s6 = wr32(b, 13340, 3121690220) in (_s6 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_exp_aes_blk(b:int) -> int =
  let _s0 = wr32(b, 13344, 2025887196) in (_s0 != 999999999 ? (let _s1 = wr32(b, 13348, 2307473570) in (_s1 != 999999999 ? (let _s2 = wr32(b, 13352, 346179757) in (_s2 != 999999999 ? (let _s3 = wr32(b, 13356, 2267055250) in (_s3 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn init_str_exp_ct14(b:int) -> int =
  let _s0 = wr64(b, 13360, 7956559051536508878) in (_s0 != 999999999 ? (let _s1 = wr64(b, 13368, 1773841811996233223) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn init_str_exp_tag14(b:int) -> int =
  let _s0 = wr32(b, 13376, 2814955984) in (_s0 != 999999999 ? (let _s1 = wr32(b, 13380, 4033583513) in (_s1 != 999999999 ? (let _s2 = wr64(b, 13384, 1853665367824030502) in (_s2 != 999999999 ? (b) : 0)) : 0)) : 0);

effect(mmap)
fn init_all_strs(b:int) -> int =
  let _s0 = init_str_hrr_magic(b) in (_s0 != 999999999 ? (let _s1 = init_str_derived(b) in (_s1 != 999999999 ? (let _s2 = init_str_c_hs(b) in (_s2 != 999999999 ? (let _s3 = init_str_s_hs(b) in (_s3 != 999999999 ? (let _s4 = init_str_c_ap(b) in (_s4 != 999999999 ? (let _s5 = init_str_s_ap(b) in (_s5 != 999999999 ? (let _s6 = init_str_key(b) in (_s6 != 999999999 ? (let _s7 = init_str_iv(b) in (_s7 != 999999999 ? (let _s8 = init_str_finished(b) in (_s8 != 999999999 ? (let _s9 = init_str_tls13_pfx(b) in (_s9 != 999999999 ? (let _s10 = init_str_msg0(b) in (_s10 != 999999999 ? (let _s11 = init_str_msg1(b) in (_s11 != 999999999 ? (let _s12 = init_str_out_pfx(b) in (_s12 != 999999999 ? (let _s13 = init_str_out_pass(b) in (_s13 != 999999999 ? (let _s14 = init_str_out_fail(b) in (_s14 != 999999999 ? (let _s15 = init_str_exp_empty(b) in (_s15 != 999999999 ? (let _s16 = init_str_exp_hrr(b) in (_s16 != 999999999 ? (let _s17 = init_str_exp_early(b) in (_s17 != 999999999 ? (let _s18 = init_str_exp_derived(b) in (_s18 != 999999999 ? (let _s19 = init_str_exp_aes_blk(b) in (_s19 != 999999999 ? (let _s20 = init_str_exp_ct14(b) in (_s20 != 999999999 ? (let _s21 = init_str_exp_tag14(b) in (_s21 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn sha_load_w_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let off = rd64(b, 16352) in
  let w = rd32be(b, 1024 + off + i * 4) in
  let _s0 = wr32(b, 3072 + i * 4, w) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, i + 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn sha_ext_w_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let w15 = rd32(b, 3072 + (i - 15) * 4) in
  let w2 = rd32(b, 3072 + (i - 2) * 4) in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10) in
  let val = u32(rd32(b, 3072 + (i - 16) * 4) + s0 + rd32(b, 3072 + (i - 7) * 4) + s1) in
  let _s0 = wr32(b, 3072 + i * 4, val) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, i + 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn sha_round_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let va = rd32(b, 3360 + 0) in
  let vd = rd32(b, 3360 + 12) in
  let ve = rd32(b, 3360 + 16) in
  let vf = rd32(b, 3360 + 20) in
  let vg = rd32(b, 3360 + 24) in
  let vh = rd32(b, 3360 + 28) in
  let s1 = rotr32(ve, 6) ^ rotr32(ve, 11) ^ rotr32(ve, 25) in
  let ch = (ve & vf) ^ ((ve ^ 4294967295) & vg) in
  let t1 = u32(vh + s1 + ch + rd32(b, 256 + i * 4) + rd32(b, 3072 + i * 4)) in
  let s0 = rotr32(va, 2) ^ rotr32(va, 13) ^ rotr32(va, 22) in
  let vb = rd32(b, 3360 + 4) in
  let vc = rd32(b, 3360 + 8) in
  let maj = (va & vb) ^ (va & vc) ^ (vb & vc) in
  let t2 = u32(s0 + maj) in
  let _t0 = wr32(b, 16528, u32(vd + t1)) in
  let _t1 = (_t0 != 999999999 ? wr32(b, 16532, u32(t1 + t2)) : 0) in
  let _s0 = (_t1 != 999999999 ? wr32(b, 3360 + 28, rd32(b, 3360 + 24)) : 0) in
  let _s1 = (_s0 != 999999999 ? wr32(b, 3360 + 24, rd32(b, 3360 + 20)) : 0) in
  let _s2 = (_s1 != 999999999 ? wr32(b, 3360 + 20, rd32(b, 3360 + 16)) : 0) in
  let _s3 = (_s2 != 999999999 ? wr32(b, 3360 + 16, rd32(b, 16528)) : 0) in
  let _s4 = (_s3 != 999999999 ? wr32(b, 3360 + 12, rd32(b, 3360 + 8)) : 0) in
  let _s5 = (_s4 != 999999999 ? wr32(b, 3360 + 8, rd32(b, 3360 + 4)) : 0) in
  let _s6 = (_s5 != 999999999 ? wr32(b, 3360 + 4, rd32(b, 3360 + 0)) : 0) in
  let _s7 = (_s6 != 999999999 ? wr32(b, 3360 + 0, rd32(b, 16532)) : 0) in
  (_s7 != 999999999 ? wr64(b, 16320, rd64(b, 16320) + 1) : 0);

effect(mmap)
fn sha_add_state_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let s = u32(rd32(b, 3328 + i * 4) + rd32(b, 3360 + i * 4)) in
  let _s0 = wr32(b, 3328 + i * 4, s) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, i + 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn sha_block_step(b:int, _iter_i:int) -> int =
  let blk = rd64(b, 16328) in
  let nblk = rd64(b, 16344) in
  (blk < nblk ? (
  let _s0 = wr64(b, 16352, blk * 64) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, 0) in (_s1 != 999999999 ? (let _s2 = iterate(sha_load_w_step, 16, b) in (_s2 != 999999999 ? (let _s3 = wr64(b, 16320, 16) in (_s3 != 999999999 ? (let _s4 = iterate(sha_ext_w_step, 48, b) in (_s4 != 999999999 ? (let _s5 = mem_copy(b, 3360, 3328, 32) in (_s5 != 999999999 ? (let _s6 = wr64(b, 16320, 0) in (_s6 != 999999999 ? (let _s7 = iterate(sha_round_step, 64, b) in (_s7 != 999999999 ? (let _s8 = wr64(b, 16320, 0) in (_s8 != 999999999 ? (let _s9 = iterate(sha_add_state_step, 8, b) in (_s9 != 999999999 ? (let _s10 = wr64(b, 16328, blk + 1) in (_s10 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)
  ) : b);

effect(mmap)
fn sha_emit_be_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let out = rd64(b, 16024) in
  let v = rd32(b, 3328 + i * 4) in
  let _s0 = wr32be(b, out + i * 4, v) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, i + 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn sha256_once(b:int, msg_off:int, msg_len:int, out_off:int) -> int =
  let pad_total = ((msg_len + 9 + 63) / 64) * 64 in
  let nblk = pad_total / 64 in
  let bits = msg_len * 8 in
  let _s0 = mem_zero(b, 1024, pad_total) in (_s0 != 999999999 ? (let _s1 = (msg_len > 0 ? mem_copy(b, 1024, msg_off, msg_len) : 0) in (_s1 != 999999999 ? (let _s2 = wr8(b, 1024 + msg_len, 128) in (_s2 != 999999999 ? (let _s3 = wr32be(b, 1024 + pad_total - 8, (bits >> 32) & 4294967295) in (_s3 != 999999999 ? (let _s4 = wr32be(b, 1024 + pad_total - 4, bits & 4294967295) in (_s4 != 999999999 ? (let _s5 = mem_copy(b, 3328, 560, 32) in (_s5 != 999999999 ? (let _s6 = wr64(b, 16344, nblk) in (_s6 != 999999999 ? (let _s7 = wr64(b, 16328, 0) in (_s7 != 999999999 ? (let _s8 = iterate(sha_block_step, 32, b) in (_s8 != 999999999 ? (let _s9 = wr64(b, 16024, out_off) in (_s9 != 999999999 ? (let _s10 = wr64(b, 16320, 0) in (_s10 != 999999999 ? (let _s11 = iterate(sha_emit_be_step, 8, b) in (_s11 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn hmac_pad_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let k = rd8(b, 4096 + i) in
  let _s0 = wr8(b, 4160 + i, k ^ 54) in (_s0 != 999999999 ? (let _s1 = wr8(b, 5248 + i, k ^ 92) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16320, i + 1) in (_s2 != 999999999 ? (b) : 0)) : 0)) : 0);

effect(mmap)
fn hmac_sha256(b:int, key_off:int, key_len:int, msg_off:int, msg_len:int, out_off:int) -> int =
  let _s0 = mem_zero(b, 4096, 64) in (_s0 != 999999999 ? (let _s1 = (key_len > 64 ? sha256_once(b, key_off, key_len, 4096) : (key_len > 0 ? mem_copy(b, 4096, key_off, key_len) : 0)) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16320, 0) in (_s2 != 999999999 ? (let _s3 = iterate(hmac_pad_step, 64, b) in (_s3 != 999999999 ? (let _s4 = (msg_len > 0 ? mem_copy(b, 4160 + 64, msg_off, msg_len) : 0) in (_s4 != 999999999 ? (let _s5 = sha256_once(b, 4160, 64 + msg_len, 5376) in (_s5 != 999999999 ? (let _s6 = mem_copy(b, 5248 + 64, 5376, 32) in (_s6 != 999999999 ? (let _s7 = sha256_once(b, 5248, 96, out_off) in (_s7 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn hkdf_extract(b:int, salt_off:int, salt_len:int, ikm_off:int, ikm_len:int, prk_off:int) -> int =
  (salt_len > 0 ? hmac_sha256(b, salt_off, salt_len, ikm_off, ikm_len, prk_off) : hmac_sha256(b, 8288, 32, ikm_off, ikm_len, prk_off));

effect(mmap)
fn hkdf_expand_label(b:int, secret_off:int, lbl_off:int, lbl_len:int, ctx_off:int, ctx_len:int, out_off:int, out_len:int) -> int =
  let p = 9 + lbl_len in
  let p2 = p + 1 in
  let p3 = p2 + ctx_len in
  let _s0 = wr16be(b, 5632 + 0, out_len) in (_s0 != 999999999 ? (let _s1 = wr8(b, 5632 + 2, 6 + lbl_len) in (_s1 != 999999999 ? (let _s2 = mem_copy(b, 5632 + 3, 13120, 6) in (_s2 != 999999999 ? (let _s3 = mem_copy(b, 5632 + 9, lbl_off, lbl_len) in (_s3 != 999999999 ? (let _s4 = wr8(b, 5632 + p, ctx_len) in (_s4 != 999999999 ? (let _s5 = (ctx_len > 0 ? mem_copy(b, 5632 + p2, ctx_off, ctx_len) : 0) in (_s5 != 999999999 ? (let _s6 = wr8(b, 5632 + p3, 1) in (_s6 != 999999999 ? (let _s7 = hmac_sha256(b, secret_off, 32, 5632, p3 + 1, 5376) in (_s7 != 999999999 ? (let _s8 = mem_copy(b, out_off, 5376, out_len) in (_s8 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

fn xtime(x:int) -> int =
  let u = x & 255 in ((u << 1) ^ (((u & 128) != 0) ? 27 : 0)) & 255;

effect(mmap)
fn aes_expand_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let base = 6144 + (i - 1) * 4 in
  let t0 = rd8(b, base + 0) in
  let t1 = rd8(b, base + 1) in
  let t2 = rd8(b, base + 2) in
  let t3 = rd8(b, base + 3) in
  let nt0 = ((i % 8) == 0 ? (rd8(b, 0 + t1) ^ rd8(b, 512 + (i / 8) - 1)) : ((i % 8) == 4 ? rd8(b, 0 + t0) : t0)) in
  let nt1 = ((i % 8) == 0 ? rd8(b, 0 + t2) : ((i % 8) == 4 ? rd8(b, 0 + t1) : t1)) in
  let nt2 = ((i % 8) == 0 ? rd8(b, 0 + t3) : ((i % 8) == 4 ? rd8(b, 0 + t2) : t2)) in
  let nt3 = ((i % 8) == 0 ? rd8(b, 0 + t0) : ((i % 8) == 4 ? rd8(b, 0 + t3) : t3)) in
  let p8 = 6144 + (i - 8) * 4 in
  let dst = 6144 + i * 4 in
  let _s0 = wr8(b, dst + 0, rd8(b, p8 + 0) ^ nt0) in (_s0 != 999999999 ? (let _s1 = wr8(b, dst + 1, rd8(b, p8 + 1) ^ nt1) in (_s1 != 999999999 ? (let _s2 = wr8(b, dst + 2, rd8(b, p8 + 2) ^ nt2) in (_s2 != 999999999 ? (let _s3 = wr8(b, dst + 3, rd8(b, p8 + 3) ^ nt3) in (_s3 != 999999999 ? (let _s4 = wr64(b, 16320, i + 1) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn aes256_expand(b:int, key_off:int) -> int =
  let _s0 = mem_copy(b, 6144, key_off, 32) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, 8) in (_s1 != 999999999 ? (let _s2 = iterate(aes_expand_step, 52, b) in (_s2 != 999999999 ? (b) : 0)) : 0)) : 0);

effect(mmap)
fn aes_xor_rk_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let r = rd64(b, 16392) in
  let _s0 = wr8(b, 6400 + i, rd8(b, 6432 + i) ^ rd8(b, 6144 + r * 16 + i)) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, i + 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn aes_init_rk_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let inp = rd64(b, 16520) in
  let _s0 = wr8(b, 6400 + i, rd8(b, inp + i) ^ rd8(b, 6144 + i)) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, i + 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn aes_sub_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let _s0 = wr8(b, 6400 + i, rd8(b, 0 + rd8(b, 6400 + i))) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, i + 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn aes_mixcol_step(b:int, _iter_i:int) -> int =
  let c = rd64(b, 16320) in
  let p = 6432 + c * 4 in
  let a0 = rd8(b, p + 0) in
  let a1 = rd8(b, p + 1) in
  let a2 = rd8(b, p + 2) in
  let a3 = rd8(b, p + 3) in
  let x = a0 ^ a1 ^ a2 ^ a3 in
  let _s0 = wr8(b, p + 0, a0 ^ x ^ xtime(a0 ^ a1)) in (_s0 != 999999999 ? (let _s1 = wr8(b, p + 1, a1 ^ x ^ xtime(a1 ^ a2)) in (_s1 != 999999999 ? (let _s2 = wr8(b, p + 2, a2 ^ x ^ xtime(a2 ^ a3)) in (_s2 != 999999999 ? (let _s3 = wr8(b, p + 3, a3 ^ x ^ xtime(a3 ^ a0)) in (_s3 != 999999999 ? (let _s4 = wr64(b, 16320, c + 1) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn aes_round_step(b:int, _iter_i:int) -> int =
  let r = rd64(b, 16392) in
  let _s0 = wr64(b, 16320, 0) in (_s0 != 999999999 ? (let _s1 = iterate(aes_sub_step, 16, b) in (_s1 != 999999999 ? (let _s2 = wr8(b, 6432 + 0, rd8(b, 6400 + 0)) in (_s2 != 999999999 ? (let _s3 = wr8(b, 6432 + 1, rd8(b, 6400 + 5)) in (_s3 != 999999999 ? (let _s4 = wr8(b, 6432 + 2, rd8(b, 6400 + 10)) in (_s4 != 999999999 ? (let _s5 = wr8(b, 6432 + 3, rd8(b, 6400 + 15)) in (_s5 != 999999999 ? (let _s6 = wr8(b, 6432 + 4, rd8(b, 6400 + 4)) in (_s6 != 999999999 ? (let _s7 = wr8(b, 6432 + 5, rd8(b, 6400 + 9)) in (_s7 != 999999999 ? (let _s8 = wr8(b, 6432 + 6, rd8(b, 6400 + 14)) in (_s8 != 999999999 ? (let _s9 = wr8(b, 6432 + 7, rd8(b, 6400 + 3)) in (_s9 != 999999999 ? (let _s10 = wr8(b, 6432 + 8, rd8(b, 6400 + 8)) in (_s10 != 999999999 ? (let _s11 = wr8(b, 6432 + 9, rd8(b, 6400 + 13)) in (_s11 != 999999999 ? (let _s12 = wr8(b, 6432 + 10, rd8(b, 6400 + 2)) in (_s12 != 999999999 ? (let _s13 = wr8(b, 6432 + 11, rd8(b, 6400 + 7)) in (_s13 != 999999999 ? (let _s14 = wr8(b, 6432 + 12, rd8(b, 6400 + 12)) in (_s14 != 999999999 ? (let _s15 = wr8(b, 6432 + 13, rd8(b, 6400 + 1)) in (_s15 != 999999999 ? (let _s16 = wr8(b, 6432 + 14, rd8(b, 6400 + 6)) in (_s16 != 999999999 ? (let _s17 = wr8(b, 6432 + 15, rd8(b, 6400 + 11)) in (_s17 != 999999999 ? (let _s18 = (r < 14 ? (let _mi = wr64(b, 16320, 0) in (_mi != 999999999 ? iterate(aes_mixcol_step, 4, b) : 0)) : 0) in (_s18 != 999999999 ? (let _s19 = wr64(b, 16320, 0) in (_s19 != 999999999 ? (let _s20 = iterate(aes_xor_rk_step, 16, b) in (_s20 != 999999999 ? (let _s21 = wr64(b, 16392, r + 1) in (_s21 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn aes256_enc_block(b:int, in_off:int, out_off:int) -> int =
  let _s0 = wr64(b, 16520, in_off) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, 0) in (_s1 != 999999999 ? (let _s2 = iterate(aes_init_rk_step, 16, b) in (_s2 != 999999999 ? (let _s3 = wr64(b, 16392, 1) in (_s3 != 999999999 ? (let _s4 = iterate(aes_round_step, 14, b) in (_s4 != 999999999 ? (let _s5 = mem_copy(b, out_off, 6400, 16) in (_s5 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn ghash_xor_z_step(b:int, _iter_i:int) -> int =
  let j = rd64(b, 16328) in
  let _s0 = wr8(b, 6656 + j, rd8(b, 6656 + j) ^ rd8(b, 6688 + j)) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16328, j + 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn ghash_shift_v_step(b:int, _iter_i:int) -> int =
  let j = rd64(b, 16328) in
  let v = ((rd8(b, 6688 + j) >> 1) | ((rd8(b, 6688 + j - 1) & 1) << 7)) & 255 in
  let _s0 = wr8(b, 6688 + j, v) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16328, j - 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn ghash_mul_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let bit = (rd8(b, 6624 + (i / 8)) & (128 >> (i % 8))) != 0 in
  let _xz = (bit ? (let _j0 = wr64(b, 16328, 0) in (_j0 != 999999999 ? iterate(ghash_xor_z_step, 16, b) : 0)) : 0) in
  let _ls = (_xz != 999999999 ? wr8(b, 16536, rd8(b, 6688 + 15) & 1) : 0) in
  let _s0 = (_ls != 999999999 ? wr64(b, 16328, 15) : 0) in
  let _s1 = (_s0 != 999999999 ? iterate(ghash_shift_v_step, 15, b) : 0) in
  let _s2 = (_s1 != 999999999 ? wr8(b, 6688 + 0, (rd8(b, 16536) != 0 ? ((rd8(b, 6688 + 0) >> 1) ^ 225) : (rd8(b, 6688 + 0) >> 1))) : 0) in
  (_s2 != 999999999 ? wr64(b, 16320, rd64(b, 16320) + 1) : 0);

effect(mmap)
fn ghash_mul_yh(b:int) -> int =
  let _s0 = mem_zero(b, 6656, 16) in (_s0 != 999999999 ? (let _s1 = mem_copy(b, 6688, 6496, 16) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16320, 0) in (_s2 != 999999999 ? (let _s3 = iterate(ghash_mul_step, 128, b) in (_s3 != 999999999 ? (let _s4 = mem_copy(b, 6624, 6656, 16) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn ghash_xor_y_step(b:int, _iter_i:int) -> int =
  let j = rd64(b, 16328) in
  let _s0 = wr8(b, 6624 + j, rd8(b, 6624 + j) ^ rd8(b, 6720 + j)) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16328, j + 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn ghash_upd_step(b:int, _iter_i:int) -> int =
  let off = rd64(b, 16440) in
  let total = rd64(b, 16432) in
  (off < total ? (
    let data = rd64(b, 16424) in
    let rem = total - off in
    let n = (rem >= 16 ? 16 : rem) in
  let _s0 = mem_zero(b, 6720, 16) in (_s0 != 999999999 ? (let _s1 = mem_copy(b, 6720, data + off, n) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16328, 0) in (_s2 != 999999999 ? (let _s3 = iterate(ghash_xor_y_step, 16, b) in (_s3 != 999999999 ? (let _s4 = ghash_mul_yh(b) in (_s4 != 999999999 ? (let _s5 = wr64(b, 16440, off + n) in (_s5 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)
  ) : b);

effect(mmap)
fn ghash_update(b:int, data_off:int, data_len:int) -> int =
  let _s0 = wr64(b, 16424, data_off) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16432, data_len) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16440, 0) in (_s2 != 999999999 ? (let _s3 = iterate(ghash_upd_step, 40, b) in (_s3 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn gcm_tag_xor_step(b:int, _iter_i:int) -> int =
  let j = rd64(b, 16328) in
  let out = rd64(b, 16512) in
  let _s0 = wr8(b, out + j, rd8(b, 6624 + j) ^ rd8(b, 6784 + j)) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16328, j + 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn aes256_gcm_tag(b:int, aad_off:int, aad_len:int, ct_off:int, ct_len:int, tag_off:int) -> int =
  let ab = aad_len * 8 in
  let cb = ct_len * 8 in
  let _s0 = mem_zero(b, 6624, 16) in (_s0 != 999999999 ? (let _s1 = (aad_len > 0 ? ghash_update(b, aad_off, aad_len) : 0) in (_s1 != 999999999 ? (let _s2 = (ct_len > 0 ? ghash_update(b, ct_off, ct_len) : 0) in (_s2 != 999999999 ? (let _s3 = wr32be(b, 6752 + 0, (ab >> 32) & 4294967295) in (_s3 != 999999999 ? (let _s4 = wr32be(b, 6752 + 4, ab & 4294967295) in (_s4 != 999999999 ? (let _s5 = wr32be(b, 6752 + 8, (cb >> 32) & 4294967295) in (_s5 != 999999999 ? (let _s6 = wr32be(b, 6752 + 12, cb & 4294967295) in (_s6 != 999999999 ? (let _s7 = ghash_update(b, 6752, 16) in (_s7 != 999999999 ? (let _s8 = aes256_enc_block(b, 6528, 6784) in (_s8 != 999999999 ? (let _s9 = wr64(b, 16512, tag_off) in (_s9 != 999999999 ? (let _s10 = wr64(b, 16328, 0) in (_s10 != 999999999 ? (let _s11 = iterate(gcm_tag_xor_step, 16, b) in (_s11 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn inc32_ctr(b:int) -> int =
  wr32be(b, 6560 + 12, u32(rd32be(b, 6560 + 12) + 1));

effect(mmap)
fn gcm_crypt_byte_step(b:int, _iter_i:int) -> int =
  let j = rd64(b, 16328) in
  let n = rd64(b, 16336) in
  (j < n ? (
    let off = rd64(b, 16416) in
    let inp = rd64(b, 16400) in
    let out = rd64(b, 16408) in
  let _s0 = wr8(b, out + off + j, rd8(b, inp + off + j) ^ rd8(b, 6592 + j)) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16328, j + 1) in (_s1 != 999999999 ? (b) : 0)) : 0)
  ) : b);

effect(mmap)
fn gcm_crypt_step(b:int, _iter_i:int) -> int =
  let off = rd64(b, 16416) in
  let total = rd64(b, 16504) in
  (off < total ? (
    let rem = total - off in
    let n = (rem >= 16 ? 16 : rem) in
  let _s0 = inc32_ctr(b) in (_s0 != 999999999 ? (let _s1 = aes256_enc_block(b, 6560, 6592) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16336, n) in (_s2 != 999999999 ? (let _s3 = wr64(b, 16328, 0) in (_s3 != 999999999 ? (let _s4 = iterate(gcm_crypt_byte_step, 16, b) in (_s4 != 999999999 ? (let _s5 = wr64(b, 16416, off + n) in (_s5 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)
  ) : b);

effect(mmap)
fn aes256_gcm_crypt(b:int, in_off:int, out_off:int, total_len:int) -> int =
  let _s0 = mem_copy(b, 6560, 6528, 16) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16400, in_off) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16408, out_off) in (_s2 != 999999999 ? (let _s3 = wr64(b, 16504, total_len) in (_s3 != 999999999 ? (let _s4 = wr64(b, 16416, 0) in (_s4 != 999999999 ? (let _s5 = iterate(gcm_crypt_step, 40, b) in (_s5 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn aes256_gcm_seal(b:int, key_off:int, iv_off:int, aad_off:int, aad_len:int, pt_off:int, pt_len:int, ct_off:int, tag_off:int) -> int =
  let _s0 = aes256_expand(b, key_off) in (_s0 != 999999999 ? (let _s1 = mem_zero(b, 6464, 16) in (_s1 != 999999999 ? (let _s2 = aes256_enc_block(b, 6464, 6496) in (_s2 != 999999999 ? (let _s3 = mem_copy(b, 6528, iv_off, 12) in (_s3 != 999999999 ? (let _s4 = wr32be(b, 6528 + 12, 1) in (_s4 != 999999999 ? (let _s5 = aes256_gcm_crypt(b, pt_off, ct_off, pt_len) in (_s5 != 999999999 ? (let _s6 = aes256_gcm_tag(b, aad_off, aad_len, ct_off, pt_len, tag_off) in (_s6 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn aes256_gcm_open(b:int, key_off:int, iv_off:int, aad_off:int, aad_len:int, ct_off:int, ct_len:int, tag_off:int, pt_off:int) -> int =
  let _prep = (
  let _s0 = aes256_expand(b, key_off) in (_s0 != 999999999 ? (let _s1 = mem_zero(b, 6464, 16) in (_s1 != 999999999 ? (let _s2 = aes256_enc_block(b, 6464, 6496) in (_s2 != 999999999 ? (let _s3 = mem_copy(b, 6528, iv_off, 12) in (_s3 != 999999999 ? (let _s4 = wr32be(b, 6528 + 12, 1) in (_s4 != 999999999 ? (let _s5 = aes256_gcm_tag(b, aad_off, aad_len, ct_off, ct_len, 6816) in (_s5 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)
  ) in
  let ok = (_prep != 999999999 ? mem_eq(b, 6816, tag_off, 16) : 0) in
  let _s0 = (ok == 1 ? aes256_gcm_crypt(b, ct_off, pt_off, ct_len) : 0) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16360, ok) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn make_nonce_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let seqv = rd64(b, 16160) in
  let v = rd8(b, 7680 + 11 - i) ^ ((seqv >> (i * 8)) & 255) in
  let _s0 = wr8(b, 7680 + 11 - i, v) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, i + 1) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn tls13_make_nonce(b:int, iv_off:int, seqv:int) -> int =
  let _s0 = mem_copy(b, 7680, iv_off, 12) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16160, seqv) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16320, 0) in (_s2 != 999999999 ? (let _s3 = iterate(make_nonce_step, 8, b) in (_s3 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn tls13_seal_record(b:int, key_off:int, iv_off:int, seqv:int, inner_ct:int, pt_off:int, pt_len:int, pad_len:int, out_off:int) -> int =
  let inner_len = pt_len + 1 + pad_len in
  let ct_len = inner_len + 16 in
  let _s0 = (pt_len > 0 ? mem_copy(b, 7168, pt_off, pt_len) : 0) in (_s0 != 999999999 ? (let _s1 = wr8(b, 7168 + pt_len, inner_ct) in (_s1 != 999999999 ? (let _s2 = (pad_len > 0 ? mem_zero(b, 7168 + pt_len + 1, pad_len) : 0) in (_s2 != 999999999 ? (let _s3 = wr8(b, out_off + 0, 23) in (_s3 != 999999999 ? (let _s4 = wr8(b, out_off + 1, 3) in (_s4 != 999999999 ? (let _s5 = wr8(b, out_off + 2, 3) in (_s5 != 999999999 ? (let _s6 = wr16be(b, out_off + 3, ct_len) in (_s6 != 999999999 ? (let _s7 = tls13_make_nonce(b, iv_off, seqv) in (_s7 != 999999999 ? (let _s8 = aes256_gcm_seal(b, key_off, 7680, out_off, 5, 7168, inner_len, out_off + 5, out_off + 5 + inner_len) in (_s8 != 999999999 ? (let _s9 = wr64(b, 16360, 5 + ct_len) in (_s9 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn trim_zero_step(b:int, _iter_i:int) -> int =
  let endv = rd64(b, 16256) in
  (endv > 0 && rd8(b, 7168 + endv - 1) == 0 ? wr64(b, 16256, endv - 1) : b);

effect(mmap)
fn tls13_open_record(b:int, key_off:int, iv_off:int, seqv:int, rec_off:int, rec_len:int, out_pt:int) -> int =
  let ok_hdr = (rec_len >= 22 && rd8(b, rec_off) == 23 && rd8(b, rec_off + 1) == 3 && rd8(b, rec_off + 2) == 3) in
  let decl = rd16be(b, rec_off + 3) in
  let ok_len = (ok_hdr && (decl + 5 == rec_len) && (decl <= 16640)) in
  (ok_len ? (
    let inner_len = decl - 16 in
    let _o0 = tls13_make_nonce(b, iv_off, seqv) in
    let _o1 = (_o0 != 999999999 ? aes256_gcm_open(b, key_off, 7680, rec_off, 5, rec_off + 5, inner_len, rec_off + 5 + inner_len, 7168) : 0) in
    ((_o1 != 999999999 && rd64(b, 16360) == 1) ? (
      let _t0 = wr64(b, 16256, inner_len) in
      let _t1 = (_t0 != 999999999 ? iterate(trim_zero_step, 512, b) : 0) in
      let endv = (_t1 != 999999999 ? rd64(b, 16256) : 0) in
      (endv > 0 ? (
        let ct = rd8(b, 7168 + endv - 1) in
        let plen = endv - 1 in
  let _s0 = (plen > 0 ? mem_copy(b, out_pt, 7168, plen) : 0) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16192, ct) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16200, plen) in (_s2 != 999999999 ? (let _s3 = wr64(b, 16360, 1) in (_s3 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)
      ) : wr64(b, 16360, 0))
    ) : wr64(b, 16360, 0))
  ) : wr64(b, 16360, 0));

effect(mmap)
fn build_client_hello(b:int, out_off:int, rand_off:int, sid_off:int, sid_len:int, pub_off:int) -> int =
  let p = 39 + sid_len in
  let total = p + 10 + 73 in
  let _s0 = wr16be(b, 9856 + 0, 43) in (_s0 != 999999999 ? (let _s1 = wr16be(b, 9856 + 2, 3) in (_s1 != 999999999 ? (let _s2 = wr8(b, 9856 + 4, 2) in (_s2 != 999999999 ? (let _s3 = wr16be(b, 9856 + 5, 772) in (_s3 != 999999999 ? (let _s4 = wr16be(b, 9856 + 7, 10) in (_s4 != 999999999 ? (let _s5 = wr16be(b, 9856 + 9, 4) in (_s5 != 999999999 ? (let _s6 = wr16be(b, 9856 + 11, 2) in (_s6 != 999999999 ? (let _s7 = wr16be(b, 9856 + 13, 29) in (_s7 != 999999999 ? (let _s8 = wr16be(b, 9856 + 15, 13) in (_s8 != 999999999 ? (let _s9 = wr16be(b, 9856 + 17, 6) in (_s9 != 999999999 ? (let _s10 = wr16be(b, 9856 + 19, 4) in (_s10 != 999999999 ? (let _s11 = wr16be(b, 9856 + 21, 1027) in (_s11 != 999999999 ? (let _s12 = wr16be(b, 9856 + 23, 2055) in (_s12 != 999999999 ? (let _s13 = wr16be(b, 9856 + 25, 45) in (_s13 != 999999999 ? (let _s14 = wr16be(b, 9856 + 27, 2) in (_s14 != 999999999 ? (let _s15 = wr8(b, 9856 + 29, 1) in (_s15 != 999999999 ? (let _s16 = wr8(b, 9856 + 30, 1) in (_s16 != 999999999 ? (let _s17 = wr16be(b, 9856 + 31, 51) in (_s17 != 999999999 ? (let _s18 = wr16be(b, 9856 + 33, 38) in (_s18 != 999999999 ? (let _s19 = wr16be(b, 9856 + 35, 36) in (_s19 != 999999999 ? (let _s20 = wr16be(b, 9856 + 37, 29) in (_s20 != 999999999 ? (let _s21 = wr16be(b, 9856 + 39, 32) in (_s21 != 999999999 ? (let _s22 = mem_copy(b, 9856 + 41, pub_off, 32) in (_s22 != 999999999 ? (let _s23 = wr16be(b, out_off + 4, 771) in (_s23 != 999999999 ? (let _s24 = mem_copy(b, out_off + 6, rand_off, 32) in (_s24 != 999999999 ? (let _s25 = wr8(b, out_off + 38, sid_len) in (_s25 != 999999999 ? (let _s26 = (sid_len > 0 ? mem_copy(b, out_off + 39, sid_off, sid_len) : 0) in (_s26 != 999999999 ? (let _s27 = wr16be(b, out_off + p, 4) in (_s27 != 999999999 ? (let _s28 = wr16be(b, out_off + p + 2, 4866) in (_s28 != 999999999 ? (let _s29 = wr16be(b, out_off + p + 4, 4865) in (_s29 != 999999999 ? (let _s30 = wr8(b, out_off + p + 6, 1) in (_s30 != 999999999 ? (let _s31 = wr8(b, out_off + p + 7, 0) in (_s31 != 999999999 ? (let _s32 = wr16be(b, out_off + p + 8, 73) in (_s32 != 999999999 ? (let _s33 = mem_copy(b, out_off + p + 10, 9856, 73) in (_s33 != 999999999 ? (let _s34 = wr8(b, out_off + 0, 1) in (_s34 != 999999999 ? (let _s35 = wr24be(b, out_off + 1, total - 4) in (_s35 != 999999999 ? (let _s36 = wr64(b, 16360, total) in (_s36 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn parse_ch_cs_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let n = rd64(b, 16336) in
  let p = rd64(b, 16456) in
  let buf = rd64(b, 16368) in
  (i < n ? (
    let s = rd16be(b, buf + p + i) in
  let _s0 = ((s == 4865 || s == 4866 || s == 4867) ? wr64(b, 16488, 1) : 0) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16320, i + 2) in (_s1 != 999999999 ? (b) : 0)) : 0)
  ) : b);

effect(mmap)
fn parse_ch_ext_step(b:int, _iter_i:int) -> int =
  let p = rd64(b, 16456) in
  let endv = rd64(b, 16464) in
  let ok = rd64(b, 16448) in
  (ok == 1 && (p + 4 <= endv) ? (
    let buf = rd64(b, 16368) in
    let et = rd16be(b, buf + p) in
    let el = rd16be(b, buf + p + 2) in
    let p2 = p + 4 in
    ((p2 + el <= endv) ? (
  let _s0 = (et == 43 && el >= 3 && rd8(b, buf + p2) >= 2 && rd16be(b, buf + p2 + 1) == 772 ? wr64(b, 16480, 1) : 0) in (_s0 != 999999999 ? (let _s1 = (et == 51 && el >= 2 && rd16be(b, buf + p2) + 2 <= el && rd16be(b, buf + p2) >= 36 && rd16be(b, buf + p2 + 2) == 29 && rd16be(b, buf + p2 + 4) == 32 ? (let _cp = mem_copy(b, rd64(b, 16376), buf + p2 + 6, 32) in (_cp != 999999999 ? wr64(b, 16472, 1) : 0)) : 0) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16456, p2 + el) in (_s2 != 999999999 ? (b) : 0)) : 0)) : 0)
    ) : wr64(b, 16448, 0))
  ) : b);

effect(mmap)
fn parse_client_hello(b:int, buf_off:int, ln:int, out_pub:int) -> int =
  let _h0 = wr64(b, 16232, 0) in
  let ok0 = (_h0 != 999999999 && ln >= 39 && rd8(b, buf_off) == 1 && (rd24be(b, buf_off + 1) + 4 == ln) && rd16be(b, buf_off + 4) == 771) in
  (ok0 ? (
    let sid_len = rd8(b, buf_off + 38) in
    let p1 = 39 + sid_len in
    (p1 + 2 <= ln ? (
      let cs_len = rd16be(b, buf_off + p1) in
      let p2 = p1 + 2 in
      (cs_len >= 2 && ((cs_len & 1) == 0) && (p2 + cs_len + 1 <= ln) ? (
        let _c = (
  let _s0 = wr64(b, 16368, buf_off) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16376, out_pub) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16456, p2) in (_s2 != 999999999 ? (let _s3 = wr64(b, 16320, 0) in (_s3 != 999999999 ? (let _s4 = wr64(b, 16336, cs_len) in (_s4 != 999999999 ? (let _s5 = wr64(b, 16488, 0) in (_s5 != 999999999 ? (let _s6 = iterate(parse_ch_cs_step, 16, b) in (_s6 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)
        ) in
        ((_c != 999999999 && rd64(b, 16488) == 1) ? (
          let p3 = p2 + cs_len in
          let cm_len = rd8(b, buf_off + p3) in
          let p4 = p3 + 1 + cm_len in
          (cm_len >= 1 && (p4 + 2 <= ln) ? (
            let ex_len = rd16be(b, buf_off + p4) in
            let p5 = p4 + 2 in
            (p5 + ex_len == ln ? (
              let _e = (
  let _s0 = wr64(b, 16456, p5) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16464, p5 + ex_len) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16448, 1) in (_s2 != 999999999 ? (let _s3 = wr64(b, 16480, 0) in (_s3 != 999999999 ? (let _s4 = wr64(b, 16472, 0) in (_s4 != 999999999 ? (let _s5 = iterate(parse_ch_ext_step, 16, b) in (_s5 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)
              ) in
              let t13 = (_e != 999999999 ? rd64(b, 16480) : 0) in
              let gp = (_e != 999999999 ? rd64(b, 16472) : 0) in
              let okf = (rd64(b, 16448) == 1 && rd64(b, 16456) == p5 + ex_len && t13 == 1 && gp == 1) in
  let _s0 = wr64(b, 16232, t13) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16360, okf ? 1 : 0) in (_s1 != 999999999 ? (b) : 0)) : 0)
            ) : wr64(b, 16360, 0))
          ) : wr64(b, 16360, 0))
        ) : wr64(b, 16360, 0))
      ) : wr64(b, 16360, 0))
    ) : wr64(b, 16360, 0))
  ) : wr64(b, 16360, 0));

effect(mmap)
fn build_server_hello(b:int, out_off:int, rand_off:int, sid_off:int, sid_len:int, suite:int, pub_off:int) -> int =
  let p = 39 + sid_len in
  let total = p + 5 + 46 in
  let _s0 = wr16be(b, 9856 + 0, 43) in (_s0 != 999999999 ? (let _s1 = wr16be(b, 9856 + 2, 2) in (_s1 != 999999999 ? (let _s2 = wr16be(b, 9856 + 4, 772) in (_s2 != 999999999 ? (let _s3 = wr16be(b, 9856 + 6, 51) in (_s3 != 999999999 ? (let _s4 = wr16be(b, 9856 + 8, 36) in (_s4 != 999999999 ? (let _s5 = wr16be(b, 9856 + 10, 29) in (_s5 != 999999999 ? (let _s6 = wr16be(b, 9856 + 12, 32) in (_s6 != 999999999 ? (let _s7 = mem_copy(b, 9856 + 14, pub_off, 32) in (_s7 != 999999999 ? (let _s8 = wr16be(b, out_off + 4, 771) in (_s8 != 999999999 ? (let _s9 = mem_copy(b, out_off + 6, rand_off, 32) in (_s9 != 999999999 ? (let _s10 = wr8(b, out_off + 38, sid_len) in (_s10 != 999999999 ? (let _s11 = (sid_len > 0 ? mem_copy(b, out_off + 39, sid_off, sid_len) : 0) in (_s11 != 999999999 ? (let _s12 = wr16be(b, out_off + p, suite) in (_s12 != 999999999 ? (let _s13 = wr8(b, out_off + p + 2, 0) in (_s13 != 999999999 ? (let _s14 = wr16be(b, out_off + p + 3, 46) in (_s14 != 999999999 ? (let _s15 = mem_copy(b, out_off + p + 5, 9856, 46) in (_s15 != 999999999 ? (let _s16 = wr8(b, out_off + 0, 2) in (_s16 != 999999999 ? (let _s17 = wr24be(b, out_off + 1, total - 4) in (_s17 != 999999999 ? (let _s18 = wr64(b, 16360, total) in (_s18 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn parse_sh_ext_step(b:int, _iter_i:int) -> int =
  let p = rd64(b, 16456) in
  let endv = rd64(b, 16464) in
  let ok = rd64(b, 16448) in
  (ok == 1 && (p + 4 <= endv) ? (
    let buf = rd64(b, 16368) in
    let et = rd16be(b, buf + p) in
    let el = rd16be(b, buf + p + 2) in
    let p2 = p + 4 in
    ((p2 + el <= endv) ? (
  let _s0 = (et == 43 && el == 2 && rd16be(b, buf + p2) == 772 ? wr64(b, 16480, 1) : 0) in (_s0 != 999999999 ? (let _s1 = (et == 51 && el == 36 && rd16be(b, buf + p2) == 29 && rd16be(b, buf + p2 + 2) == 32 ? (let _cp = mem_copy(b, rd64(b, 16376), buf + p2 + 4, 32) in (_cp != 999999999 ? wr64(b, 16472, 1) : 0)) : 0) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16456, p2 + el) in (_s2 != 999999999 ? (b) : 0)) : 0)) : 0)
    ) : wr64(b, 16448, 0))
  ) : b);

effect(mmap)
fn parse_server_hello(b:int, buf_off:int, ln:int, out_pub:int) -> int =
  let _h0 = wr64(b, 16224, 0) in
  let ok0 = (_h0 != 999999999 && ln >= 44 && rd8(b, buf_off) == 2 && (rd24be(b, buf_off + 1) + 4 == ln) && rd16be(b, buf_off + 4) == 771) in
  (ok0 ? (
    let hrr = mem_eq(b, buf_off + 6, 528, 32) in
    let _h1 = wr64(b, 16224, hrr) in
    let sid_len = (_h1 != 999999999 ? rd8(b, buf_off + 38) : 0) in
    let p1 = 39 + sid_len in
    (p1 + 5 <= ln ? (
      let suite = rd16be(b, buf_off + p1) in
      let _s0 = wr64(b, 16216, suite) in
      let ok_s = (_s0 != 999999999 && (suite == 4865 || suite == 4866 || suite == 4867) && (rd8(b, buf_off + p1 + 2) == 0)) in
      (ok_s ? (
        let ex_len = rd16be(b, buf_off + p1 + 3) in
        let p2 = p1 + 5 in
        (p2 + ex_len == ln ? (
          let _e = (
  let _s0 = wr64(b, 16368, buf_off) in (_s0 != 999999999 ? (let _s1 = wr64(b, 16376, out_pub) in (_s1 != 999999999 ? (let _s2 = wr64(b, 16456, p2) in (_s2 != 999999999 ? (let _s3 = wr64(b, 16464, p2 + ex_len) in (_s3 != 999999999 ? (let _s4 = wr64(b, 16448, 1) in (_s4 != 999999999 ? (let _s5 = wr64(b, 16480, 0) in (_s5 != 999999999 ? (let _s6 = wr64(b, 16472, 0) in (_s6 != 999999999 ? (let _s7 = iterate(parse_sh_ext_step, 8, b) in (_s7 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)
          ) in
          let okf = (_e != 999999999 && rd64(b, 16448) == 1 && rd64(b, 16456) == p2 + ex_len && rd64(b, 16480) == 1 && rd64(b, 16472) == 1) in
          wr64(b, 16360, okf ? 1 : 0)
        ) : wr64(b, 16360, 0))
      ) : wr64(b, 16360, 0))
    ) : wr64(b, 16360, 0))
  ) : wr64(b, 16360, 0));

effect(mmap)
fn chk(b:int, cond:int) -> int =
  let _s0 = wr64(b, 16240, rd64(b, 16240) + 1) in (_s0 != 999999999 ? (let _s1 = (cond != 0 ? 0 : wr64(b, 16248, rd64(b, 16248) + 1)) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn init_vec_step(b:int, _iter_i:int) -> int =
  let i = rd64(b, 16320) in
  let _s0 = wr8(b, 8384 + i, (i + 1) & 255) in (_s0 != 999999999 ? (let _s1 = wr8(b, 8416 + i, (160 + i) & 255) in (_s1 != 999999999 ? (let _s2 = wr8(b, 8464 + i, (16 + i) & 255) in (_s2 != 999999999 ? (let _s3 = wr8(b, 8496 + i, (80 + i) & 255) in (_s3 != 999999999 ? (let _s4 = wr8(b, 10560 + i, (66 ^ i) & 255) in (_s4 != 999999999 ? (let _s5 = (i < 8 ? wr8(b, 8448 + i, (224 + i) & 255) : 0) in (_s5 != 999999999 ? (let _s6 = wr64(b, 16320, i + 1) in (_s6 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn wr_u2(b:int, off:int, v:int) -> int =
  let _s0 = wr8(b, off, 48 + (v / 10)) in (_s0 != 999999999 ? (let _s1 = wr8(b, off + 1, 48 + (v % 10)) in (_s1 != 999999999 ? (b) : 0)) : 0);

effect(mmap)
fn test_part1_kats(b:int) -> int =
  let _s0 = init_sbox(b) in (_s0 != 999999999 ? (let _s1 = init_sha_k(b) in (_s1 != 999999999 ? (let _s2 = init_rcon(b) in (_s2 != 999999999 ? (let _s3 = init_hrr_rand(b) in (_s3 != 999999999 ? (let _s4 = init_sha_h0(b) in (_s4 != 999999999 ? (let _s5 = init_all_strs(b) in (_s5 != 999999999 ? (let _s6 = wr64(b, 16240, 0) in (_s6 != 999999999 ? (let _s7 = wr64(b, 16248, 0) in (_s7 != 999999999 ? (let _s8 = sha256_once(b, 0, 0, 8192) in (_s8 != 999999999 ? (let _s9 = chk(b, mem_eq(b, 8192, 13216, 32)) in (_s9 != 999999999 ? (let _s10 = sha256_once(b, 13000, 17, 8256) in (_s10 != 999999999 ? (let _s11 = chk(b, mem_eq(b, 8256, 13248, 32)) in (_s11 != 999999999 ? (let _s12 = mem_zero(b, 8288, 32) in (_s12 != 999999999 ? (let _s13 = hkdf_extract(b, 0, 0, 8288, 32, 8320) in (_s13 != 999999999 ? (let _s14 = chk(b, mem_eq(b, 8320, 13280, 32)) in (_s14 != 999999999 ? (let _s15 = hkdf_expand_label(b, 8320, 13024, 7, 8192, 32, 8352, 32) in (_s15 != 999999999 ? (let _s16 = chk(b, mem_eq(b, 8352, 13312, 32)) in (_s16 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn test_part2_hello(b:int) -> int =
  let _a = (
  let _s0 = wr64(b, 16320, 0) in (_s0 != 999999999 ? (let _s1 = iterate(init_vec_step, 32, b) in (_s1 != 999999999 ? (let _s2 = build_client_hello(b, 8544, 8384, 8448, 8, 8464) in (_s2 != 999999999 ? (b) : 0)) : 0)) : 0)
  ) in
  let ch_len = (_a != 999999999 ? rd64(b, 16360) : 0) in
  let _b = (
  let _s0 = parse_client_hello(b, 8544, ch_len, 9824) in (_s0 != 999999999 ? (let _s1 = chk(b, rd64(b, 16360) == 1 ? 1 : 0) in (_s1 != 999999999 ? (let _s2 = chk(b, (rd64(b, 16232) == 1 && mem_eq(b, 9824, 8464, 32) == 1) ? 1 : 0) in (_s2 != 999999999 ? (let _s3 = parse_client_hello(b, 8544, ch_len - 1, 9824) in (_s3 != 999999999 ? (let _s4 = chk(b, rd64(b, 16360) == 0 ? 1 : 0) in (_s4 != 999999999 ? (let _s5 = mem_copy(b, 9056, 8544, ch_len) in (_s5 != 999999999 ? (let _s6 = wr8(b, 9056 + 5, 2) in (_s6 != 999999999 ? (let _s7 = parse_client_hello(b, 9056, ch_len, 9824) in (_s7 != 999999999 ? (let _s8 = chk(b, rd64(b, 16360) == 0 ? 1 : 0) in (_s8 != 999999999 ? (let _s9 = build_server_hello(b, 8800, 8416, 8448, 8, 4866, 8496) in (_s9 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)
  ) in
  let sh_len = (_b != 999999999 ? rd64(b, 16360) : 0) in
  let _c = (
  let _s0 = parse_server_hello(b, 8800, sh_len, 9824) in (_s0 != 999999999 ? (let _s1 = chk(b, rd64(b, 16360) == 1 ? 1 : 0) in (_s1 != 999999999 ? (let _s2 = chk(b, (rd64(b, 16216) == 4866 && rd64(b, 16224) == 0 && mem_eq(b, 9824, 8496, 32) == 1) ? 1 : 0) in (_s2 != 999999999 ? (let _s3 = build_server_hello(b, 9568, 8256, 8448, 8, 4866, 8496) in (_s3 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)
  ) in
  let hrr_len = (_c != 999999999 ? rd64(b, 16360) : 0) in
  let _s0 = parse_server_hello(b, 9568, hrr_len, 9824) in (_s0 != 999999999 ? (let _s1 = chk(b, (rd64(b, 16360) == 1 && rd64(b, 16224) == 1) ? 1 : 0) in (_s1 != 999999999 ? (let _s2 = mem_copy(b, 9312, 8800, sh_len) in (_s2 != 999999999 ? (let _s3 = wr8(b, 9312 + 48, 255) in (_s3 != 999999999 ? (let _s4 = parse_server_hello(b, 9312, sh_len, 9824) in (_s4 != 999999999 ? (let _s5 = chk(b, rd64(b, 16360) == 0 ? 1 : 0) in (_s5 != 999999999 ? (let _s6 = wr64(b, 16256, ch_len) in (_s6 != 999999999 ? (let _s7 = wr64(b, 16256 + 8, sh_len) in (_s7 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn test_part3_keysched(b:int) -> int =
  let ch_len = rd64(b, 16256) in
  let sh_len = rd64(b, 16256 + 8) in
  let _s0 = mem_copy(b, 10000, 8544, ch_len) in (_s0 != 999999999 ? (let _s1 = mem_copy(b, 10000 + ch_len, 8800, sh_len) in (_s1 != 999999999 ? (let _s2 = sha256_once(b, 10000, ch_len + sh_len, 10528) in (_s2 != 999999999 ? (let _s3 = hkdf_extract(b, 8352, 32, 10560, 32, 10592) in (_s3 != 999999999 ? (let _s4 = hkdf_expand_label(b, 10592, 13032, 12, 10528, 32, 10624, 32) in (_s4 != 999999999 ? (let _s5 = hkdf_expand_label(b, 10592, 13048, 12, 10528, 32, 10656, 32) in (_s5 != 999999999 ? (let _s6 = hkdf_expand_label(b, 10592, 13024, 7, 8192, 32, 10688, 32) in (_s6 != 999999999 ? (let _s7 = hkdf_extract(b, 10688, 32, 8288, 32, 10720) in (_s7 != 999999999 ? (let _s8 = hkdf_expand_label(b, 10720, 13064, 12, 10528, 32, 10752, 32) in (_s8 != 999999999 ? (let _s9 = hkdf_expand_label(b, 10720, 13080, 12, 10528, 32, 10784, 32) in (_s9 != 999999999 ? (let _s10 = hkdf_expand_label(b, 10752, 13096, 3, 0, 0, 10816, 32) in (_s10 != 999999999 ? (let _s11 = hkdf_expand_label(b, 10752, 13104, 2, 0, 0, 10848, 12) in (_s11 != 999999999 ? (let _s12 = hkdf_expand_label(b, 10784, 13096, 3, 0, 0, 10864, 32) in (_s12 != 999999999 ? (let _s13 = hkdf_expand_label(b, 10784, 13104, 2, 0, 0, 10896, 12) in (_s13 != 999999999 ? (let _s14 = hkdf_expand_label(b, 10624, 13112, 8, 0, 0, 10912, 32) in (_s14 != 999999999 ? (let _s15 = hmac_sha256(b, 10912, 32, 10528, 32, 10944) in (_s15 != 999999999 ? (let _s16 = chk(b, mem_eq(b, 10624, 10656, 32) == 0 ? 1 : 0) in (_s16 != 999999999 ? (let _s17 = chk(b, mem_eq(b, 10752, 10784, 32) == 0 ? 1 : 0) in (_s17 != 999999999 ? (let _s18 = chk(b, mem_eq(b, 10816, 10864, 32) == 0 ? 1 : 0) in (_s18 != 999999999 ? (let _s19 = chk(b, mem_eq(b, 10944, 8288, 32) == 0 ? 1 : 0) in (_s19 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn test_part4_aes_gcm(b:int) -> int =
  let _s0 = mem_zero(b, 10976, 16) in (_s0 != 999999999 ? (let _s1 = aes256_expand(b, 8288) in (_s1 != 999999999 ? (let _s2 = aes256_enc_block(b, 10976, 10992) in (_s2 != 999999999 ? (let _s3 = chk(b, mem_eq(b, 10992, 13344, 16)) in (_s3 != 999999999 ? (let _s4 = mem_zero(b, 11008, 12) in (_s4 != 999999999 ? (let _s5 = aes256_gcm_seal(b, 8288, 11008, 0, 0, 10976, 16, 11024, 11040) in (_s5 != 999999999 ? (let _s6 = chk(b, mem_eq(b, 11024, 13360, 16)) in (_s6 != 999999999 ? (let _s7 = chk(b, mem_eq(b, 11040, 13376, 16)) in (_s7 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn test_part5_records(b:int) -> int =
  let _s0 = tls13_seal_record(b, 10816, 10848, 0, 23, 13128, 24, 5, 11136) in
  let r0_len = (_s0 != 999999999 ? rd64(b, 16360) : 0) in
  let _s1 = (
  let _s0 = chk(b, r0_len == 51 ? 1 : 0) in (_s0 != 999999999 ? (let _s1 = tls13_open_record(b, 10816, 10848, 0, 11136, r0_len, 11904) in (_s1 != 999999999 ? (let _s2 = chk(b, (rd64(b, 16360) == 1 && rd64(b, 16192) == 23 && rd64(b, 16200) == 24 && mem_eq(b, 11904, 13128, 24) == 1) ? 1 : 0) in (_s2 != 999999999 ? (let _s3 = tls13_seal_record(b, 10864, 10896, 1, 22, 13152, 4, 0, 11392) in (_s3 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)
  ) in
  let r1_len = (_s1 != 999999999 ? rd64(b, 16360) : 0) in
  let _s0 = chk(b, r1_len == 26 ? 1 : 0) in (_s0 != 999999999 ? (let _s1 = tls13_open_record(b, 10864, 10896, 1, 11392, r1_len, 11904) in (_s1 != 999999999 ? (let _s2 = chk(b, (rd64(b, 16360) == 1 && rd64(b, 16192) == 22 && rd64(b, 16200) == 4 && mem_eq(b, 11904, 13152, 4) == 1) ? 1 : 0) in (_s2 != 999999999 ? (let _s3 = tls13_open_record(b, 10816, 10848, 1, 11136, r0_len, 11904) in (_s3 != 999999999 ? (let _s4 = chk(b, rd64(b, 16360) == 0 ? 1 : 0) in (_s4 != 999999999 ? (let _s5 = mem_copy(b, 11648, 11136, r0_len) in (_s5 != 999999999 ? (let _s6 = wr8(b, 11648 + r0_len - 1, rd8(b, 11648 + r0_len - 1) ^ 1) in (_s6 != 999999999 ? (let _s7 = tls13_open_record(b, 10816, 10848, 0, 11648, r0_len, 11904) in (_s7 != 999999999 ? (let _s8 = chk(b, rd64(b, 16360) == 0 ? 1 : 0) in (_s8 != 999999999 ? (let _s9 = mem_copy(b, 11648, 11136, r0_len) in (_s9 != 999999999 ? (let _s10 = wr8(b, 11648, 22) in (_s10 != 999999999 ? (let _s11 = tls13_open_record(b, 10816, 10848, 0, 11648, r0_len, 11904) in (_s11 != 999999999 ? (let _s12 = chk(b, rd64(b, 16360) == 0 ? 1 : 0) in (_s12 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);

effect(mmap, fs_rw)
fn run_tests(b:int) -> int =
  let _all = (
  let _s0 = test_part1_kats(b) in (_s0 != 999999999 ? (let _s1 = test_part2_hello(b) in (_s1 != 999999999 ? (let _s2 = test_part3_keysched(b) in (_s2 != 999999999 ? (let _s3 = test_part4_aes_gcm(b) in (_s3 != 999999999 ? (let _s4 = test_part5_records(b) in (_s4 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)
  ) in
  let checks = (_all != 999999999 ? rd64(b, 16240) : 0) in
  let fails = (_all != 999999999 ? rd64(b, 16248) : 1) in
  let passed = checks - fails in
  let _fmt = (
  let _s0 = mem_copy(b, 12288, 13160, 22) in (_s0 != 999999999 ? (let _s1 = (fails == 0 ? mem_copy(b, 12288 + 22, 13184, 12) : mem_copy(b, 12288 + 22, 13200, 12)) in (_s1 != 999999999 ? (let _s2 = wr_u2(b, 12288 + 34, passed) in (_s2 != 999999999 ? (let _s3 = wr8(b, 12288 + 36, 47) in (_s3 != 999999999 ? (let _s4 = wr_u2(b, 12288 + 37, checks) in (_s4 != 999999999 ? (let _s5 = wr8(b, 12288 + 39, 10) in (_s5 != 999999999 ? (b) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)
  ) in
  let _w = (_fmt != 999999999 ? sys_write(1, b + 12288, 40) : 0) in
  let _ex = (_w != 999999999 ? sys_exit(fails == 0 ? 0 : 1) : sys_exit(1)) in
  (_ex != 999999999 ? 0 : 1);

effect(mmap, fs_rw)
fn main() -> int =
  let b = sys_mmap_rw(32768) in
  run_tests(b);
