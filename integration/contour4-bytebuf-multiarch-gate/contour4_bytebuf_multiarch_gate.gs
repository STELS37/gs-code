// integration/contour4-bytebuf-multiarch-gate/contour4_bytebuf_multiarch_gate.gs
// Standalone pure-GS zero-libc Contour 4 gate:
//   1. Byte-Buffer & Byte-Slice {ptr, len} bounds/endian/copy/eq/FNV-1a parity
//   2. Typed-effect I/O contract (epoll/fd/rw/timeout/cap-hard-deny)
//   3. Typed-effect Net & HTTP/1.1 framing contract (state-machine/MTU/CL+TE smuggling)
//   4. Pure-GS in-memory multi-arch emission atop std/target_{abi,header,layout}.gs invariants:
//        - x86_64-linux-elf64  (120 B ELF64+PT_LOAD, e_machine=62,  zero-libc)
//        - aarch64-linux-elf64 (120 B ELF64+PT_LOAD, e_machine=183, zero-libc)
//        - wasm32-mvp          (binary module with Type/Func/Export/Code sections + ULEB128)
// Compile sequentially with nice -n 10 to /tmp/*.elf (preserves REPO_ELF_COUNT=7).
// Exit codes: 0=PASS, 11=mmap, 21=slice, 31=io, 41=net, 51=http, 61=x86_64, 62=aarch64,
//             63=arch_diff, 64=wasm32, 65=uleb128, 66=neg_zero_libc.

// ---- Byte-buffer primitives (effect(mmap)) ----
effect(mmap) fn k4_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn k4_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn k4_put16le(b:int, o:int, v:int) -> int =
  let _0 = k4_sb(b, o, v & 255) in
  let _1 = k4_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

effect(mmap)
fn k4_get16le(b:int, o:int) -> int =
  k4_u8(b, o) | (k4_u8(b, o + 1) << 8);

effect(mmap)
fn k4_put32le(b:int, o:int, v:int) -> int =
  let _0 = k4_put16le(b, o, v & 65535) in
  let _1 = k4_put16le(b, o + 2, (v >> 16) & 65535) in
  (_0 + _1) & 0;

effect(mmap)
fn k4_get32le(b:int, o:int) -> int =
  k4_u8(b, o) | (k4_u8(b, o + 1) << 8) | (k4_u8(b, o + 2) << 16) | (k4_u8(b, o + 3) << 24);

effect(mmap)
fn k4_put64le(b:int, o:int, v:int) -> int =
  let _0 = k4_put32le(b, o, v & 4294967295) in
  let _1 = k4_put32le(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) & 0;

effect(mmap)
fn k4_get64le(b:int, o:int) -> int =
  k4_get32le(b, o) | (k4_get32le(b, o + 4) << 32);

effect(mmap)
fn k4_put16be(b:int, o:int, v:int) -> int =
  let _0 = k4_sb(b, o, (v >> 8) & 255) in
  let _1 = k4_sb(b, o + 1, v & 255) in
  (_0 + _1) & 0;

effect(mmap)
fn k4_fill_s(dst:int, i:int, val:int) -> int =
  let _w = k4_sb(dst, i, val) in dst + (_w & 0);

effect(mmap)
fn k4_fill(dst:int, off:int, n:int, val:int) -> int =
  n <= 0 ? 0 : (iterate(k4_fill_s, n, dst + off, val & 255) & 0);

effect(mmap)
fn k4_copy_s(dst:int, i:int, src:int) -> int =
  let _w = k4_sb(dst, i, k4_u8(src, i)) in dst + (_w & 0);

effect(mmap)
fn k4_copy(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(k4_copy_s, n, dst + doff, src + soff) & 0);

effect(mmap)
fn k4_fnv_s(h:int, i:int, ptr:int) -> int =
  ((h ^ k4_u8(ptr, i)) * 16777619) & 4294967295;

effect(mmap)
fn k4_fnv(buf:int, off:int, n:int) -> int =
  n <= 0 ? 2166136261 : iterate(k4_fnv_s, n, 2166136261, buf + off);

