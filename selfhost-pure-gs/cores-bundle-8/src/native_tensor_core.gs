// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-tensor.mjs (94,610 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: shape2D(sub, d0, d1): 0=elems, 1=f32_bytes, 2=validDim(d0)
//   mode 1: broadcastDim(x, y) -> merged dim (0=incompatible)
//   mode 2: matmulOutElems(m, k1, k2, n) -> m*n (0=incompatible)
//   mode 3: matmulRowsOutElems(m, w1, n, w2) -> m*n (0=incompatible)
//   mode 4: gatherOutElems(isCols, rows, cols, idxLen) -> out elems (0=invalid / >2^24)
//   mode 5: opArity(opCode 0..20) -> expected argc (0=unknown)
//   mode 6: opFlags(sub, a, b): 0=rmsnormExact(last==width), 1=placementMatmul(opCode 7/8), 2=sameShape2D(r1,c1,r2,c2)
//   mode 7: layoutConstants(sub, a, b): 0=transposeF32Bytes, 1=attnScoresElems, 2=65536, 3=67108864, 4=16777216
//   mode 8: wasmPagesCeil(bytes) for 0..67108864 (65536 B pages, exact ceil without /)
fn native_tensor_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 =
  s1 == 0 ? (s2 * s3) :
  (s1 == 1 ? (s2 * s3 * 4) :
  (s1 == 2 ? (s2 > 0 ? 1 : 0) : (0 - 2))) in
let m1 =
  s1 == s2 ? s1 :
  (s1 == 1 ? s2 :
  (s2 == 1 ? s1 : 0)) in
let m2 =
  s2 == s3 ? (s1 > 0 ? (s2 > 0 ? (s4 > 0 ? (s1 * s4) : 0) : 0) : 0) : 0 in
let m3 =
  s2 == s4 ? (s1 > 0 ? (s2 > 0 ? (s3 > 0 ? (s1 * s3) : 0) : 0) : 0) : 0 in
let g_idx_dim = s1 != 0 ? s3 : s2 in
let g_val_dim = s1 != 0 ? s2 : s3 in
let m4 =
  g_idx_dim <= 16777216 ? (s4 > 0 ? (g_val_dim > 0 ? (s4 * g_val_dim) : 0) : 0) : 0 in
let m5 =
  s1 <= 3 ? 2 :
  (s1 <= 6 ? 1 :
  (s1 <= 10 ? 2 :
  (s1 <= 12 ? 3 :
  (s1 == 13 ? 1 :
  (s1 <= 15 ? 3 :
  (s1 == 16 ? 2 :
  (s1 == 17 ? 4 :
  (s1 == 18 ? 5 :
  (s1 <= 20 ? 1 : 0))))))))) in
let m6_rms = s3 > 0 ? (s2 == s3 ? 1 : 0) : 0 in
let m6_mm = s2 == 7 ? 1 : (s2 == 8 ? 1 : 0) in
let m6_same = s2 == s4 ? (s3 == s5 ? 1 : 0) : 0 in
let m6 =
  s1 == 0 ? m6_rms :
  (s1 == 1 ? m6_mm :
  (s1 == 2 ? m6_same : (0 - 2))) in
let m7 =
  s1 == 0 ? (s2 * s3 * 4) :
  (s1 == 1 ? (s2 * s3) :
  (s1 == 2 ? 65536 :
  (s1 == 3 ? 67108864 :
  (s1 == 4 ? 16777216 : (0 - 2))))) in
let r0 = s1 > 0 ? (s1 - 1) : 0 in
let p10 = r0 >= 33554432 ? 512 : 0 in
let r1 = r0 - (r0 >= 33554432 ? 33554432 : 0) in
let p9 = r1 >= 16777216 ? 256 : 0 in
let r2 = r1 - (r1 >= 16777216 ? 16777216 : 0) in
let p8 = r2 >= 8388608 ? 128 : 0 in
let r3 = r2 - (r2 >= 8388608 ? 8388608 : 0) in
let p7 = r3 >= 4194304 ? 64 : 0 in
let r4 = r3 - (r3 >= 4194304 ? 4194304 : 0) in
let p6 = r4 >= 2097152 ? 32 : 0 in
let r5 = r4 - (r4 >= 2097152 ? 2097152 : 0) in
let p5 = r5 >= 1048576 ? 16 : 0 in
let r6 = r5 - (r5 >= 1048576 ? 1048576 : 0) in
let p4 = r6 >= 524288 ? 8 : 0 in
let r7 = r6 - (r6 >= 524288 ? 524288 : 0) in
let p3 = r7 >= 262144 ? 4 : 0 in
let r8 = r7 - (r7 >= 262144 ? 262144 : 0) in
let p2 = r8 >= 131072 ? 2 : 0 in
let r9 = r8 - (r8 >= 131072 ? 131072 : 0) in
let p1 = r9 >= 65536 ? 1 : 0 in
let m8 = s1 == 0 ? 0 : (1 + p10 + p9 + p8 + p7 + p6 + p5 + p4 + p3 + p2 + p1) in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 :
(mode == 8 ? m8 : (0 - 99)))))))));
