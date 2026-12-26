// tools/gs-canon/gs_multiarch_frontend_lower.gs
// Contour 4 / Mission 4.3: Real pure-GS frontend -> multi-function common IR -> {x86_64, aarch64, wasm32}.
// Opens & parses std/fnv1a.gs directly from disk (sys_openat/sys_read), extracts live integer
// definitions (offset & prime), lowers them into a 3-function common IR buffer with local
// buffers, conditional branches, and unified non-libc error contract (0, 11, 12, 13; 14=parse fail).
// Compile: scripts/gs-selfhost-compile.sh tools/gs-canon/gs_multiarch_frontend_lower.gs <out.elf> --cli

effect(mmap) fn bs_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn bs_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn bs_eb(b:int, o:int, v:int) -> int = let _0 = bs_sb(b, o, v) in o + 1 + (_0 & 0);
effect(mmap) fn bs_b2(b:int, o:int, x0:int, x1:int) -> int = let o1 = bs_eb(b, o, x0) in bs_eb(b, o1, x1);
effect(mmap) fn bs_b3(b:int, o:int, x0:int, x1:int, x2:int) -> int = let o1 = bs_b2(b, o, x0, x1) in bs_eb(b, o1, x2);
effect(mmap) fn bs_b4(b:int, o:int, x0:int, x1:int, x2:int, x3:int) -> int = let o1 = bs_b2(b, o, x0, x1) in bs_b2(b, o1, x2, x3);
effect(mmap) fn bs_b5(b:int, o:int, x0:int, x1:int, x2:int, x3:int, x4:int) -> int = let o1 = bs_b4(b, o, x0, x1, x2, x3) in bs_eb(b, o1, x4);

effect(mmap) fn bs_p16(b:int, o:int, v:int) -> int = let _0 = bs_sb(b, o, v & 255) in let _1 = bs_sb(b, o + 1, (v >> 8) & 255) in (_0 + _1) & 0;
effect(mmap) fn bs_p32(b:int, o:int, v:int) -> int = let _0 = bs_p16(b, o, v & 65535) in let _1 = bs_p16(b, o + 2, (v >> 16) & 65535) in (_0 + _1) & 0;
effect(mmap) fn bs_p64(b:int, o:int, v:int) -> int = let _0 = bs_p32(b, o, v & 4294967295) in let _1 = bs_p32(b, o + 4, (v >> 32) & 4294967295) in (_0 + _1) & 0;
effect(mmap) fn bs_ew(b:int, o:int, w:int) -> int = let _0 = bs_p32(b, o, w) in o + 4 + (_0 & 0);
effect(mmap) fn bs_g32(b:int, o:int) -> int = bs_u8(b, o) | (bs_u8(b, o + 1) << 8) | (bs_u8(b, o + 2) << 16) | (bs_u8(b, o + 3) << 24);
effect(mmap) fn bs_zero_s(dst:int, i:int, _u:int) -> int = let _w = bs_sb(dst, i, 0) in dst + (_w & 0);
effect(mmap) fn bs_zero(b:int, n:int) -> int = (n <= 0) ? 0 : (iterate(bs_zero_s, n, b, 0) & 0);

// ---- Real Pure-GS Frontend Parser for `fn <name>() -> int = <decimal>;` ----
effect(mmap)
fn bs_is_digit(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;

// Scans buffer [0..len) collecting decimal literals following "= " on lines starting with "fn ".
// Writes found values into out_vals (32-bit LE each) and count at st+12.
effect(mmap)
fn bs_parse_s(st:int, i:int, ctx:int) -> int =
  let src = bs_g32(ctx, 0) | (bs_g32(ctx, 4) << 32) in
  let slen = bs_g32(ctx, 8) in
  let outv = bs_g32(ctx, 16) | (bs_g32(ctx, 20) << 32) in
  let mode = bs_g32(st, 0) in   // 0=bol/scan, 1=wait_eq, 2=wait_digit, 3=in_num
  let acc = bs_g32(st, 4) in
  let cnt = bs_g32(st, 8) in
  let c = (i < slen) ? bs_u8(src, i) : 10 in
  let is_d = bs_is_digit(c) in
  // Check start of "fn " (102, 110, 32)
  let at_fn = ((mode == 0) && (i + 2 < slen) && (bs_u8(src, i) == 102) && (bs_u8(src, i + 1) == 110) && (bs_u8(src, i + 2) == 32)) ? 1 : 0 in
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
  let _we = (emit != 0) ? bs_p32(outv, cnt * 4, acc) : 0 in
  let ncnt = (emit != 0) ? (cnt + 1) : cnt in
  let _0 = bs_p32(st, 0, m1) in
  let _1 = bs_p32(st, 4, nacc) in
  let _2 = bs_p32(st, 8, ncnt) in
  st + ((_we + _0 + _1 + _2) & 0);

effect(mmap)
fn bs_parse_module(src:int, slen:int, outv:int, st:int) -> int =
  let _z = bs_zero(st, 64) in
  let _0 = bs_p64(st, 32, src) in
  let _1 = bs_p32(st, 40, slen) in
  let _2 = bs_p64(st, 48, outv) in
  let _r = iterate(bs_parse_s, slen + 1, st + ((_z + _0 + _1 + _2) & 0), st + 32) in
  bs_g32(_r, 8);

// Packet data (16 bytes): "GSF1" + "STD-FRONTEND"
effect(mmap)
fn bs_fill_data(b:int) -> int =
  let _0 = bs_b4(b, 0, 71, 83, 70, 49) in
  let _1 = bs_b4(b, _0, 83, 84, 68, 45) in
  let _2 = bs_b4(b, _1, 70, 82, 79, 78) in
  let _3 = bs_b4(b, _2, 84, 69, 78, 68) in _3 & 0;

// Common multi-function IR (16B/insn: op, dst, a, b)
effect(mmap)
fn bs_ins(ir:int, idx:int, op:int, dst:int, a:int, b:int) -> int =
  let o = idx * 16 in
  let _0 = bs_p32(ir, o, op) in let _1 = bs_p32(ir, o + 4, dst) in
  let _2 = bs_p32(ir, o + 8, a) in let _3 = bs_p32(ir, o + 12, b) in
  idx + 1 + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn bs_lower_ir(ir:int, cap:int, basis:int, prime:int) -> int =
  let i0 = bs_ins(ir, 0, 10, 0, 71, 12) in     // magic[0] == 'G'
  let i1 = bs_ins(ir, i0, 10, 1, 83, 12) in    // magic[1] == 'S'
  let i2 = bs_ins(ir, i1, 10, 2, 70, 12) in    // magic[2] == 'F'
  let i3 = bs_ins(ir, i2, 10, 3, 49, 12) in    // magic[3] == '1'
  let i4 = bs_ins(ir, i3, 11, 0, basis, 0) in  // parsed from std/fnv1a.gs
  let i5 = bs_ins(ir, i4, 12, 0, 0, 0) in
  let i6 = bs_ins(ir, i5, 13, 0, cap, prime) in // parsed from std/fnv1a.gs
  let i7 = bs_ins(ir, i6, 14, 0, 0, 0) in
  let i8 = bs_ins(ir, i7, 15, 0, 13, 0) in
  let i9 = bs_ins(ir, i8, 16, 0, 0, 0) in
  let ia = bs_ins(ir, i9, 16, 1, 0, 0) in
  bs_ins(ir, ia, 17, 0, 0, 0);

// Consumer 1: Pure-GS IR Interpreter (reads basis & prime straight out of IR!)
effect(mmap)
fn bs_oracle_magic(data:int, local:int, idx:int, exp:int) -> int =
  let b = bs_u8(data, idx) in let _w = bs_sb(local, idx, b) in
  let v = bs_u8(local, idx + (_w & 0)) in (v == exp) ? 0 : 12;

effect(mmap)
fn bs_oracle_user_finalize(x:int, local:int) -> int =
  let _w = bs_sb(local, 1, x & 255) in
  let t = bs_u8(local, 1 + (_w & 0)) in
  let y = ((t & 1) != 0) ? ((x ^ 27) & 4294967295) : ((x + 13) & 4294967295) in
  (y ^ (y >> 16)) & 4294967295;

effect(mmap)
fn bs_oracle_user_mix(acc:int, ch:int, mult:int, local:int) -> int =
  let mx = ((acc ^ ch) * mult) & 4294967295 in
  bs_oracle_user_finalize(mx, local);

effect(mmap)
fn bs_oracle_hstep(st:int, _i:int, ctx:int) -> int =
  let err = bs_g32(st, 12) in let idx = bs_g32(st, 4) in let end_i = bs_g32(st, 8) in
  let cap = bs_g32(ctx, 8) in let prime = bs_g32(ctx, 12) in let h = bs_g32(st, 0) in
  let data = bs_g32(ctx, 0) | (bs_g32(ctx, 4) << 32) in let local = ctx + 16 in
  let oob = ((err == 0) && (idx < end_i) && (idx >= cap)) ? 1 : 0 in
  let act = ((err == 0) && (idx < end_i) && (idx < cap)) ? 1 : 0 in
  let b = (act != 0) ? bs_u8(data, idx) : 0 in
  let _wl = (act != 0) ? bs_sb(local, 0, b) : 0 in
  let lb = (act != 0) ? bs_u8(local, 0 + (_wl & 0)) : 0 in
  let nh = (act != 0) ? bs_oracle_user_mix(h, lb, prime, local) : h in
  let nidx = (act != 0) ? (idx + 1) : idx in
  let nerr = (oob != 0) ? 11 : err in
  let _0 = bs_p32(st, 0, nh) in let _1 = bs_p32(st, 4, nidx) in let _2 = bs_p32(st, 12, nerr) in
  st + ((_0 + _1 + _2) & 0);

effect(mmap)
fn bs_oracle_run(ir:int, data:int, start_i:int, end_i:int, exp_tag:int, st:int) -> int =
  let basis = bs_g32(ir, 4 * 16 + 8) in
  let cap = bs_g32(ir, 6 * 16 + 8) in
  let prime = bs_g32(ir, 6 * 16 + 12) in
  let m0 = bs_oracle_magic(data, st + 64, 0, bs_g32(ir, 0 * 16 + 8)) in
  let m1 = (m0 != 0) ? m0 : bs_oracle_magic(data, st + 64, 1, bs_g32(ir, 1 * 16 + 8)) in
  let m2 = (m1 != 0) ? m1 : bs_oracle_magic(data, st + 64, 2, bs_g32(ir, 2 * 16 + 8)) in
  let m3 = (m2 != 0) ? m2 : bs_oracle_magic(data, st + 64, 3, bs_g32(ir, 3 * 16 + 8)) in
  let _0 = bs_p32(st, 0, basis) in let _1 = bs_p32(st, 4, start_i) in
  let _2 = bs_p32(st, 8, end_i) in let _3 = bs_p32(st, 12, m3) in
  let _4 = bs_p64(st, 16, data) in let _5 = bs_p32(st, 24, cap) in let _6 = bs_p32(st, 28, prime) in
  let _r = iterate(bs_oracle_hstep, 32, st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0), st + 16) in
  let err = bs_g32(_r, 12) in let h = bs_g32(_r, 0) in
  (err != 0) ? (0 - err) : (((h & 255) != exp_tag) ? (0 - 13) : h);


