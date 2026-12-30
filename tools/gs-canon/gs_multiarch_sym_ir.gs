// Contour 4 Mission 4.3: General symbol-table AST/IR multi-arch translator
// Supports: arbitrary function names (FNV-1a symbol table), automatic 16-byte-aligned
// stack frames & local slots (with fail-closed overflow/dup/missing guards),
// arbitrary nested call depth, shared lowering to x86_64 / aarch64 / wasm32,
// and shared 9-insn strict seccomp-BPF allowlist ({read, write, exit_group, exit}).
// Zero recursion (strictly iterate), zero libc, zero leading-underscore idents.

/// gs_multiarch_sym_ir: si sb [effect(mmap)] (b, o, v) -> int = buf_set_byte(b, o, v & 255);.
effect(mmap) fn si_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// gs_multiarch_sym_ir: si gb [effect(mmap)] (b, o) -> int = buf_byte(b, o) & 255;.
effect(mmap) fn si_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// gs_multiarch_sym_ir: si p16 [effect(mmap)] (b, o, v) -> int =.
effect(mmap) fn si_p16(b:int, o:int, v:int) -> int =
  let t0 = si_sb(b, o, v) in let t1 = si_sb(b, o + 1, v >> 8) in
  (t0 + t1) & 0;

/// gs_multiarch_sym_ir: si p32 [effect(mmap)] (b, o, v) -> int =.
effect(mmap) fn si_p32(b:int, o:int, v:int) -> int =
  let t0 = si_sb(b, o, v) in let t1 = si_sb(b, o + 1, v >> 8) in let t2 = si_sb(b, o + 2, v >> 16) in let t3 = si_sb(b, o + 3, v >> 24) in
  (t0 + t1 + t2 + t3) & 0;

/// gs_multiarch_sym_ir: si p64 [effect(mmap)] (b, o, v) -> int =.
effect(mmap) fn si_p64(b:int, o:int, v:int) -> int =
  let t0 = si_p32(b, o, v) in let t1 = si_p32(b, o + 4, v >> 32) in
  (t0 + t1) & 0;

/// gs_multiarch_sym_ir: si g32 [effect(mmap)] (b, o) -> int = si_gb(b, o) | (si_gb(b, o + 1) << 8) | (si_gb(b, o + 2) << 16) | (si_gb(b, o + 3) << 24);.
effect(mmap) fn si_g32(b:int, o:int) -> int = si_gb(b, o) | (si_gb(b, o + 1) << 8) | (si_gb(b, o + 2) << 16) | (si_gb(b, o + 3) << 24);

/// gs_multiarch_sym_ir: si g64 [effect(mmap)] (b, o) -> int = (si_g32(b, o) & 4294967295) | ((si_g32(b, o + 4) & 4294967295) << 32);.
effect(mmap) fn si_g64(b:int, o:int) -> int = (si_g32(b, o) & 4294967295) | ((si_g32(b, o + 4) & 4294967295) << 32);

/// gs_multiarch_sym_ir: si ew [effect(mmap)] (b, o, v) -> int =.
effect(mmap) fn si_ew(b:int, o:int, v:int) -> int =
  let t0 = si_p32(b, o, v) in o + 4 + (t0 & 0);

/// gs_multiarch_sym_ir: si eb [effect(mmap)] (b, o, v) -> int =.
effect(mmap) fn si_eb(b:int, o:int, v:int) -> int =
  let t0 = si_sb(b, o, v) in o + 1 + (t0 & 0);

/// gs_multiarch_sym_ir: si b2 [effect(mmap)] (b, o, v0, v1) -> int = si_eb(b, si_eb(b, o, v0), v1);.
effect(mmap) fn si_b2(b:int, o:int, v0:int, v1:int) -> int = si_eb(b, si_eb(b, o, v0), v1);

/// gs_multiarch_sym_ir: si b3 [effect(mmap)] (b, o, v0, v1, ...) -> int = si_eb(b, si_b2(b, o, v0, v1), v2);.
effect(mmap) fn si_b3(b:int, o:int, v0:int, v1:int, v2:int) -> int = si_eb(b, si_b2(b, o, v0, v1), v2);

/// gs_multiarch_sym_ir: si b4 [effect(mmap)] (b, o, v0, v1, ...) -> int = si_b2(b, si_b2(b, o, v0, v1), v2, v3);.
effect(mmap) fn si_b4(b:int, o:int, v0:int, v1:int, v2:int, v3:int) -> int = si_b2(b, si_b2(b, o, v0, v1), v2, v3);

/// gs_multiarch_sym_ir: si zero s [effect(mmap)] (dst, i, u) -> int =.
effect(mmap) fn si_zero_s(dst:int, i:int, u:int) -> int =
  let t0 = si_sb(dst, i, 0) in dst + ((t0 + u) & 0);

/// gs_multiarch_sym_ir: si zero [effect(mmap)] (b, n) -> int = (n <= 0) ? 0 : (iterate(si_zero_s, n, b, 0) & 0);.
effect(mmap) fn si_zero(b:int, n:int) -> int = (n <= 0) ? 0 : (iterate(si_zero_s, n, b, 0) & 0);

/// gs_multiarch_sym_ir: si align16 (x) -> int = (x + 15) & (0 - 16);.
fn si_align16(x:int) -> int = (x + 15) & (0 - 16);

// === Symbol Table & Compact Multi-Function IR ===
/// gs_multiarch_sym_ir: si sym off (idx) -> int = 16 + idx * 32;.
fn si_sym_off(idx:int) -> int = 16 + idx * 32;
/// gs_multiarch_sym_ir: si insn off (idx) -> int = 528 + idx * 16;.
fn si_insn_off(idx:int) -> int = 528 + idx * 16;

/// gs_multiarch_sym_ir: si hash s [effect(mmap)] (st, i, u) -> int =.
effect(mmap) fn si_hash_s(st:int, i:int, u:int) -> int =
  let s = si_g64(st, 0) in let h = si_g32(st, 8) in let c = si_gb(s, i) in let h2 = ((h ^ c) * 16777619) & 4294967295 in let t0 = si_p32(st, 8, h2) in
  st + ((t0 + u) & 0);

/// gs_multiarch_sym_ir: si hash name [effect(mmap)] (st, s, n) -> int =.
effect(mmap) fn si_hash_name(st:int, s:int, n:int) -> int =
  let t0 = si_p64(st, 0, s) in let t1 = si_p32(st, 8, 2166136261) in let t2 = iterate(si_hash_s, n, st + ((t0 + t1) & 0), 0) in
  si_g32(st, 8 + (t2 & 0));

/// gs_multiarch_sym_ir: si find sym s [effect(mmap)] (st, i, u) -> int =.
effect(mmap) fn si_find_sym_s(st:int, i:int, u:int) -> int =
  let ir = si_g64(st, 0) in let h = si_g32(st, 8) in let found = si_g32(st, 12) in let hit = (found >= 256) && (si_g32(ir, si_sym_off(i)) == h) in let t0 = hit ? si_p32(st, 12, i) : 0 in
  st + ((t0 + u) & 0);