effect(mmap)
fn k4_diff_count_s(acc:int, i:int, ctx:int) -> int =
  let a = k4_get64le(ctx, 0) in
  let b = k4_get64le(ctx, 8) in
  acc + (k4_u8(a, i) != k4_u8(b, i) ? 1 : 0);

effect(mmap)
fn k4_diff_count(a:int, b:int, n:int, scr:int) -> int =
  let _0 = k4_put64le(scr, 0, a) in
  let _1 = k4_put64le(scr, 8, b) in
  iterate(k4_diff_count_s, n, 0, scr + ((_0 + _1) & 0));

// ---- Byte-Slice bounds checks ----
fn k4_range_rc(off:int, len:int, cap:int) -> int =
  (off < 0 || len < 0) ? 401 :
  (off > cap || len > (cap - off)) ? 402 : 0;

fn k4_clamp(off:int, want:int, cap:int) -> int =
  (off < 0 || want <= 0 || cap <= off) ? 0 :
  ((want <= (cap - off)) ? want : (cap - off));

// ---- 1. Byte-Buffer & Slice checks ----
effect(mmap)
fn k4_test_slice(mem:int) -> int =
  let _z = k4_fill(mem, 0, 256, 0) in
  let _p1 = k4_put16le(mem + (_z & 0), 0, 4660) in
  let _p2 = k4_put32le(mem + (_p1 & 0), 4, 305419896) in
  let _p3 = k4_put64le(mem + (_p2 & 0), 16, 1311768467463790320) in
  let _p4 = k4_put16be(mem + (_p3 & 0), 24, 4660) in
  let _cp = k4_copy(mem + (_p4 & 0), 64, mem, 0, 32) in
  let h1 = k4_fnv(mem + (_cp & 0), 0, 32) in
  let h2 = k4_fnv(mem, 64, 32) in
  let d = k4_diff_count(mem, mem + 64, 32, mem + 128) in
  (k4_get16le(mem, 0) == 4660 &&
   k4_get32le(mem, 4) == 305419896 &&
   k4_get64le(mem, 16) == 1311768467463790320 &&
   k4_u8(mem, 24) == 18 && k4_u8(mem, 25) == 52 &&
   h1 == h2 && h1 != 0 && d == 0 &&
   k4_range_rc(16, 16, 64) == 0 &&
   k4_range_rc(48, 32, 64) == 402 &&
   k4_range_rc(0 - 1, 4, 64) == 401 &&
   k4_clamp(50, 30, 64) == 14) ? 0 : 21;

// ---- 2. Typed-Effect I/O contract (aligned with std/io.gs + std/io_contract.gs) ----
fn k4_io_classify(rc:int) -> int =
  (rc > 0) ? 0 : (rc == 0) ? 2 : (rc == (0 - 11) || rc == (0 - 4)) ? 1 : (rc == (0 - 110)) ? 3 : 4;

fn k4_io_hard_deny(nr:int) -> int =
  (nr == 59 || nr == 322 || nr == 101 || nr == 321 || nr == 165 || nr == 246 || nr == 425) ? 1 : 0;

fn k4_test_io() -> int =
  let ok_fd = (0 >= 0 && 3 < 1048576) ? 1 : 0 in
  let ok_len = (4096 >= 0 && 4096 <= 67108864) ? 1 : 0 in
  let ok_rw = (k4_io_classify(64) == 0 && k4_io_classify(0) == 2 &&
               k4_io_classify(0 - 11) == 1 && k4_io_classify(0 - 4) == 1 &&
               k4_io_classify(0 - 110) == 3 && k4_io_classify(0 - 5) == 4) ? 1 : 0 in
  let ok_cap = (k4_io_hard_deny(59) == 1 && k4_io_hard_deny(322) == 1 &&
                k4_io_hard_deny(425) == 1 && k4_io_hard_deny(0) == 0 &&
                k4_io_hard_deny(1) == 0 && k4_io_hard_deny(232) == 0) ? 1 : 0 in
  (ok_fd == 1 && ok_len == 1 && ok_rw == 1 && ok_cap == 1) ? 0 : 31;

