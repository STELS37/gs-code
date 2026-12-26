// Consolidated domain module: scripts/pure-gs/impact.gs

// Pure-GS zero-libc GS Control-Plane & Semantic Impact Engine
// Replaces scripts/gs-impact-engine.py (PT_INTERP=0, PT_DYNAMIC=0, DT_NEEDED=0).
//   b + 262144 ..  524287 : seal lines buf (262144 B)
//   b + 524288 ..  540671 : sorted subsystem names (256 * 64 = 16384 B)

// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs

import "std/slice.gs"
import "std/arena.gs"
import "std/hash_io.gs"
effect(mmap)
/// W22 impact ef1a98 wr u32 le (b, o, v) -> int.
fn w22_impact_ef1a98_wr_u32_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;


effect(mmap)
/// Ip w 0 (p) -> int.
fn ip_w_0(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 0, 1885434471) + w22_impact_ef1a98_wr_u32_le(p, 4, 104) + w22_impact_ef1a98_wr_u32_le(p, 8, 1919251825) + w22_impact_ef1a98_wr_u32_le(p, 12, 121) + w22_impact_ef1a98_wr_u32_le(p, 16, 1634757993) + w22_impact_ef1a98_wr_u32_le(p, 20, 29795) + w22_impact_ef1a98_wr_u32_le(p, 24, 1769104758) + w22_impact_ef1a98_wr_u32_le(p, 28, 31078) + w22_impact_ef1a98_wr_u32_le(p, 32, 1818850658) + w22_impact_ef1a98_wr_u32_le(p, 36, 100) + w22_impact_ef1a98_wr_u32_le(p, 40, 1819244133) + w22_impact_ef1a98_wr_u32_le(p, 44, 25974) + w22_impact_ef1a98_wr_u32_le(p, 48, 1684955496) + w22_impact_ef1a98_wr_u32_le(p, 52, 6710895) + w22_impact_ef1a98_wr_u32_le(p, 56, 1936338221) + w22_impact_ef1a98_wr_u32_le(p, 60, 28271);
effect(mmap)
/// Ip w 1 (p) -> int.
fn ip_w_1(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 64, 1869491501) + w22_impact_ef1a98_wr_u32_le(p, 68, 1667326765) + w22_impact_ef1a98_wr_u32_le(p, 72, 25960) + w22_impact_ef1a98_wr_u32_le(p, 76, 1633889581) + w22_impact_ef1a98_wr_u32_le(p, 80, 761620579) + w22_impact_ef1a98_wr_u32_le(p, 84, 7498084) + w22_impact_ef1a98_wr_u32_le(p, 88, 1868770605) + w22_impact_ef1a98_wr_u32_le(p, 92, 1937076338) + w22_impact_ef1a98_wr_u32_le(p, 96, 0) + w22_impact_ef1a98_wr_u32_le(p, 100, 1953705261) + w22_impact_ef1a98_wr_u32_le(p, 104, 6648431) + w22_impact_ef1a98_wr_u32_le(p, 108, 1768303917) + w22_impact_ef1a98_wr_u32_le(p, 112, 25964) + w22_impact_ef1a98_wr_u32_le(p, 116, 2037591341) + w22_impact_ef1a98_wr_u32_le(p, 120, 1819239021) + w22_impact_ef1a98_wr_u32_le(p, 124, 0);
effect(mmap)
/// Ip w 2 (p) -> int.
fn ip_w_2(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 128, 1868836141) + w22_impact_ef1a98_wr_u32_le(p, 132, 1852399981) + w22_impact_ef1a98_wr_u32_le(p, 136, 0) + w22_impact_ef1a98_wr_u32_le(p, 140, 1751330093) + w22_impact_ef1a98_wr_u32_le(p, 144, 1701277281) + w22_impact_ef1a98_wr_u32_le(p, 148, 1768303972) + w22_impact_ef1a98_wr_u32_le(p, 152, 7562604) + w22_impact_ef1a98_wr_u32_le(p, 156, 1768172845) + w22_impact_ef1a98_wr_u32_le(p, 160, 26214) + w22_impact_ef1a98_wr_u32_le(p, 164, 1919167789) + w22_impact_ef1a98_wr_u32_le(p, 168, 1970417017) + w22_impact_ef1a98_wr_u32_le(p, 172, 110) + w22_impact_ef1a98_wr_u32_le(p, 176, 1768172845) + w22_impact_ef1a98_wr_u32_le(p, 180, 1987011443) + w22_impact_ef1a98_wr_u32_le(p, 184, 7959141) + w22_impact_ef1a98_wr_u32_le(p, 188, 1634544941);
effect(mmap)
/// Ip w 3 (p) -> int.
fn ip_w_3(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 192, 1701064056) + w22_impact_ef1a98_wr_u32_le(p, 196, 6845552) + w22_impact_ef1a98_wr_u32_le(p, 200, 1635003693) + w22_impact_ef1a98_wr_u32_le(p, 204, 1952802674) + w22_impact_ef1a98_wr_u32_le(p, 208, 0) + w22_impact_ef1a98_wr_u32_le(p, 212, 1919954221) + w22_impact_ef1a98_wr_u32_le(p, 216, 1667590767) + w22_impact_ef1a98_wr_u32_le(p, 220, 116) + w22_impact_ef1a98_wr_u32_le(p, 224, 1702047021) + w22_impact_ef1a98_wr_u32_le(p, 228, 1953390957) + w22_impact_ef1a98_wr_u32_le(p, 232, 25449) + w22_impact_ef1a98_wr_u32_le(p, 236, 1701326125) + w22_impact_ef1a98_wr_u32_le(p, 240, 28780) + w22_impact_ef1a98_wr_u32_le(p, 244, 26669) + w22_impact_ef1a98_wr_u32_le(p, 248, 762537774) + w22_impact_ef1a98_wr_u32_le(p, 252, 1751343459);
effect(mmap)
/// Ip w 4 (p) -> int.
fn ip_w_4(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 256, 1835609957) + w22_impact_ef1a98_wr_u32_le(p, 260, 1952670064) + w22_impact_ef1a98_wr_u32_le(p, 264, 1634887469) + w22_impact_ef1a98_wr_u32_le(p, 268, 26736) + w22_impact_ef1a98_wr_u32_le(p, 272, 1885434471) + w22_impact_ef1a98_wr_u32_le(p, 276, 829828456) + w22_impact_ef1a98_wr_u32_le(p, 280, 1869834798) + w22_impact_ef1a98_wr_u32_le(p, 284, 110) + w22_impact_ef1a98_wr_u32_le(p, 288, 6583411) + w22_impact_ef1a98_wr_u32_le(p, 292, 1819242356) + w22_impact_ef1a98_wr_u32_le(p, 296, 1936142195) + w22_impact_ef1a98_wr_u32_le(p, 300, 1836675885) + w22_impact_ef1a98_wr_u32_le(p, 304, 762081122) + w22_impact_ef1a98_wr_u32_le(p, 308, 1919906931) + w22_impact_ef1a98_wr_u32_le(p, 312, 101) + w22_impact_ef1a98_wr_u32_le(p, 316, 1702129257);
effect(mmap)
/// Ip w 5 (p) -> int.
fn ip_w_5(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 320, 1952543335) + w22_impact_ef1a98_wr_u32_le(p, 324, 795766633) + w22_impact_ef1a98_wr_u32_le(p, 328, 761606757) + w22_impact_ef1a98_wr_u32_le(p, 332, 1953394531) + w22_impact_ef1a98_wr_u32_le(p, 336, 1952670066) + w22_impact_ef1a98_wr_u32_le(p, 340, 115) + w22_impact_ef1a98_wr_u32_le(p, 344, 1835104357) + w22_impact_ef1a98_wr_u32_le(p, 348, 1936026736) + w22_impact_ef1a98_wr_u32_le(p, 352, 0) + w22_impact_ef1a98_wr_u32_le(p, 356, 1953064750) + w22_impact_ef1a98_wr_u32_le(p, 360, 0) + w22_impact_ef1a98_wr_u32_le(p, 364, 762537774) + w22_impact_ef1a98_wr_u32_le(p, 368, 1751343459) + w22_impact_ef1a98_wr_u32_le(p, 372, 101) + w22_impact_ef1a98_wr_u32_le(p, 376, 2037407583) + w22_impact_ef1a98_wr_u32_le(p, 380, 1751343459);
effect(mmap)
/// Ip w 6 (p) -> int.
fn ip_w_6(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 384, 6250341) + w22_impact_ef1a98_wr_u32_le(p, 388, 1701080942) + w22_impact_ef1a98_wr_u32_le(p, 392, 1685024095) + w22_impact_ef1a98_wr_u32_le(p, 396, 1936026741) + w22_impact_ef1a98_wr_u32_le(p, 400, 0) + w22_impact_ef1a98_wr_u32_le(p, 404, 1852143150) + w22_impact_ef1a98_wr_u32_le(p, 408, 118) + w22_impact_ef1a98_wr_u32_le(p, 412, 1986946422) + w22_impact_ef1a98_wr_u32_le(p, 416, 0) + w22_impact_ef1a98_wr_u32_le(p, 420, 7368052) + w22_impact_ef1a98_wr_u32_le(p, 424, 46) + w22_impact_ef1a98_wr_u32_le(p, 428, 11822) + w22_impact_ef1a98_wr_u32_le(p, 432, 1769104243) + w22_impact_ef1a98_wr_u32_le(p, 436, 796095600) + w22_impact_ef1a98_wr_u32_le(p, 440, 1814917991) + w22_impact_ef1a98_wr_u32_le(p, 444, 761556577);
effect(mmap)
/// Ip w 7 (p) -> int.
fn ip_w_7(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 448, 1635017059) + w22_impact_ef1a98_wr_u32_le(p, 452, 778530668) + w22_impact_ef1a98_wr_u32_le(p, 456, 26739) + w22_impact_ef1a98_wr_u32_le(p, 460, 1920169263) + w22_impact_ef1a98_wr_u32_le(p, 464, 1852400175) + w22_impact_ef1a98_wr_u32_le(p, 468, 1954115631) + w22_impact_ef1a98_wr_u32_le(p, 472, 862875496) + w22_impact_ef1a98_wr_u32_le(p, 476, 0) + w22_impact_ef1a98_wr_u32_le(p, 480, 1769104243) + w22_impact_ef1a98_wr_u32_le(p, 484, 796095600) + w22_impact_ef1a98_wr_u32_le(p, 488, 1769104758) + w22_impact_ef1a98_wr_u32_le(p, 492, 1831696742) + w22_impact_ef1a98_wr_u32_le(p, 496, 1633971809) + w22_impact_ef1a98_wr_u32_le(p, 500, 2037542772) + w22_impact_ef1a98_wr_u32_le(p, 504, 1952539437) + w22_impact_ef1a98_wr_u32_le(p, 508, 1735355489);
effect(mmap)
/// Ip w 8 (p) -> int.
fn ip_w_8(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 512, 7958574) + w22_impact_ef1a98_wr_u32_le(p, 516, 1869491501) + w22_impact_ef1a98_wr_u32_le(p, 520, 1936286765) + w22_impact_ef1a98_wr_u32_le(p, 524, 1702260579) + w22_impact_ef1a98_wr_u32_le(p, 528, 31090) + w22_impact_ef1a98_wr_u32_le(p, 532, 1769104243) + w22_impact_ef1a98_wr_u32_le(p, 536, 796095600) + w22_impact_ef1a98_wr_u32_le(p, 540, 1953719668) + w22_impact_ef1a98_wr_u32_le(p, 544, 1869767469) + w22_impact_ef1a98_wr_u32_le(p, 548, 1831695219) + w22_impact_ef1a98_wr_u32_le(p, 552, 1819632751) + w22_impact_ef1a98_wr_u32_le(p, 556, 1970089317) + w22_impact_ef1a98_wr_u32_le(p, 560, 1769234804) + w22_impact_ef1a98_wr_u32_le(p, 564, 779316847) + w22_impact_ef1a98_wr_u32_le(p, 568, 31088) + w22_impact_ef1a98_wr_u32_le(p, 572, 1769104243);
effect(mmap)
/// Ip w 9 (p) -> int.
fn ip_w_9(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 576, 796095600) + w22_impact_ef1a98_wr_u32_le(p, 580, 1949135719) + w22_impact_ef1a98_wr_u32_le(p, 584, 1701278305) + w22_impact_ef1a98_wr_u32_le(p, 588, 1835347316) + w22_impact_ef1a98_wr_u32_le(p, 592, 1882092649) + w22_impact_ef1a98_wr_u32_le(p, 596, 121) + w22_impact_ef1a98_wr_u32_le(p, 600, 1920169263) + w22_impact_ef1a98_wr_u32_le(p, 604, 1852400175) + w22_impact_ef1a98_wr_u32_le(p, 608, 1953064751) + w22_impact_ef1a98_wr_u32_le(p, 612, 0) + w22_impact_ef1a98_wr_u32_le(p, 616, 762733938) + w22_impact_ef1a98_wr_u32_le(p, 620, 1936875888) + w22_impact_ef1a98_wr_u32_le(p, 624, 101) + w22_impact_ef1a98_wr_u32_le(p, 628, 1145128264) + w22_impact_ef1a98_wr_u32_le(p, 632, 0) + w22_impact_ef1a98_wr_u32_le(p, 636, 1882092391);
effect(mmap)
/// Ip w 10 (p) -> int.
fn ip_w_10(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 640, 1701474162) + w22_impact_ef1a98_wr_u32_le(p, 644, 779318371) + w22_impact_ef1a98_wr_u32_le(p, 648, 1852797802) + w22_impact_ef1a98_wr_u32_le(p, 652, 108) + w22_impact_ef1a98_wr_u32_le(p, 656, 1882155363) + w22_impact_ef1a98_wr_u32_le(p, 660, 1718903148) + w22_impact_ef1a98_wr_u32_le(p, 664, 762147439) + w22_impact_ef1a98_wr_u32_le(p, 668, 1634754915) + w22_impact_ef1a98_wr_u32_le(p, 672, 1768712546) + w22_impact_ef1a98_wr_u32_le(p, 676, 1936025972) + w22_impact_ef1a98_wr_u32_le(p, 680, 1869834798) + w22_impact_ef1a98_wr_u32_le(p, 684, 110) + w22_impact_ef1a98_wr_u32_le(p, 688, 1597388920) + w22_impact_ef1a98_wr_u32_le(p, 692, 1814901814) + w22_impact_ef1a98_wr_u32_le(p, 696, 2020961897) + w22_impact_ef1a98_wr_u32_le(p, 700, 1718379821);
effect(mmap)
/// Ip w 11 (p) -> int.
fn ip_w_11(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 704, 13366) + w22_impact_ef1a98_wr_u32_le(p, 708, 1668440417) + w22_impact_ef1a98_wr_u32_le(p, 712, 758396520) + w22_impact_ef1a98_wr_u32_le(p, 716, 1970170220) + w22_impact_ef1a98_wr_u32_le(p, 720, 1818570104) + w22_impact_ef1a98_wr_u32_le(p, 724, 3421798) + w22_impact_ef1a98_wr_u32_le(p, 728, 1836278135) + w22_impact_ef1a98_wr_u32_le(p, 732, 1831678515) + w22_impact_ef1a98_wr_u32_le(p, 736, 28790) + w22_impact_ef1a98_wr_u32_le(p, 740, 7105633) + w22_impact_ef1a98_wr_u32_le(p, 744, 1886812525) + w22_impact_ef1a98_wr_u32_le(p, 748, 110) + w22_impact_ef1a98_wr_u32_le(p, 752, 1868836141) + w22_impact_ef1a98_wr_u32_le(p, 756, 1852399981) + w22_impact_ef1a98_wr_u32_le(p, 760, 0) + w22_impact_ef1a98_wr_u32_le(p, 764, 1751330093);
effect(mmap)
/// Ip w 12 (p) -> int.
fn ip_w_12(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 768, 1701277281) + w22_impact_ef1a98_wr_u32_le(p, 772, 1768303972) + w22_impact_ef1a98_wr_u32_le(p, 776, 7562604) + w22_impact_ef1a98_wr_u32_le(p, 780, 7629160) + w22_impact_ef1a98_wr_u32_le(p, 784, 1936943469) + w22_impact_ef1a98_wr_u32_le(p, 788, 0) + w22_impact_ef1a98_wr_u32_le(p, 792, 1634953572) + w22_impact_ef1a98_wr_u32_le(p, 796, 1684368482) + w22_impact_ef1a98_wr_u32_le(p, 800, 0) + w22_impact_ef1a98_wr_u32_le(p, 804, 1936554355) + w22_impact_ef1a98_wr_u32_le(p, 808, 1701998452) + w22_impact_ef1a98_wr_u32_le(p, 812, 1668180319) + w22_impact_ef1a98_wr_u32_le(p, 816, 114) + w22_impact_ef1a98_wr_u32_le(p, 820, 1684955501) + w22_impact_ef1a98_wr_u32_le(p, 824, 1919906913) + w22_impact_ef1a98_wr_u32_le(p, 828, 1633889657);
effect(mmap)
/// Ip w 13 (p) -> int.
fn ip_w_13(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 832, 1869373812) + w22_impact_ef1a98_wr_u32_le(p, 836, 1852386663) + w22_impact_ef1a98_wr_u32_le(p, 840, 1919378804) + w22_impact_ef1a98_wr_u32_le(p, 844, 7959657) + w22_impact_ef1a98_wr_u32_le(p, 848, 1936683619) + w22_impact_ef1a98_wr_u32_le(p, 852, 1869426035) + w22_impact_ef1a98_wr_u32_le(p, 856, 1701606756) + w22_impact_ef1a98_wr_u32_le(p, 860, 1953852717) + w22_impact_ef1a98_wr_u32_le(p, 864, 1869182049) + w22_impact_ef1a98_wr_u32_le(p, 868, 1768631662) + w22_impact_ef1a98_wr_u32_le(p, 872, 27756) + w22_impact_ef1a98_wr_u32_le(p, 876, 1869768058) + w22_impact_ef1a98_wr_u32_le(p, 880, 1651076141) + w22_impact_ef1a98_wr_u32_le(p, 884, 1970285923) + w22_impact_ef1a98_wr_u32_le(p, 888, 2037672306) + w22_impact_ef1a98_wr_u32_le(p, 892, 0);
effect(mmap)
/// Ip w 14 (p) -> int.
fn ip_w_14(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 896, 1785688688) + w22_impact_ef1a98_wr_u32_le(p, 900, 762602341) + w22_impact_ef1a98_wr_u32_le(p, 904, 1936941424) + w22_impact_ef1a98_wr_u32_le(p, 908, 1953656688) + w22_impact_ef1a98_wr_u32_le(p, 912, 1852793645) + w22_impact_ef1a98_wr_u32_le(p, 916, 1667330676) + w22_impact_ef1a98_wr_u32_le(p, 920, 116) + w22_impact_ef1a98_wr_u32_le(p, 924, 1634754915) + w22_impact_ef1a98_wr_u32_le(p, 928, 1768712546) + w22_impact_ef1a98_wr_u32_le(p, 932, 1714256244) + w22_impact_ef1a98_wr_u32_le(p, 936, 762079585) + w22_impact_ef1a98_wr_u32_le(p, 940, 1936682083) + w22_impact_ef1a98_wr_u32_le(p, 944, 1663919205) + w22_impact_ef1a98_wr_u32_le(p, 948, 1920233071) + w22_impact_ef1a98_wr_u32_le(p, 952, 7627617) + w22_impact_ef1a98_wr_u32_le(p, 956, 1751348002);
effect(mmap)
/// Ip w 15 (p) -> int.
fn ip_w_15(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 960, 576810341) + w22_impact_ef1a98_wr_u32_le(p, 964, 1936138810) + w22_impact_ef1a98_wr_u32_le(p, 968, 1886218541) + w22_impact_ef1a98_wr_u32_le(p, 972, 762602337) + w22_impact_ef1a98_wr_u32_le(p, 976, 1751343459) + w22_impact_ef1a98_wr_u32_le(p, 980, 829828965) + w22_impact_ef1a98_wr_u32_le(p, 984, 34) + w22_impact_ef1a98_wr_u32_le(p, 988, 1635021602) + w22_impact_ef1a98_wr_u32_le(p, 992, 1768185716) + w22_impact_ef1a98_wr_u32_le(p, 996, 1953719655) + w22_impact_ef1a98_wr_u32_le(p, 1000, 2243106) + w22_impact_ef1a98_wr_u32_le(p, 1004, 1634887458) + w22_impact_ef1a98_wr_u32_le(p, 1008, 1751083120) + w22_impact_ef1a98_wr_u32_le(p, 1012, 577270625) + w22_impact_ef1a98_wr_u32_le(p, 1016, 8762) + w22_impact_ef1a98_wr_u32_le(p, 1020, 2036428834);
effect(mmap)
/// Ip w 16 (p) -> int.
fn ip_w_16(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1024, 1684107116) + w22_impact_ef1a98_wr_u32_le(p, 1028, 1634235231) + w22_impact_ef1a98_wr_u32_le(p, 1032, 573977906) + w22_impact_ef1a98_wr_u32_le(p, 1036, 8762) + w22_impact_ef1a98_wr_u32_le(p, 1040, 1634887458) + w22_impact_ef1a98_wr_u32_le(p, 1044, 975333488) + w22_impact_ef1a98_wr_u32_le(p, 1048, 123) + w22_impact_ef1a98_wr_u32_le(p, 1052, 1818846754) + w22_impact_ef1a98_wr_u32_le(p, 1056, 1868783461) + w22_impact_ef1a98_wr_u32_le(p, 1060, 578055797) + w22_impact_ef1a98_wr_u32_le(p, 1064, 58) + w22_impact_ef1a98_wr_u32_le(p, 1068, 1836675874) + w22_impact_ef1a98_wr_u32_le(p, 1072, 1600941922) + w22_impact_ef1a98_wr_u32_le(p, 1076, 1853189987) + w22_impact_ef1a98_wr_u32_le(p, 1080, 3809908) + w22_impact_ef1a98_wr_u32_le(p, 1084, 1717920802);
effect(mmap)
/// Ip w 17 (p) -> int.
fn ip_w_17(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1088, 1953066601) + w22_impact_ef1a98_wr_u32_le(p, 1092, 1601073001) + w22_impact_ef1a98_wr_u32_le(p, 1096, 1853189987) + w22_impact_ef1a98_wr_u32_le(p, 1100, 3809908) + w22_impact_ef1a98_wr_u32_le(p, 1104, 1818846754) + w22_impact_ef1a98_wr_u32_le(p, 1108, 1684365157) + w22_impact_ef1a98_wr_u32_le(p, 1112, 1667196263) + w22_impact_ef1a98_wr_u32_le(p, 1116, 1953396079) + w22_impact_ef1a98_wr_u32_le(p, 1120, 14882) + w22_impact_ef1a98_wr_u32_le(p, 1124, 1836675874) + w22_impact_ef1a98_wr_u32_le(p, 1128, 1734632799) + w22_impact_ef1a98_wr_u32_le(p, 1132, 1868783461) + w22_impact_ef1a98_wr_u32_le(p, 1136, 578055797) + w22_impact_ef1a98_wr_u32_le(p, 1140, 58) + w22_impact_ef1a98_wr_u32_le(p, 1144, 1868767867) + w22_impact_ef1a98_wr_u32_le(p, 1148, 975332708);
effect(mmap)
/// Ip w 18 (p) -> int.
fn ip_w_18(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1152, 1679961140) + w22_impact_ef1a98_wr_u32_le(p, 1156, 1767994469) + w22_impact_ef1a98_wr_u32_le(p, 1160, 574235244) + w22_impact_ef1a98_wr_u32_le(p, 1164, 1751343459) + w22_impact_ef1a98_wr_u32_le(p, 1168, 1852383333) + w22_impact_ef1a98_wr_u32_le(p, 1172, 1919378804) + w22_impact_ef1a98_wr_u32_le(p, 1176, 544830569) + w22_impact_ef1a98_wr_u32_le(p, 1180, 1667590243) + w22_impact_ef1a98_wr_u32_le(p, 1184, 1634082923) + w22_impact_ef1a98_wr_u32_le(p, 1188, 1684368489) + w22_impact_ef1a98_wr_u32_le(p, 1192, 1696738338) + w22_impact_ef1a98_wr_u32_le(p, 1196, 1919906418) + w22_impact_ef1a98_wr_u32_le(p, 1200, 1126316578) + w22_impact_ef1a98_wr_u32_le(p, 1204, 1162363713) + w22_impact_ef1a98_wr_u32_le(p, 1208, 1296127071) + w22_impact_ef1a98_wr_u32_le(p, 1212, 1163019600);
effect(mmap)
/// Ip w 19 (p) -> int.
fn ip_w_19(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1216, 573317700) + w22_impact_ef1a98_wr_u32_le(p, 1220, 975334255) + w22_impact_ef1a98_wr_u32_le(p, 1224, 1936482662) + w22_impact_ef1a98_wr_u32_le(p, 1228, 687461) + w22_impact_ef1a98_wr_u32_le(p, 1232, 1868767867) + w22_impact_ef1a98_wr_u32_le(p, 1236, 975332708) + w22_impact_ef1a98_wr_u32_le(p, 1240, 1679961138) + w22_impact_ef1a98_wr_u32_le(p, 1244, 1767994469) + w22_impact_ef1a98_wr_u32_le(p, 1248, 574235244) + w22_impact_ef1a98_wr_u32_le(p, 1252, 1852534389) + w22_impact_ef1a98_wr_u32_le(p, 1256, 544110447) + w22_impact_ef1a98_wr_u32_le(p, 1260, 1667396979) + w22_impact_ef1a98_wr_u32_le(p, 1264, 1634561391) + w22_impact_ef1a98_wr_u32_le(p, 1268, 740451438) + w22_impact_ef1a98_wr_u32_le(p, 1272, 1920099618) + w22_impact_ef1a98_wr_u32_le(p, 1276, 975336047);
effect(mmap)
/// Ip w 20 (p) -> int.
fn ip_w_20(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1280, 1447971106) + w22_impact_ef1a98_wr_u32_le(p, 1284, 1145654337) + w22_impact_ef1a98_wr_u32_le(p, 1288, 1112888159) + w22_impact_ef1a98_wr_u32_le(p, 1292, 1296912195) + w22_impact_ef1a98_wr_u32_le(p, 1296, 574901825) + w22_impact_ef1a98_wr_u32_le(p, 1300, 1802445356) + w22_impact_ef1a98_wr_u32_le(p, 1304, 1634089506) + w22_impact_ef1a98_wr_u32_le(p, 1308, 2103800684) + w22_impact_ef1a98_wr_u32_le(p, 1312, 10) + w22_impact_ef1a98_wr_u32_le(p, 1316, 1868767867) + w22_impact_ef1a98_wr_u32_le(p, 1320, 975332708) + w22_impact_ef1a98_wr_u32_le(p, 1324, 1679961138) + w22_impact_ef1a98_wr_u32_le(p, 1328, 1767994469) + w22_impact_ef1a98_wr_u32_le(p, 1332, 574235244) + w22_impact_ef1a98_wr_u32_le(p, 1336, 1651341683) + w22_impact_ef1a98_wr_u32_le(p, 1340, 1931504751);
effect(mmap)
/// Ip w 21 (p) -> int.
fn ip_w_21(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1344, 1701998452) + w22_impact_ef1a98_wr_u32_le(p, 1348, 1701798944) + w22_impact_ef1a98_wr_u32_le(p, 1352, 1869488243) + w22_impact_ef1a98_wr_u32_le(p, 1356, 2019893364) + w22_impact_ef1a98_wr_u32_le(p, 1360, 578057065) + w22_impact_ef1a98_wr_u32_le(p, 1364, 1919230508) + w22_impact_ef1a98_wr_u32_le(p, 1368, 577924978) + w22_impact_ef1a98_wr_u32_le(p, 1372, 1229791802) + w22_impact_ef1a98_wr_u32_le(p, 1376, 1313428307) + w22_impact_ef1a98_wr_u32_le(p, 1380, 1414750023) + w22_impact_ef1a98_wr_u32_le(p, 1384, 574968399) + w22_impact_ef1a98_wr_u32_le(p, 1388, 1802445356) + w22_impact_ef1a98_wr_u32_le(p, 1392, 1634089506) + w22_impact_ef1a98_wr_u32_le(p, 1396, 2103800684) + w22_impact_ef1a98_wr_u32_le(p, 1400, 10) + w22_impact_ef1a98_wr_u32_le(p, 1404, 1868767867);
effect(mmap)
/// Ip w 22 (p) -> int.
fn ip_w_22(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1408, 975332708) + w22_impact_ef1a98_wr_u32_le(p, 1412, 1679961138) + w22_impact_ef1a98_wr_u32_le(p, 1416, 1767994469) + w22_impact_ef1a98_wr_u32_le(p, 1420, 574235244) + w22_impact_ef1a98_wr_u32_le(p, 1424, 1886547811) + w22_impact_ef1a98_wr_u32_le(p, 1428, 1881174901) + w22_impact_ef1a98_wr_u32_le(p, 1432, 543716449) + w22_impact_ef1a98_wr_u32_le(p, 1436, 1936027492) + w22_impact_ef1a98_wr_u32_le(p, 1440, 1953459744) + w22_impact_ef1a98_wr_u32_le(p, 1444, 1769497888) + w22_impact_ef1a98_wr_u32_le(p, 1448, 740455539) + w22_impact_ef1a98_wr_u32_le(p, 1452, 1920099618) + w22_impact_ef1a98_wr_u32_le(p, 1456, 975336047) + w22_impact_ef1a98_wr_u32_le(p, 1460, 1397312802) + w22_impact_ef1a98_wr_u32_le(p, 1464, 1196312915) + w22_impact_ef1a98_wr_u32_le(p, 1468, 1380926303);
effect(mmap)
/// Ip w 23 (p) -> int.
fn ip_w_23(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1472, 575886672) + w22_impact_ef1a98_wr_u32_le(p, 1476, 1802445356) + w22_impact_ef1a98_wr_u32_le(p, 1480, 1634089506) + w22_impact_ef1a98_wr_u32_le(p, 1484, 2103800684) + w22_impact_ef1a98_wr_u32_le(p, 1488, 10) + w22_impact_ef1a98_wr_u32_le(p, 1492, 1868767867) + w22_impact_ef1a98_wr_u32_le(p, 1496, 975332708) + w22_impact_ef1a98_wr_u32_le(p, 1500, 1679961138) + w22_impact_ef1a98_wr_u32_le(p, 1504, 1767994469) + w22_impact_ef1a98_wr_u32_le(p, 1508, 574235244) + w22_impact_ef1a98_wr_u32_le(p, 1512, 1651341683) + w22_impact_ef1a98_wr_u32_le(p, 1516, 1847618671) + w22_impact_ef1a98_wr_u32_le(p, 1520, 1713402991) + w22_impact_ef1a98_wr_u32_le(p, 1524, 1684960623) + w22_impact_ef1a98_wr_u32_le(p, 1528, 544106784) + w22_impact_ef1a98_wr_u32_le(p, 1532, 1886547811);
effect(mmap)
/// Ip w 24 (p) -> int.
fn ip_w_24(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1536, 740455285) + w22_impact_ef1a98_wr_u32_le(p, 1540, 1920099618) + w22_impact_ef1a98_wr_u32_le(p, 1544, 975336047) + w22_impact_ef1a98_wr_u32_le(p, 1548, 1263424802) + w22_impact_ef1a98_wr_u32_le(p, 1552, 1314344782) + w22_impact_ef1a98_wr_u32_le(p, 1556, 1297699679) + w22_impact_ef1a98_wr_u32_le(p, 1560, 575426370) + w22_impact_ef1a98_wr_u32_le(p, 1564, 1802445356) + w22_impact_ef1a98_wr_u32_le(p, 1568, 1634089506) + w22_impact_ef1a98_wr_u32_le(p, 1572, 2103800684) + w22_impact_ef1a98_wr_u32_le(p, 1576, 10) + w22_impact_ef1a98_wr_u32_le(p, 1580, 1868767867) + w22_impact_ef1a98_wr_u32_le(p, 1584, 975332708) + w22_impact_ef1a98_wr_u32_le(p, 1588, 1679961138) + w22_impact_ef1a98_wr_u32_le(p, 1592, 1767994469) + w22_impact_ef1a98_wr_u32_le(p, 1596, 574235244);
effect(mmap)
/// Ip w 25 (p) -> int.
fn ip_w_25(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1600, 1635151465) + w22_impact_ef1a98_wr_u32_le(p, 1604, 543451500) + w22_impact_ef1a98_wr_u32_le(p, 1608, 1635003693) + w22_impact_ef1a98_wr_u32_le(p, 1612, 1952802674) + w22_impact_ef1a98_wr_u32_le(p, 1616, 1696738338) + w22_impact_ef1a98_wr_u32_le(p, 1620, 1919906418) + w22_impact_ef1a98_wr_u32_le(p, 1624, 1226979874) + w22_impact_ef1a98_wr_u32_le(p, 1628, 1279350350) + w22_impact_ef1a98_wr_u32_le(p, 1632, 1415529545) + w22_impact_ef1a98_wr_u32_le(p, 1636, 1162302017) + w22_impact_ef1a98_wr_u32_le(p, 1640, 573317716) + w22_impact_ef1a98_wr_u32_le(p, 1644, 975334255) + w22_impact_ef1a98_wr_u32_le(p, 1648, 1936482662) + w22_impact_ef1a98_wr_u32_le(p, 1652, 687461) + w22_impact_ef1a98_wr_u32_le(p, 1656, 1868767867) + w22_impact_ef1a98_wr_u32_le(p, 1660, 975332708);
effect(mmap)
/// Ip w 26 (p) -> int.
fn ip_w_26(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1664, 1679961138) + w22_impact_ef1a98_wr_u32_le(p, 1668, 1767994469) + w22_impact_ef1a98_wr_u32_le(p, 1672, 574235244) + w22_impact_ef1a98_wr_u32_le(p, 1676, 1785688688) + w22_impact_ef1a98_wr_u32_le(p, 1680, 544498533) + w22_impact_ef1a98_wr_u32_le(p, 1684, 544501614) + w22_impact_ef1a98_wr_u32_le(p, 1688, 1853189990) + w22_impact_ef1a98_wr_u32_le(p, 1692, 1852383332) + w22_impact_ef1a98_wr_u32_le(p, 1696, 779314976) + w22_impact_ef1a98_wr_u32_le(p, 1700, 1785688688) + w22_impact_ef1a98_wr_u32_le(p, 1704, 1937007461) + w22_impact_ef1a98_wr_u32_le(p, 1708, 1869834798) + w22_impact_ef1a98_wr_u32_le(p, 1712, 740453486) + w22_impact_ef1a98_wr_u32_le(p, 1716, 1920099618) + w22_impact_ef1a98_wr_u32_le(p, 1720, 975336047) + w22_impact_ef1a98_wr_u32_le(p, 1724, 1330794530);
effect(mmap)
/// Ip w 27 (p) -> int.
fn ip_w_27(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1728, 1413694794) + w22_impact_ef1a98_wr_u32_le(p, 1732, 1263424863) + w22_impact_ef1a98_wr_u32_le(p, 1736, 1314344782) + w22_impact_ef1a98_wr_u32_le(p, 1740, 1864510498) + w22_impact_ef1a98_wr_u32_le(p, 1744, 1715085931) + w22_impact_ef1a98_wr_u32_le(p, 1748, 1702063201) + w22_impact_ef1a98_wr_u32_le(p, 1752, 2685) + w22_impact_ef1a98_wr_u32_le(p, 1756, 1868767867) + w22_impact_ef1a98_wr_u32_le(p, 1760, 975332708) + w22_impact_ef1a98_wr_u32_le(p, 1764, 1679961139) + w22_impact_ef1a98_wr_u32_le(p, 1768, 1767994469) + w22_impact_ef1a98_wr_u32_le(p, 1772, 574235244) + w22_impact_ef1a98_wr_u32_le(p, 1776, 1735549300) + w22_impact_ef1a98_wr_u32_le(p, 1780, 1864397925) + w22_impact_ef1a98_wr_u32_le(p, 1784, 1633886322) + w22_impact_ef1a98_wr_u32_le(p, 1788, 1768055152);
effect(mmap)
/// Ip w 28 (p) -> int.
fn ip_w_28(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1792, 2037672300) + w22_impact_ef1a98_wr_u32_le(p, 1796, 1936618784) + w22_impact_ef1a98_wr_u32_le(p, 1800, 1869639797) + w22_impact_ef1a98_wr_u32_le(p, 1804, 1684370546) + w22_impact_ef1a98_wr_u32_le(p, 1808, 1696738338) + w22_impact_ef1a98_wr_u32_le(p, 1812, 1919906418) + w22_impact_ef1a98_wr_u32_le(p, 1816, 1126316578) + w22_impact_ef1a98_wr_u32_le(p, 1820, 1432309825) + w22_impact_ef1a98_wr_u32_le(p, 1824, 1347769166) + w22_impact_ef1a98_wr_u32_le(p, 1828, 1414680400) + w22_impact_ef1a98_wr_u32_le(p, 1832, 1331643461) + w22_impact_ef1a98_wr_u32_le(p, 1836, 1096048462) + w22_impact_ef1a98_wr_u32_le(p, 1840, 1413826386) + w22_impact_ef1a98_wr_u32_le(p, 1844, 1864510498) + w22_impact_ef1a98_wr_u32_le(p, 1848, 1715085931) + w22_impact_ef1a98_wr_u32_le(p, 1852, 1702063201);
effect(mmap)
/// Ip w 29 (p) -> int.
fn ip_w_29(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1856, 2685) + w22_impact_ef1a98_wr_u32_le(p, 1860, 1868767867) + w22_impact_ef1a98_wr_u32_le(p, 1864, 975332708) + w22_impact_ef1a98_wr_u32_le(p, 1868, 1679961138) + w22_impact_ef1a98_wr_u32_le(p, 1872, 1767994469) + w22_impact_ef1a98_wr_u32_le(p, 1876, 574235244) + w22_impact_ef1a98_wr_u32_le(p, 1880, 1936943469) + w22_impact_ef1a98_wr_u32_le(p, 1884, 543649385) + w22_impact_ef1a98_wr_u32_le(p, 1888, 1651341683) + w22_impact_ef1a98_wr_u32_le(p, 1892, 1629514863) + w22_impact_ef1a98_wr_u32_le(p, 1896, 1836410738) + w22_impact_ef1a98_wr_u32_le(p, 1900, 578055781) + w22_impact_ef1a98_wr_u32_le(p, 1904, 1919230508) + w22_impact_ef1a98_wr_u32_le(p, 1908, 577924978) + w22_impact_ef1a98_wr_u32_le(p, 1912, 1229791802) + w22_impact_ef1a98_wr_u32_le(p, 1916, 1313428307);
effect(mmap)
/// Ip w 30 (p) -> int.
fn ip_w_30(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1920, 1498636103) + w22_impact_ef1a98_wr_u32_le(p, 1924, 1280262733) + w22_impact_ef1a98_wr_u32_le(p, 1928, 1864510498) + w22_impact_ef1a98_wr_u32_le(p, 1932, 1715085931) + w22_impact_ef1a98_wr_u32_le(p, 1936, 1702063201) + w22_impact_ef1a98_wr_u32_le(p, 1940, 2685) + w22_impact_ef1a98_wr_u32_le(p, 1944, 1734439797) + w22_impact_ef1a98_wr_u32_le(p, 1948, 1730165349) + w22_impact_ef1a98_wr_u32_le(p, 1952, 1835622259) + w22_impact_ef1a98_wr_u32_le(p, 1956, 1952670064) + w22_impact_ef1a98_wr_u32_le(p, 1960, 1735288159) + w22_impact_ef1a98_wr_u32_le(p, 1964, 543518313) + w22_impact_ef1a98_wr_u32_le(p, 1968, 1634887484) + w22_impact_ef1a98_wr_u32_le(p, 1972, 1903978608) + w22_impact_ef1a98_wr_u32_le(p, 1976, 2037540213) + w22_impact_ef1a98_wr_u32_le(p, 1980, 1886218620);
effect(mmap)
/// Ip w 31 (p) -> int.
fn ip_w_31(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 1984, 2088002401) + w22_impact_ef1a98_wr_u32_le(p, 1988, 1769104758) + w22_impact_ef1a98_wr_u32_le(p, 1992, 1652324710) + w22_impact_ef1a98_wr_u32_le(p, 1996, 1684826485) + w22_impact_ef1a98_wr_u32_le(p, 2000, 1870030204) + w22_impact_ef1a98_wr_u32_le(p, 2004, 2087024236) + w22_impact_ef1a98_wr_u32_le(p, 2008, 1684955496) + w22_impact_ef1a98_wr_u32_le(p, 2012, 1046898287) + w22_impact_ef1a98_wr_u32_le(p, 2016, 1918982944) + w22_impact_ef1a98_wr_u32_le(p, 2020, 774796135) + w22_impact_ef1a98_wr_u32_le(p, 2024, 679214) + w22_impact_ef1a98_wr_u32_le(p, 2028, 1449087815) + w22_impact_ef1a98_wr_u32_le(p, 2032, 1179210309) + w22_impact_ef1a98_wr_u32_le(p, 2036, 1095777625) + w22_impact_ef1a98_wr_u32_le(p, 2040, 676691) + w22_impact_ef1a98_wr_u32_le(p, 2044, 1633886843);
effect(mmap)
/// Ip w 32 (p) -> int.
fn ip_w_32(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2048, 1600481379) + w22_impact_ef1a98_wr_u32_le(p, 2052, 1952543859) + w22_impact_ef1a98_wr_u32_le(p, 2056, 975336309) + w22_impact_ef1a98_wr_u32_le(p, 2060, 34) + w22_impact_ef1a98_wr_u32_le(p, 2064, 1679961122) + w22_impact_ef1a98_wr_u32_le(p, 2068, 1852401253) + w22_impact_ef1a98_wr_u32_le(p, 2072, 1869182057) + w22_impact_ef1a98_wr_u32_le(p, 2076, 1868783470) + w22_impact_ef1a98_wr_u32_le(p, 2080, 578055797) + w22_impact_ef1a98_wr_u32_le(p, 2084, 58) + w22_impact_ef1a98_wr_u32_le(p, 2088, 1768301100) + w22_impact_ef1a98_wr_u32_le(p, 2092, 1667196268) + w22_impact_ef1a98_wr_u32_le(p, 2096, 1953396079) + w22_impact_ef1a98_wr_u32_le(p, 2100, 14882) + w22_impact_ef1a98_wr_u32_le(p, 2104, 1768301100) + w22_impact_ef1a98_wr_u32_le(p, 2108, 1700750700);
effect(mmap)
/// Ip w 33 (p) -> int.
fn ip_w_33(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2112, 1600481124) + w22_impact_ef1a98_wr_u32_le(p, 2116, 1853189987) + w22_impact_ef1a98_wr_u32_le(p, 2120, 3809908) + w22_impact_ef1a98_wr_u32_le(p, 2124, 1919361580) + w22_impact_ef1a98_wr_u32_le(p, 2128, 1600680033) + w22_impact_ef1a98_wr_u32_le(p, 2132, 1752392040) + w22_impact_ef1a98_wr_u32_le(p, 2136, 2243106) + w22_impact_ef1a98_wr_u32_le(p, 2140, 1864510498) + w22_impact_ef1a98_wr_u32_le(p, 2144, 1949966955) + w22_impact_ef1a98_wr_u32_le(p, 2148, 744846706) + w22_impact_ef1a98_wr_u32_le(p, 2152, 1836675874) + w22_impact_ef1a98_wr_u32_le(p, 2156, 1734632799) + w22_impact_ef1a98_wr_u32_le(p, 2160, 1868783461) + w22_impact_ef1a98_wr_u32_le(p, 2164, 578055797) + w22_impact_ef1a98_wr_u32_le(p, 2168, 58) + w22_impact_ef1a98_wr_u32_le(p, 2172, 2037588524);
effect(mmap)
/// Ip w 34 (p) -> int.
fn ip_w_34(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2176, 1819239021) + w22_impact_ef1a98_wr_u32_le(p, 2180, 1970234207) + w22_impact_ef1a98_wr_u32_le(p, 2184, 975336558) + w22_impact_ef1a98_wr_u32_le(p, 2188, 0) + w22_impact_ef1a98_wr_u32_le(p, 2192, 1869881900) + w22_impact_ef1a98_wr_u32_le(p, 2196, 1969774448) + w22_impact_ef1a98_wr_u32_le(p, 2200, 975336290) + w22_impact_ef1a98_wr_u32_le(p, 2204, 175988059) + w22_impact_ef1a98_wr_u32_le(p, 2208, 0) + w22_impact_ef1a98_wr_u32_le(p, 2212, 1919361659) + w22_impact_ef1a98_wr_u32_le(p, 2216, 577269857) + w22_impact_ef1a98_wr_u32_le(p, 2220, 31546) + w22_impact_ef1a98_wr_u32_le(p, 2224, 1730292861) + w22_impact_ef1a98_wr_u32_le(p, 2228, 1752195442) + w22_impact_ef1a98_wr_u32_le(p, 2232, 1935763551) + w22_impact_ef1a98_wr_u32_le(p, 2236, 574235240);
effect(mmap)
/// Ip w 35 (p) -> int.
fn ip_w_35(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2240, 0) + w22_impact_ef1a98_wr_u32_le(p, 2244, 1881287714) + w22_impact_ef1a98_wr_u32_le(p, 2248, 1869379937) + w22_impact_ef1a98_wr_u32_le(p, 2252, 1935631457) + w22_impact_ef1a98_wr_u32_le(p, 2256, 892494184) + w22_impact_ef1a98_wr_u32_le(p, 2260, 574235190) + w22_impact_ef1a98_wr_u32_le(p, 2264, 0) + w22_impact_ef1a98_wr_u32_le(p, 2268, 1931619362) + w22_impact_ef1a98_wr_u32_le(p, 2272, 1835362403) + w22_impact_ef1a98_wr_u32_le(p, 2276, 574235233) + w22_impact_ef1a98_wr_u32_le(p, 2280, 1764586343) + w22_impact_ef1a98_wr_u32_le(p, 2284, 1667330157) + w22_impact_ef1a98_wr_u32_le(p, 2288, 1633889652) + w22_impact_ef1a98_wr_u32_le(p, 2292, 795175011) + w22_impact_ef1a98_wr_u32_le(p, 2296, 740438390) + w22_impact_ef1a98_wr_u32_le(p, 2300, 1635021602);
effect(mmap)
/// Ip w 36 (p) -> int.
fn ip_w_36(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2304, 1768185716) + w22_impact_ef1a98_wr_u32_le(p, 2308, 1953719655) + w22_impact_ef1a98_wr_u32_le(p, 2312, 2243106) + w22_impact_ef1a98_wr_u32_le(p, 2316, 32034) + w22_impact_ef1a98_wr_u32_le(p, 2320, 1717920802) + w22_impact_ef1a98_wr_u32_le(p, 2324, 1953066601) + w22_impact_ef1a98_wr_u32_le(p, 2328, 1601073001) + w22_impact_ef1a98_wr_u32_le(p, 2332, 1853189987) + w22_impact_ef1a98_wr_u32_le(p, 2336, 3809908) + w22_impact_ef1a98_wr_u32_le(p, 2340, 1768301100) + w22_impact_ef1a98_wr_u32_le(p, 2344, 1667196268) + w22_impact_ef1a98_wr_u32_le(p, 2348, 1953396079) + w22_impact_ef1a98_wr_u32_le(p, 2352, 14882) + w22_impact_ef1a98_wr_u32_le(p, 2356, 1768301100) + w22_impact_ef1a98_wr_u32_le(p, 2360, 1700750700) + w22_impact_ef1a98_wr_u32_le(p, 2364, 1600481124);
effect(mmap)
/// Ip w 37 (p) -> int.
fn ip_w_37(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2368, 1853189987) + w22_impact_ef1a98_wr_u32_le(p, 2372, 3809908) + w22_impact_ef1a98_wr_u32_le(p, 2376, 1919361580) + w22_impact_ef1a98_wr_u32_le(p, 2380, 1600680033) + w22_impact_ef1a98_wr_u32_le(p, 2384, 1752392040) + w22_impact_ef1a98_wr_u32_le(p, 2388, 2243106) + w22_impact_ef1a98_wr_u32_le(p, 2392, 1931619362) + w22_impact_ef1a98_wr_u32_le(p, 2396, 1700752761) + w22_impact_ef1a98_wr_u32_le(p, 2400, 1600481124) + w22_impact_ef1a98_wr_u32_le(p, 2404, 1853189987) + w22_impact_ef1a98_wr_u32_le(p, 2408, 3809908) + w22_impact_ef1a98_wr_u32_le(p, 2412, 2037588524) + w22_impact_ef1a98_wr_u32_le(p, 2416, 1819239021) + w22_impact_ef1a98_wr_u32_le(p, 2420, 1970234207) + w22_impact_ef1a98_wr_u32_le(p, 2424, 975336558) + w22_impact_ef1a98_wr_u32_le(p, 2428, 0);
effect(mmap)
/// Ip w 38 (p) -> int.
fn ip_w_38(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2432, 1633886843) + w22_impact_ef1a98_wr_u32_le(p, 2436, 1600481379) + w22_impact_ef1a98_wr_u32_le(p, 2440, 1952543859) + w22_impact_ef1a98_wr_u32_le(p, 2444, 975336309) + w22_impact_ef1a98_wr_u32_le(p, 2448, 34) + w22_impact_ef1a98_wr_u32_le(p, 2452, 1679961122) + w22_impact_ef1a98_wr_u32_le(p, 2456, 1852401253) + w22_impact_ef1a98_wr_u32_le(p, 2460, 1869182057) + w22_impact_ef1a98_wr_u32_le(p, 2464, 975336302) + w22_impact_ef1a98_wr_u32_le(p, 2468, 1629649755) + w22_impact_ef1a98_wr_u32_le(p, 2472, 2037672306) + w22_impact_ef1a98_wr_u32_le(p, 2476, 14882) + w22_impact_ef1a98_wr_u32_le(p, 2480, 1768301100) + w22_impact_ef1a98_wr_u32_le(p, 2484, 975332716) + w22_impact_ef1a98_wr_u32_le(p, 2488, 34) + w22_impact_ef1a98_wr_u32_le(p, 2492, 1797401634);
effect(mmap)
/// Ip w 39 (p) -> int.
fn ip_w_39(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2496, 577007209) + w22_impact_ef1a98_wr_u32_le(p, 2500, 8762) + w22_impact_ef1a98_wr_u32_le(p, 2504, 1814178850) + w22_impact_ef1a98_wr_u32_le(p, 2508, 577072745) + w22_impact_ef1a98_wr_u32_le(p, 2512, 58) + w22_impact_ef1a98_wr_u32_le(p, 2516, 1634607660) + w22_impact_ef1a98_wr_u32_le(p, 2520, 975332717) + w22_impact_ef1a98_wr_u32_le(p, 2524, 34) + w22_impact_ef1a98_wr_u32_le(p, 2528, 744324386) + w22_impact_ef1a98_wr_u32_le(p, 2532, 1919509538) + w22_impact_ef1a98_wr_u32_le(p, 2536, 1601463141) + w22_impact_ef1a98_wr_u32_le(p, 2540, 1819042147) + w22_impact_ef1a98_wr_u32_le(p, 2544, 577987941) + w22_impact_ef1a98_wr_u32_le(p, 2548, 744315706) + w22_impact_ef1a98_wr_u32_le(p, 2552, 1919509538) + w22_impact_ef1a98_wr_u32_le(p, 2556, 1601463141);
effect(mmap)
/// Ip w 40 (p) -> int.
fn ip_w_40(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2560, 1819042147) + w22_impact_ef1a98_wr_u32_le(p, 2564, 577991269) + w22_impact_ef1a98_wr_u32_le(p, 2568, 744315706) + w22_impact_ef1a98_wr_u32_le(p, 2572, 1634887458) + w22_impact_ef1a98_wr_u32_le(p, 2576, 1751083120) + w22_impact_ef1a98_wr_u32_le(p, 2580, 577270625) + w22_impact_ef1a98_wr_u32_le(p, 2584, 8762) + w22_impact_ef1a98_wr_u32_le(p, 2588, 1864510498) + w22_impact_ef1a98_wr_u32_le(p, 2592, 1949966955) + w22_impact_ef1a98_wr_u32_le(p, 2596, 744846706) + w22_impact_ef1a98_wr_u32_le(p, 2600, 1836675874) + w22_impact_ef1a98_wr_u32_le(p, 2604, 577531746) + w22_impact_ef1a98_wr_u32_le(p, 2608, 8762) + w22_impact_ef1a98_wr_u32_le(p, 2612, 687394) + w22_impact_ef1a98_wr_u32_le(p, 2616, 1633886843) + w22_impact_ef1a98_wr_u32_le(p, 2620, 1600481379);
effect(mmap)
/// Ip w 41 (p) -> int.
fn ip_w_41(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2624, 1952543859) + w22_impact_ef1a98_wr_u32_le(p, 2628, 975336309) + w22_impact_ef1a98_wr_u32_le(p, 2632, 34) + w22_impact_ef1a98_wr_u32_le(p, 2636, 1663183906) + w22_impact_ef1a98_wr_u32_le(p, 2640, 1701604449) + w22_impact_ef1a98_wr_u32_le(p, 2644, 1768185701) + w22_impact_ef1a98_wr_u32_le(p, 2648, 1851880563) + w22_impact_ef1a98_wr_u32_le(p, 2652, 577987939) + w22_impact_ef1a98_wr_u32_le(p, 2656, 746421050) + w22_impact_ef1a98_wr_u32_le(p, 2660, 1818321698) + w22_impact_ef1a98_wr_u32_le(p, 2664, 1600480620) + w22_impact_ef1a98_wr_u32_le(p, 2668, 1651341683) + w22_impact_ef1a98_wr_u32_le(p, 2672, 577989743) + w22_impact_ef1a98_wr_u32_le(p, 2676, 744315706) + w22_impact_ef1a98_wr_u32_le(p, 2680, 1668899618) + w22_impact_ef1a98_wr_u32_le(p, 2684, 577987948);
effect(mmap)
/// Ip w 42 (p) -> int.
fn ip_w_42(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2688, 744315706) + w22_impact_ef1a98_wr_u32_le(p, 2692, 1717920802) + w22_impact_ef1a98_wr_u32_le(p, 2696, 1953066601) + w22_impact_ef1a98_wr_u32_le(p, 2700, 1601073001) + w22_impact_ef1a98_wr_u32_le(p, 2704, 1701603686) + w22_impact_ef1a98_wr_u32_le(p, 2708, 1530536563) + w22_impact_ef1a98_wr_u32_le(p, 2712, 34) + w22_impact_ef1a98_wr_u32_le(p, 2716, 573332770) + w22_impact_ef1a98_wr_u32_le(p, 2720, 1768318308) + w22_impact_ef1a98_wr_u32_le(p, 2724, 1769236846) + w22_impact_ef1a98_wr_u32_le(p, 2728, 577990255) + w22_impact_ef1a98_wr_u32_le(p, 2732, 578509626) + w22_impact_ef1a98_wr_u32_le(p, 2736, 1953067617) + w22_impact_ef1a98_wr_u32_le(p, 2740, 3809913) + w22_impact_ef1a98_wr_u32_le(p, 2744, 1768301100) + w22_impact_ef1a98_wr_u32_le(p, 2748, 975332716);
effect(mmap)
/// Ip w 43 (p) -> int.
fn ip_w_43(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2752, 34) + w22_impact_ef1a98_wr_u32_le(p, 2756, 1797401634) + w22_impact_ef1a98_wr_u32_le(p, 2760, 577007209) + w22_impact_ef1a98_wr_u32_le(p, 2764, 8762) + w22_impact_ef1a98_wr_u32_le(p, 2768, 1814178850) + w22_impact_ef1a98_wr_u32_le(p, 2772, 577072745) + w22_impact_ef1a98_wr_u32_le(p, 2776, 58) + w22_impact_ef1a98_wr_u32_le(p, 2780, 1634607660) + w22_impact_ef1a98_wr_u32_le(p, 2784, 975332717) + w22_impact_ef1a98_wr_u32_le(p, 2788, 34) + w22_impact_ef1a98_wr_u32_le(p, 2792, 744324386) + w22_impact_ef1a98_wr_u32_le(p, 2796, 1885692962) + w22_impact_ef1a98_wr_u32_le(p, 2800, 1701080677) + w22_impact_ef1a98_wr_u32_le(p, 2804, 1683977326) + w22_impact_ef1a98_wr_u32_le(p, 2808, 1635021673) + w22_impact_ef1a98_wr_u32_le(p, 2812, 1936024430);
effect(mmap)
/// Ip w 44 (p) -> int.
fn ip_w_44(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2816, 2105227810) + w22_impact_ef1a98_wr_u32_le(p, 2820, 1701061164) + w22_impact_ef1a98_wr_u32_le(p, 2824, 1684956528) + w22_impact_ef1a98_wr_u32_le(p, 2828, 1601465957) + w22_impact_ef1a98_wr_u32_le(p, 2832, 1651341683) + w22_impact_ef1a98_wr_u32_le(p, 2836, 577989743) + w22_impact_ef1a98_wr_u32_le(p, 2840, 744315706) + w22_impact_ef1a98_wr_u32_le(p, 2844, 1634887458) + w22_impact_ef1a98_wr_u32_le(p, 2848, 1751083120) + w22_impact_ef1a98_wr_u32_le(p, 2852, 577270625) + w22_impact_ef1a98_wr_u32_le(p, 2856, 8762) + w22_impact_ef1a98_wr_u32_le(p, 2860, 1763847202) + w22_impact_ef1a98_wr_u32_le(p, 2864, 1667330157) + w22_impact_ef1a98_wr_u32_le(p, 2868, 1600415092) + w22_impact_ef1a98_wr_u32_le(p, 2872, 1701603686) + w22_impact_ef1a98_wr_u32_le(p, 2876, 1530536563);
effect(mmap)
/// Ip w 45 (p) -> int.
fn ip_w_45(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2880, 34) + w22_impact_ef1a98_wr_u32_le(p, 2884, 573332770) + w22_impact_ef1a98_wr_u32_le(p, 2888, 1635151465) + w22_impact_ef1a98_wr_u32_le(p, 2892, 1851877746) + w22_impact_ef1a98_wr_u32_le(p, 2896, 975336308) + w22_impact_ef1a98_wr_u32_le(p, 2900, 91) + w22_impact_ef1a98_wr_u32_le(p, 2904, 1830956125) + w22_impact_ef1a98_wr_u32_le(p, 2908, 1633971809) + w22_impact_ef1a98_wr_u32_le(p, 2912, 2037542772) + w22_impact_ef1a98_wr_u32_le(p, 2916, 1701339999) + w22_impact_ef1a98_wr_u32_le(p, 2920, 577989475) + w22_impact_ef1a98_wr_u32_le(p, 2924, 744315706) + w22_impact_ef1a98_wr_u32_le(p, 2928, 1953852706) + w22_impact_ef1a98_wr_u32_le(p, 2932, 1869182049) + w22_impact_ef1a98_wr_u32_le(p, 2936, 1868849006) + w22_impact_ef1a98_wr_u32_le(p, 2940, 1852399981);
effect(mmap)
/// Ip w 46 (p) -> int.
fn ip_w_46(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 2944, 1530536563) + w22_impact_ef1a98_wr_u32_le(p, 2948, 0) + w22_impact_ef1a98_wr_u32_le(p, 2952, 1864510557) + w22_impact_ef1a98_wr_u32_le(p, 2956, 1949966955) + w22_impact_ef1a98_wr_u32_le(p, 2960, 744846706) + w22_impact_ef1a98_wr_u32_le(p, 2964, 1667592738) + w22_impact_ef1a98_wr_u32_le(p, 2968, 1701670255) + w22_impact_ef1a98_wr_u32_le(p, 2972, 1684366446) + w22_impact_ef1a98_wr_u32_le(p, 2976, 1836016479) + w22_impact_ef1a98_wr_u32_le(p, 2980, 1684955501) + w22_impact_ef1a98_wr_u32_le(p, 2984, 1530536563) + w22_impact_ef1a98_wr_u32_le(p, 2988, 0) + w22_impact_ef1a98_wr_u32_le(p, 2992, 1931619421) + w22_impact_ef1a98_wr_u32_le(p, 2996, 1868721529) + w22_impact_ef1a98_wr_u32_le(p, 3000, 574235244) + w22_impact_ef1a98_wr_u32_le(p, 3004, 0);
effect(mmap)
/// Ip w 47 (p) -> int.
fn ip_w_47(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3008, 687394) + w22_impact_ef1a98_wr_u32_le(p, 3012, 1633886843) + w22_impact_ef1a98_wr_u32_le(p, 3016, 1600481379) + w22_impact_ef1a98_wr_u32_le(p, 3020, 1952543859) + w22_impact_ef1a98_wr_u32_le(p, 3024, 975336309) + w22_impact_ef1a98_wr_u32_le(p, 3028, 34) + w22_impact_ef1a98_wr_u32_le(p, 3032, 1663183906) + w22_impact_ef1a98_wr_u32_le(p, 3036, 1735287144) + w22_impact_ef1a98_wr_u32_le(p, 3040, 1717527653) + w22_impact_ef1a98_wr_u32_le(p, 3044, 1936026729) + w22_impact_ef1a98_wr_u32_le(p, 3048, 5978658) + w22_impact_ef1a98_wr_u32_le(p, 3052, 1663183965) + w22_impact_ef1a98_wr_u32_le(p, 3056, 1634561391) + w22_impact_ef1a98_wr_u32_le(p, 3060, 577987694) + w22_impact_ef1a98_wr_u32_le(p, 3064, 23354) + w22_impact_ef1a98_wr_u32_le(p, 3068, 1679961181);
effect(mmap)
/// Ip w 48 (p) -> int.
fn ip_w_48(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3072, 577136233) + w22_impact_ef1a98_wr_u32_le(p, 3076, 58) + w22_impact_ef1a98_wr_u32_le(p, 3080, 1868833324) + w22_impact_ef1a98_wr_u32_le(p, 3084, 1852399981) + w22_impact_ef1a98_wr_u32_le(p, 3088, 1530536563) + w22_impact_ef1a98_wr_u32_le(p, 3092, 0) + w22_impact_ef1a98_wr_u32_le(p, 3096, 1763847261) + w22_impact_ef1a98_wr_u32_le(p, 3100, 1667330157) + w22_impact_ef1a98_wr_u32_le(p, 3104, 1600415092) + w22_impact_ef1a98_wr_u32_le(p, 3108, 1701603686) + w22_impact_ef1a98_wr_u32_le(p, 3112, 1530536563) + w22_impact_ef1a98_wr_u32_le(p, 3116, 0) + w22_impact_ef1a98_wr_u32_le(p, 3120, 1763847261) + w22_impact_ef1a98_wr_u32_le(p, 3124, 1918989934) + w22_impact_ef1a98_wr_u32_le(p, 3128, 1953390953) + w22_impact_ef1a98_wr_u32_le(p, 3132, 1530536563);
effect(mmap)
/// Ip w 49 (p) -> int.
fn ip_w_49(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3136, 0) + w22_impact_ef1a98_wr_u32_le(p, 3140, 1830956125) + w22_impact_ef1a98_wr_u32_le(p, 3144, 1633971809) + w22_impact_ef1a98_wr_u32_le(p, 3148, 2037542772) + w22_impact_ef1a98_wr_u32_le(p, 3152, 1701339999) + w22_impact_ef1a98_wr_u32_le(p, 3156, 577989475) + w22_impact_ef1a98_wr_u32_le(p, 3160, 744315706) + w22_impact_ef1a98_wr_u32_le(p, 3164, 1685024034) + w22_impact_ef1a98_wr_u32_le(p, 3168, 574235237) + w22_impact_ef1a98_wr_u32_le(p, 3172, 762933860) + w22_impact_ef1a98_wr_u32_le(p, 3176, 577664370) + w22_impact_ef1a98_wr_u32_le(p, 3180, 1802445356) + w22_impact_ef1a98_wr_u32_le(p, 3184, 1920219682) + w22_impact_ef1a98_wr_u32_le(p, 3188, 573334901) + w22_impact_ef1a98_wr_u32_le(p, 3192, 1651341683) + w22_impact_ef1a98_wr_u32_le(p, 3196, 975334511);
effect(mmap)
/// Ip w 50 (p) -> int.
fn ip_w_50(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3200, 0) + w22_impact_ef1a98_wr_u32_le(p, 3204, 2685) + w22_impact_ef1a98_wr_u32_le(p, 3208, 1868767867) + w22_impact_ef1a98_wr_u32_le(p, 3212, 1851878765) + w22_impact_ef1a98_wr_u32_le(p, 3216, 1530536548) + w22_impact_ef1a98_wr_u32_le(p, 3220, 1937059618) + w22_impact_ef1a98_wr_u32_le(p, 3224, 1768042354) + w22_impact_ef1a98_wr_u32_le(p, 3228, 2037395310) + w22_impact_ef1a98_wr_u32_le(p, 3232, 1852794996) + w22_impact_ef1a98_wr_u32_le(p, 3236, 573317683) + w22_impact_ef1a98_wr_u32_le(p, 3240, 1769104243) + w22_impact_ef1a98_wr_u32_le(p, 3244, 796095600) + w22_impact_ef1a98_wr_u32_le(p, 3248, 1949135719) + w22_impact_ef1a98_wr_u32_le(p, 3252, 1701278305) + w22_impact_ef1a98_wr_u32_le(p, 3256, 1835347316) + w22_impact_ef1a98_wr_u32_le(p, 3260, 1882092649);
effect(mmap)
/// Ip w 51 (p) -> int.
fn ip_w_51(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3264, 573317753) + w22_impact_ef1a98_wr_u32_le(p, 3268, 1635003693) + w22_impact_ef1a98_wr_u32_le(p, 3272, 1952802674) + w22_impact_ef1a98_wr_u32_le(p, 3276, 2239522) + w22_impact_ef1a98_wr_u32_le(p, 3280, 573332770) + w22_impact_ef1a98_wr_u32_le(p, 3284, 1953394531) + w22_impact_ef1a98_wr_u32_le(p, 3288, 1952670066) + w22_impact_ef1a98_wr_u32_le(p, 3292, 578501154) + w22_impact_ef1a98_wr_u32_le(p, 3296, 1634754915) + w22_impact_ef1a98_wr_u32_le(p, 3300, 1768712546) + w22_impact_ef1a98_wr_u32_le(p, 3304, 1936025972) + w22_impact_ef1a98_wr_u32_le(p, 3308, 1701339999) + w22_impact_ef1a98_wr_u32_le(p, 3312, 1684368227) + w22_impact_ef1a98_wr_u32_le(p, 3316, 1566259746) + w22_impact_ef1a98_wr_u32_le(p, 3320, 1852121644) + w22_impact_ef1a98_wr_u32_le(p, 3324, 1601794676);
effect(mmap)
/// Ip w 52 (p) -> int.
fn ip_w_52(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3328, 975335014) + w22_impact_ef1a98_wr_u32_le(p, 3332, 573317666) + w22_impact_ef1a98_wr_u32_le(p, 3336, 1785688688) + w22_impact_ef1a98_wr_u32_le(p, 3340, 578052965) + w22_impact_ef1a98_wr_u32_le(p, 3344, 8762) + w22_impact_ef1a98_wr_u32_le(p, 3348, 1881287714) + w22_impact_ef1a98_wr_u32_le(p, 3352, 1701474162) + w22_impact_ef1a98_wr_u32_le(p, 3356, 1952412771) + w22_impact_ef1a98_wr_u32_le(p, 3360, 1701278305) + w22_impact_ef1a98_wr_u32_le(p, 3364, 1953718132) + w22_impact_ef1a98_wr_u32_le(p, 3368, 1937077345) + w22_impact_ef1a98_wr_u32_le(p, 3372, 1981954594) + w22_impact_ef1a98_wr_u32_le(p, 3376, 1718186597) + w22_impact_ef1a98_wr_u32_le(p, 3380, 577004905) + w22_impact_ef1a98_wr_u32_le(p, 3384, 1869816364) + w22_impact_ef1a98_wr_u32_le(p, 3388, 1701016181);
effect(mmap)
/// Ip w 53 (p) -> int.
fn ip_w_53(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3392, 572668450) + w22_impact_ef1a98_wr_u32_le(p, 3396, 1635000876) + w22_impact_ef1a98_wr_u32_le(p, 3400, 1952802674) + w22_impact_ef1a98_wr_u32_le(p, 3404, 2243106) + w22_impact_ef1a98_wr_u32_le(p, 3408, 573340962) + w22_impact_ef1a98_wr_u32_le(p, 3412, 1701080941) + w22_impact_ef1a98_wr_u32_le(p, 3416, 1679964706) + w22_impact_ef1a98_wr_u32_le(p, 3420, 1915582834) + w22_impact_ef1a98_wr_u32_le(p, 3424, 740454005) + w22_impact_ef1a98_wr_u32_le(p, 3428, 577466146) + w22_impact_ef1a98_wr_u32_le(p, 3432, 1970435130) + w22_impact_ef1a98_wr_u32_le(p, 3436, 1881287781) + w22_impact_ef1a98_wr_u32_le(p, 3440, 1701474162) + w22_impact_ef1a98_wr_u32_le(p, 3444, 975336547) + w22_impact_ef1a98_wr_u32_le(p, 3448, 34) + w22_impact_ef1a98_wr_u32_le(p, 3452, 1948396578);
effect(mmap)
/// Ip w 54 (p) -> int.
fn ip_w_54(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3456, 1701278305) + w22_impact_ef1a98_wr_u32_le(p, 3460, 574235252) + w22_impact_ef1a98_wr_u32_le(p, 3464, 0) + w22_impact_ef1a98_wr_u32_le(p, 3468, 687394) + w22_impact_ef1a98_wr_u32_le(p, 3472, 1868767867) + w22_impact_ef1a98_wr_u32_le(p, 3476, 1851878765) + w22_impact_ef1a98_wr_u32_le(p, 3480, 1530536548) + w22_impact_ef1a98_wr_u32_le(p, 3484, 1937059618) + w22_impact_ef1a98_wr_u32_le(p, 3488, 1768042354) + w22_impact_ef1a98_wr_u32_le(p, 3492, 2037395310) + w22_impact_ef1a98_wr_u32_le(p, 3496, 1852794996) + w22_impact_ef1a98_wr_u32_le(p, 3500, 573317683) + w22_impact_ef1a98_wr_u32_le(p, 3504, 1769104243) + w22_impact_ef1a98_wr_u32_le(p, 3508, 796095600) + w22_impact_ef1a98_wr_u32_le(p, 3512, 1949135719) + w22_impact_ef1a98_wr_u32_le(p, 3516, 1701278305);
effect(mmap)
/// Ip w 55 (p) -> int.
fn ip_w_55(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3520, 1835347316) + w22_impact_ef1a98_wr_u32_le(p, 3524, 1882092649) + w22_impact_ef1a98_wr_u32_le(p, 3528, 573317753) + w22_impact_ef1a98_wr_u32_le(p, 3532, 1635003693) + w22_impact_ef1a98_wr_u32_le(p, 3536, 1952802674) + w22_impact_ef1a98_wr_u32_le(p, 3540, 2239522) + w22_impact_ef1a98_wr_u32_le(p, 3544, 573332770) + w22_impact_ef1a98_wr_u32_le(p, 3548, 1953394531) + w22_impact_ef1a98_wr_u32_le(p, 3552, 1952670066) + w22_impact_ef1a98_wr_u32_le(p, 3556, 1970158114) + w22_impact_ef1a98_wr_u32_le(p, 3560, 573336684) + w22_impact_ef1a98_wr_u32_le(p, 3564, 1701080941) + w22_impact_ef1a98_wr_u32_le(p, 3568, 1679964706) + w22_impact_ef1a98_wr_u32_le(p, 3572, 1915582834) + w22_impact_ef1a98_wr_u32_le(p, 3576, 740454005) + w22_impact_ef1a98_wr_u32_le(p, 3580, 577466146);
effect(mmap)
/// Ip w 56 (p) -> int.
fn ip_w_56(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3584, 1970435130) + w22_impact_ef1a98_wr_u32_le(p, 3588, 1881287781) + w22_impact_ef1a98_wr_u32_le(p, 3592, 1701474162) + w22_impact_ef1a98_wr_u32_le(p, 3596, 975336547) + w22_impact_ef1a98_wr_u32_le(p, 3600, 1819047278) + w22_impact_ef1a98_wr_u32_le(p, 3604, 1635000876) + w22_impact_ef1a98_wr_u32_le(p, 3608, 1952802674) + w22_impact_ef1a98_wr_u32_le(p, 3612, 2243106) + w22_impact_ef1a98_wr_u32_le(p, 3616, 687394) + w22_impact_ef1a98_wr_u32_le(p, 3620, 1633886843) + w22_impact_ef1a98_wr_u32_le(p, 3624, 1600481379) + w22_impact_ef1a98_wr_u32_le(p, 3628, 1952543859) + w22_impact_ef1a98_wr_u32_le(p, 3632, 975336309) + w22_impact_ef1a98_wr_u32_le(p, 3636, 34) + w22_impact_ef1a98_wr_u32_le(p, 3640, 1730292770) + w22_impact_ef1a98_wr_u32_le(p, 3644, 1752195442);
effect(mmap)
/// Ip w 57 (p) -> int.
fn ip_w_57(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3648, 1935763551) + w22_impact_ef1a98_wr_u32_le(p, 3652, 574235240) + w22_impact_ef1a98_wr_u32_le(p, 3656, 0) + w22_impact_ef1a98_wr_u32_le(p, 3660, 1814178850) + w22_impact_ef1a98_wr_u32_le(p, 3664, 1600417377) + w22_impact_ef1a98_wr_u32_le(p, 3668, 1835888483) + w22_impact_ef1a98_wr_u32_le(p, 3672, 577007201) + w22_impact_ef1a98_wr_u32_le(p, 3676, 1668489786) + w22_impact_ef1a98_wr_u32_le(p, 3680, 1953524082) + w22_impact_ef1a98_wr_u32_le(p, 3684, 1936142195) + w22_impact_ef1a98_wr_u32_le(p, 3688, 1851878445) + w22_impact_ef1a98_wr_u32_le(p, 3692, 1633889636) + w22_impact_ef1a98_wr_u32_le(p, 3696, 1869373812) + w22_impact_ef1a98_wr_u32_le(p, 3700, 1752378983) + w22_impact_ef1a98_wr_u32_le(p, 3704, 1713527840) + w22_impact_ef1a98_wr_u32_le(p, 3708, 980705637);
effect(mmap)
/// Ip w 58 (p) -> int.
fn ip_w_58(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3712, 1870030112) + w22_impact_ef1a98_wr_u32_le(p, 3716, 543520364) + w22_impact_ef1a98_wr_u32_le(p, 3720, 0) + w22_impact_ef1a98_wr_u32_le(p, 3724, 2105948) + w22_impact_ef1a98_wr_u32_le(p, 3728, 1830956066) + w22_impact_ef1a98_wr_u32_le(p, 3732, 577070191) + w22_impact_ef1a98_wr_u32_le(p, 3736, 1986339386) + w22_impact_ef1a98_wr_u32_le(p, 3740, 1702259823) + w22_impact_ef1a98_wr_u32_le(p, 3744, 1634496557) + w22_impact_ef1a98_wr_u32_le(p, 3748, 573317742) + w22_impact_ef1a98_wr_u32_le(p, 3752, 975334255) + w22_impact_ef1a98_wr_u32_le(p, 3756, 1702195828) + w22_impact_ef1a98_wr_u32_le(p, 3760, 1701978668) + w22_impact_ef1a98_wr_u32_le(p, 3764, 1868522593) + w22_impact_ef1a98_wr_u32_le(p, 3768, 578382958) + w22_impact_ef1a98_wr_u32_le(p, 3772, 1970435130);
effect(mmap)
/// Ip w 59 (p) -> int.
fn ip_w_59(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3776, 1948396645) + w22_impact_ef1a98_wr_u32_le(p, 3780, 1701278305) + w22_impact_ef1a98_wr_u32_le(p, 3784, 574235252) + w22_impact_ef1a98_wr_u32_le(p, 3788, 0) + w22_impact_ef1a98_wr_u32_le(p, 3792, 687394) + w22_impact_ef1a98_wr_u32_le(p, 3796, 1633886843) + w22_impact_ef1a98_wr_u32_le(p, 3800, 1600481379) + w22_impact_ef1a98_wr_u32_le(p, 3804, 1952543859) + w22_impact_ef1a98_wr_u32_le(p, 3808, 975336309) + w22_impact_ef1a98_wr_u32_le(p, 3812, 34) + w22_impact_ef1a98_wr_u32_le(p, 3816, 1713515554) + w22_impact_ef1a98_wr_u32_le(p, 3820, 1600482409) + w22_impact_ef1a98_wr_u32_le(p, 3824, 1853189987) + w22_impact_ef1a98_wr_u32_le(p, 3828, 3809908) + w22_impact_ef1a98_wr_u32_le(p, 3832, 1919361580) + w22_impact_ef1a98_wr_u32_le(p, 3836, 1600680033);
effect(mmap)
/// Ip w 60 (p) -> int.
fn ip_w_60(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3840, 1752392040) + w22_impact_ef1a98_wr_u32_le(p, 3844, 2243106) + w22_impact_ef1a98_wr_u32_le(p, 3848, 1814178850) + w22_impact_ef1a98_wr_u32_le(p, 3852, 1600417377) + w22_impact_ef1a98_wr_u32_le(p, 3856, 1886152040) + w22_impact_ef1a98_wr_u32_le(p, 3860, 975336037) + w22_impact_ef1a98_wr_u32_le(p, 3864, 1919120162) + w22_impact_ef1a98_wr_u32_le(p, 3868, 1937010793) + w22_impact_ef1a98_wr_u32_le(p, 3872, 762537775) + w22_impact_ef1a98_wr_u32_le(p, 3876, 1684955500) + w22_impact_ef1a98_wr_u32_le(p, 3880, 1952539437) + w22_impact_ef1a98_wr_u32_le(p, 3884, 1735355489) + w22_impact_ef1a98_wr_u32_le(p, 3888, 577270574) + w22_impact_ef1a98_wr_u32_le(p, 3892, 1634542124) + w22_impact_ef1a98_wr_u32_le(p, 3896, 1952539758) + w22_impact_ef1a98_wr_u32_le(p, 3900, 1601794671);
effect(mmap)
/// Ip w 61 (p) -> int.
fn ip_w_61(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3904, 1667590243) + w22_impact_ef1a98_wr_u32_le(p, 3908, 1868783467) + w22_impact_ef1a98_wr_u32_le(p, 3912, 578055797) + w22_impact_ef1a98_wr_u32_le(p, 3916, 58) + w22_impact_ef1a98_wr_u32_le(p, 3920, 1869423148) + w22_impact_ef1a98_wr_u32_le(p, 3924, 975332708) + w22_impact_ef1a98_wr_u32_le(p, 3928, 1870030114) + w22_impact_ef1a98_wr_u32_le(p, 3932, 761624172) + w22_impact_ef1a98_wr_u32_le(p, 3936, 1919252079) + w22_impact_ef1a98_wr_u32_le(p, 3940, 2003134838) + w22_impact_ef1a98_wr_u32_le(p, 3944, 1830956066) + w22_impact_ef1a98_wr_u32_le(p, 3948, 1952543861) + w22_impact_ef1a98_wr_u32_le(p, 3952, 1601073001) + w22_impact_ef1a98_wr_u32_le(p, 3956, 1634561892) + w22_impact_ef1a98_wr_u32_le(p, 3960, 1667198569) + w22_impact_ef1a98_wr_u32_le(p, 3964, 1953396079);
effect(mmap)
/// Ip w 62 (p) -> int.
fn ip_w_62(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 3968, 925973026) + w22_impact_ef1a98_wr_u32_le(p, 3972, 1802445356) + w22_impact_ef1a98_wr_u32_le(p, 3976, 1920219682) + w22_impact_ef1a98_wr_u32_le(p, 3980, 573334901) + w22_impact_ef1a98_wr_u32_le(p, 3984, 1684104562) + w22_impact_ef1a98_wr_u32_le(p, 3988, 1819176799) + w22_impact_ef1a98_wr_u32_le(p, 3992, 1949966969) + w22_impact_ef1a98_wr_u32_le(p, 3996, 744846706) + w22_impact_ef1a98_wr_u32_le(p, 4000, 1836675874) + w22_impact_ef1a98_wr_u32_le(p, 4004, 1600941922) + w22_impact_ef1a98_wr_u32_le(p, 4008, 1853189987) + w22_impact_ef1a98_wr_u32_le(p, 4012, 3809908) + w22_impact_ef1a98_wr_u32_le(p, 4016, 2685) + w22_impact_ef1a98_wr_u32_le(p, 4020, 1633886843) + w22_impact_ef1a98_wr_u32_le(p, 4024, 1600481379) + w22_impact_ef1a98_wr_u32_le(p, 4028, 1952543859);
effect(mmap)
/// Ip w 63 (p) -> int.
fn ip_w_63(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 4032, 975336309) + w22_impact_ef1a98_wr_u32_le(p, 4036, 34) + w22_impact_ef1a98_wr_u32_le(p, 4040, 1713515554) + w22_impact_ef1a98_wr_u32_le(p, 4044, 1600482409) + w22_impact_ef1a98_wr_u32_le(p, 4048, 1853189987) + w22_impact_ef1a98_wr_u32_le(p, 4052, 3809908) + w22_impact_ef1a98_wr_u32_le(p, 4056, 1919361580) + w22_impact_ef1a98_wr_u32_le(p, 4060, 1600680033) + w22_impact_ef1a98_wr_u32_le(p, 4064, 1752392040) + w22_impact_ef1a98_wr_u32_le(p, 4068, 2243106) + w22_impact_ef1a98_wr_u32_le(p, 4072, 1747069986) + w22_impact_ef1a98_wr_u32_le(p, 4076, 1600414053) + w22_impact_ef1a98_wr_u32_le(p, 4080, 576809075) + w22_impact_ef1a98_wr_u32_le(p, 4084, 8762) + w22_impact_ef1a98_wr_u32_le(p, 4088, 1814178850) + w22_impact_ef1a98_wr_u32_le(p, 4092, 1600417377);
effect(mmap)
/// Ip w 64 (p) -> int.
fn ip_w_64(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 4096, 1886152040) + w22_impact_ef1a98_wr_u32_le(p, 4100, 975336037) + w22_impact_ef1a98_wr_u32_le(p, 4104, 1919120162) + w22_impact_ef1a98_wr_u32_le(p, 4108, 1937010793) + w22_impact_ef1a98_wr_u32_le(p, 4112, 762537775) + w22_impact_ef1a98_wr_u32_le(p, 4116, 1684955500) + w22_impact_ef1a98_wr_u32_le(p, 4120, 1952539437) + w22_impact_ef1a98_wr_u32_le(p, 4124, 1735355489) + w22_impact_ef1a98_wr_u32_le(p, 4128, 577270574) + w22_impact_ef1a98_wr_u32_le(p, 4132, 1634542124) + w22_impact_ef1a98_wr_u32_le(p, 4136, 1952539758) + w22_impact_ef1a98_wr_u32_le(p, 4140, 1601794671) + w22_impact_ef1a98_wr_u32_le(p, 4144, 1667590243) + w22_impact_ef1a98_wr_u32_le(p, 4148, 1868783467) + w22_impact_ef1a98_wr_u32_le(p, 4152, 578055797) + w22_impact_ef1a98_wr_u32_le(p, 4156, 58);
effect(mmap)
/// Ip w 65 (p) -> int.
fn ip_w_65(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 4160, 1970086444) + w22_impact_ef1a98_wr_u32_le(p, 4164, 1769234804) + w22_impact_ef1a98_wr_u32_le(p, 4168, 1683975791) + w22_impact_ef1a98_wr_u32_le(p, 4172, 1767992687) + w22_impact_ef1a98_wr_u32_le(p, 4176, 1868783470) + w22_impact_ef1a98_wr_u32_le(p, 4180, 578055797) + w22_impact_ef1a98_wr_u32_le(p, 4184, 741814586) + w22_impact_ef1a98_wr_u32_le(p, 4188, 577466146) + w22_impact_ef1a98_wr_u32_le(p, 4192, 1970435130) + w22_impact_ef1a98_wr_u32_le(p, 4196, 1931619429) + w22_impact_ef1a98_wr_u32_le(p, 4200, 1835362403) + w22_impact_ef1a98_wr_u32_le(p, 4204, 574235233) + w22_impact_ef1a98_wr_u32_le(p, 4208, 1747809127) + w22_impact_ef1a98_wr_u32_le(p, 4212, 1868852833) + w22_impact_ef1a98_wr_u32_le(p, 4216, 1982817894) + w22_impact_ef1a98_wr_u32_le(p, 4220, 573317681);
effect(mmap)
/// Ip w 66 (p) -> int.
fn ip_w_66(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 4224, 1651341683) + w22_impact_ef1a98_wr_u32_le(p, 4228, 1667198063) + w22_impact_ef1a98_wr_u32_le(p, 4232, 1953396079) + w22_impact_ef1a98_wr_u32_le(p, 4236, 14882) + w22_impact_ef1a98_wr_u32_le(p, 4240, 2685) + w22_impact_ef1a98_wr_u32_le(p, 4244, 1819047278) + w22_impact_ef1a98_wr_u32_le(p, 4248, 0) + w22_impact_ef1a98_wr_u32_le(p, 4252, 1852534389) + w22_impact_ef1a98_wr_u32_le(p, 4256, 7239535) + w22_impact_ef1a98_wr_u32_le(p, 4260, 1966023259) + w22_impact_ef1a98_wr_u32_le(p, 4264, 1647276659) + w22_impact_ef1a98_wr_u32_le(p, 4268, 1882156649) + w22_impact_ef1a98_wr_u32_le(p, 4272, 1869116537) + w22_impact_ef1a98_wr_u32_le(p, 4276, 740438894) + w22_impact_ef1a98_wr_u32_le(p, 4280, 1919120162) + w22_impact_ef1a98_wr_u32_le(p, 4284, 1937010793);
effect(mmap)
/// Ip w 67 (p) -> int.
fn ip_w_67(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 4288, 1919252015) + w22_impact_ef1a98_wr_u32_le(p, 4292, 762930793) + w22_impact_ef1a98_wr_u32_le(p, 4296, 1684955501) + w22_impact_ef1a98_wr_u32_le(p, 4300, 1919906913) + w22_impact_ef1a98_wr_u32_le(p, 4304, 1633889657) + w22_impact_ef1a98_wr_u32_le(p, 4308, 1869373812) + w22_impact_ef1a98_wr_u32_le(p, 4312, 2037395047) + w22_impact_ef1a98_wr_u32_le(p, 4316, 757214242) + w22_impact_ef1a98_wr_u32_le(p, 4320, 762277421) + w22_impact_ef1a98_wr_u32_le(p, 4324, 1668508004) + w22_impact_ef1a98_wr_u32_le(p, 4328, 1919252079) + w22_impact_ef1a98_wr_u32_le(p, 4332, 6103673) + w22_impact_ef1a98_wr_u32_le(p, 4336, 1966023259) + w22_impact_ef1a98_wr_u32_le(p, 4340, 1647276659) + w22_impact_ef1a98_wr_u32_le(p, 4344, 1882156649) + w22_impact_ef1a98_wr_u32_le(p, 4348, 1869116537);
effect(mmap)
/// Ip w 68 (p) -> int.
fn ip_w_68(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 4352, 740438894) + w22_impact_ef1a98_wr_u32_le(p, 4356, 1919120162) + w22_impact_ef1a98_wr_u32_le(p, 4360, 1937010793) + w22_impact_ef1a98_wr_u32_le(p, 4364, 1936028719) + w22_impact_ef1a98_wr_u32_le(p, 4368, 1919102324) + w22_impact_ef1a98_wr_u32_le(p, 4372, 762540911) + w22_impact_ef1a98_wr_u32_le(p, 4376, 1969516397) + w22_impact_ef1a98_wr_u32_le(p, 4380, 1831691628) + w22_impact_ef1a98_wr_u32_le(p, 4384, 1952543861) + w22_impact_ef1a98_wr_u32_le(p, 4388, 1936617321) + w22_impact_ef1a98_wr_u32_le(p, 4392, 578383918) + w22_impact_ef1a98_wr_u32_le(p, 4396, 757932588) + w22_impact_ef1a98_wr_u32_le(p, 4400, 1634561892) + w22_impact_ef1a98_wr_u32_le(p, 4404, 740453993) + w22_impact_ef1a98_wr_u32_le(p, 4408, 34) + w22_impact_ef1a98_wr_u32_le(p, 4412, 1966023259);
effect(mmap)
/// Ip w 69 (p) -> int.
fn ip_w_69(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 4416, 1647276659) + w22_impact_ef1a98_wr_u32_le(p, 4420, 1882156649) + w22_impact_ef1a98_wr_u32_le(p, 4424, 1869116537) + w22_impact_ef1a98_wr_u32_le(p, 4428, 740438894) + w22_impact_ef1a98_wr_u32_le(p, 4432, 1919120162) + w22_impact_ef1a98_wr_u32_le(p, 4436, 1937010793) + w22_impact_ef1a98_wr_u32_le(p, 4440, 1936028719) + w22_impact_ef1a98_wr_u32_le(p, 4444, 1919102324) + w22_impact_ef1a98_wr_u32_le(p, 4448, 762540911) + w22_impact_ef1a98_wr_u32_le(p, 4452, 1969516397) + w22_impact_ef1a98_wr_u32_le(p, 4456, 1831691628) + w22_impact_ef1a98_wr_u32_le(p, 4460, 1952543861) + w22_impact_ef1a98_wr_u32_le(p, 4464, 1936617321) + w22_impact_ef1a98_wr_u32_le(p, 4468, 578383918) + w22_impact_ef1a98_wr_u32_le(p, 4472, 757932588) + w22_impact_ef1a98_wr_u32_le(p, 4476, 1851877475);
effect(mmap)
/// Ip w 70 (p) -> int.
fn ip_w_70(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 4480, 761554279) + w22_impact_ef1a98_wr_u32_le(p, 4484, 1701603686) + w22_impact_ef1a98_wr_u32_le(p, 4488, 8819) + w22_impact_ef1a98_wr_u32_le(p, 4492, 93) + w22_impact_ef1a98_wr_u32_le(p, 4496, 23842) + w22_impact_ef1a98_wr_u32_le(p, 4500, 28262) + w22_impact_ef1a98_wr_u32_le(p, 4504, 1819242356) + w22_impact_ef1a98_wr_u32_le(p, 4508, 1936142195) + w22_impact_ef1a98_wr_u32_le(p, 4512, 1836675885) + w22_impact_ef1a98_wr_u32_le(p, 4516, 762081122) + w22_impact_ef1a98_wr_u32_le(p, 4520, 1919906931) + w22_impact_ef1a98_wr_u32_le(p, 4524, 101) + w22_impact_ef1a98_wr_u32_le(p, 4528, 795112563) + w22_impact_ef1a98_wr_u32_le(p, 4532, 0) + w22_impact_ef1a98_wr_u32_le(p, 4536, 1819242356) + w22_impact_ef1a98_wr_u32_le(p, 4540, 12147);
effect(mmap)
/// Ip w 71 (p) -> int.
fn ip_w_71(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 4544, 1936748641) + w22_impact_ef1a98_wr_u32_le(p, 4548, 1920299055) + w22_impact_ef1a98_wr_u32_le(p, 4552, 1936141669) + w22_impact_ef1a98_wr_u32_le(p, 4556, 47) + w22_impact_ef1a98_wr_u32_le(p, 4560, 1769104243) + w22_impact_ef1a98_wr_u32_le(p, 4564, 796095600) + w22_impact_ef1a98_wr_u32_le(p, 4568, 29543) + w22_impact_ef1a98_wr_u32_le(p, 4572, 1882092391) + w22_impact_ef1a98_wr_u32_le(p, 4576, 1701474162) + w22_impact_ef1a98_wr_u32_le(p, 4580, 779318371) + w22_impact_ef1a98_wr_u32_le(p, 4584, 1852797802) + w22_impact_ef1a98_wr_u32_le(p, 4588, 108) + w22_impact_ef1a98_wr_u32_le(p, 4592, 1882155363) + w22_impact_ef1a98_wr_u32_le(p, 4596, 1718903148) + w22_impact_ef1a98_wr_u32_le(p, 4600, 762147439) + w22_impact_ef1a98_wr_u32_le(p, 4604, 1634754915);
effect(mmap)
/// Ip w 72 (p) -> int.
fn ip_w_72(p:int) -> int = w22_impact_ef1a98_wr_u32_le(p, 4608, 1768712546) + w22_impact_ef1a98_wr_u32_le(p, 4612, 1936025972) + w22_impact_ef1a98_wr_u32_le(p, 4616, 1869834798) + w22_impact_ef1a98_wr_u32_le(p, 4620, 110) + w22_impact_ef1a98_wr_u32_le(p, 4624, 577005858) + w22_impact_ef1a98_wr_u32_le(p, 4628, 8762);
effect(mmap)
effect(mmap)
/// Initialize pool g0 (p) -> int.
fn init_pool_g0(p:int) -> int =
  let _c0 = ip_w_0(p) in
  let _c1 = ip_w_1(p) in
  let _c2 = ip_w_2(p) in
  let _c3 = ip_w_3(p) in
  let _c4 = ip_w_4(p) in
  let _c5 = ip_w_5(p) in
  let _c6 = ip_w_6(p) in
  let _c7 = ip_w_7(p) in
  let _c8 = ip_w_8(p) in
  let _c9 = ip_w_9(p) in
  let _c10 = ip_w_10(p) in
  let _c11 = ip_w_11(p) in
  let _c12 = ip_w_12(p) in
  let _c13 = ip_w_13(p) in
  let _c14 = ip_w_14(p) in
  let _c15 = ip_w_15(p) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15) & 0;