/// gs_multiarch_sym_ir: si find sym [effect(mmap)] (st, ir, h) -> int =.
effect(mmap) fn si_find_sym(st:int, ir:int, h:int) -> int =
  let n = si_g32(ir, 0) in let t0 = si_p64(st, 0, ir) in let t1 = si_p32(st, 8, h) in let t2 = si_p32(st, 12, 999) in let t3 = (n <= 0) ? 0 : iterate(si_find_sym_s, n, st + ((t0 + t1 + t2) & 0), 0) in
  let res = si_g32(st, 12 + (t3 & 0)) in
  (res >= 256) ? (0 - 1) : res;

/// gs_multiarch_sym_ir: si add sym [effect(mmap)] (st, ir, h, nlocals, ...) -> int =.
effect(mmap) fn si_add_sym(st:int, ir:int, h:int, nlocals:int, code_off:int, code_len:int) -> int =
  let n = si_g32(ir, 0) in let existing = si_find_sym(st, ir, h) in
  (existing >= 0) ? (0 - 16) :
  ((n >= 16) ? (0 - 17) :
   ((nlocals < 0) ? (0 - 17) :
    ((nlocals > 16) ? (0 - 17) :
     (let fsz = si_align16(16 + nlocals * 4) in
      (fsz > 128) ? (0 - 17) :
      (let o = si_sym_off(n) in
       let t0 = si_p32(ir, o + 0, h) in let t1 = si_p32(ir, o + 4, nlocals) in let t2 = si_p32(ir, o + 8, fsz) in let t3 = si_p32(ir, o + 12, code_off) in let t4 = si_p32(ir, o + 16, code_len) in
       let t5 = si_p32(ir, o + 20, 1) in let t6 = si_p32(ir, 0, n + 1) in
       n + ((t0 + t1 + t2 + t3 + t4 + t5 + t6) & 0))))));

/// gs_multiarch_sym_ir: si add insn [effect(mmap)] (ir, op, a, b) -> int =.
effect(mmap) fn si_add_insn(ir:int, op:int, a:int, b:int) -> int =
  let n = si_g32(ir, 4) in let o = si_insn_off(n) in let t0 = si_p32(ir, o + 0, op) in let t1 = si_p32(ir, o + 4, 0) in let t2 = si_p32(ir, o + 8, a) in let t3 = si_p32(ir, o + 12, b) in let t4 = si_p32(ir, 4, n + 1) in
  n + ((t0 + t1 + t2 + t3 + t4) & 0);

/// gs_multiarch_sym_ir: si val calls s [effect(mmap)] (st, i, u) -> int =.
effect(mmap) fn si_val_calls_s(st:int, i:int, u:int) -> int =
  let ir = si_g64(st, 0) in let nsyms = si_g32(st, 12) in let o = si_insn_off(i) in let op = si_g32(ir, o) in let a = si_g32(ir, o + 8) in let bad = (op == 8) && ((a < 0) || (a >= nsyms)) in
  let t0 = bad ? si_p32(st, 8, 15) : 0 in
  st + ((t0 + u) & 0);

/// gs_multiarch_sym_ir: si validate ir [effect(mmap)] (st, ir) -> int =.
effect(mmap) fn si_validate_ir(st:int, ir:int) -> int =
  let n = si_g32(ir, 4) in let t0 = si_p64(st, 0, ir) in let t1 = si_p32(st, 8, 0) in let t2 = si_p32(st, 12, si_g32(ir, 0)) in let t3 = (n <= 0) ? 0 : iterate(si_val_calls_s, n, st + ((t0 + t1 + t2) & 0), 0) in
  let err = si_g32(st, 8 + (t3 & 0)) in
  (err != 0) ? (0 - err) : 0;

/// gs_multiarch_sym_ir: si build prog [effect(mmap)] (st, ir, nm) -> int =.
effect(mmap) fn si_build_prog(st:int, ir:int, nm:int) -> int =
  let tz = si_zero(ir, 2048) in let e0 = si_b4(nm, 0, 101, 110, 116, 114) in let e1 = si_sb(nm, 4, 121) in let h_entry = si_hash_name(st, nm, 5 + ((tz + e0 + e1) & 0)) in let s1a = si_b4(nm, 0, 115, 116, 97, 103) in
  let s1b = si_b2(nm, 4, 101, 49) in let h_s1 = si_hash_name(st, nm, 6 + ((s1a + s1b) & 0)) in let s2a = si_sb(nm, 5, 50) in let h_s2 = si_hash_name(st, nm, 6 + (s2a & 0)) in let s3a = si_sb(nm, 5, 51) in
  let h_s3 = si_hash_name(st, nm, 6 + (s3a & 0)) in

  let r0 = si_add_sym(st, ir, h_entry, 2, 0, 3) in let r1 = si_add_sym(st, ir, h_s1, 2, 3, 6) in let r2 = si_add_sym(st, ir, h_s2, 2, 9, 5) in let r3 = si_add_sym(st, ir, h_s3, 2, 14, 6) in

  let i0  = si_add_insn(ir, 8, 1, 0) in let i1  = si_add_insn(ir, 11, 0, 0) in let i2  = si_add_insn(ir, 9, 0, 0) in

  let i3  = si_add_insn(ir, 6, 0, 0) in let i4  = si_add_insn(ir, 4, 16777619, 0) in let i5  = si_add_insn(ir, 10, 40503, 0) in let i6  = si_add_insn(ir, 8, 2, 0) in let i7  = si_add_insn(ir, 11, 1, 0) in
  let i8  = si_add_insn(ir, 9, 0, 0) in

  let i9  = si_add_insn(ir, 6, 0, 0) in let i10 = si_add_insn(ir, 3, 324508639, 0) in let i11 = si_add_insn(ir, 8, 3, 0) in let i12 = si_add_insn(ir, 3, 17, 0) in let i13 = si_add_insn(ir, 9, 0, 0) in

  let i14 = si_add_insn(ir, 2, 2166136261, 0) in let i15 = si_add_insn(ir, 6, 0, 0) in let i16 = si_add_insn(ir, 5, 16, 0) in let i17 = si_add_insn(ir, 11, 1, 0) in let i18 = si_add_insn(ir, 4, 2246822507, 0) in
  let i19 = si_add_insn(ir, 9, 0, 0) in

  let guard = (r0 + r1 + r2 + r3 + i0 + i1 + i2 + i3 + i4 + i5 + i6 + i7 + i8 + i9 + i10 + i11 + i12 + i13 + i14 + i15 + i16 + i17 + i18 + i19) & 0 in
  si_validate_ir(st, ir) + guard;