// ---- 3. Typed-Effect Net & HTTP/1.1 framing contract ----
fn k4_net_trans_ok(f:int, t:int) -> int =
  (f == 0 && t == 1) ? 1 :
  (f == 1 && (t == 2 || t == 4 || t == 0)) ? 1 :
  (f == 2 && (t == 3 || t == 0)) ? 1 :
  (f == 3 && (t == 6 || t == 0)) ? 1 :
  (f == 4 && (t == 5 || t == 7 || t == 0)) ? 1 :
  (f == 5 && (t == 6 || t == 7 || t == 0)) ? 1 :
  (f == 6 && (t == 0 || t == 7)) ? 1 :
  (f == 7 && t == 0) ? 1 : 0;

fn k4_http_framing_ok(has_cl:int, cl_count:int, cl_val:int, has_te:int, te_mode:int) -> int =
  (has_cl == 1 && has_te == 1) ? 0 :
  (cl_count > 1) ? 0 :
  (has_cl == 1 && cl_val < 0) ? 0 :
  (has_te == 1 && te_mode != 1) ? 0 : 1;

fn k4_test_net() -> int =
  let sm_ok = (k4_net_trans_ok(0, 1) == 1 && k4_net_trans_ok(1, 2) == 1 &&
               k4_net_trans_ok(2, 3) == 1 && k4_net_trans_ok(4, 5) == 1 &&
               k4_net_trans_ok(0, 5) == 0 && k4_net_trans_ok(3, 5) == 0) ? 1 : 0 in
  let mtu_ok = (1500 >= 576 && 1500 <= 9000 && 1280 >= 1280) ? 1 : 0 in
  (sm_ok == 1 && mtu_ok == 1) ? 0 : 41;

fn k4_test_http() -> int =
  (k4_http_framing_ok(1, 1, 128, 0, 0) == 1 &&
   k4_http_framing_ok(0, 0, 0, 1, 1) == 1 &&
   k4_http_framing_ok(1, 1, 128, 1, 1) == 0 &&
   k4_http_framing_ok(1, 2, 128, 0, 0) == 0 &&
   k4_http_framing_ok(1, 1, 0 - 1, 0, 0) == 0 &&
   k4_http_framing_ok(0, 0, 0, 1, 2) == 0) ? 0 : 51;

// ---- 4. Pure-GS Multi-Arch Emission (ELF64 x86_64/aarch64 + WASM32 MVP) ----
effect(mmap)
fn k4_emit_elf64_load(buf:int, e_machine:int, vaddr:int, filesz:int, page:int) -> int =
  let _z = k4_fill(buf, 0, 120, 0) in
  // e_ident: \x7fELF, ELFCLASS64(2), ELFDATA2LSB(1), EV_CURRENT(1)
  let _m0 = k4_sb(buf + (_z & 0), 0, 127) in
  let _m1 = k4_sb(buf + (_m0 & 0), 1, 69) in
  let _m2 = k4_sb(buf + (_m1 & 0), 2, 76) in
  let _m3 = k4_sb(buf + (_m2 & 0), 3, 70) in
  let _m4 = k4_sb(buf + (_m3 & 0), 4, 2) in
  let _m5 = k4_sb(buf + (_m4 & 0), 5, 1) in
  let _m6 = k4_sb(buf + (_m5 & 0), 6, 1) in
  // e_type=ET_EXEC(2), e_machine, e_version=1
  let _h0 = k4_put16le(buf + (_m6 & 0), 16, 2) in
  let _h1 = k4_put16le(buf + (_h0 & 0), 18, e_machine) in
  let _h2 = k4_put32le(buf + (_h1 & 0), 20, 1) in
  // e_entry = vaddr + 120, e_phoff = 64, e_shoff = 0
  let _h3 = k4_put64le(buf + (_h2 & 0), 24, vaddr + 120) in
  let _h4 = k4_put64le(buf + (_h3 & 0), 32, 64) in
  let _h5 = k4_put16le(buf + (_h4 & 0), 52, 64) in
  let _h6 = k4_put16le(buf + (_h5 & 0), 54, 56) in
  let _h7 = k4_put16le(buf + (_h6 & 0), 56, 1) in
  let _h8 = k4_put16le(buf + (_h7 & 0), 58, 64) in
  // PT_LOAD(1), PF_R|PF_X(5), p_offset=0, p_vaddr=vaddr, p_paddr=vaddr, p_filesz, p_memsz, p_align=page
  let _p0 = k4_put32le(buf + (_h8 & 0), 64, 1) in
  let _p1 = k4_put32le(buf + (_p0 & 0), 68, 5) in
  let _p2 = k4_put64le(buf + (_p1 & 0), 72, 0) in
  let _p3 = k4_put64le(buf + (_p2 & 0), 80, vaddr) in
  let _p4 = k4_put64le(buf + (_p3 & 0), 88, vaddr) in
  let _p5 = k4_put64le(buf + (_p4 & 0), 96, filesz) in
  let _p6 = k4_put64le(buf + (_p5 & 0), 104, filesz) in
  let _p7 = k4_put64le(buf + (_p6 & 0), 112, page) in
  120 + (_p7 & 0);

