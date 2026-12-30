import "gs_a64_enc_common.gs"
// tools/gs-canon/gs_multiarch_frontend_lower.gs
// Contour 4 / Mission 4.3: Real pure-GS frontend -> multi-function common IR -> {x86_64, aarch64, wasm32}.
// Opens & parses std/hash_noncrypto.gs directly from disk (sys_openat/sys_read), extracts live integer
// definitions (offset & prime), lowers them into a 3-function common IR buffer with local
// buffers, conditional branches, and unified non-libc error contract (0, 11, 12, 13; 14=parse fail).
// Compile: scripts/gs-selfhost-compile.sh tools/gs-canon/gs_multiarch_frontend_lower.gs <out.elf> --cli

/// gs_multiarch_frontend_lower: fe u8 [effect(mmap)] (b, o) -> int = buf_byte(b, o) & 255;.
effect(mmap) fn fe_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// gs_multiarch_frontend_lower: fe sb [effect(mmap)] (b, o, v) -> int = buf_set_byte(b, o, v & 255);.
effect(mmap) fn fe_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// gs_multiarch_frontend_lower: fe eb [effect(mmap)] (b, o, v) -> int = let _0 = fe_sb(b, o, v) in o + 1 + (_0 & 0);.
effect(mmap) fn fe_eb(b:int, o:int, v:int) -> int = let _0 = fe_sb(b, o, v) in o + 1 + (_0 & 0);
/// gs_multiarch_frontend_lower: fe b2 [effect(mmap)] (b, o, x0, x1) -> int = let o1 = fe_eb(b, o, x0) in fe_eb(b, o1, x1);.
effect(mmap) fn fe_b2(b:int, o:int, x0:int, x1:int) -> int = let o1 = fe_eb(b, o, x0) in fe_eb(b, o1, x1);
/// gs_multiarch_frontend_lower: fe b3 [effect(mmap)] (b, o, x0, x1, ...) -> int = let o1 = fe_b2(b, o, x0, x1) in fe_eb(b, o1, x2);.
effect(mmap) fn fe_b3(b:int, o:int, x0:int, x1:int, x2:int) -> int = let o1 = fe_b2(b, o, x0, x1) in fe_eb(b, o1, x2);
/// gs_multiarch_frontend_lower: fe b4 [effect(mmap)] (b, o, x0, x1, ...) -> int = let o1 = fe_b2(b, o, x0, x1) in fe_b2(b, o1, x2, x3);.
effect(mmap) fn fe_b4(b:int, o:int, x0:int, x1:int, x2:int, x3:int) -> int = let o1 = fe_b2(b, o, x0, x1) in fe_b2(b, o1, x2, x3);
/// gs_multiarch_frontend_lower: fe b5 [effect(mmap)] (b, o, x0, x1, x2, x34) -> int = let o1 = fe_b4(b, o, x0, x1, x2, x34 & 255) in fe_eb(b, o1, (x34 >> 8) & 255);.
effect(mmap) fn fe_b5(b:int, o:int, x0:int, x1:int, x2:int, x34:int) -> int = let o1 = fe_b4(b, o, x0, x1, x2, x34 & 255) in fe_eb(b, o1, (x34 >> 8) & 255);

/// gs_multiarch_frontend_lower: fe p16 [effect(mmap)] (b, o, v) -> int = let _0 = fe_sb(b, o, v & 255) in let _1 = fe_sb(b, o + 1, (v >> 8) & 255) in (_0 + _1) & 0;.
effect(mmap) fn fe_p16(b:int, o:int, v:int) -> int = let _0 = fe_sb(b, o, v & 255) in let _1 = fe_sb(b, o + 1, (v >> 8) & 255) in (_0 + _1) & 0;
/// gs_multiarch_frontend_lower: fe p32 [effect(mmap)] (b, o, v) -> int = let _0 = fe_p16(b, o, v & 65535) in let _1 = fe_p16(b, o + 2, (v >> 16) & 65535) in (_0 + _1) & 0;.
effect(mmap) fn fe_p32(b:int, o:int, v:int) -> int = let _0 = fe_p16(b, o, v & 65535) in let _1 = fe_p16(b, o + 2, (v >> 16) & 65535) in (_0 + _1) & 0;
/// gs_multiarch_frontend_lower: fe p64 [effect(mmap)] (b, o, v) -> int = let _0 = fe_p32(b, o, v & 4294967295) in let _1 = fe_p32(b, o + 4, (v >> 32) & 4294967295) in (_0 + _1) & 0;.
effect(mmap) fn fe_p64(b:int, o:int, v:int) -> int = let _0 = fe_p32(b, o, v & 4294967295) in let _1 = fe_p32(b, o + 4, (v >> 32) & 4294967295) in (_0 + _1) & 0;
/// gs_multiarch_frontend_lower: fe ew [effect(mmap)] (b, o, w) -> int = let _0 = fe_p32(b, o, w) in o + 4 + (_0 & 0);.
effect(mmap) fn fe_ew(b:int, o:int, w:int) -> int = let _0 = fe_p32(b, o, w) in o + 4 + (_0 & 0);
/// gs_multiarch_frontend_lower: fe g32 [effect(mmap)] (b, o) -> int = fe_u8(b, o) | (fe_u8(b, o + 1) << 8) | (fe_u8(b, o + 2) << 16) | (fe_u8(b, o + 3) << 24);.
effect(mmap) fn fe_g32(b:int, o:int) -> int = fe_u8(b, o) | (fe_u8(b, o + 1) << 8) | (fe_u8(b, o + 2) << 16) | (fe_u8(b, o + 3) << 24);
/// gs_multiarch_frontend_lower: fe zero s [effect(mmap)] (dst, i, _u) -> int = let _w = fe_sb(dst, i, 0) in dst + (_w & 0);.
effect(mmap) fn fe_zero_s(dst:int, i:int, _u:int) -> int = let _w = fe_sb(dst, i, 0) in dst + (_w & 0);
/// gs_multiarch_frontend_lower: fe zero [effect(mmap)] (b, n) -> int = (n <= 0) ? 0 : (iterate(fe_zero_s, n, b, 0) & 0);.
effect(mmap) fn fe_zero(b:int, n:int) -> int = (n <= 0) ? 0 : (iterate(fe_zero_s, n, b, 0) & 0);