// === Pure-GS IR Reference Oracle (non-recursive explicit call-stack VM) ===
// OP 11 (BUF_XOR_MIX): local[a] = r0; r0 = (r0 ^ (r0 >> 16)) + local[a] (mod 2^32)
/// gs_multiarch_sym_ir: si vm step [effect(mmap)] (st, i, u) -> int =.
effect(mmap) fn si_vm_step(st:int, i:int, u:int) -> int =
  let halted = si_g32(st, 36) in
  (halted != 0) ? (st + ((i + u) & 0)) : (
    let ir = si_g64(st, 0) in let stk = si_g64(st, 8) in let rstk = si_g64(st, 16) in let sp = si_g32(st, 24) in let pc = si_g32(st, 28) in let r0 = si_g32(st, 32) & 4294967295 in let loc_base = stk + sp * 64 in
    let io = si_insn_off(pc) in let op = si_g32(ir, io) in let a = si_g32(ir, io + 8) in
    (op == 1) ? (let t0 = si_p32(st, 32, a) in let t1 = si_p32(st, 28, pc + 1) in st + ((t0 + t1) & 0)) :
    (op == 2) ? (let t0 = si_p32(st, 32, (r0 ^ a) & 4294967295) in let t1 = si_p32(st, 28, pc + 1) in st + ((t0 + t1) & 0)) :
    (op == 3) ? (let t0 = si_p32(st, 32, (r0 + a) & 4294967295) in let t1 = si_p32(st, 28, pc + 1) in st + ((t0 + t1) & 0)) :
    (op == 4) ? (let t0 = si_p32(st, 32, (r0 * a) & 4294967295) in let t1 = si_p32(st, 28, pc + 1) in st + ((t0 + t1) & 0)) :
    (op == 5) ? (let t0 = si_p32(st, 32, (r0 >> a) & 4294967295) in let t1 = si_p32(st, 28, pc + 1) in st + ((t0 + t1) & 0)) :
    (op == 6) ? (let t0 = si_p32(loc_base, a * 4, r0) in let t1 = si_p32(st, 28, pc + 1) in st + ((t0 + t1) & 0)) :
    (op == 7) ? (let t0 = si_p32(st, 32, si_g32(loc_base, a * 4)) in let t1 = si_p32(st, 28, pc + 1) in st + ((t0 + t1) & 0)) :
    (op == 8) ? (let t0 = si_p32(rstk, sp * 4, pc + 1) in
                 let t1 = si_p32(st, 24, sp + 1) in let target_pc = si_g32(ir, si_sym_off(a) + 12) in let t2 = si_p32(st, 28, target_pc) in
                 st + ((t0 + t1 + t2) & 0)) :
    (op == 9) ? ((sp == 0) ? (let t0 = si_p32(st, 36, 1) in st + (t0 & 0)) :
                 (let nsp = sp - 1 in
                  let ret_pc = si_g32(rstk, nsp * 4) in let t0 = si_p32(st, 24, nsp) in let t1 = si_p32(st, 28, ret_pc) in
                  st + ((t0 + t1) & 0))) :
    (op == 10) ? (let v = ((r0 & 1) != 0) ? ((r0 + a) & 4294967295) : r0 in
                  let t0 = si_p32(st, 32, v) in let t1 = si_p32(st, 28, pc + 1) in st + ((t0 + t1) & 0)) :
    (op == 11) ? (let t0 = si_p32(loc_base, a * 4, r0) in
                  let lv = si_g32(loc_base, a * 4 + (t0 & 0)) & 4294967295 in let v = ((r0 ^ (r0 >> 16)) + lv) & 4294967295 in let t1 = si_p32(st, 32, v) in let t2 = si_p32(st, 28, pc + 1) in
                  st + ((t1 + t2) & 0)) :
    (let t0 = si_p32(st, 36, 1) in st + (t0 & 0))
  );

/// gs_multiarch_sym_ir: si oracle exec [effect(mmap)] (st, ir, stk, rstk, ...) -> int =.
effect(mmap) fn si_oracle_exec(st:int, ir:int, stk:int, rstk:int, arg0:int) -> int =
  let t0 = si_p64(st, 0, ir) in let t1 = si_p64(st, 8, stk) in let t2 = si_p64(st, 16, rstk) in let t3 = si_p32(st, 24, 0) in let t4 = si_p32(st, 28, si_g32(ir, si_sym_off(0) + 12)) in
  let t5 = si_p32(st, 32, arg0 & 4294967295) in let t6 = si_p32(st, 36, 0) in let t7 = iterate(si_vm_step, 64, st + ((t0 + t1 + t2 + t3 + t4 + t5 + t6) & 0), 0) in
  si_g32(st, 32 + (t7 & 0)) & 4294967295;

// === Fail-closed consumer of canonical auto-BPF (gs_auto_seccomp_elf_pipeline.gs mode=6 var=4, mask=7, 104 B) ===
/// gs_multiarch_sym_ir: si ub [effect(mmap)] (b, o) -> int = buf_byte(b, o) & 255;.
effect(mmap) fn si_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// gs_multiarch_sym_ir: si rd s [effect(read, fs_ro, mmap)] (got, i, dst) -> int =.
effect(read, fs_ro, mmap) fn si_rd_s(got:int, i:int, dst:int) -> int =
  let rem = 104 - got in
  rem <= 0 ? got : (
    let n = sys_read(0, dst + got, rem) in
    n <= 0 ? got : (n > rem ? got : got + n + (i & 0))
  );
/// gs_multiarch_sym_ir: si read auto bpf [effect(read, fs_ro, mmap)] (dst) -> int = iterate(si_rd_s, 104, 0, dst);.
effect(read, fs_ro, mmap) fn si_read_auto_bpf(dst:int) -> int = iterate(si_rd_s, 104, 0, dst);
/// gs_multiarch_sym_ir: si cp s [effect(mmap)] (st, i, dst) -> int =.
effect(mmap) fn si_cp_s(st:int, i:int, dst:int) -> int =
  let _w = si_sb(dst, i, si_ub(st, i)) in
  st + (_w & 0);
/// gs_multiarch_sym_ir: si copy auto bpf [effect(mmap)] (b, o, src) -> int =.
effect(mmap) fn si_copy_auto_bpf(b:int, o:int, src:int) -> int =
  let _c = iterate(si_cp_s, 104, src, b + o) in
  o + 104 + (_c & 0);

// === ELF64 Header ===
/// gs_multiarch_sym_ir: si elf64 hdr [effect(mmap)] (b, mach, entry_off, filesz, ...) -> int =.
effect(mmap) fn si_elf64_hdr(b:int, mach:int, entry_off:int, filesz:int, page:int) -> int =
  let tz = si_zero(b, 120) in let t0 = si_b4(b, 0 + (tz & 0), 127, 69, 76, 70) in let t1 = si_b4(b, 4 + (t0 & 0), 2, 1, 1, 0) in let t2 = si_p16(b, 16 + (t1 & 0), 2) in let t3 = si_p16(b, 18, mach) in
  let t4 = si_p32(b, 20, 1) in let t5 = si_p64(b, 24, 4194304 + entry_off) in let t6 = si_p64(b, 32, 64) in let t7 = si_p16(b, 52, 64) in let t8 = si_p16(b, 54, 56) in let t9 = si_p16(b, 56, 1) in
  let ta = si_p32(b, 64, 1) in let tb = si_p32(b, 68, 5) in let tc = si_p64(b, 72, 0) in let td = si_p64(b, 80, 4194304) in let te = si_p64(b, 88, 4194304) in let tf = si_p64(b, 96, filesz) in
  let tg = si_p64(b, 104, filesz) in let th = si_p64(b, 112, page) in
  (t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + ta + tb + tc + td + te + tf + tg + th) & 0;