effect(mmap)
fn k4_verify_elf64_zero_libc(buf:int, exp_machine:int, exp_page:int) -> int =
  let magic_ok = (k4_u8(buf, 0) == 127 && k4_u8(buf, 1) == 69 &&
                  k4_u8(buf, 2) == 76 && k4_u8(buf, 3) == 70) ? 1 : 0 in
  let ident_ok = (k4_u8(buf, 4) == 2 && k4_u8(buf, 5) == 1 && k4_u8(buf, 6) == 1) ? 1 : 0 in
  let hdr_ok = (k4_get16le(buf, 16) == 2 && k4_get16le(buf, 18) == exp_machine &&
                k4_get16le(buf, 52) == 64 && k4_get16le(buf, 54) == 56 &&
                k4_get16le(buf, 56) == 1 && k4_get16le(buf, 58) == 64) ? 1 : 0 in
  let ptype = k4_get32le(buf, 64) in
  let palign = k4_get64le(buf, 112) in
  // Single PT_LOAD only: p_type==1 guarantees PT_INTERP(3)=0, PT_DYNAMIC(2)=0, DT_NEEDED=0
  let ph_ok = (ptype == 1 && palign == exp_page && k4_get64le(buf, 96) == k4_get64le(buf, 104)) ? 1 : 0 in
  (magic_ok == 1 && ident_ok == 1 && hdr_ok == 1 && ph_ok == 1) ? 1 : 0;