// Shared 9-insn (72 B) strict seccomp-BPF allowlist: {read, write, exit_group, exit}
// Default action: SECCOMP_RET_KILL_THREAD (0x00000000 -> SIGSYS, rc=-31)
effect(mmap)
fn bs_bpf_insn(b:int, o:int, code:int, jt:int, jf:int, k:int) -> int =
  let _0 = bs_p16(b, o, code) in
  let _1 = bs_sb(b, o + 2, jt) in
  let _2 = bs_sb(b, o + 3, jf) in
  let _3 = bs_p32(b, o + 4, k) in
  o + 8 + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn bs_emit_bpf(b:int, o:int, audit_arch:int, nr_read:int, nr_write:int, nr_exit_group:int, nr_exit:int) -> int =
  let o1 = bs_bpf_insn(b, o,  32, 0, 0, 4) in
  let o2 = bs_bpf_insn(b, o1, 21, 0, 6, audit_arch) in
  let o3 = bs_bpf_insn(b, o2, 32, 0, 0, 0) in
  let o4 = bs_bpf_insn(b, o3, 21, 3, 0, nr_read) in
  let o5 = bs_bpf_insn(b, o4, 21, 2, 0, nr_write) in
  let o6 = bs_bpf_insn(b, o5, 21, 1, 0, nr_exit_group) in
  let o7 = bs_bpf_insn(b, o6, 21, 0, 1, nr_exit) in
  let o8 = bs_bpf_insn(b, o7,  6, 0, 0, 2147418112) in
  bs_bpf_insn(b, o8, 6, 0, 0, 0);

fn a64_str64_imm(rt:int, rn:int, imm:int) -> int = 4177526784 | ((imm >> 3) << 10) | (rn << 5) | rt;

// ELF64 header helper
effect(mmap)
fn bs_elf64_hdr(b:int, mach:int, entry_off:int, filesz:int, page:int) -> int =
  let _z = bs_zero(b, 120) in
  let _0 = bs_b4(b, 0 + (_z & 0), 127, 69, 76, 70) in
  let _1 = bs_b4(b, 4 + (_0 & 0), 2, 1, 1, 0) in
  let _2 = bs_p16(b, 16 + (_1 & 0), 2) in let _3 = bs_p16(b, 18, mach) in
  let _4 = bs_p32(b, 20, 1) in let _5 = bs_p64(b, 24, 4194304 + entry_off) in
  let _6 = bs_p64(b, 32, 64) in let _7 = bs_p16(b, 52, 64) in
  let _8 = bs_p16(b, 54, 56) in let _9 = bs_p16(b, 56, 1) in
  let _a = bs_p32(b, 64, 1) in let _b = bs_p32(b, 68, 5) in
  let _c = bs_p64(b, 72, 0) in let _d = bs_p64(b, 80, 4194304) in
  let _e = bs_p64(b, 88, 4194304) in let _f = bs_p64(b, 96, filesz) in
  let _g = bs_p64(b, 104, filesz) in let _h = bs_p64(b, 112, page) in
  (_2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _g + _h) & 0;

// AArch64 encoding helpers
fn a64_movz(rd:int, imm:int) -> int = 1384120320 | ((imm & 65535) << 5) | rd;
fn a64_movk1(rd:int, imm:int) -> int = 1923088384 | ((imm & 65535) << 5) | rd;
fn a64_movz64(rd:int, imm:int) -> int = 3531603968 | ((imm & 65535) << 5) | rd;
fn a64_add_imm(rd:int, rn:int, imm:int) -> int = 285212672 | ((imm & 4095) << 10) | (rn << 5) | rd;
fn a64_add64_imm(rd:int, rn:int, imm:int) -> int = 2432696320 | ((imm & 4095) << 10) | (rn << 5) | rd;
fn a64_sub64_imm(rd:int, rn:int, imm:int) -> int = 3506438144 | ((imm & 4095) << 10) | (rn << 5) | rd;
fn a64_cmp_reg(rn:int, rm:int) -> int = 1795162143 | (rm << 16) | (rn << 5);
fn a64_cmp_imm(rn:int, imm:int) -> int = 1895825439 | ((imm & 4095) << 10) | (rn << 5);
fn a64_bcond(cond:int, off:int) -> int = 1409286144 | ((off & 524287) << 5) | (cond & 15);
fn a64_bl(off:int) -> int = 2483027968 | (off & 67108863);
fn a64_ldrb_reg(rt:int, rn:int, rm:int) -> int = 945842176 | (rm << 16) | (rn << 5) | rt;
fn a64_ldrb_imm(rt:int, rn:int, imm:int) -> int = 960495616 | ((imm & 4095) << 10) | (rn << 5) | rt;
fn a64_strb_imm(rt:int, rn:int, imm:int) -> int = 956301312 | ((imm & 4095) << 10) | (rn << 5) | rt;
fn a64_eor_reg(rd:int, rn:int, rm:int) -> int = 1241513984 | (rm << 16) | (rn << 5) | rd;
fn a64_mul_reg(rd:int, rn:int, rm:int) -> int = 453016576 | (rm << 16) | (rn << 5) | rd;
fn a64_and_imm255(rd:int, rn:int) -> int = 301997056 | (rn << 5) | rd;
fn a64_str_w_imm(rt:int, rn:int, imm:int) -> int = 3103784960 | (((imm >> 2) & 4095) << 10) | (rn << 5) | rt;
fn a64_mov64_reg(rd:int, rm:int) -> int = 2852127712 | (rm << 16) | rd;
fn a64_adr(rd:int, boff:int) -> int = 268435456 | ((boff & 3) << 29) | (((boff >> 2) & 524287) << 5) | rd;

