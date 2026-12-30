// Shared zero-libc helpers for integration/pkg-cli-gs/{gs_pkg_cli,pkg-work}.gs (salt=95901)
import "std/slice.gs"
import "integration/pkg-cli-gs/pkg_cli_common.gs"

/// Rotates a 32-bit value right by the given bit count.

/// Populates SHA-256 round constants K[0..7].
effect(mmap)
fn s256_init_k0(c:int) -> int =
  let _0 = s256_set_u32(c, 320, 1116352408) in let _1 = s256_set_u32(c, 324, 1899447441) in
  let _2 = s256_set_u32(c, 328, 3049323471) in let _3 = s256_set_u32(c, 332, 3921009573) in
  let _4 = s256_set_u32(c, 336, 961987163) in let _5 = s256_set_u32(c, 340, 1508970993) in
  let _6 = s256_set_u32(c, 344, 2453635748) in let _7 = s256_set_u32(c, 348, 2870763221) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

/// Populates SHA-256 round constants K[8..15].
effect(mmap)
fn s256_init_k1(c:int) -> int =
  let _0 = s256_set_u32(c, 352, 3624381080) in let _1 = s256_set_u32(c, 356, 310598401) in
  let _2 = s256_set_u32(c, 360, 607225278) in let _3 = s256_set_u32(c, 364, 1426881987) in
  let _4 = s256_set_u32(c, 368, 1925078388) in let _5 = s256_set_u32(c, 372, 2162078206) in
  let _6 = s256_set_u32(c, 376, 2614888103) in let _7 = s256_set_u32(c, 380, 3248222580) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

/// Populates SHA-256 round constants K[16..23].
effect(mmap)
fn s256_init_k2(c:int) -> int =
  let _0 = s256_set_u32(c, 384, 3835390401) in let _1 = s256_set_u32(c, 388, 4022224774) in
  let _2 = s256_set_u32(c, 392, 264347078) in let _3 = s256_set_u32(c, 396, 604807628) in
  let _4 = s256_set_u32(c, 400, 770255983) in let _5 = s256_set_u32(c, 404, 1249150122) in
  let _6 = s256_set_u32(c, 408, 1555081692) in let _7 = s256_set_u32(c, 412, 1996064986) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

/// Populates SHA-256 round constants K[24..31].
effect(mmap)
fn s256_init_k3(c:int) -> int =
  let _0 = s256_set_u32(c, 416, 2554220882) in let _1 = s256_set_u32(c, 420, 2821834349) in
  let _2 = s256_set_u32(c, 424, 2952996808) in let _3 = s256_set_u32(c, 428, 3210313671) in
  let _4 = s256_set_u32(c, 432, 3336571891) in let _5 = s256_set_u32(c, 436, 3584528711) in
  let _6 = s256_set_u32(c, 440, 113926993) in let _7 = s256_set_u32(c, 444, 338241895) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

/// Populates SHA-256 round constants K[32..39].
effect(mmap)
fn s256_init_k4(c:int) -> int =
  let _0 = s256_set_u32(c, 448, 666307205) in let _1 = s256_set_u32(c, 452, 773529912) in
  let _2 = s256_set_u32(c, 456, 1294757372) in let _3 = s256_set_u32(c, 460, 1396182291) in
  let _4 = s256_set_u32(c, 464, 1695183700) in let _5 = s256_set_u32(c, 468, 1986661051) in
  let _6 = s256_set_u32(c, 472, 2177026350) in let _7 = s256_set_u32(c, 476, 2456956037) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

/// Populates SHA-256 round constants K[40..47].
effect(mmap)
fn s256_init_k5(c:int) -> int =
  let _0 = s256_set_u32(c, 480, 2730485921) in let _1 = s256_set_u32(c, 484, 2820302411) in
  let _2 = s256_set_u32(c, 488, 3259730800) in let _3 = s256_set_u32(c, 492, 3345764771) in
  let _4 = s256_set_u32(c, 496, 3516065817) in let _5 = s256_set_u32(c, 500, 3600352804) in
  let _6 = s256_set_u32(c, 504, 4094571909) in let _7 = s256_set_u32(c, 508, 275423344) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