// ---- Real Pure-GS Frontend Parser for `fn <name>() -> int = <decimal>;` ----
/// gs_multiarch_frontend_lower: fe is digit [effect(mmap)] (c) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;.
effect(mmap) fn fe_is_digit(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;

// Scans buffer [0..len) collecting decimal literals following "= " on lines starting with "fn ".
// Writes found values into out_vals (32-bit LE each) and count at st+12.
/// gs_multiarch_frontend_lower: fe parse s [effect(mmap)] (st, i, ctx) -> int =.
effect(mmap) fn fe_parse_s(st:int, i:int, ctx:int) -> int =
  let src = fe_g32(ctx, 0) | (fe_g32(ctx, 4) << 32) in
  let slen = fe_g32(ctx, 8) in
  let outv = fe_g32(ctx, 16) | (fe_g32(ctx, 20) << 32) in
  let mode = fe_g32(st, 0) in   // 0=bol/scan, 1=wait_eq, 2=wait_digit, 3=in_num
  let acc = fe_g32(st, 4) in
  let cnt = fe_g32(st, 8) in
  let c = (i < slen) ? fe_u8(src, i) : 10 in
  let is_d = fe_is_digit(c) in
  // Check start of "fn " (102, 110, 32)
  let at_fn = ((mode == 0) && (i + 2 < slen) && (fe_u8(src, i) == 102) && (fe_u8(src, i + 1) == 110) && (fe_u8(src, i + 2) == 32)) ? 1 : 0 in
  let m1 = (at_fn != 0) ? 1 :
           ((mode == 1) && (c == 61)) ? 2 :
           ((mode == 1) && (c == 10)) ? 0 :
           ((mode == 2) && (is_d != 0)) ? 3 :
           ((mode == 2) && (c == 10)) ? 0 :
           ((mode == 3) && (is_d == 0)) ? 0 : mode in
  let nacc = ((mode == 2) && (is_d != 0)) ? (c - 48) :
             ((mode == 3) && (is_d != 0)) ? (acc * 10 + (c - 48)) :
             ((mode == 3) && (is_d == 0)) ? 0 : acc in
  let emit = ((mode == 3) && (is_d == 0) && (cnt < 8)) ? 1 : 0 in
  let _we = (emit != 0) ? fe_p32(outv, cnt * 4, acc) : 0 in
  let ncnt = (emit != 0) ? (cnt + 1) : cnt in
  let _0 = fe_p32(st, 0, m1) in
  let _1 = fe_p32(st, 4, nacc) in
  let _2 = fe_p32(st, 8, ncnt) in
  st + ((_we + _0 + _1 + _2) & 0);

/// gs_multiarch_frontend_lower: fe parse module [effect(mmap)] (src, slen, outv, st) -> int =.
effect(mmap) fn fe_parse_module(src:int, slen:int, outv:int, st:int) -> int =
  let _z = fe_zero(st, 64) in
  let _0 = fe_p64(st, 32, src) in
  let _1 = fe_p32(st, 40, slen) in
  let _2 = fe_p64(st, 48, outv) in
  let _r = iterate(fe_parse_s, slen + 1, st + ((_z + _0 + _1 + _2) & 0), st + 32) in
  fe_g32(_r, 8);

// Packet data (16 bytes): "GSF1" + "STD-FRONTEND"
/// gs_multiarch_frontend_lower: fe fill data [effect(mmap)] (b) -> int =.
effect(mmap) fn fe_fill_data(b:int) -> int =
  let _0 = fe_b4(b, 0, 71, 83, 70, 49) in
  let _1 = fe_b4(b, _0, 83, 84, 68, 45) in
  let _2 = fe_b4(b, _1, 70, 82, 79, 78) in
  let _3 = fe_b4(b, _2, 84, 69, 78, 68) in _3 & 0;

// Common multi-function IR (16B/insn: op, dst, a, b)
/// gs_multiarch_frontend_lower: fe ins [effect(mmap)] (ir, idx, op, dst, ...) -> int =.
effect(mmap) fn fe_ins(ir:int, idx:int, op:int, dst:int, a:int, b:int) -> int =
  let o = idx * 16 in
  let _0 = fe_p32(ir, o, op) in let _1 = fe_p32(ir, o + 4, dst) in
  let _2 = fe_p32(ir, o + 8, a) in let _3 = fe_p32(ir, o + 12, b) in
  idx + 1 + ((_0 + _1 + _2 + _3) & 0);

/// gs_multiarch_frontend_lower: fe lower ir [effect(mmap)] (ir, cap, basis, prime) -> int =.
effect(mmap) fn fe_lower_ir(ir:int, cap:int, basis:int, prime:int) -> int =
  let i0 = fe_ins(ir, 0, 10, 0, 71, 12) in     // magic[0] == 'G'
  let i1 = fe_ins(ir, i0, 10, 1, 83, 12) in    // magic[1] == 'S'
  let i2 = fe_ins(ir, i1, 10, 2, 70, 12) in    // magic[2] == 'F'
  let i3 = fe_ins(ir, i2, 10, 3, 49, 12) in    // magic[3] == '1'
  let i4 = fe_ins(ir, i3, 11, 0, basis, 0) in  // parsed from std/hash_noncrypto.gs
  let i5 = fe_ins(ir, i4, 12, 0, 0, 0) in
  let i6 = fe_ins(ir, i5, 13, 0, cap, prime) in // parsed from std/hash_noncrypto.gs
  let i7 = fe_ins(ir, i6, 14, 0, 0, 0) in
  let i8 = fe_ins(ir, i7, 15, 0, 13, 0) in
  let i9 = fe_ins(ir, i8, 16, 0, 0, 0) in
  let ia = fe_ins(ir, i9, 16, 1, 0, 0) in
  fe_ins(ir, ia, 17, 0, 0, 0);

// Consumer 1: Pure-GS IR Interpreter (reads basis & prime straight out of IR!)
/// gs_multiarch_frontend_lower: fe oracle magic [effect(mmap)] (data, local, idx, exp) -> int =.
effect(mmap) fn fe_oracle_magic(data:int, local:int, idx:int, exp:int) -> int =
  let b = fe_u8(data, idx) in let _w = fe_sb(local, idx, b) in
  let v = fe_u8(local, idx + (_w & 0)) in (v == exp) ? 0 : 12;

/// gs_multiarch_frontend_lower: fe oracle hstep [effect(mmap)] (st, _i, ctx) -> int =.
effect(mmap) fn fe_oracle_hstep(st:int, _i:int, ctx:int) -> int =
  let err = fe_g32(st, 12) in let idx = fe_g32(st, 4) in let end_i = fe_g32(st, 8) in
  let cap = fe_g32(ctx, 8) in let prime = fe_g32(ctx, 12) in let h = fe_g32(st, 0) in
  let data = fe_g32(ctx, 0) | (fe_g32(ctx, 4) << 32) in let local = ctx + 16 in
  let oob = ((err == 0) && (idx < end_i) && (idx >= cap)) ? 1 : 0 in
  let act = ((err == 0) && (idx < end_i) && (idx < cap)) ? 1 : 0 in
  let b = (act != 0) ? fe_u8(data, idx) : 0 in
  let _wl = (act != 0) ? fe_sb(local, 0, b) : 0 in
  let lb = (act != 0) ? fe_u8(local, 0 + (_wl & 0)) : 0 in
  let nh = (act != 0) ? (((h ^ lb) * prime) & 4294967295) : h in
  let nidx = (act != 0) ? (idx + 1) : idx in
  let nerr = (oob != 0) ? 11 : err in
  let _0 = fe_p32(st, 0, nh) in let _1 = fe_p32(st, 4, nidx) in let _2 = fe_p32(st, 12, nerr) in
  st + ((_0 + _1 + _2) & 0);

/// gs_multiarch_frontend_lower: fe oracle run [effect(mmap)] (ir, data, start_i, end_i, ...) -> int =.
effect(mmap) fn fe_oracle_run(ir:int, data:int, start_i:int, end_i:int, exp_tag:int, st:int) -> int =
  let basis = fe_g32(ir, 4 * 16 + 8) in
  let cap = fe_g32(ir, 6 * 16 + 8) in
  let prime = fe_g32(ir, 6 * 16 + 12) in
  let m0 = fe_oracle_magic(data, st + 64, 0, fe_g32(ir, 0 * 16 + 8)) in
  let m1 = (m0 != 0) ? m0 : fe_oracle_magic(data, st + 64, 1, fe_g32(ir, 1 * 16 + 8)) in
  let m2 = (m1 != 0) ? m1 : fe_oracle_magic(data, st + 64, 2, fe_g32(ir, 2 * 16 + 8)) in
  let m3 = (m2 != 0) ? m2 : fe_oracle_magic(data, st + 64, 3, fe_g32(ir, 3 * 16 + 8)) in
  let _0 = fe_p32(st, 0, basis) in let _1 = fe_p32(st, 4, start_i) in
  let _2 = fe_p32(st, 8, end_i) in let _3 = fe_p32(st, 12, m3) in
  let _4 = fe_p64(st, 16, data) in let _5 = fe_p32(st, 24, cap) in let _6 = fe_p32(st, 28, prime) in
  let _r = iterate(fe_oracle_hstep, 32, st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0), st + 16) in
  let err = fe_g32(_r, 12) in let h = fe_g32(_r, 0) in
  (err != 0) ? (0 - err) : (((h & 255) != exp_tag) ? (0 - 13) : h);

