// Pure-GS W112: src/mcp-stdio.mjs:4396-4490
// ML-DSA (FIPS 204) profile sizes (44/65/87), dsaBytes extent check,
// and ML-KEM decapsulation private-key slice offsets.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = dsaProfile derived sizes:
//       a1=param_set (44, 65, 87)
//       a2=field (0=pkBytes, 1=skBytes, 2=sigBytes, 3=etaBits, 4=zBits, 5=wBits, 6=k, 7=l)
//       returns: derived value, or 0 for unknown param_set/field
//   1 = dsaBytes extent guard:
//       a1=is_u8, a2=has_extent, a3=len, a4=expected_extent
//       returns: 1 if (is_u8==1 && (has_extent==0 || len==expected_extent)), else 0
//   2 = mlkemDecapsulate dk slice end offsets:
//       a1=k, a2=slice (0=secret_end 384*k, 1=ek_end 768*k+32, 2=h_end 768*k+64)
//       returns: offset or 0 for unknown slice
//   else returns 0

fn dsa_k(p: int) -> int = (p == 44) ? 4 : ((p == 65) ? 6 : ((p == 87) ? 8 : 0));
fn dsa_l(p: int) -> int = (p == 44) ? 4 : ((p == 65) ? 5 : ((p == 87) ? 7 : 0));
fn dsa_eta_bits(p: int) -> int = ((p == 44) || (p == 87)) ? 3 : ((p == 65) ? 4 : 0);
fn dsa_z_bits(p: int) -> int = (p == 44) ? 18 : (((p == 65) || (p == 87)) ? 20 : 0);
fn dsa_w_bits(p: int) -> int = (p == 44) ? 6 : (((p == 65) || (p == 87)) ? 4 : 0);
fn dsa_omega(p: int) -> int = (p == 44) ? 80 : ((p == 65) ? 55 : ((p == 87) ? 75 : 0));
fn dsa_cbytes(p: int) -> int = (p == 44) ? 32 : ((p == 65) ? 48 : ((p == 87) ? 64 : 0));

fn dsa_profile_field(p: int, f: int) -> int =
  (dsa_k(p) == 0)
    ? 0
    : ((f == 0)
        ? (32 + (320 * dsa_k(p)))
        : ((f == 1)
            ? (128 + (32 * dsa_eta_bits(p) * (dsa_l(p) + dsa_k(p))) + (416 * dsa_k(p)))
            : ((f == 2)
                ? (dsa_cbytes(p) + (32 * dsa_z_bits(p) * dsa_l(p)) + dsa_omega(p) + dsa_k(p))
                : ((f == 3)
                    ? dsa_eta_bits(p)
                    : ((f == 4)
                        ? dsa_z_bits(p)
                        : ((f == 5)
                            ? dsa_w_bits(p)
                            : ((f == 6)
                                ? dsa_k(p)
                                : ((f == 7) ? dsa_l(p) : 0))))))));

fn dsa_bytes_ok(is_u8: int, has_ext: int, len: int, expected: int) -> int =
  (is_u8 == 1) && ((has_ext == 0) || (len == expected)) ? 1 : 0;

fn mlkem_decap_end(k: int, slice: int) -> int =
  (slice == 0)
    ? (384 * k)
    : ((slice == 1)
        ? ((768 * k) + 32)
        : ((slice == 2) ? ((768 * k) + 64) : 0));

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? dsa_profile_field(a1, a2)
    : ((a0 == 1)
        ? dsa_bytes_ok(a1, a2, a3, a4)
        : ((a0 == 2)
            ? mlkem_decap_end(a1, a2)
            : 0));
