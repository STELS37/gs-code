import "gs_a64_enc_common.gs"
// tools/gs-canon/gs_multiarch_ir_bridge.gs
// Contour 4 / P5: Real end-to-end pure-GS IR -> {x86_64, aarch64, wasm32} bridge.
// Translates a single compact IR buffer (no hardcoded machine-code blobs) representing
// std/hash_noncrypto.gs 32-bit FNV-1a (basis=2166136261, prime=16777619) with bounds checks (OOB -> rc=11).
// Compile: scripts/gs-selfhost-compile.sh tools/gs-canon/gs_multiarch_ir_bridge.gs <out.elf> --cli

/// [gs_multiarch_ir_bridge] ir u8 (b, o) -> int [effect: mmap].
effect(mmap) fn ir_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// [gs_multiarch_ir_bridge] ir sb (b, o, v) -> int [effect: mmap].
effect(mmap) fn ir_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// [gs_multiarch_ir_bridge] ir eb (b, o, v) -> int [effect: mmap].
effect(mmap) fn ir_eb(b:int, o:int, v:int) -> int = let _0 = ir_sb(b, o, v) in o + 1 + (_0 & 0);
/// [gs_multiarch_ir_bridge] ir b2 (b, o, x0, x1) -> int [effect: mmap].
effect(mmap) fn ir_b2(b:int, o:int, x0:int, x1:int) -> int = let o1 = ir_eb(b, o, x0) in ir_eb(b, o1, x1);
/// [gs_multiarch_ir_bridge] ir b3 (b, o, x0, x1, ...) -> int [effect: mmap].
effect(mmap) fn ir_b3(b:int, o:int, x0:int, x1:int, x2:int) -> int = let o1 = ir_b2(b, o, x0, x1) in ir_eb(b, o1, x2);
/// [gs_multiarch_ir_bridge] ir b4 (b, o, x0, x1, ...) -> int [effect: mmap].
effect(mmap) fn ir_b4(b:int, o:int, x0:int, x1:int, x2:int, x3:int) -> int = let o1 = ir_b2(b, o, x0, x1) in ir_b2(b, o1, x2, x3);
/// [gs_multiarch_ir_bridge] ir b5 (b, o, x0, x1, ...) -> int [effect: mmap].
effect(mmap) fn ir_b5(b:int, o:int, x0:int, x1:int, x2:int, x34:int) -> int = let o1 = ir_b4(b, o, x0, x1, x2, x34 >> 8) in ir_eb(b, o1, x34 & 255);

/// [gs_multiarch_ir_bridge] ir p16 (b, o, v) -> int [effect: mmap].
effect(mmap) fn ir_p16(b:int, o:int, v:int) -> int = let _0 = ir_sb(b, o, v & 255) in let _1 = ir_sb(b, o + 1, (v >> 8) & 255) in (_0 + _1) & 0;
/// [gs_multiarch_ir_bridge] ir p32 (b, o, v) -> int [effect: mmap].
effect(mmap) fn ir_p32(b:int, o:int, v:int) -> int = let _0 = ir_p16(b, o, v & 65535) in let _1 = ir_p16(b, o + 2, (v >> 16) & 65535) in (_0 + _1) & 0;
/// [gs_multiarch_ir_bridge] ir p64 (b, o, v) -> int [effect: mmap].
effect(mmap) fn ir_p64(b:int, o:int, v:int) -> int = let _0 = ir_p32(b, o, v & 4294967295) in let _1 = ir_p32(b, o + 4, (v >> 32) & 4294967295) in (_0 + _1) & 0;
/// [gs_multiarch_ir_bridge] ir ew (b, o, w) -> int [effect: mmap].
effect(mmap) fn ir_ew(b:int, o:int, w:int) -> int = let _0 = ir_p32(b, o, w) in o + 4 + (_0 & 0);
/// [gs_multiarch_ir_bridge] ir g16 (b, o) -> int [effect: mmap].
effect(mmap) fn ir_g16(b:int, o:int) -> int = ir_u8(b, o) | (ir_u8(b, o + 1) << 8);
/// [gs_multiarch_ir_bridge] ir g32 (b, o) -> int [effect: mmap].
effect(mmap) fn ir_g32(b:int, o:int) -> int = ir_u8(b, o) | (ir_u8(b, o + 1) << 8) | (ir_u8(b, o + 2) << 16) | (ir_u8(b, o + 3) << 24);
/// [gs_multiarch_ir_bridge] ir zero s (dst, i, _u) -> int [effect: mmap].
effect(mmap) fn ir_zero_s(dst:int, i:int, _u:int) -> int = let _w = ir_sb(dst, i, 0) in dst + (_w & 0);
/// [gs_multiarch_ir_bridge] ir zero (b, n) -> int [effect: mmap].
effect(mmap) fn ir_zero(b:int, n:int) -> int = (n <= 0) ? 0 : (iterate(ir_zero_s, n, b, 0) & 0);

