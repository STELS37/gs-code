import "gs_a64_enc_common.gs"
// tools/gs-canon/gs_multiarch_buf_parity.gs
// Contour 4 / P5 Multi-Arch buffer/slice parity gate (pure-GS, zero-libc).
// Shared scenarios across pure-GS oracle, aarch64-linux (QEMU), x86_64-linux (native), wasm32 (Node):
//   - bounds-checked memory slice FNV-1a 32-bit hashing (OOB -> rc=11)
//   - bounds-checked byte-by-byte slice equality (match -> 1/rc=0, diff -> 0/rc=13, OOB -> rc=11)
//   - zero-libc stdin mode dispatch ('0' full suite + 16B output, '1' OOB rc=11, '2' diff rc=13)
// Compile: scripts/gs-selfhost-compile.sh tools/gs-canon/gs_multiarch_buf_parity.gs <out.elf> --cli

/// [gs_multiarch_buf_parity] mb u8 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// [gs_multiarch_buf_parity] mb sb (b, o, v) -> int [effect: mmap].
effect(mmap) fn mb_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// [gs_multiarch_buf_parity] mb eb (b, o, v) -> int [effect: mmap].
effect(mmap) fn mb_eb(b:int, o:int, v:int) -> int = let _0 = mb_sb(b, o, v) in o + 1 + (_0 & 0);
/// [gs_multiarch_buf_parity] mb b2 (b, o, x0, x1) -> int [effect: mmap].
effect(mmap) fn mb_b2(b:int, o:int, x0:int, x1:int) -> int = let o1 = mb_eb(b, o, x0) in mb_eb(b, o1, x1);
/// [gs_multiarch_buf_parity] mb b3 (b, o, x0, x1, ...) -> int [effect: mmap].
effect(mmap) fn mb_b3(b:int, o:int, x0:int, x1:int, x2:int) -> int = let o1 = mb_b2(b, o, x0, x1) in mb_eb(b, o1, x2);
/// [gs_multiarch_buf_parity] mb b4 (b, o, x0, x1, ...) -> int [effect: mmap].
effect(mmap) fn mb_b4(b:int, o:int, x0:int, x1:int, x2:int, x3:int) -> int = let o1 = mb_b2(b, o, x0, x1) in mb_b2(b, o1, x2, x3);
/// [gs_multiarch_buf_parity] mb g16 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_g16(b:int, o:int) -> int = mb_u8(b, o) | (mb_u8(b, o + 1) << 8);
/// [gs_multiarch_buf_parity] mb g32 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_g32(b:int, o:int) -> int = mb_u8(b, o) | (mb_u8(b, o + 1) << 8) | (mb_u8(b, o + 2) << 16) | (mb_u8(b, o + 3) << 24);
/// [gs_multiarch_buf_parity] mb fnv s (h, i, ptr) -> int [effect: mmap].
effect(mmap) fn mb_fnv_s(h:int, i:int, ptr:int) -> int = ((h ^ mb_u8(ptr, i)) * 16777619) & 4294967295;
/// [gs_multiarch_buf_parity] mb fnv slice (buf, off, len, cap) -> int [effect: mmap].
effect(mmap) fn mb_fnv_slice(buf:int, off:int, len:int, cap:int) -> int = (off < 0 || len < 0 || (off + len) > cap) ? (0 - 11) : iterate(mb_fnv_s, len, 2166136261, buf + off);
/// [gs_multiarch_buf_parity] mb eq s (acc, i, ctx) -> int [effect: mmap].
effect(mmap) fn mb_eq_s(acc:int, i:int, ctx:int) -> int = let a = mb_u8(ctx, i) in let b = mb_u8(ctx + 32, i) in acc + ((a == b) ? 0 : 1);
/// [gs_multiarch_buf_parity] mb slice eq (buf, a_off, b_off, len, ...) -> int [effect: mmap].
effect(mmap) fn mb_slice_eq(buf:int, a_off:int, b_off:int, len:int, cap:int) -> int = (a_off < 0 || b_off < 0 || len < 0 || (a_off + len) > cap || (b_off + len) > cap) ? (0 - 11) : (iterate(mb_eq_s, len, 0, buf) == 0 ? 1 : 0);
/// [gs_multiarch_buf_parity] mb fill data (b) -> int [effect: mmap].
effect(mmap) fn mb_fill_data(b:int) -> int =
  let o0 = mb_b4(b, 0, 71, 83, 45, 77) in let o1 = mb_b4(b, o0, 85, 76, 84, 73) in
  let o2 = mb_b4(b, o1, 65, 82, 67, 72) in let o3 = mb_b4(b, o2, 45, 80, 53, 33) in
  let o4 = mb_b4(b, o3, 71, 83, 45, 77) in let o5 = mb_b4(b, o4, 85, 76, 84, 73) in
  let o6 = mb_b4(b, o5, 65, 82, 67, 72) in let o7 = mb_b4(b, o6, 45, 80, 53, 33) in
  let o8 = mb_b4(b, o7, 71, 83, 45, 77) in let o9 = mb_b4(b, o8, 85, 76, 84, 73) in
  let oa = mb_b4(b, o9, 65, 82, 67, 72) in mb_b4(b, oa, 45, 80, 53, 63);

