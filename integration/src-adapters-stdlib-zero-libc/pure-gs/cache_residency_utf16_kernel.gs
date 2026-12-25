// Pure-GS Zero-Libc Cache Residency & Strict UTF-8 -> UTF-16 Length Kernel (C-FREEZE: zero C).
// Exact mirror of phase3/cache_residency_utf16_gate.c:
//   calc_residency, utf8_to_utf16_len
// Input region (64 i32 slots):
//   mode = buf[0]
//   mode 1 (--residency): buf[1]=inputs, buf[2]=nodes, buf[3]=utf16_bytes, buf[4]=decls, buf[5]=dep_bytes
//     -> out: buf[0]=0, buf[1]=estimatedBytes
//   mode 2 (--utf16-len): buf[1]=len (0..62), buf[2..1+len]=raw UTF-8 bytes (0..255)
//     -> out: buf[0]=0, buf[1]=utf16_units | buf[0]=201, buf[1]=0

fn pack_u8(err: int, rem: int, olen: int, units: int, cp: int) -> int =
  err + rem * 2 + olen * 8 + units * 32 + cp * 4096;

fn finish_utf8(olen: int, units: int, ncp: int) -> int =
  (olen == 1) ? ((ncp < 128) ? 1 : pack_u8(0, 0, 0, units + 1, 0)) : (
    (olen == 2) ? ((ncp < 2048 || (ncp >= 55296 && ncp <= 57343)) ? 1 : pack_u8(0, 0, 0, units + 1, 0)) : (
      (olen == 3) ? ((ncp < 65536 || ncp > 1114111) ? 1 : pack_u8(0, 0, 0, units + 2, 0)) : 1
    )
  );

fn step_u8_byte(b: ints, n: int, idx: int, st: int) -> int =
  (idx >= n || (st % 2) != 0) ? st : (
    let byte = ints_get(b, 2 + idx, 0) in
    (byte < 0 || byte > 255) ? 1 : (
      let rem = (st / 2) % 4 in
      let olen = (st / 8) % 4 in
      let units = (st / 32) % 128 in
      let cp = st / 4096 in
      (rem == 0) ? (
        (byte < 128) ? pack_u8(0, 0, 0, units + 1, 0) : (
          (byte >= 192 && byte < 224) ? pack_u8(0, 1, 1, units, byte - 192) : (
            (byte >= 224 && byte < 240) ? pack_u8(0, 2, 2, units, byte - 224) : (
              (byte >= 240 && byte < 248) ? pack_u8(0, 3, 3, units, byte - 240) : 1
            )
          )
        )
      ) : (
        (byte < 128 || byte >= 192) ? 1 : (
          let ncp = cp * 64 + (byte - 128) in
          let nrem = rem - 1 in
          (nrem > 0) ? pack_u8(0, nrem, olen, units, ncp) : finish_utf8(olen, units, ncp)
        )
      )
    )
  );

fn step_u8_4(b: ints, n: int, idx: int, st: int) -> int =
  let s1 = step_u8_byte(b, n, idx, st) in
  let s2 = step_u8_byte(b, n, idx + 1, s1) in
  let s3 = step_u8_byte(b, n, idx + 2, s2) in
  step_u8_byte(b, n, idx + 3, s3);

fn step_u8_16(b: ints, n: int, idx: int, st: int) -> int =
  let s1 = step_u8_4(b, n, idx, st) in
  let s2 = step_u8_4(b, n, idx + 4, s1) in
  let s3 = step_u8_4(b, n, idx + 8, s2) in
  step_u8_4(b, n, idx + 12, s3);

fn step_u8_64(b: ints, n: int, st: int) -> int =
  let s1 = step_u8_16(b, n, 0, st) in
  let s2 = step_u8_16(b, n, 16, s1) in
  let s3 = step_u8_16(b, n, 32, s2) in
  step_u8_16(b, n, 48, s3);

fn out2(b: ints, r0: int, r1: int) -> ints =
  ints_set(ints_set(b, 0, r0), 1, r1);

fn cache_residency_utf16_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 1) ? (
    let inputs = ints_get(buf, 1, 0) in
    let nodes = ints_get(buf, 2, 0) in
    let utf16_b = ints_get(buf, 3, 0) in
    let decls = ints_get(buf, 4, 0) in
    let dep_b = ints_get(buf, 5, 0) in
    (inputs < 0 || nodes < 0 || utf16_b < 0 || decls < 0 || dep_b < 0) ? out2(buf, 2, 0) : (
      let total = utf16_b + nodes * 192 + decls * 256 + inputs * 4096 + dep_b in
      out2(buf, 0, total)
    )
  ) : (
    (mode == 2) ? (
      let n = ints_get(buf, 1, 0) in
      (n < 0 || n > 62) ? out2(buf, 201, 0) : (
        let st = step_u8_64(buf, n, 0) in
        let err = st % 2 in
        let rem = (st / 2) % 4 in
        let units = (st / 32) % 128 in
        (err != 0 || rem != 0) ? out2(buf, 201, 0) : out2(buf, 0, units)
      )
    ) : out2(buf, 2, 0)
  );