effect(mmap)
/// Initialize pool g1 (p) -> int.
fn init_pool_g1(p:int) -> int =
  let _c0 = ip_w_16(p) in
  let _c1 = ip_w_17(p) in
  let _c2 = ip_w_18(p) in
  let _c3 = ip_w_19(p) in
  let _c4 = ip_w_20(p) in
  let _c5 = ip_w_21(p) in
  let _c6 = ip_w_22(p) in
  let _c7 = ip_w_23(p) in
  let _c8 = ip_w_24(p) in
  let _c9 = ip_w_25(p) in
  let _c10 = ip_w_26(p) in
  let _c11 = ip_w_27(p) in
  let _c12 = ip_w_28(p) in
  let _c13 = ip_w_29(p) in
  let _c14 = ip_w_30(p) in
  let _c15 = ip_w_31(p) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15) & 0;
effect(mmap)
/// Initialize pool g2 (p) -> int.
fn init_pool_g2(p:int) -> int =
  let _c0 = ip_w_32(p) in
  let _c1 = ip_w_33(p) in
  let _c2 = ip_w_34(p) in
  let _c3 = ip_w_35(p) in
  let _c4 = ip_w_36(p) in
  let _c5 = ip_w_37(p) in
  let _c6 = ip_w_38(p) in
  let _c7 = ip_w_39(p) in
  let _c8 = ip_w_40(p) in
  let _c9 = ip_w_41(p) in
  let _c10 = ip_w_42(p) in
  let _c11 = ip_w_43(p) in
  let _c12 = ip_w_44(p) in
  let _c13 = ip_w_45(p) in
  let _c14 = ip_w_46(p) in
  let _c15 = ip_w_47(p) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15) & 0;
