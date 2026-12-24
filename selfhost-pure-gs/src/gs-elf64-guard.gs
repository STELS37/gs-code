// Pure-GS Native Zero-Libc ELF64 Binary Guard (12-scalar, zero-awk, zero-div, zero-Python, zero-Node, zero-libc)
// Validates any static x86_64 ELF64 binary directly inside compiled Pure-GS machine code.
// Inputs (12 i64 words = 96 bytes, every field zero-extended u16/u32 <= 2^31-1):
//   id_lo : bytes 0..3   (0x464c457f = 1179403647 = \x7fELF)
//   id_hi : bytes 4..6   (0x00010102 = 65794 = ELFCLASS64|ELFDATA2LSB|EV_CURRENT)
//   et_em : bytes 16..19 (0x003e0002 = 4063234 = ET_EXEC|EM_X86_64)
//   ev    : bytes 20..23 (1 = EV_CURRENT)
//   entry : bytes 24..27 (e_entry low u32 > 0)
//   phoff : bytes 32..35 (64 = e_phoff)
//   eh_pe : bytes 52..55 (3670080 = e_ehsize(64) | e_phentsize(56)<<16)
//   phnum : bytes 56..57 (1..4 = e_phnum)
//   pt0..3: bytes 64..67, 120..123, 176..179, 232..235 (p_type of phdr 0..3)
// Returns 0 on PASS, or fail-closed error code 201..206:
//   201: invalid ELF64 LE v1 ident
//   202: not x86_64 ET_EXEC v1
//   203: invalid e_entry <= 0 or e_phoff != 64
//   204: invalid e_ehsize != 64 or e_phentsize != 56
//   205: e_phnum out of 1..4
//   206: forbidden PT_DYNAMIC(2) or PT_INTERP(3) detected

fn gs_elf64_guard_check(
  id_lo:int, id_hi:int, et_em:int, ev:int,
  entry:int, phoff:int, eh_pe:int, phnum:int,
  pt0:int, pt1:int, pt2:int, pt3:int
) -> int
  ensures result == 0 || (result >= 201 && result <= 206)
  = id_lo != 1179403647 || id_hi != 65794 ? 201 :
    (et_em != 4063234 || ev != 1 ? 202 :
    (entry <= 0 || phoff != 64 ? 203 :
    (eh_pe != 3670080 ? 204 :
    (phnum < 1 || phnum > 4 ? 205 :
    (pt0 == 2 || pt0 == 3 ||
     (phnum >= 2 && (pt1 == 2 || pt1 == 3)) ||
     (phnum >= 3 && (pt2 == 2 || pt2 == 3)) ||
     (phnum >= 4 && (pt3 == 2 || pt3 == 3)) ? 206 : 0)))));