// Consumer 2: IR -> AArch64 ELF64 (reads basis, prime, cap from IR!)
effect(mmap)
fn bs_a64_magic_s(st:int, i:int, ctx:int) -> int =
  let b = bs_g32(ctx, 0) | (bs_g32(ctx, 4) << 32) in
  let ir = bs_g32(ctx, 8) | (bs_g32(ctx, 12) << 32) in
  let o = bs_g32(st, 0) in let io = i * 16 in
  let op = bs_g32(ir, io) in let idx = bs_g32(ir, io + 4) in let exp = bs_g32(ir, io + 8) in
  let err = bs_g32(ir, io + 12) in
  let o1 = (op != 10) ? o : (
    let t0 = bs_ew(b, o, a64_ldrb_imm(5, 0, idx)) in
    let t1 = bs_ew(b, t0, a64_strb_imm(5, 31, idx)) in
    let t2 = bs_ew(b, t1, a64_ldrb_imm(6, 31, idx)) in
    let t3 = bs_ew(b, t2, a64_cmp_imm(6, exp)) in
    let t4 = bs_ew(b, t3, a64_bcond(0, 4)) in
    let t5 = bs_ew(b, t4, a64_movz(0, err)) in
    let t6 = bs_ew(b, t5, a64_add64_imm(31, 31, 16)) in
    bs_ew(b, t6, 3596551104)
  ) in
  let _u = bs_p32(st, 0, o1) in st + (_u & 0);