// ELF64 header helper
/// gs_multiarch_frontend_lower: fe elf64 hdr [effect(mmap)] (b, mach, entry_off, filesz, ...) -> int =.
effect(mmap) fn fe_elf64_hdr(b:int, mach:int, entry_off:int, filesz:int, page:int) -> int =
  let _z = fe_zero(b, 120) in
  let _0 = fe_b4(b, 0 + (_z & 0), 127, 69, 76, 70) in
  let _1 = fe_b4(b, 4 + (_0 & 0), 2, 1, 1, 0) in
  let _2 = fe_p16(b, 16 + (_1 & 0), 2) in let _3 = fe_p16(b, 18, mach) in
  let _4 = fe_p32(b, 20, 1) in let _5 = fe_p64(b, 24, 4194304 + entry_off) in
  let _6 = fe_p64(b, 32, 64) in let _7 = fe_p16(b, 52, 64) in
  let _8 = fe_p16(b, 54, 56) in let _9 = fe_p16(b, 56, 1) in
  let _a = fe_p32(b, 64, 1) in let _b = fe_p32(b, 68, 5) in
  let _c = fe_p64(b, 72, 0) in let _d = fe_p64(b, 80, 4194304) in
  let _e = fe_p64(b, 88, 4194304) in let _f = fe_p64(b, 96, filesz) in
  let _g = fe_p64(b, 104, filesz) in let _h = fe_p64(b, 112, page) in
  (_2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _g + _h) & 0;

// AArch64 encoding helpers
/// gs_multiarch_frontend_lower: a64 and imm255 (rd, rn) -> int = 301997056 | (rn << 5) | rd;.
fn a64_and_imm255(rd:int, rn:int) -> int = 301997056 | (rn << 5) | rd;

// Consumer 2: IR -> AArch64 ELF64 (reads basis, prime, cap from IR!)
/// gs_multiarch_frontend_lower: fe a64 magic s [effect(mmap)] (st, i, ctx) -> int =.
effect(mmap) fn fe_a64_magic_s(st:int, i:int, ctx:int) -> int =
  let b = fe_g32(ctx, 0) | (fe_g32(ctx, 4) << 32) in
  let ir = fe_g32(ctx, 8) | (fe_g32(ctx, 12) << 32) in
  let o = fe_g32(st, 0) in let io = i * 16 in
  let op = fe_g32(ir, io) in let idx = fe_g32(ir, io + 4) in let exp = fe_g32(ir, io + 8) in
  let err = fe_g32(ir, io + 12) in
  let o1 = (op != 10) ? o : (
    let t0 = fe_ew(b, o, a64_ldrb_imm(5, 0, idx)) in
    let t1 = fe_ew(b, t0, a64_strb_imm(5, 31, idx)) in
    let t2 = fe_ew(b, t1, a64_ldrb_imm(6, 31, idx)) in
    let t3 = fe_ew(b, t2, a64_cmp_imm(6, exp)) in
    let t4 = fe_ew(b, t3, a64_bcond(0, 4)) in
    let t5 = fe_ew(b, t4, a64_movz(0, err)) in
    let t6 = fe_ew(b, t5, a64_add64_imm(31, 31, 16)) in
    fe_ew(b, t6, 3596551104)
  ) in
  let _u = fe_p32(st, 0, o1) in st + (_u & 0);