effect(mmap)
/// Initialize pool g3 (p) -> int.
fn init_pool_g3(p:int) -> int =
  let _c0 = ip_w_48(p) in
  let _c1 = ip_w_49(p) in
  let _c2 = ip_w_50(p) in
  let _c3 = ip_w_51(p) in
  let _c4 = ip_w_52(p) in
  let _c5 = ip_w_53(p) in
  let _c6 = ip_w_54(p) in
  let _c7 = ip_w_55(p) in
  let _c8 = ip_w_56(p) in
  let _c9 = ip_w_57(p) in
  let _c10 = ip_w_58(p) in
  let _c11 = ip_w_59(p) in
  let _c12 = ip_w_60(p) in
  let _c13 = ip_w_61(p) in
  let _c14 = ip_w_62(p) in
  let _c15 = ip_w_63(p) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15) & 0;
effect(mmap)
/// Initialize pool g4 (p) -> int.
fn init_pool_g4(p:int) -> int =
  let _c0 = ip_w_64(p) in
  let _c1 = ip_w_65(p) in
  let _c2 = ip_w_66(p) in
  let _c3 = ip_w_67(p) in
  let _c4 = ip_w_68(p) in
  let _c5 = ip_w_69(p) in
  let _c6 = ip_w_70(p) in
  let _c7 = ip_w_71(p) in
  let _c8 = ip_w_72(p) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8) & 0;