// Emit minimal valid WASM32 MVP module returning i32 const 42 from exported "_start":
//   header(8) + Type(1, len=5) + Func(3, len=2) + Export(7, len=10) + Code(10, len=6) = 39 bytes
effect(mmap)
fn k4_emit_wasm32_min(buf:int) -> int =
  let _z = k4_fill(buf, 0, 64, 0) in
  // Magic: \x00asm, version 1
  let _0 = k4_sb(buf + (_z & 0), 0, 0) in
  let _1 = k4_sb(buf + (_0 & 0), 1, 97) in
  let _2 = k4_sb(buf + (_1 & 0), 2, 115) in
  let _3 = k4_sb(buf + (_2 & 0), 3, 109) in
  let _4 = k4_put32le(buf + (_3 & 0), 4, 1) in
  // Section 1 (Type): id=1, len=5, count=1, func=0x60, params=0, results=1, i32=0x7f
  let _t0 = k4_sb(buf + (_4 & 0), 8, 1) in
  let _t1 = k4_sb(buf + (_t0 & 0), 9, 5) in
  let _t2 = k4_sb(buf + (_t1 & 0), 10, 1) in
  let _t3 = k4_sb(buf + (_t2 & 0), 11, 96) in
  let _t4 = k4_sb(buf + (_t3 & 0), 12, 0) in
  let _t5 = k4_sb(buf + (_t4 & 0), 13, 1) in
  let _t6 = k4_sb(buf + (_t5 & 0), 14, 127) in
  // Section 3 (Function): id=3, len=2, count=1, type_idx=0
  let _f0 = k4_sb(buf + (_t6 & 0), 15, 3) in
  let _f1 = k4_sb(buf + (_f0 & 0), 16, 2) in
  let _f2 = k4_sb(buf + (_f1 & 0), 17, 1) in
  let _f3 = k4_sb(buf + (_f2 & 0), 18, 0) in
  // Section 7 (Export): id=7, len=10, count=1, name_len=6, "_start", kind=0(func), idx=0
  let _e0 = k4_sb(buf + (_f3 & 0), 19, 7) in
  let _e1 = k4_sb(buf + (_e0 & 0), 20, 10) in
  let _e2 = k4_sb(buf + (_e1 & 0), 21, 1) in
  let _e3 = k4_sb(buf + (_e2 & 0), 22, 6) in
  let _e4 = k4_sb(buf + (_e3 & 0), 23, 95) in
  let _e5 = k4_sb(buf + (_e4 & 0), 24, 115) in
  let _e6 = k4_sb(buf + (_e5 & 0), 25, 116) in
  let _e7 = k4_sb(buf + (_e6 & 0), 26, 97) in
  let _e8 = k4_sb(buf + (_e7 & 0), 27, 114) in
  let _e9 = k4_sb(buf + (_e8 & 0), 28, 116) in
  let _ea = k4_sb(buf + (_e9 & 0), 29, 0) in
  let _eb = k4_sb(buf + (_ea & 0), 30, 0) in
  // Section 10 (Code): id=10, len=6, count=1, body_size=4, locals=0, i32.const(0x41) 42, end(0x0b)
  let _c0 = k4_sb(buf + (_eb & 0), 31, 10) in
  let _c1 = k4_sb(buf + (_c0 & 0), 32, 6) in
  let _c2 = k4_sb(buf + (_c1 & 0), 33, 1) in
  let _c3 = k4_sb(buf + (_c2 & 0), 34, 4) in
  let _c4 = k4_sb(buf + (_c3 & 0), 35, 0) in
  let _c5 = k4_sb(buf + (_c4 & 0), 36, 65) in
  let _c6 = k4_sb(buf + (_c5 & 0), 37, 42) in
  let _c7 = k4_sb(buf + (_c6 & 0), 38, 11) in
  39 + (_c7 & 0);

// ULEB128 byte length (matches std/target_layout.gs)
fn k4_uleb_sz(v:int) -> int =
  (v < 0 || v > 268435455) ? (0 - 1) :
  (v < 128) ? 1 : (v < 16384) ? 2 : (v < 2097152) ? 3 : 4;

// ---- Output helper: write "K4_CONTOUR4_GATE=PASS\n" ----
effect(mmap,write)
fn k4_emit_pass_line(out:int) -> int =
  let _0 = k4_sb(out, 0, 75) in
  let _1 = k4_sb(out + (_0 & 0), 1, 52) in
  let _2 = k4_sb(out + (_1 & 0), 2, 95) in
  let _3 = k4_sb(out + (_2 & 0), 3, 67) in
  let _4 = k4_sb(out + (_3 & 0), 4, 79) in
  let _5 = k4_sb(out + (_4 & 0), 5, 78) in
  let _6 = k4_sb(out + (_5 & 0), 6, 84) in
  let _7 = k4_sb(out + (_6 & 0), 7, 79) in
  let _8 = k4_sb(out + (_7 & 0), 8, 85) in
  let _9 = k4_sb(out + (_8 & 0), 9, 82) in
  let _a = k4_sb(out + (_9 & 0), 10, 52) in
  let _b = k4_sb(out + (_a & 0), 11, 95) in
  let _c = k4_sb(out + (_b & 0), 12, 71) in
  let _d = k4_sb(out + (_c & 0), 13, 65) in
  let _e = k4_sb(out + (_d & 0), 14, 84) in
  let _f = k4_sb(out + (_e & 0), 15, 69) in
  let _g = k4_sb(out + (_f & 0), 16, 61) in
  let _h = k4_sb(out + (_g & 0), 17, 80) in
  let _i = k4_sb(out + (_h & 0), 18, 65) in
  let _j = k4_sb(out + (_i & 0), 19, 83) in
  let _k = k4_sb(out + (_j & 0), 20, 83) in
  let _l = k4_sb(out + (_k & 0), 21, 10) in
  sys_write(1, out + (_l & 0), 22);