/// gs_multiarch_frontend_lower: fe emit aarch64 [effect(mmap)] (b, ir, n_ir, data, ...) -> int =.
effect(mmap) fn fe_emit_aarch64(b:int, ir:int, n_ir:int, data:int, exp_tag:int, st:int) -> int =
  let basis = fe_g32(ir, 4 * 16 + 8) in
  let cap = fe_g32(ir, 6 * 16 + 8) in
  let prime = fe_g32(ir, 6 * 16 + 12) in
  let o1 = fe_ew(b, 120, a64_sub64_imm(31, 31, 16)) in
  let _z = fe_zero(st, 32) in let _s0 = fe_p32(st, 0, o1) in
  let _s1 = fe_p64(st, 16, b) in let _s2 = fe_p64(st, 24, ir) in
  let _rm = iterate(fe_a64_magic_s, n_ir, st + ((_z + _s0 + _s1 + _s2) & 0), st + 16) in
  let o3 = fe_ew(b, fe_g32(_rm, 0), a64_movz(0, 0)) in
  let o4 = fe_ew(b, o3, a64_add64_imm(31, 31, 16)) in
  let o5 = fe_ew(b, o4, 3596551104) in
  let fn1_off = o5 in
  let p0 = fe_ew(b, o5, a64_sub64_imm(31, 31, 16)) in
  let p1 = fe_ew(b, p0, a64_movz(9, basis & 65535)) in
  let p2 = fe_ew(b, p1, a64_movk1(9, (basis >> 16) & 65535)) in
  let lp = p2 in
  let p3 = fe_ew(b, p2, a64_cmp_reg(1, 2)) in
  let b_done_p = p3 in let p4 = fe_ew(b, p3, 0) in
  let p5 = fe_ew(b, p4, a64_cmp_imm(1, cap)) in
  let b_oob_p = p5 in let p6 = fe_ew(b, p5, 0) in
  let p7 = fe_ew(b, p6, a64_ldrb_reg(5, 0, 1)) in
  let p8 = fe_ew(b, p7, a64_strb_imm(5, 31, 0)) in
  let p9 = fe_ew(b, p8, a64_ldrb_imm(6, 31, 0)) in
  let pa = fe_ew(b, p9, a64_eor_reg(9, 9, 6)) in
  let pb = fe_ew(b, pa, a64_movz(7, prime & 65535)) in
  let pc = fe_ew(b, pb, a64_movk1(7, (prime >> 16) & 65535)) in
  let pd = fe_ew(b, pc, a64_mul_reg(9, 9, 7)) in
  let pe = fe_ew(b, pd, a64_add_imm(1, 1, 1)) in
  let pf = fe_ew(b, pe, 335544320 | (((lp - pe) >> 2) & 67108863)) in
  let done_off = pf in
  let q0 = fe_ew(b, pf, a64_and_imm255(10, 9)) in
  let q1 = fe_ew(b, q0, a64_cmp_reg(10, 4)) in
  let q2 = fe_ew(b, q1, a64_bcond(0, 4)) in
  let q3 = fe_ew(b, q2, a64_movz(0, 13)) in
  let q4 = fe_ew(b, q3, a64_add64_imm(31, 31, 16)) in
  let q5 = fe_ew(b, q4, 3596551104) in
  let q6 = fe_ew(b, q5, a64_str_w_imm(9, 3, 0)) in
  let q7 = fe_ew(b, q6, a64_movz(0, 0)) in
  let q8 = fe_ew(b, q7, a64_add64_imm(31, 31, 16)) in
  let q9 = fe_ew(b, q8, 3596551104) in
  let oob_off = q9 in
  let r0 = fe_ew(b, q9, a64_movz(0, 11)) in
  let r1 = fe_ew(b, r0, a64_add64_imm(31, 31, 16)) in
  let r2 = fe_ew(b, r1, 3596551104) in
  let _pb1 = fe_p32(b, b_done_p, a64_bcond(2, (done_off - b_done_p) >> 2)) in
  let _pb2 = fe_p32(b, b_oob_p, a64_bcond(2, (oob_off - b_oob_p) >> 2)) in
  let fn2_off = r2 + ((_pb1 + _pb2) & 0) in
  let u0 = fe_ew(b, fn2_off, a64_sub64_imm(31, 31, 64)) in
  let u1 = fe_ew(b, u0, 4177526814 | (2 << 10) | (31 << 5)) in
  let u2 = fe_ew(b, u1, a64_mov64_reg(19, 0)) in
  let u3 = fe_ew(b, u2, a64_mov64_reg(20, 1)) in
  let u4 = fe_ew(b, u3, a64_mov64_reg(21, 2)) in
  let u5 = fe_ew(b, u4, a64_mov64_reg(22, 3)) in
  let u6 = fe_ew(b, u5, a64_mov64_reg(23, 4)) in
  let u7 = fe_ew(b, u6, a64_bl((120 - u6) >> 2)) in
  let u8 = fe_ew(b, u7, a64_cmp_imm(0, 0)) in
  let u9 = fe_ew(b, u8, a64_bcond(1, 7)) in
  let ua = fe_ew(b, u9, a64_mov64_reg(0, 19)) in
  let ub = fe_ew(b, ua, a64_mov64_reg(1, 20)) in
  let uc = fe_ew(b, ub, a64_mov64_reg(2, 21)) in
  let ud = fe_ew(b, uc, a64_mov64_reg(3, 22)) in
  let ue = fe_ew(b, ud, a64_mov64_reg(4, 23)) in
  let uf = fe_ew(b, ue, a64_bl((fn1_off - ue) >> 2)) in
  let ug = fe_ew(b, uf, 4181721118 | (2 << 10) | (31 << 5)) in
  let uh = fe_ew(b, ug, a64_add64_imm(31, 31, 64)) in
  let ui = fe_ew(b, uh, 3596551104) in
  let entry_off = ui in
  let x0 = fe_ew(b, ui, a64_sub64_imm(31, 31, 64)) in
  let x1 = fe_ew(b, x0, a64_movz64(0, 0)) in
  let x2 = fe_ew(b, x1, a64_add64_imm(1, 31, 16)) in
  let x3 = fe_ew(b, x2, a64_movz64(2, 1)) in
  let x4 = fe_ew(b, x3, a64_movz64(8, 63)) in
  let x5 = fe_ew(b, x4, 3556769793) in
  let x6 = fe_ew(b, x5, a64_ldrb_imm(24, 31, 16)) in
  let adr0_p = x6 in let x7 = fe_ew(b, x6, 0) in
  let x8 = fe_ew(b, x7, a64_movz(1, 4)) in
  let x9 = fe_ew(b, x8, a64_movz(2, cap)) in
  let xa = fe_ew(b, x9, a64_add64_imm(3, 31, 0)) in
  let xb = fe_ew(b, xa, a64_movz(4, exp_tag)) in
  let xc = fe_ew(b, xb, a64_cmp_imm(24, 49)) in
  let xd = fe_ew(b, xc, a64_bcond(1, 2)) in
  let xe = fe_ew(b, xd, a64_movz(2, cap + 8)) in
  let xf = fe_ew(b, xe, a64_cmp_imm(24, 50)) in
  let xg = fe_ew(b, xf, a64_bcond(1, 2)) in
  let xh = fe_ew(b, xg, a64_add64_imm(0, 0, 16)) in
  let xi = fe_ew(b, xh, a64_cmp_imm(24, 51)) in
  let xj = fe_ew(b, xi, a64_bcond(1, 2)) in
  let xk = fe_ew(b, xj, a64_movz(4, exp_tag ^ 255)) in
  let xl = fe_ew(b, xk, a64_bl((fn2_off - xk) >> 2)) in
  let xm = fe_ew(b, xl, a64_mov64_reg(20, 0)) in
  let xn = fe_ew(b, xm, a64_cmp_imm(20, 0)) in
  let xo = fe_ew(b, xn, a64_bcond(1, 6)) in
  let xp = fe_ew(b, xo, a64_movz64(0, 1)) in
  let xq = fe_ew(b, xp, a64_add64_imm(1, 31, 0)) in
  let xr = fe_ew(b, xq, a64_movz64(2, 4)) in
  let xs = fe_ew(b, xr, a64_movz64(8, 64)) in
  let xt = fe_ew(b, xs, 3556769793) in
  let xu = fe_ew(b, xt, a64_mov64_reg(0, 20)) in
  let xv = fe_ew(b, xu, a64_movz64(8, 93)) in
  let xw = fe_ew(b, xv, 3556769793) in
  let _pa = fe_p32(b, adr0_p, a64_adr(0, xw - adr0_p)) in
  let d0 = fe_ew(b, xw + (_pa & 0), fe_g32(data, 0)) in
  let d1 = fe_ew(b, d0, fe_g32(data, 4)) in
  let d2 = fe_ew(b, d1, fe_g32(data, 8)) in
  let d3 = fe_ew(b, d2, fe_g32(data, 12)) in
  let d4 = fe_ew(b, d3, (fe_g32(data, 0) & 4294967040) | 88) in
  let d5 = fe_ew(b, d4, fe_g32(data, 4)) in
  let d6 = fe_ew(b, d5, fe_g32(data, 8)) in
  let d7 = fe_ew(b, d6, fe_g32(data, 12)) in
  let _hd = fe_elf64_hdr(b, 183, entry_off, d7, 65536) in d7 + (_hd & 0);