// Compact common IR: 16B per insn (op, dst, a, b)
// 1=MOVI(dst=a), 2=LOOP_BEGIN(idx=dst,end=a), 3=LOAD8_CHK(dst,idx=a,cap=b),
// 4=XOR(dst^=a), 5=MULI(dst*=a), 6=LOOP_END(idx=dst,end=a), 7=RET(dst)
/// [gs_multiarch_ir_bridge] ir ins (buf, idx, op, dst, ...) -> int [effect: mmap].
effect(mmap) fn ir_ins(buf:int, idx:int, op:int, dst:int, a:int, b:int) -> int =
  let o = idx * 16 in
  let _0 = ir_p32(buf, o, op) in let _1 = ir_p32(buf, o + 4, dst) in
  let _2 = ir_p32(buf, o + 8, a) in let _3 = ir_p32(buf, o + 12, b) in
  idx + 1 + ((_0 + _1 + _2 + _3) & 0);

/// [gs_multiarch_ir_bridge] ir build fnv1a (ir, cap) -> int [effect: mmap].
effect(mmap) fn ir_build_fnv1a(ir:int, cap:int) -> int =
  let n0 = ir_ins(ir, 0, 1, 0, 2166136261, 0) in
  let n1 = ir_ins(ir, n0, 2, 1, 2, 0) in
  let n2 = ir_ins(ir, n1, 3, 3, 1, cap) in
  let n3 = ir_ins(ir, n2, 4, 0, 3, 0) in
  let n4 = ir_ins(ir, n3, 5, 0, 16777619, 0) in
  let n5 = ir_ins(ir, n4, 6, 1, 2, 0) in
  ir_ins(ir, n5, 7, 0, 0, 0);

/// [gs_multiarch_ir_bridge] ir fill data (b) -> int [effect: mmap].
effect(mmap) fn ir_fill_data(b:int) -> int =
  let o0 = ir_b4(b, 0, 71, 83, 45, 70) in
  let o1 = ir_b4(b, o0, 78, 86, 49, 65) in
  let o2 = ir_b4(b, o1, 45, 83, 84, 68) in
  ir_b4(b, o2, 76, 73, 66, 33);

// Consumer 1: Pure-GS IR interpreter
/// [gs_multiarch_ir_bridge] ir eval step (regs, _i, ctx) -> int [effect: mmap].
effect(mmap) fn ir_eval_step(regs:int, _i:int, ctx:int) -> int =
  let ir = ir_g32(ctx, 0) | (ir_g32(ctx, 4) << 32) in
  let data = ir_g32(ctx, 8) | (ir_g32(ctx, 12) << 32) in
  let st = ir_g32(regs, 28) in
  (st != 0) ? regs : (
    let pc = ir_g32(regs, 20) in
    let o = pc * 16 in
    let op = ir_g32(ir, o) in let dst = ir_g32(ir, o + 4) in
    let a = ir_g32(ir, o + 8) in let b = ir_g32(ir, o + 12) in
    (op == 1) ? (let _0 = ir_p32(regs, dst * 4, a & 4294967295) in let _1 = ir_p32(regs, 20, pc + 1) in regs + ((_0 + _1) & 0)) :
    (op == 2) ? (let _0 = ir_p32(regs, 24, pc + 1) in let _1 = ir_p32(regs, 20, (ir_g32(regs, dst * 4) < ir_g32(regs, a * 4)) ? (pc + 1) : (pc + 5)) in regs + ((_0 + _1) & 0)) :
    (op == 3) ? (let idx = ir_g32(regs, a * 4) in
                 (idx >= b) ? (let _0 = ir_p32(regs, 28, 11) in regs + (_0 & 0)) :
                 (let _0 = ir_p32(regs, dst * 4, ir_u8(data, idx)) in let _1 = ir_p32(regs, 20, pc + 1) in regs + ((_0 + _1) & 0))) :
    (op == 4) ? (let v = (ir_g32(regs, dst * 4) ^ ir_g32(regs, a * 4)) & 4294967295 in
                 let _0 = ir_p32(regs, dst * 4, v) in let _1 = ir_p32(regs, 20, pc + 1) in regs + ((_0 + _1) & 0)) :
    (op == 5) ? (let v = (ir_g32(regs, dst * 4) * a) & 4294967295 in
                 let _0 = ir_p32(regs, dst * 4, v) in let _1 = ir_p32(regs, 20, pc + 1) in regs + ((_0 + _1) & 0)) :
    (op == 6) ? (let ni = ir_g32(regs, dst * 4) + 1 in let _0 = ir_p32(regs, dst * 4, ni) in
                 let _1 = ir_p32(regs, 20, (ni < ir_g32(regs, a * 4)) ? ir_g32(regs, 24) : (pc + 1)) in regs + ((_0 + _1) & 0)) :
    (op == 7) ? (let _0 = ir_p32(regs, 28, 1) in regs + (_0 & 0)) : regs
  );