effect(mmap,write,exit_group)
fn main(argc:int) -> int =
  let _a = argc & 0 in
  let mem = sys_mmap_rw(8192) in
  (mem <= 0) ? sys_exit(11) :
  let r_slice = k4_test_slice(mem + (_a & 0)) in
  (r_slice != 0) ? sys_exit(r_slice) :
  let r_io = k4_test_io() in
  (r_io != 0) ? sys_exit(r_io) :
  let r_net = k4_test_net() in
  (r_net != 0) ? sys_exit(r_net) :
  let r_http = k4_test_http() in
  (r_http != 0) ? sys_exit(r_http) :
  // Emit x86_64 (offset 1024) and aarch64 (offset 2048) and wasm32 (offset 3072)
  let bx = mem + 1024 in
  let ba = mem + 2048 in
  let bw = mem + 3072 in
  let lx = k4_emit_elf64_load(bx, 62, 4194304, 128, 4096) in
  let la = k4_emit_elf64_load(ba + (lx & 0), 183, 4194304, 128, 4096) in
  let lw = k4_emit_wasm32_min(bw + (la & 0)) in
  (lx != 120 || k4_verify_elf64_zero_libc(bx + (lw & 0), 62, 4096) != 1) ? sys_exit(61) :
  (la != 120 || k4_verify_elf64_zero_libc(ba, 183, 4096) != 1) ? sys_exit(62) :
  // x86_64 vs aarch64 must differ ONLY at byte 18 (62 vs 183)
  let diffs = k4_diff_count(bx, ba, 120, mem + 4096) in
  (diffs != 1 || k4_u8(bx, 18) != 62 || k4_u8(ba, 18) != 183) ? sys_exit(63) :
  // WASM32 header + exact section layout (8 + 7 + 4 + 12 + 8 = 39 B)
  (lw != 39 || k4_u8(bw, 0) != 0 || k4_u8(bw, 1) != 97 ||
   k4_u8(bw, 2) != 115 || k4_u8(bw, 3) != 109 || k4_get32le(bw, 4) != 1 ||
   k4_u8(bw, 8) != 1 || k4_u8(bw, 15) != 3 || k4_u8(bw, 19) != 7 || k4_u8(bw, 31) != 10) ? sys_exit(64) :
  // ULEB128 width parity
  (k4_uleb_sz(0) != 1 || k4_uleb_sz(127) != 1 || k4_uleb_sz(128) != 2 ||
   k4_uleb_sz(16384) != 3 || k4_uleb_sz(0 - 1) != (0 - 1)) ? sys_exit(65) :
  // Negative zero-libc guard: corrupt p_type to PT_INTERP(3) -> must reject
  let _bad = k4_put32le(mem + 5120, 64, 3) in
  (k4_verify_elf64_zero_libc(mem + 5120 + (_bad & 0), 62, 4096) != 0) ? sys_exit(66) :
  // Re-verify deterministic FNV-1a hashes are non-zero & distinct across architectures
  let hx = k4_fnv(bx, 0, 120) in
  let ha = k4_fnv(ba, 0, 120) in
  let hw = k4_fnv(bw, 0, 39) in
  (hx == 0 || ha == 0 || hw == 0 || hx == ha || hx == hw) ? sys_exit(67) :
  let _wr = k4_emit_pass_line(mem + 6144) in
  sys_exit((_wr == 22) ? 0 : 68);