// Consumer 3: IR -> x86_64 ELF64 (reads basis, prime, cap from IR!)
/// gs_multiarch_frontend_lower: fe x64 magic s [effect(mmap)] (st, i, ctx) -> int =.
effect(mmap) fn fe_x64_magic_s(st:int, i:int, ctx:int) -> int =
  let b = fe_g32(ctx, 0) | (fe_g32(ctx, 4) << 32) in
  let ir = fe_g32(ctx, 8) | (fe_g32(ctx, 12) << 32) in
  let o = fe_g32(st, 0) in let io = i * 16 in
  let op = fe_g32(ir, io) in let idx = fe_g32(ir, io + 4) in let exp = fe_g32(ir, io + 8) in
  let err = fe_g32(ir, io + 12) in
  let o1 = (op != 10) ? o : (
    let t0 = fe_b4(b, o, 15, 182, 71, idx) in
    let t1 = fe_b4(b, t0, 136, 68, 36, idx) in
    let t2 = fe_b5(b, t1, 15, 182, 68, (((36) & 255) | (((idx) & 255) << 8))) in
    let t3 = fe_b3(b, t2, 131, 248, exp) in
    let t4 = fe_b2(b, t3, 116, 10) in
    let t5 = fe_eb(b, t4, 184) in
    let t6 = fe_ew(b, t5, err) in
    let t7 = fe_b4(b, t6, 72, 131, 196, 16) in
    fe_eb(b, t7, 195)
  ) in
  let _u = fe_p32(st, 0, o1) in st + (_u & 0);

/// gs_multiarch_frontend_lower: fe emit x86 64 [effect(mmap)] (b, ir, n_ir, data, ...) -> int =.
effect(mmap) fn fe_emit_x86_64(b:int, ir:int, n_ir:int, data:int, exp_tag:int, st:int) -> int =
  let basis = fe_g32(ir, 4 * 16 + 8) in
  let cap = fe_g32(ir, 6 * 16 + 8) in
  let prime = fe_g32(ir, 6 * 16 + 12) in
  let o0 = fe_b4(b, 120, 72, 131, 236, 16) in
  let _z = fe_zero(st, 32) in let _s0 = fe_p32(st, 0, o0) in
  let _s1 = fe_p64(st, 16, b) in let _s2 = fe_p64(st, 24, ir) in
  let _rm = iterate(fe_x64_magic_s, n_ir, st + ((_z + _s0 + _s1 + _s2) & 0), st + 16) in
  let o2 = fe_b2(b, fe_g32(_rm, 0), 49, 192) in
  let o3 = fe_b4(b, o2, 72, 131, 196, 16) in
  let o4 = fe_eb(b, o3, 195) in
  let fn1_off = o4 in
  let p0 = fe_b4(b, o4, 72, 131, 236, 16) in
  let p1 = fe_eb(b, p0, 184) in let p2 = fe_ew(b, p1, basis) in
  let lp = p2 in
  let p3 = fe_b2(b, p2, 57, 214) in
  let j_done = p3 in let p4 = fe_b2(b, p3, 115, 0) in
  let p5 = fe_b3(b, p4, 131, 254, cap) in
  let j_oob = p5 in let p6 = fe_b2(b, p5, 115, 0) in
  let q7 = fe_b5(b, p6, 68, 15, 182, 14092) in
  let q8 = fe_b4(b, q7, 68, 136, 12, 36) in
  let q9 = fe_b5(b, q8, 68, 15, 182, 9228) in
  let qa = fe_b3(b, q9, 68, 49, 200) in
  let qb = fe_b2(b, qa, 65, 186) in let qc = fe_ew(b, qb, prime) in
  let qd = fe_b4(b, qc, 65, 15, 175, 194) in
  let qe = fe_b2(b, qd, 255, 198) in
  let qf = fe_b2(b, qe, 235, (lp - (qe + 2)) & 255) in
  let done_off = qf in
  let r0 = fe_b3(b, qf, 65, 137, 193) in
  let r1 = fe_b4(b, r0, 65, 129, 225, 255) in let r2 = fe_b3(b, r1, 0, 0, 0) in
  let r3 = fe_b3(b, r2, 69, 57, 193) in
  let r4 = fe_b2(b, r3, 116, 10) in
  let r5 = fe_eb(b, r4, 184) in let r6 = fe_ew(b, r5, 13) in
  let r7 = fe_b4(b, r6, 72, 131, 196, 16) in let r8 = fe_eb(b, r7, 195) in
  let r9 = fe_b2(b, r8, 137, 1) in
  let ra = fe_b2(b, r9, 49, 192) in
  let rb = fe_b4(b, ra, 72, 131, 196, 16) in let rc = fe_eb(b, rb, 195) in
  let oob_off = rc in
  let s0 = fe_eb(b, rc, 184) in let s1 = fe_ew(b, s0, 11) in
  let s2 = fe_b4(b, s1, 72, 131, 196, 16) in let s3 = fe_eb(b, s2, 195) in
  let _j1 = fe_sb(b, j_done + 1, (done_off - (j_done + 2)) & 255) in
  let _j2 = fe_sb(b, j_oob + 1, (oob_off - (j_oob + 2)) & 255) in
  let fn2_off = s3 + ((_j1 + _j2) & 0) in
  let t0 = fe_b5(b, fn2_off, 87, 86, 82, 16721) in let t1 = fe_eb(b, t0, 80) in
  let t2 = fe_eb(b, t1, 232) in let t3 = fe_ew(b, t2, 120 - (t1 + 5)) in
  let t4 = fe_b2(b, t3, 133, 192) in
  let j_err = t4 in let t5 = fe_b2(b, t4, 117, 0) in
  let t6 = fe_b2(b, t5, 65, 88) in
  let t7 = fe_b4(b, t6, 89, 90, 94, 95) in
  let t8 = fe_eb(b, t7, 232) in let t9 = fe_ew(b, t8, fn1_off - (t7 + 5)) in
  let ta = fe_eb(b, t9, 195) in
  let err_off = ta in
  let tb = fe_b4(b, ta, 72, 131, 196, 40) in
  let tc = fe_eb(b, tb, 195) in
  let _je = fe_sb(b, j_err + 1, (err_off - (j_err + 2)) & 255) in
  let entry_off = tc + (_je & 0) in
  let u0 = fe_b4(b, entry_off, 72, 131, 236, 32) in
  let u1 = fe_b4(b, u0, 49, 192, 49, 255) in
  let u2 = fe_b5(b, u1, 72, 141, 116, 4132) in
  let u3 = fe_b5(b, u2, 186, 1, 0, 0) in
  let u4 = fe_b2(b, u3, 15, 5) in
  let lea_p = u4 in let u5 = fe_b3(b, u4, 72, 141, 61) in let u6 = fe_ew(b, u5, 0) in
  let u7 = fe_b5(b, u6, 190, 4, 0, 0) in
  let u8 = fe_b5(b, u7, 186, cap, 0, 0) in
  let u9 = fe_b3(b, u8, 72, 137, 225) in
  let ua = fe_b2(b, u9, 65, 184) in let ub = fe_ew(b, ua, exp_tag) in
  let uc = fe_b5(b, ub, 128, 124, 36, 12560) in
  let ud = fe_b2(b, uc, 117, 5) in let ue = fe_eb(b, ud, 186) in let uf = fe_ew(b, ue, cap + 8) in
  let ug = fe_b5(b, uf, 128, 124, 36, 12816) in
  let uh = fe_b2(b, ug, 117, 4) in let ui = fe_b4(b, uh, 72, 131, 199, 16) in
  let uj = fe_b5(b, ui, 128, 124, 36, 13072) in
  let uk = fe_b2(b, uj, 117, 6) in let ul = fe_b2(b, uk, 65, 184) in let um = fe_ew(b, ul, exp_tag ^ 255) in
  let un = fe_eb(b, um, 232) in let uo = fe_ew(b, un, fn2_off - (um + 5)) in
  let up = fe_b2(b, uo, 137, 195) in
  let uq = fe_b4(b, up, 133, 192, 117, 20) in
  let ur = fe_b5(b, uq, 184, 1, 0, 0) in
  let us = fe_b5(b, ur, 191, 1, 0, 0) in
  let ut = fe_b3(b, us, 72, 137, 230) in
  let uu = fe_b5(b, ut, 186, 4, 0, 0) in
  let uv = fe_b2(b, uu, 15, 5) in
  let uw = fe_b3(b, uv, 137, 223, 184) in let ux = fe_ew(b, uw, 60) in
  let uy = fe_b2(b, ux, 15, 5) in
  let _pl = fe_p32(b, lea_p + 3, uy - (lea_p + 7)) in
  let d0 = fe_ew(b, uy + (_pl & 0), fe_g32(data, 0)) in
  let d1 = fe_ew(b, d0, fe_g32(data, 4)) in
  let d2 = fe_ew(b, d1, fe_g32(data, 8)) in
  let d3 = fe_ew(b, d2, fe_g32(data, 12)) in
  let d4 = fe_ew(b, d3, (fe_g32(data, 0) & 4294967040) | 88) in
  let d5 = fe_ew(b, d4, fe_g32(data, 4)) in
  let d6 = fe_ew(b, d5, fe_g32(data, 8)) in
  let d7 = fe_ew(b, d6, fe_g32(data, 12)) in
  let _hd = fe_elf64_hdr(b, 62, entry_off, d7, 4096) in d7 + (_hd & 0);

