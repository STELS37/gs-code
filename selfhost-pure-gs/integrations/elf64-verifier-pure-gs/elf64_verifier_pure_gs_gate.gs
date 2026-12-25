// Standalone Pure-GS Zero-Libc ELF64 Parser & Security Verifier
// Subsystem: selfhost-pure-gs/integrations/elf64-verifier-pure-gs/elf64_verifier_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, zero imports, deterministic, fail-closed.
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Memory map (8192 i32 words):
//   s[0..4095]    : ELF64 raw byte buffer (one byte 0..255 per word)
//   s[4096]       : result ok (1 = PASS/valid, 0 = FAIL/rejected)
//   s[4097]       : result err_code (0 = OK)
//   s[4098]       : result aux (extra value, e.g. e_machine, load_count)
//   s[4099..4113] : parsed Ehdr fields
//   s[4120..4135] : verifier state (err_slot, flags, counters, shstrtab, file_len)
//   s[4160..4223] : up to 16 PT_LOAD segments (4 words: f_start, f_end, v_start, v_end)
//   s[7936..7943] : gate summary ABI
//   s[7944..7979] : per-check PASS(1)/FAIL(0) flags (checks 1..36)
//
// Error codes:
//   0  = OK
//   1  = ERR_TRUNCATED_EHDR
//   2  = ERR_BAD_MAGIC
//   3  = ERR_BAD_CLASS
//   4  = ERR_BAD_DATA
//   5  = ERR_BAD_VERSION
//   6  = ERR_BAD_MACHINE
//   7  = ERR_BAD_EHSIZE
//   8  = ERR_PHDR_ENTSZ
//   9  = ERR_PHDR_BOUNDS
//   10 = ERR_SHDR_ENTSZ
//   11 = ERR_SHDR_BOUNDS
//   12 = ERR_PHDR_SEG_BOUNDS
//   13 = ERR_PHDR_OVERLAP
//   14 = ERR_RWX_SEGMENT
//   15 = ERR_PT_INTERP
//   16 = ERR_PT_DYNAMIC
//   17 = ERR_GNU_STACK_EXEC
//   18 = ERR_ENTRY_OUTSIDE_EXEC
//   19 = ERR_SHSTRNDX_INVALID
//   20 = ERR_SHDR_SEC_BOUNDS
//   21 = ERR_SHSTRTAB_NAME_OOB
//   22 = ERR_NO_PT_LOAD
//   23 = ERR_DT_NEEDED

// ---------------------------------------------------------------------------
// Basic linear ints helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_res(s:ints, ok:int, err:int, aux:int) -> ints =
  w(w(w(s, 4096, ok), 4097, err), 4098, aux);

fn set_err(s:ints, err:int) -> ints =
  r(s, 4120) != 0 ? s : w(s, 4120, err);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let prev_fail = r(s, 7939) in
  let s1 = w(s, 7944 + (idx - 1), ok) in
  let s2 = w(s1, 7937, passed + ok) in
  let s3 = w(s2, 7938, total + 1) in
  w(s3, 7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail);

// ---------------------------------------------------------------------------
// Little-endian integer readers/writers (byte-per-word buffer at s[0..4095])
// ---------------------------------------------------------------------------
fn ru8(s:ints, o:int) -> int = r(s, o) & 255;

fn ru16(s:ints, o:int) -> int =
  ru8(s, o) | (ru8(s, o + 1) << 8);

fn ru32(s:ints, o:int) -> int =
  ru8(s, o) | (ru8(s, o + 1) << 8) | (ru8(s, o + 2) << 16) | (ru8(s, o + 3) << 24);

fn wu16(s:ints, o:int, v:int) -> ints =
  w(w(s, o, v & 255), o + 1, (v >> 8) & 255);

fn wu32(s:ints, o:int, v:int) -> ints =
  w(w(w(w(s, o, v & 255), o + 1, (v >> 8) & 255), o + 2, (v >> 16) & 255), o + 3, (v >> 24) & 255);

fn wu64_lo(s:ints, o:int, lo:int) -> ints =
  wu32(wu32(s, o, lo), o + 4, 0);

fn wu64(s:ints, o:int, lo:int, hi:int) -> ints =
  wu32(wu32(s, o, lo), o + 4, hi);

// Safe positive-i32 bounds check: returns 1 if hi==0 && lo>=0 && sz>=0 && lo<=limit && sz<=limit-lo
fn u64_span_ok(lo:int, hi:int, sz_lo:int, sz_hi:int, limit:int) -> int =
  (hi == 0 && sz_hi == 0 && lo >= 0 && sz_lo >= 0 && lo <= limit && sz_lo <= (limit - lo)) ? 1 : 0;