/// [gs_multiarch_buf_parity] mb emit a64 c0 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_a64_c0(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 127, 69, 76, 70) in
  let t4 = mb_b4(b, t0, 2, 1, 1, 0) in
  let t8 = mb_b4(b, t4, 0, 0, 0, 0) in
  let t12 = mb_b4(b, t8, 0, 0, 0, 0) in
  let t16 = mb_b4(b, t12, 2, 0, 183, 0) in
  let t20 = mb_b4(b, t16, 1, 0, 0, 0) in
  let t24 = mb_b4(b, t20, 56, 1, 64, 0) in
  let t28 = mb_b4(b, t24, 0, 0, 0, 0) in
  let t32 = mb_b4(b, t28, 64, 0, 0, 0) in
  let t36 = mb_b4(b, t32, 0, 0, 0, 0) in
  let t40 = mb_b4(b, t36, 0, 0, 0, 0) in
  let t44 = mb_b4(b, t40, 0, 0, 0, 0) in
  let t48 = mb_b4(b, t44, 0, 0, 0, 0) in
  let t52 = mb_b4(b, t48, 64, 0, 56, 0) in
  let t56 = mb_b4(b, t52, 1, 0, 64, 0) in
  let t60 = mb_b4(b, t56, 0, 0, 0, 0) in
  let t64 = mb_b4(b, t60, 1, 0, 0, 0) in
  let t68 = mb_b4(b, t64, 5, 0, 0, 0) in
  let t72 = mb_b4(b, t68, 0, 0, 0, 0) in
  let t76 = mb_b4(b, t72, 0, 0, 0, 0) in
  let t80 = mb_b4(b, t76, 0, 0, 64, 0) in
  let t84 = mb_b4(b, t80, 0, 0, 0, 0) in
  let t88 = mb_b4(b, t84, 0, 0, 64, 0) in
  let t92 = mb_b4(b, t88, 0, 0, 0, 0) in
  let t96 = mb_b4(b, t92, 104, 2, 0, 0) in
  let t100 = mb_b4(b, t96, 0, 0, 0, 0) in
  let t104 = mb_b4(b, t100, 104, 2, 0, 0) in
  let t108 = mb_b4(b, t104, 0, 0, 0, 0) in
  let t112 = mb_b4(b, t108, 0, 0, 1, 0) in
  let t116 = mb_b4(b, t112, 0, 0, 0, 0) in
  let t120 = mb_b4(b, t116, 37, 0, 2, 11) in
  let t124 = mb_b4(b, t120, 191, 0, 3, 107) in
  t124;
/// [gs_multiarch_buf_parity] mb emit a64 c1 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_a64_c1(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 40, 2, 0, 84) in
  let t4 = mb_b4(b, t0, 166, 184, 147, 82) in
  let t8 = mb_b4(b, t4, 134, 35, 176, 114) in
  let t12 = mb_b4(b, t8, 103, 50, 128, 82) in
  let t16 = mb_b4(b, t12, 7, 32, 160, 114) in
  let t20 = mb_b4(b, t16, 8, 0, 128, 82) in
  let t24 = mb_b4(b, t20, 31, 1, 2, 107) in
  let t28 = mb_b4(b, t24, 234, 0, 0, 84) in
  let t32 = mb_b4(b, t28, 41, 0, 8, 11) in
  let t36 = mb_b4(b, t32, 9, 104, 105, 56) in
  let t40 = mb_b4(b, t36, 198, 0, 9, 74) in
  let t44 = mb_b4(b, t40, 198, 124, 7, 27) in
  let t48 = mb_b4(b, t44, 8, 5, 0, 17) in
  let t52 = mb_b4(b, t48, 249, 255, 255, 23) in
  let t56 = mb_b4(b, t52, 134, 0, 0, 185) in
  let t60 = mb_b4(b, t56, 0, 0, 128, 82) in
  let t64 = mb_b4(b, t60, 192, 3, 95, 214) in
  let t68 = mb_b4(b, t64, 96, 1, 128, 82) in
  let t72 = mb_b4(b, t68, 192, 3, 95, 214) in
  let t76 = mb_b4(b, t72, 38, 0, 3, 11) in
  let t80 = mb_b4(b, t76, 223, 0, 4, 107) in
  let t84 = mb_b4(b, t80, 232, 2, 0, 84) in
  let t88 = mb_b4(b, t84, 70, 0, 3, 11) in
  let t92 = mb_b4(b, t88, 223, 0, 4, 107) in
  let t96 = mb_b4(b, t92, 136, 2, 0, 84) in
  let t100 = mb_b4(b, t96, 7, 0, 128, 82) in
  let t104 = mb_b4(b, t100, 255, 0, 3, 107) in
  let t108 = mb_b4(b, t104, 42, 1, 0, 84) in
  let t112 = mb_b4(b, t108, 40, 0, 7, 11) in
  let t116 = mb_b4(b, t112, 8, 104, 104, 56) in
  let t120 = mb_b4(b, t116, 73, 0, 7, 11) in
  let t124 = mb_b4(b, t120, 9, 104, 105, 56) in
  t124;
