import "gs_a64_enc_common.gs"
// tools/gs-canon/gs_multiarch_ir_mfunc.gs
// Contour 4 / Mission 4.3: Multi-function pure-GS common IR -> {x86_64, aarch64, wasm32}.
// 3 sequential IR functions with real calls, local buffer frames, conditional branches,
// and unified non-libc error propagation (0=OK, 11=E_OOB, 12=E_BAD_MAGIC, 13=E_BAD_TAG).
// Scenario: framed packet ("GSF1" + "MULTIARCH-IR" + tag) using std/hash_noncrypto.gs constants.
// Compile: scripts/gs-selfhost-compile.sh tools/gs-canon/gs_multiarch_ir_mfunc.gs <out.elf> --cli

/// [gs_multiarch_ir_mfunc] mf u8 (b, o) -> int [effect: mmap].
effect(mmap) fn mf_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// [gs_multiarch_ir_mfunc] mf sb (b, o, v) -> int [effect: mmap].
effect(mmap) fn mf_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// [gs_multiarch_ir_mfunc] mf eb (b, o, v) -> int [effect: mmap].
effect(mmap) fn mf_eb(b:int, o:int, v:int) -> int = let _0 = mf_sb(b, o, v) in o + 1 + (_0 & 0);
/// [gs_multiarch_ir_mfunc] mf b2 (b, o, x0, x1) -> int [effect: mmap].
effect(mmap) fn mf_b2(b:int, o:int, x0:int, x1:int) -> int = let o1 = mf_eb(b, o, x0) in mf_eb(b, o1, x1);
/// [gs_multiarch_ir_mfunc] mf b3 (b, o, x0, x1, ...) -> int [effect: mmap].
effect(mmap) fn mf_b3(b:int, o:int, x0:int, x1:int, x2:int) -> int = let o1 = mf_b2(b, o, x0, x1) in mf_eb(b, o1, x2);
/// [gs_multiarch_ir_mfunc] mf b4 (b, o, x0, x1, ...) -> int [effect: mmap].
effect(mmap) fn mf_b4(b:int, o:int, x0:int, x1:int, x2:int, x3:int) -> int = let o1 = mf_b2(b, o, x0, x1) in mf_b2(b, o1, x2, x3);
/// [gs_multiarch_ir_mfunc] mf b5 (b, o, x0, x1, ...) -> int [effect: mmap].
effect(mmap) fn mf_b5(b:int, o:int, x0:int, x1:int, x2:int, x3:int, x4:int) -> int = let o1 = mf_b4(b, o, x0, x1, x2, x3) in mf_eb(b, o1, x4);

/// [gs_multiarch_ir_mfunc] mf p16 (b, o, v) -> int [effect: mmap].
effect(mmap) fn mf_p16(b:int, o:int, v:int) -> int = let _0 = mf_sb(b, o, v & 255) in let _1 = mf_sb(b, o + 1, (v >> 8) & 255) in (_0 + _1) & 0;
/// [gs_multiarch_ir_mfunc] mf p32 (b, o, v) -> int [effect: mmap].
effect(mmap) fn mf_p32(b:int, o:int, v:int) -> int = let _0 = mf_p16(b, o, v & 65535) in let _1 = mf_p16(b, o + 2, (v >> 16) & 65535) in (_0 + _1) & 0;
/// [gs_multiarch_ir_mfunc] mf p64 (b, o, v) -> int [effect: mmap].
effect(mmap) fn mf_p64(b:int, o:int, v:int) -> int = let _0 = mf_p32(b, o, v & 4294967295) in let _1 = mf_p32(b, o + 4, (v >> 32) & 4294967295) in (_0 + _1) & 0;
/// [gs_multiarch_ir_mfunc] mf ew (b, o, w) -> int [effect: mmap].
effect(mmap) fn mf_ew(b:int, o:int, w:int) -> int = let _0 = mf_p32(b, o, w) in o + 4 + (_0 & 0);
/// [gs_multiarch_ir_mfunc] mf g32 (b, o) -> int [effect: mmap].
effect(mmap) fn mf_g32(b:int, o:int) -> int = mf_u8(b, o) | (mf_u8(b, o + 1) << 8) | (mf_u8(b, o + 2) << 16) | (mf_u8(b, o + 3) << 24);
/// [gs_multiarch_ir_mfunc] mf zero s (dst, i, _u) -> int [effect: mmap].
effect(mmap) fn mf_zero_s(dst:int, i:int, _u:int) -> int = let _w = mf_sb(dst, i, 0) in dst + (_w & 0);
/// [gs_multiarch_ir_mfunc] mf zero (b, n) -> int [effect: mmap].
effect(mmap) fn mf_zero(b:int, n:int) -> int = (n <= 0) ? 0 : (iterate(mf_zero_s, n, b, 0) & 0);

// Packet data (16 bytes): "GSF1" + "MULTIARCH-IR"
/// [gs_multiarch_ir_mfunc] mf fill data (b) -> int [effect: mmap].
effect(mmap) fn mf_fill_data(b:int) -> int =
  let _0 = mf_b4(b, 0, 71, 83, 70, 49) in
  let _1 = mf_b4(b, _0, 77, 85, 76, 84) in
  let _2 = mf_b4(b, _1, 73, 65, 82, 67) in
  let _3 = mf_b4(b, _2, 72, 45, 73, 82) in _3 & 0;

// Common multi-function IR (16B/insn: op, dst, a, b)
// fn0: validate_magic(data, len) -> rc (uses local[0..3], checks "GSF1", err=12)
// fn1: hash_payload(data, start, end, exp_tag) -> rc, out=hash (uses local[0], std/hash_noncrypto.gs, err=11/13)
// fn2: entry_packet(data, start, end, exp_tag) -> calls fn0, calls fn1, propagates errors
// Opcodes: 1=FN_MAGIC, 2=FN_HASH, 3=FN_ENTRY
// Individual instructions encoded in IR buffer:
//   10=CHECK_MAGIC_BYTE(off, exp, err=12)
//   11=MOVI_H(imm)
//   12=LOOP_BEGIN
//   13=LOAD_LOCAL_XOR_MUL(cap, prime)
//   14=LOOP_END
//   15=CHECK_TAG(err=13)
//   16=CALL_FN(fn_id)
//   17=RET_OK
/// [gs_multiarch_ir_mfunc] mf ins (ir, idx, op, dst, ...) -> int [effect: mmap].
effect(mmap) fn mf_ins(ir:int, idx:int, op:int, dst:int, a:int, b:int) -> int =
  let o = idx * 16 in
  let _0 = mf_p32(ir, o, op) in let _1 = mf_p32(ir, o + 4, dst) in
  let _2 = mf_p32(ir, o + 8, a) in let _3 = mf_p32(ir, o + 12, b) in
  idx + 1 + ((_0 + _1 + _2 + _3) & 0);

