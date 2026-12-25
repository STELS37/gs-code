fn pow2(k:int) -> int =
  k == 0 ? 1 : k == 1 ? 2 : k == 2 ? 4 : k == 3 ? 8 :
  k == 4 ? 16 : k == 5 ? 32 : k == 6 ? 64 : k == 7 ? 128 :
  k == 8 ? 256 : k == 9 ? 512 : k == 10 ? 1024 : k == 11 ? 2048 :
  k == 12 ? 4096 : k == 13 ? 8192 : k == 14 ? 16384 : k == 15 ? 32768 :
  k == 16 ? 65536 : k == 17 ? 131072 : k == 18 ? 262144 : k == 19 ? 524288 :
  k == 20 ? 1048576 : k == 21 ? 2097152 : k == 22 ? 4194304 : k == 23 ? 8388608 :
  k == 24 ? 16777216 : k == 25 ? 33554432 : k == 26 ? 67108864 : k == 27 ? 134217728 :
  k == 28 ? 268435456 : k == 29 ? 536870912 : k == 30 ? 1073741824 :
  k == 31 ? 2147483648 : 0;
fn is_pow2(m:int) -> int =
  m < 1 ? 0 :
  m == 1 ? 1 : m == 2 ? 1 : m == 4 ? 1 : m == 8 ? 1 :
  m == 16 ? 1 : m == 32 ? 1 : m == 64 ? 1 : m == 128 ? 1 :
  m == 256 ? 1 : m == 512 ? 1 : m == 1024 ? 1 : m == 2048 ? 1 :
  m == 4096 ? 1 : m == 8192 ? 1 : m == 16384 ? 1 : m == 32768 ? 1 :
  m == 65536 ? 1 : m == 131072 ? 1 : m == 262144 ? 1 : m == 524288 ? 1 :
  m == 1048576 ? 1 : m == 2097152 ? 1 : m == 4194304 ? 1 : m == 8388608 ? 1 :
  m == 16777216 ? 1 : m == 33554432 ? 1 : m == 67108864 ? 1 : m == 134217728 ? 1 :
  m == 268435456 ? 1 : m == 536870912 ? 1 : m == 1073741824 ? 1 : m == 2147483648 ? 1 : 0;
fn q32_1(x:int, s:int, q:int) -> int = x >= s ? q + 1 : q;
fn q32_2(x:int, s:int, q:int) -> int =
  q32_1(x >= s * 2 ? x - s * 2 : x, s, x >= s * 2 ? q + 2 : q);
fn q32_4(x:int, s:int, q:int) -> int =
  q32_2(x >= s * 4 ? x - s * 4 : x, s, x >= s * 4 ? q + 4 : q);
fn q32_8(x:int, s:int, q:int) -> int =
  q32_4(x >= s * 8 ? x - s * 8 : x, s, x >= s * 8 ? q + 8 : q);
fn q32(x:int, s:int) -> int =
  q32_8(x >= s * 16 ? x - s * 16 : x, s, x >= s * 16 ? 16 : 0);
fn div256_s0(x:int, q:int) -> int = q + q32(x, 256);
fn div256_s1(x:int, q:int) -> int = div256_s0(x - q32(x, 8192) * 8192, q + q32(x, 8192) * 32);
fn div256_s2(x:int, q:int) -> int = div256_s1(x - q32(x, 262144) * 262144, q + q32(x, 262144) * 1024);
fn div256_s3(x:int, q:int) -> int = div256_s2(x - q32(x, 8388608) * 8388608, q + q32(x, 8388608) * 32768);
fn div256_s4(x:int, q:int) -> int = div256_s3(x - q32(x, 268435456) * 268435456, q + q32(x, 268435456) * 1048576);
fn mod256(x:int) -> int = x - div256_s4(x, 0) * 256;
fn div64k_s0(x:int, q:int) -> int = q + q32(x, 65536);
fn div64k_s1(x:int, q:int) -> int = div64k_s0(x - q32(x, 2097152) * 2097152, q + q32(x, 2097152) * 32);
fn div64k_s2(x:int, q:int) -> int = div64k_s1(x - q32(x, 67108864) * 67108864, q + q32(x, 67108864) * 1024);
fn div64k_s3(x:int, q:int) -> int = div64k_s2(x - q32(x, 2147483648) * 2147483648, q + q32(x, 2147483648) * 32768);
fn mod64k(x:int) -> int = x - div64k_s3(x, 0) * 65536;
fn is_even_u32(x:int) -> int = mod256(x) == 0 ? 1 : is_even_b(mod256(x));
fn is_even_b(y:int) -> int =
  y >= 128 ? is_even_b2(y - 128) : is_even_b2(y);