/// [gs_multiarch_buf_parity] mb emit a64 c2 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_a64_c2(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 31, 1, 9, 107) in
  let t4 = mb_b4(b, t0, 225, 0, 0, 84) in
  let t8 = mb_b4(b, t4, 231, 4, 0, 17) in
  let t12 = mb_b4(b, t8, 247, 255, 255, 23) in
  let t16 = mb_b4(b, t12, 38, 0, 128, 82) in
  let t20 = mb_b4(b, t16, 166, 0, 0, 185) in
  let t24 = mb_b4(b, t20, 0, 0, 128, 82) in
  let t28 = mb_b4(b, t24, 192, 3, 95, 214) in
  let t32 = mb_b4(b, t28, 6, 0, 128, 82) in
  let t36 = mb_b4(b, t32, 166, 0, 0, 185) in
  let t40 = mb_b4(b, t36, 160, 1, 128, 82) in
  let t44 = mb_b4(b, t40, 192, 3, 95, 214) in
  let t48 = mb_b4(b, t44, 96, 1, 128, 82) in
  let t52 = mb_b4(b, t48, 192, 3, 95, 214) in
  let t56 = mb_b4(b, t52, 255, 3, 1, 209) in
  let t60 = mb_b4(b, t56, 0, 0, 128, 210) in
  let t64 = mb_b4(b, t60, 225, 67, 0, 145) in
  let t68 = mb_b4(b, t64, 34, 0, 128, 210) in
  let t72 = mb_b4(b, t68, 232, 7, 128, 210) in
  let t76 = mb_b4(b, t72, 1, 0, 0, 212) in
  let t80 = mb_b4(b, t76, 243, 67, 64, 57) in
  let t84 = mb_b4(b, t80, 52, 7, 0, 16) in
  let t88 = mb_b4(b, t84, 127, 198, 0, 113) in
  let t92 = mb_b4(b, t88, 192, 4, 0, 84) in
  let t96 = mb_b4(b, t92, 127, 202, 0, 113) in
  let t100 = mb_b4(b, t96, 128, 5, 0, 84) in
  let t104 = mb_b4(b, t100, 224, 3, 20, 170) in
  let t108 = mb_b4(b, t104, 1, 0, 128, 82) in
  let t112 = mb_b4(b, t108, 2, 2, 128, 82) in
  let t116 = mb_b4(b, t112, 3, 6, 128, 82) in
  let t120 = mb_b4(b, t116, 228, 3, 0, 145) in
  let t124 = mb_b4(b, t120, 191, 255, 255, 151) in
  t124;
/// [gs_multiarch_buf_parity] mb emit a64 c3 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_a64_c3(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 224, 3, 20, 170) in
  let t4 = mb_b4(b, t0, 1, 0, 128, 82) in
  let t8 = mb_b4(b, t4, 2, 2, 128, 82) in
  let t12 = mb_b4(b, t8, 3, 2, 128, 82) in
  let t16 = mb_b4(b, t12, 4, 6, 128, 82) in
  let t20 = mb_b4(b, t16, 229, 19, 0, 145) in
  let t24 = mb_b4(b, t20, 205, 255, 255, 151) in
  let t28 = mb_b4(b, t24, 224, 3, 20, 170) in
  let t32 = mb_b4(b, t28, 1, 0, 128, 82) in
  let t36 = mb_b4(b, t32, 2, 4, 128, 82) in
  let t40 = mb_b4(b, t36, 3, 2, 128, 82) in
  let t44 = mb_b4(b, t40, 4, 6, 128, 82) in
  let t48 = mb_b4(b, t44, 229, 35, 0, 145) in
  let t52 = mb_b4(b, t48, 198, 255, 255, 151) in
  let t56 = mb_b4(b, t52, 224, 3, 20, 170) in
  let t60 = mb_b4(b, t56, 1, 5, 128, 82) in
  let t64 = mb_b4(b, t60, 2, 2, 128, 82) in
  let t68 = mb_b4(b, t64, 3, 6, 128, 82) in
  let t72 = mb_b4(b, t68, 228, 51, 0, 145) in
  let t76 = mb_b4(b, t72, 171, 255, 255, 151) in
  let t80 = mb_b4(b, t76, 224, 15, 0, 185) in
  let t84 = mb_b4(b, t80, 32, 0, 128, 210) in
  let t88 = mb_b4(b, t84, 225, 3, 0, 145) in
  let t92 = mb_b4(b, t88, 2, 2, 128, 210) in
  let t96 = mb_b4(b, t92, 8, 8, 128, 210) in
  let t100 = mb_b4(b, t96, 1, 0, 0, 212) in
  let t104 = mb_b4(b, t100, 0, 0, 128, 210) in
  let t108 = mb_b4(b, t104, 168, 11, 128, 210) in
  let t112 = mb_b4(b, t108, 1, 0, 0, 212) in
  let t116 = mb_b4(b, t112, 224, 3, 20, 170) in
  let t120 = mb_b4(b, t116, 1, 5, 128, 82) in
  let t124 = mb_b4(b, t120, 2, 2, 128, 82) in
  t124;
/// [gs_multiarch_buf_parity] mb emit a64 c4 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_a64_c4(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 3, 6, 128, 82) in
  let t4 = mb_b4(b, t0, 228, 51, 0, 145) in
  let t8 = mb_b4(b, t4, 156, 255, 255, 151) in
  let t12 = mb_b4(b, t8, 168, 11, 128, 210) in
  let t16 = mb_b4(b, t12, 1, 0, 0, 212) in
  let t20 = mb_b4(b, t16, 224, 3, 20, 170) in
  let t24 = mb_b4(b, t20, 1, 0, 128, 82) in
  let t28 = mb_b4(b, t24, 2, 4, 128, 82) in
  let t32 = mb_b4(b, t28, 3, 2, 128, 82) in
  let t36 = mb_b4(b, t32, 4, 6, 128, 82) in
  let t40 = mb_b4(b, t36, 229, 35, 0, 145) in
  let t44 = mb_b4(b, t40, 168, 255, 255, 151) in
  let t48 = mb_b4(b, t44, 168, 11, 128, 210) in
  let t52 = mb_b4(b, t48, 1, 0, 0, 212) in
  let t56 = mb_b4(b, t52, 71, 83, 45, 77) in
  let t60 = mb_b4(b, t56, 85, 76, 84, 73) in
  let t64 = mb_b4(b, t60, 65, 82, 67, 72) in
  let t68 = mb_b4(b, t64, 45, 80, 53, 33) in
  let t72 = mb_b4(b, t68, 71, 83, 45, 77) in
  let t76 = mb_b4(b, t72, 85, 76, 84, 73) in
  let t80 = mb_b4(b, t76, 65, 82, 67, 72) in
  let t84 = mb_b4(b, t80, 45, 80, 53, 33) in
  let t88 = mb_b4(b, t84, 71, 83, 45, 77) in
  let t92 = mb_b4(b, t88, 85, 76, 84, 73) in
  let t96 = mb_b4(b, t92, 65, 82, 67, 72) in
  let t100 = mb_b4(b, t96, 45, 80, 53, 63) in
  t100;
