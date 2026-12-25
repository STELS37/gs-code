// Pure-GS Zero-Libc Core: gs_migration_elf_scanner_pure
// Deterministic ELF64 security validator (header/PHDR/DYNAMIC/NEEDED/INTERP)
// and repository scanner classification/normalization rules matching
// selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner.c.
// Reuses std/elf64_ehdr_check.gs.
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE):
//   s[0..2047]    : Input A bytes (0..255 each)
//   s[2048]       : magic 1296388913 ("MES1")
//   s[2049]       : op (1=elf64-sec-validate, 2=is-skip-dir, 3=classify-type, 4=can-resident, 5=normalize-reason, 99=selftest)
//   s[2050]       : lenA (0..2048)
//   s[2051]       : lenB (0..512)
//   s[2052]       : flags (must be 0)
//   s[2576..3087] : Input B bytes (0..255 each; result_type for op 4)
//   s[3200..3967] : Output bytes (normalized reason for op 5)
//   s[3968]       : ok (1=PASS/CLEAN, 0=FAIL/INSECURE)
//   s[3969]       : err_code (0=OK, <0=malformed ELF, >0=security bitmask or error)
//   s[3970]       : out_len
//   s[3971]       : aux0 (sec_flags / bool_res / selftest_passed)
//   s[3972]       : aux1 (phnum / selftest_total)
//   s[3973]       : aux2 (n_interp)
//   s[3974]       : aux3 (n_dynamic)
//   s[3975]       : aux4 (n_needed)
//   s[3976]       : aux5 (n_wx_load)
//   s[3977]       : aux6 (n_exec_stack)
//   s[3978]       : aux7 (n_load)

import std/elf64_ehdr_check

fn mes_magic() -> int = 1296388913;
fn mes_in_a() -> int = 0;
fn mes_in_b() -> int = 2576;
fn mes_out() -> int = 3200;

fn mes_b(s:ints, off:int) -> int =
  ints_get(s, off, 0) & 255;

fn mes_rd16le(s:ints, off:int) -> int =
  mes_b(s, off) + mes_b(s, off + 1) * 256;

fn mes_rd32le(s:ints, off:int) -> int =
  mes_b(s, off) +
  mes_b(s, off + 1) * 256 +
  mes_b(s, off + 2) * 65536 +
  mes_b(s, off + 3) * 16777216;

fn mes_rd32be(s:ints, off:int) -> int =
  mes_b(s, off) * 16777216 +
  mes_b(s, off + 1) * 65536 +
  mes_b(s, off + 2) * 256 +
  mes_b(s, off + 3);

fn mes_rd64le(s:ints, off:int) -> int =
  mes_rd32le(s, off) + mes_rd32le(s, off + 4) * 4294967296;

fn mes_set_hdr(s:ints, ok:int, err:int, olen:int, a0:int, a1:int) -> ints =
  let s0 = ints_set(s, 3968, ok) in
  let s1 = ints_set(s0, 3969, err) in
  let s2 = ints_set(s1, 3970, olen) in
  let s3 = ints_set(s2, 3971, a0) in
  ints_set(s3, 3972, a1);

fn mes_fail(s:ints, err:int) -> ints =
  let s0 = mes_set_hdr(s, 0, err, 0, 0, 0) in
  let s1 = ints_set(ints_set(ints_set(s0, 3973, 0), 3974, 0), 3975, 0) in
  ints_set(ints_set(ints_set(s1, 3976, 0), 3977, 0), 3978, 0);

fn mes_dyn_step(acc:int, i:int, s:ints, doff:int, dsize:int, la:int) -> int =
  let off = doff + i * 16 in
  (off + 16 > doff + dsize || off + 16 > la) ? acc :
  (mes_rd64le(s, off) == 1 ? acc + 1 : acc);

fn mes_phdr_dyn(s:ints, p_offset:int, p_filesz:int, la:int) -> ints =
  let s5 = ints_set(s, 3982, ints_get(s, 3982, 0) + 1) in
  (p_offset < 0 || p_filesz < 0 || p_offset > la || p_filesz > la - p_offset)
    ? ints_set(s5, 3986, -11)
    : ints_set(ints_set(s5, 3987, p_offset), 3988, p_filesz);