/// [gs_multiarch_ir_bridge] ir eval (ir, data, start_i, end_i, ...) -> int [effect: mmap].
effect(mmap) fn ir_eval(ir:int, data:int, start_i:int, end_i:int, scratch:int) -> int =
  let _z = ir_zero(scratch, 64) in
  let _0 = ir_p32(scratch, 4, start_i) in let _1 = ir_p32(scratch, 8, end_i) in
  let _2 = ir_p64(scratch, 32, ir) in let _3 = ir_p64(scratch, 40, data) in
  let _r = iterate(ir_eval_step, 128, scratch + ((_z + _0 + _1 + _2 + _3) & 0), scratch + 32) in
  (ir_g32(_r, 28) == 11) ? (0 - 11) : ir_g32(_r, 0);

/// [gs_multiarch_ir_bridge] ir elf64 hdr (b, mach, entry_off, filesz, ...) -> int [effect: mmap].
effect(mmap) fn ir_elf64_hdr(b:int, mach:int, entry_off:int, filesz:int, page:int) -> int =
  let _z = ir_zero(b, 120) in
  let _0 = ir_b4(b, _z, 127, 69, 76, 70) in let _1 = ir_b3(b, _0, 2, 1, 1) in
  let _2 = ir_p16(b, 16, 2) in let _3 = ir_p16(b, 18, mach) in let _4 = ir_p32(b, 20, 1) in
  let _5 = ir_p64(b, 24, 4194304 + 120 + entry_off) in let _6 = ir_p64(b, 32, 64) in
  let _7 = ir_p16(b, 52, 64) in let _8 = ir_p16(b, 54, 56) in let _9 = ir_p16(b, 56, 1) in let _a = ir_p16(b, 58, 64) in
  let _b = ir_p32(b, 64, 1) in let _c = ir_p32(b, 68, 5) in
  let _d = ir_p64(b, 80, 4194304) in let _e = ir_p64(b, 88, 4194304) in
  let _f = ir_p64(b, 96, filesz) in let _g = ir_p64(b, 104, filesz) in let _h = ir_p64(b, 112, page) in
  120 + ((_1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _g + _h) & 0);

// Consumer 2: IR -> AArch64 ELF64
/// [gs_multiarch_ir_bridge] ir a64 reg (r) -> int.
fn ir_a64_reg(r:int) -> int = (r == 0) ? 4 : (r == 1) ? 1 : (r == 2) ? 2 : 5;

