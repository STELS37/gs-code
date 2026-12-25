// Pure-GS Zero-Libc ELF64 Header & Program Header Validator (C-FREEZE: zero C).
// Non-recursive mirror of check_elf64_buf() across 260/260 scripts/zero-libc-generators/*.c.
// Input:  buf[0]=sz, [1..4]=magic, [5]=class, [6]=data, [7]=e_machine, [8]=phoff,
//         [9]=phentsize, [10]=phnum, [11]=got, [12..12+phnum-1]=p_type (up to 16 phdrs).
// Output: buf[0]=ok(1/0), buf[1]=has_load, buf[2]=has_interp, buf[3]=has_dyn, buf[4]=err_mask.

fn ph_step(buf: ints, i: int, phnum: int, st: int) -> int =
  (i >= phnum) ? st : (
    let pt = ints_get(buf, 12 + i, 0) in
    let l = (pt == 1) ? 1 : 0 in
    let n = (pt == 3) ? 2 : 0 in
    let d = (pt == 2) ? 4 : 0 in
    st | l | n | d
  );

fn ph_4(buf: ints, i: int, phnum: int, st: int) -> int =
  ph_step(buf, i + 3, phnum, ph_step(buf, i + 2, phnum, ph_step(buf, i + 1, phnum, ph_step(buf, i, phnum, st))));

fn ph_16(buf: ints, phnum: int) -> int =
  ph_4(buf, 12, phnum, ph_4(buf, 8, phnum, ph_4(buf, 4, phnum, ph_4(buf, 0, phnum, 0))));

fn zlg_elf64_hdr_kernel(buf: ints) -> ints =
  let sz = ints_get(buf, 0, 0) in
  let m0 = (sz < 64) ? 1 : 0 in
  let m1 = (ints_get(buf, 1, 0) != 127 || ints_get(buf, 2, 0) != 69 || ints_get(buf, 3, 0) != 76 || ints_get(buf, 4, 0) != 70) ? 2 : 0 in
  let m2 = (ints_get(buf, 5, 0) != 2 || ints_get(buf, 6, 0) != 1) ? 4 : 0 in
  let m3 = (ints_get(buf, 7, 0) != 62) ? 8 : 0 in
  let phoff = ints_get(buf, 8, 0) in
  let phentsize = ints_get(buf, 9, 0) in
  let phnum = ints_get(buf, 10, 0) in
  let got = ints_get(buf, 11, 0) in
  let bounds_ok = (phentsize >= 56 && phnum > 0 && phnum <= 16 && phoff >= 0 && phoff + phentsize * phnum <= got) ? 1 : 0 in
  let m4 = (bounds_ok == 0) ? 16 : 0 in
  let st = (bounds_ok == 1) ? ph_16(buf, phnum) : 0 in
  let has_load = st & 1 in
  let has_interp = (st / 2) & 1 in
  let has_dyn = (st / 4) & 1 in
  let m5 = (has_load == 0) ? 32 : 0 in
  let m6 = (has_interp == 1) ? 64 : 0 in
  let m7 = (has_dyn == 1) ? 128 : 0 in
  let mask = m0 | m1 | m2 | m3 | m4 | m5 | m6 | m7 in
  let ok = (mask == 0) ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(buf, 0, ok), 1, has_load), 2, has_interp), 3, has_dyn), 4, mask);
