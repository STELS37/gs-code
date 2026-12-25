// Pure-GS Zero-Libc Core: gs_compiler_codegen_pure
// Ports 100% of the deterministic codegen, SMT-LIB bit-vector, and ISA encoding
// logic from selfhost-pure-gs/src-clusters/compiler-codegen/gs_compiler_codegen.c.
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 0 --scalars 16 --scalar-result
// ABI: 16 i64 LE scalars on stdin (s0=op, s1..s15=args) -> 1 i64 LE scalar on stdout.
// Note: ELF file I/O (openat/fstat/read) + SHA-256 remain in gs_compiler_codegen.elf until
// pure-GS CLI/FS bindings replace the mode=0 gate contract in gs_src_clusters_gate.c.

fn cc_target_info(tid:int, field:int) -> int =
  (tid == 0) ? (
    (field == 0) ? 64 :
    (field == 1) ? 64 :
    (field == 2) ? 1 :
    (field == 3) ? 16 :
    (field == 4) ? 8 :
    (field == 5) ? 8 :
    (field == 6) ? 2147483632 :
    (field == 7) ? 0 : (0 - 1)
  ) : (tid == 1) ? (
    (field == 0) ? 32 :
    (field == 1) ? 32 :
    (field == 2) ? 2 :
    (field == 3) ? 8 :
    (field == 4) ? 0 :
    (field == 5) ? 0 :
    (field == 6) ? 4096 :
    (field == 7) ? 0 : (0 - 1)
  ) : (tid == 2) ? (
    (field == 0) ? 32 :
    (field == 1) ? 32 :
    (field == 2) ? 4 :
    (field == 3) ? 16 :
    (field == 4) ? 0 :
    (field == 5) ? 0 :
    (field == 6) ? 2032 :
    (field == 7) ? 10 : (0 - 1)
  ) : (0 - 1);

fn cc_bv_mask(w:int) -> int =
  (w >= 64) ? (0 - 1) : ((1 << w) - 1);

fn cc_bv_signbit(w:int) -> int =
  1 << (w - 1);

fn cc_bv_signed(x:int, w:int) -> int =
  (w == 64) ? x :
  (((x & cc_bv_mask(w)) & cc_bv_signbit(w)) != 0)
    ? ((x & cc_bv_mask(w)) | ((0 - 1) ^ cc_bv_mask(w)))
    : (x & cc_bv_mask(w));

fn cc_u64_lt(a:int, b:int) -> int =
  ((a ^ b) < 0) ? ((a < 0) ? 0 : 1) : ((a < b) ? 1 : 0);

fn cc_u64_lshr(a:int, sh:int) -> int =
  (sh == 0) ? a :
  (sh >= 64) ? 0 :
  ((a >= 0) ? (a >> sh) : (((a >> 1) & 9223372036854775807) >> (sh - 1)));

fn cc_bv_word(w:int, bop:int, a:int, b:int) -> int =
  (w < 1 || w > 64) ? (0 - 1) :
  cc_bv_word_m(w, bop, a & cc_bv_mask(w), b & cc_bv_mask(w), cc_bv_mask(w));

fn cc_bv_word_m(w:int, bop:int, ua:int, ub:int, m:int) -> int =
  (bop == 0) ? ua :
  (bop == 1) ? cc_bv_signed(ua, w) :
  (bop == 2) ? ((0 - ua) & m) :
  (bop == 3) ? (((0 - 1) ^ ua) & m) :
  (bop == 4) ? ((ua + ub) & m) :
  (bop == 5) ? ((ua - ub) & m) :
  (bop == 6) ? ((ua * ub) & m) :
  (bop == 7) ? ((ua & ub) & m) :
  (bop == 8) ? ((ua | ub) & m) :
  (bop == 9) ? ((ua ^ ub) & m) :
  (bop == 10) ? (cc_u64_lt(ub, w) == 0 ? 0 : ((ua << ub) & m)) :
  (bop == 11) ? (cc_u64_lt(ub, w) == 0 ? 0 : (cc_u64_lshr(ua, ub) & m)) :
  (bop == 12) ? (cc_u64_lt(ub, w) == 0 ? ((cc_bv_signed(ua, w) < 0) ? m : 0) : ((cc_bv_signed(ua, w) >> ub) & m)) :
  (bop == 13) ? cc_u64_lt(ua, ub) :
  (bop == 14) ? ((cc_bv_signed(ua, w) < cc_bv_signed(ub, w)) ? 1 : 0) :
  (0 - 1);

fn cc_x86_rex_raw(width:int, r:int, b:int, x:int) -> int =
  64 + ((width == 64) ? 8 : 0) + ((r >= 8) ? 4 : 0) + ((b >= 8) ? 1 : 0) + ((x >= 8) ? 2 : 0);

fn cc_x86_rex(width:int, r:int, b:int, x:int) -> int =
  (cc_x86_rex_raw(width, r, b, x) == 64) ? 0 : cc_x86_rex_raw(width, r, b, x);

fn cc_x86_modrm(r:int, b:int) -> int =
  192 + ((r & 7) << 3) + (b & 7);