/// [gs_multiarch_ir_bridge] ir a64 lower s (st, i, ctx) -> int [effect: mmap].
effect(mmap) fn ir_a64_lower_s(st:int, i:int, ctx:int) -> int =
  let b = ir_g32(ctx, 0) | (ir_g32(ctx, 4) << 32) in
  let ir = ir_g32(ctx, 8) | (ir_g32(ctx, 12) << 32) in
  let o = ir_g32(st, 0) in let io = i * 16 in
  let op = ir_g32(ir, io) in let dst = ir_a64_reg(ir_g32(ir, io + 4)) in
  let a = ir_g32(ir, io + 8) in let bv = ir_g32(ir, io + 12) in
  let o1 =
    (op == 1) ? (let t = ir_ew(b, o, a64_movz(dst, a & 65535)) in ir_ew(b, t, a64_movk1(dst, (a >> 16) & 65535))) :
    (op == 2) ? (let _l = ir_p32(st, 4, o) in ir_ew(b, o + (_l & 0), a64_cmp_reg(dst, ir_a64_reg(a)))) :
    (op == 3) ? (let t0 = ir_ew(b, o, a64_cmp_imm(ir_a64_reg(a), bv)) in
                 let _p = ir_p32(st, 8, t0) in
                 let t1 = ir_ew(b, t0 + (_p & 0), a64_bcond(2, 0)) in
                 ir_ew(b, t1, a64_ldrb_reg(dst, 0, ir_a64_reg(a)))) :
    (op == 4) ? ir_ew(b, o, a64_eor_reg(dst, dst, ir_a64_reg(a))) :
    (op == 5) ? (let t0 = ir_ew(b, o, a64_movz(6, a & 65535)) in
                 let t1 = ir_ew(b, t0, a64_movk1(6, (a >> 16) & 65535)) in
                 ir_ew(b, t1, a64_mul_reg(dst, dst, 6))) :
    (op == 6) ? (let t0 = ir_ew(b, o, a64_add_imm(dst, dst, 1)) in
                 let t1 = ir_ew(b, t0, a64_cmp_reg(dst, ir_a64_reg(a))) in
                 let l_off = ir_g32(st, 4) in
                 ir_ew(b, t1, a64_bcond(11, (l_off - t1) >> 2))) :
    (op == 7) ? (let t0 = ir_ew(b, o, a64_str_w_imm(dst, 3, 0)) in
                 let t1 = ir_ew(b, t0, a64_movz(0, 0)) in
                 let t2 = ir_ew(b, t1, 3596551104) in
                 let op_p = ir_g32(st, 8) in
                 let _f = ir_p32(b, op_p, a64_bcond(2, (t2 - op_p) >> 2)) in
                 let t3 = ir_ew(b, t2 + (_f & 0), a64_movz(0, 11)) in
                 ir_ew(b, t3, 3596551104)) : o in
  let _u = ir_p32(st, 0, o1) in st + (_u & 0);

/// [gs_multiarch_ir_bridge] ir emit aarch64 (b, ir, n_ir, data, ...) -> int [effect: mmap].
effect(mmap) fn ir_emit_aarch64(b:int, ir:int, n_ir:int, data:int, st:int) -> int =
  let _z = ir_zero(st, 32) in let _0 = ir_p32(st, 0, 120) in
  let _1 = ir_p64(st, 16, b) in let _2 = ir_p64(st, 24, ir) in
  let _r = iterate(ir_a64_lower_s, n_ir, st + ((_z + _0 + _1 + _2) & 0), st + 16) in
  let entry_off = ir_g32(_r, 0) - 120 in let o0 = ir_g32(_r, 0) in
  let o1 = ir_ew(b, o0, a64_sub64_imm(31, 31, 64)) in
  let o2 = ir_ew(b, o1, a64_movz64(0, 0)) in
  let o3 = ir_ew(b, o2, a64_add64_imm(1, 31, 16)) in
  let o4 = ir_ew(b, o3, a64_movz64(2, 1)) in
  let o5 = ir_ew(b, o4, a64_movz64(8, 63)) in
  let o6 = ir_ew(b, o5, 3556769793) in
  let o7 = ir_ew(b, o6, a64_ldrb_imm(19, 31, 16)) in
  let o8 = ir_ew(b, o7, a64_movz(2, 16)) in
  let o9 = ir_ew(b, o8, a64_cmp_imm(19, 49)) in
  let oa = ir_ew(b, o9, a64_bcond(1, 2)) in
  let ob = ir_ew(b, oa, a64_movz(2, 20)) in
  let adr_p = ob in let oc = ir_ew(b, ob, 0) in
  let od = ir_ew(b, oc, a64_movz(1, 0)) in
  let oe = ir_ew(b, od, a64_add64_imm(3, 31, 0)) in
  let of = ir_ew(b, oe, a64_bl((120 - oe) >> 2)) in
  let og = ir_ew(b, of, a64_mov64_reg(20, 0)) in
  let oh = ir_ew(b, og, a64_cmp_imm(20, 0)) in
  let oi = ir_ew(b, oh, a64_bcond(1, 6)) in
  let oj = ir_ew(b, oi, a64_movz64(0, 1)) in
  let ok = ir_ew(b, oj, a64_add64_imm(1, 31, 0)) in
  let ol = ir_ew(b, ok, a64_movz64(2, 4)) in
  let om = ir_ew(b, ol, a64_movz64(8, 64)) in
  let on = ir_ew(b, om, 3556769793) in
  let oo = ir_ew(b, on, a64_mov64_reg(0, 20)) in
  let op = ir_ew(b, oo, a64_movz64(8, 93)) in
  let oq = ir_ew(b, op, 3556769793) in
  let _pa = ir_p32(b, adr_p, a64_adr(0, oq - adr_p)) in
  let od1 = ir_ew(b, oq + (_pa & 0), ir_g32(data, 0)) in
  let od2 = ir_ew(b, od1, ir_g32(data, 4)) in
  let od3 = ir_ew(b, od2, ir_g32(data, 8)) in
  let od4 = ir_ew(b, od3, ir_g32(data, 12)) in
  let _hd = ir_elf64_hdr(b, 183, entry_off, od4, 65536) in od4 + (_hd & 0);