// ---------------------------------------------------------------------------
// ELF64 Header (Ehdr, 64 bytes) parser & validator
// ---------------------------------------------------------------------------
fn cp16(s:ints, src:int, dst:int) -> ints =
  let v = ru16(s, src) in w(s, dst, v);

fn cp32(s:ints, src:int, dst:int) -> ints =
  let v = ru32(s, src) in w(s, dst, v);

fn parse_ehdr_fields(s:ints) -> ints =
  let s1 = cp16(s, 16, 4099) in
  let s2 = cp16(s1, 18, 4100) in
  let s3 = cp32(s2, 20, 4101) in
  let s4 = cp32(s3, 24, 4102) in
  let s5 = cp32(s4, 28, 4103) in
  let s6 = cp32(s5, 32, 4104) in
  let s7 = cp32(s6, 36, 4105) in
  let s8 = cp32(s7, 40, 4106) in
  let s9 = cp32(s8, 44, 4107) in
  let s10 = cp16(s9, 52, 4108) in
  let s11 = cp16(s10, 54, 4109) in
  let s12 = cp16(s11, 56, 4110) in
  let s13 = cp16(s12, 58, 4111) in
  let s14 = cp16(s13, 60, 4112) in
  cp16(s14, 62, 4113);

fn verify_ehdr(s:ints, file_len:int) -> ints =
  let s0 = w(w(s, 4120, 0), 4132, file_len) in
  file_len < 64 ? set_res(s0, 0, 1, file_len) :
  // Magic: \x7f 'E' 'L' 'F' = 127, 69, 76, 70
  (ru8(s0, 0) != 127 || ru8(s0, 1) != 69 || ru8(s0, 2) != 76 || ru8(s0, 3) != 70) ? set_res(s0, 0, 2, ru8(s0, 0)) :
  // EI_CLASS = ELFCLASS64 (2)
  ru8(s0, 4) != 2 ? set_res(s0, 0, 3, ru8(s0, 4)) :
  // EI_DATA = ELFDATA2LSB (1)
  ru8(s0, 5) != 1 ? set_res(s0, 0, 4, ru8(s0, 5)) :
  // EI_VERSION = EV_CURRENT (1)
  ru8(s0, 6) != 1 ? set_res(s0, 0, 5, ru8(s0, 6)) :
  let sp = parse_ehdr_fields(s0) in
  let mach = r(sp, 4100) in
  let ver = r(sp, 4101) in
  let ehsz = r(sp, 4108) in
  let phent = r(sp, 4109) in
  let phnum = r(sp, 4110) in
  let phoff_lo = r(sp, 4104) in
  let phoff_hi = r(sp, 4105) in
  let shent = r(sp, 4111) in
  let shnum = r(sp, 4112) in
  let shoff_lo = r(sp, 4106) in
  let shoff_hi = r(sp, 4107) in
  ver != 1 ? set_res(sp, 0, 5, ver) :
  (mach != 62 && mach != 183) ? set_res(sp, 0, 6, mach) :
  ehsz != 64 ? set_res(sp, 0, 7, ehsz) :
  (phnum > 0 && phent != 56) ? set_res(sp, 0, 8, phent) :
  (phnum > 0 && u64_span_ok(phoff_lo, phoff_hi, phnum * 56, 0, file_len) == 0) ? set_res(sp, 0, 9, phoff_lo) :
  (shnum > 0 && shent != 64) ? set_res(sp, 0, 10, shent) :
  (shnum > 0 && u64_span_ok(shoff_lo, shoff_hi, shnum * 64, 0, file_len) == 0) ? set_res(sp, 0, 11, shoff_lo) :
  set_res(sp, 1, 0, mach);

// ---------------------------------------------------------------------------
// PT_DYNAMIC DT_NEEDED scanner (Elf64_Dyn: 16 bytes each: d_tag u64, d_val u64)
// Scans up to max_entries entries starting at dyn_off inside s[0..file_len).
// Returns ok=0, err=23 if DT_NEEDED (tag=1) found; ok=1, err=0, aux=count otherwise.
// ---------------------------------------------------------------------------
fn dyn_scan_step(s:ints, i:int, dyn_off:int, file_len:int) -> ints =
  r(s, 4120) != 0 ? s :
  let done = r(s, 4135) in
  done != 0 ? s :
  let ent = dyn_off + i * 16 in
  (ent + 16 > file_len) ? w(s, 4120, 12) :
  let tag_lo = ru32(s, ent) in
  let tag_hi = ru32(s, ent + 4) in
  (tag_lo == 0 && tag_hi == 0) ? w(s, 4135, 1) :
  (tag_lo == 1 && tag_hi == 0) ? w(w(s, 4129, r(s, 4129) + 1), 4120, 23) :
  s;

