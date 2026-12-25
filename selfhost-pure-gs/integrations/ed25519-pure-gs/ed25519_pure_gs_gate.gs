// Standalone Pure-GS Zero-Libc Ed25519 (RFC 8032 §5.1) & SHA-512 (RFC 6234) Gate
//
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
// Summary at s[16000..16007]:
//   s[16000] = ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (22)
//   s[16002] = checks_total (22)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = sha512_ok
//   s[16005] = rfc8032_pos_ok
//   s[16006] = neg_ok
//   s[16007] = 0

import std/binary
import "./ed25519_sha512.gs"
import "./ed25519_core.gs"

fn g_cmp_step(s:ints, i:int, a:int, b:int) -> ints =
  (ints_get(s, a + i, 0) & 255) != (ints_get(s, b + i, 0) & 255) ? ints_set(s, 16010, 0) : s;

fn g_cmp_eq(s:ints, a:int, b:int, n:int) -> ints =
  iterate(g_cmp_step, n, ints_set(s, 16010, 1), a, b);

fn g_rec_fail(s:ints, id:int, cat_off:int) -> ints =
  let s0 = ints_set(s, cat_off, 0) in
  let ff = ints_get(s0, 16003, 0) in
  ints_set(s0, 16003, ff == 0 ? id : ff);

fn g_rec_pass(s:ints) -> ints =
  ints_set(s, 16001, ints_get(s, 16001, 0) + 1);

fn g_rec(s:ints, id:int, cat_off:int, pass:int) -> ints =
  let s0 = ints_set(s, 16002, ints_get(s, 16002, 0) + 1) in
  pass == 1 ? g_rec_pass(s0) : g_rec_fail(s0, id, cat_off);

fn g_flip1(s:ints, off:int) -> ints =
  ints_set(s, off, (ints_get(s, off, 0) & 255) ^ 1);

fn g_set_ff_step(s:ints, i:int, off:int) -> ints = ints_set(s, off + i, 255);
fn g_set_p_le(s:ints, off:int) -> ints =
  let s0 = iterate(g_set_ff_step, 32, s, off) in
  ints_set(ints_set(s0, off, 237), off + 31, 127);
fn g_set_bad_curve(s:ints, off:int) -> ints =
  let s0 = sc_zero(s, off) in
  ints_set(s0, off, 2);

fn vec_h_empty_0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8640, 207), 8641, 131), 8642, 225), 8643, 53), 8644, 126), 8645, 239), 8646, 184), 8647, 189), 8648, 241), 8649, 84), 8650, 40), 8651, 80), 8652, 214), 8653, 109), 8654, 128), 8655, 7);

fn vec_h_empty_16(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8656, 214), 8657, 32), 8658, 228), 8659, 5), 8660, 11), 8661, 87), 8662, 21), 8663, 220), 8664, 131), 8665, 244), 8666, 169), 8667, 33), 8668, 211), 8669, 108), 8670, 233), 8671, 206);

fn vec_h_empty_32(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8672, 71), 8673, 208), 8674, 209), 8675, 60), 8676, 93), 8677, 133), 8678, 242), 8679, 176), 8680, 255), 8681, 131), 8682, 24), 8683, 210), 8684, 135), 8685, 126), 8686, 236), 8687, 47);

fn vec_h_empty_48(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8688, 99), 8689, 185), 8690, 49), 8691, 189), 8692, 71), 8693, 65), 8694, 122), 8695, 129), 8696, 165), 8697, 56), 8698, 50), 8699, 122), 8700, 249), 8701, 39), 8702, 218), 8703, 62);

fn vec_h_empty(s:ints) -> ints =
  vec_h_empty_48(vec_h_empty_32(vec_h_empty_16(vec_h_empty_0(s))));

fn vec_h_abc_0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8704, 221), 8705, 175), 8706, 53), 8707, 161), 8708, 147), 8709, 97), 8710, 122), 8711, 186), 8712, 204), 8713, 65), 8714, 115), 8715, 73), 8716, 174), 8717, 32), 8718, 65), 8719, 49);

