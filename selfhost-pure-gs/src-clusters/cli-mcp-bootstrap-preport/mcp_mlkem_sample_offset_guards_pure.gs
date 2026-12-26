// Pure-GS W110: src/mcp-stdio.mjs:4301-4395
// ML-KEM matrix rejection-sample acceptance count, noise byte length,
// encryption-key rho offset, and PKE decrypt ciphertext slice offsets.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = rejection-sample acceptance count (0, 1, or 2):
//       a1=a, a2=b, a3=at
//       if at >= 256 -> 0
//       else acc_a = (a < 3329 ? 1 : 0),
//            acc_b = (b < 3329 && (at + acc_a) < 256 ? 1 : 0),
//            returns acc_a + acc_b
//   1 = mlkemSampleNoise raw byte length:
//       a1=eta
//       returns: 64 * eta
//   2 = mlkemEncryptionKey rho byte offset:
//       a1=k
//       returns: 384 * k
//   3 = mlkemPkeDecrypt u[i] slice byte offset:
//       a1=du, a2=i
//       returns: 32 * du * i
//   4 = mlkemPkeDecrypt v slice byte offset:
//       a1=du, a2=k
//       returns: 32 * du * k
//   else returns 0

fn sample_accept_count(a: int, b: int, at: int) -> int =
  (at >= 256)
    ? 0
    : (((a < 3329) ? 1 : 0)
        + (((b < 3329) && ((at + ((a < 3329) ? 1 : 0)) < 256)) ? 1 : 0));

fn noise_raw_len(eta: int) -> int =
  64 * eta;

fn ek_rho_offset(k: int) -> int =
  384 * k;

fn decrypt_slice_offset(du: int, idx: int) -> int =
  32 * du * idx;

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? sample_accept_count(a1, a2, a3)
    : ((a0 == 1)
        ? noise_raw_len(a1)
        : ((a0 == 2)
            ? ek_rho_offset(a1)
            : ((a0 == 3)
                ? decrypt_slice_offset(a1, a2)
                : ((a0 == 4)
                    ? decrypt_slice_offset(a1, a2)
                    : 0))));