/// [gs_multiarch_buf_parity] mb emit a64 (b) -> int [effect: mmap].
effect(mmap) fn mb_emit_a64(b:int) -> int =
  let o0 = mb_emit_a64_c0(b, 0) in
  let o1 = mb_emit_a64_c1(b, o0) in
  let o2 = mb_emit_a64_c2(b, o1) in
  let o3 = mb_emit_a64_c3(b, o2) in
  let o4 = mb_emit_a64_c4(b, o3) in
  o4;

/// [gs_multiarch_buf_parity] mb emit x64 c0 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_x64_c0(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 127, 69, 76, 70) in
  let t4 = mb_b4(b, t0, 2, 1, 1, 0) in
  let t8 = mb_b4(b, t4, 0, 0, 0, 0) in
  let t12 = mb_b4(b, t8, 0, 0, 0, 0) in
  let t16 = mb_b4(b, t12, 2, 0, 62, 0) in
  let t20 = mb_b4(b, t16, 1, 0, 0, 0) in
  let t24 = mb_b4(b, t20, 3, 1, 64, 0) in
  let t28 = mb_b4(b, t24, 0, 0, 0, 0) in
  let t32 = mb_b4(b, t28, 64, 0, 0, 0) in
  let t36 = mb_b4(b, t32, 0, 0, 0, 0) in
  let t40 = mb_b4(b, t36, 0, 0, 0, 0) in
  let t44 = mb_b4(b, t40, 0, 0, 0, 0) in
  let t48 = mb_b4(b, t44, 0, 0, 0, 0) in
  let t52 = mb_b4(b, t48, 64, 0, 56, 0) in
  let t56 = mb_b4(b, t52, 1, 0, 64, 0) in
  let t60 = mb_b4(b, t56, 0, 0, 0, 0) in
  let t64 = mb_b4(b, t60, 1, 0, 0, 0) in
  let t68 = mb_b4(b, t64, 5, 0, 0, 0) in
  let t72 = mb_b4(b, t68, 0, 0, 0, 0) in
  let t76 = mb_b4(b, t72, 0, 0, 0, 0) in
  let t80 = mb_b4(b, t76, 0, 0, 64, 0) in
  let t84 = mb_b4(b, t80, 0, 0, 0, 0) in
  let t88 = mb_b4(b, t84, 0, 0, 64, 0) in
  let t92 = mb_b4(b, t88, 0, 0, 0, 0) in
  let t96 = mb_b4(b, t92, 68, 2, 0, 0) in
  let t100 = mb_b4(b, t96, 0, 0, 0, 0) in
  let t104 = mb_b4(b, t100, 68, 2, 0, 0) in
  let t108 = mb_b4(b, t104, 0, 0, 0, 0) in
  let t112 = mb_b4(b, t108, 0, 16, 0, 0) in
  let t116 = mb_b4(b, t112, 0, 0, 0, 0) in
  let t120 = mb_b4(b, t116, 141, 4, 22, 57) in
  let t124 = mb_b4(b, t120, 200, 119, 46, 184) in
  t124;
/// [gs_multiarch_buf_parity] mb emit x64 c1 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_x64_c1(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 197, 157, 28, 129) in
  let t4 = mb_b4(b, t0, 65, 185, 147, 1) in
  let t8 = mb_b4(b, t4, 0, 1, 69, 49) in
  let t12 = mb_b4(b, t8, 210, 65, 57, 210) in
  let t16 = mb_b4(b, t12, 115, 21, 69, 141) in
  let t20 = mb_b4(b, t16, 28, 50, 70, 15) in
  let t24 = mb_b4(b, t20, 182, 28, 31, 68) in
  let t28 = mb_b4(b, t24, 49, 216, 65, 15) in
  let t32 = mb_b4(b, t28, 175, 193, 65, 255) in
  let t36 = mb_b4(b, t32, 194, 235, 230, 65) in
  let t40 = mb_b4(b, t36, 137, 0, 49, 192) in
  let t44 = mb_b4(b, t40, 195, 184, 11, 0) in
  let t48 = mb_b4(b, t44, 0, 0, 195, 141) in
  let t52 = mb_b4(b, t48, 4, 14, 68, 57) in
  let t56 = mb_b4(b, t52, 192, 119, 66, 141) in
  let t60 = mb_b4(b, t56, 4, 10, 68, 57) in
  let t64 = mb_b4(b, t60, 192, 119, 58, 69) in
  let t68 = mb_b4(b, t64, 49, 210, 65, 57) in
  let t72 = mb_b4(b, t68, 202, 115, 27, 69) in
  let t76 = mb_b4(b, t72, 141, 28, 50, 70) in
  let t80 = mb_b4(b, t76, 15, 182, 28, 31) in
  let t84 = mb_b4(b, t80, 65, 141, 4, 18) in
  let t88 = mb_b4(b, t84, 15, 182, 4, 7) in
  let t92 = mb_b4(b, t88, 65, 57, 195, 117) in
  let t96 = mb_b4(b, t92, 15, 65, 255, 194) in
  let t100 = mb_b4(b, t96, 235, 224, 65, 199) in
  let t104 = mb_b4(b, t100, 1, 1, 0, 0) in
  let t108 = mb_b4(b, t104, 0, 49, 192, 195) in
  let t112 = mb_b4(b, t108, 65, 199, 1, 0) in
  let t116 = mb_b4(b, t112, 0, 0, 0, 184) in
  let t120 = mb_b4(b, t116, 13, 0, 0, 0) in
  let t124 = mb_b4(b, t120, 195, 184, 11, 0) in
  t124;