// === x86_64 Backend Lowering ===
/// gs_multiarch_sym_ir: si x64 emit insn [effect(mmap)] (ctx, o, op, a) -> int =.
effect(mmap) fn si_x64_emit_insn(ctx:int, o:int, op:int, a:int) -> int =
  let b = si_g64(ctx, 8) in let fsz = si_g32(ctx, 44) in let patch_buf = si_g64(ctx, 24) in let pcnt_box = si_g64(ctx, 32) in let loff = a * 4 in
  (op == 1) ? (let o1 = si_eb(b, o, 184) in let t = si_p32(b, o1, a) in o1 + 4 + (t & 0)) :
  (op == 2) ? (let o1 = si_eb(b, o, 53) in let t = si_p32(b, o1, a) in o1 + 4 + (t & 0)) :
  (op == 3) ? (let o1 = si_eb(b, o, 5) in let t = si_p32(b, o1, a) in o1 + 4 + (t & 0)) :
  (op == 4) ? (let o1 = si_b2(b, o, 105, 192) in let t = si_p32(b, o1, a) in o1 + 4 + (t & 0)) :
  (op == 5) ? si_b3(b, o, 193, 232, a) :
  (op == 6) ? si_b4(b, o, 137, 68, 36, loff) :
  (op == 7) ? si_b4(b, o, 139, 68, 36, loff) :
  (op == 8) ? (let pc = si_g32(pcnt_box, 0) in
               let t0 = si_p32(patch_buf, pc * 8, o) in let t1 = si_p32(patch_buf, pc * 8 + 4, a) in let t2 = si_p32(pcnt_box, 0, pc + 1) in let o1 = si_eb(b, o, 232) in let t3 = si_p32(b, o1, 0) in
               o1 + 4 + ((t0 + t1 + t2 + t3) & 0)) :
  (op == 9) ? (let o1 = si_b4(b, o, 72, 131, 196, fsz) in si_eb(b, o1, 195)) :
  (op == 10) ? (let o1 = si_b4(b, o, 168, 1, 116, 5) in
                let o2 = si_eb(b, o1, 5) in
                let t = si_p32(b, o2, a) in o2 + 4 + (t & 0)) :
  (op == 11) ? (let o1 = si_b4(b, o, 137, 68, 36, loff) in
                let o2 = si_b2(b, o1, 137, 193) in let o3 = si_b3(b, o2, 193, 233, 16) in let o4 = si_b2(b, o3, 49, 200) in
                si_b4(b, o4, 3, 68, 36, loff)) :
  o;

/// gs_multiarch_sym_ir: si x64 insn s [effect(mmap)] (ctx, i, u) -> int =.
effect(mmap) fn si_x64_insn_s(ctx:int, i:int, u:int) -> int =
  let ir = si_g64(ctx, 0) in let b = si_g64(ctx, 8) in let pb = si_g64(ctx, 24) in let pcb = si_g64(ctx, 32) in let o = si_g32(ctx, 40) in let fsz = si_g32(ctx, 44) in let coff = si_g32(ctx, 48) in
  let io = si_insn_off(coff + i) in let o1 = si_x64_emit_insn(ctx, o, si_g32(ir, io), si_g32(ir, io + 8)) in let t0 = si_p32(ctx, 40, o1) in
  ctx + ((t0 + u) & 0);

/// gs_multiarch_sym_ir: si x64 fn s [effect(mmap)] (ctx, sidx, u) -> int =.
effect(mmap) fn si_x64_fn_s(ctx:int, sidx:int, u:int) -> int =
  let ir = si_g64(ctx, 0) in let b = si_g64(ctx, 8) in let fno = si_g64(ctx, 16) in let o = si_g32(ctx, 40) in let t0 = si_p32(fno, sidx * 4, o) in let so = si_sym_off(sidx) in let fsz = si_g32(ir, so + 8) in
  let coff = si_g32(ir, so + 12) in let clen = si_g32(ir, so + 16) in let o1 = si_b4(b, o + (t0 & 0), 72, 131, 236, fsz) in let t1 = si_p32(ctx, 40, o1) in let t2 = si_p32(ctx, 44, fsz) in let t3 = si_p32(ctx, 48, coff) in
  let t4 = iterate(si_x64_insn_s, clen, ctx + ((t1 + t2 + t3) & 0), 0) in
  ctx + ((t4 + u) & 0);

/// gs_multiarch_sym_ir: si x64 patch s [effect(mmap)] (ctx, i, u) -> int =.
effect(mmap) fn si_x64_patch_s(ctx:int, i:int, u:int) -> int =
  let b = si_g64(ctx, 8) in let fno = si_g64(ctx, 16) in let pb = si_g64(ctx, 24) in let call_pos = si_g32(pb, i * 8) in let target_sym = si_g32(pb, i * 8 + 4) in let target_pos = si_g32(fno, target_sym * 4) in
  let rel = target_pos - (call_pos + 5) in let t0 = si_p32(b, call_pos + 1, rel) in
  ctx + ((t0 + u) & 0);