fn cc_x86_mov(width:int, dst:int, src:int) -> int =
  ((width != 32 && width != 64) || dst < 0 || dst > 15 || src < 0 || src > 15) ? (0 - 1) :
  (dst == src) ? 0 :
  (cc_x86_rex(width, src, dst, 0) != 0)
    ? ((3 << 32) | cc_x86_rex(width, src, dst, 0) | (137 << 8) | (cc_x86_modrm(src, dst) << 16))
    : ((2 << 32) | 137 | (cc_x86_modrm(src, dst) << 8));

fn cc_x86_const_len(width:int, dst:int) -> int =
  ((width != 32 && width != 64) || dst < 0 || dst > 15) ? (0 - 1) :
  (((cc_x86_rex(width, 0, dst, 0) != 0) ? 1 : 0) + 1 + (width / 8));

fn cc_x86_const_byte(width:int, dst:int, val:int, idx:int) -> int =
  ((width != 32 && width != 64) || dst < 0 || dst > 15 || idx < 0 || idx >= cc_x86_const_len(width, dst)) ? (0 - 1) :
  cc_x86_const_byte_h(
    cc_x86_rex(width, 0, dst, 0),
    (cc_x86_rex(width, 0, dst, 0) != 0) ? 1 : 0,
    184 + (dst & 7),
    val,
    idx
  );

fn cc_x86_const_byte_h(rex:int, has_rex:int, op:int, val:int, idx:int) -> int =
  (has_rex != 0 && idx == 0) ? rex :
  (idx == has_rex) ? op :
  (cc_u64_lshr(val, (idx - has_rex - 1) * 8) & 255);

fn cc_x86_lea_mode(disp:int) -> int =
  (disp == 0) ? 0 : ((disp >= (0 - 128) && disp <= 127) ? 1 : 2);

fn cc_x86_lea_ib(disp:int) -> int =
  (disp == 0) ? 0 : ((disp >= (0 - 128) && disp <= 127) ? 1 : 4);

fn cc_x86_lea_len(width:int, dst:int, base:int, disp:int) -> int =
  ((width != 32 && width != 64) || dst < 0 || dst > 15 || base < 0 || base > 15 || disp < (0 - 2147483648) || disp > 2147483647) ? (0 - 1) :
  (((cc_x86_rex(width, dst, base, 0) != 0) ? 1 : 0) + 2 + cc_x86_lea_ib(disp));

fn cc_x86_lea_byte(width:int, dst:int, base:int, disp:int, idx:int) -> int =
  (idx < 0 || idx >= cc_x86_lea_len(width, dst, base, disp)) ? (0 - 1) :
  cc_x86_lea_byte_h(
    cc_x86_rex(width, dst, base, 0),
    (cc_x86_rex(width, dst, base, 0) != 0) ? 1 : 0,
    (cc_x86_lea_mode(disp) << 6) | (cc_x86_modrm(dst, base) & 63),
    disp,
    idx
  );

fn cc_x86_lea_byte_h(rex:int, has_rex:int, modrm:int, disp:int, idx:int) -> int =
  (has_rex != 0 && idx == 0) ? rex :
  (idx == has_rex) ? 141 :
  (idx == (has_rex + 1)) ? modrm :
  (cc_u64_lshr(disp, (idx - has_rex - 2) * 8) & 255);

fn cc_rv_itype(opcode:int, funct:int, rd:int, rs:int, imm:int) -> int =
  (((imm & 4095) << 20) | ((rs & 31) << 15) | ((funct & 7) << 12) | ((rd & 31) << 7) | (opcode & 127)) & 4294967295;

fn cc_rv_rtype(funct7:int, rd:int, rs1:int, rs2:int) -> int =
  (((funct7 & 127) << 25) | ((rs2 & 31) << 20) | ((rs1 & 31) << 15) | ((rd & 31) << 7) | 51) & 4294967295;

fn cc_rv32_v(val:int) -> int =
  cc_bv_signed(val & 4294967295, 32);

fn cc_rv32_high(v:int) -> int =
  (v + 2048) >> 12;

fn cc_rv32_low(v:int) -> int =
  v - (cc_rv32_high(v) << 12);

fn cc_rv32_const_n(dst:int, val:int) -> int =
  (dst < 0 || dst > 31) ? (0 - 1) :
  (cc_rv32_v(val) >= (0 - 2048) && cc_rv32_v(val) <= 2047) ? 1 :
  (cc_rv32_low(cc_rv32_v(val)) == 0) ? 1 : 2;

fn cc_rv32_const_w0(dst:int, val:int) -> int =
  (dst < 0 || dst > 31) ? (0 - 1) :
  (cc_rv32_v(val) >= (0 - 2048) && cc_rv32_v(val) <= 2047)
    ? cc_rv_itype(19, 0, dst, 0, cc_rv32_v(val))
    : ((((cc_rv32_high(cc_rv32_v(val)) & 1048575) << 12) | (dst << 7) | 55) & 4294967295);

fn cc_rv32_const_w1(dst:int, val:int) -> int =
  (dst < 0 || dst > 31) ? (0 - 1) :
  (cc_rv32_const_n(dst, val) < 2) ? 0 :
  cc_rv_itype(19, 0, dst, dst, cc_rv32_low(cc_rv32_v(val)));

