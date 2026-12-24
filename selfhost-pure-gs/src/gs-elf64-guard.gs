// Pure-GS Native Zero-Libc ELF64 Binary Guard (12-scalar, zero-awk, zero-Python, zero-Node, zero-libc)
// Input (96 raw bytes = 12 i64 words):
//   w0..w7 : bytes 0..63  (full 64-byte ELF64 header)
//   p0..p3 : 8-byte words at offsets 64, 120, 176, 232 (p_type|p_flags of phdr 0..3)
// Returns 0 on PASS (static zero-libc x86_64 ELF64 ET_EXEC, phoff=64, ehsize=64, phentsize=56,
//   1 <= phnum <= 4, zero PT_DYNAMIC(2) or PT_INTERP(3) across all phdrs),
// or fail-closed error code 201..206:
//   201: invalid ELF64 LE v1 ident (\x7fELF, class=2, data=1, ver=1)
//   202: not x86_64 ET_EXEC v1 (e_type=2, e_machine=62, e_version=1)
//   203: invalid e_entry <= 0 or e_phoff != 64
//   204: invalid e_ehsize != 64 or e_phentsize != 56
//   205: e_phnum out of 1..4
//   206: forbidden PT_DYNAMIC(2) or PT_INTERP(3) detected in ph0..ph3

fn mod_u(a:int, m:int) -> int = a - (a / m) * m;

fn bad_pt(w:int) -> int =
  mod_u(w, 4294967296) == 2 || mod_u(w, 4294967296) == 3 ? 1 : 0;

fn gs_elf64_guard_check(
  w0:int, w1:int, w2:int, w3:int,
  w4:int, w5:int, w6:int, w7:int,
  p0:int, p1:int, p2:int, p3:int
) -> int
  ensures result == 0 || (result >= 201 && result <= 206)
  = w0 < 0 || mod_u(w0, 72057594037927936) != 282584257676671 ? 201 :
    (w2 != 4299030530 ? 202 :
    (w3 <= 0 || w4 != 64 ? 203 :
    (w6 < 0 || (w6 / 4294967296) != 3670080 ? 204 :
    (mod_u(w7, 65536) < 1 || mod_u(w7, 65536) > 4 ? 205 :
    (bad_pt(p0) == 1 ||
     (mod_u(w7, 65536) >= 2 && bad_pt(p1) == 1) ||
     (mod_u(w7, 65536) >= 3 && bad_pt(p2) == 1) ||
     (mod_u(w7, 65536) >= 4 && bad_pt(p3) == 1) ? 206 : 0)))));