/// [gs_multiarch_ir_mfunc] mf build ir (ir, cap) -> int [effect: mmap].
effect(mmap) fn mf_build_ir(ir:int, cap:int) -> int =
  let i0 = mf_ins(ir, 0, 10, 0, 71, 12) in  // magic[0] == 'G' via local[0]
  let i1 = mf_ins(ir, i0, 10, 1, 83, 12) in // magic[1] == 'S' via local[1]
  let i2 = mf_ins(ir, i1, 10, 2, 70, 12) in // magic[2] == 'F' via local[2]
  let i3 = mf_ins(ir, i2, 10, 3, 49, 12) in // magic[3] == '1' via local[3]
  let i4 = mf_ins(ir, i3, 11, 0, 2166136261, 0) in // FNV-1a-32 offset
  let i5 = mf_ins(ir, i4, 12, 0, 0, 0) in   // loop begin (idx < end)
  let i6 = mf_ins(ir, i5, 13, 0, cap, 16777619) in // bounds check + local buf + xor + mul
  let i7 = mf_ins(ir, i6, 14, 0, 0, 0) in   // loop end
  let i8 = mf_ins(ir, i7, 15, 0, 13, 0) in  // conditional tag check (err=13)
  let i9 = mf_ins(ir, i8, 16, 0, 0, 0) in   // entry calls fn0 (validate_magic)
  let ia = mf_ins(ir, i9, 16, 1, 0, 0) in   // entry calls fn1 (hash_payload)
  mf_ins(ir, ia, 17, 0, 0, 0);              // ret ok

// Consumer 1: Pure-GS IR Interpreter (oracle)
/// [gs_multiarch_ir_mfunc] mf oracle magic (data, local, idx, exp) -> int [effect: mmap].
effect(mmap) fn mf_oracle_magic(data:int, local:int, idx:int, exp:int) -> int =
  let b = mf_u8(data, idx) in
  let _w = mf_sb(local, idx, b) in
  let v = mf_u8(local, idx + (_w & 0)) in
  (v == exp) ? 0 : 12;

/// [gs_multiarch_ir_mfunc] mf oracle hstep (st, _i, ctx) -> int [effect: mmap].
effect(mmap) fn mf_oracle_hstep(st:int, _i:int, ctx:int) -> int =
  let err = mf_g32(st, 12) in
  let idx = mf_g32(st, 4) in let end_i = mf_g32(st, 8) in
  let cap = mf_g32(ctx, 8) in let h = mf_g32(st, 0) in
  let data = mf_g32(ctx, 0) | (mf_g32(ctx, 4) << 32) in
  let local = ctx + 16 in
  let oob = ((err == 0) && (idx < end_i) && (idx >= cap)) ? 1 : 0 in
  let act = ((err == 0) && (idx < end_i) && (idx < cap)) ? 1 : 0 in
  let b = (act != 0) ? mf_u8(data, idx) : 0 in
  let _wl = (act != 0) ? mf_sb(local, 0, b) : 0 in
  let lb = (act != 0) ? mf_u8(local, 0 + (_wl & 0)) : 0 in
  let nh = (act != 0) ? (((h ^ lb) * 16777619) & 4294967295) : h in
  let nidx = (act != 0) ? (idx + 1) : idx in
  let nerr = (oob != 0) ? 11 : err in
  let _0 = mf_p32(st, 0, nh) in let _1 = mf_p32(st, 4, nidx) in let _2 = mf_p32(st, 12, nerr) in
  st + ((_0 + _1 + _2) & 0);

/// [gs_multiarch_ir_mfunc] mf oracle run (data, start_i, end_i, exp_tag, ...) -> int [effect: mmap].
effect(mmap) fn mf_oracle_run(data:int, start_i:int, end_i:int, exp_tag:int, st:int) -> int =
  let m0 = mf_oracle_magic(data, st + 64, 0, 71) in
  let m1 = (m0 != 0) ? m0 : mf_oracle_magic(data, st + 64, 1, 83) in
  let m2 = (m1 != 0) ? m1 : mf_oracle_magic(data, st + 64, 2, 70) in
  let m3 = (m2 != 0) ? m2 : mf_oracle_magic(data, st + 64, 3, 49) in
  let _0 = mf_p32(st, 0, 2166136261) in let _1 = mf_p32(st, 4, start_i) in
  let _2 = mf_p32(st, 8, end_i) in let _3 = mf_p32(st, 12, m3) in
  let _4 = mf_p64(st, 16, data) in let _5 = mf_p32(st, 24, 16) in
  let _r = iterate(mf_oracle_hstep, 32, st + ((_0 + _1 + _2 + _3 + _4 + _5) & 0), st + 16) in
  let err = mf_g32(_r, 12) in let h = mf_g32(_r, 0) in
  (err != 0) ? (0 - err) : (((h & 255) != exp_tag) ? (0 - 13) : h);

// ELF64 header helper
/// [gs_multiarch_ir_mfunc] mf elf64 hdr (b, mach, entry_off, filesz, ...) -> int [effect: mmap].
effect(mmap) fn mf_elf64_hdr(b:int, mach:int, entry_off:int, filesz:int, page:int) -> int =
  let _z = mf_zero(b, 120) in
  let _0 = mf_b4(b, 0 + (_z & 0), 127, 69, 76, 70) in
  let _1 = mf_b4(b, 4 + (_0 & 0), 2, 1, 1, 0) in
  let _2 = mf_p16(b, 16 + (_1 & 0), 2) in let _3 = mf_p16(b, 18, mach) in
  let _4 = mf_p32(b, 20, 1) in let _5 = mf_p64(b, 24, 4194304 + entry_off) in
  let _6 = mf_p64(b, 32, 64) in let _7 = mf_p16(b, 52, 64) in
  let _8 = mf_p16(b, 54, 56) in let _9 = mf_p16(b, 56, 1) in
  let _a = mf_p32(b, 64, 1) in let _b = mf_p32(b, 68, 5) in
  let _c = mf_p64(b, 72, 0) in let _d = mf_p64(b, 80, 4194304) in
  let _e = mf_p64(b, 88, 4194304) in let _f = mf_p64(b, 96, filesz) in
  let _g = mf_p64(b, 104, filesz) in let _h = mf_p64(b, 112, page) in
  (_2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _g + _h) & 0;

// AArch64 encoding helpers
/// [gs_multiarch_ir_mfunc] a64 and imm255 (rd, rn) -> int.
fn a64_and_imm255(rd:int, rn:int) -> int = 301997056 | (rn << 5) | rd; // and wd, wn, #0xff