// Consumer 4: IR -> Wasm32 MVP bytecode (reads basis, prime, cap from IR!)
/// gs_multiarch_frontend_lower: fe sleb s [effect(mmap)] (st, _i, _u) -> int =.
effect(mmap) fn fe_sleb_s(st:int, _i:int, _u:int) -> int =
  let done = fe_g32(st, 16) in
  let b = fe_g32(st, 0) | (fe_g32(st, 4) << 32) in
  let o = fe_g32(st, 8) in let n0 = fe_g32(st, 12) in
  let n = ((n0 & 2147483648) != 0) ? (n0 - 4294967296) : n0 in
  let bt = n & 127 in
  let nn = (n < 0) ? (((n >> 7) & 33554431) - 33554432) : ((n >> 7) & 33554431) in
  let s1 = ((nn == 0) && ((bt & 64) == 0)) ? 1 : 0 in
  let s2 = ((nn == (0 - 1)) && ((bt & 64) != 0)) ? 1 : 0 in
  let stop = s1 | s2 in
  let _0 = (done != 0) ? 0 : fe_sb(b, o, (stop != 0) ? bt : (bt | 128)) in
  let _1 = (done != 0) ? 0 : fe_p32(st, 8, o + 1) in
  let _2 = (done != 0) ? 0 : fe_p32(st, 12, nn) in
  let _3 = (done != 0) ? 0 : fe_p32(st, 16, stop) in
  st + ((_0 + _1 + _2 + _3) & 0);

/// gs_multiarch_frontend_lower: fe wsleb [effect(mmap)] (b, o, v, st) -> int =.
effect(mmap) fn fe_wsleb(b:int, o:int, v:int, st:int) -> int =
  let _0 = fe_p64(st, 0, b) in let _1 = fe_p32(st, 8, o) in
  let _2 = fe_p32(st, 12, v) in let _3 = fe_p32(st, 16, 0) in
  let _r = iterate(fe_sleb_s, 6, st + ((_0 + _1 + _2 + _3) & 0), 0) in fe_g32(_r, 8);

/// gs_multiarch_frontend_lower: fe wic [effect(mmap)] (b, o, v, st) -> int = let o1 = fe_eb(b, o, 65) in fe_wsleb(b, o1, v, st);.
effect(mmap) fn fe_wic(b:int, o:int, v:int, st:int) -> int = let o1 = fe_eb(b, o, 65) in fe_wsleb(b, o1, v, st);

/// gs_multiarch_frontend_lower: fe w magic s [effect(mmap)] (st, i, ctx) -> int =.
effect(mmap) fn fe_w_magic_s(st:int, i:int, ctx:int) -> int =
  let b = fe_g32(ctx, 0) | (fe_g32(ctx, 4) << 32) in
  let ir = fe_g32(ctx, 8) | (fe_g32(ctx, 12) << 32) in
  let tmp = ctx + 16 in let o = fe_g32(st, 0) in let io = i * 16 in
  let op = fe_g32(ir, io) in let idx = fe_g32(ir, io + 4) in let exp = fe_g32(ir, io + 8) in
  let err = fe_g32(ir, io + 12) in
  let o1 = (op != 10) ? o : (
    let t0 = fe_wic(b, o, 64, tmp) in
    let t1 = fe_b2(b, t0, 32, 0) in
    let t2 = fe_b4(b, t1, 45, 0, idx, 58) in
    let t3 = fe_b2(b, t2, 0, idx) in
    let t4_ = fe_wic(b, t3, 64, tmp) in
    let t4 = fe_b2(b, t4_, 45, 0) in
    let t5 = fe_eb(b, t4, idx) in
    let t6 = fe_wic(b, t5, exp, tmp) in
    let t7 = fe_b4(b, t6, 71, 4, 64, 65) in
    fe_b3(b, t7, err, 15, 11)
  ) in
  let _u = fe_p32(st, 0, o1) in st + (_u & 0);