effect(mmap)
/// W22 impact ef1a98 init pool (p) -> int.
fn w22_impact_ef1a98_init_pool(p:int) -> int =
  let _g0 = init_pool_g0(p) in
  let _g1 = init_pool_g1(p) in
  let _g2 = init_pool_g2(p) in
  let _g3 = init_pool_g3(p) in
  let _g4 = init_pool_g4(p) in
  (_g0 + _g1 + _g2 + _g3 + _g4) & 0;

effect(mmap)
/// W22 impact ef1a98 cstr len s (acc, i, p) -> int.
fn w22_impact_ef1a98_cstr_len_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 0 ? i : acc);


effect(mmap)
/// Cp b s (acc, i, dst) -> int.
fn cp_b_s(acc:int, i:int, dst:int) -> int =
  let _w = buf_set_byte(dst, i, buf_byte(acc, i)) in acc + (_w & 0);

effect(mmap)
/// Cp b (dst, src, n) -> int.
fn cp_b(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(cp_b_s, n, src, dst) & 0);

effect(mmap)
/// String eq s (acc, i, ctx) -> int.
fn str_eq_s(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 : acc == 2 ? 2 :
  let a = rd_u64_le(ctx, 0) in
  let b = rd_u64_le(ctx, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? 0 : (ca == 0 ? 2 : 1);

effect(mmap)
/// W22 impact ef1a98 str eq (st_tmp, a, b) -> int.
fn w22_impact_ef1a98_str_eq(st_tmp:int, a:int, b:int) -> int =
  let _0 = wr_u64_le(st_tmp, 0, a) in
  let _1 = wr_u64_le(st_tmp, 8, b) in
  let r = iterate(str_eq_s, 512, 1, st_tmp + ((_0 + _1) & 0)) in
  r == 2 ? 1 : 0;

effect(mmap)
/// Starts with s (acc, i, ctx) -> int.
fn starts_with_s(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 : acc == 2 ? 2 :
  let s = rd_u64_le(ctx, 0) in
  let p = rd_u64_le(ctx, 8) in
  let cp = buf_byte(p, i) in
  cp == 0 ? 2 : (buf_byte(s, i) == cp ? 1 : 0);

effect(mmap)
/// W22 impact ef1a98 starts with (st_tmp, s, p) -> int.
fn w22_impact_ef1a98_starts_with(st_tmp:int, s:int, p:int) -> int =
  let _0 = wr_u64_le(st_tmp, 0, s) in
  let _1 = wr_u64_le(st_tmp, 8, p) in
  let r = iterate(starts_with_s, 256, 1, st_tmp + ((_0 + _1) & 0)) in
  r == 2 ? 1 : 0;

effect(mmap)
/// W22 impact ef1a98 ends with gs (p, n) -> int.
fn w22_impact_ef1a98_ends_with_gs(p:int, n:int) -> int =
  (n >= 3 && buf_byte(p, n - 3) == 46 && buf_byte(p, n - 2) == 103 && buf_byte(p, n - 1) == 115) ? 1 : 0;

effect(mmap)
/// Find eq s (acc, i, ctx) -> int.
fn find_eq_s(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 :
  let hay = rd_u64_le(ctx, 0) in
  let ndl = rd_u64_le(ctx, 8) in
  let pos = rd_u64_le(ctx, 16) in
  buf_byte(hay, pos + i) == buf_byte(ndl, i) ? 1 : 0;

effect(mmap)
/// Find scan s (acc, i, ctx) -> int.
fn find_scan_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc :
  let hay = rd_u64_le(ctx, 0) in
  let ndl = rd_u64_le(ctx, 8) in
  let nlen = rd_u64_le(ctx, 24) in
  buf_byte(hay, i) != buf_byte(ndl, 0) ? acc :
  let _p = wr_u64_le(ctx, 16, i) in
  let ok = iterate(find_eq_s, nlen, 1, ctx + (_p & 0)) in
  ok == 1 ? i : acc;

effect(mmap)
/// W22 impact ef1a98 find sub (st_tmp, hay, hlen, ndl, nlen) -> int.
fn w22_impact_ef1a98_find_sub(st_tmp:int, hay:int, hlen:int, ndl:int, nlen:int) -> int =
  (nlen <= 0 || hlen < nlen) ? (0 - 1) :
  let lim = hlen - nlen + 1 in
  let _0 = wr_u64_le(st_tmp, 0, hay) in
  let _1 = wr_u64_le(st_tmp, 8, ndl) in
  let _2 = wr_u64_le(st_tmp, 24, nlen) in
  iterate(find_scan_s, lim, 0 - 1, st_tmp + ((_0 + _1 + _2) & 0));

effect(mmap)
/// Find sub cstr (st_tmp, hay, hlen, ndl) -> int.
fn find_sub_cstr(st_tmp:int, hay:int, hlen:int, ndl:int) -> int =
  w22_impact_ef1a98_find_sub(st_tmp, hay, hlen, ndl, bslice_cstr_len(ndl, 65536));

effect(mmap)
/// String lt s (acc, i, ctx) -> int.
fn str_lt_s(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let a = rd_u64_le(ctx, 0) in
  let b = rd_u64_le(ctx, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca < cb ? 2 : (ca > cb ? 1 : (ca == 0 ? 1 : 0));

effect(mmap)
/// String lt (st_tmp, a, b) -> int.
fn str_lt(st_tmp:int, a:int, b:int) -> int =
  let _0 = wr_u64_le(st_tmp, 0, a) in
  let _1 = wr_u64_le(st_tmp, 8, b) in
  iterate(str_lt_s, 256, 0, st_tmp + ((_0 + _1) & 0)) == 2 ? 1 : 0;

effect(mmap)
/// Ob c (b, ch) -> int.
fn ob_c(b:int, ch:int) -> int =
  let l = rd_u64_le(b, 7280) in
  l >= 1048500 ? 0 :
  let _w = buf_set_byte(b + 2883584, l, ch) in
  wr_u64_le(b + (_w & 0), 7280, l + 1);

effect(mmap)
/// Ob bytes (b, src, n) -> int.
fn ob_bytes(b:int, src:int, n:int) -> int =
  let l = rd_u64_le(b, 7280) in
  (n <= 0 || l + n >= 1048500) ? 0 :
  let _c = cp_b(b + 2883584 + l, src, n) in
  wr_u64_le(b + (_c & 0), 7280, l + n);

effect(mmap)
/// Ob s (b, src) -> int.
fn ob_s(b:int, src:int) -> int = ob_bytes(b, src, bslice_cstr_len(src, 65536));

effect(mmap)
/// Ob u64 digs (acc, i, ctx) -> int.
fn ob_u64_digs(acc:int, i:int, ctx:int) -> int =
  let v = rd_u64_le(ctx, 0) in
  let len = rd_u64_le(ctx, 8) in
  v == 0 ? acc :
  let d = v % 10 in
  let _w = buf_set_byte(ctx + 16, len, 48 + d) in
  let _v = wr_u64_le(ctx, 0, v / 10) in
  let _l = wr_u64_le(ctx, 8, len + 1) in
  acc + ((_w + _v + _l) & 0);

effect(mmap)
/// Ob u64 rev (acc, i, b) -> int.
fn ob_u64_rev(acc:int, i:int, b:int) -> int =
  let nb = b + 659456 in
  let len = rd_u64_le(nb, 8) in
  ob_c(b, buf_byte(nb + 16, len - 1 - i));

effect(mmap)
/// Ob u64 (b, val) -> int.
fn ob_u64(b:int, val:int) -> int =
  val == 0 ? ob_c(b, 48) :
  let nb = b + 659456 in
  let _0 = wr_u64_le(nb, 0, val) in
  let _1 = wr_u64_le(nb, 8, 0) in
  let _d = iterate(ob_u64_digs, 24, 0, nb + ((_0 + _1) & 0)) in
  let len = rd_u64_le(nb + (_d & 0), 8) in
  iterate(ob_u64_rev, len, 0, b) & 0;

effect(mmap)
/// Mb bytes (b, dst_base, len_slot, src, n) -> int.
fn mb_bytes(b:int, dst_base:int, len_slot:int, src:int, n:int) -> int =
  let l = rd_u64_le(b, len_slot) in
  (n <= 0 || l + n >= 1048500) ? 0 :
  let _c = cp_b(dst_base + l, src, n) in
  wr_u64_le(b + (_c & 0), len_slot, l + n);

effect(mmap)
/// W22 impact ef1a98 mb s (b, dst_base, len_slot, src) -> int.
fn w22_impact_ef1a98_mb_s(b:int, dst_base:int, len_slot:int, src:int) -> int =
  mb_bytes(b, dst_base, len_slot, src, bslice_cstr_len(src, 65536));

effect(mmap)
/// Mb u64 rev (acc, i, nb) -> int.
fn mb_u64_rev(acc:int, i:int, nb:int) -> int =
  let len = rd_u64_le(nb, 8) in
  let _w = buf_set_byte(acc, i, buf_byte(nb + 16, len - 1 - i)) in
  acc + (_w & 0);

effect(mmap)
/// Mb u64 (b, dst_base, len_slot, val) -> int.
fn mb_u64(b:int, dst_base:int, len_slot:int, val:int) -> int =
  val == 0 ?
    (let l = rd_u64_le(b, len_slot) in
     let _w = buf_set_byte(dst_base, l, 48) in
     wr_u64_le(b + (_w & 0), len_slot, l + 1)) :
    (let nb = b + 659456 in
     let _0 = wr_u64_le(nb, 0, val) in
     let _1 = wr_u64_le(nb, 8, 0) in
     let _d = iterate(ob_u64_digs, 24, 0, nb + ((_0 + _1) & 0)) in
     let nlen = rd_u64_le(nb + (_d & 0), 8) in
     let l0 = rd_u64_le(b, len_slot) in
     let _c = iterate(mb_u64_rev, nlen, dst_base + l0, nb) in
     wr_u64_le(b + (_c & 0), len_slot, l0 + nlen));

effect(write, mmap)
/// Write out (fd, ptr, len) -> int.
fn write_out(fd:int, ptr:int, len:int) -> int =
  len <= 0 ? 0 : sys_write(fd, ptr, len);

effect(write, exit_group, mmap)
/// Die json (b, code, msg_off) -> int.
fn die_json(b:int, code:int, msg_off:int) -> int =
  let pool = b + 8192 in
  let msg = pool + msg_off in
  let _w = write_out(2, msg, bslice_cstr_len(msg, 65536)) in
  sys_exit(code + (_w & 0));

effect(mmap)
/// W22 impact ef1a98 join path (dst, a, b) -> int.
fn w22_impact_ef1a98_join_path(dst:int, a:int, b:int) -> int =
  let la0 = bslice_cstr_len(a, 65536) in
  let la = (la0 > 1 && buf_byte(a, la0 - 1) == 47) ? la0 - 1 : la0 in
  let lb = bslice_cstr_len(b, 65536) in
  let ns = (la == 1 && buf_byte(a, 0) == 47) ? 0 : 1 in
  (la + ns + lb + 1 > 510) ? (0 - 1) :
  let _0 = cp_b(dst, a, la) in
  let _1 = ns == 1 ? buf_set_byte(dst, la, 47) : 0 in
  let _2 = cp_b(dst + la + ns, b, lb) in
  let _3 = buf_set_byte(dst + la + ns + lb, 0, 0) in
  (_0 + _1 + _2 + _3) >= 0 ? (la + ns + lb) : (0 - 1);

effect(openat, close, mmap)
/// W22 impact ef1a98 path exists (b, path) -> int.
fn w22_impact_ef1a98_path_exists(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 1 + (_c & 0)) : 0;

effect(openat, read, close, mmap)
/// Read file loop s (acc, i, ctx) -> int.
fn read_file_loop_s(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let fd = rd_u64_le(ctx, 0) in
  let dst = rd_u64_le(ctx, 8) in
  let got = rd_u64_le(ctx, 16) in
  let max_sz = rd_u64_le(ctx, 24) in
  let rem = max_sz - got in
  rem <= 0 ? 1 :
  let n = sys_read(fd, dst + got, rem < 65536 ? rem : 65536) in
  n <= 0 ? 1 :
  let _w = wr_u64_le(ctx, 16, got + n) in
  0 + (_w & 0);

effect(openat, read, close, mmap)
/// Read file full (b, path, dst, max_sz) -> int.
fn read_file_full(b:int, path:int, dst:int, max_sz:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let ctx = b + 659456 + 128 in
  let _0 = wr_u64_le(ctx, 0, fd) in
  let _1 = wr_u64_le(ctx, 8, dst) in
  let _2 = wr_u64_le(ctx, 16, 0) in
  let _3 = wr_u64_le(ctx, 24, max_sz) in
  let _l = iterate(read_file_loop_s, 64, 0, ctx + ((_0 + _1 + _2 + _3) & 0)) in
  let _c = sys_close(fd + (_l & 0)) in
  let got = rd_u64_le(ctx, 16) in
  let _z = buf_set_byte(dst, got, 0) in
  got + ((_c + _z) & 0);

effect(openat, read, write, close, mmap, proc)
/// Run capture (b, exe, argv, out_dst, max_sz) -> int.
fn run_capture(b:int, exe:int, argv:int, out_dst:int, max_sz:int) -> int =
  let pfd = b + 659456 + 256 in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let pr = rd_u32_le(pfd, 0) in
  let pw = rd_u32_le(pfd, 4) in
  let pid = sys_fork() in
  pid == 0 ?
    (let _d1 = sys_dup2(pw, 1) in
     let _c0 = sys_close(pr + (_d1 & 0)) in
     let _c1 = sys_close(pw + (_c0 & 0)) in
     let envp = b + 659456 + 320 in
     let _e = wr_u64_le(envp, 0, 0) in
     let _ex = sys_execve(exe, argv, envp + (_e & 0) + (_c1 & 0)) in
     let _q = sys_exit(127 + (_ex & 0)) in 127 + (_q & 0)) :
  pid < 0 ? (let _c0 = sys_close(pr) in let _c1 = sys_close(pw) in 0 - 1 + ((_c0 + _c1) & 0)) :
    (let _cw = sys_close(pw) in
     let got = sys_read(pr, out_dst, max_sz - 1) in
     let ngot = got < 0 ? 0 : got in
     let _z = buf_set_byte(out_dst, ngot, 0) in
     let _cr = sys_close(pr + (_cw & 0) + (_z & 0)) in
     let wst = b + 659456 + 288 in
     let _w4 = sys_wait4(pid + (_cr & 0), wst, 0, 0) in
     let st = rd_u32_le(wst, 0) in
     let rc = (st >> 8) & 255 in
     let _s = wr_u64_le(b, 7544, rc) in
     ngot + ((_w4 + _s) & 0));

effect(proc, mmap)
/// Run exec rc (b, exe, argv) -> int.
fn run_exec_rc(b:int, exe:int, argv:int) -> int =
  let pid = sys_fork() in
  pid == 0 ?
    (let envp = b + 659456 + 320 in
     let _e = wr_u64_le(envp, 0, 0) in
     let _ex = sys_execve(exe, argv, envp + (_e & 0)) in
     let _q = sys_exit(127 + (_ex & 0)) in 127 + (_q & 0)) :
  pid < 0 ? 1 :
    (let wst = b + 659456 + 288 in
     let _w4 = sys_wait4(pid, wst, 0, 0) in
     let st = rd_u32_le(wst, 0) in
     ((st >> 8) & 255) + (_w4 & 0));

effect(mmap)
/// W22 impact ef1a98 is skip dir (b, name) -> int.
fn w22_impact_ef1a98_is_skip_dir(b:int, name:int) -> int =
  let pool = b + 8192 in
  let st = b + 659456 + 384 in
  w22_impact_ef1a98_str_eq(st, name, (pool + 424)) == 1 ? 1 :
  w22_impact_ef1a98_str_eq(st, name, (pool + 428)) == 1 ? 1 :
  w22_impact_ef1a98_str_eq(st, name, (pool + 356)) == 1 ? 1 :
  w22_impact_ef1a98_str_eq(st, name, (pool + 364)) == 1 ? 1 :
  w22_impact_ef1a98_str_eq(st, name, (pool + 376)) == 1 ? 1 :
  w22_impact_ef1a98_str_eq(st, name, (pool + 388)) == 1 ? 1 :
  w22_impact_ef1a98_str_eq(st, name, (pool + 404)) == 1 ? 1 :
  w22_impact_ef1a98_str_eq(st, name, (pool + 412)) == 1 ? 1 :
  w22_impact_ef1a98_str_eq(st, name, (pool + 420)) == 1 ? 1 : 0;

effect(mmap)
/// Push dir (b, path) -> int.
fn push_dir(b:int, path:int) -> int =
  let top = rd_u64_le(b, 7304) in
  top >= 255 ? 0 :
  let dst = b + 65536 + top * 256 in
  let ln = bslice_cstr_len(path, 65536) in
  let _c = cp_b(dst, path, ln) in
  let _z = buf_set_byte(dst, ln, 0) in
  wr_u64_le(b + ((_c + _z) & 0), 7304, top + 1);

effect(mmap)
/// Push file (b, path) -> int.
fn push_file(b:int, path:int) -> int =
  let n = rd_u64_le(b, 7240) in
  n >= 2047 ? 0 :
  let ln = bslice_cstr_len(path, 65536) in
  let dst = b + 131072 + n * 256 in
  let _c = cp_b(dst, path, ln) in
  let _z = buf_set_byte(dst, ln, 0) in
  wr_u64_le(b + ((_c + _z) & 0), 7240, n + 1);

effect(openat, close, mmap, fstat)
/// Handle entry (b, dir_path, name, dtype) -> int.
fn handle_entry(b:int, dir_path:int, name:int, dtype:int) -> int =
  w22_impact_ef1a98_is_skip_dir(b, name) == 1 ? 0 :
  let jp = b + 5632 in
  let _j = w22_impact_ef1a98_join_path(jp, dir_path, name) in
  let is_dir = dtype == 4 ? 1 :
    (dtype == 0 ?
      (let fd = sys_openat(0 - 100, jp, 655360, 0) in
       fd < 0 ? 0 :
       let fs = sys_fstat(fd, b + 4096) in
       let mode = fs == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
       let _cl = sys_close(fd) in
       ((mode / 4096) % 16 == 4 ? 1 : 0) + (_cl & 0)) : 0) in
  is_dir == 1 ? push_dir(b, jp) :
  (w22_impact_ef1a98_ends_with_gs(name, bslice_cstr_len(name, 65536)) == 1 ? push_file(b, jp) : 0);

effect(openat, close, mmap)
/// Process dents s (acc, i, b) -> int.
fn process_dents_s(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let pos = rd_u64_le(b, 7320) in
  let tot = rd_u64_le(b, 7312) in
  pos >= tot ? 1 :
  let db = b + 24576 in
  let reclen = rd_u16_le(db, pos + 16) in
  let dtype = buf_byte(db, pos + 18) in
  let name = db + pos + 19 in
  let _h = handle_entry(b, b + 5120, name, dtype) in
  let _p = wr_u64_le(b + (_h & 0), 7320, pos + reclen) in
  0 + (_p & 0);

effect(openat, close, mmap, fs_dir)
/// Read dir loop s (acc, i, b) -> int.
fn read_dir_loop_s(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let fd = rd_u64_le(b, 7328) in
  let nr = sys_getdents64(fd, b + 24576, 16384) in
  nr <= 0 ? 1 :
  let _0 = wr_u64_le(b, 7312, nr) in
  let _1 = wr_u64_le(b, 7320, 0) in
  let _p = iterate(process_dents_s, 1024, 0, b + ((_0 + _1) & 0)) in
  0 + (_p & 0);

effect(openat, close, mmap)
/// Walk pop s (acc, i, b) -> int.
fn walk_pop_s(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let top = rd_u64_le(b, 7304) in
  top <= 0 ? 1 :
  let ntop = top - 1 in
  let _wt = wr_u64_le(b, 7304, ntop) in
  let sp = b + 65536 + ntop * 256 in
  let ln = bslice_cstr_len(sp, 65536) in
  let _c = cp_b(b + 5120, sp, ln) in
  let _z = buf_set_byte(b + 5120, ln, 0) in
  let fd = sys_openat(0 - 100, b + 5120, 589824, 0) in
  fd < 0 ? 0 :
  let _wf = wr_u64_le(b + ((_wt + _c + _z) & 0), 7328, fd) in
  let _r = iterate(read_dir_loop_s, 64, 0, b + (_wf & 0)) in
  let _cl = sys_close(fd + (_r & 0)) in
  0 + (_cl & 0);

effect(mmap)
/// Swap files (b, ia, ib) -> int.
fn swap_files(b:int, ia:int, ib:int) -> int =
  let pa = b + 131072 + ia * 256 in
  let pb = b + 131072 + ib * 256 in
  let tm = b + 655360 in
  let _0 = cp_b(tm, pa, 256) in
  let _1 = cp_b(pa, pb, 256) in
  let _2 = cp_b(pb, tm, 256) in
  (_0 + _1 + _2) & 0;

effect(mmap)
/// Sort inner s (acc, j_off, b) -> int.
fn sort_inner_s(acc:int, j_off:int, b:int) -> int =
  let i = rd_u64_le(b, 7568) in
  let j = i + 1 + j_off in
  let n = rd_u64_le(b, 7240) in
  j >= n ? acc :
  let pa = b + 131072 + i * 256 in
  let pb = b + 131072 + j * 256 in
  let st = b + 659456 + 384 in
  str_lt(st, pb, pa) == 1 ? swap_files(b, i, j) : acc;

effect(mmap)
/// Sort outer s (acc, i, b) -> int.
fn sort_outer_s(acc:int, i:int, b:int) -> int =
  let n = rd_u64_le(b, 7240) in
  i + 1 >= n ? acc :
  let _wi = wr_u64_le(b, 7568, i) in
  iterate(sort_inner_s, n - i - 1, acc + (_wi & 0), b);

effect(openat, close, mmap, fstat)
/// Stat one s (acc, i, b) -> int.
fn stat_one_s(acc:int, i:int, b:int) -> int =
  let p = b + 131072 + i * 256 in
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? acc :
  let fs = sys_fstat(fd, b + 4096) in
  let _cl = sys_close(fd) in
  fs != 0 ? acc :
  let sz = rd_u64_le(b, 4096 + 48) in
  let ms = rd_u64_le(b, 4096 + 88) in
  let mn = rd_u64_le(b, 4096 + 96) in
  let mb = b + 4980736 in
  let _0 = mb_bytes(b, mb, 7480, p, bslice_cstr_len(p, 65536)) in
  let _1 = mb_u64(b, mb, 7480, sz) in
  let _2 = mb_u64(b, mb, 7480, ms) in
  let _3 = mb_u64(b, mb, 7480, mn) in
  acc + ((_cl + _0 + _1 + _2 + _3) & 0);

effect(openat, close, mmap)
/// Push corpus arg s (acc, i, b) -> int.
fn push_corpus_arg_s(acc:int, i:int, b:int) -> int =
  let ptr = rd_u64_le(b + 40960, i * 8) in
  w22_impact_ef1a98_path_exists(b, ptr) == 0 ? die_json(b, 2, 1404) :
  w22_impact_ef1a98_ends_with_gs(ptr, bslice_cstr_len(ptr, 65536)) == 1 ? push_file(b, ptr) : push_dir(b, ptr);

effect(openat, close, mmap)
/// Collect corpus (b) -> int.
fn collect_corpus(b:int) -> int =
  let pool = b + 8192 in
  let nc = rd_u64_le(b, 7216) in
  let _init = nc == 0 ?
    (let _0 = push_dir(b, (pool + 288)) in
     let _1 = push_dir(b, (pool + 292)) in
     let _2 = push_dir(b, (pool + 316)) in
     let _3 = push_dir(b, (pool + 344)) in
     (_0 + _1 + _2 + _3) & 0) :
    (iterate(push_corpus_arg_s, nc, 0, b) & 0) in
  let _w = iterate(walk_pop_s, 1024, 0, b + (_init & 0)) in
  let n = rd_u64_le(b, 7240) in
  let _s = iterate(sort_outer_s, n, 0, b + (_w & 0)) in
  let _l0 = wr_u64_le(b, 7480, 0) in
  let _st = iterate(stat_one_s, n, 0, b + ((_s + _l0) & 0)) in
  let mlen = rd_u64_le(b, 7480) in
  let _si = s256_init(b + (_st & 0)) in
  let _su = sha256_feed_fast(b + (_si & 0), b + 4980736, mlen) in
  let _sf = s256_final_hex(b + (_su & 0)) in
  let _cp = cp_b(b + 4352, b + 240 + (_sf & 0), 64) in
  let _z = buf_set_byte(b + 4352, 64, 0) in
  (_cp + _z) & 0;

effect(mmap)

/// Check whether ident c (c) -> int.
fn is_ident_c(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

effect(mmap)
/// Scan ident len s (acc, i, ctx) -> int.
fn scan_ident_len_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc :
  let buf = rd_u64_le(ctx, 0) in
  let p = rd_u64_le(ctx, 8) + i in
  let endp = rd_u64_le(ctx, 16) in
  p >= endp ? i : (is_ident_c(buf_byte(buf, p)) == 1 ? acc : i);

effect(mmap)
/// W22 impact ef1a98 find nl s (acc, i, ctx) -> int.
fn w22_impact_ef1a98_find_nl_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc :
  let buf = rd_u64_le(ctx, 0) in
  let p = rd_u64_le(ctx, 8) + i in
  let endp = rd_u64_le(ctx, 16) in
  p >= endp ? p : (buf_byte(buf, p) == 10 ? p : acc);

effect(mmap)
/// Count commas s (acc, i, ctx) -> int.
fn count_commas_s(acc:int, i:int, ctx:int) -> int =
  let buf = rd_u64_le(ctx, 0) in
  let p = rd_u64_le(ctx, 8) + i in
  let endp = rd_u64_le(ctx, 16) in
  p >= endp ? acc :
  let c = buf_byte(buf, p) in
  c == 41 ? acc : (c == 44 ? acc + 1 : acc);

effect(mmap)
/// Find eq s check (b, a, c, n) -> int.
fn find_eq_s_check(b:int, a:int, c:int, n:int) -> int =
  let ctx = b + 659456 + 640 in
  let _0 = wr_u64_le(ctx, 0, a) in
  let _1 = wr_u64_le(ctx, 8, c) in
  let _2 = wr_u64_le(ctx, 16, 0) in
  iterate(find_eq_s, n, 1, ctx + ((_0 + _1 + _2) & 0));

effect(mmap)
/// Record def (b, fbuf, ns, endp, lineno) -> int.
fn record_def(b:int, fbuf:int, ns:int, endp:int, lineno:int) -> int =
  let _dc = wr_u64_le(b, 7256, rd_u64_le(b, 7256) + 1) in
  let _sc = wr_u64_le(b, 7248, rd_u64_le(b, 7248) + 1) in
  let sym = rd_u64_le(b, 7408) in
  sym == 0 ? (_dc + _sc) & 0 :
  let sl = bslice_cstr_len(sym, 65536) in
  let nlen_ctx = b + 659456 + 512 in
  let _0 = wr_u64_le(nlen_ctx, 0, fbuf) in
  let _1 = wr_u64_le(nlen_ctx, 8, ns) in
  let _2 = wr_u64_le(nlen_ctx, 16, endp) in
  let nlen = iterate(scan_ident_len_s, 128, 0 - 1, nlen_ctx + ((_0 + _1 + _2) & 0)) in
  nlen != sl ? (_dc + _sc) & 0 :
  let eq_ok = find_eq_s_check(b, fbuf + ns, sym, sl) in
  eq_ok == 0 ? (_dc + _sc) & 0 :
  let _mf = wr_u64_le(b, 7352, 1) in
  let _ml = wr_u64_le(b, 7336, lineno) in
  let _fi = rd_u64_le(b, 7360) in
  let _cp = cp_b(b + 6029312, b + 131072 + _fi * 256, 256) in
  let ar = (ns + nlen < endp && buf_byte(fbuf, ns + nlen) == 40) ?
    (buf_byte(fbuf, ns + nlen + 1) == 41 ? 0 :
     let actx = b + 659456 + 576 in
     let _a0 = wr_u64_le(actx, 0, fbuf) in
     let _a1 = wr_u64_le(actx, 8, ns + nlen + 1) in
     let _a2 = wr_u64_le(actx, 16, endp) in
     1 + iterate(count_commas_s, 128, 0, actx + ((_a0 + _a1 + _a2) & 0))) : 0 in
  let _ma = wr_u64_le(b, 7344, ar) in
  (_dc + _sc + _mf + _ml + _cp + _ma) & 0;

effect(mmap)
/// Scan line s (acc, i, b) -> int.
fn scan_line_s(acc:int, i:int, b:int) -> int =
  let fbuf = b + 786432 in
  let fsz = rd_u64_le(b, 7472) in
  let pos0 = rd_u64_le(b, 7480) in
  pos0 >= fsz ? 1 :
  let lineno = rd_u64_le(b, 7464) + 1 in
  let _wl = wr_u64_le(b, 7464, lineno) in
  let ctx = b + 659456 + 448 in
  let _c0 = wr_u64_le(ctx, 0, fbuf) in
  let _c1 = wr_u64_le(ctx, 8, pos0) in
  let _c2 = wr_u64_le(ctx, 16, fsz) in
  let eol = iterate(w22_impact_ef1a98_find_nl_s, 1024, 0 - 1, ctx + ((_c0 + _c1 + _c2) & 0)) in
  let endp = eol < 0 ? fsz : eol in
  let npos = eol < 0 ? fsz : eol + 1 in
  let _wp = wr_u64_le(b, 7480, npos) in
  let p1 = pos0 + (buf_byte(fbuf, pos0) == 32 ? 1 : 0) in
  let p2 = p1 + (buf_byte(fbuf, p1) == 32 ? 1 : 0) in
  let is_fn = (p2 + 3 < endp && buf_byte(fbuf, p2) == 102 && buf_byte(fbuf, p2 + 1) == 110 && buf_byte(fbuf, p2 + 2) == 32) ? 1 : 0 in
  let _df = is_fn == 1 ? record_def(b, fbuf, p2 + 3, endp, lineno) : 0 in
  let is_imp = (p2 + 7 < endp && buf_byte(fbuf, p2) == 105 && buf_byte(fbuf, p2 + 1) == 109 && buf_byte(fbuf, p2 + 2) == 112 && buf_byte(fbuf, p2 + 3) == 111 && buf_byte(fbuf, p2 + 4) == 114 && buf_byte(fbuf, p2 + 5) == 116 && buf_byte(fbuf, p2 + 6) == 32) ? 1 : 0 in
  let _di = is_imp == 1 ? wr_u64_le(b, 7264, rd_u64_le(b, 7264) + 1) : 0 in
  acc + ((_wl + _wp + _df + _di) & 0);

effect(openat, read, close, mmap)
/// Scan file s (acc, i, b) -> int.
fn scan_file_s(acc:int, i:int, b:int) -> int =
  let p = b + 131072 + i * 256 in
  let sz = read_file_full(b, p, b + 786432, 1048500) in
  sz <= 0 ? acc :
  let _0 = wr_u64_le(b, 7472, sz) in
  let _1 = wr_u64_le(b, 7480, 0) in
  let _2 = wr_u64_le(b, 7464, 0) in
  let _3 = wr_u64_le(b, 7360, i) in
  let _l = iterate(scan_line_s, 20000, 0, b + ((_0 + _1 + _2 + _3) & 0)) in
  acc + (_l & 0);

effect(openat, read, close, mmap)
/// Build graph live (b) -> int.
fn build_graph_live(b:int) -> int =
  let _0 = wr_u64_le(b, 7248, 0) in
  let _1 = wr_u64_le(b, 7256, 0) in
  let _2 = wr_u64_le(b, 7264, 0) in
  let _3 = wr_u64_le(b, 7272, 0) in
  let _4 = wr_u64_le(b, 7352, 0) in
  let n = rd_u64_le(b, 7240) in
  let _sc = iterate(scan_file_s, n, 0, b + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  let dc = rd_u64_le(b, 7256) in
  let _se = wr_u64_le(b, 7272, dc) in
  let ig = b + 3932160 in
  let _gl0 = wr_u64_le(b, 7480, 0) in
  let pool = b + 8192 in
  let _g1 = w22_impact_ef1a98_mb_s(b, ig, 7480, (pool + 2320)) in
  let _g2 = mb_u64(b, ig, 7480, dc) in
  let _g3 = w22_impact_ef1a98_mb_s(b, ig, 7480, (pool + 2340)) in
  let _g4 = mb_u64(b, ig, 7480, n) in
  let _g5 = w22_impact_ef1a98_mb_s(b, ig, 7480, (pool + 2356)) in
  let _g6 = mb_u64(b, ig, 7480, rd_u64_le(b, 7264)) in
  let _g7 = w22_impact_ef1a98_mb_s(b, ig, 7480, (pool + 2392)) in
  let _g8 = mb_u64(b, ig, 7480, dc) in
  let _g9 = w22_impact_ef1a98_mb_s(b, ig, 7480, (pool + 2412)) in
  let _g10 = mb_u64(b, ig, 7480, rd_u64_le(b, 7248)) in
  let _g11 = mb_bytes(b, ig, 7480, b + 4352, 64) in
  let hlen = rd_u64_le(b, 7480) in
  let _si = s256_init(b + (_sc & 0) + (_se & 0) + (_gl0 & 0) + ((_g1+_g2+_g3+_g4+_g5+_g6+_g7+_g8+_g9+_g10+_g11) & 0)) in
  let _su = sha256_feed_fast(b + (_si & 0), ig, hlen) in
  let _sf = s256_final_hex(b + (_su & 0)) in
  let _cp = cp_b(b + 4608, b + 240 + (_sf & 0), 64) in
  let _z = buf_set_byte(b + 4608, 64, 0) in
  (_cp + _z) & 0;

effect(mmap)
/// Find balanced obj s (acc, i, ctx) -> int.
fn find_balanced_obj_s(acc:int, i:int, ctx:int) -> int =
  (acc >> 40) != 0 ? acc :
  let buf = rd_u64_le(ctx, 0) in
  let start = rd_u64_le(ctx, 8) in
  let c = buf_byte(buf, start + i) in
  c == 123 ? acc + 1 :
  c == 125 ? (acc == 1 ? ((1 << 40) | (i + 1)) : acc - 1) : acc;

effect(mmap)
/// Parse u64 s (acc, i, ctx) -> int.
fn parse_u64_s(acc:int, i:int, ctx:int) -> int =
  (acc >> 56) != 0 ? acc :
  let p = rd_u64_le(ctx, 0) + i in
  let c = buf_byte(p, 0) in
  (c >= 48 && c <= 57) ? ((acc * 10) + (c - 48)) : ((1 << 56) | acc);

effect(mmap)
/// Parse u64 at (b, p) -> int.
fn parse_u64_at(b:int, p:int) -> int =
  let ctx = b + 659456 + 704 in
  let _0 = wr_u64_le(ctx, 0, p) in
  let r = iterate(parse_u64_s, 20, 0, ctx + (_0 & 0)) in
  r & 72057594037927935;

effect(openat, read, close, mmap)
/// Try read cache (b, cpath) -> int.
fn try_read_cache(b:int, cpath:int) -> int =
  let fd = sys_openat(0 - 100, cpath, 655360, 0) in
  fd < 0 ? 0 :
  let _cl0 = sys_close(fd) in
  let cbuf = b + 1835008 in
  let clen = read_file_full(b, cpath, cbuf, 1048500) in
  clen <= 10 ? die_json(b, 4, 1144) :
  let pool = b + 8192 in
  let st = b + 659456 + 384 in
  find_sub_cstr(st, cbuf, clen, (pool + 956)) < 0 ? die_json(b, 4, 1144) :
  let sd_pos = find_sub_cstr(st, cbuf, clen, (pool + 988)) in
  sd_pos < 0 ? die_json(b, 4, 1144) :
  let gh_pos = find_sub_cstr(st, cbuf, clen, (pool + 1004)) in
  gh_pos < 0 ? die_json(b, 4, 1144) :
  let ps_pos = find_sub_cstr(st, cbuf, clen, (pool + 1020)) in
  ps_pos < 0 ? die_json(b, 4, 1144) :
  let gr_pos = find_sub_cstr(st, cbuf, clen, (pool + 1040)) in
  gr_pos < 0 ? die_json(b, 4, 1144) :
  let obj_start = gr_pos + 8 in
  let bctx = b + 659456 + 768 in
  let _b0 = wr_u64_le(bctx, 0, cbuf) in
  let _b1 = wr_u64_le(bctx, 8, obj_start) in
  let br = iterate(find_balanced_obj_s, clen - obj_start, 0, bctx + ((_b0 + _b1) & 0)) in
  (br >> 40) == 0 ? die_json(b, 4, 1144) :
  let obj_len = br & 1099511627775 in
  let _si = s256_init(b) in
  let _su = sha256_feed_fast(b + (_si & 0), cbuf + obj_start, obj_len) in
  let _sf = s256_final_hex(b + (_su & 0)) in
  let ps_val = cbuf + ps_pos + 18 in
  find_eq_s_check(b + (_sf & 0), b + 240, ps_val, 64) == 0 ? die_json(b, 4, 1144) :
  let sd_val = cbuf + sd_pos + 15 in
  find_eq_s_check(b, b + 4352, sd_val, 64) == 0 ? 2 :
  let gh_val = cbuf + gh_pos + 14 in
  let _cp = cp_b(b + 4608, gh_val, 64) in
  let _gz = buf_set_byte(b + 4608, 64, 0) in
  let fcp = find_sub_cstr(st, cbuf + obj_start, obj_len, (pool + 1052)) in
  let scp = find_sub_cstr(st, cbuf + obj_start, obj_len, (pool + 1068)) in
  let dcp = find_sub_cstr(st, cbuf + obj_start, obj_len, (pool + 1084)) in
  let fep = find_sub_cstr(st, cbuf + obj_start, obj_len, (pool + 1104)) in
  let sep = find_sub_cstr(st, cbuf + obj_start, obj_len, (pool + 1124)) in
  (fcp < 0 || scp < 0 || dcp < 0 || fep < 0 || sep < 0) ? die_json(b, 4, 1144) :
  let _0 = wr_u64_le(b, 7240, parse_u64_at(b, cbuf + obj_start + fcp + 13)) in
  let _1 = wr_u64_le(b, 7248, parse_u64_at(b, cbuf + obj_start + scp + 15)) in
  let _2 = wr_u64_le(b, 7256, parse_u64_at(b, cbuf + obj_start + dcp + 19)) in
  let _3 = wr_u64_le(b, 7264, parse_u64_at(b, cbuf + obj_start + fep + 18)) in
  let _4 = wr_u64_le(b, 7272, parse_u64_at(b, cbuf + obj_start + sep + 17)) in
  1 + ((_cl0 + _cp + _gz + _0 + _1 + _2 + _3 + _4) & 0);

effect(openat, write, close, mmap, fs_rw)
/// Write cache file (b, cdir, cpath) -> int.
fn write_cache_file(b:int, cdir:int, cpath:int) -> int =
  let _mk = sys_mkdir(cdir, 493) in
  let pool = b + 8192 in
  let ig = b + 3932160 in
  let _l0 = wr_u64_le(b, 7480, 0) in
  let _0 = w22_impact_ef1a98_mb_s(b, ig, 7480, (pool + 2320)) in
  let _1 = mb_u64(b, ig, 7480, rd_u64_le(b, 7256)) in
  let _2 = w22_impact_ef1a98_mb_s(b, ig, 7480, (pool + 2340)) in
  let _3 = mb_u64(b, ig, 7480, rd_u64_le(b, 7240)) in
  let _4 = w22_impact_ef1a98_mb_s(b, ig, 7480, (pool + 2356)) in
  let _5 = mb_u64(b, ig, 7480, rd_u64_le(b, 7264)) in
  let _6 = w22_impact_ef1a98_mb_s(b, ig, 7480, (pool + 2376)) in
  let _7 = mb_bytes(b, ig, 7480, b + 4608, 64) in
  let _8 = w22_impact_ef1a98_mb_s(b, ig, 7480, (pool + 2392)) in
  let _9 = mb_u64(b, ig, 7480, rd_u64_le(b, 7272)) in
  let _10 = w22_impact_ef1a98_mb_s(b, ig, 7480, (pool + 2412)) in
  let _11 = mb_u64(b, ig, 7480, rd_u64_le(b, 7248)) in
  let iglen = rd_u64_le(b, 7480) in
  let cbuf = b + 1835008 in
  let _cb0 = buf_set_byte(cbuf, 0, 123) in
  let _cb1 = cp_b(cbuf + 1, ig, iglen) in
  let _cb2 = buf_set_byte(cbuf, 1 + iglen, 125) in
  let full_ig_len = iglen + 2 in
  let _si = s256_init(b + ((_cb0 + _cb1 + _cb2) & 0)) in
  let _su = sha256_feed_fast(b + (_si & 0), cbuf, full_ig_len) in
  let _sf = s256_final_hex(b + (_su & 0)) in
  let _hp = cp_b(b + 4864, b + 240 + (_sf & 0), 64) in
  let saved_ol = rd_u64_le(b, 7280) in
  let _ol0 = wr_u64_le(b, 7280, 0) in
  let _w0 = ob_s(b, (pool + 2212)) in
  let _w1 = ob_bytes(b, ig, iglen) in
  let _w2 = ob_s(b, (pool + 2224)) in
  let _w3 = ob_bytes(b, b + 4608, 64) in
  let _w4 = ob_s(b, (pool + 2244)) in
  let _w5 = ob_bytes(b, b + 4864, 64) in
  let _w6 = ob_s(b, (pool + 2268)) in
  let _w7 = ob_bytes(b, b + 4352, 64) in
  let _w8 = ob_s(b, (pool + 2316)) in
  let wlen = rd_u64_le(b, 7280) in
  let fd = sys_openat(0 - 100, cpath, 131649, 420) in
  let _wr = fd >= 0 ? sys_write(fd, b + 2883584, wlen) : 0 in
  let _cl = fd >= 0 ? sys_close(fd + (_wr & 0)) : 0 in
  let _rs = wr_u64_le(b, 7280, saved_ol) in
  (_mk + _l0 + _0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11 + _hp + _ol0 + _w0+_w1+_w2+_w3+_w4+_w5+_w6+_w7+_w8 + _cl + _rs) & 0;

effect(openat, read, write, close, mmap)
/// Load or build graph (b) -> int.
fn load_or_build_graph(b:int) -> int =
  let pool = b + 8192 in
  let sp = rd_u64_le(b, 7400) in
  let _sc = (sp != 0 && w22_impact_ef1a98_path_exists(b, sp) == 0) ? die_json(b, 2, 1316) : 0 in
  let _cc = collect_corpus(b + (_sc & 0)) in
  let no_c = rd_u64_le(b, 7184) in
  no_c == 1 ?
    (let _bg = build_graph_live(b + (_cc & 0)) in
     wr_u64_le(b + (_bg & 0), 7288, 0)) :
  let cdir0 = rd_u64_le(b, 7392) in
  let cdir = cdir0 != 0 ? cdir0 : (pool + 248) in
  let cpath = b + 6144 in
  let _jp = w22_impact_ef1a98_join_path(cpath, cdir, (pool + 272)) in
  let cres = try_read_cache(b + ((_cc + _jp) & 0), cpath) in
  cres == 1 ?
    (let _st = wr_u64_le(b, 7288, 1) in
     let sym = rd_u64_le(b, 7408) in
     sym != 0 ? (let _sl = build_graph_live(b + (_st & 0)) in wr_u64_le(b + (_sl & 0), 7288, 1)) : _st) :
    (let _bg = build_graph_live(b) in
     let _wc = write_cache_file(b + (_bg & 0), cdir, cpath) in
     wr_u64_le(b + (_wc & 0), 7288, 2));

effect(mmap)
/// Cache status ptr (b) -> int.
fn cache_status_ptr(b:int) -> int =
  let pool = b + 8192 in
  let cs = rd_u64_le(b, 7288) in
  cs == 1 ? (pool + 780) : (cs == 2 ? (pool + 784) : (pool + 792));

effect(openat, read, write, close, mmap)
/// Do graph (b) -> int.
fn do_graph(b:int) -> int =
  let pool = b + 8192 in
  let _lg = load_or_build_graph(b) in
  let _0 = ob_s(b + (_lg & 0), (pool + 2044)) in
  let _1 = ob_s(b, cache_status_ptr(b)) in
  let _2 = ob_s(b, (pool + 2064)) in
  let _3 = ob_u64(b, rd_u64_le(b, 7256)) in
  let _4 = ob_s(b, (pool + 2088)) in
  let _5 = ob_u64(b, rd_u64_le(b, 7240)) in
  let _6 = ob_s(b, (pool + 2104)) in
  let _7 = ob_u64(b, rd_u64_le(b, 7264)) in
  let _8 = ob_s(b, (pool + 2124)) in
  let _9 = ob_bytes(b, b + 4608, 64) in
  let _10 = ob_s(b, (pool + 2140)) in
  let _11 = ob_u64(b, rd_u64_le(b, 7272)) in
  let _12 = ob_s(b, (pool + 2172)) in
  let _13 = ob_u64(b, rd_u64_le(b, 7248)) in
  let _14 = ob_s(b, (pool + 2192)) in
  let _w = write_out(1, b + 2883584, rd_u64_le(b, 7280)) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_w) & 0;

effect(openat, read, write, close, mmap)
/// Do query (b) -> int.
fn do_query(b:int) -> int =
  let pool = b + 8192 in
  let sym = rd_u64_le(b, 7408) in
  sym == 0 ? die_json(b, 2, 1860) :
  let _lg = load_or_build_graph(b) in
  rd_u64_le(b + (_lg & 0), 7352) == 0 ? die_json(b, 2, 1492) :
  let _0 = ob_s(b, (pool + 2432)) in
  let _1 = ob_s(b, cache_status_ptr(b)) in
  let _2 = ob_s(b, (pool + 2452)) in
  let _3 = ob_u64(b, rd_u64_le(b, 7344)) in
  let _4 = ob_s(b, (pool + 2480)) in
  let _5 = ob_s(b, b + 6029312) in
  let _6 = ob_s(b, (pool + 2492)) in
  let _7 = ob_s(b, (pool + 4500)) in
  let _8 = ob_s(b, (pool + 2504)) in
  let _9 = ob_u64(b, rd_u64_le(b, 7336)) in
  let _10 = ob_s(b, (pool + 2516)) in
  let _11 = ob_s(b, sym) in
  let _12 = ob_s(b, (pool + 2528)) in
  let _13 = ob_bytes(b, b + 4608, 64) in
  let _14 = ob_s(b, (pool + 2588)) in
  let _15 = ob_s(b, sym) in
  let _16 = ob_s(b, (pool + 2612)) in
  let _w = write_out(1, b + 2883584, rd_u64_le(b, 7280)) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_w) & 0;

effect(mmap)
/// Classify file flags (b, fp) -> int.
fn classify_file_flags(b:int, fp:int) -> int =
  let pool = b + 8192 in
  let st = b + 659456 + 384 in
  let flen = bslice_cstr_len(fp, 65536) in
  let _0 = find_sub_cstr(st, fp, flen, (pool + 4504)) >= 0 ? wr_u64_le(b, 7496, 1) : 0 in
  let _1 = (w22_impact_ef1a98_starts_with(st, fp, (pool + 4528)) == 1 || w22_impact_ef1a98_starts_with(st, fp, (pool + 4536)) == 1 || w22_impact_ef1a98_str_eq(st, fp, (pool + 4560)) == 1) ? wr_u64_le(b, 7504, 1) : 0 in
  let _2 = (w22_impact_ef1a98_str_eq(st, fp, (pool + 4572)) == 1 || w22_impact_ef1a98_starts_with(st, fp, (pool + 4544)) == 1) ? wr_u64_le(b, 7512, 1) : 0 in
  let _3 = w22_impact_ef1a98_str_eq(st, fp, (pool + 4592)) == 1 ? wr_u64_le(b, 7520, 1) : 0 in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
/// Emit invariants (b) -> int.
fn emit_invariants(b:int) -> int =
  let pool = b + 8192 in
  let _0 = ob_c(b, 34) in
  let _1 = ob_s(b, (pool + 820)) in
  let _2 = ob_c(b, 34) in
  let _3 = rd_u64_le(b, 7496) == 1 ? (ob_c(b, 44) + ob_c(b, 34) + ob_s(b, (pool + 848)) + ob_c(b, 34)) : 0 in
  let _4 = rd_u64_le(b, 7504) == 1 ? (ob_c(b, 44) + ob_c(b, 34) + ob_s(b, (pool + 876)) + ob_c(b, 34)) : 0 in
  let _5 = rd_u64_le(b, 7512) == 1 ? (ob_c(b, 44) + ob_c(b, 34) + ob_s(b, (pool + 896)) + ob_c(b, 34)) : 0 in
  let _6 = rd_u64_le(b, 7520) == 1 ? (ob_c(b, 44) + ob_c(b, 34) + ob_s(b, (pool + 924)) + ob_c(b, 34)) : 0 in
  (_0+_1+_2+_3+_4+_5+_6) & 0;

effect(openat, read, write, close, mmap)
/// Do impact (b) -> int.
fn do_impact(b:int) -> int =
  let pool = b + 8192 in
  let sym = rd_u64_le(b, 7408) in
  sym == 0 ? die_json(b, 2, 1860) :
  let _lg = load_or_build_graph(b) in
  rd_u64_le(b + (_lg & 0), 7352) == 0 ? die_json(b, 2, 1492) :
  let _cf = classify_file_flags(b, b + 6029312) in
  let _0 = ob_s(b + (_cf & 0), (pool + 2616)) in
  let _1 = ob_s(b, cache_status_ptr(b)) in
  let _2 = ob_s(b, (pool + 2636)) in
  let _3 = ob_s(b, b + 6029312) in
  let _4 = ob_s(b, (pool + 2716)) in
  let _5 = ob_u64(b, rd_u64_le(b, 7344)) in
  let _6 = ob_s(b, (pool + 2744)) in
  let _7 = ob_s(b, b + 6029312) in
  let _8 = ob_s(b, (pool + 2756)) in
  let _9 = ob_s(b, (pool + 4500)) in
  let _10 = ob_s(b, (pool + 2768)) in
  let _11 = ob_u64(b, rd_u64_le(b, 7336)) in
  let _12 = ob_s(b, (pool + 2780)) in
  let _13 = ob_s(b, sym) in
  let _14 = ob_s(b, (pool + 2792)) in
  let _15 = ob_bytes(b, b + 4608, 64) in
  let _16 = ob_s(b, (pool + 2860)) in
  let _17 = ob_s(b, b + 6029312) in
  let _18 = ob_s(b, (pool + 2884)) in
  let _19 = emit_invariants(b) in
  let _20 = ob_s(b, (pool + 2904)) in
  let _21 = rd_u64_le(b, 7496) == 1 ? (ob_c(b, 34) + ob_s(b, (pool + 804)) + ob_c(b, 34)) : 0 in
  let _22 = ob_s(b, (pool + 2952)) in
  let _23 = ob_s(b, (pool + 4260)) in
  let _24 = ob_s(b, (pool + 2992)) in
  let _25 = ob_s(b, sym) in
  let _26 = ob_s(b, (pool + 3008)) in
  let _w = write_out(1, b + 2883584, rd_u64_le(b, 7280)) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_w) & 0;

effect(mmap)
/// Emit changed list s (acc, i, b) -> int.
fn emit_changed_list_s(acc:int, i:int, b:int) -> int =
  let fp = rd_u64_le(b + 40960 + 512, i * 8) in
  let _cm = i > 0 ? ob_c(b, 44) : 0 in
  let _0 = ob_c(b, 34) in
  let _1 = ob_s(b, fp) in
  let _2 = ob_c(b, 34) in
  acc + ((_cm + _0 + _1 + _2) & 0);

effect(mmap)
/// Classify changed s (acc, i, b) -> int.
fn classify_changed_s(acc:int, i:int, b:int) -> int =
  let fp = rd_u64_le(b + 40960 + 512, i * 8) in
  acc + (classify_file_flags(b, fp) & 0);

effect(mmap)
/// Fill cf argv s (acc, i, b) -> int.
fn fill_cf_argv_s(acc:int, i:int, b:int) -> int =
  let fp = rd_u64_le(b + 40960 + 512, i * 8) in
  let _w = wr_u64_le(acc, i * 8, fp) in
  acc + (_w & 0);

effect(openat, read, write, close, mmap, proc)
/// Do verify (b) -> int.
fn do_verify(b:int) -> int =
  let pool = b + 8192 in
  let ncf = rd_u64_le(b, 7224) in
  let _lg = (ncf > 0 || rd_u64_le(b, 7408) != 0) ? load_or_build_graph(b) : 0 in
  let _cl = iterate(classify_changed_s, ncf, 0, b + (_lg & 0)) in
  let has_dom = rd_u64_le(b + (_cl & 0), 7496) in
  rd_u64_le(b, 7192) == 1 ?
    (let _0 = ob_s(b, (pool + 3012)) in
     let _1 = ob_s(b, cache_status_ptr(b)) in
     let _2 = ob_s(b, (pool + 3032)) in
     let _3 = iterate(emit_changed_list_s, ncf, 0, b) in
     let _4 = ob_s(b, (pool + 3052)) in
     let _5 = ob_s(b, (pool + 4260)) in
     let _6 = has_dom == 1 ?
       (ob_c(b, 44) + ob_s(b, (pool + 4336)) + ob_s(b, (pool + 804)) + ob_s(b, (pool + 4496))) :
       (ncf > 0 ?
         (ob_c(b, 44) + ob_s(b, (pool + 4412)) + ob_c(b, 44) + iterate(emit_changed_list_s, ncf, 0, b) + ob_s(b, (pool + 4492))) : 0) in
     let _7 = ob_s(b, (pool + 3068)) in
     let _8 = ob_s(b, (pool + 4244)) in
     let _9 = ob_s(b, (pool + 3080)) in
     let _10 = has_dom == 1 ? (ob_c(b, 34) + ob_s(b, (pool + 804)) + ob_c(b, 34)) : 0 in
     let _11 = ob_s(b, (pool + 3096)) in
     let _12 = iterate(emit_changed_list_s, ncf, 0, b) in
     let _13 = ob_s(b, (pool + 3120)) in
     let _14 = emit_invariants(b) in
     let _15 = ob_s(b, (pool + 3140)) in
     let _16 = ob_s(b, (pool + 4244)) in
     let _17 = ob_s(b, (pool + 3204)) in
     write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17) & 0)) :
    (let argv = b + 40960 + 2816 in
     let rc2 = (has_dom == 1 || ncf > 0) ?
       (let _m0 = wr_u64_le(argv, 0, (pool + 460)) in
        let _m1 = wr_u64_le(argv, 8, (pool + 532)) in
        let _m2 = has_dom == 1 ?
          (wr_u64_le(argv, 16, (pool + 752)) + wr_u64_le(argv, 24, (pool + 804)) + wr_u64_le(argv, 32, 0)) :
          (wr_u64_le(argv, 16, (pool + 764)) + iterate(fill_cf_argv_s, ncf, argv + 24, b) + wr_u64_le(argv, 24 + ncf * 8, 0)) in
        run_exec_rc(b + ((_m0+_m1+_m2) & 0), (pool + 460), argv)) : 0 in
     rc2 != 0 ? sys_exit(rc2) :
     write_out(1, (pool + 2028), 15));

effect(mmap)
/// Check whether valid target (b, t) -> int.
fn is_valid_target(b:int, t:int) -> int =
  let pool = b + 8192 in
  let st = b + 659456 + 384 in
  w22_impact_ef1a98_str_eq(st, t, (pool + 688)) == 1 ? 1 :
  w22_impact_ef1a98_str_eq(st, t, (pool + 708)) == 1 ? 1 :
  w22_impact_ef1a98_str_eq(st, t, (pool + 728)) == 1 ? 1 :
  w22_impact_ef1a98_str_eq(st, t, (pool + 740)) == 1 ? 1 : 0;

effect(openat, read, write, close, mmap, proc, exit_group)
/// Do build no proj (b, tgt) -> int.
fn do_build_no_proj(b:int, tgt:int) -> int =
  let pool = b + 8192 in
  rd_u64_le(b, 7192) == 1 ?
    (let _0 = ob_s(b, (pool + 3472)) in
     let _1 = ob_s(b, tgt) in
     let _2 = ob_s(b, (pool + 3544)) in
     let _3 = ob_s(b, tgt) in
     let _4 = ob_s(b, (pool + 3616)) in
     write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4) & 0)) :
    (let argv = b + 40960 + 2816 in
     let _a0 = wr_u64_le(argv, 0, (pool + 460)) in
     let _a1 = wr_u64_le(argv, 8, (pool + 572)) in
     let _a2 = wr_u64_le(argv, 16, (pool + 200)) in
     let _a3 = wr_u64_le(argv, 24, tgt) in
     let _a4 = wr_u64_le(argv, 32, 0) in
     sys_exit(run_exec_rc(b + ((_a0+_a1+_a2+_a3+_a4) & 0), (pool + 460), argv)));

effect(openat, read, write, close, mmap, exit_group)
/// Do build proj (b, tgt, proj) -> int.
fn do_build_proj(b:int, tgt:int, proj:int) -> int =
  let pool = b + 8192 in
  let st = b + 659456 + 384 in
  let pbuf = b + 786432 in
  let plen = read_file_full(b, (pool + 636), pbuf, 1048500) in
  plen <= 0 ? die_json(b, 2, 1656) :
  let ndl = b + 5120 in
  let _n0 = cp_b(ndl, (pool + 4624), 6) in
  let pl = bslice_cstr_len(proj, 65536) in
  let _n1 = cp_b(ndl + 6, proj, pl) in
  let _n2 = buf_set_byte(ndl, 6 + pl, 34) in
  let _n3 = buf_set_byte(ndl, 7 + pl, 0) in
  let ppos = find_sub_cstr(st, pbuf + ((_n0+_n1+_n2+_n3) & 0), plen, ndl) in
  let ppos2 = ppos >= 0 ? ppos :
    (let _m0 = buf_set_byte(ndl, 5, 32) in
     let _m1 = buf_set_byte(ndl, 6, 34) in
     let _m2 = cp_b(ndl + 7, proj, pl) in
     let _m3 = buf_set_byte(ndl, 7 + pl, 34) in
     let _m4 = buf_set_byte(ndl, 8 + pl, 0) in
     find_sub_cstr(st, pbuf + ((_m0+_m1+_m2+_m3+_m4) & 0), plen, ndl)) in
  ppos2 < 0 ? die_json(b, 2, 1656) :
  (w22_impact_ef1a98_str_eq(st, tgt, (pool + 728)) == 1 && find_sub_cstr(st, pbuf + ppos2, (plen - ppos2 < 512 ? plen - ppos2 : 512), tgt) < 0) ?
    die_json(b, 3, 1756) :
  (w22_impact_ef1a98_str_eq(st, tgt, (pool + 728)) == 1 && w22_impact_ef1a98_str_eq(st, proj, (pool + 744)) == 1) ?
    die_json(b, 3, 1756) :
  (let _0 = ob_s(b, (pool + 3208)) in
   let _1 = ob_s(b, tgt) in
   let _2 = ob_s(b, (pool + 3280)) in
   let _3 = ob_s(b, proj) in
   let _4 = ob_s(b, (pool + 3348)) in
   let _5 = ob_s(b, tgt) in
   let _6 = ob_s(b, (pool + 3408)) in
   let _7 = ob_s(b, proj) in
   let _8 = ob_s(b, (pool + 3452)) in
   let _9 = ob_s(b, tgt) in
   let _10 = ob_s(b, (pool + 3468)) in
   write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10) & 0));

effect(openat, read, write, close, mmap, proc, exit_group)
/// Do build (b) -> int.
fn do_build(b:int) -> int =
  let tgt = rd_u64_le(b, 7416) in
  let proj = rd_u64_le(b, 7424) in
  tgt == 0 ? die_json(b, 2, 1580) :
  is_valid_target(b, tgt) == 0 ?
    (proj != 0 ? die_json(b, 3, 1756) : die_json(b, 2, 1580)) :
  proj == 0 ? do_build_no_proj(b, tgt) :
  do_build_proj(b, tgt, proj);

effect(openat, read, write, close, mmap)
/// Do evolve (b) -> int.
fn do_evolve(b:int) -> int =
  let pool = b + 8192 in
  let sym = rd_u64_le(b, 7408) in
  let _lg = load_or_build_graph(b) in
  sym != 0 ?
    (rd_u64_le(b + (_lg & 0), 7352) == 0 ? die_json(b, 2, 1492) :
     let _0 = ob_s(b + (_lg & 0), (pool + 3620)) in
     let _1 = ob_s(b, cache_status_ptr(b)) in
     let _2 = ob_s(b, (pool + 3640)) in
     let _3 = ob_bytes(b, b + 4608, 64) in
     let _4 = ob_s(b, (pool + 3660)) in
     let _5 = ob_s(b, sym) in
     let _6 = ob_s(b, (pool + 3724)) in
     let _7 = ob_s(b, b + 6029312) in
     let _8 = ob_s(b, (pool + 3728)) in
     let _9 = ob_s(b, sym) in
     let _10 = ob_s(b, (pool + 3792)) in
     write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10) & 0)) :
    (let _0 = ob_s(b + (_lg & 0), (pool + 3796)) in
     let _1 = ob_s(b, cache_status_ptr(b)) in
     let _2 = ob_s(b, (pool + 3816)) in
     let _3 = ob_u64(b, rd_u64_le(b, 7240)) in
     let _4 = ob_s(b, (pool + 3832)) in
     let _5 = ob_bytes(b, b + 4608, 64) in
     let _6 = ob_s(b, (pool + 3848)) in
     let _7 = ob_u64(b, 82) in
     let _8 = ob_s(b, (pool + 3920)) in
     let _9 = ob_u64(b, rd_u64_le(b, 7248)) in
     let _10 = ob_s(b, (pool + 4016)) in
     write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10) & 0));