// Consumer 2: IR -> AArch64 ELF64 (3 sequential functions with bl/ret, local stack buffers, error prop)
// ABI:
//   fn0 validate_magic(x0=data) -> w0=rc (0 or 12); uses [sp..sp+15] local buffer
//   fn1 hash_payload(x0=data, w1=start, w2=end, x3=out, w4=exp_tag) -> w0=rc (0, 11, 13); uses [sp..sp+15]
//   fn2 entry_packet(x0=data, w1=start, w2=end, x3=out, w4=exp_tag) -> calls fn0, calls fn1
/// [gs_multiarch_ir_mfunc] mf a64 magic s (st, i, ctx) -> int [effect: mmap].
effect(mmap) fn mf_a64_magic_s(st:int, i:int, ctx:int) -> int =
  let b = mf_g32(ctx, 0) | (mf_g32(ctx, 4) << 32) in
  let ir = mf_g32(ctx, 8) | (mf_g32(ctx, 12) << 32) in
  let o = mf_g32(st, 0) in let io = i * 16 in
  let op = mf_g32(ir, io) in let idx = mf_g32(ir, io + 4) in let exp = mf_g32(ir, io + 8) in
  let err = mf_g32(ir, io + 12) in
  let o1 = (op != 10) ? o : (
    let t0 = mf_ew(b, o, a64_ldrb_imm(5, 0, idx)) in
    let t1 = mf_ew(b, t0, a64_strb_imm(5, 31, idx)) in
    let t2 = mf_ew(b, t1, a64_ldrb_imm(6, 31, idx)) in
    let t3 = mf_ew(b, t2, a64_cmp_imm(6, exp)) in
    let t4 = mf_ew(b, t3, a64_bcond(0, 4)) in // eq -> skip err return
    let t5 = mf_ew(b, t4, a64_movz(0, err)) in
    let t6 = mf_ew(b, t5, a64_add64_imm(31, 31, 16)) in
    mf_ew(b, t6, 3596551104)
  ) in
  let _u = mf_p32(st, 0, o1) in st + (_u & 0);