effect(mmap)
fn bs_emit_aarch64(b:int, ir:int, n_ir:int, data:int, exp_tag:int, st:int, use_sec:int) -> int =
  let basis = bs_g32(ir, 4 * 16 + 8) in
  let cap = bs_g32(ir, 6 * 16 + 8) in
  let prime = bs_g32(ir, 6 * 16 + 12) in
  let o1 = bs_ew(b, 120, a64_sub64_imm(31, 31, 16)) in
  let _z = bs_zero(st, 32) in let _s0 = bs_p32(st, 0, o1) in
  let _s1 = bs_p64(st, 16, b) in let _s2 = bs_p64(st, 24, ir) in
  let _rm = iterate(bs_a64_magic_s, n_ir, st + ((_z + _s0 + _s1 + _s2) & 0), st + 16) in
  let o3 = bs_ew(b, bs_g32(_rm, 0), a64_movz(0, 0)) in
  let o4 = bs_ew(b, o3, a64_add64_imm(31, 31, 16)) in
  let o5 = bs_ew(b, o4, 3596551104) in
  let fn1_off = o5 in
  let p0a = bs_ew(b, o5, a64_sub64_imm(31, 31, 16)) in
  let p0 = bs_ew(b, p0a, 4177528830) in
  let p1 = bs_ew(b, p0, a64_movz(9, basis & 65535)) in
  let p2 = bs_ew(b, p1, a64_movk1(9, (basis >> 16) & 65535)) in
  let lp = p2 in
  let p3 = bs_ew(b, p2, a64_cmp_reg(1, 2)) in
  let b_done_p = p3 in let p4 = bs_ew(b, p3, 0) in
  let p5 = bs_ew(b, p4, a64_cmp_imm(1, cap)) in
  let b_oob_p = p5 in let p6 = bs_ew(b, p5, 0) in
  let p7 = bs_ew(b, p6, a64_ldrb_reg(5, 0, 1)) in
  let p8 = bs_ew(b, p7, a64_strb_imm(5, 31, 0)) in
  let p9 = bs_ew(b, p8, a64_ldrb_imm(6, 31, 0)) in
  let pa = bs_ew(b, p9, 705233899) in
  let pa2 = bs_ew(b, pa, 705037292) in
  let pb = bs_ew(b, pa2, a64_movz(13, prime & 65535)) in
  let pc = bs_ew(b, pb, a64_movk1(13, (prime >> 16) & 65535)) in
  let bl_mix_p = pc in let pc2 = bs_ew(b, pc, 0) in
  let pd = bs_ew(b, pc2, 705364969) in
  let pe = bs_ew(b, pd, a64_add_imm(1, 1, 1)) in
  let pf = bs_ew(b, pe, 335544320 | (((lp - pe) >> 2) & 67108863)) in
  let done_off = pf in
  let q0 = bs_ew(b, pf, a64_and_imm255(10, 9)) in
  let q1 = bs_ew(b, q0, a64_cmp_reg(10, 4)) in
  let q2 = bs_ew(b, q1, a64_bcond(0, 5)) in
  let q3 = bs_ew(b, q2, a64_movz(0, 13)) in
  let q4_lr = bs_ew(b, q3, 4181723134) in
  let q4 = bs_ew(b, q4_lr, a64_add64_imm(31, 31, 16)) in
  let q5 = bs_ew(b, q4, 3596551104) in
  let q6 = bs_ew(b, q5, a64_str_w_imm(9, 3, 0)) in
  let q7 = bs_ew(b, q6, a64_movz(0, 0)) in
  let q8_lr = bs_ew(b, q7, 4181723134) in
  let q8 = bs_ew(b, q8_lr, a64_add64_imm(31, 31, 16)) in
  let q9 = bs_ew(b, q8, 3596551104) in
  let oob_off = q9 in
  let r0 = bs_ew(b, q9, a64_movz(0, 11)) in
  let r1_lr = bs_ew(b, r0, 4181723134) in
  let r1 = bs_ew(b, r1_lr, a64_add64_imm(31, 31, 16)) in
  let r2 = bs_ew(b, r1, 3596551104) in
  let _pb1 = bs_p32(b, b_done_p, a64_bcond(2, (done_off - b_done_p) >> 2)) in
  let _pb2 = bs_p32(b, b_oob_p, a64_bcond(2, (oob_off - b_oob_p) >> 2)) in
  let mix_off = r2 in
  let xm0 = bs_ew(b, r2, a64_sub64_imm(31, 31, 16)) in
  let xm1 = bs_ew(b, xm0, 4177527806) in
  let xm2 = bs_ew(b, xm1, a64_eor_reg(11, 11, 12)) in
  let xm3 = bs_ew(b, xm2, a64_mul_reg(11, 11, 13)) in
  let bl_fin_p = xm3 in let xm4 = bs_ew(b, xm3, 0) in
  let xm5 = bs_ew(b, xm4, 4181722110) in
  let xm6 = bs_ew(b, xm5, a64_add64_imm(31, 31, 16)) in
  let xm7 = bs_ew(b, xm6, 3596551104) in
  let fin_off = xm7 in
  let xf0 = bs_ew(b, xm7, a64_sub64_imm(31, 31, 16)) in
  let xf1 = bs_ew(b, xf0, 3103785963) in
  let xf2 = bs_ew(b, xf1, a64_ldrb_imm(14, 31, 0)) in
  let xf3 = bs_ew(b, xf2, 301989888 | (14 << 5) | 14) in
  let xf4 = bs_ew(b, xf3, a64_cmp_imm(14, 0)) in
  let xf5 = bs_ew(b, xf4, a64_bcond(0, 4)) in
  let xf6 = bs_ew(b, xf5, a64_movz(14, 27)) in
  let xf7 = bs_ew(b, xf6, a64_eor_reg(11, 11, 14)) in
  let xf8 = bs_ew(b, xf7, 335544320 | 2) in
  let xf9 = bs_ew(b, xf8, a64_add_imm(11, 11, 13)) in
  let xfa = bs_ew(b, xf9, 1393589614) in
  let xfb = bs_ew(b, xfa, a64_eor_reg(11, 11, 14)) in
  let xfc = bs_ew(b, xfb, a64_add64_imm(31, 31, 16)) in
  let xfd = bs_ew(b, xfc, 3596551104) in
  let _pfin = bs_p32(b, bl_fin_p, a64_bl((fin_off - bl_fin_p) >> 2)) in
  let _pmix = bs_p32(b, bl_mix_p, a64_bl((mix_off - bl_mix_p) >> 2)) in
  let fn2_off = xfd + ((_pb1 + _pb2 + _pmix + _pfin) & 0) in
  let u0 = bs_ew(b, fn2_off, a64_sub64_imm(31, 31, 64)) in
  let u1 = bs_ew(b, u0, 4177526814 | (2 << 10) | (31 << 5)) in
  let u2 = bs_ew(b, u1, a64_mov64_reg(19, 0)) in
  let u3 = bs_ew(b, u2, a64_mov64_reg(20, 1)) in
  let u4 = bs_ew(b, u3, a64_mov64_reg(21, 2)) in
  let u5 = bs_ew(b, u4, a64_mov64_reg(22, 3)) in
  let u6 = bs_ew(b, u5, a64_mov64_reg(23, 4)) in
  let u7 = bs_ew(b, u6, a64_bl((120 - u6) >> 2)) in
  let u8 = bs_ew(b, u7, a64_cmp_imm(0, 0)) in
  let u9 = bs_ew(b, u8, a64_bcond(1, 7)) in
  let ua = bs_ew(b, u9, a64_mov64_reg(0, 19)) in
  let ub = bs_ew(b, ua, a64_mov64_reg(1, 20)) in
  let uc = bs_ew(b, ub, a64_mov64_reg(2, 21)) in
  let ud = bs_ew(b, uc, a64_mov64_reg(3, 22)) in
  let ue = bs_ew(b, ud, a64_mov64_reg(4, 23)) in
  let uf = bs_ew(b, ue, a64_bl((fn1_off - ue) >> 2)) in
  let ug = bs_ew(b, uf, 4181721118 | (2 << 10) | (31 << 5)) in
  let uh = bs_ew(b, ug, a64_add64_imm(31, 31, 64)) in
  let ui = bs_ew(b, uh, 3596551104) in
  let entry_off = ui in
  let q0 = bs_ew(b, ui, a64_sub64_imm(31, 31, 64)) in
  let adrb_p = (use_sec != 0) ? (q0 + 48) : 0 in
  let qs = (use_sec == 0) ? q0 : (
    let q1 = bs_ew(b, q0, a64_movz64(0, 38)) in
    let q2 = bs_ew(b, q1, a64_movz64(1, 1)) in
    let q3 = bs_ew(b, q2, a64_movz64(2, 0)) in
    let q4 = bs_ew(b, q3, a64_movz64(3, 0)) in
    let q5 = bs_ew(b, q4, a64_movz64(4, 0)) in
    let q6 = bs_ew(b, q5, a64_movz64(8, 167)) in
    let q7 = bs_ew(b, q6, 3556769793) in
    let q8 = bs_ew(b, q7, a64_cmp_imm(0, 0)) in
    let q9 = bs_ew(b, q8, a64_bcond(10, 4)) in
    let qa = bs_ew(b, q9, a64_movz64(0, 31)) in
    let qb = bs_ew(b, qa, a64_movz64(8, 93)) in
    let qc = bs_ew(b, qb, 3556769793) in
    let qd = bs_ew(b, qc, 0) in
    let qe = bs_ew(b, qd, a64_movz64(10, 9)) in
    let qf = bs_ew(b, qe, a64_str64_imm(10, 31, 32)) in
    let qg = bs_ew(b, qf, a64_str64_imm(9, 31, 40)) in
    let qh = bs_ew(b, qg, a64_movz64(0, 22)) in
    let qi = bs_ew(b, qh, a64_movz64(1, 2)) in
    let qj = bs_ew(b, qi, a64_add64_imm(2, 31, 32)) in
    let qk = bs_ew(b, qj, a64_movz64(3, 0)) in
    let ql = bs_ew(b, qk, a64_movz64(4, 0)) in
    let qm = bs_ew(b, ql, a64_movz64(8, 167)) in
    let qn = bs_ew(b, qm, 3556769793) in
    let qo = bs_ew(b, qn, a64_cmp_imm(0, 0)) in
    let qp = bs_ew(b, qo, a64_bcond(10, 4)) in
    let qq = bs_ew(b, qp, a64_movz64(0, 32)) in
    let qr = bs_ew(b, qq, a64_movz64(8, 93)) in
    bs_ew(b, qr, 3556769793)
  ) in
  let x1 = bs_ew(b, qs, a64_movz64(0, 0)) in
  let x2 = bs_ew(b, x1, a64_add64_imm(1, 31, 16)) in
  let x3 = bs_ew(b, x2, a64_movz64(2, 1)) in
  let x4 = bs_ew(b, x3, a64_movz64(8, 63)) in
  let x5 = bs_ew(b, x4, 3556769793) in
  let x6a = bs_ew(b, x5, a64_ldrb_imm(24, 31, 16)) in
  let x6 = (use_sec == 0) ? x6a : (
    let x6b = bs_ew(b, x6a, a64_cmp_imm(24, 83)) in
    let x6c = bs_ew(b, x6b, a64_bcond(1, 3)) in
    let x6d = bs_ew(b, x6c, a64_movz64(8, 172)) in
    bs_ew(b, x6d, 3556769793)
  ) in
  let adr0_p = x6 in let x7 = bs_ew(b, x6, 0) in
  let x8 = bs_ew(b, x7, a64_movz(1, 4)) in
  let x9 = bs_ew(b, x8, a64_movz(2, cap)) in
  let xa = bs_ew(b, x9, a64_add64_imm(3, 31, 0)) in
  let xb = bs_ew(b, xa, a64_movz(4, exp_tag)) in
  let xc = bs_ew(b, xb, a64_cmp_imm(24, 49)) in
  let xd = bs_ew(b, xc, a64_bcond(1, 2)) in
  let xe = bs_ew(b, xd, a64_movz(2, cap + 8)) in
  let xf = bs_ew(b, xe, a64_cmp_imm(24, 50)) in
  let xg = bs_ew(b, xf, a64_bcond(1, 2)) in
  let xh = bs_ew(b, xg, a64_add64_imm(0, 0, 16)) in
  let xi = bs_ew(b, xh, a64_cmp_imm(24, 51)) in
  let xj = bs_ew(b, xi, a64_bcond(1, 2)) in
  let xk = bs_ew(b, xj, a64_movz(4, exp_tag ^ 255)) in
  let xl = bs_ew(b, xk, a64_bl((fn2_off - xk) >> 2)) in
  let xm = bs_ew(b, xl, a64_mov64_reg(20, 0)) in
  let xn = bs_ew(b, xm, a64_cmp_imm(20, 0)) in
  let xo = bs_ew(b, xn, a64_bcond(1, 6)) in
  let xp = bs_ew(b, xo, a64_movz64(0, 1)) in
  let xq = bs_ew(b, xp, a64_add64_imm(1, 31, 0)) in
  let xr = bs_ew(b, xq, a64_movz64(2, 4)) in
  let xs = bs_ew(b, xr, a64_movz64(8, 64)) in
  let xt = bs_ew(b, xs, 3556769793) in
  let xu = bs_ew(b, xt, a64_mov64_reg(0, 20)) in
  let xv = bs_ew(b, xu, a64_movz64(8, 93)) in
  let xw = bs_ew(b, xv, 3556769793) in
  let _pa = bs_p32(b, adr0_p, a64_adr(0, xw - adr0_p)) in
  let d0 = bs_ew(b, xw + (_pa & 0), bs_g32(data, 0)) in
  let d1 = bs_ew(b, d0, bs_g32(data, 4)) in
  let d2 = bs_ew(b, d1, bs_g32(data, 8)) in
  let d3 = bs_ew(b, d2, bs_g32(data, 12)) in
  let d4 = bs_ew(b, d3, (bs_g32(data, 0) & 4294967040) | 88) in
  let d5 = bs_ew(b, d4, bs_g32(data, 4)) in
  let d6 = bs_ew(b, d5, bs_g32(data, 8)) in
  let d7 = bs_ew(b, d6, bs_g32(data, 12)) in
  let d8 = (use_sec == 0) ? d7 : (
    let _pb = bs_p32(b, adrb_p, a64_adr(9, d7 - adrb_p)) in
    bs_emit_bpf(b, d7 + (_pb & 0), 3221225655, 63, 64, 94, 93)
  ) in
  let _hd = bs_elf64_hdr(b, 183, entry_off, d8, 65536) in d8 + (_hd & 0);