effect(openat, read, write, close, mmap, proc)
/// Do handoff (b) -> int.
fn do_handoff(b:int) -> int =
  let pool = b + 8192 in
  let _lg = load_or_build_graph(b) in
  let argv = b + 40960 + 2816 in
  let _a0 = wr_u64_le(argv, 0, (pool + 600)) in
  let _a1 = wr_u64_le(argv, 8, (pool + 616)) in
  let _a2 = wr_u64_le(argv, 16, (pool + 628)) in
  let _a3 = wr_u64_le(argv, 24, 0) in
  let hn = run_capture(b + ((_lg+_a0+_a1+_a2+_a3) & 0), (pool + 600), argv, b + 6656, 120) in
  let hlen = (hn > 0 && buf_byte(b + 6656, hn - 1) == 10) ? hn - 1 : hn in
  let _hz = buf_set_byte(b + 6656, hlen > 0 ? hlen : 0, 0) in
  let hptr = hlen > 0 ? b + 6656 : (pool + 4252) in
  let _0 = ob_s(b + (_hz & 0), (pool + 4020)) in
  let _1 = ob_s(b, cache_status_ptr(b)) in
  let _2 = ob_s(b, (pool + 4040)) in
  let _3 = ob_u64(b, rd_u64_le(b, 7240)) in
  let _4 = ob_s(b, (pool + 4056)) in
  let _5 = ob_bytes(b, b + 4608, 64) in
  let _6 = ob_s(b, (pool + 4072)) in
  let _7 = ob_s(b, hptr) in
  let _8 = ob_s(b, (pool + 4088)) in
  let _9 = ob_u64(b, 82) in
  let _10 = ob_s(b, (pool + 4160)) in
  let _11 = ob_u64(b, rd_u64_le(b, 7248)) in
  let _12 = ob_s(b, (pool + 4240)) in
  write_out(1, b + 2883584, rd_u64_le(b, 7280)) + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12) & 0);

