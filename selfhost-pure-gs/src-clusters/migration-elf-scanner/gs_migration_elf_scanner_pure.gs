// Pure-GS Zero-Libc Core: gs_migration_elf_scanner_pure
// Full differential-parity ELF64 security validator and repository scanner
// pure core matching selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner.c.
// Reuses std/elf64_ehdr_check.gs.
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE):
//   s[0..2047]    : Input A bytes (0..255 each)
//   s[2048]       : magic 1296388913 ("MES1")
//   s[2049]       : op (1..14, 99=selftest)
//     1  = elf64-sec-validate (A=ELF64 bytes -> ok/err bitmask + aux0..aux7)
//     2  = is-skip-dir (A=dir name -> aux0=0/1; all 11 DEFAULT_SKIP_DIRS)
//     3  = classify-type (A=type name -> aux0=0/1; int/bool/text/ints)
//     4  = can-resident (A=params_csv, B=result_type -> aux0=0/1, aux1=has_text*2+has_ints)
//     5  = normalize-reason (A=reason -> normalized bytes in out, out_len)
//     6  = is-py-file (A=path -> aux0=0/1)
//     7  = is-ts-file (A=path -> aux0=0/1)
//     8  = count-funcs (A=source, lenB=is_py(0/1) -> aux0=count; err=3 if lenB>1)
//     9  = scan-parse-u64 (A=decimal str -> ok=1,aux0=val 0..1024; else ok=0,err=3)
//     10 = join-path (A=dir, B=name -> joined path in out, out_len; err=3 if >=512)
//     11 = c-cmp (A, B -> aux0=-1|0|1 unsigned byte lex compare)
//     12 = ends-with (A=str, B=suffix -> aux0=0/1)
//     13 = is-ident-char (A[0] -> aux0=0/1; err=3 if lenA<1)
//     14 = classify-file (A=path -> aux0=0(other)|1(py)|2(ts), aux1=0|1(scanned))
//     99 = selftest (returns ok=1, aux0=passed, aux1=total)
//   s[2050]       : lenA (0..2048)
//   s[2051]       : lenB (0..512)
//   s[2052]       : flags (must be 0)
//   s[2576..3087] : Input B bytes (0..255 each)
//   s[3200..3967] : Output bytes (max 768 bytes)
//   s[3968]       : ok (1=PASS/CLEAN, 0=FAIL/INSECURE)
//   s[3969]       : err_code (0=OK, <0=malformed ELF, >0=security bitmask or error)
//   s[3970]       : out_len
//   s[3971]       : aux0
//   s[3972]       : aux1
//   s[3973..3978] : aux2..aux7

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

// === op 1: elf64-sec-validate ===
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

// === String equality helpers ===
fn mes_eq3(s:ints, o:int, l:int, a:int, b:int, c:int) -> int =
  (l == 3 && mes_b(s, o) == a && mes_b(s, o + 1) == b && mes_b(s, o + 2) == c) ? 1 : 0;

fn mes_eq4(s:ints, o:int, l:int, a:int, b:int, c:int, d:int) -> int =
  (l == 4 && mes_b(s, o) == a && mes_b(s, o + 1) == b && mes_b(s, o + 2) == c && mes_b(s, o + 3) == d) ? 1 : 0;