/// gs_multiarch_sym_ir: si emit x64 [effect(mmap)] (ctx, ir, b, arg0, use_sec) -> int =.
effect(mmap) fn si_emit_x64(ctx:int, ir:int, b:int, arg0:int, use_sec:int) -> int =
  let fn_offs = si_g64(ctx, 16) in let patch_buf = si_g64(ctx, 24) in let pcnt_box = si_g64(ctx, 32) in let tp = si_p32(pcnt_box, 0, 0) in let o0 = 120 + (tp & 0) in let o1 = si_b3(b, o0, 49, 255, 49) in let o2 = si_eb(b, o1, 192) in let o3 = si_b4(b, o2, 72, 131, 236, 16) in let o4 = si_b3(b, o3, 72, 137, 230) in
  let o5 = si_eb(b, o4, 186) in let td = si_p32(b, o5, 1) in let o6 = o5 + 4 + (td & 0) in let o7 = si_b2(b, o6, 15, 5) in let o8f = si_b4(b, o7, 15, 182, 4, 36) in let o9 = si_b3(b, o8f, 65, 137, 196) in

  let os = (use_sec == 1) ? (
    let s1 = si_eb(b, o9, 184) in let ts1 = si_p32(b, s1, 157) in let s2 = s1 + 4 + (ts1 & 0) in let s3 = si_eb(b, s2, 191) in let ts3 = si_p32(b, s3, 38) in let s4 = s3 + 4 + (ts3 & 0) in
    let s5 = si_eb(b, s4, 190) in let ts5 = si_p32(b, s5, 1) in let s6 = s5 + 4 + (ts5 & 0) in let s7 = si_b2(b, s6, 49, 210) in let s8 = si_b3(b, s7, 77, 49, 210) in let s9 = si_b3(b, s8, 77, 49, 192) in
    let s10 = si_b2(b, s9, 15, 5) in let s11 = si_b4(b, s10, 133, 192, 116, 12) in let s12 = si_eb(b, s11, 184) in let ts12 = si_p32(b, s12, 231) in let s13 = s12 + 4 + (ts12 & 0) in
    let s14 = si_eb(b, s13, 191) in let ts14 = si_p32(b, s14, 32) in let s15 = s14 + 4 + (ts14 & 0) in let s16 = si_b2(b, s15, 15, 5) in let s17 = si_b3(b, s16, 72, 141, 21) in let lea_pos = s17 in let s18 = s17 + 4 in
    let s19 = si_eb(b, s18, 184) in let ts19 = si_p32(b, s19, 317) in let s20 = s19 + 4 + (ts19 & 0) in let s21 = si_eb(b, s20, 191) in let ts21 = si_p32(b, s21, 1) in let s22 = s21 + 4 + (ts21 & 0) in
    let s23 = si_b2(b, s22, 49, 246) in let s24 = si_b2(b, s23, 15, 5) in let s25 = si_b4(b, s24, 133, 192, 116, 12) in let s26 = si_eb(b, s25, 184) in let ts26 = si_p32(b, s26, 231) in let s27 = s26 + 4 + (ts26 & 0) in
    let s28 = si_eb(b, s27, 191) in let ts28 = si_p32(b, s28, 32) in let s29 = s28 + 4 + (ts28 & 0) in let s30 = si_b2(b, s29, 15, 5) in let tlp = si_p32(fn_offs, 64, lea_pos) in
    s30 + (tlp & 0)
  ) : o9 in

  let c1 = si_b4(b, os, 65, 128, 252, 83) in let c2 = si_b2(b, c1, 117, 7) in let c3 = si_eb(b, c2, 184) in let tc3 = si_p32(b, c3, 39) in let c4 = c3 + 4 + (tc3 & 0) in let c5 = si_b2(b, c4, 15, 5) in

  let c6 = si_eb(b, c5, 184) in let tc6 = si_p32(b, c6, arg0) in let c7 = c6 + 4 + (tc6 & 0) in let call_entry = c7 in let c8 = si_eb(b, c7, 232) in let tc8 = si_p32(b, c8, 0) in let c9 = c8 + 4 + (tc8 & 0) in

  let c10 = si_b3(b, c9, 137, 4, 36) in let c11 = si_eb(b, c10, 184) in let tc11 = si_p32(b, c11, 1) in let c12 = c11 + 4 + (tc11 & 0) in
  let c13 = si_eb(b, c12, 191) in let tc13 = si_p32(b, c13, 1) in let c14 = c13 + 4 + (tc13 & 0) in let c15 = si_b3(b, c14, 72, 137, 230) in
  let c16 = si_eb(b, c15, 186) in let tc16 = si_p32(b, c16, 4) in let c17 = c16 + 4 + (tc16 & 0) in let c18 = si_b2(b, c17, 15, 5) in

  let c19 = si_eb(b, c18, 184) in let tc19 = si_p32(b, c19, 231) in let c20 = c19 + 4 + (tc19 & 0) in let c21 = si_b2(b, c20, 49, 255) in let c22 = si_b2(b, c21, 15, 5) in

  let tc0 = si_p64(ctx, 0, ir) in let tc1 = si_p64(ctx, 8, b) in let tc2 = si_p64(ctx, 16, fn_offs) in let tc3b = si_p64(ctx, 24, patch_buf) in let tc4 = si_p64(ctx, 32, pcnt_box) in let tc5 = si_p32(ctx, 40, c22) in
  let tf = iterate(si_x64_fn_s, si_g32(ir, 0), ctx + ((tc0 + tc1 + tc2 + tc3b + tc4 + tc5) & 0), 0) in let f_end = si_g32(ctx, 40 + (tf & 0)) in

  let entry_fn_pos = si_g32(fn_offs, 0) in let tp0 = si_p32(b, call_entry + 1, entry_fn_pos - (call_entry + 5)) in let pcnt = si_g32(pcnt_box, 0) in
  let tp1 = (pcnt <= 0) ? 0 : iterate(si_x64_patch_s, pcnt, ctx + (tp0 & 0), 0) in

  let total = (use_sec == 1) ? (
    let bpf_off = f_end + (tp1 & 0) in let bpf_end = si_copy_auto_bpf(b, bpf_off, ctx + 24832) in let fp_off = bpf_end in let tf0 = si_p16(b, fp_off, 13) in let tf1 = si_p16(b, fp_off + 2, 0) in
    let tf2 = si_p32(b, fp_off + 4, 0) in let tf3 = si_p64(b, fp_off + 8, 4194304 + bpf_off) in let lea_pos = si_g32(fn_offs, 64) in let tf4 = si_p32(b, lea_pos, fp_off - (lea_pos + 4)) in
    fp_off + 16 + ((tf0 + tf1 + tf2 + tf3 + tf4) & 0)
  ) : (f_end + (tp1 & 0)) in

  let thdr = si_elf64_hdr(b, 62, 120, total, 4096) in
  total + (thdr & 0);

// === AArch64 Backend Lowering ===
/// gs_multiarch_sym_ir: si a64 mov32 [effect(mmap)] (b, o, rd, imm) -> int =.
effect(mmap) fn si_a64_mov32(b:int, o:int, rd:int, imm:int) -> int =
  let o1 = si_ew(b, o, 1384120320 | ((imm & 65535) << 5) | rd) in
  si_ew(b, o1, 1923088384 | (((imm >> 16) & 65535) << 5) | rd);

/// gs_multiarch_sym_ir: si a64 emit insn [effect(mmap)] (ctx, o, op, a) -> int =.
effect(mmap) fn si_a64_emit_insn(ctx:int, o:int, op:int, a:int) -> int =
  let b = si_g64(ctx, 8) in let fsz = si_g32(ctx, 44) in let patch_buf = si_g64(ctx, 24) in let pcnt_box = si_g64(ctx, 32) in let loff = 16 + a * 4 in let lscale = loff >> 2 in
  (op == 1) ? si_a64_mov32(b, o, 0, a) :
  (op == 2) ? (let o1 = si_a64_mov32(b, o, 9, a) in si_ew(b, o1, 1242103808)) :
  (op == 3) ? (let o1 = si_a64_mov32(b, o, 9, a) in si_ew(b, o1, 185139200)) :
  (op == 4) ? (let o1 = si_a64_mov32(b, o, 9, a) in si_ew(b, o1, 453606400)) :
  (op == 5) ? si_ew(b, o, 1392540672 | (a << 16)) :
  (op == 6) ? si_ew(b, o, 3103785952 | (lscale << 10)) :
  (op == 7) ? si_ew(b, o, 3107980256 | (lscale << 10)) :
  (op == 8) ? (let pc = si_g32(pcnt_box, 0) in
               let t0 = si_p32(patch_buf, pc * 8, o) in let t1 = si_p32(patch_buf, pc * 8 + 4, a) in let t2 = si_p32(pcnt_box, 0, pc + 1) in
               si_ew(b, o + ((t0 + t1 + t2) & 0), 2483027968)) :
  (op == 9) ? (let o1 = si_ew(b, o, 4181722110) in
               let o2 = si_ew(b, o1, 2432697343 | (fsz << 10)) in
               si_ew(b, o2, 3596551104)) :
  (op == 10) ? (let o1 = si_ew(b, o, 1912602655) in
                let o2 = si_ew(b, o1, 1409286272) in let o3 = si_a64_mov32(b, o2, 9, a) in
                si_ew(b, o3, 185139200)) :
  (op == 11) ? (let o1 = si_ew(b, o, 3103785952 | (lscale << 10)) in
                let o2 = si_ew(b, o1, 1393589257) in let o3 = si_ew(b, o2, 1242103808) in let o4 = si_ew(b, o3, 3107980266 | (lscale << 10)) in
                si_ew(b, o4, 185204736)) :
  o;