effect(mmap)
/// Collect changed s (acc, step, b) -> int.
fn collect_changed_s(acc:int, step:int, b:int) -> int =
  acc != 0 ? acc :
  let argc = rd_u64_le(b, 7536) in
  let idx = rd_u64_le(b, 7296) in
  idx >= argc ? 1 :
  let a = cli_argv_ptr(idx) in
  buf_byte(a, 0) == 45 ? 1 :
  let ncf = rd_u64_le(b, 7224) in
  ncf >= 255 ? 1 :
  (wr_u64_le(b + 40960 + 512, ncf * 8, a) + wr_u64_le(b, 7224, ncf + 1) + wr_u64_le(b, 7296, idx + 1)) & 0;

effect(mmap)
/// Parse args s (acc, step, b) -> int.
fn parse_args_s(acc:int, step:int, b:int) -> int =
  let argc = rd_u64_le(b, 7536) in
  let idx = rd_u64_le(b, 7296) in
  idx >= argc ? 1 :
  let a = cli_argv_ptr(idx) in
  let pool = b + 8192 in
  let st = b + 659456 + 384 in
  w22_impact_ef1a98_str_eq(st, a, (pool + 56)) == 1 ? (wr_u64_le(b, 7176, 1) + wr_u64_le(b, 7296, idx + 1)) & 0 :
  w22_impact_ef1a98_str_eq(st, a, (pool + 64)) == 1 ? (wr_u64_le(b, 7184, 1) + wr_u64_le(b, 7296, idx + 1)) & 0 :
  w22_impact_ef1a98_str_eq(st, a, (pool + 164)) == 1 ? (wr_u64_le(b, 7192, 1) + wr_u64_le(b, 7296, idx + 1)) & 0 :
  w22_impact_ef1a98_str_eq(st, a, (pool + 176)) == 1 ? (wr_u64_le(b, 7200, 1) + wr_u64_le(b, 7296, idx + 1)) & 0 :
  w22_impact_ef1a98_str_eq(st, a, (pool + 224)) == 1 ? wr_u64_le(b, 7296, idx + 1) & 0 :
  (w22_impact_ef1a98_str_eq(st, a, (pool + 76)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7392, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (w22_impact_ef1a98_str_eq(st, a, (pool + 100)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7400, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (w22_impact_ef1a98_str_eq(st, a, (pool + 116)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7408, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (w22_impact_ef1a98_str_eq(st, a, (pool + 200)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7416, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (w22_impact_ef1a98_str_eq(st, a, (pool + 212)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7424, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (w22_impact_ef1a98_str_eq(st, a, (pool + 156)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7432, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (w22_impact_ef1a98_str_eq(st, a, (pool + 108)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7440, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (w22_impact_ef1a98_str_eq(st, a, (pool + 128)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7448, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (w22_impact_ef1a98_str_eq(st, a, (pool + 188)) == 1 && idx + 1 < argc) ? (wr_u64_le(b, 7208, parse_u64_at(b, cli_argv_ptr(idx + 1))) + wr_u64_le(b, 7296, idx + 2)) & 0 :
  (w22_impact_ef1a98_str_eq(st, a, (pool + 88)) == 1 && idx + 1 < argc) ?
    (let nc = rd_u64_le(b, 7216) in
     (wr_u64_le(b + 40960, nc * 8, cli_argv_ptr(idx + 1)) + wr_u64_le(b, 7216, nc + 1) + wr_u64_le(b, 7296, idx + 2)) & 0) :
  w22_impact_ef1a98_str_eq(st, a, (pool + 140)) == 1 ?
    (let _m = wr_u64_le(b, 7296, idx + 1) in
     iterate(collect_changed_s, argc, 0, b + (_m & 0)) & 0) :
  (buf_byte(a, 0) != 45 && rd_u64_le(b, 7408) == 0) ? (wr_u64_le(b, 7408, a) + wr_u64_le(b, 7296, idx + 1)) & 0 :
  wr_u64_le(b, 7296, idx + 1) & 0;

effect(openat, read, write, close, mmap, proc, exit_group)
/// Entry point for impact.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16777216) in
  let pool0 = b + 8192 in
  let _ip = w22_impact_ef1a98_init_pool(pool0) in
  let pool = pool0 + (_ip & 0) in
  let argc = cli_argc() in
  let _wa = wr_u64_le(b + (_ip & 0), 7536, argc) in
  argc < 2 ? (let _u = write_out(2, (pool + 1944), 80) in sys_exit(2 + (_u & 0))) :
  let sub = cli_argv_ptr(1) in
  let st = b + 659456 + 384 in
  (w22_impact_ef1a98_str_eq(st, sub, (pool + 236)) == 1 || w22_impact_ef1a98_str_eq(st, sub, (pool + 244)) == 1) ?
    (let _u = write_out(1, (pool + 1944), 80) in sys_exit(0 + (_u & 0))) :
  let sc = w22_impact_ef1a98_str_eq(st, sub, (pool + 0)) == 1 ? 1 :
           w22_impact_ef1a98_str_eq(st, sub, (pool + 8)) == 1 ? 2 :
           w22_impact_ef1a98_str_eq(st, sub, (pool + 16)) == 1 ? 3 :
           w22_impact_ef1a98_str_eq(st, sub, (pool + 24)) == 1 ? 4 :
           w22_impact_ef1a98_str_eq(st, sub, (pool + 32)) == 1 ? 5 :
           w22_impact_ef1a98_str_eq(st, sub, (pool + 40)) == 1 ? 6 :
           w22_impact_ef1a98_str_eq(st, sub, (pool + 48)) == 1 ? 7 : 0 in
  sc == 0 ? die_json(b, 2, 1232) :
  let _ws = wr_u64_le(b + (_wa & 0), 7168, sc) in
  let _wi = wr_u64_le(b + (_ws & 0), 7296, 2) in
  let _pa = iterate(parse_args_s, argc + 1, 0, b + (_wi & 0)) in
  let b1 = b + (_pa & 0) in
  let rc = sc == 1 ? do_graph(b1) :
           sc == 2 ? do_query(b1) :
           sc == 3 ? do_impact(b1) :
           sc == 4 ? do_verify(b1) :
           sc == 5 ? do_build(b1) :
           sc == 6 ? do_evolve(b1) :
           do_handoff(b1) in
  sys_exit(0 + (rc & 0));

