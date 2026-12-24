// Pure-GS Native Zero-Libc ELF64 Binary Guard (30-scalar / 240-byte raw header+phdr validator)
// Reads 240 raw bytes directly from any ELF64 binary on stdin (zero awk, zero od, zero Python, zero libc).
// Returns 0 on PASS (static zero-libc x86_64 ELF64 ET_EXEC, 1..4 phdrs, zero PT_DYNAMIC/PT_INTERP),
// or fail-closed error code 201..207:
//   201: invalid ELF magic (\x7fELF)
//   202: not ELF64 little-endian v1
//   203: not x86_64 ET_EXEC v1
//   204: invalid e_entry or e_phoff != 64
//   205: invalid e_ehsize != 64 or e_phentsize != 56
//   206: e_phnum out of 1..4
//   207: forbidden PT_DYNAMIC(2) or PT_INTERP(3) detected (libc/dynamic linker)

fn gs_elf64_guard_check(
  w0:int, w1:int, w2:int, w3:int, w4:int,
  w5:int, w6:int, w7:int, w8:int, w9:int,
  w10:int, w11:int, w12:int, w13:int, w14:int,
  w15:int, w16:int, w17:int, w18:int, w19:int,
  w20:int, w21:int, w22:int, w23:int, w24:int,
  w25:int, w26:int, w27:int, w28:int, w29:int
) -> int
  ensures result == 0 || (result >= 201 && result <= 207)
  = (w0 & 4294967295) != 1179403647 ? 201 :
    (((w0 >> 32) & 255) != 2 || ((w0 >> 40) & 255) != 1 || ((w0 >> 48) & 255) != 1 ? 202 :
    ((w2 & 65535) != 2 || ((w2 >> 16) & 65535) != 62 || ((w2 >> 32) & 4294967295) != 1 ? 203 :
    (w3 <= 0 || w4 != 64 ? 204 :
    (((w6 >> 32) & 65535) != 64 || ((w6 >> 48) & 65535) != 56 ? 205 :
    ((w7 & 65535) < 1 || (w7 & 65535) > 4 ? 206 :
    ((w8 & 4294967295) == 2 || (w8 & 4294967295) == 3 ||
     ((w7 & 65535) >= 2 && ((w15 & 4294967295) == 2 || (w15 & 4294967295) == 3)) ||
     ((w7 & 65535) >= 3 && ((w22 & 4294967295) == 2 || (w22 & 4294967295) == 3)) ||
     ((w7 & 65535) >= 4 && ((w29 & 4294967295) == 2 || (w29 & 4294967295) == 3)) ? 207 : 0))))));