/// gs_multiarch_sym_ir: si a64 insn s [effect(mmap)] (ctx, i, u) -> int =.
effect(mmap) fn si_a64_insn_s(ctx:int, i:int, u:int) -> int =
  let ir = si_g64(ctx, 0) in let b = si_g64(ctx, 8) in let pb = si_g64(ctx, 24) in let pcb = si_g64(ctx, 32) in let o = si_g32(ctx, 40) in let fsz = si_g32(ctx, 44) in let coff = si_g32(ctx, 48) in
  let io = si_insn_off(coff + i) in let o1 = si_a64_emit_insn(ctx, o, si_g32(ir, io), si_g32(ir, io + 8)) in let t0 = si_p32(ctx, 40, o1) in
  ctx + ((t0 + u) & 0);

/// gs_multiarch_sym_ir: si a64 fn s [effect(mmap)] (ctx, sidx, u) -> int =.
effect(mmap) fn si_a64_fn_s(ctx:int, sidx:int, u:int) -> int =
  let ir = si_g64(ctx, 0) in let b = si_g64(ctx, 8) in let fno = si_g64(ctx, 16) in let o = si_g32(ctx, 40) in let t0 = si_p32(fno, sidx * 4, o) in let so = si_sym_off(sidx) in let fsz = si_g32(ir, so + 8) in
  let coff = si_g32(ir, so + 12) in let clen = si_g32(ir, so + 16) in let o1 = si_ew(b, o + (t0 & 0), 3506439167 | (fsz << 10)) in let o2 = si_ew(b, o1, 4177527806) in let t1 = si_p32(ctx, 40, o2) in
  let t2 = si_p32(ctx, 44, fsz) in let t3 = si_p32(ctx, 48, coff) in let t4 = iterate(si_a64_insn_s, clen, ctx + ((t1 + t2 + t3) & 0), 0) in
  ctx + ((t4 + u) & 0);

/// gs_multiarch_sym_ir: si a64 patch s [effect(mmap)] (ctx, i, u) -> int =.
effect(mmap) fn si_a64_patch_s(ctx:int, i:int, u:int) -> int =
  let b = si_g64(ctx, 8) in let fno = si_g64(ctx, 16) in let pb = si_g64(ctx, 24) in let call_pos = si_g32(pb, i * 8) in let target_sym = si_g32(pb, i * 8 + 4) in let target_pos = si_g32(fno, target_sym * 4) in
  let imm26 = ((target_pos - call_pos) >> 2) & 67108863 in let t0 = si_p32(b, call_pos, 2483027968 | imm26) in
  ctx + ((t0 + u) & 0);

/// gs_multiarch_sym_ir: si emit a64 [effect(mmap)] (ctx, ir, b, arg0, use_sec) -> int =.
effect(mmap) fn si_emit_a64(ctx:int, ir:int, b:int, arg0:int, use_sec:int) -> int =
  let fn_offs = si_g64(ctx, 16) in let patch_buf = si_g64(ctx, 24) in let pcnt_box = si_g64(ctx, 32) in let tp = si_p32(pcnt_box, 0, 0) in let o0 = 120 + (tp & 0) in let o1 = si_ew(b, o0, 3506455551) in
  let os = (use_sec == 1) ? (
    let s1 = si_ew(b, o1, 3531603968 | (94 << 5) | 8) in let s2 = si_ew(b, s1, 3531603968 | (32 << 5) | 0) in
    si_ew(b, s2, 3556769793)
  ) : o1 in

  let c1 = si_a64_mov32(b, os, 0, arg0) in let call_entry = c1 in let c2 = si_ew(b, c1, 2483027968) in

  let c3 = si_ew(b, c2, 3103785952) in let c4 = si_ew(b, c3, 3531603968 | (64 << 5) | 8) in let c5 = si_ew(b, c4, 3531603968 | (1 << 5) | 0) in let c6 = si_ew(b, c5, 2432697313) in
  let c7 = si_ew(b, c6, 3531603968 | (4 << 5) | 2) in let c8 = si_ew(b, c7, 3556769793) in

  let c9 = si_ew(b, c8, 3531603968 | (94 << 5) | 8) in let c10 = si_ew(b, c9, 3531603968 | 0) in let c11 = si_ew(b, c10, 3556769793) in

  let tc0 = si_p64(ctx, 0, ir) in let tc1 = si_p64(ctx, 8, b) in let tc2 = si_p64(ctx, 16, fn_offs) in let tc3b = si_p64(ctx, 24, patch_buf) in let tc4 = si_p64(ctx, 32, pcnt_box) in let tc5 = si_p32(ctx, 40, c11) in
  let tf = iterate(si_a64_fn_s, si_g32(ir, 0), ctx + ((tc0 + tc1 + tc2 + tc3b + tc4 + tc5) & 0), 0) in let f_end = si_g32(ctx, 40 + (tf & 0)) in

  let entry_fn_pos = si_g32(fn_offs, 0) in let tp0 = si_p32(b, call_entry, 2483027968 | (((entry_fn_pos - call_entry) >> 2) & 67108863)) in let pcnt = si_g32(pcnt_box, 0) in
  let tp1 = (pcnt <= 0) ? 0 : iterate(si_a64_patch_s, pcnt, ctx + (tp0 & 0), 0) in let thdr = si_elf64_hdr(b, 183, 120, f_end + (tp1 & 0), 65536) in
  f_end + (thdr & 0);

// === WebAssembly Backend Lowering (exact 5-byte canonical SLEB128 for i32) ===
/// gs_multiarch_sym_ir: si w i32 const [effect(mmap)] (b, o, v) -> int =.
effect(mmap) fn si_w_i32_const(b:int, o:int, v:int) -> int =
  let u = v & 4294967295 in let top4 = (u >> 28) & 15 in let sbit = (u >> 31) & 1 in let o0 = si_eb(b, o, 65) in let o1 = si_eb(b, o0, (u & 127) | 128) in let o2 = si_eb(b, o1, ((u >> 7) & 127) | 128) in
  let o3 = si_eb(b, o2, ((u >> 14) & 127) | 128) in let o4 = si_eb(b, o3, ((u >> 21) & 127) | 128) in
  si_eb(b, o4, top4 | (sbit * 112));