/// [gs_multiarch_buf_parity] mb emit x64 c2 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_x64_c2(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 0, 0, 195, 72) in
  let t4 = mb_b4(b, t0, 131, 236, 64, 49) in
  let t8 = mb_b4(b, t4, 192, 49, 255, 72) in
  let t12 = mb_b4(b, t8, 141, 116, 36, 16) in
  let t16 = mb_b4(b, t12, 186, 1, 0, 0) in
  let t20 = mb_b4(b, t16, 0, 15, 5, 15) in
  let t24 = mb_b4(b, t20, 182, 92, 36, 16) in
  let t28 = mb_b4(b, t24, 76, 141, 37, 241) in
  let t32 = mb_b4(b, t28, 0, 0, 0, 131) in
  let t36 = mb_b4(b, t32, 251, 49, 15, 132) in
  let t40 = mb_b4(b, t36, 155, 0, 0, 0) in
  let t44 = mb_b4(b, t40, 131, 251, 50, 15) in
  let t48 = mb_b4(b, t44, 132, 183, 0, 0) in
  let t52 = mb_b4(b, t48, 0, 76, 137, 231) in
  let t56 = mb_b4(b, t52, 49, 246, 186, 16) in
  let t60 = mb_b4(b, t56, 0, 0, 0, 185) in
  let t64 = mb_b4(b, t60, 48, 0, 0, 0) in
  let t68 = mb_b4(b, t64, 73, 137, 224, 232) in
  let t72 = mb_b4(b, t68, 44, 255, 255, 255) in
  let t76 = mb_b4(b, t72, 76, 137, 231, 49) in
  let t80 = mb_b4(b, t76, 246, 186, 16, 0) in
  let t84 = mb_b4(b, t80, 0, 0, 185, 16) in
  let t88 = mb_b4(b, t84, 0, 0, 0, 65) in
  let t92 = mb_b4(b, t88, 184, 48, 0, 0) in
  let t96 = mb_b4(b, t92, 0, 76, 141, 76) in
  let t100 = mb_b4(b, t96, 36, 4, 232, 72) in
  let t104 = mb_b4(b, t100, 255, 255, 255, 76) in
  let t108 = mb_b4(b, t104, 137, 231, 49, 246) in
  let t112 = mb_b4(b, t108, 186, 32, 0, 0) in
  let t116 = mb_b4(b, t112, 0, 185, 16, 0) in
  let t120 = mb_b4(b, t116, 0, 0, 65, 184) in
  let t124 = mb_b4(b, t120, 48, 0, 0, 0) in
  t124;
/// [gs_multiarch_buf_parity] mb emit x64 c3 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_x64_c3(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 76, 141, 76, 36) in
  let t4 = mb_b4(b, t0, 8, 232, 41, 255) in
  let t8 = mb_b4(b, t4, 255, 255, 76, 137) in
  let t12 = mb_b4(b, t8, 231, 190, 40, 0) in
  let t16 = mb_b4(b, t12, 0, 0, 186, 16) in
  let t20 = mb_b4(b, t16, 0, 0, 0, 185) in
  let t24 = mb_b4(b, t20, 48, 0, 0, 0) in
  let t28 = mb_b4(b, t24, 76, 141, 68, 36) in
  let t32 = mb_b4(b, t28, 12, 232, 210, 254) in
  let t36 = mb_b4(b, t32, 255, 255, 137, 68) in
  let t40 = mb_b4(b, t36, 36, 12, 184, 1) in
  let t44 = mb_b4(b, t40, 0, 0, 0, 191) in
  let t48 = mb_b4(b, t44, 1, 0, 0, 0) in
  let t52 = mb_b4(b, t48, 72, 137, 230, 186) in
  let t56 = mb_b4(b, t52, 16, 0, 0, 0) in
  let t60 = mb_b4(b, t56, 15, 5, 184, 60) in
  let t64 = mb_b4(b, t60, 0, 0, 0, 49) in
  let t68 = mb_b4(b, t64, 255, 15, 5, 76) in
  let t72 = mb_b4(b, t68, 137, 231, 190, 40) in
  let t76 = mb_b4(b, t72, 0, 0, 0, 186) in
  let t80 = mb_b4(b, t76, 16, 0, 0, 0) in
  let t84 = mb_b4(b, t80, 185, 48, 0, 0) in
  let t88 = mb_b4(b, t84, 0, 76, 141, 68) in
  let t92 = mb_b4(b, t88, 36, 12, 232, 149) in
  let t96 = mb_b4(b, t92, 254, 255, 255, 137) in
  let t100 = mb_b4(b, t96, 199, 184, 60, 0) in
  let t104 = mb_b4(b, t100, 0, 0, 15, 5) in
  let t108 = mb_b4(b, t104, 76, 137, 231, 49) in
  let t112 = mb_b4(b, t108, 246, 186, 32, 0) in
  let t116 = mb_b4(b, t112, 0, 0, 185, 16) in
  let t120 = mb_b4(b, t116, 0, 0, 0, 65) in
  let t124 = mb_b4(b, t120, 184, 48, 0, 0) in
  t124;