/// gs_multiarch_frontend_lower: fe emit wasm32 [effect(mmap)] (b, ir, n_ir, data, ...) -> int =.
effect(mmap) fn fe_emit_wasm32(b:int, ir:int, n_ir:int, data:int, st:int) -> int =
  let basis = fe_g32(ir, 4 * 16 + 8) in
  let cap = fe_g32(ir, 6 * 16 + 8) in
  let prime = fe_g32(ir, 6 * 16 + 12) in
  let o0 = fe_b4(b, 0, 0, 97, 115, 109) in let o1 = fe_b4(b, o0, 1, 0, 0, 0) in
  let tsec = o1 in let t0 = fe_b4(b, o1, 1, 20, 3, 96) in
  let t1 = fe_b4(b, t0, 1, 127, 1, 127) in
  let t2 = fe_b4(b, t1, 96, 4, 127, 127) in
  let t3 = fe_b4(b, t2, 127, 127, 1, 127) in
  let t4 = fe_b4(b, t3, 96, 5, 127, 127) in
  let t5 = fe_b5(b, t4, 127, 127, 127, 32513) in
  let _tsl = fe_sb(b, tsec + 1, t5 - (tsec + 2)) in
  let f0 = fe_b5(b, t5 + (_tsl & 0), 3, 4, 3, 256) in let f1 = fe_eb(b, f0, 2) in
  let m0 = fe_b5(b, f1, 5, 3, 1, 256) in
  let e0 = fe_b4(b, m0, 7, 16, 2, 6) in let e1 = fe_b4(b, e0, 109, 101, 109, 111) in
  let e2 = fe_b4(b, e1, 114, 121, 2, 0) in let e3 = fe_b4(b, e2, 3, 114, 117, 110) in let e4 = fe_b2(b, e3, 0, 2) in
  let csec = e4 in let c0 = fe_b4(b, e4, 10, 0, 0, 3) in
  let b0_len_p = c0 in let b0 = fe_b2(b, c0, 0, 0) in
  let _z = fe_zero(st, 64) in let _s0 = fe_p32(st, 0, b0) in
  let _s1 = fe_p64(st, 16, b) in let _s2 = fe_p64(st, 24, ir) in
  let _rm = iterate(fe_w_magic_s, n_ir, st + ((_z + _s0 + _s1 + _s2) & 0), st + 16) in
  let b0_end = fe_b3(b, fe_g32(_rm, 0), 65, 0, 11) in
  let _pb0 = fe_sb(b, b0_len_p, b0_end - (b0_len_p + 1)) in
  let b1_len_p = b0_end + (_pb0 & 0) in let b1_s = fe_b4(b, b1_len_p, 0, 1, 2, 127) in
  let h0 = fe_wic(b, b1_s, basis, st + 16) in let h1 = fe_b2(b, h0, 33, 4) in
  let h2 = fe_b4(b, h1, 2, 64, 3, 64) in
  let h3 = fe_b5(b, h2, 32, 1, 32, 20226) in
  let h4 = fe_b2(b, h3, 13, 1) in
  let h5 = fe_b2(b, h4, 32, 1) in let h6 = fe_b2(b, h5, 65, cap) in
  let h7 = fe_b5(b, h6, 79, 4, 64, 2881) in let h8 = fe_b2(b, h7, 15, 11) in
  let h9_ = fe_wic(b, h8, 80, st + 16) in let h9 = fe_b2(b, h9_, 32, 0) in
  let ha = fe_b4(b, h9, 32, 1, 106, 45) in
  let hb = fe_b5(b, ha, 0, 0, 58, 0) in
  let hc_ = fe_wic(b, hb, 80, st + 16) in let hc = fe_b3(b, hc_, 45, 0, 0) in
  let hd = fe_b2(b, hc, 33, 5) in
  let he = fe_b5(b, hd, 32, 4, 32, 29445) in
  let hf = fe_wic(b, he, prime, st + 16) in let hg = fe_b3(b, hf, 108, 33, 4) in
  let hh = fe_b5(b, hg, 32, 1, 65, 27137) in let hi = fe_b4(b, hh, 33, 1, 12, 0) in
  let hj = fe_b2(b, hi, 11, 11) in
  let hk = fe_b2(b, hj, 32, 4) in let hl = fe_wic(b, hk, 255, st + 16) in
  let hm = fe_b3(b, hl, 113, 32, 3) in let hn = fe_b5(b, hm, 71, 4, 64, 3393) in
  let ho = fe_b2(b, hn, 15, 11) in
  let hp = fe_b5(b, ho, 65, 0, 32, 13828) in let hq = fe_b5(b, hp, 2, 0, 65, 2816) in
  let _pb1 = fe_sb(b, b1_len_p, hq - (b1_len_p + 1)) in
  let b2_len_p = hq + (_pb1 & 0) in let b2_s = fe_b4(b, b2_len_p, 0, 1, 1, 127) in
  let k0 = fe_b4(b, b2_s, 32, 0, 16, 0) in
  let k1 = fe_b2(b, k0, 34, 5) in
  let k2 = fe_b4(b, k1, 4, 64, 32, 5) in let k3 = fe_b2(b, k2, 15, 11) in
  let k4 = fe_b4(b, k3, 32, 0, 32, 1) in let k5 = fe_b4(b, k4, 32, 2, 32, 3) in
  let k6 = fe_b3(b, k5, 16, 1, 11) in
  let _pb2 = fe_sb(b, b2_len_p, k6 - (b2_len_p + 1)) in
  let clen = k6 - (csec + 3) in
  let _pcs1 = fe_sb(b, csec + 1, (clen & 127) | 128) in
  let _pcs2 = fe_sb(b, csec + 2, clen >> 7) in
  let ds = fe_b5(b, k6 + ((_pb2 + _pcs1 + _pcs2) & 0), 11, 38, 1, 16640) in
  let ds1 = fe_b3(b, ds, 16, 11, 32) in
  let d0 = fe_ew(b, ds1, fe_g32(data, 0)) in let d1 = fe_ew(b, d0, fe_g32(data, 4)) in
  let d2 = fe_ew(b, d1, fe_g32(data, 8)) in let d3 = fe_ew(b, d2, fe_g32(data, 12)) in
  let d4 = fe_ew(b, d3, (fe_g32(data, 0) & 4294967040) | 88) in let d5 = fe_ew(b, d4, fe_g32(data, 4)) in
  let d6 = fe_ew(b, d5, fe_g32(data, 8)) in fe_ew(b, d6, fe_g32(data, 12));

/// gs_multiarch_frontend_lower: fe src path [effect(mmap)] (p) -> int =.
effect(mmap) fn fe_src_path(p:int) -> int =
  let _0 = fe_b4(p, 0, 115, 116, 100, 47) in
  let _1 = fe_b4(p, _0, 104, 97, 115, 104) in
  let _2 = fe_b4(p, _1, 95, 110, 111, 110) in
  let _3 = fe_b4(p, _2, 99, 114, 121, 112) in
  let _4 = fe_b4(p, _3, 116, 111, 46, 103) in
  let _5 = fe_b2(p, _4, 115, 0) in p + (_5 & 0);