fn vec_h_abc_16(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8720, 18), 8721, 230), 8722, 250), 8723, 78), 8724, 137), 8725, 169), 8726, 126), 8727, 162), 8728, 10), 8729, 158), 8730, 238), 8731, 230), 8732, 75), 8733, 85), 8734, 211), 8735, 154);

fn vec_h_abc_32(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8736, 33), 8737, 146), 8738, 153), 8739, 42), 8740, 39), 8741, 79), 8742, 193), 8743, 168), 8744, 54), 8745, 186), 8746, 60), 8747, 35), 8748, 163), 8749, 254), 8750, 235), 8751, 189);

fn vec_h_abc_48(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8752, 69), 8753, 77), 8754, 68), 8755, 35), 8756, 100), 8757, 60), 8758, 232), 8759, 14), 8760, 42), 8761, 154), 8762, 201), 8763, 79), 8764, 165), 8765, 76), 8766, 164), 8767, 159);

fn vec_h_abc(s:ints) -> ints =
  vec_h_abc_48(vec_h_abc_32(vec_h_abc_16(vec_h_abc_0(s))));

fn vec_t1_sk_0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8192, 157), 8193, 97), 8194, 177), 8195, 157), 8196, 239), 8197, 253), 8198, 90), 8199, 96), 8200, 186), 8201, 132), 8202, 74), 8203, 244), 8204, 146), 8205, 236), 8206, 44), 8207, 196);

fn vec_t1_sk_16(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8208, 68), 8209, 73), 8210, 197), 8211, 105), 8212, 123), 8213, 50), 8214, 105), 8215, 25), 8216, 112), 8217, 59), 8218, 172), 8219, 3), 8220, 28), 8221, 174), 8222, 127), 8223, 96);

fn vec_t1_sk(s:ints) -> ints =
  vec_t1_sk_16(vec_t1_sk_0(s));

fn vec_t1_pk_0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8224, 215), 8225, 90), 8226, 152), 8227, 1), 8228, 130), 8229, 177), 8230, 10), 8231, 183), 8232, 213), 8233, 75), 8234, 254), 8235, 211), 8236, 201), 8237, 100), 8238, 7), 8239, 58);

fn vec_t1_pk_16(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8240, 14), 8241, 225), 8242, 114), 8243, 243), 8244, 218), 8245, 166), 8246, 35), 8247, 37), 8248, 175), 8249, 2), 8250, 26), 8251, 104), 8252, 247), 8253, 7), 8254, 81), 8255, 26);

fn vec_t1_pk(s:ints) -> ints =
  vec_t1_pk_16(vec_t1_pk_0(s));

fn vec_t1_sig_0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8256, 229), 8257, 86), 8258, 67), 8259, 0), 8260, 195), 8261, 96), 8262, 172), 8263, 114), 8264, 144), 8265, 134), 8266, 226), 8267, 204), 8268, 128), 8269, 110), 8270, 130), 8271, 138);

fn vec_t1_sig_16(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8272, 132), 8273, 135), 8274, 127), 8275, 30), 8276, 184), 8277, 229), 8278, 217), 8279, 116), 8280, 216), 8281, 115), 8282, 224), 8283, 101), 8284, 34), 8285, 73), 8286, 1), 8287, 85);

fn vec_t1_sig_32(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8288, 95), 8289, 184), 8290, 130), 8291, 21), 8292, 144), 8293, 163), 8294, 59), 8295, 172), 8296, 198), 8297, 30), 8298, 57), 8299, 112), 8300, 28), 8301, 249), 8302, 180), 8303, 107);

fn vec_t1_sig_48(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8304, 210), 8305, 91), 8306, 245), 8307, 240), 8308, 89), 8309, 91), 8310, 190), 8311, 36), 8312, 101), 8313, 81), 8314, 65), 8315, 67), 8316, 142), 8317, 122), 8318, 16), 8319, 11);

fn vec_t1_sig(s:ints) -> ints =
  vec_t1_sig_48(vec_t1_sig_32(vec_t1_sig_16(vec_t1_sig_0(s))));

fn vec_t2_sk_0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8192, 76), 8193, 205), 8194, 8), 8195, 155), 8196, 40), 8197, 255), 8198, 150), 8199, 218), 8200, 157), 8201, 182), 8202, 195), 8203, 70), 8204, 236), 8205, 17), 8206, 78), 8207, 15);