fn cc_thumb_move_hw(dst:int, src:int) -> int =
  (dst < 0 || dst > 15 || src < 0 || src > 15) ? (0 - 1) :
  (17920 | ((dst & 8) << 4) | (src << 3) | (dst & 7));

fn cc_thumb_movw(r:int, imm16:int, op_base:int) -> int =
  (op_base | (((imm16 >> 11) & 1) << 10) | ((imm16 >> 12) & 15));

fn cc_thumb_movw_lo(r:int, imm16:int) -> int =
  ((((imm16 >> 8) & 7) << 12) | (r << 8) | (imm16 & 255));

fn cc_thumb_const_n(r:int, v:int) -> int =
  (r < 0 || r > 15) ? (0 - 1) :
  (r < 8 && (v & 4294967295) <= 255) ? 1 :
  (((v & 4294967295) >> 16) == 0) ? 2 : 4;

fn cc_thumb_const_hw(r:int, v:int, idx:int) -> int =
  (r < 0 || r > 15 || idx < 0 || idx >= cc_thumb_const_n(r, v)) ? (0 - 1) :
  (r < 8 && (v & 4294967295) <= 255) ? (8192 | (r << 8) | (v & 255)) :
  (idx == 0) ? cc_thumb_movw(r, v & 65535, 62016) :
  (idx == 1) ? cc_thumb_movw_lo(r, v & 65535) :
  (idx == 2) ? cc_thumb_movw(r, (v & 4294967295) >> 16, 62144) :
  cc_thumb_movw_lo(r, (v & 4294967295) >> 16);

fn cc_elf64_header_check(magic_le32:int, ei_class:int, ei_data:int, size:int) -> int =
  (magic_le32 == 1179403647 && ei_class == 2 && ei_data == 1 && size >= 64 && size <= 131072) ? 1 : 0;

fn cc_selftest() -> int =
  (cc_target_info(0, 0) == 64 && cc_target_info(0, 6) == 2147483632 &&
   cc_target_info(1, 0) == 32 && cc_target_info(1, 6) == 4096 &&
   cc_target_info(2, 7) == 10 && cc_target_info(9, 0) == (0 - 1) &&
   cc_bv_signed(4294967295, 32) == (0 - 1) &&
   cc_bv_signed(127, 8) == 127 &&
   cc_bv_signed(128, 8) == (0 - 128) &&
   cc_bv_word(8, 4, 255, 1) == 0 &&
   cc_bv_word(8, 12, 128, 1) == 192 &&
   cc_bv_word(32, 13, 4294967295, 1) == 0 &&
   cc_bv_word(32, 14, 4294967295, 1) == 1 &&
   cc_x86_modrm(6, 7) == 247 &&
   cc_x86_rex(64, 0, 8, 0) == 73 &&
   cc_x86_mov(64, 7, 7) == 0 &&
   cc_rv_rtype(0, 10, 11, 12) == 12944691 &&
   cc_rv32_const_n(10, 42) == 1 &&
   cc_rv32_const_n(10, 65537) == 2 &&
   cc_thumb_move_hw(0, 1) == 17928 &&
   cc_thumb_const_n(0, 255) == 1 &&
   cc_thumb_const_n(0, 4660) == 2 &&
   cc_thumb_const_n(0, 305419896) == 4 &&
   cc_elf64_header_check(1179403647, 2, 1, 27904) == 1 &&
   cc_elf64_header_check(0, 2, 1, 27904) == 0) ? 1 : 0;

fn main(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? cc_target_info(s1, s2) :
  (s0 == 1) ? cc_bv_word(s1, s2, s3, s4) :
  (s0 == 2) ? cc_x86_rex(s1, s2, s3, s4) :
  (s0 == 3) ? cc_x86_modrm(s1, s2) :
  (s0 == 4) ? cc_x86_mov(s1, s2, s3) :
  (s0 == 5) ? cc_x86_const_len(s1, s2) :
  (s0 == 6) ? cc_x86_const_byte(s1, s2, s3, s4) :
  (s0 == 7) ? cc_x86_lea_len(s1, s2, s3, s4) :
  (s0 == 8) ? cc_x86_lea_byte(s1, s2, s3, s4, s5) :
  (s0 == 9) ? cc_rv_itype(s1, s2, s3, s4, s5) :
  (s0 == 10) ? cc_rv_rtype(s1, s2, s3, s4) :
  (s0 == 11) ? cc_rv32_const_n(s1, s2) :
  (s0 == 12) ? cc_rv32_const_w0(s1, s2) :
  (s0 == 13) ? cc_rv32_const_w1(s1, s2) :
  (s0 == 14) ? cc_thumb_move_hw(s1, s2) :
  (s0 == 15) ? cc_thumb_const_n(s1, s2) :
  (s0 == 16) ? cc_thumb_const_hw(s1, s2, s3) :
  (s0 == 17) ? cc_elf64_header_check(s1, s2, s3, s4) :
  (s0 == 99) ? cc_selftest() :
  (0 - 1);