// Consumer 3: IR -> x86_64 ELF64
/// [gs_multiarch_ir_bridge] ir x64 lower s (st, i, ctx) -> int [effect: mmap].
effect(mmap) fn ir_x64_lower_s(st:int, i:int, ctx:int) -> int =
  let b = ir_g32(ctx, 0) | (ir_g32(ctx, 4) << 32) in
  let ir = ir_g32(ctx, 8) | (ir_g32(ctx, 12) << 32) in
  let o = ir_g32(st, 0) in let io = i * 16 in
  let op = ir_g32(ir, io) in let a = ir_g32(ir, io + 8) in let bv = ir_g32(ir, io + 12) in
  let o1 =
    (op == 1) ? (let t = ir_eb(b, o, 184) in ir_ew(b, t, a)) :
    (op == 2) ? (let _l = ir_p32(st, 4, o) in ir_b2(b, o + (_l & 0), 57, 214)) :
    (op == 3) ? (let t0 = ir_b3(b, o, 131, 254, bv) in
                 let _p = ir_p32(st, 8, t0) in
                 let t1 = ir_b2(b, t0 + (_p & 0), 115, 0) in
                 ir_b5(b, t1, 68, 15, 182, ((4) << 8) | ((55) & 255))) :
    (op == 4) ? ir_b3(b, o, 68, 49, 192) :
    (op == 5) ? (let t0 = ir_b2(b, o, 65, 185) in
                 let t1 = ir_ew(b, t0, a) in
                 ir_b4(b, t1, 65, 15, 175, 193)) :
    (op == 6) ? (let t0 = ir_b2(b, o, 255, 198) in
                 let t1 = ir_b2(b, t0, 57, 214) in
                 let l_off = ir_g32(st, 4) in
                 ir_b2(b, t1, 114, (l_off - (t1 + 2)) & 255)) :
    (op == 7) ? (let t0 = ir_b2(b, o, 137, 1) in
                 let t1 = ir_b3(b, t0, 49, 192, 195) in
                 let op_p = ir_g32(st, 8) in
                 let _f = ir_sb(b, op_p + 1, (t1 - (op_p + 2)) & 255) in
                 let t2 = ir_eb(b, t1 + (_f & 0), 184) in
                 let t3 = ir_ew(b, t2, 11) in
                 ir_eb(b, t3, 195)) : o in
  let _u = ir_p32(st, 0, o1) in st + (_u & 0);