fn vec_t2_sk_16(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8208, 91), 8209, 138), 8210, 49), 8211, 159), 8212, 53), 8213, 171), 8214, 166), 8215, 36), 8216, 218), 8217, 140), 8218, 246), 8219, 237), 8220, 79), 8221, 184), 8222, 166), 8223, 251);

fn vec_t2_sk(s:ints) -> ints =
  vec_t2_sk_16(vec_t2_sk_0(s));

fn vec_t2_pk_0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8224, 61), 8225, 64), 8226, 23), 8227, 195), 8228, 232), 8229, 67), 8230, 137), 8231, 90), 8232, 146), 8233, 183), 8234, 10), 8235, 167), 8236, 77), 8237, 27), 8238, 126), 8239, 188);

fn vec_t2_pk_16(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8240, 156), 8241, 152), 8242, 44), 8243, 207), 8244, 46), 8245, 196), 8246, 150), 8247, 140), 8248, 192), 8249, 205), 8250, 85), 8251, 241), 8252, 42), 8253, 244), 8254, 102), 8255, 12);

fn vec_t2_pk(s:ints) -> ints =
  vec_t2_pk_16(vec_t2_pk_0(s));

fn vec_t2_sig_0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8256, 146), 8257, 160), 8258, 9), 8259, 169), 8260, 240), 8261, 212), 8262, 202), 8263, 184), 8264, 114), 8265, 14), 8266, 130), 8267, 11), 8268, 95), 8269, 100), 8270, 37), 8271, 64);

fn vec_t2_sig_16(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8272, 162), 8273, 178), 8274, 123), 8275, 84), 8276, 22), 8277, 80), 8278, 63), 8279, 143), 8280, 179), 8281, 118), 8282, 34), 8283, 35), 8284, 235), 8285, 219), 8286, 105), 8287, 218);

fn vec_t2_sig_32(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8288, 8), 8289, 90), 8290, 193), 8291, 228), 8292, 62), 8293, 21), 8294, 153), 8295, 110), 8296, 69), 8297, 143), 8298, 54), 8299, 19), 8300, 208), 8301, 241), 8302, 29), 8303, 140);

fn vec_t2_sig_48(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8304, 56), 8305, 123), 8306, 46), 8307, 174), 8308, 180), 8309, 48), 8310, 42), 8311, 238), 8312, 176), 8313, 13), 8314, 41), 8315, 22), 8316, 18), 8317, 187), 8318, 12), 8319, 0);

fn vec_t2_sig(s:ints) -> ints =
  vec_t2_sig_48(vec_t2_sig_32(vec_t2_sig_16(vec_t2_sig_0(s))));

fn vec_t3_sk_0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8192, 197), 8193, 170), 8194, 141), 8195, 244), 8196, 63), 8197, 159), 8198, 131), 8199, 123), 8200, 237), 8201, 183), 8202, 68), 8203, 47), 8204, 49), 8205, 220), 8206, 183), 8207, 177);

fn vec_t3_sk_16(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8208, 102), 8209, 211), 8210, 133), 8211, 53), 8212, 7), 8213, 111), 8214, 9), 8215, 75), 8216, 133), 8217, 206), 8218, 58), 8219, 46), 8220, 11), 8221, 68), 8222, 88), 8223, 247);

fn vec_t3_sk(s:ints) -> ints =
  vec_t3_sk_16(vec_t3_sk_0(s));

fn vec_t3_pk_0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8224, 252), 8225, 81), 8226, 205), 8227, 142), 8228, 98), 8229, 24), 8230, 161), 8231, 163), 8232, 141), 8233, 164), 8234, 126), 8235, 208), 8236, 2), 8237, 48), 8238, 240), 8239, 88);

fn vec_t3_pk_16(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8240, 8), 8241, 22), 8242, 237), 8243, 19), 8244, 186), 8245, 51), 8246, 3), 8247, 172), 8248, 93), 8249, 235), 8250, 145), 8251, 21), 8252, 72), 8253, 144), 8254, 128), 8255, 37);

fn vec_t3_pk(s:ints) -> ints =
  vec_t3_pk_16(vec_t3_pk_0(s));