fn scan_dynamic_dt_needed(s:ints, dyn_off:int, dyn_size:int, file_len:int) -> ints =
  u64_span_ok(dyn_off, 0, dyn_size, 0, file_len) == 0 ? set_res(s, 0, 12, dyn_off) :
  let cnt = dyn_size / 16 in
  let s1 = w(w(w(s, 4120, 0), 4129, 0), 4135, 0) in
  let s2 = iterate(dyn_scan_step, cnt, s1, dyn_off, file_len) in
  r(s2, 4120) != 0 ? set_res(s2, 0, r(s2, 4120), r(s2, 4129)) : set_res(s2, 1, 0, r(s2, 4129));

// ---------------------------------------------------------------------------
// Program Header Table (Phdr, 56 bytes each) security verifier
// Checks: bounds, PT_LOAD W^X (PF_W|PF_X), PT_INTERP=0, PT_DYNAMIC=0,
//         PT_GNU_STACK NX (PF_X==0), PT_LOAD file/vaddr overlap,
//         e_entry inside executable PT_LOAD.
// ---------------------------------------------------------------------------
fn overlap_pair_step(s:ints, k:int) -> ints =
  r(s, 4120) != 0 ? s :
  let lc = r(s, 4125) in
  let i = k / lc in
  let j = k % lc in
  (j <= i) ? s :
  let a = 4160 + i * 4 in
  let b = 4160 + j * 4 in
  let f_ov = (r(s, a) < r(s, b + 1) && r(s, b) < r(s, a + 1)) ? 1 : 0 in
  let v_ov = (r(s, a + 2) < r(s, b + 3) && r(s, b + 2) < r(s, a + 3)) ? 1 : 0 in
  (f_ov == 1 || v_ov == 1) ? w(w(s, 4128, 1), 4120, 13) : s;

fn verify_phdr_load(s:ints, p_flags:int, p_off_lo:int, p_va_lo:int, p_va_hi:int, p_fsz_lo:int, p_fsz_hi:int, p_msz_lo:int, p_msz_hi:int) -> ints =
  (p_fsz_hi != 0 || p_msz_hi != 0 || p_fsz_lo < 0 || p_msz_lo < 0 || p_fsz_lo > p_msz_lo) ? set_err(s, 12) :
  (p_flags & 3) == 3 ? w(set_err(s, 14), 4127, 1) :
  u64_span_ok(p_va_lo, 0, p_msz_lo, 0, 2147483647) == 0 ? set_err(s, 12) :
  let lc = r(s, 4125) in
  let e_lo = r(s, 4102) in
  let e_hi = r(s, 4103) in
  let f_end = p_off_lo + p_fsz_lo in
  let v_end = p_va_lo + p_msz_lo in
  let hit = ((p_flags & 1) != 0 && e_hi == p_va_hi && e_lo >= p_va_lo && e_lo < v_end) ? 1 : 0 in
  let slot = 4160 + lc * 4 in
  let s1 = (lc < 16) ? w(w(w(w(s, slot, p_off_lo), slot + 1, f_end), slot + 2, p_va_lo), slot + 3, v_end) : s in
  let s2 = w(s1, 4125, lc + 1) in
  let s3 = (hit == 1) ? w(s2, 4126, 1) : s2 in
  (hit == 1) ? w(s3, 4133, lc) : s3;

fn verify_phdr_step(s:ints, i:int) -> ints =
  r(s, 4120) != 0 ? s :
  let file_len = r(s, 4132) in
  let base = r(s, 4104) + i * 56 in
  let p_type = ru32(s, base) in
  let p_flags = ru32(s, base + 4) in
  let p_off_lo = ru32(s, base + 8) in
  let p_off_hi = ru32(s, base + 12) in
  let p_va_lo = ru32(s, base + 16) in
  let p_va_hi = ru32(s, base + 20) in
  let p_fsz_lo = ru32(s, base + 32) in
  let p_fsz_hi = ru32(s, base + 36) in
  let p_msz_lo = ru32(s, base + 40) in
  let p_msz_hi = ru32(s, base + 44) in
  u64_span_ok(p_off_lo, p_off_hi, p_fsz_lo, p_fsz_hi, file_len) == 0 ? set_err(s, 12) :
  p_type == 3 ? w(set_err(s, 15), 4121, 1) :
  p_type == 2 ? w(set_err(s, 16), 4122, 1) :
  p_type == 1685382481 ?
    ((p_flags & 1) != 0 ? set_err(w(w(s, 4123, 1), 4124, p_flags), 17) : w(w(s, 4123, 1), 4124, p_flags)) :
  p_type == 1 ?
    verify_phdr_load(s, p_flags, p_off_lo, p_va_lo, p_va_hi, p_fsz_lo, p_fsz_hi, p_msz_lo, p_msz_hi) :
  s;

