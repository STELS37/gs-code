// tools/gs-canon/bs_emit_common.gs — Canonical shared pure-GS zero-libc multiarch batch/seccomp/lower/ELF64/wasm32 library.
// Single source of truth imported by gs_multiarch_{batch_seccomp,user_chain,user_fn_lower}.gs (disjoint from gs_a64_enc_common.gs).

/// bs_emit_common: bs u8 [effect(mmap)] (b, o) -> int = buf_byte(b, o) & 255;.
effect(mmap) fn bs_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// bs_emit_common: bs sb [effect(mmap)] (b, o, v) -> int = buf_set_byte(b, o, v & 255);.
effect(mmap) fn bs_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// bs_emit_common: bs eb [effect(mmap)] (b, o, v) -> int = let _0 = bs_sb(b, o, v) in o + 1 + (_0 & 0);.
effect(mmap) fn bs_eb(b:int, o:int, v:int) -> int = let _0 = bs_sb(b, o, v) in o + 1 + (_0 & 0);

/// bs_emit_common: bs b2 [effect(mmap)] (b, o, x0, x1) -> int = let o1 = bs_eb(b, o, x0) in bs_eb(b, o1, x1);.
effect(mmap) fn bs_b2(b:int, o:int, x0:int, x1:int) -> int = let o1 = bs_eb(b, o, x0) in bs_eb(b, o1, x1);

/// bs_emit_common: bs b3 [effect(mmap)] (b, o, x0, x1, ...) -> int = let o1 = bs_b2(b, o, x0, x1) in bs_eb(b, o1, x2);.
effect(mmap) fn bs_b3(b:int, o:int, x0:int, x1:int, x2:int) -> int = let o1 = bs_b2(b, o, x0, x1) in bs_eb(b, o1, x2);

/// bs_emit_common: bs b4 [effect(mmap)] (b, o, x0, x1, ...) -> int = let o1 = bs_b2(b, o, x0, x1) in bs_b2(b, o1, x2, x3);.
effect(mmap) fn bs_b4(b:int, o:int, x0:int, x1:int, x2:int, x3:int) -> int = let o1 = bs_b2(b, o, x0, x1) in bs_b2(b, o1, x2, x3);

/// bs_emit_common: bs b5 [effect(mmap)] (b, o, x0, x1, ...) -> int = let o1 = bs_b4(b, o, x0, x1, x2, x3) in bs_eb(b, o1, x4);.
effect(mmap) fn bs_b5(b:int, o:int, x0:int, x1:int, x2:int, x3:int, x4:int) -> int = let o1 = bs_b4(b, o, x0, x1, x2, x3) in bs_eb(b, o1, x4);

/// bs_emit_common: bs p16 [effect(mmap)] (b, o, v) -> int = let _0 = bs_sb(b, o, v & 255) in let _1 = bs_sb(b, o + 1, (v >> 8) & 255) in (_0 + _1) & 0;.
effect(mmap) fn bs_p16(b:int, o:int, v:int) -> int = let _0 = bs_sb(b, o, v & 255) in let _1 = bs_sb(b, o + 1, (v >> 8) & 255) in (_0 + _1) & 0;

/// bs_emit_common: bs p32 [effect(mmap)] (b, o, v) -> int = let _0 = bs_p16(b, o, v & 65535) in let _1 = bs_p16(b, o + 2, (v >> 16) & 65535) in (_0 + _1) & 0;.
effect(mmap) fn bs_p32(b:int, o:int, v:int) -> int = let _0 = bs_p16(b, o, v & 65535) in let _1 = bs_p16(b, o + 2, (v >> 16) & 65535) in (_0 + _1) & 0;

/// bs_emit_common: bs p64 [effect(mmap)] (b, o, v) -> int = let _0 = bs_p32(b, o, v & 4294967295) in let _1 = bs_p32(b, o + 4, (v >> 32) & 4294967295) in (_0 + _1) & 0;.
effect(mmap) fn bs_p64(b:int, o:int, v:int) -> int = let _0 = bs_p32(b, o, v & 4294967295) in let _1 = bs_p32(b, o + 4, (v >> 32) & 4294967295) in (_0 + _1) & 0;

/// bs_emit_common: bs ew [effect(mmap)] (b, o, w) -> int = let _0 = bs_p32(b, o, w) in o + 4 + (_0 & 0);.
effect(mmap) fn bs_ew(b:int, o:int, w:int) -> int = let _0 = bs_p32(b, o, w) in o + 4 + (_0 & 0);

/// bs_emit_common: bs g32 [effect(mmap)] (b, o) -> int = bs_u8(b, o) | (bs_u8(b, o + 1) << 8) | (bs_u8(b, o + 2) << 16) | (bs_u8(b, o + 3) << 24);.
effect(mmap) fn bs_g32(b:int, o:int) -> int = bs_u8(b, o) | (bs_u8(b, o + 1) << 8) | (bs_u8(b, o + 2) << 16) | (bs_u8(b, o + 3) << 24);