fn vec_t3_sig_0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8256, 98), 8257, 145), 8258, 214), 8259, 87), 8260, 222), 8261, 236), 8262, 36), 8263, 2), 8264, 72), 8265, 39), 8266, 230), 8267, 156), 8268, 58), 8269, 190), 8270, 1), 8271, 163);

fn vec_t3_sig_16(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8272, 12), 8273, 229), 8274, 72), 8275, 162), 8276, 132), 8277, 116), 8278, 58), 8279, 68), 8280, 94), 8281, 54), 8282, 128), 8283, 215), 8284, 219), 8285, 90), 8286, 195), 8287, 172);

fn vec_t3_sig_32(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8288, 24), 8289, 255), 8290, 155), 8291, 83), 8292, 141), 8293, 22), 8294, 242), 8295, 144), 8296, 174), 8297, 103), 8298, 247), 8299, 96), 8300, 152), 8301, 77), 8302, 198), 8303, 89);

fn vec_t3_sig_48(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 8304, 74), 8305, 124), 8306, 21), 8307, 233), 8308, 113), 8309, 110), 8310, 210), 8311, 141), 8312, 192), 8313, 39), 8314, 190), 8315, 206), 8316, 234), 8317, 30), 8318, 196), 8319, 10);

fn vec_t3_sig(s:ints) -> ints =
  vec_t3_sig_48(vec_t3_sig_32(vec_t3_sig_16(vec_t3_sig_0(s))));


fn g_rec_eq(s:ints, id:int, cat_off:int) -> ints =
  let pass = ints_get(s, 16010, 0) in
  g_rec(s, id, cat_off, pass);

fn g_rec_res(s:ints, id:int, cat_off:int, want:int) -> ints =
  let got = ints_get(s, 16011, 1 - want) in
  g_rec(s, id, cat_off, got == want ? 1 : 0);

fn g_test_sha512(s:ints) -> ints =
  // #1 SHA-512("")
  let s0 = g_cmp_eq(ed_sha512(vec_h_empty(s), 8320, 0, 8576), 8576, 8640, 64) in
  let s1 = g_rec_eq(s0, 1, 16004) in
  // #2 SHA-512("abc")
  let s2 = ints_set(ints_set(ints_set(vec_h_abc(s1), 8320, 97), 8321, 98), 8322, 99) in
  let s3 = g_cmp_eq(ed_sha512(s2, 8320, 3, 8576), 8576, 8704, 64) in
  g_rec_eq(s3, 2, 16004);

fn g_run_pos_case(s:ints, msg_len:int, id_pk:int, id_sig:int, id_ver:int) -> ints =
  let s0 = g_cmp_eq(ed25519_pubkey(s, 8192, 8576), 8576, 8224, 32) in
  let s1 = g_rec_eq(s0, id_pk, 16005) in
  let s2 = g_cmp_eq(ed25519_sign(s1, 8192, 8224, 8320, msg_len, 8576), 8576, 8256, 64) in
  let s3 = g_rec_eq(s2, id_sig, 16005) in
  let s4 = ed25519_verify(s3, 8224, 8320, msg_len, 8256, 16011) in
  g_rec_res(s4, id_ver, 16005, 1);

fn g_test_pos(s:ints) -> ints =
  // Test 1: empty message
  let s0 = g_run_pos_case(vec_t1_sig(vec_t1_pk(vec_t1_sk(s))), 0, 3, 4, 5) in
  // Test 2: 1-byte message 0x72
  let s1 = ints_set(vec_t2_sig(vec_t2_pk(vec_t2_sk(s0))), 8320, 114) in
  let s2 = g_run_pos_case(s1, 1, 6, 7, 8) in
  // Test 3: 2-byte message 0xaf82
  let s3 = ints_set(ints_set(vec_t3_sig(vec_t3_pk(vec_t3_sk(s2))), 8320, 175), 8321, 130) in
  g_run_pos_case(s3, 2, 9, 10, 11);

