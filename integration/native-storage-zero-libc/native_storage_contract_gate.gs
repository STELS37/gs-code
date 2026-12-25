// Pure-GS replacement for native_storage_contract_gate.c (C-FREEZE: zero C).
// Validates GSRP little-endian 24-byte row-page header & strictly increasing row entries.
// Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   buf[0]=total_len, buf[1..total_len]=raw page bytes (up to 60 bytes)
//   out[0]=0 OK / 1 err (code in out[1]: 1=short, 2=magic, 3=version, 4=len, 5=cap, 6=flags, 7=rows)
//   out[2]=row_count, out[3]=payload_len

fn st_err(buf: ints, code: int) -> ints =
  ints_set(ints_set(buf, 0, 1), 1, code);

fn st_u16(buf: ints, off: int) -> int =
  (ints_get(buf, off, 0) & 255) + ((ints_get(buf, off + 1, 0) & 255) << 8);

fn st_u32(buf: ints, off: int) -> int =
  (ints_get(buf, off, 0) & 255) +
  ((ints_get(buf, off + 1, 0) & 255) << 8) +
  ((ints_get(buf, off + 2, 0) & 255) << 16) +
  ((ints_get(buf, off + 3, 0) & 255) << 24);

// Walk one row entry: state packed as (pos >= 0), prev_id passed separately via ints_get at buf[pos]
fn st_row_step(buf: ints, pos: int, end_p: int, rem: int, prev_id: int) -> int =
  (rem <= 0 || pos < 0) ? pos :
  ((pos + 8 > end_p) ? -1 :
   (let rid = st_u32(buf, 1 + pos) in
    let vlen = st_u16(buf, 1 + pos + 4) in
    let rsv = st_u16(buf, 1 + pos + 6) in
    (rsv != 0 || rid <= prev_id || pos + 8 + vlen > end_p) ? -1 : (pos + 8 + vlen)));

fn st_walk4(buf: ints, pos: int, end_p: int, rc: int) -> int =
  let p1 = st_row_step(buf, pos, end_p, rc, -1) in
  let id1 = (rc >= 1 && p1 >= 0) ? st_u32(buf, 1 + pos) : -1 in
  let p2 = st_row_step(buf, p1, end_p, rc - 1, id1) in
  let id2 = (rc >= 2 && p2 >= 0) ? st_u32(buf, 1 + p1) : id1 in
  let p3 = st_row_step(buf, p2, end_p, rc - 2, id2) in
  let id3 = (rc >= 3 && p3 >= 0) ? st_u32(buf, 1 + p2) : id2 in
  let p4 = st_row_step(buf, p3, end_p, rc - 3, id3) in
  (rc > 4 || p4 != end_p) ? -1 : p4;

fn native_storage_contract_gate(buf: ints) -> ints =
  let total = ints_get(buf, 0, -1) in
  (total < 24 || total > 60) ? st_err(buf, 1) :
  (let m0 = ints_get(buf, 1, 0) in
   let m1 = ints_get(buf, 2, 0) in
   let m2 = ints_get(buf, 3, 0) in
   let m3 = ints_get(buf, 4, 0) in
   (m0 != 80 || m1 != 82 || m2 != 83 || m3 != 71) ? st_err(buf, 2) :
   (let ver = st_u16(buf, 5) in
    let rc = st_u16(buf, 7) in
    let plen = st_u32(buf, 9) in
    let cap = st_u32(buf, 13) in
    let flg = st_u32(buf, 17) in
    ver != 1 ? st_err(buf, 3) :
    (plen != (total - 24) ? st_err(buf, 4) :
     (total > cap ? st_err(buf, 5) :
      (flg != 0 ? st_err(buf, 6) :
       (let ok_end = rc == 0 ? (plen == 0 ? 24 : -1) : st_walk4(buf, 24, total, rc) in
        ok_end < 0 ? st_err(buf, 7) :
        (let b0 = ints_set(buf, 0, 0) in
         let b1 = ints_set(b0, 1, 0) in
         let b2 = ints_set(b1, 2, rc) in
         ints_set(b2, 3, plen))))))));