// Consumer 3: IR -> x86_64 ELF64 (reads basis, prime, cap from IR!)
effect(mmap)
fn bs_x64_magic_s(st:int, i:int, ctx:int) -> int =
  let b = bs_g32(ctx, 0) | (bs_g32(ctx, 4) << 32) in
  let ir = bs_g32(ctx, 8) | (bs_g32(ctx, 12) << 32) in
  let o = bs_g32(st, 0) in let io = i * 16 in
  let op = bs_g32(ir, io) in let idx = bs_g32(ir, io + 4) in let exp = bs_g32(ir, io + 8) in
  let err = bs_g32(ir, io + 12) in
  let o1 = (op != 10) ? o : (
    let t0 = bs_b4(b, o, 15, 182, 71, idx) in
    let t1 = bs_b4(b, t0, 136, 68, 36, idx) in
    let t2 = bs_b5(b, t1, 15, 182, 68, 36, idx) in
    let t3 = bs_b3(b, t2, 131, 248, exp) in
    let t4 = bs_b2(b, t3, 116, 10) in
    let t5 = bs_eb(b, t4, 184) in
    let t6 = bs_ew(b, t5, err) in
    let t7 = bs_b4(b, t6, 72, 131, 196, 16) in
    bs_eb(b, t7, 195)
  ) in
  let _u = bs_p32(st, 0, o1) in st + (_u & 0);

effect(mmap)
fn bs_emit_x86_64(b:int, ir:int, n_ir:int, data:int, exp_tag:int, st:int) -> int =
  let basis = bs_g32(ir, 4 * 16 + 8) in
  let cap = bs_g32(ir, 6 * 16 + 8) in
  let prime = bs_g32(ir, 6 * 16 + 12) in
  let o0 = bs_b4(b, 120, 72, 131, 236, 16) in
  let _z = bs_zero(st, 32) in let _s0 = bs_p32(st, 0, o0) in
  let _s1 = bs_p64(st, 16, b) in let _s2 = bs_p64(st, 24, ir) in
  let _rm = iterate(bs_x64_magic_s, n_ir, st + ((_z + _s0 + _s1 + _s2) & 0), st + 16) in
  let o2 = bs_b2(b, bs_g32(_rm, 0), 49, 192) in
  let o3 = bs_b4(b, o2, 72, 131, 196, 16) in
  let o4 = bs_eb(b, o3, 195) in
  let fn1_off = o4 in
  let p0 = bs_b4(b, o4, 72, 131, 236, 16) in
  let p1 = bs_eb(b, p0, 184) in let p2 = bs_ew(b, p1, basis) in
  let lp = p2 in
  let p3 = bs_b2(b, p2, 57, 214) in
  let j_done = p3 in let p4 = bs_b2(b, p3, 115, 0) in
  let p5 = bs_b3(b, p4, 131, 254, cap) in
  let j_oob = p5 in let p6 = bs_b2(b, p5, 115, 0) in
  let q7 = bs_b5(b, p6, 68, 15, 182, 12, 55) in
  let q8 = bs_b4(b, q7, 68, 136, 12, 36) in
  let q9 = bs_b5(b, q8, 68, 15, 182, 12, 36) in
  let qa0 = bs_b5(b, q9, 87, 86, 82, 81, 65) in let qa1 = bs_eb(b, qa0, 80) in
  let qa2 = bs_b2(b, qa1, 137, 199) in
  let qa3 = bs_b3(b, qa2, 68, 137, 206) in
  let qb = bs_eb(b, qa3, 186) in let qc = bs_ew(b, qb, prime) in
  let call_mix_p = qc in let qc2 = bs_eb(b, qc, 232) in let qc3 = bs_ew(b, qc2, 0) in
  let qd0 = bs_b2(b, qc3, 65, 88) in
  let qd = bs_b4(b, qd0, 89, 90, 94, 95) in
  let qe = bs_b2(b, qd, 255, 198) in
  let qf = bs_b2(b, qe, 235, (lp - (qe + 2)) & 255) in
  let done_off = qf in
  let r0 = bs_b3(b, qf, 65, 137, 193) in
  let r1 = bs_b4(b, r0, 65, 129, 225, 255) in let r2 = bs_b3(b, r1, 0, 0, 0) in
  let r3 = bs_b3(b, r2, 69, 57, 193) in
  let r4 = bs_b2(b, r3, 116, 10) in
  let r5 = bs_eb(b, r4, 184) in let r6 = bs_ew(b, r5, 13) in
  let r7 = bs_b4(b, r6, 72, 131, 196, 16) in let r8 = bs_eb(b, r7, 195) in
  let r9 = bs_b2(b, r8, 137, 1) in
  let ra = bs_b2(b, r9, 49, 192) in
  let rb = bs_b4(b, ra, 72, 131, 196, 16) in let rc = bs_eb(b, rb, 195) in
  let oob_off = rc in
  let s0 = bs_eb(b, rc, 184) in let s1 = bs_ew(b, s0, 11) in
  let s2 = bs_b4(b, s1, 72, 131, 196, 16) in let s3 = bs_eb(b, s2, 195) in
  let _j1 = bs_sb(b, j_done + 1, (done_off - (j_done + 2)) & 255) in
  let _j2 = bs_sb(b, j_oob + 1, (oob_off - (j_oob + 2)) & 255) in
  let xmix_off = s3 in
  let xm0 = bs_b4(b, s3, 137, 248, 49, 240) in
  let xm1 = bs_b5(b, xm0, 15, 175, 194, 137, 199) in
  let call_fin_p = xm1 in let xm2 = bs_eb(b, xm1, 232) in let xm3 = bs_ew(b, xm2, 0) in
  let xm4 = bs_eb(b, xm3, 195) in
  let xfin_off = xm4 in
  let xf0 = bs_b4(b, xm4, 72, 131, 236, 16) in
  let xf1 = bs_b3(b, xf0, 137, 60, 36) in
  let xf2 = bs_b4(b, xf1, 15, 182, 4, 36) in
  let xf3 = bs_b4(b, xf2, 168, 1, 137, 248) in
  let xf4 = bs_b2(b, xf3, 116, 5) in
  let xf5 = bs_b5(b, xf4, 131, 240, 27, 235, 3) in
  let xf6 = bs_b3(b, xf5, 131, 192, 13) in
  let xf7 = bs_b5(b, xf6, 137, 193, 193, 233, 16) in
  let xf8 = bs_b2(b, xf7, 49, 200) in
  let xf9 = bs_b5(b, xf8, 72, 131, 196, 16, 195) in
  let _pfin = bs_p32(b, call_fin_p + 1, xfin_off - (call_fin_p + 5)) in
  let _pmix = bs_p32(b, call_mix_p + 1, xmix_off - (call_mix_p + 5)) in
  let fn2_off = xf9 + ((_j1 + _j2 + _pmix + _pfin) & 0) in
  let t0 = bs_b5(b, fn2_off, 87, 86, 82, 81, 65) in let t1 = bs_eb(b, t0, 80) in
  let t2 = bs_eb(b, t1, 232) in let t3 = bs_ew(b, t2, 120 - (t1 + 5)) in
  let t4 = bs_b2(b, t3, 133, 192) in
  let j_err = t4 in let t5 = bs_b2(b, t4, 117, 0) in
  let t6 = bs_b2(b, t5, 65, 88) in
  let t7 = bs_b4(b, t6, 89, 90, 94, 95) in
  let t8 = bs_eb(b, t7, 232) in let t9 = bs_ew(b, t8, fn1_off - (t7 + 5)) in
  let ta = bs_eb(b, t9, 195) in
  let err_off = ta in
  let tb = bs_b4(b, ta, 72, 131, 196, 40) in
  let tc = bs_eb(b, tb, 195) in
  let _je = bs_sb(b, j_err + 1, (err_off - (j_err + 2)) & 255) in
  let entry_off = tc + (_je & 0) in
  let u0 = bs_b4(b, entry_off, 72, 131, 236, 32) in
  let p0 = bs_b5(b, u0, 184, 157, 0, 0, 0) in
  let p1 = bs_b5(b, p0, 191, 38, 0, 0, 0) in
  let p2 = bs_b5(b, p1, 190, 1, 0, 0, 0) in
  let p3 = bs_b2(b, p2, 49, 210) in
  let p4 = bs_b3(b, p3, 69, 49, 210) in
  let p5 = bs_b3(b, p4, 69, 49, 192) in
  let p6 = bs_b2(b, p5, 15, 5) in
  let p7 = bs_b4(b, p6, 133, 192, 121, 12) in
  let p8 = bs_b5(b, p7, 191, 31, 0, 0, 0) in
  let p9 = bs_b5(b, p8, 184, 60, 0, 0, 0) in
  let pa = bs_b2(b, p9, 15, 5) in
  let leab_p = pa in let pb = bs_b3(b, pa, 72, 141, 5) in let pc = bs_ew(b, pb, 0) in
  let pd = bs_b4(b, pc, 199, 4, 36, 9) in let pe = bs_b3(b, pd, 0, 0, 0) in
  let pf = bs_b4(b, pe, 199, 68, 36, 4) in let pg = bs_b4(b, pf, 0, 0, 0, 0) in
  let ph = bs_b5(b, pg, 72, 137, 68, 36, 8) in
  let pi = bs_b5(b, ph, 184, 157, 0, 0, 0) in
  let pj = bs_b5(b, pi, 191, 22, 0, 0, 0) in
  let pk = bs_b5(b, pj, 190, 2, 0, 0, 0) in
  let pl = bs_b3(b, pk, 72, 137, 226) in
  let pm = bs_b3(b, pl, 69, 49, 210) in
  let pn = bs_b3(b, pm, 69, 49, 192) in
  let po = bs_b2(b, pn, 15, 5) in
  let pp = bs_b4(b, po, 133, 192, 121, 12) in
  let pq = bs_b5(b, pp, 191, 32, 0, 0, 0) in
  let pr = bs_b5(b, pq, 184, 60, 0, 0, 0) in
  let ps = bs_b2(b, pr, 15, 5) in
  let u1 = bs_b4(b, ps, 49, 192, 49, 255) in
  let u2 = bs_b5(b, u1, 72, 141, 116, 36, 16) in
  let u3 = bs_b5(b, u2, 186, 1, 0, 0, 0) in
  let u4a = bs_b2(b, u3, 15, 5) in
  let u4b = bs_b5(b, u4a, 128, 124, 36, 16, 83) in
  let u4c = bs_b2(b, u4b, 117, 7) in
  let u4d = bs_b5(b, u4c, 184, 39, 0, 0, 0) in
  let u4 = bs_b2(b, u4d, 15, 5) in
  let lea_p = u4 in let u5 = bs_b3(b, u4, 72, 141, 61) in let u6 = bs_ew(b, u5, 0) in
  let u7 = bs_b5(b, u6, 190, 4, 0, 0, 0) in
  let u8 = bs_b5(b, u7, 186, cap, 0, 0, 0) in
  let u9 = bs_b3(b, u8, 72, 137, 225) in
  let ua = bs_b2(b, u9, 65, 184) in let ub = bs_ew(b, ua, exp_tag) in
  let uc = bs_b5(b, ub, 128, 124, 36, 16, 49) in
  let ud = bs_b2(b, uc, 117, 5) in let ue = bs_eb(b, ud, 186) in let uf = bs_ew(b, ue, cap + 8) in
  let ug = bs_b5(b, uf, 128, 124, 36, 16, 50) in
  let uh = bs_b2(b, ug, 117, 4) in let ui = bs_b4(b, uh, 72, 131, 199, 16) in
  let uj = bs_b5(b, ui, 128, 124, 36, 16, 51) in
  let uk = bs_b2(b, uj, 117, 6) in let ul = bs_b2(b, uk, 65, 184) in let um = bs_ew(b, ul, exp_tag ^ 255) in
  let un = bs_eb(b, um, 232) in let uo = bs_ew(b, un, fn2_off - (um + 5)) in
  let up = bs_b2(b, uo, 137, 195) in
  let uq = bs_b4(b, up, 133, 192, 117, 20) in
  let ur = bs_b5(b, uq, 184, 1, 0, 0, 0) in
  let us = bs_b5(b, ur, 191, 1, 0, 0, 0) in
  let ut = bs_b3(b, us, 72, 137, 230) in
  let uu = bs_b5(b, ut, 186, 4, 0, 0, 0) in
  let uv = bs_b2(b, uu, 15, 5) in
  let uw = bs_b3(b, uv, 137, 223, 184) in let ux = bs_ew(b, uw, 60) in
  let uy = bs_b2(b, ux, 15, 5) in
  let _pl = bs_p32(b, lea_p + 3, uy - (lea_p + 7)) in
  let d0 = bs_ew(b, uy + (_pl & 0), bs_g32(data, 0)) in
  let d1 = bs_ew(b, d0, bs_g32(data, 4)) in
  let d2 = bs_ew(b, d1, bs_g32(data, 8)) in
  let d3 = bs_ew(b, d2, bs_g32(data, 12)) in
  let d4 = bs_ew(b, d3, (bs_g32(data, 0) & 4294967040) | 88) in
  let d5 = bs_ew(b, d4, bs_g32(data, 4)) in
  let d6 = bs_ew(b, d5, bs_g32(data, 8)) in
  let d7 = bs_ew(b, d6, bs_g32(data, 12)) in
  let bpf_off = d7 in
  let d8 = bs_emit_bpf(b, bpf_off, 3221225534, 0, 1, 231, 60) in
  let _pb = bs_p32(b, leab_p + 3, bpf_off - (leab_p + 7)) in
  let _hd = bs_elf64_hdr(b, 62, entry_off, d8, 4096) in d8 + ((_pb + _hd) & 0);