fn verify_phdrs(s:ints) -> ints =
  let phnum = r(s, 4110) in
  let s1 = w(zero_range(s, 4120, 12), 4133, 0) in
  let s2 = iterate(verify_phdr_step, phnum, s1) in
  r(s2, 4120) != 0 ? set_res(s2, 0, r(s2, 4120), r(s2, 4125)) :
  let lc = r(s2, 4125) in
  let n_ov = (lc > 1 && lc <= 16) ? (lc * lc) : 0 in
  let s3 = iterate(overlap_pair_step, n_ov, s2) in
  r(s3, 4120) != 0 ? set_res(s3, 0, r(s3, 4120), r(s3, 4125)) :
  r(s3, 4125) == 0 ? set_res(s3, 0, 22, 0) :
  r(s3, 4126) == 0 ? set_res(s3, 0, 18, r(s3, 4102)) :
  set_res(s3, 1, 0, r(s3, 4125));

// ---------------------------------------------------------------------------
// Section Header Table (Shdr, 64 bytes each) & .shstrtab name bounds verifier
// ---------------------------------------------------------------------------
fn verify_shdr_step(s:ints, i:int) -> ints =
  r(s, 4120) != 0 ? s :
  let file_len = r(s, 4132) in
  let base = r(s, 4106) + i * 64 in
  let sh_name = ru32(s, base) in
  let sh_type = ru32(s, base + 4) in
  let sh_off_lo = ru32(s, base + 24) in
  let sh_off_hi = ru32(s, base + 28) in
  let sh_sz_lo = ru32(s, base + 32) in
  let sh_sz_hi = ru32(s, base + 36) in
  let b_ok = (sh_type == 0 || sh_type == 8) ? 1 : u64_span_ok(sh_off_lo, sh_off_hi, sh_sz_lo, sh_sz_hi, file_len) in
  b_ok == 0 ? set_err(s, 20) :
  let str_sz = r(s, 4131) in
  (str_sz == 0) ? s :
  (sh_name < 0 || sh_name >= str_sz) ? set_err(s, 21) : s;

// Flat NUL-termination scan across all sections (avoids nested iterate)
// Checks that for every section i, bytes [sh_name .. str_sz-1] in .shstrtab contain a 0 byte.
fn shdr_nul_flat_step(s:ints, k:int) -> ints =
  r(s, 4120) != 0 ? s :
  let str_sz = r(s, 4131) in
  let i = k / str_sz in
  let pos = k % str_sz in
  let base = r(s, 4106) + i * 64 in
  let sh_name = ru32(s, base) in
  let s1 = (pos == 0) ? w(s, 4134, 0) : s in
  let b = ru8(s1, r(s1, 4130) + pos) in
  let s2 = (pos >= sh_name && b == 0) ? w(s1, 4134, 1) : s1 in
  (pos == str_sz - 1 && r(s2, 4134) == 0) ? set_err(s2, 21) : s2;

fn verify_shdrs(s:ints) -> ints =
  let shnum = r(s, 4112) in
  shnum == 0 ? set_res(s, 1, 0, 0) :
  let shstrndx = r(s, 4113) in
  let file_len = r(s, 4132) in
  (shstrndx >= shnum) ? set_res(s, 0, 19, shstrndx) :
  let str_ent = r(s, 4106) + shstrndx * 64 in
  let str_off_lo = ru32(s, str_ent + 24) in
  let str_off_hi = ru32(s, str_ent + 28) in
  let str_sz_lo = ru32(s, str_ent + 32) in
  let str_sz_hi = ru32(s, str_ent + 36) in
  u64_span_ok(str_off_lo, str_off_hi, str_sz_lo, str_sz_hi, file_len) == 0 ? set_res(s, 0, 20, str_off_lo) :
  let s1 = w(w(w(s, 4120, 0), 4130, str_off_lo), 4131, str_sz_lo) in
  let s2 = iterate(verify_shdr_step, shnum, s1) in
  r(s2, 4120) != 0 ? set_res(s2, 0, r(s2, 4120), shnum) :
  let s3 = (str_sz_lo > 0) ? iterate(shdr_nul_flat_step, shnum * str_sz_lo, s2) : s2 in
  r(s3, 4120) != 0 ? set_res(s3, 0, r(s3, 4120), shnum) : set_res(s3, 1, 0, shnum);

// ---------------------------------------------------------------------------
// Full E2E ELF64 security verifier
// ---------------------------------------------------------------------------
fn verify_elf64(s:ints, file_len:int) -> ints =
  let s1 = verify_ehdr(s, file_len) in
  r(s1, 4096) == 0 ? s1 :
  let s2 = verify_phdrs(s1) in
  r(s2, 4096) == 0 ? s2 :
  let s3 = verify_shdrs(s2) in
  r(s3, 4096) == 0 ? s3 :
  set_res(s3, 1, 0, r(s3, 4125));