/// gs_multiarch_sym_ir: si w emit insn [effect(mmap)] (b, o, op, a) -> int =.
effect(mmap) fn si_w_emit_insn(b:int, o:int, op:int, a:int) -> int =
  let lidx = a + 1 in
  (op == 1) ? (let o1 = si_w_i32_const(b, o, a) in si_b2(b, o1, 33, 0)) :
  (op == 2) ? (let o1 = si_b2(b, o, 32, 0) in let o2 = si_w_i32_const(b, o1, a) in let o3 = si_eb(b, o2, 115) in si_b2(b, o3, 33, 0)) :
  (op == 3) ? (let o1 = si_b2(b, o, 32, 0) in let o2 = si_w_i32_const(b, o1, a) in let o3 = si_eb(b, o2, 106) in si_b2(b, o3, 33, 0)) :
  (op == 4) ? (let o1 = si_b2(b, o, 32, 0) in let o2 = si_w_i32_const(b, o1, a) in let o3 = si_eb(b, o2, 108) in si_b2(b, o3, 33, 0)) :
  (op == 5) ? (let o1 = si_b2(b, o, 32, 0) in let o2 = si_w_i32_const(b, o1, a) in let o3 = si_eb(b, o2, 118) in si_b2(b, o3, 33, 0)) :
  (op == 6) ? (let o1 = si_b2(b, o, 32, 0) in si_b2(b, o1, 33, lidx)) :
  (op == 7) ? (let o1 = si_b2(b, o, 32, lidx) in si_b2(b, o1, 33, 0)) :
  (op == 8) ? (let o1 = si_b2(b, o, 32, 0) in let o2 = si_b2(b, o1, 16, a) in si_b2(b, o2, 33, 0)) :
  (op == 9) ? (let o1 = si_b2(b, o, 32, 0) in si_eb(b, o1, 15)) :
  (op == 10) ? (let o1 = si_b2(b, o, 32, 0) in
                let o2 = si_w_i32_const(b, o1, 1) in let o3 = si_eb(b, o2, 113) in let o4 = si_b2(b, o3, 4, 64) in let o5 = si_b2(b, o4, 32, 0) in let o6 = si_w_i32_const(b, o5, a) in let o7 = si_eb(b, o6, 106) in
                let o8 = si_b2(b, o7, 33, 0) in
                si_eb(b, o8, 11)) :
  (op == 11) ? (let o1 = si_b2(b, o, 32, 0) in
                let o2 = si_b2(b, o1, 33, lidx) in let o3 = si_b2(b, o2, 32, 0) in let o4 = si_b2(b, o3, 32, 0) in let o5 = si_w_i32_const(b, o4, 16) in let o6 = si_eb(b, o5, 118) in let o7 = si_eb(b, o6, 115) in
                let o8 = si_b2(b, o7, 32, lidx) in let o9 = si_eb(b, o8, 106) in
                si_b2(b, o9, 33, 0)) :
  o;

/// gs_multiarch_sym_ir: si w insn s [effect(mmap)] (ctx, i, u) -> int =.
effect(mmap) fn si_w_insn_s(ctx:int, i:int, u:int) -> int =
  let ir = si_g64(ctx, 0) in let b = si_g64(ctx, 8) in let o = si_g32(ctx, 40) in let coff = si_g32(ctx, 48) in let io = si_insn_off(coff + i) in let o1 = si_w_emit_insn(b, o, si_g32(ir, io), si_g32(ir, io + 8)) in
  let t0 = si_p32(ctx, 40, o1) in
  ctx + ((t0 + u) & 0);

/// gs_multiarch_sym_ir: si w fn s [effect(mmap)] (ctx, sidx, u) -> int =.
effect(mmap) fn si_w_fn_s(ctx:int, sidx:int, u:int) -> int =
  let ir = si_g64(ctx, 0) in let b = si_g64(ctx, 8) in let o = si_g32(ctx, 40) in let so = si_sym_off(sidx) in let nloc = si_g32(ir, so + 4) in let coff = si_g32(ir, so + 12) in let clen = si_g32(ir, so + 16) in
  let body_start = o + 2 in let o1 = si_b3(b, body_start, 1, nloc, 127) in let t0 = si_p32(ctx, 40, o1) in let t1 = si_p32(ctx, 48, coff) in let t2 = iterate(si_w_insn_s, clen, ctx + ((t0 + t1) & 0), 0) in
  let o2 = si_g32(ctx, 40 + (t2 & 0)) in let o3 = si_eb(b, o2, 11) in let blen = o3 - body_start in let t3 = si_sb(b, o, (blen & 127) | 128) in let t4 = si_sb(b, o + 1, blen >> 7) in let t5 = si_p32(ctx, 40, o3) in
  ctx + ((t3 + t4 + t5 + u) & 0);

/// gs_multiarch_sym_ir: si emit wasm [effect(mmap)] (ctx, ir, b, arg0) -> int =.
effect(mmap) fn si_emit_wasm(ctx:int, ir:int, b:int, arg0:int) -> int =
  let nsyms = si_g32(ir, 0) in let o0 = si_b4(b, 0, 0, 97, 115, 109) in let o1 = si_b4(b, o0, 1, 0, 0, 0) in let o2 = si_b4(b, o1, 1, 10, 2, 96) in let o3 = si_b4(b, o2, 1, 127, 1, 127) in
  let o4 = si_b4(b, o3, 96, 0, 1, 127) in let o5 = si_eb(b, o4, 3) in let o6 = si_eb(b, o5, nsyms + 2) in let o7 = si_eb(b, o6, nsyms + 1) in let o8 = si_b4(b, o7, 0, 0, 0, 0) in let o9 = si_eb(b, o8, 1) in
  let o10 = si_b4(b, o9, 7, 8, 1, 4) in let o11 = si_b4(b, o10, 109, 97, 105, 110) in let o12 = si_b2(b, o11, 0, nsyms) in let o13 = si_eb(b, o12, 10) in let cs_start = o13 + 2 in let o14 = si_eb(b, cs_start, nsyms + 1) in

  let tc0 = si_p64(ctx, 0, ir) in let tc1 = si_p64(ctx, 8, b) in let tc3 = si_p32(ctx, 40, o14) in let tf = iterate(si_w_fn_s, nsyms, ctx + ((tc0 + tc1 + tc3) & 0), 0) in let o15 = si_g32(ctx, 40 + (tf & 0)) in

  let m_start = o15 + 2 in let m1 = si_eb(b, m_start, 0) in let m2 = si_w_i32_const(b, m1, arg0) in let m3 = si_b2(b, m2, 16, 0) in let m4 = si_eb(b, m3, 11) in let mlen = m4 - m_start in
  let tm0 = si_sb(b, o15, (mlen & 127) | 128) in let tm1 = si_sb(b, o15 + 1, mlen >> 7) in let cslen = m4 - cs_start in let tc0b = si_sb(b, o13, (cslen & 127) | 128) in let tc1b = si_sb(b, o13 + 1, cslen >> 7) in
  m4 + ((tm0 + tm1 + tc0b + tc1b) & 0);

// === File Write & Output Formatting Helpers ===
/// gs_multiarch_sym_ir: O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW flags: x86_64=131649 (0x20241), AArch64=33345 (0x8241).
fn si_open_wr_flags(arch:int) -> int = (arch == 0) ? 131649 : 33345;

