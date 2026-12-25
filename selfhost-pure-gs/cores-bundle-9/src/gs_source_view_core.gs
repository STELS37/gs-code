// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-source-view.mjs (47,122 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: source_view_overlay_conflict(hasPrior, sameKey, shadowed) -> 0/1
//   mode 1: source_view_scope_stage(stage 0..2, kind 0..3) -> 0/1/2
//   mode 2: source_view_offset_clamp(offset, length) -> clamped offset
//   mode 3: source_view_offset_position(offset, inputStart, inputEnd, outputStart, outputEnd) -> mapped offset
//   mode 4: source_view_offset_advance(done, offset, outputStart) -> 0/1
//   mode 5: source_view_original_offset 1-span(offset, inputLen, inS, inE, outS, outE) -> clamped original offset
//   mode 6: source_view_preference(f0, f1, f2, f3, f4) -> first non-zero index or 0
//   mode 7: source_view_anchor_check(beforeStart, beforeEnd, afterStart, afterEnd, sameKind, sameText) -> 0/1
fn gs_sv_clamp(v:int, lo:int, hi:int) -> int =
  v < lo ? lo : (v > hi ? hi : v);

fn gs_source_view_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 != 0 ? (s2 == 0 ? (s3 == 0 ? 1 : 0) : 0) : 0 in
let m1 =
  s2 == 1 ? 0 :
  (s2 == 2 ? 2 :
  (s2 == 0 ? gs_sv_clamp(s1, 0, 2) :
  (s1 == 0 ? 1 : 2))) in
let m2 = gs_sv_clamp(s1, 0, s2) in
let m3 =
  s1 < s4 ? s2 : ((s1 + s3) - s4) in
let m4 =
  (s2 >= 0 ? ((s1 + s2) < s3 ? (s4 != 0 ? 1 : 0) : 0) : 0) != 0 ? (s1 + s2) : s1 in
let raw5 =
  s1 < s5 ? s1 :
  (s1 < s6 ? s3 : (s4 + (s1 - s6))) in
let m5 = gs_sv_clamp(raw5, 0, s2) in
let m6 =
  s1 != 0 ? 0 :
  (s2 != 0 ? 1 :
  (s3 != 0 ? 2 :
  (s4 != 0 ? 3 :
  (s5 != 0 ? 4 : 0)))) in
let m7 =
  s5 == 0 ? 0 :
  (s6 == 0 ? 0 :
  (s1 == s3 ? (s2 == s4 ? 1 : 0) : 0)) in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