// ---------------------------------------------------------------------------
// Deterministic Fixture Builders (pure s:ints, zero libc)
// ---------------------------------------------------------------------------
fn build_ehdr(s:ints, mach:int, entry_lo:int, phoff:int, phnum:int, shoff:int, shnum:int, shstrndx:int) -> ints =
  let s0 = zero_range(s, 0, 64) in
  let s1 = w(w(w(w(s0, 0, 127), 1, 69), 2, 76), 3, 70) in // \x7fELF
  let s2 = w(w(w(s1, 4, 2), 5, 1), 6, 1) in               // 64-bit, LE, v1
  let s3 = wu16(s2, 16, 2) in                             // ET_EXEC
  let s4 = wu16(s3, 18, mach) in                          // e_machine
  let s5 = wu32(s4, 20, 1) in                             // e_version
  let s6 = wu64_lo(s5, 24, entry_lo) in                   // e_entry
  let s7 = wu64_lo(s6, 32, phoff) in                      // e_phoff
  let s8 = wu64_lo(s7, 40, shoff) in                      // e_shoff
  let s9 = wu16(s8, 52, 64) in                            // e_ehsize
  let s10 = wu16(s9, 54, 56) in                           // e_phentsize
  let s11 = wu16(s10, 56, phnum) in                       // e_phnum
  let s12 = wu16(s11, 58, 64) in                          // e_shentsize
  let s13 = wu16(s12, 60, shnum) in                       // e_shnum
  wu16(s13, 62, shstrndx);                                // e_shstrndx

fn build_phdr(s:ints, off:int, p_type:int, p_flags:int, p_off:int, p_va:int, p_fsz:int, p_msz:int) -> ints =
  let s0 = zero_range(s, off, 56) in
  let s1 = wu32(s0, off, p_type) in
  let s2 = wu32(s1, off + 4, p_flags) in
  let s3 = wu64_lo(s2, off + 8, p_off) in
  let s4 = wu64_lo(s3, off + 16, p_va) in
  let s5 = wu64_lo(s4, off + 24, p_va) in
  let s6 = wu64_lo(s5, off + 32, p_fsz) in
  let s7 = wu64_lo(s6, off + 40, p_msz) in
  wu64_lo(s7, off + 48, 4096);

fn build_shdr(s:ints, off:int, sh_name:int, sh_type:int, sh_off:int, sh_sz:int) -> ints =
  let s0 = zero_range(s, off, 64) in
  let s1 = wu32(s0, off, sh_name) in
  let s2 = wu32(s1, off + 4, sh_type) in
  let s3 = wu64_lo(s2, off + 24, sh_off) in
  wu64_lo(s3, off + 32, sh_sz);

// Write a realistic .shstrtab at offset 256 (32 bytes):
//   0: "\0"
//   1: ".text\0"
//   7: ".data\0"
//  13: ".bss\0"
//  18: ".shstrtab\0"
fn write_shstrtab(s:ints, o:int) -> ints =
  let s0 = zero_range(s, o, 32) in
  // ".text\0" at o+1
  let s1 = w(w(w(w(w(s0, o + 1, 46), o + 2, 116), o + 3, 101), o + 4, 120), o + 5, 116) in
  // ".data\0" at o+7
  let s2 = w(w(w(w(w(s1, o + 7, 46), o + 8, 100), o + 9, 97), o + 10, 116), o + 11, 97) in
  // ".bss\0" at o+13
  let s3 = w(w(w(w(s2, o + 13, 46), o + 14, 98), o + 15, 115), o + 16, 115) in
  // ".shstrtab\0" at o+18
  let s4 = w(w(w(w(w(s3, o + 18, 46), o + 19, 115), o + 20, 104), o + 21, 115), o + 22, 116) in
  w(w(w(w(s4, o + 23, 114), o + 24, 116), o + 25, 97), o + 26, 98);

// Standard valid 2-PT_LOAD + PT_GNU_STACK + 5 Shdr ELF64 fixture (file_len = 640)
//   0..63   : Ehdr
//  64..231  : 3 Phdrs (PT_LOAD RX, PT_LOAD RW, PT_GNU_STACK RW)
// 232..255  : padding
// 256..287  : .shstrtab (32 B)
// 288..319  : padding
// 320..639  : 5 Shdrs (NULL, .text, .data, .bss, .shstrtab)
fn build_valid_elf(s:ints, mach:int) -> ints =
  let s0 = zero_range(s, 0, 640) in
  let s1 = build_ehdr(s0, mach, 4198400, 64, 3, 320, 5, 4) in // entry=0x401000
  let s2 = build_phdr(s1, 64, 1, 5, 0, 4194304, 240, 240) in  // PT_LOAD RX 0x400000..0x4000f0 -> wait make entry 0x400040
  let s3 = wu64_lo(s2, 24, 4194368) in                         // entry=0x400040 inside [0x400000, 0x4000f0)
  let s4 = build_phdr(s3, 120, 1, 6, 256, 4202496, 64, 128) in // PT_LOAD RW 0x402000..0x402080
  let s5 = build_phdr(s4, 176, 1685382481, 6, 0, 0, 0, 0) in   // PT_GNU_STACK RW (NX)
  let s6 = write_shstrtab(s5, 256) in
  let s7 = build_shdr(s6, 320, 0, 0, 0, 0) in                  // SHT_NULL
  let s8 = build_shdr(s7, 384, 1, 1, 64, 128) in               // .text
  let s9 = build_shdr(s8, 448, 7, 1, 256, 32) in               // .data
  let s10 = build_shdr(s9, 512, 13, 8, 288, 1024) in           // .bss (SHT_NOBITS, large mem size)
  build_shdr(s10, 576, 18, 3, 256, 32);                        // .shstrtab