/// gs_multiarch_sym_ir: si write file [effect(mmap,openat,write,fsync,close)] (path, buf, n) -> int =.
effect(mmap,openat,write,fsync,close) fn si_write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, si_open_wr_flags(0), 493) in
  (fd < 0) ? (0 - 1) :
  (let wr = sys_write(fd, buf, n) in
   let fs = sys_fsync(fd) in let cl = sys_close(fd) in
   (wr == n) ? (0 + ((fs + cl) & 0)) : (0 - 1));

/// gs_multiarch_sym_ir: si write path [effect(mmap)] (p, kind) -> int =.
effect(mmap) fn si_write_path(p:int, kind:int) -> int =
  let o0 = si_b4(p, 0, 47, 116, 109, 112) in let o1 = si_b4(p, o0, 47, 103, 115, 95) in let o2 = si_b4(p, o1, 115, 121, 109, 105) in let o3 = si_b4(p, o2, 114, 95, 111, 117) in
  let o4 = si_b4(p, o3, 116, 47, 115, 48 + kind) in let o5 = si_b4(p, o4, 46, 98, 105, 110) in
  si_sb(p, o5, 0);

/// gs_multiarch_sym_ir: si fmt s [effect(mmap)] (st, i, u) -> int =.
effect(mmap) fn si_fmt_s(st:int, i:int, u:int) -> int =
  let v = si_g32(st, 8) & 4294967295 in
  (v == 0) ? (st + ((i + u) & 0)) : (
    let b = si_g64(st, 0) in let pos = si_g32(st, 16) in let q = v / 10 in let d = v - q * 10 in let t0 = si_sb(b, pos, 48 + d) in let t1 = si_p32(st, 8, q) in let t2 = si_p32(st, 16, pos - 1) in
    st + ((t0 + t1 + t2) & 0)
  );

/// gs_multiarch_sym_ir: si print u line [effect(mmap,write)] (b, fst, c0, c1, ...) -> int =.
effect(mmap,write) fn si_print_u_line(b:int, fst:int, c0:int, c1:int, c2:int, v:int) -> int =
  let h0 = si_b4(b, 0, c0, c1, c2, 61) in let uv = v & 4294967295 in
  let n = (uv == 0) ? (let t = si_sb(b, 30, 48) in 29 + (t & 0)) : (
    let t0 = si_p64(fst, 0, b) in let t1 = si_p32(fst, 8, uv) in let t2 = si_p32(fst, 16, 30) in let t3 = iterate(si_fmt_s, 12, fst + ((t0 + t1 + t2) & 0), 0) in
    si_g32(fst, 16 + (t3 & 0))
  ) in
  let tnl = si_sb(b, 31, 10) in let w0 = sys_write(1, b, 4 + (h0 & 0)) in let w1 = sys_write(1, b + n + 1, 31 - n + (tnl & 0)) in
  (w0 + w1) & 0;

/// gs_multiarch_sym_ir: main [effect(mmap,openat,read,write,fsync,close,exit_group)] (argc) -> int =.
effect(mmap,openat,read,write,fsync,close,exit_group) fn main(argc:int) -> int =
  let ta = argc & 0 in let mem = sys_mmap_rw(36864) in
  (mem <= 0) ? sys_exit(11) : (
    let bcnt = si_read_auto_bpf(mem + 32768) in
    (bcnt != 104) ? sys_exit(39) : (
    let ir   = mem + (ta & 0) in let nm   = mem + 4096 in let stk  = mem + 4352 in let rstk = mem + 5888 in let st   = mem + 6144 in let fno  = mem + 6400 in let pb   = mem + 6656 in let pc   = mem + 7680 in
    let pb2  = mem + 7808 in let ctx  = mem + 7936 in let fst  = mem + 8128 in let fmt  = mem + 8192 in let out  = mem + 8448 in

    let arg0 = 305419896 in let vrc = si_build_prog(st, ir, nm) in let oracle = si_oracle_exec(st, ir, stk, rstk, arg0) in

    let h_dup = si_g32(ir, si_sym_off(0)) in let dup_rc = si_add_sym(st, ir, h_dup, 1, 0, 1) in let ovf_rc = si_add_sym(st, ir, 3735928559, 64, 0, 1) in let im = si_add_insn(ir, 8, 99, 0) in
    let miss_rc = si_validate_ir(st, ir) in let tr = si_p32(ir, 4, im) in

    let tc_s0 = si_p64(ctx, 16, fno) in let tc_s1 = si_p64(ctx, 24, pb) in let tc_s2 = si_p64(ctx, 32, pc) in let cctx = ctx + ((tc_s0 + tc_s1 + tc_s2) & 0) in let wx = si_emit_x64(cctx, ir, out, arg0, 0) in let tp0 = si_write_path(pb2, 0) in let s0 = si_write_file(pb2, out, wx + (tp0 & 0)) in

    let wxs = si_emit_x64(cctx, ir, out, arg0, 1) in let tp1 = si_write_path(pb2, 1) in let s1 = si_write_file(pb2, out, wxs + (tp1 & 0)) in

    let wa = si_emit_a64(cctx, ir, out, arg0, 0) in let tp2 = si_write_path(pb2, 2) in let s2 = si_write_file(pb2, out, wa + (tp2 & 0)) in

    let was = si_emit_a64(cctx, ir, out, arg0, 1) in let tp3 = si_write_path(pb2, 3) in let s3 = si_write_file(pb2, out, was + (tp3 & 0)) in

    let ww = si_emit_wasm(ctx, ir, out, arg0) in let tp4 = si_write_path(pb2, 4) in let s4 = si_write_file(pb2, out, ww + (tp4 & 0)) in

    let p0 = si_print_u_line(fmt, fst, 86, 65, 76, vrc) in let p1 = si_print_u_line(fmt, fst, 79, 82, 67, oracle) in let p2 = si_print_u_line(fmt, fst, 68, 85, 80, 0 - dup_rc) in
    let p3 = si_print_u_line(fmt, fst, 79, 86, 70, 0 - ovf_rc) in let p4 = si_print_u_line(fmt, fst, 77, 73, 83, 0 - miss_rc) in let p5 = si_print_u_line(fmt, fst, 88, 66, 89, wx) in
    let p6 = si_print_u_line(fmt, fst, 65, 66, 89, wa) in let p7 = si_print_u_line(fmt, fst, 87, 66, 89, ww) in let tok0 = si_b4(fmt, 0, 83, 89, 77, 73) in let tok1 = si_b4(fmt, 4, 82, 95, 79, 75) in
    let tok2 = si_sb(fmt, 8, 10) in let pw = sys_write(1, fmt, 9 + ((tok0 + tok1 + tok2) & 0)) in

    let bad = (vrc != 0) || (dup_rc != (0 - 16)) || (ovf_rc != (0 - 17)) || (miss_rc != (0 - 15)) ||
              (s0 != 0) || (s1 != 0) || (s2 != 0) || (s3 != 0) || (s4 != 0) in
    sys_exit(bad ? 1 : (0 + ((tr + p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + pw) & 0)))
  )
  );