fn g_test_neg_a(s:ints) -> ints =
  // #12: 1-bit flip in msg (Test 2)
  let s0 = ints_set(vec_t2_sig(vec_t2_pk(vec_t2_sk(s))), 8320, 114 ^ 1) in
  let s1 = g_rec_res(ed25519_verify(s0, 8224, 8320, 1, 8256, 16011), 12, 16006, 0) in
  // #13: 1-bit flip in msg (Test 3)
  let s2 = ints_set(ints_set(vec_t3_sig(vec_t3_pk(vec_t3_sk(s1))), 8320, 175), 8321, 130 ^ 1) in
  let s3 = g_rec_res(ed25519_verify(s2, 8224, 8320, 2, 8256, 16011), 13, 16006, 0) in
  // #14: 1-bit flip in pub (Test 1)
  let s4 = g_flip1(vec_t1_sig(vec_t1_pk(vec_t1_sk(s3))), 8224) in
  let s5 = g_rec_res(ed25519_verify(s4, 8224, 8320, 0, 8256, 16011), 14, 16006, 0) in
  // #15: 1-bit flip in R (sig[0], Test 1)
  let s6 = g_flip1(vec_t1_sig(vec_t1_pk(vec_t1_sk(s5))), 8256) in
  let s7 = g_rec_res(ed25519_verify(s6, 8224, 8320, 0, 8256, 16011), 15, 16006, 0) in
  // #16: 1-bit flip in S (sig[32], Test 1)
  let s8 = g_flip1(vec_t1_sig(vec_t1_pk(vec_t1_sk(s7))), 8256 + 32) in
  g_rec_res(ed25519_verify(s8, 8224, 8320, 0, 8256, 16011), 16, 16006, 0);

fn g_test_neg_b(s:ints) -> ints =
  // #17: non-canonical S = L
  let s0 = ed_init_l(vec_t1_sig(vec_t1_pk(vec_t1_sk(s)))) in
  let s1 = sc_copy(s0, 8256 + 32, 3072) in
  let s2 = g_rec_res(ed25519_verify(s1, 8224, 8320, 0, 8256, 16011), 17, 16006, 0) in
  // #18: non-canonical S = 0xFF..FF >= L
  let s3 = iterate(g_set_ff_step, 32, vec_t1_sig(vec_t1_pk(vec_t1_sk(s2))), 8256 + 32) in
  let s4 = g_rec_res(ed25519_verify(s3, 8224, 8320, 0, 8256, 16011), 18, 16006, 0) in
  // #19: invalid curve point encoding in pub (y = p)
  let s5 = g_set_p_le(vec_t1_sig(vec_t1_pk(vec_t1_sk(s4))), 8224) in
  let s6 = g_rec_res(ed25519_verify(s5, 8224, 8320, 0, 8256, 16011), 19, 16006, 0) in
  // #20: invalid curve point encoding in pub (y = 2, not on curve)
  let s7 = g_set_bad_curve(vec_t1_sig(vec_t1_pk(vec_t1_sk(s6))), 8224) in
  let s8 = g_rec_res(ed25519_verify(s7, 8224, 8320, 0, 8256, 16011), 20, 16006, 0) in
  // #21: invalid curve point encoding in R (y = p)
  let s9 = g_set_p_le(vec_t1_sig(vec_t1_pk(vec_t1_sk(s8))), 8256) in
  let s10 = g_rec_res(ed25519_verify(s9, 8224, 8320, 0, 8256, 16011), 21, 16006, 0) in
  // #22: invalid curve point encoding in R (y = 2, not on curve)
  let s11 = g_set_bad_curve(vec_t1_sig(vec_t1_pk(vec_t1_sk(s10))), 8256) in
  g_rec_res(ed25519_verify(s11, 8224, 8320, 0, 8256, 16011), 22, 16006, 0);

fn g_finalize(s:ints) -> ints =
  let ok = (ints_get(s, 16001, 0) == 22 && ints_get(s, 16002, 0) == 22 && ints_get(s, 16003, 0) == 0) ? 1 : 0 in
  ints_set(s, 16000, ok);

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    16000, 0), 16001, 0), 16002, 0), 16003, 0),
    16004, 1), 16005, 1), 16006, 1), 16007, 0) in
  g_finalize(g_test_neg_b(g_test_neg_a(g_test_pos(g_test_sha512(s0)))));