/// gs_multiarch_frontend_lower: fe path a64 [effect(mmap)] (p) -> int = let _0 = fe_b4(p, 0, 47, 116, 109, 112) in let _1 = fe_b4(p, _0, 47, 103, 115, 95) in let _2 = fe_b4(p, _1, 102, 101, 95, 97) in let _3 = fe_b4(p, _2, 54, 52, 46, 101) in let _4 = fe_b3(p, _3, 108, 102, 0) in p + (_4 & 0);.
effect(mmap) fn fe_path_a64(p:int) -> int = let _0 = fe_b4(p, 0, 47, 116, 109, 112) in let _1 = fe_b4(p, _0, 47, 103, 115, 95) in let _2 = fe_b4(p, _1, 102, 101, 95, 97) in let _3 = fe_b4(p, _2, 54, 52, 46, 101) in let _4 = fe_b3(p, _3, 108, 102, 0) in p + (_4 & 0);
/// gs_multiarch_frontend_lower: fe path x64 [effect(mmap)] (p) -> int = let _0 = fe_b4(p, 0, 47, 116, 109, 112) in let _1 = fe_b4(p, _0, 47, 103, 115, 95) in let _2 = fe_b4(p, _1, 102, 101, 95, 120) in let _3 = fe_b4(p, _2, 54, 52, 46, 101) in let _4 = fe_b3(p, _3, 108, 102, 0) in p + (_4 & 0);.
effect(mmap) fn fe_path_x64(p:int) -> int = let _0 = fe_b4(p, 0, 47, 116, 109, 112) in let _1 = fe_b4(p, _0, 47, 103, 115, 95) in let _2 = fe_b4(p, _1, 102, 101, 95, 120) in let _3 = fe_b4(p, _2, 54, 52, 46, 101) in let _4 = fe_b3(p, _3, 108, 102, 0) in p + (_4 & 0);
/// gs_multiarch_frontend_lower: fe path w32 [effect(mmap)] (p) -> int = let _0 = fe_b4(p, 0, 47, 116, 109, 112) in let _1 = fe_b4(p, _0, 47, 103, 115, 95) in let _2 = fe_b4(p, _1, 102, 101, 95, 119) in let _3 = fe_b4(p, _2, 51, 50, 46, 119) in let _4 = fe_b4(p, _3, 97, 115, 109, 0) in p + (_4 & 0);.
effect(mmap) fn fe_path_w32(p:int) -> int = let _0 = fe_b4(p, 0, 47, 116, 109, 112) in let _1 = fe_b4(p, _0, 47, 103, 115, 95) in let _2 = fe_b4(p, _1, 102, 101, 95, 119) in let _3 = fe_b4(p, _2, 51, 50, 46, 119) in let _4 = fe_b4(p, _3, 97, 115, 109, 0) in p + (_4 & 0);

/// Returns O_NOFOLLOW | O_CLOEXEC open flags: x86_64=0xA0000 (655360), AArch64=0x88000 (557056).
fn fe_open_ro_flags(arch:int) -> int =
  (arch == 0 ? 131072 : 32768) | 524288;

/// gs_multiarch_frontend_lower: fe read file [effect(openat,read,close)] (path, buf, maxn) -> int =.
effect(openat,read,close) fn fe_read_file(path:int, buf:int, maxn:int) -> int =
  let fd = sys_openat(0 - 100, path, fe_open_ro_flags(0), 0) in
  (fd < 0) ? (0 - 1) : (let n = sys_read(fd, buf, maxn) in let _cl = sys_close(fd) in n + (_cl & 0));
/// gs_multiarch_frontend_lower: fe print ok [effect(mmap,write)] (out) -> int =.
effect(mmap,write) fn fe_print_ok(out:int) -> int =
  let _0 = fe_b4(out, 0, 70, 69, 95, 73) in let _1 = fe_b4(out, _0, 82, 95, 79, 75) in
  let _2 = fe_eb(out, _1, 10) in sys_write(1, out, _2);

/// gs_multiarch_frontend_lower: main [effect(mmap,openat,read,write,fsync,close,exit_group)] (argc) -> int =.
effect(mmap,openat,read,write,fsync,close,exit_group) fn main(argc:int) -> int =
  let _a = argc & 0 in let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(11) : (
    let src_buf = mem + 24576 + (_a & 0) in
    let vals = mem + 28672 in
    let st = mem + 18688 in
    (fe_open_ro_flags(0) != 655360 || fe_open_ro_flags(1) != 557056) ? sys_exit(12) : (
    let slen = fe_read_file(fe_src_path(mem + 12160), src_buf, 4096) in
    (slen <= 0) ? sys_exit(14) : (
      let n_vals = fe_parse_module(src_buf, slen, vals, st) in
      (n_vals < 2) ? sys_exit(14) : (
        let basis = fe_g32(vals, 0) in
        let prime = fe_g32(vals, 4) in
        let ir = mem + 16384 in let data = mem + 18432 in
        let _d = fe_fill_data(data) in
        let n_ir = fe_lower_ir(ir + (_d & 0), 16, basis, prime) in
        let _z0 = fe_p32(mem + 20480, 0, basis) in let _z1 = fe_p32(mem + 20480, 4, 4) in
        let _z2 = fe_p32(mem + 20480, 8, 16) in let _z3 = fe_p32(mem + 20480, 12, 0) in
        let _z4 = fe_p64(mem + 20480, 16, data) in let _z5 = fe_p32(mem + 20480, 24, 16) in
        let _z6 = fe_p32(mem + 20480, 28, prime) in
        let _rr = iterate(fe_oracle_hstep, 32, mem + 20480 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6) & 0), mem + 20496) in
        let exp_tag = fe_g32(_rr, 0) & 255 in
        let r_ok = fe_oracle_run(ir, data, 4, 16, exp_tag, mem + 20480) in
        let r_oob = fe_oracle_run(ir, data, 4, 24, exp_tag, mem + 20480) in
        let r_tag = fe_oracle_run(ir, data, 4, 16, exp_tag ^ 255, mem + 20480) in
        (n_ir != 12 || r_ok < 0 || r_oob != (0 - 11) || r_tag != (0 - 13)) ? sys_exit(12) : (
          let ba = mem in let bx = mem + 4096 in let bw = mem + 8192 in
          let la = fe_emit_aarch64(ba, ir, n_ir, data, exp_tag, st) in
          let lx = fe_emit_x86_64(bx + (la & 0), ir, n_ir, data, exp_tag, st) in
          let lw = fe_emit_wasm32(bw + (lx & 0), ir, n_ir, data, st) in
          (a64_write_file(fe_path_a64(mem + 12288), ba, la) != 0) ? sys_exit(21) :
          (a64_write_file(fe_path_x64(mem + 12416), bx, lx) != 0) ? sys_exit(22) :
          (a64_write_file(fe_path_w32(mem + 12544), bw, lw) != 0) ? sys_exit(23) :
          let _w0 = fe_print_ok(mem + 12800) in sys_exit((_w0 == 9) ? 0 : 24)
        )
      )
    )
  ));