/// [gs_multiarch_ir_mfunc] mf emit aarch64 (b, ir, n_ir, data, ...) -> int [effect: mmap].
effect(mmap) fn mf_emit_aarch64(b:int, ir:int, n_ir:int, data:int, exp_tag:int, st:int) -> int =
  // fn0: validate_magic at offset 120
  let o0 = 120 in
  let o1 = mf_ew(b, o0, a64_sub64_imm(31, 31, 16)) in
  let _z = mf_zero(st, 32) in let _s0 = mf_p32(st, 0, o1) in
  let _s1 = mf_p64(st, 16, b) in let _s2 = mf_p64(st, 24, ir) in
  let _rm = iterate(mf_a64_magic_s, n_ir, st + ((_z + _s0 + _s1 + _s2) & 0), st + 16) in
  let o2 = mf_g32(_rm, 0) in
  let o3 = mf_ew(b, o2, a64_movz(0, 0)) in
  let o4 = mf_ew(b, o3, a64_add64_imm(31, 31, 16)) in
  let o5 = mf_ew(b, o4, 3596551104) in // ret
  // fn1: hash_payload at o5
  let fn1_off = o5 in
  let p0 = mf_ew(b, o5, a64_sub64_imm(31, 31, 16)) in
  let p1 = mf_ew(b, p0, a64_movz(9, 2166136261 & 65535)) in
  let p2 = mf_ew(b, p1, a64_movk1(9, (2166136261 >> 16) & 65535)) in
  let lp = p2 in
  let p3 = mf_ew(b, p2, a64_cmp_reg(1, 2)) in
  let b_done_p = p3 in let p4 = mf_ew(b, p3, 0) in
  let p5 = mf_ew(b, p4, a64_cmp_imm(1, 16)) in
  let b_oob_p = p5 in let p6 = mf_ew(b, p5, 0) in
  let p7 = mf_ew(b, p6, a64_ldrb_reg(5, 0, 1)) in
  let p8 = mf_ew(b, p7, a64_strb_imm(5, 31, 0)) in
  let p9 = mf_ew(b, p8, a64_ldrb_imm(6, 31, 0)) in
  let pa = mf_ew(b, p9, a64_eor_reg(9, 9, 6)) in
  let pb = mf_ew(b, pa, a64_movz(7, 16777619 & 65535)) in
  let pc = mf_ew(b, pb, a64_movk1(7, (16777619 >> 16) & 65535)) in
  let pd = mf_ew(b, pc, a64_mul_reg(9, 9, 7)) in
  let pe = mf_ew(b, pd, a64_add_imm(1, 1, 1)) in
  let pf = mf_ew(b, pe, 335544320 | (((lp - pe) >> 2) & 67108863)) in // b lp
  let done_off = pf in
  let q0 = mf_ew(b, pf, a64_and_imm255(10, 9)) in
  let q1 = mf_ew(b, q0, a64_cmp_reg(10, 4)) in
  let q2 = mf_ew(b, q1, a64_bcond(0, 4)) in // eq -> ok
  let q3 = mf_ew(b, q2, a64_movz(0, 13)) in
  let q4 = mf_ew(b, q3, a64_add64_imm(31, 31, 16)) in
  let q5 = mf_ew(b, q4, 3596551104) in
  let q6 = mf_ew(b, q5, a64_str_w_imm(9, 3, 0)) in
  let q7 = mf_ew(b, q6, a64_movz(0, 0)) in
  let q8 = mf_ew(b, q7, a64_add64_imm(31, 31, 16)) in
  let q9 = mf_ew(b, q8, 3596551104) in
  let oob_off = q9 in
  let r0 = mf_ew(b, q9, a64_movz(0, 11)) in
  let r1 = mf_ew(b, r0, a64_add64_imm(31, 31, 16)) in
  let r2 = mf_ew(b, r1, 3596551104) in
  let _pb1 = mf_p32(b, b_done_p, a64_bcond(2, (done_off - b_done_p) >> 2)) in // cs (unsigned >=)
  let _pb2 = mf_p32(b, b_oob_p, a64_bcond(2, (oob_off - b_oob_p) >> 2)) in
  // fn2: entry_packet at r2 (saves x30,x19..x23, calls fn0, propagates err, calls fn1)
  let fn2_off = r2 + ((_pb1 + _pb2) & 0) in
  // Clean 64-bit stores: str x30,[sp,#16]; str x19,[sp,#24]; str x20,[sp,#32]; str x21,[sp,#40]; str x22,[sp,#48]; str x23,[sp,#56]
  let u0 = mf_ew(b, fn2_off, a64_sub64_imm(31, 31, 64)) in
  let u1 = mf_ew(b, u0, 4177526814 | (2 << 10) | (31 << 5)) in // str x30,[sp,#16]
  let u2 = mf_ew(b, u1, a64_mov64_reg(19, 0)) in
  let u3 = mf_ew(b, u2, a64_mov64_reg(20, 1)) in
  let u4 = mf_ew(b, u3, a64_mov64_reg(21, 2)) in
  let u5 = mf_ew(b, u4, a64_mov64_reg(22, 3)) in
  let u6 = mf_ew(b, u5, a64_mov64_reg(23, 4)) in
  let u7 = mf_ew(b, u6, a64_bl((120 - u6) >> 2)) in // call fn0(data)
  let u8 = mf_ew(b, u7, a64_cmp_imm(0, 0)) in
  let u9 = mf_ew(b, u8, a64_bcond(1, 7)) in // ne -> return rc from fn0
  let ua = mf_ew(b, u9, a64_mov64_reg(0, 19)) in
  let ub = mf_ew(b, ua, a64_mov64_reg(1, 20)) in
  let uc = mf_ew(b, ub, a64_mov64_reg(2, 21)) in
  let ud = mf_ew(b, uc, a64_mov64_reg(3, 22)) in
  let ue = mf_ew(b, ud, a64_mov64_reg(4, 23)) in
  let uf = mf_ew(b, ue, a64_bl((fn1_off - ue) >> 2)) in // call fn1
  let ug = mf_ew(b, uf, 4181721118 | (2 << 10) | (31 << 5)) in // ldr x30,[sp,#16]
  let uh = mf_ew(b, ug, a64_add64_imm(31, 31, 64)) in
  let ui = mf_ew(b, uh, 3596551104) in // ret
  // _start at ui: read 1 byte ('0'=ok, '1'=oob, '2'=bad magic, '3'=bad tag)
  let entry_off = ui in
  let x0 = mf_ew(b, ui, a64_sub64_imm(31, 31, 64)) in
  let x1 = mf_ew(b, x0, a64_movz64(0, 0)) in
  let x2 = mf_ew(b, x1, a64_add64_imm(1, 31, 16)) in
  let x3 = mf_ew(b, x2, a64_movz64(2, 1)) in
  let x4 = mf_ew(b, x3, a64_movz64(8, 63)) in
  let x5 = mf_ew(b, x4, 3556769793) in // svc #0 read
  let x6 = mf_ew(b, x5, a64_ldrb_imm(24, 31, 16)) in // mode char
  let adr0_p = x6 in let x7 = mf_ew(b, x6, 0) in // adr x0, data_ok
  let x8 = mf_ew(b, x7, a64_movz(1, 4)) in // start=4
  let x9 = mf_ew(b, x8, a64_movz(2, 16)) in // end=16
  let xa = mf_ew(b, x9, a64_add64_imm(3, 31, 0)) in // out=sp
  let xb = mf_ew(b, xa, a64_movz(4, exp_tag)) in
  // if mode=='1': end=24
  let xc = mf_ew(b, xb, a64_cmp_imm(24, 49)) in
  let xd = mf_ew(b, xc, a64_bcond(1, 2)) in
  let xe = mf_ew(b, xd, a64_movz(2, 24)) in
  // if mode=='2': x0 += 16 (bad magic packet)
  let xf = mf_ew(b, xe, a64_cmp_imm(24, 50)) in
  let xg = mf_ew(b, xf, a64_bcond(1, 2)) in
  let xh = mf_ew(b, xg, a64_add64_imm(0, 0, 16)) in
  // if mode=='3': exp_tag ^= 0xff (bad tag)
  let xi = mf_ew(b, xh, a64_cmp_imm(24, 51)) in
  let xj = mf_ew(b, xi, a64_bcond(1, 2)) in
  let xk = mf_ew(b, xj, a64_movz(4, exp_tag ^ 255)) in
  let xl = mf_ew(b, xk, a64_bl((fn2_off - xk) >> 2)) in // call fn2
  let xm = mf_ew(b, xl, a64_mov64_reg(20, 0)) in
  let xn = mf_ew(b, xm, a64_cmp_imm(20, 0)) in
  let xo = mf_ew(b, xn, a64_bcond(1, 6)) in
  let xp = mf_ew(b, xo, a64_movz64(0, 1)) in
  let xq = mf_ew(b, xp, a64_add64_imm(1, 31, 0)) in
  let xr = mf_ew(b, xq, a64_movz64(2, 4)) in
  let xs = mf_ew(b, xr, a64_movz64(8, 64)) in
  let xt = mf_ew(b, xs, 3556769793) in // svc #0 write
  let xu = mf_ew(b, xt, a64_mov64_reg(0, 20)) in
  let xv = mf_ew(b, xu, a64_movz64(8, 93)) in
  let xw = mf_ew(b, xv, 3556769793) in // svc #0 exit
  let _pa = mf_p32(b, adr0_p, a64_adr(0, xw - adr0_p)) in
  // data_ok (16B) + data_bad_magic (16B)
  let d0 = mf_ew(b, xw + (_pa & 0), mf_g32(data, 0)) in
  let d1 = mf_ew(b, d0, mf_g32(data, 4)) in
  let d2 = mf_ew(b, d1, mf_g32(data, 8)) in
  let d3 = mf_ew(b, d2, mf_g32(data, 12)) in
  let d4 = mf_ew(b, d3, (mf_g32(data, 0) & 4294967040) | 88) in // 'XSF1'
  let d5 = mf_ew(b, d4, mf_g32(data, 4)) in
  let d6 = mf_ew(b, d5, mf_g32(data, 8)) in
  let d7 = mf_ew(b, d6, mf_g32(data, 12)) in
  let _hd = mf_elf64_hdr(b, 183, entry_off, d7, 65536) in d7 + (_hd & 0);

// Consumer 3: IR -> x86_64 ELF64 (3 sequential functions with call/ret, local stack buffers, error prop)
// SysV ABI: rdi=data, esi=start, edx=end, rcx=out, r8d=exp_tag
/// [gs_multiarch_ir_mfunc] mf x64 magic s (st, i, ctx) -> int [effect: mmap].
effect(mmap) fn mf_x64_magic_s(st:int, i:int, ctx:int) -> int =
  let b = mf_g32(ctx, 0) | (mf_g32(ctx, 4) << 32) in
  let ir = mf_g32(ctx, 8) | (mf_g32(ctx, 12) << 32) in
  let o = mf_g32(st, 0) in let io = i * 16 in
  let op = mf_g32(ir, io) in let idx = mf_g32(ir, io + 4) in let exp = mf_g32(ir, io + 8) in
  let err = mf_g32(ir, io + 12) in
  let o1 = (op != 10) ? o : (
    let t0 = mf_b4(b, o, 15, 182, 71, idx) in         // movzx eax, byte [rdi+idx]
    let t1 = mf_b4(b, t0, 136, 68, 36, idx) in        // mov byte [rsp+idx], al
    let t2 = mf_b5(b, t1, 15, 182, 68, 36, idx) in    // movzx eax, byte [rsp+idx]
    let t3 = mf_b3(b, t2, 131, 248, exp) in           // cmp eax, exp
    let t4 = mf_b2(b, t3, 116, 10) in                 // je +10 (skip err ret)
    let t5 = mf_eb(b, t4, 184) in                     // mov eax, err
    let t6 = mf_ew(b, t5, err) in
    let t7 = mf_b4(b, t6, 72, 131, 196, 16) in        // add rsp, 16
    mf_eb(b, t7, 195)                                 // ret
  ) in
  let _u = mf_p32(st, 0, o1) in st + (_u & 0);