/// Populates SHA-256 round constants K[48..55].
effect(mmap)
fn s256_init_k6(c:int) -> int =
  let _0 = s256_set_u32(c, 512, 430227734) in let _1 = s256_set_u32(c, 516, 506948616) in
  let _2 = s256_set_u32(c, 520, 659060556) in let _3 = s256_set_u32(c, 524, 883997877) in
  let _4 = s256_set_u32(c, 528, 958139571) in let _5 = s256_set_u32(c, 532, 1322822218) in
  let _6 = s256_set_u32(c, 536, 1537002063) in let _7 = s256_set_u32(c, 540, 1747873779) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

/// Populates SHA-256 round constants K[56..63].
effect(mmap)
fn s256_init_k7(c:int) -> int =
  let _0 = s256_set_u32(c, 544, 1955562222) in let _1 = s256_set_u32(c, 548, 2024104815) in
  let _2 = s256_set_u32(c, 552, 2227730452) in let _3 = s256_set_u32(c, 556, 2361852424) in
  let _4 = s256_set_u32(c, 560, 2428436474) in let _5 = s256_set_u32(c, 564, 2756734187) in
  let _6 = s256_set_u32(c, 568, 3204031479) in let _7 = s256_set_u32(c, 572, 3329325298) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

/// Loads one big-endian message schedule word W[i] from a block.
effect(mmap)
fn s256_load_w_step(acc:int, i:int, c:int) -> int =
  let w = s256_get_u32(c, 32 + i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

/// Computes one expanded SHA-256 message schedule word W[i].
effect(mmap)
fn s256_exp_w_step(acc:int, i:int, c:int) -> int =
  let idx = i + 16 in
  let w15 = s256_get_u32(c, 640 + (idx - 15) * 4) in
  let w2 = s256_get_u32(c, 640 + (idx - 2) * 4) in
  let s0 = bslice_rotr32(w15, 7) ^ bslice_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = bslice_rotr32(w2, 17) ^ bslice_rotr32(w2, 19) ^ (w2 >> 10) in
  let w16 = s256_get_u32(c, 640 + (idx - 16) * 4) in
  let w7 = s256_get_u32(c, 640 + (idx - 7) * 4) in
  let _s = s256_set_u32(c, 640 + idx * 4, s256_m32(w16 + s0 + w7 + s1)) in
  acc + (_s & 0);

/// Executes one SHA-256 compression round step.
effect(mmap)
fn s256_round_step(acc:int, i:int, c:int) -> int =
  let a = s256_get_u32(c, 128) in let b = s256_get_u32(c, 132) in
  let cv = s256_get_u32(c, 136) in let d = s256_get_u32(c, 140) in
  let e = s256_get_u32(c, 144) in let f = s256_get_u32(c, 148) in
  let g = s256_get_u32(c, 152) in let h = s256_get_u32(c, 156) in
  let S1 = bslice_rotr32(e, 6) ^ bslice_rotr32(e, 11) ^ bslice_rotr32(e, 25) in
  let ch = (e & f) ^ (s256_m32(0 - 1 - e) & g) in
  let t1 = s256_m32(h + S1 + ch + s256_get_u32(c, 320 + i * 4) + s256_get_u32(c, 640 + i * 4)) in
  let S0 = bslice_rotr32(a, 2) ^ bslice_rotr32(a, 13) ^ bslice_rotr32(a, 22) in
  let maj = (a & b) ^ (a & cv) ^ (b & cv) in
  let t2 = s256_m32(S0 + maj) in
  let _0 = s256_set_u32(c, 156, g) in let _1 = s256_set_u32(c, 152, f) in
  let _2 = s256_set_u32(c, 148, e) in let _3 = s256_set_u32(c, 144, s256_m32(d + t1)) in
  let _4 = s256_set_u32(c, 140, cv) in let _5 = s256_set_u32(c, 136, b) in
  let _6 = s256_set_u32(c, 132, a) in let _7 = s256_set_u32(c, 128, s256_m32(t1 + t2)) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

/// Initializes the first segment of the PRP lookup pool.
effect(mmap)
fn init_prp_pool_0(b:int) -> int =
  let _u1 = buf_set_u64(b, 429056, 7022078772697526319) in
  let _u2 = buf_set_u64(b, 429064, 29548) in
  let _u3 = buf_set_u64(b, 429072, 7022078772697526319) in
  let _u4 = buf_set_u64(b, 429080, 3346294868894774124) in
  let _u5 = buf_set_u64(b, 429088, 0) in
  let _u6 = buf_set_u64(b, 429096, 7022078772697526319) in
  let _u7 = buf_set_u64(b, 429104, 3109740) in
  let _u8 = buf_set_u64(b, 429112, 474316237358) in
  let _u9 = buf_set_u64(b, 429120, 4189021028785791611) in
  let _u10 = buf_set_u64(b, 429128, 8246140857220036386) in
  let _u11 = buf_set_u64(b, 429136, 3180223452681302127) in
  let _u12 = buf_set_u64(b, 429144, 2482456962322952994) in
  let _u13 = buf_set_u64(b, 429152, 8317990660740227642) in
  let _u14 = buf_set_u64(b, 429160, 7953752912891634789) in
  let _u15 = buf_set_u64(b, 429168, 4189020869821362020) in
  let _u16 = buf_set_u64(b, 429176, 34) in
  let _u17 = buf_set_u64(b, 429184, 8027775661515090978) in
  let _u18 = buf_set_u64(b, 429192, 8531350561545134706) in
  let _u19 = buf_set_u64(b, 429200, 16363406360146793) in
  let _u20 = buf_set_u64(b, 429208, 7310874250626346109) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes the second segment of the PRP lookup pool.
effect(mmap)
fn init_prp_pool_1(b:int) -> int =
  let _u1 = buf_set_u64(b, 429216, 975336563) in
  let _u2 = buf_set_u64(b, 429224, 2685) in
  let _u3 = buf_set_u64(b, 429232, 7022364309382498939) in
  let _u4 = buf_set_u64(b, 429240, 8080056115514275188) in
  let _u5 = buf_set_u64(b, 429248, 2478217241425899378) in
  let _u6 = buf_set_u64(b, 429256, 7164770856388790828) in
  let _u7 = buf_set_u64(b, 429264, 755232796572807016) in
  let _u8 = buf_set_u64(b, 429272, 8531350560016703520) in
  let _u9 = buf_set_u64(b, 429280, 2322206415573840745) in
  let _u10 = buf_set_u64(b, 429288, 0) in
  let _u11 = buf_set_u64(b, 429296, 2314861394662531082) in
  let _u12 = buf_set_u64(b, 429304, 7378707516632426530) in
  let _u13 = buf_set_u64(b, 429312, 37521809630281) in
  let _u14 = buf_set_u64(b, 429320, 175966754) in
  let _u15 = buf_set_u64(b, 429328, 8027775661514969927) in
  let _u16 = buf_set_u64(b, 429336, 7306930285074129010) in
  let _u17 = buf_set_u64(b, 429344, 7309955058905397860) in
  let _u18 = buf_set_u64(b, 429352, 7142820508308890721) in
  let _u19 = buf_set_u64(b, 429360, 7647240184772326005) in
  let _u20 = buf_set_u64(b, 429368, 6998712986654373231) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes the third segment of the PRP lookup pool.
effect(mmap)
fn init_prp_pool_2(b:int) -> int =
  let _u1 = buf_set_u64(b, 429376, 7307502048463840366) in
  let _u2 = buf_set_u64(b, 429384, 751654054884614263) in
  let _u3 = buf_set_u64(b, 429392, 0) in
  let _u4 = buf_set_u64(b, 429400, 2334106421097295433) in
  let _u5 = buf_set_u64(b, 429408, 8462952472512590447) in
  let _u6 = buf_set_u64(b, 429416, 8028264827789014128) in
  let _u7 = buf_set_u64(b, 429424, 7309940795038921333) in
  let _u8 = buf_set_u64(b, 429432, 44634894179) in
  let _u9 = buf_set_u64(b, 429440, 8367798494427701574) in
  let _u10 = buf_set_u64(b, 429448, 7163377007770804335) in
  let _u11 = buf_set_u64(b, 429456, 8243117977749974113) in
  let _u12 = buf_set_u64(b, 429464, 2329283636998924659) in
  let _u13 = buf_set_u64(b, 429472, 8030604370098941815) in
  let _u14 = buf_set_u64(b, 429480, 11460607700848) in
  let _u15 = buf_set_u64(b, 429488, 3978425819141910832) in
  let _u16 = buf_set_u64(b, 429496, 7378413942531504440) in
  let _u17 = buf_set_u64(b, 429504, 0) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes the full PRP lookup pool buffer.
effect(mmap)
fn init_prp_pool(b:int) -> int =
  let p0 = init_prp_pool_0(b) in
  let p1 = init_prp_pool_1(b) in
  let p2 = init_prp_pool_2(b) in
  p0 + p1 + p2;

/// Copies 64 bytes into a SHA-256 staging buffer in one step.
effect(mmap)
fn step_s256_cp64(b:int, i:int) -> int =
  let v = buf_byte(b, buf_u64(b, 772112) + i) in
  let _w = buf_set_byte(b, buf_u64(b, 772120) + i, v) in
  _w != 999999999 ? b : b;

/// Initializes the first segment of the RVC lookup pool.
effect(mmap)
fn init_rvc_pool_0(b:int) -> int =
  let _u1 = buf_set_u64(b, 429568, 8320230340222612015) in
  let _u2 = buf_set_u64(b, 429576, 0) in
  let _u3 = buf_set_u64(b, 429584, 8320230340222612015) in
  let _u4 = buf_set_u64(b, 429592, 47) in
  let _u5 = buf_set_u64(b, 429600, 8320230340222612015) in
  let _u6 = buf_set_u64(b, 429608, 51060407545391) in
  let _u7 = buf_set_u64(b, 429616, 8390321989971440175) in
  let _u8 = buf_set_u64(b, 429624, 115) in
  let _u9 = buf_set_u64(b, 429632, 8390321989971440175) in
  let _u10 = buf_set_u64(b, 429640, 12147) in
  let _u11 = buf_set_u64(b, 429648, 8390321989971440175) in
  let _u12 = buf_set_u64(b, 429656, 13071464331620211) in
  let _u13 = buf_set_u64(b, 429664, 8319683848551211643) in
  let _u14 = buf_set_u64(b, 429672, 7307502048463960610) in
  let _u15 = buf_set_u64(b, 429680, 7309942718126646647) in
  let _u16 = buf_set_u64(b, 429688, 4189020870106507638) in
  let _u17 = buf_set_u64(b, 429696, 34) in
  let _u18 = buf_set_u64(b, 429704, 7953758699403750434) in
  let _u19 = buf_set_u64(b, 429712, 2479358456530954612) in
  let _u20 = buf_set_u64(b, 429720, 8762) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes the second segment of the RVC lookup pool.
effect(mmap)
fn init_rvc_pool_1(b:int) -> int =
  let _u1 = buf_set_u64(b, 429728, 8316308364994948130) in
  let _u2 = buf_set_u64(b, 429736, 249685765993) in
  let _u3 = buf_set_u64(b, 429744, 8245924219001578028) in
  let _u4 = buf_set_u64(b, 429752, 7599372962113468962) in
  let _u5 = buf_set_u64(b, 429760, 63919556094323) in
  let _u6 = buf_set_u64(b, 429768, 8319683848551211643) in
  let _u7 = buf_set_u64(b, 429776, 7307502048463960610) in
  let _u8 = buf_set_u64(b, 429784, 7953675989863916919) in
  let _u9 = buf_set_u64(b, 429792, 2484643539048163427) in
  let _u10 = buf_set_u64(b, 429800, 7957695010998478194) in
  let _u11 = buf_set_u64(b, 429808, 14882) in
  let _u12 = buf_set_u64(b, 429816, 8026661800519019645) in
  let _u13 = buf_set_u64(b, 429824, 6573604485099775590) in
  let _u14 = buf_set_u64(b, 429832, 7953758699403750493) in
  let _u15 = buf_set_u64(b, 429840, 2479358456530954612) in
  let _u16 = buf_set_u64(b, 429848, 8762) in
  let _u17 = buf_set_u64(b, 429856, 7307502048463957026) in
  let _u18 = buf_set_u64(b, 429864, 37633080445303) in
  let _u19 = buf_set_u64(b, 429872, 687394) in
  let _u20 = buf_set_u64(b, 429880, 8319683848551211643) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes the third segment of the RVC lookup pool.
effect(mmap)
fn init_rvc_pool_2(b:int) -> int =
  let _u1 = buf_set_u64(b, 429888, 8098988783378250274) in
  let _u2 = buf_set_u64(b, 429896, 7309942718126646644) in
  let _u3 = buf_set_u64(b, 429904, 4189020870106507638) in
  let _u4 = buf_set_u64(b, 429912, 34) in
  let _u5 = buf_set_u64(b, 429920, 8319683848551211643) in
  let _u6 = buf_set_u64(b, 429928, 8098988783378250274) in
  let _u7 = buf_set_u64(b, 429936, 7309942718126646644) in
  let _u8 = buf_set_u64(b, 429944, 4189032028197579126) in
  let _u9 = buf_set_u64(b, 429952, 8389750278319186476) in
  let _u10 = buf_set_u64(b, 429960, 4189025448170644329) in
  let _u11 = buf_set_u64(b, 429968, 34) in
  let _u12 = buf_set_u64(b, 429976, 7594585633987898402) in
  let _u13 = buf_set_u64(b, 429984, 2484679924669183088) in
  let _u14 = buf_set_u64(b, 429992, 7226438354537440626) in
  let _u15 = buf_set_u64(b, 430000, 2243106) in
  let _u16 = buf_set_u64(b, 430008, 8463496752511724578) in
  let _u17 = buf_set_u64(b, 430016, 7305792289362289267) in
  let _u18 = buf_set_u64(b, 430024, 9033514014241813616) in
  let _u19 = buf_set_u64(b, 430032, 10) in
  let _u20 = buf_set_u64(b, 430040, 5293811390629638690) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes the fourth segment of the RVC lookup pool.
effect(mmap)
fn init_rvc_pool_3(b:int) -> int =
  let _u1 = buf_set_u64(b, 430048, 8804) in
  let _u2 = buf_set_u64(b, 430056, 7598819836007117602) in
  let _u3 = buf_set_u64(b, 430064, 2466321577946466403) in
  let _u4 = buf_set_u64(b, 430072, 8245940423039799877) in
  let _u5 = buf_set_u64(b, 430080, 8603398620390236267) in
  let _u6 = buf_set_u64(b, 430088, 2334102023183623712) in
  let _u7 = buf_set_u64(b, 430096, 7598542776302595956) in
  let _u8 = buf_set_u64(b, 430104, 7596850692080301171) in
  let _u9 = buf_set_u64(b, 430112, 11516626362723) in
  let _u10 = buf_set_u64(b, 430120, 8245940423039799877) in
  let _u11 = buf_set_u64(b, 430128, 8317990652099108971) in
  let _u12 = buf_set_u64(b, 430136, 7956017156253884517) in
  let _u13 = buf_set_u64(b, 430144, 8533873931993423975) in
  let _u14 = buf_set_u64(b, 430152, 8531350552572423265) in
  let _u15 = buf_set_u64(b, 430160, 11425845568873) in
  let _u16 = buf_set_u64(b, 430168, 8245940423039799877) in
  let _u17 = buf_set_u64(b, 430176, 8317990652099108971) in
  let _u18 = buf_set_u64(b, 430184, 8603398620390236261) in
  let _u19 = buf_set_u64(b, 430192, 2334116329619288608) in
  let _u20 = buf_set_u64(b, 430200, 2334956331002456429) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes the fifth segment of the RVC lookup pool.
effect(mmap)
fn init_rvc_pool_4(b:int) -> int =
  let _u1 = buf_set_u64(b, 430208, 7309462460549853807) in
  let _u2 = buf_set_u64(b, 430216, 174351730) in
  let _u3 = buf_set_u64(b, 430224, 8245940423039799877) in
  let _u4 = buf_set_u64(b, 430232, 8317990652099108971) in
  let _u5 = buf_set_u64(b, 430240, 7234307576302018661) in
  let _u6 = buf_set_u64(b, 430248, 8318822993961645088) in
  let _u7 = buf_set_u64(b, 430256, 7305794561370256233) in
  let _u8 = buf_set_u64(b, 430264, 7885649433054179433) in
  let _u9 = buf_set_u64(b, 430272, 2948256348857193) in
  let _u10 = buf_set_u64(b, 430280, 8245940423039799877) in
  let _u11 = buf_set_u64(b, 430288, 8603398620390236267) in
  let _u12 = buf_set_u64(b, 430296, 7310309148815483695) in
  let _u13 = buf_set_u64(b, 430304, 2338053650694168864) in
  let _u14 = buf_set_u64(b, 430312, 7521983764435790189) in
  let _u15 = buf_set_u64(b, 430320, 7809651266651582240) in
  let _u16 = buf_set_u64(b, 430328, 2661) in
  let _u17 = buf_set_u64(b, 430336, 8245940423039799877) in
  let _u18 = buf_set_u64(b, 430344, 8603398620390236267) in
  let _u19 = buf_set_u64(b, 430352, 7310309148815483695) in
  let _u20 = buf_set_u64(b, 430360, 7953674037063412768) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes the sixth segment of the RVC lookup pool.
effect(mmap)
fn init_rvc_pool_5(b:int) -> int =
  let _u1 = buf_set_u64(b, 430368, 7020677651336489059) in
  let _u2 = buf_set_u64(b, 430376, 7308324465885667702) in
  let _u3 = buf_set_u64(b, 430384, 10) in
  b + b + b;

/// Initializes the full RVC lookup pool buffer.
effect(mmap)
fn init_rvc_pool(b:int) -> int =
  let p0 = init_rvc_pool_0(b) in
  let p1 = init_rvc_pool_1(b) in
  let p2 = init_rvc_pool_2(b) in
  let p3 = init_rvc_pool_3(b) in
  let p4 = init_rvc_pool_4(b) in
  let p5 = init_rvc_pool_5(b) in
  p0 + p1 + p2 + p3 + p4 + p5;

// --- Shared with gs_pkg_cli.gs (salt=102801) ---

/// Loads one big-endian message schedule word directly from a pointer.
effect(mmap)
fn s256_load_w_ptr_step(acc:int, i:int, c:int) -> int =
  let ptr = rd_u64_le(c, 920) in
  let w = s256_get_u32(ptr, i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