fn mes_inc_if(s:ints, cond:int, slot:int) -> ints =
  cond != 0 ? ints_set(s, slot, ints_get(s, slot, 0) + 1) : s;

fn mes_phdr_dyn_if(s:ints, p_type:int, p_offset:int, p_filesz:int, la:int) -> ints =
  p_type == 2 ? mes_phdr_dyn(s, p_offset, p_filesz, la) : s;

fn mes_phdr_step(s:ints, i:int, phoff:int, phent:int, la:int) -> ints =
  ints_get(s, 3986, 0) != 0 ? s :
  let off = phoff + i * phent in
  (off < 0 || off + 56 > la) ? ints_set(s, 3986, -10) :
  let p_type = mes_rd32le(s, off) in
  let p_flags = mes_rd32le(s, off + 4) in
  let p_offset = mes_rd64le(s, off + 8) in
  let p_filesz = mes_rd64le(s, off + 32) in
  mes_phdr_dyn_if(
    mes_inc_if(
      mes_inc_if(
        mes_inc_if(
          mes_inc_if(s, p_type == 1 ? 1 : 0, 3980),
          (p_type == 1 && (p_flags & 2) != 0 && (p_flags & 1) != 0) ? 1 : 0, 3984),
        p_type == 3 ? 1 : 0, 3981),
      (p_type == 1685382481 && (p_flags & 1) != 0) ? 1 : 0, 3985),
    p_type, p_offset, p_filesz, la);

fn mes_elf64_finish(s:ints, phnum:int, la:int) -> ints =
  let perr = ints_get(s, 3986, 0) in
  perr != 0 ? mes_fail(s, perr) :
  let n_load = ints_get(s, 3980, 0) in
  let n_interp = ints_get(s, 3981, 0) in
  let n_dyn = ints_get(s, 3982, 0) in
  let doff = ints_get(s, 3987, 0) in
  let dsize = ints_get(s, 3988, 0) in
  let ndyn = n_dyn > 0 ? dsize / 16 : 0 in
  let cap = ndyn > 128 ? 128 : ndyn in
  let n_need = cap > 0 ? iterate(mes_dyn_step, cap, 0, s, doff, dsize, la) : 0 in
  let n_wx = ints_get(s, 3984, 0) in
  let n_estk = ints_get(s, 3985, 0) in
  let fl = (n_interp > 0 ? 1 : 0) +
           (n_dyn > 0 ? 2 : 0) +
           (n_need > 0 ? 4 : 0) +
           (n_wx > 0 ? 8 : 0) +
           (n_estk > 0 ? 16 : 0) in
  let s0 = mes_set_hdr(s, fl == 0 ? 1 : 0, fl, 0, fl, phnum) in
  let s1 = ints_set(ints_set(ints_set(s0, 3973, n_interp), 3974, n_dyn), 3975, n_need) in
  ints_set(ints_set(ints_set(s1, 3976, n_wx), 3977, n_estk), 3978, n_load);

fn mes_elf64_sec_validate(s:ints, la:int) -> ints =
  la < 64 ? mes_fail(s, -1) :
  let eh_rc = elf64_ehdr_validate(mes_rd32be(s, 0), mes_b(s, 4), mes_b(s, 5), mes_rd16le(s, 52), la) in
  eh_rc != 0 ? mes_fail(s, eh_rc) :
  mes_b(s, 5) != 1 ? mes_fail(s, -6) :
  let phoff = mes_rd64le(s, 32) in
  let phent = mes_rd16le(s, 54) in
  let phnum = mes_rd16le(s, 56) in
  (phnum > 0 && (phent < 56 || phoff < 64 || phoff > la || phnum > 64 || phoff + phnum * phent > la))
    ? mes_fail(s, -7)
    : (
      let c0 = ints_set(ints_set(ints_set(ints_set(s, 3980, 0), 3981, 0), 3982, 0), 3983, 0) in
      let c1 = ints_set(ints_set(ints_set(ints_set(c0, 3984, 0), 3985, 0), 3986, 0), 3987, 0) in
      let c2 = ints_set(c1, 3988, 0) in
      let res = phnum > 0 ? iterate(mes_phdr_step, phnum, c2, phoff, phent, la) : c2 in
      mes_elf64_finish(res, phnum, la)
    );