fn is_even_b2(y:int) -> int =
  y >= 64 ? is_even_b3(y - 64) : is_even_b3(y);
fn is_even_b3(y:int) -> int =
  y >= 32 ? is_even_b4(y - 32) : is_even_b4(y);
fn is_even_b4(y:int) -> int =
  y >= 16 ? is_even_b5(y - 16) : is_even_b5(y);
fn is_even_b5(y:int) -> int =
  y >= 8 ? is_even_b6(y - 8) : is_even_b6(y);
fn is_even_b6(y:int) -> int =
  y >= 4 ? is_even_b7(y - 4) : is_even_b7(y);
fn is_even_b7(y:int) -> int =
  y >= 2 ? (y - 2 == 0 ? 1 : 0) : (y == 0 ? 1 : 0);
fn inv_step8(odd:int, inv:int) -> int = mod256(inv * (256 + 2 - mod256(odd * inv)));
fn machine_inv_odd8(odd:int) -> int =
  inv_step8(odd, inv_step8(odd, inv_step8(odd, 1)));
fn inv_step16(odd:int, inv:int) -> int = mod64k(inv * (65536 + 2 - mod64k(odd * inv)));
fn machine_inv_odd16(odd:int) -> int =
  inv_step16(odd, inv_step16(odd, inv_step16(odd, inv_step16(odd, 1))));
fn scale_valid(scale:int, shift:int, width:int) -> int =
  scale <= 0 ? 0 : shift >= width ? 0 : 1;
fn scale_bits(width:int, shift:int) -> int = width >= shift ? width - shift : 0;
fn residue_class_kind(modulus:int, residue:int, size:int) -> int =
  modulus < 2 ? 0 :
  modulus >= size ? 0 :
  residue < 0 ? 0 :
  residue >= modulus ? 0 :
  is_pow2(modulus) != 0 ? 1 :
  is_even_u32(modulus) != 0 ? 2 : 3;
fn residue_pow2_mask(modulus:int) -> int = modulus > 0 ? modulus - 1 : 0;
fn residue_image_valid(modulus:int, residue:int, size:int) -> int =
  modulus < 3 ? 0 :
  modulus >= size ? 0 :
  is_even_u32(modulus) != 0 ? 0 :
  residue < 0 ? 0 :
  residue >= modulus ? 0 : 1;
fn quotient_need_mul(inv:int) -> int = inv == 1 ? 0 : 1;
fn finish_ret_len(target:int) -> int =
  target == 0 ? 1 : target == 1 ? 2 : target == 2 ? 4 : 0;
fn finish_added_insns(target:int, width:int, signed:int, shift:int) -> int =
  shift == 0 ? (target == 0 ? (width == 32 ? (signed != 0 ? 1 : 0) : 0) : 0) :
  target == 0 ? (width == 32 ? (signed != 0 ? 2 : 1) : 1) :
  target == 1 ? 1 :
  target == 2 ? 1 : 0;
fn finish_tail_bytes(target:int, width:int, signed:int, shift:int) -> int =
  target == 0 ? (shift > 0 ? (width == 64 ? 4 : 3) : 0) + (width == 32 ? (signed != 0 ? 3 : 0) : 0) :
  target == 1 ? (shift > 0 ? 2 : 0) :
  target == 2 ? (shift > 0 ? 4 : 0) : 0;
fn finish_x86_op(signed:int) -> int = signed != 0 ? 248 : 232;
fn finish_thumb16(signed:int, shift:int) -> int =
  shift == 0 ? 0 : (signed != 0 ? 4096 : 2048) + shift * 64;
fn finish_rv32(signed:int, shift:int) -> int =
  shift == 0 ? 0 : (signed != 0 ? 1073741824 : 0) + shift * 1048576 + 349459;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? pow2(a) :
  op == 1 ? is_pow2(a) :
  op == 2 ? mod256(a) :
  op == 3 ? mod64k(a) :
  op == 4 ? is_even_u32(a) :
  op == 5 ? machine_inv_odd8(a) :
  op == 6 ? machine_inv_odd16(a) :
  op == 7 ? scale_valid(a, b, c) :
  op == 8 ? scale_bits(a, b) :
  op == 9 ? residue_class_kind(a, b, c) :
  op == 10 ? residue_pow2_mask(a) :
  op == 11 ? residue_image_valid(a, b, c) :
  op == 12 ? quotient_need_mul(a) :
  op == 13 ? finish_ret_len(a) :
  op == 14 ? finish_added_insns(a, b, c, d) :
  op == 15 ? finish_tail_bytes(a, b, c, d) :
  op == 16 ? finish_x86_op(a) :
  op == 17 ? finish_thumb16(a, b) :
  op == 18 ? finish_rv32(a, b) : 0;