/// bs_emit_common: bs zero s [effect(mmap)] (dst, i, _u) -> int = let _w = bs_sb(dst, i, 0) in dst + (_w & 0);.
effect(mmap) fn bs_zero_s(dst:int, i:int, _u:int) -> int = let _w = bs_sb(dst, i, 0) in dst + (_w & 0);

/// bs_emit_common: bs zero [effect(mmap)] (b, n) -> int = (n <= 0) ? 0 : (iterate(bs_zero_s, n, b, 0) & 0);.
effect(mmap) fn bs_zero(b:int, n:int) -> int = (n <= 0) ? 0 : (iterate(bs_zero_s, n, b, 0) & 0);

effect(mmap)
/// bs_emit_common: bs is digit (c) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;.
fn bs_is_digit(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;

effect(mmap)
/// bs_emit_common: bs parse s (st, i, ctx) -> int =.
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
/// bs_emit_common: bs parse module (src, slen, outv, st) -> int =.
fn bs_parse_module(src:int, slen:int, outv:int, st:int) -> int =
  let _z = bs_zero(st, 64) in
  let _0 = bs_p64(st, 32, src) in
  let _1 = bs_p32(st, 40, slen) in
  let _2 = bs_p64(st, 48, outv) in
  let _r = iterate(bs_parse_s, slen + 1, st + ((_z + _0 + _1 + _2) & 0), st + 32) in
  bs_g32(_r, 8);

effect(mmap)
/// bs_emit_common: bs fill data (b) -> int =.
fn bs_fill_data(b:int) -> int =
  let _0 = bs_b4(b, 0, 71, 83, 70, 49) in
  let _1 = bs_b4(b, _0, 83, 84, 68, 45) in
  let _2 = bs_b4(b, _1, 70, 82, 79, 78) in
  let _3 = bs_b4(b, _2, 84, 69, 78, 68) in _3 & 0;

effect(mmap)
/// bs_emit_common: bs ins (ir, idx, op, dst, ...) -> int =.
fn bs_ins(ir:int, idx:int, op:int, dst:int, a:int, b:int) -> int =
  let o = idx * 16 in
  let _0 = bs_p32(ir, o, op) in let _1 = bs_p32(ir, o + 4, dst) in
  let _2 = bs_p32(ir, o + 8, a) in let _3 = bs_p32(ir, o + 12, b) in
  idx + 1 + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
/// bs_emit_common: bs lower ir (ir, cap, basis, prime) -> int =.
fn bs_lower_ir(ir:int, cap:int, basis:int, prime:int) -> int =
  let i0 = bs_ins(ir, 0, 10, 0, 71, 12) in     // magic[0] == 'G'
  let i1 = bs_ins(ir, i0, 10, 1, 83, 12) in    // magic[1] == 'S'
  let i2 = bs_ins(ir, i1, 10, 2, 70, 12) in    // magic[2] == 'F'
  let i3 = bs_ins(ir, i2, 10, 3, 49, 12) in    // magic[3] == '1'
  let i4 = bs_ins(ir, i3, 11, 0, basis, 0) in  // parsed from std/hash_noncrypto.gs
  let i5 = bs_ins(ir, i4, 12, 0, 0, 0) in
  let i6 = bs_ins(ir, i5, 13, 0, cap, prime) in // parsed from std/hash_noncrypto.gs
  let i7 = bs_ins(ir, i6, 14, 0, 0, 0) in
  let i8 = bs_ins(ir, i7, 15, 0, 13, 0) in
  let i9 = bs_ins(ir, i8, 16, 0, 0, 0) in
  let ia = bs_ins(ir, i9, 16, 1, 0, 0) in
  bs_ins(ir, ia, 17, 0, 0, 0);

effect(mmap)
/// bs_emit_common: bs oracle magic (data, local, idx, exp) -> int =.
fn bs_oracle_magic(data:int, local:int, idx:int, exp:int) -> int =
  let b = bs_u8(data, idx) in let _w = bs_sb(local, idx, b) in
  let v = bs_u8(local, idx + (_w & 0)) in (v == exp) ? 0 : 12;

effect(mmap)
/// bs_emit_common: bs oracle run (ir, data, start_i, end_i, ...) -> int =.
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

/// bs_emit_common: bs ub [effect(mmap)] (b, o) -> int = buf_byte(b, o) & 255;.
effect(mmap) fn bs_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// bs_emit_common: bs rd s [effect(read, fs_ro, mmap)] (got, i, dst) -> int =.
effect(read, fs_ro, mmap) fn bs_rd_s(got:int, i:int, dst:int) -> int =
  let rem = 208 - got in
  rem <= 0 ? got : (
    let n = sys_read(0, dst + got, rem) in
    n <= 0 ? got : (n > rem ? got : got + n + (i & 0))
  );

/// bs_emit_common: bs read auto bpf [effect(read, fs_ro, mmap)] (dst) -> int =.
effect(read, fs_ro, mmap) fn bs_read_auto_bpf(dst:int) -> int =
  iterate(bs_rd_s, 208, 0, dst);

/// bs_emit_common: bs cp s [effect(mmap)] (st, i, dst) -> int =.
effect(mmap) fn bs_cp_s(st:int, i:int, dst:int) -> int =
  let _w = bs_sb(dst, i, bs_ub(st, i)) in
  st + (_w & 0);

/// bs_emit_common: bs copy auto bpf [effect(mmap)] (b, o, src) -> int =.
effect(mmap) fn bs_copy_auto_bpf(b:int, o:int, src:int) -> int =
  let _c = iterate(bs_cp_s, 104, src, b + o) in
  o + 104 + (_c & 0);

effect(mmap)
/// bs_emit_common: bs elf64 hdr (b, mach, entry_off, filesz, ...) -> int =.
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

effect(mmap)
/// bs_emit_common: bs a64 magic s (st, i, ctx) -> int =.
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
/// bs_emit_common: bs x64 magic s (st, i, ctx) -> int =.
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
/// bs_emit_common: bs sleb s (st, _i, _u) -> int =.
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
/// bs_emit_common: bs wsleb (b, o, v, st) -> int =.
fn bs_wsleb(b:int, o:int, v:int, st:int) -> int =
  let _0 = bs_p64(st, 0, b) in let _1 = bs_p32(st, 8, o) in
  let _2 = bs_p32(st, 12, v) in let _3 = bs_p32(st, 16, 0) in
  let _r = iterate(bs_sleb_s, 6, st + ((_0 + _1 + _2 + _3) & 0), 0) in bs_g32(_r, 8);

/// bs_emit_common: bs wic [effect(mmap)] (b, o, v, st) -> int = let o1 = bs_eb(b, o, 65) in bs_wsleb(b, o1, v, st);.
effect(mmap) fn bs_wic(b:int, o:int, v:int, st:int) -> int = let o1 = bs_eb(b, o, 65) in bs_wsleb(b, o1, v, st);

effect(mmap)
/// bs_emit_common: bs w magic s (st, i, ctx) -> int =.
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

/// bs_emit_common: bs src hash noncrypto [effect(mmap)] (p) -> int =.
effect(mmap) fn bs_src_hash_noncrypto(p:int) -> int =
  let _0 = bs_b4(p, 0, 115, 116, 100, 47) in
  let _1 = bs_b4(p, _0, 104, 97, 115, 104) in
  let _2 = bs_b4(p, _1, 95, 110, 111, 110) in
  let _3 = bs_b4(p, _2, 99, 114, 121, 112) in
  let _4 = bs_b4(p, _3, 116, 111, 46, 103) in
  let _5 = bs_b2(p, _4, 115, 0) in p + (_5 & 0);

/// bs_emit_common: bs src m0 [effect(mmap)] (p) -> int = bs_src_hash_noncrypto(p);.
effect(mmap) fn bs_src_m0(p:int) -> int = bs_src_hash_noncrypto(p);

/// bs_emit_common: bs src m1 [effect(mmap)] (p) -> int = bs_src_hash_noncrypto(p);.
effect(mmap) fn bs_src_m1(p:int) -> int = bs_src_hash_noncrypto(p);

/// bs_emit_common: bs src m2 [effect(mmap)] (p) -> int = bs_src_hash_noncrypto(p);.
effect(mmap) fn bs_src_m2(p:int) -> int = bs_src_hash_noncrypto(p);

/// bs_emit_common: bs read file [effect(openat,read,close)] (path, buf, maxn) -> int =.
effect(openat,read,close) fn bs_read_file(path:int, buf:int, maxn:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  (fd < 0) ? (0 - 1) : (let n = sys_read(fd, buf, maxn) in let _cl = sys_close(fd) in n + (_cl & 0));

/// bs_emit_common: bs write file [effect(openat,write,fsync,close)] (path, buf, n) -> int =.
effect(openat,write,fsync,close) fn bs_write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 493) in
  (fd < 0) ? (0 - 1) : (let wr = sys_write(fd, buf, n) in let _fs = sys_fsync(fd) in let _cl = sys_close(fd) in ((wr == n) ? 0 : (0 - 2)) + ((_fs + _cl) & 0));

effect(mmap,openat,read,write,fsync,close)
/// bs_emit_common: bs compile one (mem, m, src_path) -> int =.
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


/// bs_emit_common: a64 str64 imm (rt, rn, imm) -> int = 4177526784 | ((imm >> 3) << 10) | (rn << 5) | rt;.
fn a64_str64_imm(rt:int, rn:int, imm:int) -> int = 4177526784 | ((imm >> 3) << 10) | (rn << 5) | rt;

/// bs_emit_common: a64 and imm255 (rd, rn) -> int = 301997056 | (rn << 5) | rd;.
fn a64_and_imm255(rd:int, rn:int) -> int = 301997056 | (rn << 5) | rd;

/// bs_emit_common: bs common main (argc) -> int =.
effect(mmap, exit_group) fn bs_common_main(argc:int) -> int =
  let _a = argc & 0 in let mem = sys_mmap_rw(36864) in
  (mem <= 0) ? sys_exit(11) : (
    let bcnt = bs_read_auto_bpf(mem + 32768) in
    (bcnt != 208) ? sys_exit(39) : (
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
    )
  );