// Consumer 4: IR -> Wasm32 MVP bytecode (reads basis, prime, cap from IR!)
effect(mmap)
fn bs_sleb_s(st:int, _i:int, _u:int) -> int =
  let done = bs_g32(st, 16) in
  let b = bs_g32(st, 0) | (bs_g32(st, 4) << 32) in
  let o = bs_g32(st, 8) in let n0 = bs_g32(st, 12) in
  let n = ((n0 & 2147483648) != 0) ? (n0 - 4294967296) : n0 in
  let bt = n & 127 in
  let nn = (n < 0) ? (((n >> 7) & 33554431) - 33554432) : ((n >> 7) & 33554431) in
  let s1 = ((nn == 0) && ((bt & 64) == 0)) ? 1 : 0 in
  let s2 = ((nn == (0 - 1)) && ((bt & 64) != 0)) ? 1 : 0 in
  let stop = s1 | s2 in
  let _0 = (done != 0) ? 0 : bs_sb(b, o, (stop != 0) ? bt : (bt | 128)) in
  let _1 = (done != 0) ? 0 : bs_p32(st, 8, o + 1) in
  let _2 = (done != 0) ? 0 : bs_p32(st, 12, nn) in
  let _3 = (done != 0) ? 0 : bs_p32(st, 16, stop) in
  st + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn bs_wsleb(b:int, o:int, v:int, st:int) -> int =
  let _0 = bs_p64(st, 0, b) in let _1 = bs_p32(st, 8, o) in
  let _2 = bs_p32(st, 12, v) in let _3 = bs_p32(st, 16, 0) in
  let _r = iterate(bs_sleb_s, 6, st + ((_0 + _1 + _2 + _3) & 0), 0) in bs_g32(_r, 8);

effect(mmap) fn bs_wic(b:int, o:int, v:int, st:int) -> int = let o1 = bs_eb(b, o, 65) in bs_wsleb(b, o1, v, st);

effect(mmap)
fn bs_w_magic_s(st:int, i:int, ctx:int) -> int =
  let b = bs_g32(ctx, 0) | (bs_g32(ctx, 4) << 32) in
  let ir = bs_g32(ctx, 8) | (bs_g32(ctx, 12) << 32) in
  let tmp = ctx + 16 in let o = bs_g32(st, 0) in let io = i * 16 in
  let op = bs_g32(ir, io) in let idx = bs_g32(ir, io + 4) in let exp = bs_g32(ir, io + 8) in
  let err = bs_g32(ir, io + 12) in
  let o1 = (op != 10) ? o : (
    let t0 = bs_wic(b, o, 64, tmp) in
    let t1 = bs_b2(b, t0, 32, 0) in
    let t2 = bs_b4(b, t1, 45, 0, idx, 58) in
    let t3 = bs_b2(b, t2, 0, idx) in
    let t4_ = bs_wic(b, t3, 64, tmp) in
    let t4 = bs_b2(b, t4_, 45, 0) in
    let t5 = bs_eb(b, t4, idx) in
    let t6 = bs_wic(b, t5, exp, tmp) in
    let t7 = bs_b4(b, t6, 71, 4, 64, 65) in
    bs_b3(b, t7, err, 15, 11)
  ) in
  let _u = bs_p32(st, 0, o1) in st + (_u & 0);

