// Pure-GS Native Zero-Libc ELF64 Binary Guard (10-scalar, zero-awk, zero-div, zero-Python, zero-Node, zero-libc)
// Validates any static x86_64 ELF64 binary directly inside compiled Pure-GS machine code.
// Inputs (10 i64 words = 80 bytes):
//   w0    : e_ident[0..6] (7 raw bytes + 1 zero byte)
//   w2    : e_type(u16) | e_machine(u16)<<16 | e_version(u32)<<32
//   w3    : e_entry
//   w4    : e_phoff
//   eh_pe : e_ehsize(u16) | e_phentsize(u16)<<16 (4 raw bytes at off 52 + 4 zero bytes)
//   phnum : e_phnum(u16) (2 raw bytes at off 56 + 6 zero bytes)
//   pt0..3: p_type(u32) of phdr 0..3 (4 raw bytes at off 64, 120, 176, 232 + 4 zero bytes)
// Returns 0 on PASS, or fail-closed error code 201..206:
//   201: invalid ELF64 LE v1 ident (0x7fELF, class=2, data=1, ver=1)
//   202: not x86_64 ET_EXEC v1 (e_type=2, e_machine=62, e_version=1)
//   203: invalid e_entry <= 0 or e_phoff != 64
//   204: invalid e_ehsize != 64 or e_phentsize != 56
//   205: e_phnum out of 1..4
//   206: forbidden PT_DYNAMIC(2) or PT_INTERP(3) detected

fn gs_elf64_guard_check(
  w0:int, w2:int, w3:int, w4:int, eh_pe:int,
  phnum:int, pt0:int, pt1:int, pt2:int, pt3:int
) -> int
  ensures result == 0 || (result >= 201 && result <= 206)
  = let p32 = 65536 * 65536 in
    w0 != 1179403647 + 65794 * p32 ? 201 :
    (w2 != 4063234 + p32 ? 202 :
    (w3 <= 0 || w4 != 64 ? 203 :
    (eh_pe != 3670080 ? 204 :
    (phnum < 1 || phnum > 4 ? 205 :
    (pt0 == 2 || pt0 == 3 ||
     (phnum >= 2 && (pt1 == 2 || pt1 == 3)) ||
     (phnum >= 3 && (pt2 == 2 || pt2 == 3)) ||
     (phnum >= 4 && (pt3 == 2 || pt3 == 3)) ? 206 : 0)))));