/// [gs_multiarch_ir_mfunc] mf emit x86 64 (b, ir, n_ir, data, ...) -> int [effect: mmap].
effect(mmap) fn mf_emit_x86_64(b:int, ir:int, n_ir:int, data:int, exp_tag:int, st:int) -> int =
  // fn0: validate_magic at 120
  let o0 = mf_b4(b, 120, 72, 131, 236, 16) in // sub rsp, 16
  let _z = mf_zero(st, 32) in let _s0 = mf_p32(st, 0, o0) in
  let _s1 = mf_p64(st, 16, b) in let _s2 = mf_p64(st, 24, ir) in
  let _rm = iterate(mf_x64_magic_s, n_ir, st + ((_z + _s0 + _s1 + _s2) & 0), st + 16) in
  let o1 = mf_g32(_rm, 0) in
  let o2 = mf_b2(b, o1, 49, 192) in // xor eax, eax
  let o3 = mf_b4(b, o2, 72, 131, 196, 16) in // add rsp, 16
  let o4 = mf_eb(b, o3, 195) in // ret
  // fn1: hash_payload at o4
  let fn1_off = o4 in
  let p0 = mf_b4(b, o4, 72, 131, 236, 16) in // sub rsp, 16
  let p1 = mf_eb(b, p0, 184) in let p2 = mf_ew(b, p1, 2166136261) in // mov eax, basis
  let lp = p2 in
  let p3 = mf_b2(b, p2, 57, 214) in // cmp esi, edx
  let j_done = p3 in let p4 = mf_b2(b, p3, 115, 0) in // jae done
  let p5 = mf_b3(b, p4, 131, 254, 16) in // cmp esi, 16
  let j_oob = p5 in let p6 = mf_b2(b, p5, 115, 0) in // jae oob
  let p7 = mf_b5(b, p6, 68, 15, 182, 4, 55) in // movzx r8d, byte [rdi+rsi] -> wait! preserve r8d (exp_tag)! Use r9d!
  // Use r9d (44 0f b6 0c 37) for temp byte, r10d (41 ba imm32) for prime
  let q7 = mf_b5(b, p6, 68, 15, 182, 12, 55) in // movzx r9d, byte [rdi+rsi]
  let q8 = mf_b4(b, q7, 68, 136, 12, 36) in // mov byte [rsp], r9b
  let q9 = mf_b5(b, q8, 68, 15, 182, 12, 36) in // movzx r9d, byte [rsp]
  let qa = mf_b3(b, q9, 68, 49, 200) in // xor eax, r9d
  let qb = mf_b2(b, qa, 65, 186) in let qc = mf_ew(b, qb, 16777619) in // mov r10d, prime
  let qd = mf_b4(b, qc, 65, 15, 175, 194) in // imul eax, r10d
  let qe = mf_b2(b, qd, 255, 198) in // inc esi
  let qf = mf_b2(b, qe, 235, (lp - (qe + 2)) & 255) in // jmp lp
  let done_off = qf in
  let r0 = mf_b3(b, qf, 65, 137, 193) in // mov r9d, eax
  let r1 = mf_b4(b, r0, 65, 129, 225, 255) in let r2 = mf_b3(b, r1, 0, 0, 0) in // and r9d, 255
  let r3 = mf_b3(b, r2, 69, 57, 193) in // cmp r9d, r8d
  let r4 = mf_b2(b, r3, 116, 10) in // je +10 (skip err 13)
  let r5 = mf_eb(b, r4, 184) in let r6 = mf_ew(b, r5, 13) in
  let r7 = mf_b4(b, r6, 72, 131, 196, 16) in let r8 = mf_eb(b, r7, 195) in
  let r9 = mf_b2(b, r8, 137, 1) in // mov [rcx], eax
  let ra = mf_b2(b, r9, 49, 192) in // xor eax, eax
  let rb = mf_b4(b, ra, 72, 131, 196, 16) in let rc = mf_eb(b, rb, 195) in
  let oob_off = rc in
  let s0 = mf_eb(b, rc, 184) in let s1 = mf_ew(b, s0, 11) in
  let s2 = mf_b4(b, s1, 72, 131, 196, 16) in let s3 = mf_eb(b, s2, 195) in
  let _j1 = mf_sb(b, j_done + 1, (done_off - (j_done + 2)) & 255) in
  let _j2 = mf_sb(b, j_oob + 1, (oob_off - (j_oob + 2)) & 255) in
  // fn2: entry_packet at s3 (saves rdi,rsi,rdx,rcx,r8; calls fn0; propagates err; calls fn1)
  let fn2_off = s3 + ((_j1 + _j2) & 0) in
  let t0 = mf_b5(b, fn2_off, 87, 86, 82, 81, 65) in let t1 = mf_eb(b, t0, 80) in // push rdi,rsi,rdx,rcx,r8
  let t2 = mf_eb(b, t1, 232) in let t3 = mf_ew(b, t2, 120 - (t1 + 5)) in // call fn0
  let t4 = mf_b2(b, t3, 133, 192) in // test eax, eax
  let j_err = t4 in let t5 = mf_b2(b, t4, 117, 0) in // jne ret_err
  let t6 = mf_b2(b, t5, 65, 88) in // pop r8
  let t7 = mf_b4(b, t6, 89, 90, 94, 95) in // pop rcx,rdx,rsi,rdi
  let t8 = mf_eb(b, t7, 232) in let t9 = mf_ew(b, t8, fn1_off - (t7 + 5)) in // call fn1
  let ta = mf_eb(b, t9, 195) in // ret
  let err_off = ta in
  let tb = mf_b4(b, ta, 72, 131, 196, 40) in // add rsp, 40
  let tc = mf_eb(b, tb, 195) in // ret
  let _je = mf_sb(b, j_err + 1, (err_off - (j_err + 2)) & 255) in
  // _start at tc
  let entry_off = tc + (_je & 0) in
  let u0 = mf_b4(b, tc + (_je & 0), 72, 131, 236, 32) in
  let u1 = mf_b4(b, u0, 49, 192, 49, 255) in
  let u2 = mf_b5(b, u1, 72, 141, 116, 36, 16) in
  let u3 = mf_b5(b, u2, 186, 1, 0, 0, 0) in
  let u4 = mf_b2(b, u3, 15, 5) in // syscall read
  let lea_p = u4 in let u5 = mf_b3(b, u4, 72, 141, 61) in let u6 = mf_ew(b, u5, 0) in // lea rdi,[rip+data]
  let u7 = mf_b5(b, u6, 190, 4, 0, 0, 0) in // mov esi, 4
  let u8 = mf_b5(b, u7, 186, 16, 0, 0, 0) in // mov edx, 16
  let u9 = mf_b3(b, u8, 72, 137, 225) in // mov rcx, rsp
  let ua = mf_b2(b, u9, 65, 184) in let ub = mf_ew(b, ua, exp_tag) in // mov r8d, exp_tag
  // mode=='1': edx=24
  let uc = mf_b5(b, ub, 128, 124, 36, 16, 49) in
  let ud = mf_b2(b, uc, 117, 5) in let ue = mf_eb(b, ud, 186) in let uf = mf_ew(b, ue, 24) in
  // mode=='2': rdi += 16
  let ug = mf_b5(b, uf, 128, 124, 36, 16, 50) in
  let uh = mf_b2(b, ug, 117, 4) in let ui = mf_b4(b, uh, 72, 131, 199, 16) in
  // mode=='3': r8d = exp_tag ^ 255
  let uj = mf_b5(b, ui, 128, 124, 36, 16, 51) in
  let uk = mf_b2(b, uj, 117, 6) in let ul = mf_b2(b, uk, 65, 184) in let um = mf_ew(b, ul, exp_tag ^ 255) in
  let un = mf_eb(b, um, 232) in let uo = mf_ew(b, un, fn2_off - (um + 5)) in // call fn2
  let up = mf_b2(b, uo, 137, 195) in // mov ebx, eax
  let uq = mf_b4(b, up, 133, 192, 117, 20) in // test eax,eax; jne +20
  let ur = mf_b5(b, uq, 184, 1, 0, 0, 0) in
  let us = mf_b5(b, ur, 191, 1, 0, 0, 0) in
  let ut = mf_b3(b, us, 72, 137, 230) in
  let uu = mf_b5(b, ut, 186, 4, 0, 0, 0) in
  let uv = mf_b2(b, uu, 15, 5) in // syscall write
  let uw = mf_b3(b, uv, 137, 223, 184) in let ux = mf_ew(b, uw, 60) in // mov edi, ebx; mov eax, 60
  let uy = mf_b2(b, ux, 15, 5) in // syscall exit
  let _pl = mf_p32(b, lea_p + 3, uy - (lea_p + 7)) in
  let d0 = mf_ew(b, uy + (_pl & 0), mf_g32(data, 0)) in
  let d1 = mf_ew(b, d0, mf_g32(data, 4)) in
  let d2 = mf_ew(b, d1, mf_g32(data, 8)) in
  let d3 = mf_ew(b, d2, mf_g32(data, 12)) in
  let d4 = mf_ew(b, d3, (mf_g32(data, 0) & 4294967040) | 88) in
  let d5 = mf_ew(b, d4, mf_g32(data, 4)) in
  let d6 = mf_ew(b, d5, mf_g32(data, 8)) in
  let d7 = mf_ew(b, d6, mf_g32(data, 12)) in
  let _hd = mf_elf64_hdr(b, 62, entry_off, d7, 4096) in d7 + (_hd & 0);