fn mes_eq3(s:ints, o:int, l:int, a:int, b:int, c:int) -> int =
  (l == 3 && mes_b(s, o) == a && mes_b(s, o + 1) == b && mes_b(s, o + 2) == c) ? 1 : 0;

fn mes_eq4(s:ints, o:int, l:int, a:int, b:int, c:int, d:int) -> int =
  (l == 4 && mes_b(s, o) == a && mes_b(s, o + 1) == b && mes_b(s, o + 2) == c && mes_b(s, o + 3) == d) ? 1 : 0;

fn mes_eq5(s:ints, o:int, l:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (l == 5 && mes_b(s, o) == a && mes_b(s, o + 1) == b && mes_b(s, o + 2) == c && mes_b(s, o + 3) == d && mes_b(s, o + 4) == e) ? 1 : 0;

fn mes_is_dot_cache(s:ints, o:int, l:int) -> int =
  (l == 6 && mes_b(s, o) == 46 && mes_b(s, o+1) == 99 && mes_b(s, o+2) == 97 &&
   mes_b(s, o+3) == 99 && mes_b(s, o+4) == 104 && mes_b(s, o+5) == 101) ? 1 : 0;

fn mes_is_coverage(s:ints, o:int, l:int) -> int =
  (l == 8 && mes_b(s, o) == 99 && mes_b(s, o+1) == 111 && mes_b(s, o+2) == 118 && mes_b(s, o+3) == 101 &&
   mes_b(s, o+4) == 114 && mes_b(s, o+5) == 97 && mes_b(s, o+6) == 103 && mes_b(s, o+7) == 101) ? 1 : 0;

fn mes_is_node_modules(s:ints, o:int, l:int) -> int =
  (l == 12 && mes_b(s, o) == 110 && mes_b(s, o+1) == 111 && mes_b(s, o+2) == 100 && mes_b(s, o+3) == 101 &&
   mes_b(s, o+4) == 95 && mes_b(s, o+5) == 109 && mes_b(s, o+6) == 111 && mes_b(s, o+7) == 100 &&
   mes_b(s, o+8) == 117 && mes_b(s, o+9) == 108 && mes_b(s, o+10) == 101 && mes_b(s, o+11) == 115) ? 1 : 0;

fn mes_is_pycache(s:ints, o:int, l:int) -> int =
  (l == 11 && mes_b(s, o) == 95 && mes_b(s, o+1) == 95 && mes_b(s, o+2) == 112 && mes_b(s, o+3) == 121 &&
   mes_b(s, o+4) == 99 && mes_b(s, o+5) == 97 && mes_b(s, o+6) == 99 && mes_b(s, o+7) == 104 &&
   mes_b(s, o+8) == 101 && mes_b(s, o+9) == 95 && mes_b(s, o+10) == 95) ? 1 : 0;

fn mes_is_skip_dir_val(s:ints, o:int, l:int) -> int =
  (mes_eq4(s, o, l, 46, 103, 105, 116) == 1 ||
   mes_eq4(s, o, l, 100, 105, 115, 116) == 1 ||
   mes_eq5(s, o, l, 98, 117, 105, 108, 100) == 1 ||
   mes_eq5(s, o, l, 46, 118, 101, 110, 118) == 1 ||
   mes_eq4(s, o, l, 118, 101, 110, 118) == 1 ||
   mes_eq5(s, o, l, 46, 110, 101, 120, 116) == 1 ||
   mes_eq3(s, o, l, 111, 117, 116) == 1 ||
   mes_is_dot_cache(s, o, l) == 1 ||
   mes_is_coverage(s, o, l) == 1 ||
   mes_is_node_modules(s, o, l) == 1 ||
   mes_is_pycache(s, o, l) == 1) ? 1 : 0;

fn mes_is_supported_type(s:ints, o:int, l:int) -> int =
  (mes_eq3(s, o, l, 105, 110, 116) == 1 ||
   mes_eq4(s, o, l, 98, 111, 111, 108) == 1 ||
   mes_eq4(s, o, l, 116, 101, 120, 116) == 1 ||
   mes_eq4(s, o, l, 105, 110, 116, 115) == 1) ? 1 : 0;

fn mes_is_res_type(s:ints, o:int, l:int) -> int =
  (mes_eq3(s, o, l, 105, 110, 116) == 1 ||
   mes_eq4(s, o, l, 98, 111, 111, 108) == 1 ||
   mes_eq4(s, o, l, 105, 110, 116, 115) == 1) ? 1 : 0;

fn mes_csv_step(s:ints, i:int, la:int) -> ints =
  let ch = i < la ? mes_b(s, i) : 44 in
  ch != 44 ? s :
  let st = ints_get(s, 3980, 0) in
  let tl = i - st in
  let ht = mes_eq4(s, st, tl, 116, 101, 120, 116) == 1 ? 1 : ints_get(s, 3981, 0) in
  let hi = mes_eq4(s, st, tl, 105, 110, 116, 115) == 1 ? 1 : ints_get(s, 3982, 0) in
  ints_set(ints_set(ints_set(s, 3980, i + 1), 3981, ht), 3982, hi);

fn mes_can_resident(s:ints, la:int, lb:int) -> ints =
  mes_is_res_type(s, mes_in_b(), lb) == 0 ? mes_set_hdr(s, 1, 0, 0, 0, 0) :
  let s0 = ints_set(ints_set(ints_set(s, 3980, 0), 3981, 0), 3982, 0) in
  let s1 = iterate(mes_csv_step, la + 1, s0, la) in
  let ht = ints_get(s1, 3981, 0) in
  let hi = ints_get(s1, 3982, 0) in
  mes_set_hdr(s1, 1, 0, 0, ht != hi ? 1 : 0, ht * 2 + hi);

fn mes_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

fn mes_norm_put2(s:ints, ol:int, c:int) -> ints =
  let s1 = ints_set(s, mes_out() + ol, 32) in
  let s2 = ints_set(s1, mes_out() + ol + 1, c) in
  ints_set(ints_set(ints_set(s2, 3980, ol + 2), 3981, 0), 3982, 1);

fn mes_norm_put1(s:ints, ol:int, c:int) -> ints =
  let s1 = ints_set(s, mes_out() + ol, c) in
  ints_set(ints_set(ints_set(s1, 3980, ol + 1), 3981, 0), 3982, 1);

fn mes_norm_step(s:ints, i:int) -> ints =
  let c = mes_b(s, i) in
  let ws = mes_is_ws(c) in
  let st = ints_get(s, 3982, 0) in
  let ol = ints_get(s, 3980, 0) in
  let pw = ints_get(s, 3981, 0) in
  (ws == 1 && st == 0) ? s :
  (ws == 1 && st == 1) ? ints_set(s, 3981, 1) :
  (pw == 1 && ol < 766) ? mes_norm_put2(s, ol, c) :
  ol < 767 ? mes_norm_put1(s, ol, c) : s;

fn mes_put_unknown(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 3200, 117), 3201, 110), 3202, 107), 3203, 110) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, 3204, 111), 3205, 119), 3206, 110), 3207, 45) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 3208, 98), 3209, 108), 3210, 111), 3211, 99) in
  let s3 = ints_set(ints_set(ints_set(s2, 3212, 107), 3213, 101), 3214, 114) in
  mes_set_hdr(s3, 1, 0, 15, 15, 0);

