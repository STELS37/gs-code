// Pure-GS W108: src/mcp-stdio.mjs:4196-4300
// packedFieldDot extent check, ML-KEM standard profile sizes (512/768/1024),
// mlkemExtent check, and canonical field coefficient guard (<= 3328).
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = packedFieldDot extent guard:
//       a1=count, a2=right_len, a3=base, a4=width, a5=view_byte_len
//       extent = base + 512*count
//       returns: 1 if (count>0 && right_len==count && extent*width<=view_byte_len), else 0
//   1 = mlkemProfile derived byte sizes:
//       a1=param_set (512, 768, 1024)
//       a2=field (0=ekBytes, 1=dkBytes, 2=ctBytes, 3=k, 4=eta1, 5=eta2, 6=du, 7=dv)
//       returns: derived value, or 0 for unknown param_set/field
//   2 = mlkemExtent guard:
//       a1=is_uint8array, a2=len, a3=expected_size
//       returns: 1 if (is_uint8array==1 && len==expected_size), else 0
//   3 = canonical ML-KEM coefficient guard:
//       a1=coeff
//       returns: 1 if coeff <= 3328, else 0
//   else returns 0

fn dot_extent_ok(count: int, right_len: int, base: int, width: int, view_len: int) -> int =
  (count > 0) && (right_len == count) && (((base + (512 * count)) * width) <= view_len) ? 1 : 0;

fn mlkem_profile_k(pset: int) -> int =
  (pset == 512) ? 2 : ((pset == 768) ? 3 : ((pset == 1024) ? 4 : 0));

fn mlkem_profile_eta1(pset: int) -> int =
  (pset == 512) ? 3 : (((pset == 768) || (pset == 1024)) ? 2 : 0);

fn mlkem_profile_eta2(pset: int) -> int =
  ((pset == 512) || (pset == 768) || (pset == 1024)) ? 2 : 0;

fn mlkem_profile_du(pset: int) -> int =
  ((pset == 512) || (pset == 768)) ? 10 : ((pset == 1024) ? 11 : 0);

fn mlkem_profile_dv(pset: int) -> int =
  ((pset == 512) || (pset == 768)) ? 4 : ((pset == 1024) ? 5 : 0);

fn mlkem_profile_field(pset: int, field: int) -> int =
  (mlkem_profile_k(pset) == 0)
    ? 0
    : ((field == 0)
        ? (384 * mlkem_profile_k(pset) + 32)
        : ((field == 1)
            ? (768 * mlkem_profile_k(pset) + 96)
            : ((field == 2)
                ? (32 * (mlkem_profile_du(pset) * mlkem_profile_k(pset) + mlkem_profile_dv(pset)))
                : ((field == 3)
                    ? mlkem_profile_k(pset)
                    : ((field == 4)
                        ? mlkem_profile_eta1(pset)
                        : ((field == 5)
                            ? mlkem_profile_eta2(pset)
                            : ((field == 6)
                                ? mlkem_profile_du(pset)
                                : ((field == 7) ? mlkem_profile_dv(pset) : 0))))))));

fn mlkem_extent_ok(is_u8: int, len: int, expected: int) -> int =
  (is_u8 == 1) && (len == expected) ? 1 : 0;

fn canonical_coeff_ok(coeff: int) -> int =
  (coeff <= 3328) ? 1 : 0;

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? dot_extent_ok(a1, a2, a3, a4, a5)
    : ((a0 == 1)
        ? mlkem_profile_field(a1, a2)
        : ((a0 == 2)
            ? mlkem_extent_ok(a1, a2, a3)
            : ((a0 == 3)
                ? canonical_coeff_ok(a1)
                : 0)));