/// [gs_multiarch_buf_parity] mb emit x64 c4 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_x64_c4(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 0, 76, 141, 76) in
  let t4 = mb_b4(b, t0, 36, 8, 232, 168) in
  let t8 = mb_b4(b, t4, 254, 255, 255, 137) in
  let t12 = mb_b4(b, t8, 199, 184, 60, 0) in
  let t16 = mb_b4(b, t12, 0, 0, 15, 5) in
  let t20 = mb_b4(b, t16, 71, 83, 45, 77) in
  let t24 = mb_b4(b, t20, 85, 76, 84, 73) in
  let t28 = mb_b4(b, t24, 65, 82, 67, 72) in
  let t32 = mb_b4(b, t28, 45, 80, 53, 33) in
  let t36 = mb_b4(b, t32, 71, 83, 45, 77) in
  let t40 = mb_b4(b, t36, 85, 76, 84, 73) in
  let t44 = mb_b4(b, t40, 65, 82, 67, 72) in
  let t48 = mb_b4(b, t44, 45, 80, 53, 33) in
  let t52 = mb_b4(b, t48, 71, 83, 45, 77) in
  let t56 = mb_b4(b, t52, 85, 76, 84, 73) in
  let t60 = mb_b4(b, t56, 65, 82, 67, 72) in
  let t64 = mb_b4(b, t60, 45, 80, 53, 63) in
  t64;
/// [gs_multiarch_buf_parity] mb emit x64 (b) -> int [effect: mmap].
effect(mmap) fn mb_emit_x64(b:int) -> int =
  let o0 = mb_emit_x64_c0(b, 0) in
  let o1 = mb_emit_x64_c1(b, o0) in
  let o2 = mb_emit_x64_c2(b, o1) in
  let o3 = mb_emit_x64_c3(b, o2) in
  let o4 = mb_emit_x64_c4(b, o3) in
  o4;

/// [gs_multiarch_buf_parity] mb emit wasm c0 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_wasm_c0(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 0, 97, 115, 109) in
  let t4 = mb_b4(b, t0, 1, 0, 0, 0) in
  let t8 = mb_b4(b, t4, 1, 23, 3, 96) in
  let t12 = mb_b4(b, t8, 4, 127, 127, 127) in
  let t16 = mb_b4(b, t12, 127, 1, 127, 96) in
  let t20 = mb_b4(b, t16, 5, 127, 127, 127) in
  let t24 = mb_b4(b, t20, 127, 127, 1, 127) in
  let t28 = mb_b4(b, t24, 96, 1, 127, 1) in
  let t32 = mb_b4(b, t28, 127, 3, 4, 3) in
  let t36 = mb_b4(b, t32, 0, 1, 2, 5) in
  let t40 = mb_b4(b, t36, 3, 1, 0, 1) in
  let t44 = mb_b4(b, t40, 7, 47, 4, 6) in
  let t48 = mb_b4(b, t44, 109, 101, 109, 111) in
  let t52 = mb_b4(b, t48, 114, 121, 2, 0) in
  let t56 = mb_b4(b, t52, 11, 102, 110, 118) in
  let t60 = mb_b4(b, t56, 49, 97, 95, 115) in
  let t64 = mb_b4(b, t60, 108, 105, 99, 101) in
  let t68 = mb_b4(b, t64, 0, 0, 8, 115) in
  let t72 = mb_b4(b, t68, 108, 105, 99, 101) in
  let t76 = mb_b4(b, t72, 95, 101, 113, 0) in
  let t80 = mb_b4(b, t76, 1, 9, 114, 117) in
  let t84 = mb_b4(b, t80, 110, 95, 115, 117) in
  let t88 = mb_b4(b, t84, 105, 116, 101, 0) in
  let t92 = mb_b4(b, t88, 2, 10, 156, 2) in
  let t96 = mb_b4(b, t92, 3, 80, 1, 2) in
  let t100 = mb_b4(b, t96, 127, 32, 0, 32) in
  let t104 = mb_b4(b, t100, 1, 106, 32, 2) in
  let t108 = mb_b4(b, t104, 75, 4, 64, 65) in
  let t112 = mb_b4(b, t108, 11, 15, 11, 65) in
  let t116 = mb_b4(b, t112, 197, 187, 242, 136) in
  let t120 = mb_b4(b, t116, 120, 33, 4, 65) in
  let t124 = mb_b4(b, t120, 0, 33, 5, 2) in
  t124;
