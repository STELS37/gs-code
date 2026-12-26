// Pure-GS W111: src/cli.mjs:15036-15130
// auditZeroDependencyElf header magic/class/endian check, phdr bounds check,
// pType classification, and final zeroDependency verdict.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = ELF64-LE magic check:
//       a1=buf_len, a2=b0, a3=b1, a4=b2, a5=b3, a6=ei_class, a7=ei_data
//       returns:
//         10 = valid ELF64-LE (buf_len>=64 && 7f 45 4c 46 && class=2 && data=1)
//         1  = not-an-elf (buf_len<64 or bad magic)
//         2  = not-elf64-le
//   1 = phdr entry bounds check:
//       a1=e_phoff, a2=i, a3=e_phentsize, a4=buf_len
//       returns: 1 if (e_phoff + i * e_phentsize + 4 <= buf_len), else 0
//   2 = phdr p_type classification:
//       a1=p_type
//       returns: 1=PT_LOAD, 2=PT_DYNAMIC, 3=PT_INTERP, 0=other
//   3 = zeroDependency verdict:
//       a1=e_type, a2=e_machine, a3=has_interp, a4=has_dynamic, a5=load_segments
//       returns: 1 if (e_type==2 && e_machine==62 && has_interp==0 && has_dynamic==0 && load_segments>=1), else 0
//   else returns 0

fn elf_magic_check(
  len: int,
  b0: int,
  b1: int,
  b2: int,
  b3: int,
  cls: int,
  data: int
) -> int =
  ((len < 64) || (b0 != 127) || (b1 != 69) || (b2 != 76) || (b3 != 70))
    ? 1
    : (((cls != 2) || (data != 1)) ? 2 : 10);

fn phdr_bounds_ok(phoff: int, idx: int, phentsize: int, len: int) -> int =
  (phoff + (idx * phentsize) + 4) <= len ? 1 : 0;

fn phdr_classify(ptype: int) -> int =
  (ptype == 1) ? 1 : ((ptype == 2) ? 2 : ((ptype == 3) ? 3 : 0));

fn zero_dep_verdict(
  etype: int,
  emach: int,
  has_interp: int,
  has_dyn: int,
  loads: int
) -> int =
  (etype == 2)
    && (emach == 62)
    && (has_interp == 0)
    && (has_dyn == 0)
    && (loads >= 1)
    ? 1
    : 0;

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? elf_magic_check(a1, a2, a3, a4, a5, a6, a7)
    : ((a0 == 1)
        ? phdr_bounds_ok(a1, a2, a3, a4)
        : ((a0 == 2)
            ? phdr_classify(a1)
            : ((a0 == 3)
                ? zero_dep_verdict(a1, a2, a3, a4, a5)
                : 0)));