// ---------------------------------------------------------------------------
// Checks 1-12: ELF64 Header (Ehdr)
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let s1 = verify_ehdr(build_ehdr(s, 62, 4198400, 64, 0, 0, 0, 0), 64) in
  rec(s1, 1, (r(s1, 4096) == 1 && r(s1, 4098) == 62) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  let s1 = verify_ehdr(build_ehdr(s, 183, 4198400, 64, 0, 0, 0, 0), 64) in
  rec(s1, 2, (r(s1, 4096) == 1 && r(s1, 4098) == 183) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  let a = verify_ehdr(build_ehdr(s, 62, 4198400, 64, 0, 0, 0, 0), 63) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 1) ? 1 : 0 in
  let b = verify_ehdr(a, 0) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 1) ? 1 : 0 in
  rec(b, 3, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  let a = verify_ehdr(w(build_ehdr(s, 62, 4198400, 64, 0, 0, 0, 0), 3, 88), 64) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 2) ? 1 : 0 in
  let b = verify_ehdr(w(a, 0, 0), 64) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 2) ? 1 : 0 in
  rec(b, 4, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  let a = verify_ehdr(w(build_ehdr(s, 62, 4198400, 64, 0, 0, 0, 0), 4, 1), 64) in
  rec(a, 5, (r(a, 4096) == 0 && r(a, 4097) == 3) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let a = verify_ehdr(w(build_ehdr(s, 62, 4198400, 64, 0, 0, 0, 0), 5, 2), 64) in
  rec(a, 6, (r(a, 4096) == 0 && r(a, 4097) == 4) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let a = verify_ehdr(w(build_ehdr(s, 62, 4198400, 64, 0, 0, 0, 0), 6, 2), 64) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 5) ? 1 : 0 in
  let b = verify_ehdr(wu32(w(a, 6, 1), 20, 0), 64) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 5) ? 1 : 0 in
  rec(b, 7, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let a = verify_ehdr(build_ehdr(s, 3, 4198400, 64, 0, 0, 0, 0), 64) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 6) ? 1 : 0 in
  let b = verify_ehdr(build_ehdr(a, 243, 4198400, 64, 0, 0, 0, 0), 64) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 6) ? 1 : 0 in
  rec(b, 8, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  let a = verify_ehdr(wu16(build_ehdr(s, 62, 4198400, 64, 0, 0, 0, 0), 52, 52), 64) in
  rec(a, 9, (r(a, 4096) == 0 && r(a, 4097) == 7) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  let a = verify_ehdr(wu16(build_ehdr(s, 62, 4198400, 64, 1, 0, 0, 0), 54, 32), 256) in
  rec(a, 10, (r(a, 4096) == 0 && r(a, 4097) == 8) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let a = verify_ehdr(wu64(build_ehdr(s, 62, 4198400, 64, 1, 0, 0, 0), 32, 64, 1), 256) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 9) ? 1 : 0 in
  let b = verify_ehdr(wu64(a, 32, 220, 0), 256) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 9) ? 1 : 0 in
  rec(b, 11, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let a = verify_ehdr(wu16(build_ehdr(s, 62, 4198400, 64, 0, 64, 1, 0), 58, 40), 256) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 10) ? 1 : 0 in
  let b = verify_ehdr(wu64_lo(wu16(a, 58, 64), 40, 220), 256) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 11) ? 1 : 0 in
  rec(b, 12, (ok1 == 1 && ok2 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 13-26: Program Headers, W^X, Zero-Libc, DT_NEEDED, NX, Entry-Point
// ---------------------------------------------------------------------------
fn chk_13(s:ints) -> ints =
  let s1 = verify_ehdr(build_valid_elf(s, 62), 640) in
  let s2 = verify_phdrs(s1) in
  rec(s2, 13, (r(s2, 4096) == 1 && r(s2, 4097) == 0 && r(s2, 4125) == 2 && r(s2, 4121) == 0 && r(s2, 4122) == 0 && r(s2, 4123) == 1) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  let s1 = verify_phdrs(verify_ehdr(wu64_lo(s0, 64 + 32, 700), 640)) in
  rec(s1, 14, (r(s1, 4096) == 0 && r(s1, 4097) == 12) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  let s1 = verify_phdrs(verify_ehdr(wu64(s0, 64 + 8, 0, 1), 640)) in
  rec(s1, 15, (r(s1, 4096) == 0 && r(s1, 4097) == 12) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  let s1 = verify_phdrs(verify_ehdr(wu64_lo(s0, 64 + 40, 100), 640)) in // memsz=100 < filesz=240
  rec(s1, 16, (r(s1, 4096) == 0 && r(s1, 4097) == 12) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // Second PT_LOAD file_off=200 overlaps first [0..240)
  let s1 = verify_phdrs(verify_ehdr(wu64_lo(s0, 120 + 8, 200), 640)) in
  rec(s1, 17, (r(s1, 4096) == 0 && r(s1, 4097) == 13) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // Second PT_LOAD vaddr=0x400080 (4194432) overlaps first [0x400000..0x4000f0)
  let s1 = verify_phdrs(verify_ehdr(wu64_lo(s0, 120 + 16, 4194432), 640)) in
  rec(s1, 18, (r(s1, 4096) == 0 && r(s1, 4097) == 13) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // PT_LOAD with PF_W|PF_X = 3
  let s1 = verify_phdrs(verify_ehdr(wu32(s0, 64 + 4, 3), 640)) in
  rec(s1, 19, (r(s1, 4096) == 0 && r(s1, 4097) == 14) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // PT_LOAD with PF_R|PF_W|PF_X = 7
  let s1 = verify_phdrs(verify_ehdr(wu32(s0, 120 + 4, 7), 640)) in
  rec(s1, 20, (r(s1, 4096) == 0 && r(s1, 4097) == 14) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // Replace 3rd Phdr with PT_INTERP (3)
  let s1 = verify_phdrs(verify_ehdr(build_phdr(s0, 176, 3, 4, 256, 0, 28, 28), 640)) in
  rec(s1, 21, (r(s1, 4096) == 0 && r(s1, 4097) == 15) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // Replace 3rd Phdr with PT_DYNAMIC (2)
  let s1 = verify_phdrs(verify_ehdr(build_phdr(s0, 176, 2, 6, 256, 0, 32, 32), 640)) in
  rec(s1, 22, (r(s1, 4096) == 0 && r(s1, 4097) == 16) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  // Clean DT_NULL table
  let a0 = wu64_lo(wu64_lo(zero_range(s, 2000, 64), 2000, 0), 2008, 0) in
  let a1 = scan_dynamic_dt_needed(a0, 2000, 32, 2064) in
  let ok1 = (r(a1, 4096) == 1 && r(a1, 4098) == 0) ? 1 : 0 in
  // Table containing DT_NEEDED (tag=1, strtab_off=16)
  let b0 = wu64_lo(wu64_lo(a1, 2000, 1), 2008, 16) in
  let b1 = scan_dynamic_dt_needed(b0, 2000, 32, 2064) in
  let ok2 = (r(b1, 4096) == 0 && r(b1, 4097) == 23 && r(b1, 4098) == 1) ? 1 : 0 in
  rec(b1, 23, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // PT_GNU_STACK with PF_R|PF_W|PF_X = 7 (executable stack)
  let s1 = verify_phdrs(verify_ehdr(wu32(s0, 176 + 4, 7), 640)) in
  rec(s1, 24, (r(s1, 4096) == 0 && r(s1, 4097) == 17) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // Start boundary 0x400000 (4194304)
  let a = verify_phdrs(verify_ehdr(wu64_lo(s0, 24, 4194304), 640)) in
  let ok1 = r(a, 4096) in
  // Last byte boundary 0x4000ef (4194543)
  let b = verify_phdrs(verify_ehdr(wu64_lo(a, 24, 4194543), 640)) in
  let ok2 = r(b, 4096) in
  // Exclusive end 0x4000f0 (4194544) -> reject
  let c = verify_phdrs(verify_ehdr(wu64_lo(b, 24, 4194544), 640)) in
  let ok3 = (r(c, 4096) == 0 && r(c, 4097) == 18) ? 1 : 0 in
  rec(c, 25, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // Entry point inside RW data segment 0x402000 (4202496) -> reject
  let s1 = verify_phdrs(verify_ehdr(wu64_lo(s0, 24, 4202496), 640)) in
  rec(s1, 26, (r(s1, 4096) == 0 && r(s1, 4097) == 18) ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 27-36: Section Headers, .shstrtab Bounds & Full E2E
// ---------------------------------------------------------------------------
fn chk_27(s:ints) -> ints =
  let s1 = verify_shdrs(verify_ehdr(build_valid_elf(s, 62), 640)) in
  rec(s1, 27, (r(s1, 4096) == 1 && r(s1, 4097) == 0 && r(s1, 4098) == 5) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // e_shstrndx = 5 == e_shnum -> reject
  let s1 = verify_shdrs(verify_ehdr(wu16(s0, 62, 5), 640)) in
  rec(s1, 28, (r(s1, 4096) == 0 && r(s1, 4097) == 19) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // .text sh_size = 700 overflows file_len=640
  let s1 = verify_shdrs(verify_ehdr(wu64_lo(s0, 384 + 32, 700), 640)) in
  rec(s1, 29, (r(s1, 4096) == 0 && r(s1, 4097) == 20) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // .bss SHT_NOBITS (type=8) with huge virtual sh_size=1048576 must pass
  let s1 = verify_shdrs(verify_ehdr(wu64_lo(s0, 512 + 32, 1048576), 640)) in
  rec(s1, 30, (r(s1, 4096) == 1 && r(s1, 4097) == 0) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // .text sh_name = 32 == shstrtab size (OOB)
  let s1 = verify_shdrs(verify_ehdr(wu32(s0, 384, 32), 640)) in
  rec(s1, 31, (r(s1, 4096) == 0 && r(s1, 4097) == 21) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let s0 = build_valid_elf(s, 62) in
  // Remove trailing NUL from ".shstrtab" at 256+27..31 so name is unterminated
  let s1 = w(w(w(w(w(s0, 256 + 27, 65), 256 + 28, 65), 256 + 29, 65), 256 + 30, 65), 256 + 31, 65) in
  let s2 = verify_shdrs(verify_ehdr(s1, 640)) in
  rec(s2, 32, (r(s2, 4096) == 0 && r(s2, 4097) == 21) ? 1 : 0);

fn chk_33(s:ints) -> ints =
  let s0 = build_ehdr(s, 62, 4194368, 64, 1, 0, 0, 0) in
  let s1 = build_phdr(s0, 64, 1685382481, 6, 0, 0, 0, 0) in // only PT_GNU_STACK, zero PT_LOAD
  let s2 = verify_phdrs(verify_ehdr(s1, 256)) in
  rec(s2, 33, (r(s2, 4096) == 0 && r(s2, 4097) == 22) ? 1 : 0);

fn chk_34(s:ints) -> ints =
  // Full E2E x86_64 static zero-libc ELF64
  let s1 = verify_elf64(build_valid_elf(s, 62), 640) in
  rec(s1, 34, (r(s1, 4096) == 1 && r(s1, 4097) == 0 && r(s1, 4098) == 2 && r(s1, 4121) == 0 && r(s1, 4122) == 0 && r(s1, 4123) == 1) ? 1 : 0);

fn chk_35(s:ints) -> ints =
  // Full E2E aarch64 static zero-libc ELF64
  let s1 = verify_elf64(build_valid_elf(s, 183), 640) in
  rec(s1, 35, (r(s1, 4096) == 1 && r(s1, 4097) == 0 && r(s1, 4098) == 2 && r(s1, 4100) == 183) ? 1 : 0);

fn chk_36(s:ints) -> ints =
  // Full E2E adversarial combo: RWX rejected, entry-outside-exec rejected
  let s0 = build_valid_elf(s, 62) in
  let a = verify_elf64(wu32(s0, 64 + 4, 7), 640) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 14) ? 1 : 0 in
  let b = verify_elf64(wu64_lo(wu32(a, 64 + 4, 5), 24, 4190208), 640) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 18) ? 1 : 0 in
  rec(b, 36, (ok1 == 1 && ok2 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_ehdr(s:ints) -> ints =
  chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))));

fn run_phdr(s:ints) -> ints =
  chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(s))))))))))))));

fn run_shdr_e2e(s:ints) -> ints =
  chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(s))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 12, w(s, 6200, 0), 7944, 6200) in
  let s2 = iterate(sum_range_step, 14, w(s1, 6201, 0), 7956, 6201) in
  let s3 = iterate(sum_range_step, 10, w(s2, 6202, 0), 7970, 6202) in
  let ehdr_ok = r(s3, 6200) == 12 ? 1 : 0 in
  let phdr_ok = r(s3, 6201) == 14 ? 1 : 0 in
  let shdr_ok = r(s3, 6202) == 10 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 36 && total == 36 && ehdr_ok == 1 && phdr_ok == 1 && shdr_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, ehdr_ok), 7941, phdr_ok), 7942, shdr_ok), 7943, 1162626614);

fn main(s:ints) -> ints =
  finish(run_shdr_e2e(run_phdr(run_ehdr(zero_range(s, 7936, 48)))));