// Consumer 4: IR -> Wasm32 MVP bytecode (3 functions: fn0=validate_magic, fn1=hash_payload, fn2=entry_packet)
/// [gs_multiarch_ir_mfunc] mf sleb s (st, _i, _u) -> int [effect: mmap].
effect(mmap) fn mf_sleb_s(st:int, _i:int, _u:int) -> int =
  let done = mf_g32(st, 16) in
  let b = mf_g32(st, 0) | (mf_g32(st, 4) << 32) in
  let o = mf_g32(st, 8) in let n0 = mf_g32(st, 12) in
  let n = ((n0 & 2147483648) != 0) ? (n0 - 4294967296) : n0 in
  let bt = n & 127 in
  let nn = (n < 0) ? (((n >> 7) & 33554431) - 33554432) : ((n >> 7) & 33554431) in
  let s1 = ((nn == 0) && ((bt & 64) == 0)) ? 1 : 0 in
  let s2 = ((nn == (0 - 1)) && ((bt & 64) != 0)) ? 1 : 0 in
  let stop = s1 | s2 in
  let _0 = (done != 0) ? 0 : mf_sb(b, o, (stop != 0) ? bt : (bt | 128)) in
  let _1 = (done != 0) ? 0 : mf_p32(st, 8, o + 1) in
  let _2 = (done != 0) ? 0 : mf_p32(st, 12, nn) in
  let _3 = (done != 0) ? 0 : mf_p32(st, 16, stop) in
  st + ((_0 + _1 + _2 + _3) & 0);

/// [gs_multiarch_ir_mfunc] mf wsleb (b, o, v, st) -> int [effect: mmap].
effect(mmap) fn mf_wsleb(b:int, o:int, v:int, st:int) -> int =
  let _0 = mf_p64(st, 0, b) in let _1 = mf_p32(st, 8, o) in
  let _2 = mf_p32(st, 12, v) in let _3 = mf_p32(st, 16, 0) in
  let _r = iterate(mf_sleb_s, 6, st + ((_0 + _1 + _2 + _3) & 0), 0) in mf_g32(_r, 8);

/// [gs_multiarch_ir_mfunc] mf wic (b, o, v, st) -> int [effect: mmap].
effect(mmap) fn mf_wic(b:int, o:int, v:int, st:int) -> int = let o1 = mf_eb(b, o, 65) in mf_wsleb(b, o1, v, st);