/// [gs_multiarch_ir_bridge] ir emit x86 64 (b, ir, n_ir, data, ...) -> int [effect: mmap].
effect(mmap) fn ir_emit_x86_64(b:int, ir:int, n_ir:int, data:int, st:int) -> int =
  let _z = ir_zero(st, 32) in let _0 = ir_p32(st, 0, 120) in
  let _1 = ir_p64(st, 16, b) in let _2 = ir_p64(st, 24, ir) in
  let _r = iterate(ir_x64_lower_s, n_ir, st + ((_z + _0 + _1 + _2) & 0), st + 16) in
  let entry_off = ir_g32(_r, 0) - 120 in let o0 = ir_g32(_r, 0) in
  let o1 = ir_b4(b, o0, 72, 131, 236, 32) in
  let o2 = ir_b4(b, o1, 49, 192, 49, 255) in
  let o3 = ir_b4(b, o2, 72, 141, 116, 36) in
  let o4 = ir_eb(b, o3, 16) in
  let o5 = ir_b4(b, o4, 186, 1, 0, 0) in
  let o6 = ir_b3(b, o5, 0, 15, 5) in
  let o7 = ir_b4(b, o6, 186, 16, 0, 0) in
  let o8 = ir_eb(b, o7, 0) in
  let o9 = ir_b4(b, o8, 128, 124, 36, 16) in
  let oa = ir_b3(b, o9, 49, 117, 5) in
  let ob = ir_b4(b, oa, 186, 20, 0, 0) in
  let oc = ir_eb(b, ob, 0) in
  let lea_p = oc in let od = ir_b3(b, oc, 72, 141, 61) in
  let oe = ir_ew(b, od, 0) in let of = ir_b2(b, oe, 49, 246) in
  let og = ir_b3(b, of, 72, 137, 225) in let oh = ir_eb(b, og, 232) in
  let oi = ir_ew(b, oh, 120 - (og + 5)) in let oj = ir_b2(b, oi, 137, 195) in
  let ok = ir_b4(b, oj, 133, 192, 117, 20) in
  let ol = ir_b4(b, ok, 184, 1, 0, 0) in
  let om = ir_b4(b, ol, 0, 191, 1, 0) in
  let on = ir_b4(b, om, 0, 0, 72, 137) in
  let oo = ir_b4(b, on, 230, 186, 4, 0) in
  let op = ir_b4(b, oo, 0, 0, 15, 5) in
  let oq = ir_b3(b, op, 137, 223, 184) in
  let or_ = ir_ew(b, oq, 60) in let os = ir_b2(b, or_, 15, 5) in
  let _pl = ir_p32(b, lea_p + 3, os - (lea_p + 7)) in
  let od1 = ir_ew(b, os + (_pl & 0), ir_g32(data, 0)) in
  let od2 = ir_ew(b, od1, ir_g32(data, 4)) in
  let od3 = ir_ew(b, od2, ir_g32(data, 8)) in
  let od4 = ir_ew(b, od3, ir_g32(data, 12)) in
  let _hd = ir_elf64_hdr(b, 62, entry_off, od4, 4096) in od4 + (_hd & 0);

// Consumer 4: IR -> Wasm32 MVP bytecode
/// [gs_multiarch_ir_bridge] ir sleb s (st, _i, _u) -> int [effect: mmap].
effect(mmap) fn ir_sleb_s(st:int, _i:int, _u:int) -> int =
  let done = ir_g32(st, 16) in
  let b = ir_g32(st, 0) | (ir_g32(st, 4) << 32) in
  let o = ir_g32(st, 8) in let n0 = ir_g32(st, 12) in let n = ((n0 & 2147483648) != 0) ? (n0 - 4294967296) : n0 in
  let bt = n & 127 in let nn = (n < 0) ? (((n >> 7) & 33554431) - 33554432) : ((n >> 7) & 33554431) in
  let s1 = ((nn == 0) && ((bt & 64) == 0)) ? 1 : 0 in
  let s2 = ((nn == (0 - 1)) && ((bt & 64) != 0)) ? 1 : 0 in
  let stop = s1 | s2 in
  let _0 = (done != 0) ? 0 : ir_sb(b, o, (stop != 0) ? bt : (bt | 128)) in
  let _1 = (done != 0) ? 0 : ir_p32(st, 8, o + 1) in
  let _2 = (done != 0) ? 0 : ir_p32(st, 12, nn) in
  let _3 = (done != 0) ? 0 : ir_p32(st, 16, stop) in
  st + ((_0 + _1 + _2 + _3) & 0);

/// [gs_multiarch_ir_bridge] ir wsleb (b, o, v, st) -> int [effect: mmap].
effect(mmap) fn ir_wsleb(b:int, o:int, v:int, st:int) -> int =
  let _0 = ir_p64(st, 0, b) in let _1 = ir_p32(st, 8, o) in
  let _2 = ir_p32(st, 12, v) in let _3 = ir_p32(st, 16, 0) in
  let _r = iterate(ir_sleb_s, 6, st + ((_0 + _1 + _2 + _3) & 0), 0) in ir_g32(_r, 8);

/// [gs_multiarch_ir_bridge] ir wic (b, o, v, st) -> int [effect: mmap].
effect(mmap) fn ir_wic(b:int, o:int, v:int, st:int) -> int = let o1 = ir_eb(b, o, 65) in ir_wsleb(b, o1, v, st);
/// [gs_multiarch_ir_bridge] ir w reg (r) -> int.
fn ir_w_reg(r:int) -> int = (r == 0) ? 3 : (r == 1) ? 0 : (r == 2) ? 1 : 4;

