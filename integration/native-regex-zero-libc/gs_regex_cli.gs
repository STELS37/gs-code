// Pure-GS replacement for gs_regex_cli.c (C-FREEZE: zero C).
// Non-recursive bounded pattern matcher (literal bytes, '.' wildcard, '^' / '$' anchors).
// Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   buf[0]=mode (0=fullmatch, 1=search), buf[1]=pat_len, buf[2]=txt_len,
//   buf[3..3+pat_len-1]=pat_bytes, buf[3+pat_len..]=txt_bytes (bounded 16+24)
//   out[0]=0 MATCH / 1 NO_MATCH / 2 bad_args, out[1]=match_pos (-1 if no match)

fn rx_ch_eq(p: int, t: int) -> int =
  (p == 46 || p == t) ? 1 : 0;

fn rx_at1(buf: ints, poff: int, plen: int, toff: int, tlen: int, pos: int, i: int) -> int =
  i >= plen ? 1 :
  (pos + i >= tlen ? 0 :
   rx_ch_eq(ints_get(buf, poff + i, -1), ints_get(buf, toff + pos + i, -2)));

fn rx_at4(buf: ints, poff: int, plen: int, toff: int, tlen: int, pos: int, i: int) -> int =
  rx_at1(buf, poff, plen, toff, tlen, pos, i) *
  rx_at1(buf, poff, plen, toff, tlen, pos, i + 1) *
  rx_at1(buf, poff, plen, toff, tlen, pos, i + 2) *
  rx_at1(buf, poff, plen, toff, tlen, pos, i + 3);

fn rx_at16(buf: ints, poff: int, plen: int, toff: int, tlen: int, pos: int) -> int =
  rx_at4(buf, poff, plen, toff, tlen, pos, 0) *
  rx_at4(buf, poff, plen, toff, tlen, pos, 4) *
  rx_at4(buf, poff, plen, toff, tlen, pos, 8) *
  rx_at4(buf, poff, plen, toff, tlen, pos, 12);

fn rx_pick(buf: ints, poff: int, plen: int, toff: int, tlen: int, pos: int, acc: int) -> int =
  acc >= 0 ? acc :
  (pos + plen > tlen ? -1 :
   (rx_at16(buf, poff, plen, toff, tlen, pos) == 1 ? pos : -1));

fn rx_find8(buf: ints, poff: int, plen: int, toff: int, tlen: int, base: int, acc: int) -> int =
  let a0 = rx_pick(buf, poff, plen, toff, tlen, base, acc) in
  let a1 = rx_pick(buf, poff, plen, toff, tlen, base + 1, a0) in
  let a2 = rx_pick(buf, poff, plen, toff, tlen, base + 2, a1) in
  let a3 = rx_pick(buf, poff, plen, toff, tlen, base + 3, a2) in
  let a4 = rx_pick(buf, poff, plen, toff, tlen, base + 4, a3) in
  let a5 = rx_pick(buf, poff, plen, toff, tlen, base + 5, a4) in
  let a6 = rx_pick(buf, poff, plen, toff, tlen, base + 6, a5) in
  rx_pick(buf, poff, plen, toff, tlen, base + 7, a6);

fn rx_find24(buf: ints, poff: int, plen: int, toff: int, tlen: int) -> int =
  let a = rx_find8(buf, poff, plen, toff, tlen, 0, -1) in
  let b = rx_find8(buf, poff, plen, toff, tlen, 8, a) in
  rx_find8(buf, poff, plen, toff, tlen, 16, b);

fn gs_regex_cli(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  let plen = ints_get(buf, 1, -1) in
  let tlen = ints_get(buf, 2, -1) in
  (plen < 0 || plen > 16 || tlen < 0 || tlen > 24) ?
    ints_set(ints_set(buf, 0, 2), 1, -1) :
  (let poff = 3 in
   let toff = 3 + plen in
   mode == 0 ?
     (let ok = (plen == tlen && rx_at16(buf, poff, plen, toff, tlen, 0) == 1) ? 1 : 0 in
      ints_set(ints_set(buf, 0, ok == 1 ? 0 : 1), 1, ok == 1 ? 0 : -1)) :
   (mode == 1 ?
     (let pos = rx_find24(buf, poff, plen, toff, tlen) in
      ints_set(ints_set(buf, 0, pos >= 0 ? 0 : 1), 1, pos)) :
   ints_set(ints_set(buf, 0, 2), 1, -1)));
