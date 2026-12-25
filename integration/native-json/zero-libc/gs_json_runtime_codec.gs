// Pure-GS replacement for gs_json_runtime_codec.c (C-FREEZE: zero C).
// Non-recursive bounded JSON structural & string validator.
// Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   buf[0]=byte_len, buf[1..byte_len]=JSON bytes (up to 60 bytes)
//   out[0]=0 VALID / 1 INVALID (code in out[1]: 1=len, 2=unbalanced, 3=bad_str, 4=bad_char)
//   out[2]=max_depth_seen

// Track state packed: valid (bit0..1), in_str (bit2), esc (bit3), depth (shifted <<4), maxd (shifted <<12)
fn jc_step(buf: ints, i: int, n: int, st: int) -> int =
  (i >= n || (st & 3) != 0) ? st :
  (let c = ints_get(buf, 1 + i, 0) in
   let in_str = (st >> 2) & 1 in
   let esc = (st >> 3) & 1 in
   let d = (st >> 4) & 255 in
   let md = (st >> 12) & 255 in
   in_str == 1 ?
     (esc == 1 ?
       ((c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117)
         ? (4 | (d << 4) | (md << 12)) : 3) :
       (c < 32 ? 3 :
        (c == 92 ? (12 | (d << 4) | (md << 12)) :
         (c == 34 ? ((d << 4) | (md << 12)) : st)))) :
   (c == 34 ? (4 | (d << 4) | (md << 12)) :
    ((c == 123 || c == 91) ?
      (let nd = d + 1 in
       let nmd = nd > md ? nd : md in
       (nd > 64) ? 2 : ((nd << 4) | (nmd << 12))) :
     ((c == 125 || c == 93) ?
       (d == 0 ? 2 : (((d - 1) << 4) | (md << 12))) :
      ((c < 32 && c != 9 && c != 10 && c != 13) ? 4 : st)))));

fn jc_step4(buf: ints, i: int, n: int, st: int) -> int =
  let s1 = jc_step(buf, i, n, st) in
  let s2 = jc_step(buf, i + 1, n, s1) in
  let s3 = jc_step(buf, i + 2, n, s2) in
  jc_step(buf, i + 3, n, s3);

fn jc_step16(buf: ints, i: int, n: int, st: int) -> int =
  let s1 = jc_step4(buf, i, n, st) in
  let s2 = jc_step4(buf, i + 4, n, s1) in
  let s3 = jc_step4(buf, i + 8, n, s2) in
  jc_step4(buf, i + 12, n, s3);

fn jc_step64(buf: ints, n: int) -> int =
  let s1 = jc_step16(buf, 0, n, 0) in
  let s2 = jc_step16(buf, 16, n, s1) in
  let s3 = jc_step16(buf, 32, n, s2) in
  jc_step16(buf, 48, n, s3);

fn gs_json_runtime_codec(buf: ints) -> ints =
  let n = ints_get(buf, 0, -1) in
  (n <= 0 || n > 60) ? ints_set(ints_set(buf, 0, 1), 1, 1) :
  (let st = jc_step64(buf, n) in
   let err = st & 3 in
   let in_str = (st >> 2) & 1 in
   let d = (st >> 4) & 255 in
   let md = (st >> 12) & 255 in
   err != 0 ? ints_set(ints_set(buf, 0, 1), 1, err) :
   (in_str != 0 ? ints_set(ints_set(buf, 0, 1), 1, 3) :
    (d != 0 ? ints_set(ints_set(buf, 0, 1), 1, 2) :
     ints_set(ints_set(ints_set(buf, 0, 0), 1, 0), 2, md))));