effect(mmap)
fn bs_emit_wasm32(b:int, ir:int, n_ir:int, data:int, st:int) -> int =
  let basis = bs_g32(ir, 4 * 16 + 8) in
  let cap = bs_g32(ir, 6 * 16 + 8) in
  let prime = bs_g32(ir, 6 * 16 + 12) in
  let o0 = bs_b4(b, 0, 0, 97, 115, 109) in let o1 = bs_b4(b, o0, 1, 0, 0, 0) in
  let tsec = o1 in let t0 = bs_b4(b, o1, 1, 27, 4, 96) in
  let t1 = bs_b4(b, t0, 1, 127, 1, 127) in
  let t2 = bs_b4(b, t1, 96, 4, 127, 127) in
  let t3 = bs_b4(b, t2, 127, 127, 1, 127) in
  let t4 = bs_b4(b, t3, 96, 5, 127, 127) in
  let t5a = bs_b5(b, t4, 127, 127, 127, 1, 127) in
  let t5b = bs_b4(b, t5a, 96, 3, 127, 127) in
  let t5 = bs_b3(b, t5b, 127, 1, 127) in
  let _tsl = bs_sb(b, tsec + 1, t5 - (tsec + 2)) in
  let f0 = bs_b5(b, t5 + (_tsl & 0), 3, 6, 5, 0, 1) in let f1 = bs_b3(b, f0, 2, 3, 0) in
  let m0 = bs_b5(b, f1, 5, 3, 1, 0, 1) in
  let e0 = bs_b4(b, m0, 7, 16, 2, 6) in let e1 = bs_b4(b, e0, 109, 101, 109, 111) in
  let e2 = bs_b4(b, e1, 114, 121, 2, 0) in let e3 = bs_b4(b, e2, 3, 114, 117, 110) in let e4 = bs_b2(b, e3, 0, 2) in
  let csec = e4 in let c0 = bs_b4(b, e4, 10, 0, 0, 5) in
  let b0_len_p = c0 in let b0 = bs_b2(b, c0, 0, 0) in
  let _z = bs_zero(st, 64) in let _s0 = bs_p32(st, 0, b0) in
  let _s1 = bs_p64(st, 16, b) in let _s2 = bs_p64(st, 24, ir) in
  let _rm = iterate(bs_w_magic_s, n_ir, st + ((_z + _s0 + _s1 + _s2) & 0), st + 16) in
  let b0_end = bs_b3(b, bs_g32(_rm, 0), 65, 0, 11) in
  let _pb0 = bs_sb(b, b0_len_p, b0_end - (b0_len_p + 1)) in
  let b1_len_p = b0_end + (_pb0 & 0) in let b1_s = bs_b4(b, b1_len_p, 0, 1, 2, 127) in
  let h0 = bs_wic(b, b1_s, basis, st + 16) in let h1 = bs_b2(b, h0, 33, 4) in
  let h2 = bs_b4(b, h1, 2, 64, 3, 64) in
  let h3 = bs_b5(b, h2, 32, 1, 32, 2, 79) in
  let h4 = bs_b2(b, h3, 13, 1) in
  let h5 = bs_b2(b, h4, 32, 1) in let h6 = bs_b2(b, h5, 65, cap) in
  let h7 = bs_b5(b, h6, 79, 4, 64, 65, 11) in let h8 = bs_b2(b, h7, 15, 11) in
  let h9_ = bs_wic(b, h8, 80, st + 16) in let h9 = bs_b2(b, h9_, 32, 0) in
  let ha = bs_b4(b, h9, 32, 1, 106, 45) in
  let hb = bs_b5(b, ha, 0, 0, 58, 0, 0) in
  let hc_ = bs_wic(b, hb, 80, st + 16) in let hc = bs_b3(b, hc_, 45, 0, 0) in
  let hd = bs_b2(b, hc, 33, 5) in
  let he = bs_b4(b, hd, 32, 4, 32, 5) in
  let hf = bs_wic(b, he, prime, st + 16) in let hg = bs_b4(b, hf, 16, 3, 33, 4) in
  let hh = bs_b5(b, hg, 32, 1, 65, 1, 106) in let hi = bs_b4(b, hh, 33, 1, 12, 0) in
  let hj = bs_b2(b, hi, 11, 11) in
  let hk = bs_b2(b, hj, 32, 4) in let hl = bs_wic(b, hk, 255, st + 16) in
  let hm = bs_b3(b, hl, 113, 32, 3) in let hn = bs_b5(b, hm, 71, 4, 64, 65, 13) in
  let ho = bs_b2(b, hn, 15, 11) in
  let hp = bs_b5(b, ho, 65, 0, 32, 4, 54) in let hq = bs_b5(b, hp, 2, 0, 65, 0, 11) in
  let _pb1 = bs_sb(b, b1_len_p, hq - (b1_len_p + 1)) in
  let b2_len_p = hq + (_pb1 & 0) in let b2_s = bs_b4(b, b2_len_p, 0, 1, 1, 127) in
  let k0 = bs_b4(b, b2_s, 32, 0, 16, 0) in
  let k1 = bs_b2(b, k0, 34, 5) in
  let k2 = bs_b4(b, k1, 4, 64, 32, 5) in let k3 = bs_b2(b, k2, 15, 11) in
  let k4 = bs_b4(b, k3, 32, 0, 32, 1) in let k5 = bs_b4(b, k4, 32, 2, 32, 3) in
  let k6 = bs_b3(b, k5, 16, 1, 11) in
  let _pb2 = bs_sb(b, b2_len_p, k6 - (b2_len_p + 1)) in
  let b3_len_p = k6 + (_pb2 & 0) in let b3_s = bs_b2(b, b3_len_p, 0, 0) in
  let m3_0 = bs_b5(b, b3_s, 32, 0, 32, 1, 115) in
  let m3_1 = bs_b5(b, m3_0, 32, 2, 108, 16, 4) in
  let m3_5 = bs_eb(b, m3_1, 11) in
  let _pb3 = bs_sb(b, b3_len_p, m3_5 - (b3_len_p + 1)) in
  let b4_len_p = m3_5 + (_pb3 & 0) in let b4_s = bs_b2(b, b4_len_p, 0, 0) in
  let f4_0 = bs_b4(b, b4_s, 65, 0, 32, 0) in
  let f4_1 = bs_b3(b, f4_0, 54, 2, 0) in
  let f4_2 = bs_b5(b, f4_1, 65, 0, 45, 0, 0) in
  let f4_3 = bs_b5(b, f4_2, 65, 1, 113, 4, 127) in
  let f4_4 = bs_b5(b, f4_3, 32, 0, 65, 27, 115) in
  let f4_5 = bs_b5(b, f4_4, 5, 32, 0, 65, 13) in
  let f4_6 = bs_b5(b, f4_5, 106, 11, 34, 0, 32) in
  let f4_7 = bs_b5(b, f4_6, 0, 65, 16, 118, 115) in
  let f4_8 = bs_eb(b, f4_7, 11) in
  let _pb4 = bs_sb(b, b4_len_p, f4_8 - (b4_len_p + 1)) in
  let clen = f4_8 - (csec + 3) in
  let _pcs1 = bs_sb(b, csec + 1, (clen & 127) | 128) in
  let _pcs2 = bs_sb(b, csec + 2, clen >> 7) in
  let ds = bs_b5(b, f4_8 + ((_pb4 + _pcs1 + _pcs2) & 0), 11, 38, 1, 0, 65) in
  let ds1 = bs_b3(b, ds, 16, 11, 32) in
  let d0 = bs_ew(b, ds1, bs_g32(data, 0)) in let d1 = bs_ew(b, d0, bs_g32(data, 4)) in
  let d2 = bs_ew(b, d1, bs_g32(data, 8)) in let d3 = bs_ew(b, d2, bs_g32(data, 12)) in
  let d4 = bs_ew(b, d3, (bs_g32(data, 0) & 4294967040) | 88) in let d5 = bs_ew(b, d4, bs_g32(data, 4)) in
  let d6 = bs_ew(b, d5, bs_g32(data, 8)) in bs_ew(b, d6, bs_g32(data, 12));