/// [gs_multiarch_ir_bridge] ir w lower s (st, i, ctx) -> int [effect: mmap].
effect(mmap) fn ir_w_lower_s(st:int, i:int, ctx:int) -> int =
  let b = ir_g32(ctx, 0) | (ir_g32(ctx, 4) << 32) in
  let ir = ir_g32(ctx, 8) | (ir_g32(ctx, 12) << 32) in
  let tmp = ctx + 16 in let o = ir_g32(st, 0) in let io = i * 16 in
  let op = ir_g32(ir, io) in let dst = ir_w_reg(ir_g32(ir, io + 4)) in
  let a = ir_g32(ir, io + 8) in let bv = ir_g32(ir, io + 12) in
  let o1 =
    (op == 1) ? (let t = ir_wic(b, o, a, tmp) in ir_b2(b, t, 33, dst)) :
    (op == 2) ? (let t = ir_b4(b, o, 2, 64, 3, 64) in
                 let t1 = ir_b4(b, t, 32, ir_w_reg(ir_g32(ir, io + 4)), 32, ir_w_reg(a)) in
                 ir_b3(b, t1, 79, 13, 1)) :
    (op == 3) ? (let t = ir_b2(b, o, 32, ir_w_reg(a)) in
                 let t1 = ir_wic(b, t, bv, tmp) in
                 let t2 = ir_b3(b, t1, 79, 4, 64) in
                 let t3 = ir_wic(b, t2, 11, tmp) in
                 let t4 = ir_b2(b, t3, 15, 11) in
                 let t5 = ir_b2(b, t4, 32, ir_w_reg(a)) in
                 ir_b5(b, t5, 45, 0, 0, ((33) << 8) | ((dst) & 255))) :
    (op == 4) ? (let t = ir_b4(b, o, 32, dst, 32, ir_w_reg(a)) in ir_b3(b, t, 115, 33, dst)) :
    (op == 5) ? (let t = ir_b2(b, o, 32, dst) in
                 let t1 = ir_wic(b, t, a, tmp) in ir_b3(b, t1, 108, 33, dst)) :
    (op == 6) ? (let t = ir_b2(b, o, 32, dst) in
                 let t1 = ir_wic(b, t, 1, tmp) in
                 let t2 = ir_b4(b, t1, 106, 33, dst, 12) in
                 ir_b3(b, t2, 0, 11, 11)) :
    (op == 7) ? (let t = ir_b4(b, o, 32, 2, 32, dst) in
                 let t1 = ir_b3(b, t, 54, 2, 0) in
                 let t2 = ir_wic(b, t1, 0, tmp) in ir_eb(b, t2, 11)) : o in
  let _u = ir_p32(st, 0, o1) in st + (_u & 0);

/// [gs_multiarch_ir_bridge] ir emit wasm32 (b, ir, n_ir, data, ...) -> int [effect: mmap].
effect(mmap) fn ir_emit_wasm32(b:int, ir:int, n_ir:int, data:int, st:int) -> int =
  let o0 = ir_b4(b, 0, 0, 97, 115, 109) in let o1 = ir_b4(b, o0, 1, 0, 0, 0) in
  let o2 = ir_b4(b, o1, 1, 8, 1, 96) in let o3 = ir_b4(b, o2, 3, 127, 127, 127) in let o4 = ir_b2(b, o3, 1, 127) in
  let o5 = ir_b4(b, o4, 3, 2, 1, 0) in let o6 = ir_b5(b, o5, 5, 3, 1, ((0) << 8) | ((1) & 255)) in
  let o7 = ir_b4(b, o6, 7, 16, 2, 6) in let o8 = ir_b4(b, o7, 109, 101, 109, 111) in
  let o9 = ir_b4(b, o8, 114, 121, 2, 0) in let oa = ir_b4(b, o9, 3, 114, 117, 110) in let ob = ir_b2(b, oa, 0, 0) in
  let sec_len_p = ob + 1 in let oc = ir_b4(b, ob, 10, 0, 1, 0) in
  let body_start = oc in let od = ir_b3(b, oc, 1, 2, 127) in
  let _z = ir_zero(st, 64) in let _0 = ir_p32(st, 0, od) in
  let _1 = ir_p64(st, 16, b) in let _2 = ir_p64(st, 24, ir) in
  let _r = iterate(ir_w_lower_s, n_ir, st + ((_z + _0 + _1 + _2) & 0), st + 16) in
  let oe = ir_g32(_r, 0) in let body_len = oe - body_start in
  let _pb = ir_sb(b, body_start - 1, body_len) in let _ps = ir_sb(b, sec_len_p, body_len + 2) in
  let of = ir_b5(b, oe + ((_pb + _ps) & 0), 11, 22, 1, ((0) << 8) | ((65) & 255)) in
  let og = ir_b3(b, of, 0, 11, 16) in
  let oh = ir_ew(b, og, ir_g32(data, 0)) in let oi = ir_ew(b, oh, ir_g32(data, 4)) in
  let oj = ir_ew(b, oi, ir_g32(data, 8)) in ir_ew(b, oj, ir_g32(data, 12));