/// [gs_multiarch_ir_mfunc] mf w magic s (st, i, ctx) -> int [effect: mmap].
effect(mmap) fn mf_w_magic_s(st:int, i:int, ctx:int) -> int =
  let b = mf_g32(ctx, 0) | (mf_g32(ctx, 4) << 32) in
  let ir = mf_g32(ctx, 8) | (mf_g32(ctx, 12) << 32) in
  let tmp = ctx + 16 in let o = mf_g32(st, 0) in let io = i * 16 in
  let op = mf_g32(ir, io) in let idx = mf_g32(ir, io + 4) in let exp = mf_g32(ir, io + 8) in
  let err = mf_g32(ir, io + 12) in
  let o1 = (op != 10) ? o : (
    // mem[64+idx] = mem[base+idx]; if mem[64+idx] != exp return err
    let t0 = mf_wic(b, o, 64, tmp) in
    let t1 = mf_b2(b, t0, 32, 0) in
    let t2 = mf_b4(b, t1, 45, 0, idx, 58) in
    let t3 = mf_b2(b, t2, 0, idx) in
    let t4_ = mf_wic(b, t3, 64, tmp) in let t4 = mf_b2(b, t4_, 45, 0) in
    let t5 = mf_eb(b, t4, idx) in
    let t6 = mf_wic(b, t5, exp, tmp) in
    let t7 = mf_b4(b, t6, 71, 4, 64, 65) in // i32.ne; if
    let t8 = mf_b3(b, t7, err, 15, 11) in     // i32.const err; return; end
    t8
  ) in
  let _u = mf_p32(st, 0, o1) in st + (_u & 0);

/// [gs_multiarch_ir_mfunc] mf emit wasm32 (b, ir, n_ir, data, ...) -> int [effect: mmap].
effect(mmap) fn mf_emit_wasm32(b:int, ir:int, n_ir:int, data:int, st:int) -> int =
  // Header + Type section (3 types: (i32)->i32, (i32,i32,i32,i32)->i32, (i32,i32,i32,i32,i32)->i32)
  let o0 = mf_b4(b, 0, 0, 97, 115, 109) in let o1 = mf_b4(b, o0, 1, 0, 0, 0) in
  let tsec = o1 in let t0 = mf_b4(b, o1, 1, 20, 3, 96) in
  let t1 = mf_b4(b, t0, 1, 127, 1, 127) in                    // type 0: (i32)->i32
  let t2 = mf_b4(b, t1, 96, 4, 127, 127) in
  let t3 = mf_b4(b, t2, 127, 127, 1, 127) in                  // type 1: (i32,i32,i32,i32)->i32
  let t4 = mf_b4(b, t3, 96, 5, 127, 127) in
  let t5 = mf_b5(b, t4, 127, 127, 127, 1, 127) in             // type 2: (i32,i32,i32,i32,i32)->i32
  let _tsl = mf_sb(b, tsec + 1, t5 - (tsec + 2)) in
  // Function section: 3 functions [type 0, type 1, type 2]
  let f0 = mf_b5(b, t5 + (_tsl & 0), 3, 4, 3, 0, 1) in let f1 = mf_eb(b, f0, 2) in
  // Memory section: 1 page
  let m0 = mf_b5(b, f1, 5, 3, 1, 0, 1) in
  // Export section: memory, run (func 2)
  let e0 = mf_b4(b, m0, 7, 16, 2, 6) in let e1 = mf_b4(b, e0, 109, 101, 109, 111) in
  let e2 = mf_b4(b, e1, 114, 121, 2, 0) in let e3 = mf_b4(b, e2, 3, 114, 117, 110) in let e4 = mf_b2(b, e3, 0, 2) in
  // Code section (size patched at end)
  let csec = e4 in let c0 = mf_b4(b, e4, 10, 0, 0, 3) in
  // body 0: fn0 validate_magic(base:0) -> i32
  let b0_len_p = c0 in let b0 = mf_b2(b, c0, 0, 0) in
  let _z = mf_zero(st, 64) in let _s0 = mf_p32(st, 0, b0) in
  let _s1 = mf_p64(st, 16, b) in let _s2 = mf_p64(st, 24, ir) in
  let _rm = iterate(mf_w_magic_s, n_ir, st + ((_z + _s0 + _s1 + _s2) & 0), st + 16) in
  let b0_end = mf_b3(b, mf_g32(_rm, 0), 65, 0, 11) in // i32.const 0; end
  let _pb0 = mf_sb(b, b0_len_p, b0_end - (b0_len_p + 1)) in
  // body 1: fn1 hash_payload(base:0, start:1, end:2, exp_tag:3) -> i32 (locals: h:4, b:5)
  let b1_len_p = b0_end + (_pb0 & 0) in let b1_s = mf_b4(b, b1_len_p, 0, 1, 2, 127) in
  let h0 = mf_wic(b, b1_s, 2166136261, st + 16) in let h1 = mf_b2(b, h0, 33, 4) in // h = basis
  let h2 = mf_b4(b, h1, 2, 64, 3, 64) in // block; loop
  let h3 = mf_b5(b, h2, 32, 1, 32, 2, 79) in // i >= end -> br 1
  let h4 = mf_b2(b, h3, 13, 1) in
  let h5 = mf_b2(b, h4, 32, 1) in let h6 = mf_b2(b, h5, 65, 16) in // i >= 16 -> return 11
  let h7 = mf_b5(b, h6, 79, 4, 64, 65, 11) in let h8 = mf_b2(b, h7, 15, 11) in
  // local mem[80] = mem[base+i]
  let h9_ = mf_wic(b, h8, 80, st + 16) in let h9 = mf_b2(b, h9_, 32, 0) in let ha = mf_b4(b, h9, 32, 1, 106, 45) in
  let hb = mf_b5(b, ha, 0, 0, 58, 0, 0) in
  let hc_ = mf_wic(b, hb, 80, st + 16) in let hc = mf_b3(b, hc_, 45, 0, 0) in let hd = mf_b2(b, hc, 33, 5) in
  let he = mf_b5(b, hd, 32, 4, 32, 5, 115) in // h ^= b
  let hf = mf_wic(b, he, 16777619, st + 16) in let hg = mf_b3(b, hf, 108, 33, 4) in // h *= prime
  let hh = mf_b5(b, hg, 32, 1, 65, 1, 106) in let hi = mf_b4(b, hh, 33, 1, 12, 0) in // i++; br 0
  let hj = mf_b2(b, hi, 11, 11) in // end loop; end block
  // check (h & 255) != exp_tag -> return 13
  let hk = mf_b2(b, hj, 32, 4) in let hl = mf_wic(b, hk, 255, st + 16) in
  let hm = mf_b3(b, hl, 113, 32, 3) in let hn = mf_b5(b, hm, 71, 4, 64, 65, 13) in
  let ho = mf_b2(b, hn, 15, 11) in
  // store h at mem[0], return 0
  let hp = mf_b5(b, ho, 65, 0, 32, 4, 54) in let hq = mf_b5(b, hp, 2, 0, 65, 0, 11) in
  let _pb1 = mf_sb(b, b1_len_p, hq - (b1_len_p + 1)) in
  // body 2: fn2 entry_packet(base:0, start:1, end:2, exp_tag:3, _unused:4) -> i32 (local rc:5)
  let b2_len_p = hq + (_pb1 & 0) in let b2_s = mf_b4(b, b2_len_p, 0, 1, 1, 127) in
  let k0 = mf_b4(b, b2_s, 32, 0, 16, 0) in // call fn0(base)
  let k1 = mf_b2(b, k0, 34, 5) in // tee rc
  let k2 = mf_b4(b, k1, 4, 64, 32, 5) in let k3 = mf_b2(b, k2, 15, 11) in // if rc != 0 return rc
  let k4 = mf_b4(b, k3, 32, 0, 32, 1) in let k5 = mf_b4(b, k4, 32, 2, 32, 3) in
  let k6 = mf_b3(b, k5, 16, 1, 11) in // call fn1(base, start, end, exp_tag); end
  let _pb2 = mf_sb(b, b2_len_p, k6 - (b2_len_p + 1)) in
  let clen = k6 - (csec + 3) in let _pcs1 = mf_sb(b, csec + 1, (clen & 127) | 128) in let _pcs = mf_sb(b, csec + 2, clen >> 7) + (_pcs1 & 0) in
  // Data section: 32 bytes at offset 16 (data_ok[0..15] + data_bad_magic[16..31])
  let ds = mf_b5(b, k6 + ((_pb2 + _pcs) & 0), 11, 38, 1, 0, 65) in
  let ds1 = mf_b3(b, ds, 16, 11, 32) in
  let d0 = mf_ew(b, ds1, mf_g32(data, 0)) in let d1 = mf_ew(b, d0, mf_g32(data, 4)) in
  let d2 = mf_ew(b, d1, mf_g32(data, 8)) in let d3 = mf_ew(b, d2, mf_g32(data, 12)) in
  let d4 = mf_ew(b, d3, (mf_g32(data, 0) & 4294967040) | 88) in let d5 = mf_ew(b, d4, mf_g32(data, 4)) in
  let d6 = mf_ew(b, d5, mf_g32(data, 8)) in mf_ew(b, d6, mf_g32(data, 12));