fn mes_eq5(s:ints, o:int, l:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (l == 5 && mes_b(s, o) == a && mes_b(s, o + 1) == b && mes_b(s, o + 2) == c && mes_b(s, o + 3) == d && mes_b(s, o + 4) == e) ? 1 : 0;

// === op 2: is-skip-dir (11 exact DEFAULT_SKIP_DIRS) ===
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

// === op 3: classify-type ===
fn mes_is_supported_type(s:ints, o:int, l:int) -> int =
  (mes_eq3(s, o, l, 105, 110, 116) == 1 ||
   mes_eq4(s, o, l, 98, 111, 111, 108) == 1 ||
   mes_eq4(s, o, l, 116, 101, 120, 116) == 1 ||
   mes_eq4(s, o, l, 105, 110, 116, 115) == 1) ? 1 : 0;

// === op 4: can-resident ===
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

// === op 5: normalize-reason ===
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

// === op 6/7/14: is-py-file, is-ts-file, classify-file ===
fn mes_is_py_file(s:ints, o:int, l:int) -> int =
  l >= 3 && mes_b(s, o + l - 3) == 46 && mes_b(s, o + l - 2) == 112 && mes_b(s, o + l - 1) == 121 ? 1 : 0;

fn mes_is_ts_file(s:ints, o:int, l:int) -> int =
  (l >= 3 && mes_b(s, o + l - 3) == 46 && mes_b(s, o + l - 2) == 116 && mes_b(s, o + l - 1) == 115) ? 1 :
  (l >= 4 && mes_b(s, o + l - 4) == 46 && mes_b(s, o + l - 2) == 116 && mes_b(s, o + l - 1) == 115 &&
   (mes_b(s, o + l - 3) == 109 || mes_b(s, o + l - 3) == 99)) ? 1 :
  (l >= 4 && mes_b(s, o + l - 4) == 46 && mes_b(s, o + l - 3) == 116 && mes_b(s, o + l - 2) == 115 &&
   mes_b(s, o + l - 1) == 120) ? 1 : 0;

fn mes_classify_file(s:ints, la:int) -> ints =
  let py = mes_is_py_file(s, mes_in_a(), la) in
  let ts = py == 1 ? 0 : mes_is_ts_file(s, mes_in_a(), la) in
  let kind = py == 1 ? 1 : (ts == 1 ? 2 : 0) in
  mes_set_hdr(s, 1, 0, 0, kind, kind > 0 ? 1 : 0);

// === op 13: is-ident-char ===
fn mes_is_ident_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

// === op 8: count-funcs (exact match to gs_migration_elf_scanner.c:230-263) ===
fn mes_skip_ht_step(pos:int, i:int, s:ints, end_pos:int) -> int =
  pos >= end_pos ? pos :
  let c = mes_b(s, pos) in
  (c == 32 || c == 9) ? pos + 1 : pos;

fn mes_skip_ht(s:ints, start:int, end_pos:int) -> int =
  start >= end_pos ? start : iterate(mes_skip_ht_step, end_pos - start, start, s, end_pos);

fn mes_match_py_line(s:ints, i:int, end_pos:int) -> int =
  end_pos - i < 5 ? 0 :
  (mes_b(s, i) == 100 && mes_b(s, i + 1) == 101 && mes_b(s, i + 2) == 102 &&
   (mes_b(s, i + 3) == 32 || mes_b(s, i + 3) == 9))
    ? (
      let j = mes_skip_ht(s, i + 4, end_pos) in
      (j < end_pos && mes_is_ident_char(mes_b(s, j)) == 1) ? 1 : 0
    )
    : 0;

fn mes_match_ts_line(s:ints, i:int, end_pos:int) -> int =
  let j = (end_pos - i >= 7 &&
           mes_b(s, i) == 101 && mes_b(s, i+1) == 120 && mes_b(s, i+2) == 112 &&
           mes_b(s, i+3) == 111 && mes_b(s, i+4) == 114 && mes_b(s, i+5) == 116 &&
           mes_b(s, i+6) == 32)
    ? mes_skip_ht(s, i + 7, end_pos)
    : i in
  end_pos - j < 9 ? 0 :
  (mes_b(s, j) == 102 && mes_b(s, j+1) == 117 && mes_b(s, j+2) == 110 &&
   mes_b(s, j+3) == 99 && mes_b(s, j+4) == 116 && mes_b(s, j+5) == 105 &&
   mes_b(s, j+6) == 111 && mes_b(s, j+7) == 110 &&
   (mes_b(s, j+8) == 32 || mes_b(s, j+8) == 9))
    ? (
      let k = mes_skip_ht(s, j + 9, end_pos) in
      (k < end_pos && mes_is_ident_char(mes_b(s, k)) == 1) ? 1 : 0
    )
    : 0;

fn mes_cf_step(s:ints, i:int, la:int, is_py:int) -> ints =
  let c = i < la ? mes_b(s, i) : 10 in
  c != 10 ? s :
  let st = ints_get(s, 3980, 0) in
  let first = mes_skip_ht(s, st, i) in
  let hit = is_py == 1 ? mes_match_py_line(s, first, i) : mes_match_ts_line(s, first, i) in
  let cnt = ints_get(s, 3981, 0) + hit in
  ints_set(ints_set(s, 3980, i + 1), 3981, cnt);

fn mes_count_funcs(s:ints, la:int, is_py:int) -> ints =
  (is_py != 0 && is_py != 1) ? mes_fail(s, 3) :
  let s0 = ints_set(ints_set(s, 3980, 0), 3981, 0) in
  let s1 = iterate(mes_cf_step, la + 1, s0, la, is_py) in
  let cnt = ints_get(s1, 3981, 0) in
  mes_set_hdr(s1, 1, 0, 0, cnt, 0);

// === op 9: scan-parse-u64 (0..1024 strict decimal) ===
fn mes_parse_u64_step(s:ints, i:int) -> ints =
  ints_get(s, 3981, 0) != 0 ? s :
  let c = mes_b(s, i) in
  (c < 48 || c > 57) ? ints_set(s, 3981, 1) :
  let v = ints_get(s, 3980, 0) * 10 + (c - 48) in
  v > 1024 ? ints_set(s, 3981, 1) :
  ints_set(s, 3980, v);

fn mes_scan_parse_u64(s:ints, la:int) -> ints =
  la <= 0 ? mes_fail(s, 3) :
  let s0 = ints_set(ints_set(s, 3980, 0), 3981, 0) in
  let s1 = iterate(mes_parse_u64_step, la, s0) in
  ints_get(s1, 3981, 0) != 0 ? mes_fail(s1, 3) :
  mes_set_hdr(s1, 1, 0, 0, ints_get(s1, 3980, 0), 0);

// === op 10: join-path (MAX_PATH_LEN=512, matches C join_path) ===
fn mes_cp_a_step(s:ints, i:int) -> ints =
  ints_set(s, mes_out() + i, mes_b(s, mes_in_a() + i));

fn mes_cp_b_step(s:ints, i:int, dst:int) -> ints =
  ints_set(s, dst + i, mes_b(s, mes_in_b() + i));

fn mes_join_path(s:ints, la:int, lb:int) -> ints =
  let need_slash = (la > 0 && mes_b(s, mes_in_a() + la - 1) != 47) ? 1 : 0 in
  let total = la + need_slash + lb in
  total >= 512 ? mes_fail(s, 3) :
  let s0 = la > 0 ? iterate(mes_cp_a_step, la, s) : s in
  let s1 = need_slash == 1 ? ints_set(s0, mes_out() + la, 47) : s0 in
  let s2 = lb > 0 ? iterate(mes_cp_b_step, lb, s1, mes_out() + la + need_slash) : s1 in
  mes_set_hdr(s2, 1, 0, total, total, 0);

// === op 11: c-cmp (unsigned byte lexicographic compare) ===
fn mes_cmp_step(acc:int, i:int, s:ints) -> int =
  acc != 0 ? acc :
  let ca = mes_b(s, mes_in_a() + i) in
  let cb = mes_b(s, mes_in_b() + i) in
  ca < cb ? -1 : (ca > cb ? 1 : 0);

fn mes_c_cmp(s:ints, la:int, lb:int) -> ints =
  let mn = la < lb ? la : lb in
  let d = mn > 0 ? iterate(mes_cmp_step, mn, 0, s) : 0 in
  let res = d != 0 ? d : (la == lb ? 0 : (la < lb ? -1 : 1)) in
  mes_set_hdr(s, 1, 0, 0, res, 0);

// === op 12: ends-with(A, B) ===
fn mes_ew_step(acc:int, i:int, s:ints, off:int) -> int =
  acc == 0 ? 0 : (mes_b(s, off + i) == mes_b(s, mes_in_b() + i) ? 1 : 0);

fn mes_ends_with_ab(s:ints, la:int, lb:int) -> int =
  la < lb ? 0 : (lb == 0 ? 1 : iterate(mes_ew_step, lb, 1, s, mes_in_a() + la - lb));

// === Selftest helpers ===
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
  // 1-5: ELF64 header/PHDR checks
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
  // 6: is_supported_type
  let t1 = ints_set(ints_set(ints_set(r5, 0, 105), 1, 110), 2, 116) in
  let p6 = (mes_is_supported_type(t1, 0, 3) == 1 && mes_is_supported_type(ints_set(t1, 0, 109), 0, 3) == 0) ? 1 : 0 in
  // 7: is_skip_dir
  let d1 = ints_set(ints_set(ints_set(ints_set(t1, 0, 46), 1, 103), 2, 105), 3, 116) in
  let p7 = (mes_is_skip_dir_val(d1, 0, 4) == 1 && mes_is_skip_dir_val(d1, 0, 3) == 0) ? 1 : 0 in
  // 8: normalize_reason("") -> "unknown-blocker" (15)
  let r8 = mes_normalize_reason(d1, 0) in
  let p8 = ints_get(r8, 3970, 0) == 15 ? 1 : 0 in
  // 9: is_py_file("a.py") == 1, is_py_file("a.ts") == 0
  let s9 = ints_set(ints_set(ints_set(ints_set(r8, 0, 97), 1, 46), 2, 112), 3, 121) in
  let p9 = (mes_is_py_file(s9, 0, 4) == 1 && mes_is_py_file(ints_set(s9, 2, 116), 0, 4) == 0) ? 1 : 0 in
  // 10: is_ts_file("a.ts") == 1 & is_ts_file("a.mts") == 1 & is_ts_file("a.py") == 0
  let s10 = ints_set(ints_set(ints_set(ints_set(ints_set(s9, 0, 97), 1, 46), 2, 109), 3, 116), 4, 115) in
  let p10 = (mes_is_ts_file(s10, 0, 5) == 1 && mes_is_ts_file(s9, 0, 4) == 0) ? 1 : 0 in
  // 11: count_funcs("def f", PY) == 1
  let s11 = ints_set(ints_set(ints_set(ints_set(ints_set(s10, 0, 100), 1, 101), 2, 102), 3, 32), 4, 102) in
  let r11 = mes_count_funcs(s11, 5, 1) in
  let p11 = ints_get(r11, 3971, 0) == 1 ? 1 : 0 in
  // 12: scan_parse_u64("42") == 42 & "1025" fails
  let s12 = ints_set(ints_set(r11, 0, 52), 1, 50) in
  let r12 = mes_scan_parse_u64(s12, 2) in
  let p12 = (ints_get(r12, 3968, 0) == 1 && ints_get(r12, 3971, 0) == 42) ? 1 : 0 in
  // 13: scan_parse_u64("1025") fails
  let s13 = ints_set(ints_set(ints_set(ints_set(r12, 0, 49), 1, 48), 2, 50), 3, 53) in
  let r13 = mes_scan_parse_u64(s13, 4) in
  let p13 = (ints_get(r13, 3968, 0) == 0 && ints_get(r13, 3969, 0) == 3) ? 1 : 0 in
  // 14: join_path("a", "b") -> "a/b" (3 bytes)
  let s14 = ints_set(ints_set(r13, 0, 97), mes_in_b(), 98) in
  let r14 = mes_join_path(s14, 1, 1) in
  let p14 = (ints_get(r14, 3968, 0) == 1 && ints_get(r14, 3970, 0) == 3 && mes_b(r14, mes_out() + 1) == 47) ? 1 : 0 in
  // 15: c_cmp("a", "b") == -1 & c_cmp("c", "b") == 1 & c_cmp("b", "b") == 0
  let p15 = (ints_get(mes_c_cmp(r14, 1, 1), 3971, 0) == -1 &&
             ints_get(mes_c_cmp(ints_set(r14, 0, 99), 1, 1), 3971, 0) == 1 &&
             ints_get(mes_c_cmp(ints_set(r14, 0, 98), 1, 1), 3971, 0) == 0) ? 1 : 0 in
  // 16: ends_with("a.py", ".py") == 1
  let s16 = ints_set(ints_set(ints_set(ints_set(r14, 0, 97), 1, 46), 2, 112), 3, 121) in
  let s16b = ints_set(ints_set(ints_set(s16, mes_in_b(), 46), mes_in_b() + 1, 112), mes_in_b() + 2, 121) in
  let p16 = mes_ends_with_ab(s16b, 4, 3) == 1 ? 1 : 0 in
  // 17: is_ident_char('A') == 1, is_ident_char('-') == 0
  let p17 = (mes_is_ident_char(65) == 1 && mes_is_ident_char(45) == 0) ? 1 : 0 in
  // 18: classify_file("a.py") -> aux0=1, aux1=1
  let r18 = mes_classify_file(s16b, 4) in
  let p18 = (ints_get(r18, 3971, 0) == 1 && ints_get(r18, 3972, 0) == 1) ? 1 : 0 in
  let passed = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15 + p16 + p17 + p18 in
  mes_set_hdr(r18, passed == 18 ? 1 : 0, passed == 18 ? 0 : 1, 0, passed, 18);

fn mes_dispatch(s:ints) -> ints =
  ints_len(s) < 4096 ? mes_fail(s, 1) :
  ints_get(s, 2048, 0) != mes_magic() ? mes_fail(s, 1) :
  let op = ints_get(s, 2049, 0) in
  let la = ints_get(s, 2050, 0) in
  let lb = ints_get(s, 2051, 0) in
  let fl = ints_get(s, 2052, 0) in
  fl != 0 ? mes_fail(s, 1) :
  (la < 0 || la > 2048 || lb < 0 || lb > 512) ? mes_fail(s, 2) :
  op == 1  ? mes_elf64_sec_validate(s, la) :
  op == 2  ? mes_set_hdr(s, 1, 0, 0, mes_is_skip_dir_val(s, mes_in_a(), la), 0) :
  op == 3  ? mes_set_hdr(s, 1, 0, 0, mes_is_supported_type(s, mes_in_a(), la), 0) :
  op == 4  ? mes_can_resident(s, la, lb) :
  op == 5  ? mes_normalize_reason(s, la) :
  op == 6  ? mes_set_hdr(s, 1, 0, 0, mes_is_py_file(s, mes_in_a(), la), 0) :
  op == 7  ? mes_set_hdr(s, 1, 0, 0, mes_is_ts_file(s, mes_in_a(), la), 0) :
  op == 8  ? mes_count_funcs(s, la, lb) :
  op == 9  ? mes_scan_parse_u64(s, la) :
  op == 10 ? mes_join_path(s, la, lb) :
  op == 11 ? mes_c_cmp(s, la, lb) :
  op == 12 ? mes_set_hdr(s, 1, 0, 0, mes_ends_with_ab(s, la, lb), 0) :
  op == 13 ? (la < 1 ? mes_fail(s, 3) : mes_set_hdr(s, 1, 0, 0, mes_is_ident_char(mes_b(s, mes_in_a())), 0)) :
  op == 14 ? mes_classify_file(s, la) :
  op == 99 ? mes_selftest(s) :
  mes_fail(s, 1);

fn main(s:ints) -> ints = mes_dispatch(s);