/// [gs_multiarch_buf_parity] mb emit wasm c1 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_wasm_c1(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 64, 3, 64, 32) in
  let t4 = mb_b4(b, t0, 5, 32, 1, 79) in
  let t8 = mb_b4(b, t4, 13, 1, 32, 4) in
  let t12 = mb_b4(b, t8, 32, 0, 32, 5) in
  let t16 = mb_b4(b, t12, 106, 45, 0, 0) in
  let t20 = mb_b4(b, t16, 115, 65, 147, 131) in
  let t24 = mb_b4(b, t20, 128, 8, 108, 33) in
  let t28 = mb_b4(b, t24, 4, 32, 5, 65) in
  let t32 = mb_b4(b, t28, 1, 106, 33, 5) in
  let t36 = mb_b4(b, t32, 12, 0, 11, 11) in
  let t40 = mb_b4(b, t36, 32, 3, 32, 4) in
  let t44 = mb_b4(b, t40, 54, 2, 0, 65) in
  let t48 = mb_b4(b, t44, 0, 11, 97, 1) in
  let t52 = mb_b4(b, t48, 1, 127, 32, 0) in
  let t56 = mb_b4(b, t52, 32, 2, 106, 32) in
  let t60 = mb_b4(b, t56, 3, 75, 4, 64) in
  let t64 = mb_b4(b, t60, 65, 11, 15, 11) in
  let t68 = mb_b4(b, t64, 32, 1, 32, 2) in
  let t72 = mb_b4(b, t68, 106, 32, 3, 75) in
  let t76 = mb_b4(b, t72, 4, 64, 65, 11) in
  let t80 = mb_b4(b, t76, 15, 11, 65, 0) in
  let t84 = mb_b4(b, t80, 33, 5, 2, 64) in
  let t88 = mb_b4(b, t84, 3, 64, 32, 5) in
  let t92 = mb_b4(b, t88, 32, 2, 79, 13) in
  let t96 = mb_b4(b, t92, 1, 32, 0, 32) in
  let t100 = mb_b4(b, t96, 5, 106, 45, 0) in
  let t104 = mb_b4(b, t100, 0, 32, 1, 32) in
  let t108 = mb_b4(b, t104, 5, 106, 45, 0) in
  let t112 = mb_b4(b, t108, 0, 71, 4, 64) in
  let t116 = mb_b4(b, t112, 32, 4, 65, 0) in
  let t120 = mb_b4(b, t116, 54, 2, 0, 65) in
  let t124 = mb_b4(b, t120, 13, 15, 11, 32) in
  t124;
/// [gs_multiarch_buf_parity] mb emit wasm c2 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_wasm_c2(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 5, 65, 1, 106) in
  let t4 = mb_b4(b, t0, 33, 5, 12, 0) in
  let t8 = mb_b4(b, t4, 11, 11, 32, 4) in
  let t12 = mb_b4(b, t8, 65, 1, 54, 2) in
  let t16 = mb_b4(b, t12, 0, 65, 0, 11) in
  let t20 = mb_b4(b, t16, 103, 0, 32, 0) in
  let t24 = mb_b4(b, t20, 65, 1, 70, 4) in
  let t28 = mb_b4(b, t24, 64, 65, 40, 65) in
  let t32 = mb_b4(b, t28, 16, 65, 48, 65) in
  let t36 = mb_b4(b, t32, 204, 0, 16, 0) in
  let t40 = mb_b4(b, t36, 15, 11, 32, 0) in
  let t44 = mb_b4(b, t40, 65, 2, 70, 4) in
  let t48 = mb_b4(b, t44, 64, 65, 0, 65) in
  let t52 = mb_b4(b, t48, 32, 65, 16, 65) in
  let t56 = mb_b4(b, t52, 48, 65, 200, 0) in
  let t60 = mb_b4(b, t56, 16, 1, 15, 11) in
  let t64 = mb_b4(b, t60, 65, 0, 65, 16) in
  let t68 = mb_b4(b, t64, 65, 48, 65, 192) in
  let t72 = mb_b4(b, t68, 0, 16, 0, 26) in
  let t76 = mb_b4(b, t72, 65, 0, 65, 16) in
  let t80 = mb_b4(b, t76, 65, 16, 65, 48) in
  let t84 = mb_b4(b, t80, 65, 196, 0, 16) in
  let t88 = mb_b4(b, t84, 1, 26, 65, 0) in
  let t92 = mb_b4(b, t88, 65, 32, 65, 16) in
  let t96 = mb_b4(b, t92, 65, 48, 65, 200) in
  let t100 = mb_b4(b, t96, 0, 16, 1, 26) in
  let t104 = mb_b4(b, t100, 65, 204, 0, 65) in
  let t108 = mb_b4(b, t104, 40, 65, 16, 65) in
  let t112 = mb_b4(b, t108, 48, 65, 204, 0) in
  let t116 = mb_b4(b, t112, 16, 0, 54, 2) in
  let t120 = mb_b4(b, t116, 0, 65, 0, 11) in
  let t124 = mb_b4(b, t120, 11, 54, 1, 0) in
  t124;
/// [gs_multiarch_buf_parity] mb emit wasm c3 (b, o) -> int [effect: mmap].
effect(mmap) fn mb_emit_wasm_c3(b:int, o:int) -> int =
  let t0 = mb_b4(b, o, 65, 0, 11, 48) in
  let t4 = mb_b4(b, t0, 71, 83, 45, 77) in
  let t8 = mb_b4(b, t4, 85, 76, 84, 73) in
  let t12 = mb_b4(b, t8, 65, 82, 67, 72) in
  let t16 = mb_b4(b, t12, 45, 80, 53, 33) in
  let t20 = mb_b4(b, t16, 71, 83, 45, 77) in
  let t24 = mb_b4(b, t20, 85, 76, 84, 73) in
  let t28 = mb_b4(b, t24, 65, 82, 67, 72) in
  let t32 = mb_b4(b, t28, 45, 80, 53, 33) in
  let t36 = mb_b4(b, t32, 71, 83, 45, 77) in
  let t40 = mb_b4(b, t36, 85, 76, 84, 73) in
  let t44 = mb_b4(b, t40, 65, 82, 67, 72) in
  let t48 = mb_b4(b, t44, 45, 80, 53, 63) in
  t48;