/// [gs_multiarch_ir_mfunc] mf path a64 (p) -> int [effect: mmap].
effect(mmap) fn mf_path_a64(p:int) -> int = let _0 = mf_b4(p, 0, 47, 116, 109, 112) in let _1 = mf_b4(p, _0, 47, 103, 115, 95) in let _2 = mf_b4(p, _1, 109, 102, 95, 97) in let _3 = mf_b4(p, _2, 54, 52, 46, 101) in let _4 = mf_b3(p, _3, 108, 102, 0) in p + (_4 & 0);
/// [gs_multiarch_ir_mfunc] mf path x64 (p) -> int [effect: mmap].
effect(mmap) fn mf_path_x64(p:int) -> int = let _0 = mf_b4(p, 0, 47, 116, 109, 112) in let _1 = mf_b4(p, _0, 47, 103, 115, 95) in let _2 = mf_b4(p, _1, 109, 102, 95, 120) in let _3 = mf_b4(p, _2, 54, 52, 46, 101) in let _4 = mf_b3(p, _3, 108, 102, 0) in p + (_4 & 0);
/// [gs_multiarch_ir_mfunc] mf path w32 (p) -> int [effect: mmap].
effect(mmap) fn mf_path_w32(p:int) -> int = let _0 = mf_b4(p, 0, 47, 116, 109, 112) in let _1 = mf_b4(p, _0, 47, 103, 115, 95) in let _2 = mf_b4(p, _1, 109, 102, 95, 119) in let _3 = mf_b4(p, _2, 51, 50, 46, 119) in let _4 = mf_b4(p, _3, 97, 115, 109, 0) in p + (_4 & 0);
/// [gs_multiarch_ir_mfunc] mf print ok (out) -> int [effect: mmap, write].
effect(mmap,write) fn mf_print_ok(out:int) -> int =
  let _0 = mf_b4(out, 0, 77, 70, 95, 73) in let _1 = mf_b4(out, _0, 82, 95, 79, 75) in
  let _2 = mf_eb(out, _1, 10) in sys_write(1, out, _2);

/// [gs_multiarch_ir_mfunc] main (argc) -> int [effect: mmap, openat, write, fsync, close, exit_group].
effect(mmap,openat,write,fsync,close,exit_group) fn main(argc:int) -> int =
  let _a = argc & 0 in let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(11) : (
    let ir = mem + 16384 + (_a & 0) in let data = mem + 18432 in let st = mem + 18688 in
    let _d = mf_fill_data(data) in let n_ir = mf_build_ir(ir + (_d & 0), 16) in
    let h_ok = mf_oracle_run(data, 4, 16, 0, mem + 20480) in
    // Compute oracle tag from pure-GS interpreter (start with exp_tag = h_ok & 255)
    let tag_ref = mf_oracle_run(data, 4, 16, 255, mem + 20480) in
    let h_raw = (tag_ref == (0 - 13)) ? 0 : tag_ref in
    // Compute exact tag via direct oracle step
    let _z0 = mf_p32(mem + 20480, 0, 2166136261) in let _z1 = mf_p32(mem + 20480, 4, 4) in
    let _z2 = mf_p32(mem + 20480, 8, 16) in let _z3 = mf_p32(mem + 20480, 12, 0) in
    let _z4 = mf_p64(mem + 20480, 16, data) in let _z5 = mf_p32(mem + 20480, 24, 16) in
    let _rr = iterate(mf_oracle_hstep, 32, mem + 20480 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0), mem + 20496) in
    let exp_tag = mf_g32(_rr, 0) & 255 in
    let r_ok = mf_oracle_run(data, 4, 16, exp_tag, mem + 20480) in
    let r_oob = mf_oracle_run(data, 4, 24, exp_tag, mem + 20480) in
    let r_tag = mf_oracle_run(data, 4, 16, exp_tag ^ 255, mem + 20480) in
    (n_ir != 12 || r_ok < 0 || r_oob != (0 - 11) || r_tag != (0 - 13)) ? sys_exit(12) : (
      let ba = mem in let bx = mem + 4096 in let bw = mem + 8192 in
      let la = mf_emit_aarch64(ba, ir, n_ir, data, exp_tag, st) in
      let lx = mf_emit_x86_64(bx + (la & 0), ir, n_ir, data, exp_tag, st) in
      let lw = mf_emit_wasm32(bw + (lx & 0), ir, n_ir, data, st) in
      (a64_write_file(mf_path_a64(mem + 12288), ba, la) != 0) ? sys_exit(21) :
      (a64_write_file(mf_path_x64(mem + 12416), bx, lx) != 0) ? sys_exit(22) :
      (a64_write_file(mf_path_w32(mem + 12544), bw, lw) != 0) ? sys_exit(23) :
      let _w0 = mf_print_ok(mem + 12800) in sys_exit((_w0 == 9) ? 0 : 24)
    )
  );