fn mes_normalize_reason(s:ints, la:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, 3980, 0), 3981, 0), 3982, 0) in
  let s1 = iterate(mes_norm_step, la, s0) in
  let ol = ints_get(s1, 3980, 0) in
  ol == 0 ? mes_put_unknown(s1) : mes_set_hdr(s1, 1, 0, ol, ol, 0);

fn mes_zero_step(s:ints, i:int) -> ints = ints_set(s, i, 0);

fn mes_make_min_elf64(s:ints) -> ints =
  let z = iterate(mes_zero_step, 128, s) in
  let s0 = ints_set(ints_set(ints_set(ints_set(z, 0, 127), 1, 69), 2, 76), 3, 70) in
  let s1 = ints_set(ints_set(ints_set(s0, 4, 2), 5, 1), 6, 1) in
  let s2 = ints_set(ints_set(s1, 16, 2), 18, 62) in
  let s3 = ints_set(ints_set(ints_set(s2, 32, 64), 52, 64), 54, 56) in
  let s4 = ints_set(s3, 56, 1) in
  ints_set(ints_set(s4, 64, 1), 68, 5);

fn mes_selftest(s:ints) -> ints =
  let e1 = mes_make_min_elf64(s) in
  let r1 = mes_elf64_sec_validate(e1, 120) in
  let p1 = (ints_get(r1, 3968, 0) == 1 && ints_get(r1, 3969, 0) == 0 && ints_get(r1, 3978, 0) == 1) ? 1 : 0 in
  let r2 = mes_elf64_sec_validate(ints_set(e1, 68, 7), 120) in
  let p2 = (ints_get(r2, 3968, 0) == 0 && (ints_get(r2, 3969, 0) & 8) != 0) ? 1 : 0 in
  let r3 = mes_elf64_sec_validate(ints_set(e1, 64, 3), 120) in
  let p3 = (ints_get(r3, 3968, 0) == 0 && (ints_get(r3, 3969, 0) & 1) != 0 && ints_get(r3, 3973, 0) == 1) ? 1 : 0 in
  let r4 = mes_elf64_sec_validate(e1, 32) in
  let p4 = (ints_get(r4, 3968, 0) == 0 && ints_get(r4, 3969, 0) == -1) ? 1 : 0 in
  let r5 = mes_elf64_sec_validate(ints_set(e1, 0, 0), 120) in
  let p5 = (ints_get(r5, 3968, 0) == 0 && ints_get(r5, 3969, 0) == -2) ? 1 : 0 in
  let t1 = ints_set(ints_set(ints_set(r5, 0, 105), 1, 110), 2, 116) in
  let p6 = (mes_is_supported_type(t1, 0, 3) == 1 && mes_is_supported_type(ints_set(t1, 0, 109), 0, 3) == 0) ? 1 : 0 in
  let d1 = ints_set(ints_set(ints_set(ints_set(t1, 0, 46), 1, 103), 2, 105), 3, 116) in
  let p7 = (mes_is_skip_dir_val(d1, 0, 4) == 1 && mes_is_skip_dir_val(d1, 0, 3) == 0) ? 1 : 0 in
  let r8 = mes_normalize_reason(d1, 0) in
  let p8 = ints_get(r8, 3970, 0) == 15 ? 1 : 0 in
  let passed = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 in
  mes_set_hdr(r8, passed == 8 ? 1 : 0, passed == 8 ? 0 : 1, 0, passed, 8);

fn mes_dispatch(s:ints) -> ints =
  ints_len(s) < 4096 ? mes_fail(s, 1) :
  ints_get(s, 2048, 0) != mes_magic() ? mes_fail(s, 1) :
  let op = ints_get(s, 2049, 0) in
  let la = ints_get(s, 2050, 0) in
  let lb = ints_get(s, 2051, 0) in
  let fl = ints_get(s, 2052, 0) in
  fl != 0 ? mes_fail(s, 1) :
  (la < 0 || la > 2048 || lb < 0 || lb > 512) ? mes_fail(s, 2) :
  op == 1 ? mes_elf64_sec_validate(s, la) :
  op == 2 ? mes_set_hdr(s, 1, 0, 0, mes_is_skip_dir_val(s, mes_in_a(), la), 0) :
  op == 3 ? mes_set_hdr(s, 1, 0, 0, mes_is_supported_type(s, mes_in_a(), la), 0) :
  op == 4 ? mes_can_resident(s, la, lb) :
  op == 5 ? mes_normalize_reason(s, la) :
  op == 99 ? mes_selftest(s) :
  mes_fail(s, 1);

fn main(s:ints) -> ints = mes_dispatch(s);