/// [gs_multiarch_buf_parity] mb emit wasm (b) -> int [effect: mmap].
effect(mmap) fn mb_emit_wasm(b:int) -> int =
  let o0 = mb_emit_wasm_c0(b, 0) in
  let o1 = mb_emit_wasm_c1(b, o0) in
  let o2 = mb_emit_wasm_c2(b, o1) in
  let o3 = mb_emit_wasm_c3(b, o2) in
  o3;


/// [gs_multiarch_buf_parity] mb verify elf64 (b, mach, want) -> int [effect: mmap].
effect(mmap) fn mb_verify_elf64(b:int, mach:int, want:int) -> int =
  (mb_u8(b, 0) == 127 && mb_u8(b, 1) == 69 && mb_u8(b, 2) == 76 && mb_u8(b, 3) == 70 &&
   mb_u8(b, 4) == 2 && mb_u8(b, 5) == 1 && mb_g16(b, 16) == 2 && mb_g16(b, 18) == mach &&
   mb_g32(b, 64) == 1 && mb_g32(b, 68) == 5 && want >= 120) ? 1 : 0;
/// [gs_multiarch_buf_parity] mb path a64 (p) -> int [effect: mmap].
effect(mmap) fn mb_path_a64(p:int) -> int = let _0 = mb_b4(p, 0, 47, 116, 109, 112) in let _1 = mb_b4(p, _0, 47, 103, 115, 95) in let _2 = mb_b4(p, _1, 112, 53, 95, 97) in let _3 = mb_b4(p, _2, 54, 52, 46, 101) in let _4 = mb_b3(p, _3, 108, 102, 0) in p + (_4 & 0);
/// [gs_multiarch_buf_parity] mb path x64 (p) -> int [effect: mmap].
effect(mmap) fn mb_path_x64(p:int) -> int = let _0 = mb_b4(p, 0, 47, 116, 109, 112) in let _1 = mb_b4(p, _0, 47, 103, 115, 95) in let _2 = mb_b4(p, _1, 112, 53, 95, 120) in let _3 = mb_b4(p, _2, 54, 52, 46, 101) in let _4 = mb_b3(p, _3, 108, 102, 0) in p + (_4 & 0);
/// [gs_multiarch_buf_parity] mb path wasm (p) -> int [effect: mmap].
effect(mmap) fn mb_path_wasm(p:int) -> int = let _0 = mb_b4(p, 0, 47, 116, 109, 112) in let _1 = mb_b4(p, _0, 47, 103, 115, 95) in let _2 = mb_b4(p, _1, 112, 53, 95, 119) in let _3 = mb_b4(p, _2, 51, 50, 46, 119) in let _4 = mb_b4(p, _3, 97, 115, 109, 0) in p + (_4 & 0);
/// [gs_multiarch_buf_parity] mb print ok (out) -> int [effect: mmap, write].
effect(mmap,write) fn mb_print_ok(out:int) -> int =
  let _0 = mb_b4(out, 0, 80, 53, 95, 66) in let _1 = mb_b4(out, _0, 85, 70, 95, 69) in
  let _2 = mb_b4(out, _1, 77, 73, 84, 61) in let _3 = mb_b4(out, _2, 80, 65, 83, 83) in
  let _4 = mb_eb(out, _3, 10) in sys_write(1, out, _4);
/// [gs_multiarch_buf_parity] main (argc) -> int [effect: mmap, openat, write, fsync, close, exit_group].
effect(mmap,openat,write,fsync,close,exit_group) fn main(argc:int) -> int =
  let _a = argc & 0 in let mem = sys_mmap_rw(8192) in
  (mem <= 0) ? sys_exit(11) : (
    let dbuf = mem + 4096 + (_a & 0) in let _d = mb_fill_data(dbuf) in
    let h_ok = mb_fnv_slice(dbuf + (_d & 0), 0, 16, 48) in
    let h_oob = mb_fnv_slice(dbuf, 40, 16, 48) in
    let eq_diff = mb_slice_eq(dbuf, 0, 32, 16, 48) in
    (h_ok != 3160623272 || h_oob != (0 - 11) || eq_diff != 0) ? sys_exit(12) : (
      let ba = mem in let bx = mem + 1024 in let bw = mem + 2048 in
      let la = mb_emit_a64(ba) in let lx = mb_emit_x64(bx + (la & 0)) in let lw = mb_emit_wasm(bw + (lx & 0)) in
      (la != 616 || mb_verify_elf64(ba, 183, la) != 1) ? sys_exit(21) :
      (lx != 580 || mb_verify_elf64(bx, 62, lx) != 1) ? sys_exit(22) :
      (lw != 436 || mb_u8(bw, 0) != 0 || mb_u8(bw, 1) != 97 || mb_u8(bw, 2) != 115 || mb_u8(bw, 3) != 109 || mb_g32(bw, 4) != 1) ? sys_exit(23) :
      (a64_write_file(mb_path_a64(mem + 3072), ba, la) != 0) ? sys_exit(24) :
      (a64_write_file(mb_path_x64(mem + 3200), bx, lx) != 0) ? sys_exit(25) :
      (a64_write_file(mb_path_wasm(mem + 3328), bw, lw) != 0) ? sys_exit(26) :
      let wr = mb_print_ok(mem + 3584) in sys_exit((wr == 17) ? 0 : 27)
    )
  );