/// [gs_multiarch_ir_bridge] ir path a64 (p) -> int [effect: mmap].
effect(mmap) fn ir_path_a64(p:int) -> int = let _0 = ir_b4(p, 0, 47, 116, 109, 112) in let _1 = ir_b4(p, _0, 47, 103, 115, 95) in let _2 = ir_b4(p, _1, 105, 114, 95, 97) in let _3 = ir_b4(p, _2, 54, 52, 46, 101) in let _4 = ir_b3(p, _3, 108, 102, 0) in p + (_4 & 0);
/// [gs_multiarch_ir_bridge] ir path x64 (p) -> int [effect: mmap].
effect(mmap) fn ir_path_x64(p:int) -> int = let _0 = ir_b4(p, 0, 47, 116, 109, 112) in let _1 = ir_b4(p, _0, 47, 103, 115, 95) in let _2 = ir_b4(p, _1, 105, 114, 95, 120) in let _3 = ir_b4(p, _2, 54, 52, 46, 101) in let _4 = ir_b3(p, _3, 108, 102, 0) in p + (_4 & 0);
/// [gs_multiarch_ir_bridge] ir path w32 (p) -> int [effect: mmap].
effect(mmap) fn ir_path_w32(p:int) -> int = let _0 = ir_b4(p, 0, 47, 116, 109, 112) in let _1 = ir_b4(p, _0, 47, 103, 115, 95) in let _2 = ir_b4(p, _1, 105, 114, 95, 119) in let _3 = ir_b4(p, _2, 51, 50, 46, 119) in let _4 = ir_b4(p, _3, 97, 115, 109, 0) in p + (_4 & 0);
/// [gs_multiarch_ir_bridge] ir print ok (out) -> int [effect: mmap, write].
effect(mmap,write) fn ir_print_ok(out:int) -> int =
  let _0 = ir_b4(out, 0, 73, 82, 95, 66) in let _1 = ir_b4(out, _0, 82, 73, 68, 71) in
  let _2 = ir_b4(out, _1, 69, 95, 79, 75) in let _3 = ir_eb(out, _2, 10) in sys_write(1, out, _3);

/// [gs_multiarch_ir_bridge] main (argc) -> int [effect: mmap, openat, write, fsync, close, exit_group].
effect(mmap,openat,write,fsync,close,exit_group) fn main(argc:int) -> int =
  let _a = argc & 0 in let mem = sys_mmap_rw(16384) in
  (mem <= 0) ? sys_exit(11) : (
    let ir = mem + 8192 + (_a & 0) in let data = mem + 9216 in let st = mem + 9472 in
    let _d = ir_fill_data(data) in let n_ir = ir_build_fnv1a(ir + (_d & 0), 16) in
    let h_ok = ir_eval(ir, data, 0, 16, mem + 10240) in
    let h_oob = ir_eval(ir, data, 0, 20, mem + 10240) in
    (n_ir != 7 || h_ok < 0 || h_oob != (0 - 11)) ? sys_exit(12) : (
      let ba = mem in let bx = mem + 2048 in let bw = mem + 4096 in
      let la = ir_emit_aarch64(ba, ir, n_ir, data, st) in
      let lx = ir_emit_x86_64(bx + (la & 0), ir, n_ir, data, st) in
      let lw = ir_emit_wasm32(bw + (lx & 0), ir, n_ir, data, st) in
      (a64_write_file(ir_path_a64(mem + 6144), ba, la) != 0) ? sys_exit(21) :
      (a64_write_file(ir_path_x64(mem + 6272), bx, lx) != 0) ? sys_exit(22) :
      (a64_write_file(ir_path_w32(mem + 6400), bw, lw) != 0) ? sys_exit(23) :
      let _w0 = ir_print_ok(mem + 6660) in sys_exit((_w0 == 13) ? 0 : 24)
    )
  );