effect(mmap) fn bs_src_m0(p:int) -> int =
  let _0 = bs_b4(p, 0, 115, 116, 100, 47) in
  let _1 = bs_b4(p, _0, 102, 110, 118, 49) in
  let _2 = bs_b5(p, _1, 97, 46, 103, 115, 0) in p + (_2 & 0);
effect(mmap) fn bs_src_m1(p:int) -> int =
  let _0 = bs_b4(p, 0, 115, 116, 100, 47) in
  let _1 = bs_b4(p, _0, 97, 100, 108, 101) in
  let _2 = bs_b4(p, _1, 114, 51, 50, 46) in
  let _3 = bs_b3(p, _2, 103, 115, 0) in p + (_3 & 0);
effect(mmap) fn bs_src_m2(p:int) -> int =
  let _0 = bs_b4(p, 0, 115, 116, 100, 47) in
  let _1 = bs_b4(p, _0, 109, 117, 114, 109) in
  let _2 = bs_b4(p, _1, 117, 114, 51, 46) in
  let _3 = bs_b3(p, _2, 103, 115, 0) in p + (_3 & 0);

effect(mmap) fn bs_out_a64(p:int, m:int) -> int =
  let _0 = bs_b4(p, 0, 47, 116, 109, 112) in let _1 = bs_b4(p, _0, 47, 103, 115, 95) in
  let _2 = bs_b4(p, _1, 117, 99, 95, 109) in let _3 = bs_eb(p, _2, 48 + m) in
  let _4 = bs_b4(p, _3, 95, 97, 54, 52) in let _5 = bs_b5(p, _4, 46, 101, 108, 102, 0) in p + (_5 & 0);
effect(mmap) fn bs_out_a64s(p:int, m:int) -> int =
  let _0 = bs_b4(p, 0, 47, 116, 109, 112) in let _1 = bs_b4(p, _0, 47, 103, 115, 95) in
  let _2 = bs_b4(p, _1, 117, 99, 95, 109) in let _3 = bs_eb(p, _2, 48 + m) in
  let _4 = bs_b5(p, _3, 95, 97, 54, 52, 115) in let _5 = bs_b5(p, _4, 46, 101, 108, 102, 0) in p + (_5 & 0);
effect(mmap) fn bs_out_x64(p:int, m:int) -> int =
  let _0 = bs_b4(p, 0, 47, 116, 109, 112) in let _1 = bs_b4(p, _0, 47, 103, 115, 95) in
  let _2 = bs_b4(p, _1, 117, 99, 95, 109) in let _3 = bs_eb(p, _2, 48 + m) in
  let _4 = bs_b4(p, _3, 95, 120, 54, 52) in let _5 = bs_b5(p, _4, 46, 101, 108, 102, 0) in p + (_5 & 0);
effect(mmap) fn bs_out_w32(p:int, m:int) -> int =
  let _0 = bs_b4(p, 0, 47, 116, 109, 112) in let _1 = bs_b4(p, _0, 47, 103, 115, 95) in
  let _2 = bs_b4(p, _1, 117, 99, 95, 109) in let _3 = bs_eb(p, _2, 48 + m) in
  let _4 = bs_b4(p, _3, 95, 119, 51, 50) in let _5 = bs_b5(p, _4, 46, 119, 97, 115, 109) in
  let _6 = bs_eb(p, _5, 0) in p + (_6 & 0);

effect(openat,read,close) fn bs_read_file(path:int, buf:int, maxn:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  (fd < 0) ? (0 - 1) : (let n = sys_read(fd, buf, maxn) in let _cl = sys_close(fd) in n + (_cl & 0));
effect(openat,write,fsync,close) fn bs_write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 493) in
  (fd < 0) ? (0 - 1) : (let wr = sys_write(fd, buf, n) in let _fs = sys_fsync(fd) in let _cl = sys_close(fd) in ((wr == n) ? 0 : (0 - 2)) + ((_fs + _cl) & 0));

effect(mmap,write) fn bs_print_ok(out:int) -> int =
  let _0 = bs_b4(out, 0, 85, 67, 95, 83) in let _1 = bs_b4(out, _0, 69, 67, 95, 79) in
  let _2 = bs_b2(out, _1, 75, 10) in sys_write(1, out, _2);

effect(mmap,openat,read,write,fsync,close)
fn bs_compile_one(mem:int, m:int, src_path:int) -> int =
  let src_buf = mem + 24576 in
  let vals = mem + 28672 in
  let st = mem + 18688 in
  let slen = bs_read_file(src_path, src_buf, 4096) in
  (slen <= 0) ? 14 : (
    let n_vals = bs_parse_module(src_buf, slen, vals, st) in
    (n_vals < 2) ? 14 : (
      let v0 = bs_g32(vals, 0) in
      let v1 = bs_g32(vals, 4) in
      let basis = (m == 1) ? v1 : v0 in
      let prime = (m == 1) ? v0 : v1 in
      let ir = mem + 16384 in let data = mem + 18432 in
      let _d = bs_fill_data(data) in
      let n_ir = bs_lower_ir(ir + (_d & 0), 16, basis, prime) in
      let _z0 = bs_p32(mem + 20480, 0, basis) in let _z1 = bs_p32(mem + 20480, 4, 4) in
      let _z2 = bs_p32(mem + 20480, 8, 16) in let _z3 = bs_p32(mem + 20480, 12, 0) in
      let _z4 = bs_p64(mem + 20480, 16, data) in let _z5 = bs_p32(mem + 20480, 24, 16) in
      let _z6 = bs_p32(mem + 20480, 28, prime) in
      let _rr = iterate(bs_oracle_hstep, 32, mem + 20480 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6) & 0), mem + 20496) in
      let exp_tag = bs_g32(_rr, 0) & 255 in
      let r_ok = bs_oracle_run(ir, data, 4, 16, exp_tag, mem + 20480) in
      let r_oob = bs_oracle_run(ir, data, 4, 24, exp_tag, mem + 20480) in
      let r_tag = bs_oracle_run(ir, data, 4, 16, exp_tag ^ 255, mem + 20480) in
      (n_ir != 12 || r_ok < 0 || r_oob != (0 - 11) || r_tag != (0 - 13)) ? 12 : (
        let ba = mem in let bas = mem + 2048 in let bx = mem + 4096 in let bw = mem + 8192 in
        let la = bs_emit_aarch64(ba, ir, n_ir, data, exp_tag, st, 0) in
        let las = bs_emit_aarch64(bas + (la & 0), ir, n_ir, data, exp_tag, st, 1) in
        let lx = bs_emit_x86_64(bx + (las & 0), ir, n_ir, data, exp_tag, st) in
        let lw = bs_emit_wasm32(bw + (lx & 0), ir, n_ir, data, st) in
        (bs_write_file(bs_out_a64(mem + 12288, m), ba, la) != 0) ? 21 :
        (bs_write_file(bs_out_a64s(mem + 12352, m), bas, las) != 0) ? 25 :
        (bs_write_file(bs_out_x64(mem + 12416, m), bx, lx) != 0) ? 22 :
        (bs_write_file(bs_out_w32(mem + 12544, m), bw, lw) != 0) ? 23 : 0
      )
    )
  );

effect(mmap,openat,read,write,fsync,close,exit_group)
fn main(argc:int) -> int =
  let _a = argc & 0 in let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(11) : (
    let e0 = bs_compile_one(mem + (_a & 0), 0, bs_src_m0(mem + 12032)) in
    (e0 != 0) ? sys_exit(e0) : (
      let e1 = bs_compile_one(mem, 1, bs_src_m1(mem + 12096)) in
      (e1 != 0) ? sys_exit(e1) : (
        let e2 = bs_compile_one(mem, 2, bs_src_m2(mem + 12160)) in
        (e2 != 0) ? sys_exit(e2) : (
          let _w0 = bs_print_ok(mem + 12800) in sys_exit((_w0 == 10) ? 0 : 24)
        )
      )
    )
  );
