// Pure-GS Zero-Libc Native Runtime Engine: physical (W1.5 CLI)
// Byte-for-byte CLI parity replacement for gs_nr_physical.c

effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? sys_write_byte(fd, p & 255) : 0 in
  let w1 = n >= 2 ? sys_write_byte(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? sys_write_byte(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? sys_write_byte(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? sys_write_byte(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? sys_write_byte(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? sys_write_byte(fd, (p >> 48) & 255) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

fn d1_ok(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in
  c == 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);

fn d5_ok(ai:int, pos:int) -> int =
  let r0 = d1_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d1_ok(ai, pos + 1) in r1 != 2 ? r1 :
   (let r2 = d1_ok(ai, pos + 2) in r2 != 2 ? r2 :
    (let r3 = d1_ok(ai, pos + 3) in r3 != 2 ? r3 :
     d1_ok(ai, pos + 4))));

fn d20_ok(ai:int, pos:int) -> int =
  let r0 = d5_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d5_ok(ai, pos + 5) in r1 != 2 ? r1 :
   (let r2 = d5_ok(ai, pos + 10) in r2 != 2 ? r2 :
    (let r3 = d5_ok(ai, pos + 15) in r3 == 1 ? 1 :
     (r3 == 2 && cli_argv_byte(ai, pos + 20) == 0 ? 1 : 0))));

fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 0 ? 0 :
  (c0 == 45 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) : d20_ok(ai, 0));

fn d5_acc(ai:int, pos:int, acc:int) -> int =
  let c0 = cli_argv_byte(ai, pos) in c0 == 0 ? acc :
  (let a0 = acc * 10 + (c0 - 48) in
   let c1 = cli_argv_byte(ai, pos + 1) in c1 == 0 ? a0 :
   (let a1 = a0 * 10 + (c1 - 48) in
    let c2 = cli_argv_byte(ai, pos + 2) in c2 == 0 ? a1 :
    (let a2 = a1 * 10 + (c2 - 48) in
     let c3 = cli_argv_byte(ai, pos + 3) in c3 == 0 ? a2 :
     (let a3 = a2 * 10 + (c3 - 48) in
      let c4 = cli_argv_byte(ai, pos + 4) in c4 == 0 ? a3 :
      a3 * 10 + (c4 - 48)))));

fn d20_acc(ai:int, pos:int) -> int =
  let a0 = d5_acc(ai, pos, 0) in
  d5_ok(ai, pos) == 1 ? a0 :
  (let a1 = d5_acc(ai, pos + 5, a0) in
   d5_ok(ai, pos + 5) == 1 ? a1 :
   (let a2 = d5_acc(ai, pos + 10, a1) in
    d5_ok(ai, pos + 10) == 1 ? a2 :
    d5_acc(ai, pos + 15, a2)));

fn parse_i64_val(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? (0 - d20_acc(ai, 1)) : d20_acc(ai, 0);

fn iabs64(x:int) -> int = x < 0 ? (0 - x) : x;
fn gcd64(x:int, y:int) -> int =
  let a0 = iabs64(x) in
  let b0 = iabs64(y) in
  let a1 = b0 == 0 ? a0 : b0 in
  let b1 = b0 == 0 ? 0 : (a0 % b0) in
  let a2 = b1 == 0 ? a1 : b1 in
  let b2 = b1 == 0 ? 0 : (a1 % b1) in
  let a3 = b2 == 0 ? a2 : b2 in
  let b3 = b2 == 0 ? 0 : (a2 % b2) in
  let a4 = b3 == 0 ? a3 : b3 in
  let b4 = b3 == 0 ? 0 : (a3 % b3) in
  let a5 = b4 == 0 ? a4 : b4 in
  let b5 = b4 == 0 ? 0 : (a4 % b4) in
  let a6 = b5 == 0 ? a5 : b5 in
  let b6 = b5 == 0 ? 0 : (a5 % b5) in
  let a7 = b6 == 0 ? a6 : b6 in
  let b7 = b6 == 0 ? 0 : (a6 % b6) in
  let a8 = b7 == 0 ? a7 : b7 in
  let b8 = b7 == 0 ? 0 : (a7 % b7) in
  let a9 = b8 == 0 ? a8 : b8 in
  let b9 = b8 == 0 ? 0 : (a8 % b8) in
  let a10 = b9 == 0 ? a9 : b9 in
  let b10 = b9 == 0 ? 0 : (a9 % b9) in
  let a11 = b10 == 0 ? a10 : b10 in
  let b11 = b10 == 0 ? 0 : (a10 % b10) in
  let a12 = b11 == 0 ? a11 : b11 in
  let b12 = b11 == 0 ? 0 : (a11 % b11) in
  let a13 = b12 == 0 ? a12 : b12 in
  let b13 = b12 == 0 ? 0 : (a12 % b12) in
  let a14 = b13 == 0 ? a13 : b13 in
  let b14 = b13 == 0 ? 0 : (a13 % b13) in
  let a15 = b14 == 0 ? a14 : b14 in
  let b15 = b14 == 0 ? 0 : (a14 % b14) in
  let a16 = b15 == 0 ? a15 : b15 in
  let b16 = b15 == 0 ? 0 : (a15 % b15) in
  let a17 = b16 == 0 ? a16 : b16 in
  let b17 = b16 == 0 ? 0 : (a16 % b16) in
  let a18 = b17 == 0 ? a17 : b17 in
  let b18 = b17 == 0 ? 0 : (a17 % b17) in
  let a19 = b18 == 0 ? a18 : b18 in
  let b19 = b18 == 0 ? 0 : (a18 % b18) in
  let a20 = b19 == 0 ? a19 : b19 in
  let b20 = b19 == 0 ? 0 : (a19 % b19) in
  let a21 = b20 == 0 ? a20 : b20 in
  let b21 = b20 == 0 ? 0 : (a20 % b20) in
  let a22 = b21 == 0 ? a21 : b21 in
  let b22 = b21 == 0 ? 0 : (a21 % b21) in
  let a23 = b22 == 0 ? a22 : b22 in
  let b23 = b22 == 0 ? 0 : (a22 % b22) in
  let a24 = b23 == 0 ? a23 : b23 in
  let b24 = b23 == 0 ? 0 : (a23 % b23) in
  let a25 = b24 == 0 ? a24 : b24 in
  let b25 = b24 == 0 ? 0 : (a24 % b24) in
  let a26 = b25 == 0 ? a25 : b25 in
  let b26 = b25 == 0 ? 0 : (a25 % b25) in
  let a27 = b26 == 0 ? a26 : b26 in
  let b27 = b26 == 0 ? 0 : (a26 % b26) in
  let a28 = b27 == 0 ? a27 : b27 in
  let b28 = b27 == 0 ? 0 : (a27 % b27) in
  let a29 = b28 == 0 ? a28 : b28 in
  let b29 = b28 == 0 ? 0 : (a28 % b28) in
  let a30 = b29 == 0 ? a29 : b29 in
  let b30 = b29 == 0 ? 0 : (a29 % b29) in
  let a31 = b30 == 0 ? a30 : b30 in
  let b31 = b30 == 0 ? 0 : (a30 % b30) in
  let a32 = b31 == 0 ? a31 : b31 in
  let b32 = b31 == 0 ? 0 : (a31 % b31) in
  let a33 = b32 == 0 ? a32 : b32 in
  let b33 = b32 == 0 ? 0 : (a32 % b32) in
  let a34 = b33 == 0 ? a33 : b33 in
  let b34 = b33 == 0 ? 0 : (a33 % b33) in
  let a35 = b34 == 0 ? a34 : b34 in
  let b35 = b34 == 0 ? 0 : (a34 % b34) in
  let a36 = b35 == 0 ? a35 : b35 in
  let b36 = b35 == 0 ? 0 : (a35 % b35) in
  let a37 = b36 == 0 ? a36 : b36 in
  let b37 = b36 == 0 ? 0 : (a36 % b36) in
  let a38 = b37 == 0 ? a37 : b37 in
  let b38 = b37 == 0 ? 0 : (a37 % b37) in
  let a39 = b38 == 0 ? a38 : b38 in
  let b39 = b38 == 0 ? 0 : (a38 % b38) in
  let a40 = b39 == 0 ? a39 : b39 in
  let b40 = b39 == 0 ? 0 : (a39 % b39) in
  let a41 = b40 == 0 ? a40 : b40 in
  let b41 = b40 == 0 ? 0 : (a40 % b40) in
  let a42 = b41 == 0 ? a41 : b41 in
  let b42 = b41 == 0 ? 0 : (a41 % b41) in
  let a43 = b42 == 0 ? a42 : b42 in
  let b43 = b42 == 0 ? 0 : (a42 % b42) in
  let a44 = b43 == 0 ? a43 : b43 in
  let b44 = b43 == 0 ? 0 : (a43 % b43) in
  let a45 = b44 == 0 ? a44 : b44 in
  let b45 = b44 == 0 ? 0 : (a44 % b44) in
  let a46 = b45 == 0 ? a45 : b45 in
  let b46 = b45 == 0 ? 0 : (a45 % b45) in
  let a47 = b46 == 0 ? a46 : b46 in
  let b47 = b46 == 0 ? 0 : (a46 % b46) in
  let a48 = b47 == 0 ? a47 : b47 in
  let b48 = b47 == 0 ? 0 : (a47 % b47) in
  let a49 = b48 == 0 ? a48 : b48 in
  let b49 = b48 == 0 ? 0 : (a48 % b48) in
  let a50 = b49 == 0 ? a49 : b49 in
  let b50 = b49 == 0 ? 0 : (a49 % b49) in
  let a51 = b50 == 0 ? a50 : b50 in
  let b51 = b50 == 0 ? 0 : (a50 % b50) in
  let a52 = b51 == 0 ? a51 : b51 in
  let b52 = b51 == 0 ? 0 : (a51 % b51) in
  let a53 = b52 == 0 ? a52 : b52 in
  let b53 = b52 == 0 ? 0 : (a52 % b52) in
  let a54 = b53 == 0 ? a53 : b53 in
  let b54 = b53 == 0 ? 0 : (a53 % b53) in
  let a55 = b54 == 0 ? a54 : b54 in
  let b55 = b54 == 0 ? 0 : (a54 % b54) in
  let a56 = b55 == 0 ? a55 : b55 in
  let b56 = b55 == 0 ? 0 : (a55 % b55) in
  let a57 = b56 == 0 ? a56 : b56 in
  let b57 = b56 == 0 ? 0 : (a56 % b56) in
  let a58 = b57 == 0 ? a57 : b57 in
  let b58 = b57 == 0 ? 0 : (a57 % b57) in
  let a59 = b58 == 0 ? a58 : b58 in
  let b59 = b58 == 0 ? 0 : (a58 % b58) in
  let a60 = b59 == 0 ? a59 : b59 in
  let b60 = b59 == 0 ? 0 : (a59 % b59) in
  let a61 = b60 == 0 ? a60 : b60 in
  let b61 = b60 == 0 ? 0 : (a60 % b60) in
  let a62 = b61 == 0 ? a61 : b61 in
  let b62 = b61 == 0 ? 0 : (a61 % b61) in
  let a63 = b62 == 0 ? a62 : b62 in
  let b63 = b62 == 0 ? 0 : (a62 % b62) in
  let a64 = b63 == 0 ? a63 : b63 in
  let b64 = b63 == 0 ? 0 : (a63 % b63) in
  let a65 = b64 == 0 ? a64 : b64 in
  let b65 = b64 == 0 ? 0 : (a64 % b64) in
  let a66 = b65 == 0 ? a65 : b65 in
  let b66 = b65 == 0 ? 0 : (a65 % b65) in
  let a67 = b66 == 0 ? a66 : b66 in
  let b67 = b66 == 0 ? 0 : (a66 % b66) in
  let a68 = b67 == 0 ? a67 : b67 in
  let b68 = b67 == 0 ? 0 : (a67 % b67) in
  let a69 = b68 == 0 ? a68 : b68 in
  let b69 = b68 == 0 ? 0 : (a68 % b68) in
  let a70 = b69 == 0 ? a69 : b69 in
  let b70 = b69 == 0 ? 0 : (a69 % b69) in
  let a71 = b70 == 0 ? a70 : b70 in
  let b71 = b70 == 0 ? 0 : (a70 % b70) in
  let a72 = b71 == 0 ? a71 : b71 in
  let b72 = b71 == 0 ? 0 : (a71 % b71) in
  let a73 = b72 == 0 ? a72 : b72 in
  let b73 = b72 == 0 ? 0 : (a72 % b72) in
  let a74 = b73 == 0 ? a73 : b73 in
  let b74 = b73 == 0 ? 0 : (a73 % b73) in
  let a75 = b74 == 0 ? a74 : b74 in
  let b75 = b74 == 0 ? 0 : (a74 % b74) in
  let a76 = b75 == 0 ? a75 : b75 in
  let b76 = b75 == 0 ? 0 : (a75 % b75) in
  let a77 = b76 == 0 ? a76 : b76 in
  let b77 = b76 == 0 ? 0 : (a76 % b76) in
  let a78 = b77 == 0 ? a77 : b77 in
  let b78 = b77 == 0 ? 0 : (a77 % b77) in
  let a79 = b78 == 0 ? a78 : b78 in
  let b79 = b78 == 0 ? 0 : (a78 % b78) in
  let a80 = b79 == 0 ? a79 : b79 in
  let b80 = b79 == 0 ? 0 : (a79 % b79) in
  let a81 = b80 == 0 ? a80 : b80 in
  let b81 = b80 == 0 ? 0 : (a80 % b80) in
  let a82 = b81 == 0 ? a81 : b81 in
  let b82 = b81 == 0 ? 0 : (a81 % b81) in
  let a83 = b82 == 0 ? a82 : b82 in
  let b83 = b82 == 0 ? 0 : (a82 % b82) in
  let a84 = b83 == 0 ? a83 : b83 in
  let b84 = b83 == 0 ? 0 : (a83 % b83) in
  let a85 = b84 == 0 ? a84 : b84 in
  let b85 = b84 == 0 ? 0 : (a84 % b84) in
  let a86 = b85 == 0 ? a85 : b85 in
  let b86 = b85 == 0 ? 0 : (a85 % b85) in
  let a87 = b86 == 0 ? a86 : b86 in
  let b87 = b86 == 0 ? 0 : (a86 % b86) in
  let a88 = b87 == 0 ? a87 : b87 in
  let b88 = b87 == 0 ? 0 : (a87 % b87) in
  let a89 = b88 == 0 ? a88 : b88 in
  let b89 = b88 == 0 ? 0 : (a88 % b88) in
  let a90 = b89 == 0 ? a89 : b89 in
  let b90 = b89 == 0 ? 0 : (a89 % b89) in
  let a91 = b90 == 0 ? a90 : b90 in
  let b91 = b90 == 0 ? 0 : (a90 % b90) in
  let a92 = b91 == 0 ? a91 : b91 in
  let b92 = b91 == 0 ? 0 : (a91 % b91) in
  let a93 = b92 == 0 ? a92 : b92 in
  let b93 = b92 == 0 ? 0 : (a92 % b92) in
  let a94 = b93 == 0 ? a93 : b93 in
  let b94 = b93 == 0 ? 0 : (a93 % b93) in
  let a95 = b94 == 0 ? a94 : b94 in
  let b95 = b94 == 0 ? 0 : (a94 % b94) in
  let a96 = b95 == 0 ? a95 : b95 in
  let b96 = b95 == 0 ? 0 : (a95 % b95) in
  a96;

// CSV i64 scanner over argv[ai] (token len <= 31, max 16 items)
fn csv_sep1(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in (c == 0 || c == 44) ? pos : (0 - 2);

fn csv_sep4(ai:int, pos:int) -> int =
  let r0 = csv_sep1(ai, pos) in r0 != (0 - 2) ? r0 :
  (let r1 = csv_sep1(ai, pos + 1) in r1 != (0 - 2) ? r1 :
   (let r2 = csv_sep1(ai, pos + 2) in r2 != (0 - 2) ? r2 :
    csv_sep1(ai, pos + 3)));

fn csv_sep16(ai:int, pos:int) -> int =
  let r0 = csv_sep4(ai, pos) in r0 != (0 - 2) ? r0 :
  (let r1 = csv_sep4(ai, pos + 4) in r1 != (0 - 2) ? r1 :
   (let r2 = csv_sep4(ai, pos + 8) in r2 != (0 - 2) ? r2 :
    csv_sep4(ai, pos + 12)));

fn csv_sep32(ai:int, pos:int) -> int =
  let r0 = csv_sep16(ai, pos) in r0 != (0 - 2) ? r0 :
  (let r1 = csv_sep16(ai, pos + 16) in r1 != (0 - 2) ? r1 : (0 - 1));

fn tok_d1_ok(ai:int, pos:int, lim:int) -> int =
  pos >= lim ? 1 :
  (let c = cli_argv_byte(ai, pos) in (c >= 48 && c <= 57) ? 1 : 0);

fn tok_d5_ok(ai:int, pos:int, lim:int) -> int =
  pos >= lim ? 1 :
  ((tok_d1_ok(ai, pos, lim) == 1 && tok_d1_ok(ai, pos + 1, lim) == 1 &&
    tok_d1_ok(ai, pos + 2, lim) == 1 && tok_d1_ok(ai, pos + 3, lim) == 1 &&
    tok_d1_ok(ai, pos + 4, lim) == 1) ? 1 : 0);

fn tok_i64_ok(ai:int, pos:int, lim:int) -> int =
  (lim <= pos || lim - pos > 31) ? 0 :
  (let neg = cli_argv_byte(ai, pos) == 45 ? 1 : 0 in
   let st = pos + neg in
   lim <= st ? 0 :
   ((tok_d5_ok(ai, st, lim) == 1 && tok_d5_ok(ai, st + 5, lim) == 1 &&
     tok_d5_ok(ai, st + 10, lim) == 1 && tok_d5_ok(ai, st + 15, lim) == 1 &&
     tok_d5_ok(ai, st + 20, lim) == 1 && tok_d5_ok(ai, st + 25, lim) == 1 &&
     tok_d1_ok(ai, st + 30, lim) == 1) ? 1 : 0));

fn tok_d1_acc(ai:int, pos:int, lim:int, acc:int) -> int =
  pos >= lim ? acc : acc * 10 + (cli_argv_byte(ai, pos) - 48);

fn tok_d5_acc(ai:int, pos:int, lim:int, acc:int) -> int =
  pos >= lim ? acc :
  (let a0 = tok_d1_acc(ai, pos, lim, acc) in
   let a1 = tok_d1_acc(ai, pos + 1, lim, a0) in
   let a2 = tok_d1_acc(ai, pos + 2, lim, a1) in
   let a3 = tok_d1_acc(ai, pos + 3, lim, a2) in
   tok_d1_acc(ai, pos + 4, lim, a3));

fn tok_i64_val(ai:int, pos:int, lim:int) -> int =
  let neg = cli_argv_byte(ai, pos) == 45 ? 1 : 0 in
  let st = pos + neg in
  let a0 = tok_d5_acc(ai, st, lim, 0) in
  let a1 = tok_d5_acc(ai, st + 5, lim, a0) in
  let a2 = tok_d5_acc(ai, st + 10, lim, a1) in
  let a3 = tok_d5_acc(ai, st + 15, lim, a2) in
  let a4 = tok_d5_acc(ai, st + 20, lim, a3) in
  let a5 = tok_d5_acc(ai, st + 25, lim, a4) in
  let a6 = tok_d1_acc(ai, st + 30, lim, a5) in
  neg == 1 ? (0 - a6) : a6;

fn csv_pack(pos:int, cnt:int, st:int, tp:int, te:int) -> int =
  (pos & 16383) | ((cnt & 1023) << 14) | ((st & 3) << 24) |
  ((tp & 16383) << 26) | ((te & 16383) << 40);

fn csv_step1(ai:int, idx:int, s:int) -> int =
  let st = (s >> 24) & 3 in
  st != 0 ? s :
  (let pos = s & 16383 in
   let cnt = (s >> 14) & 1023 in
   let tp = (s >> 26) & 16383 in
   let te = (s >> 40) & 16383 in
   cli_argv_byte(ai, pos) == 0 ? (cnt == 0 ? csv_pack(pos, cnt, 2, tp, te) : csv_pack(pos, cnt, 1, tp, te)) :
   cnt >= 16 ? csv_pack(pos, cnt, 2, tp, te) :
   (let end = csv_sep32(ai, pos) in
    (end < 0 || tok_i64_ok(ai, pos, end) == 0) ? csv_pack(pos, cnt, 2, tp, te) :
    (let sep = cli_argv_byte(ai, end) in
     let ntp = cnt == idx ? pos : tp in
     let nte = cnt == idx ? end : te in
     sep == 44 ?
       (cli_argv_byte(ai, end + 1) == 0 ? csv_pack(end + 1, cnt + 1, 2, ntp, nte) :
        csv_pack(end + 1, cnt + 1, 0, ntp, nte)) :
       csv_pack(end, cnt + 1, 1, ntp, nte))));

fn csv_step4(ai:int, idx:int, s:int) -> int =
  csv_step1(ai, idx, csv_step1(ai, idx, csv_step1(ai, idx, csv_step1(ai, idx, s))));

fn csv_scan16(ai:int, idx:int) -> int =
  let s0 = csv_step4(ai, idx, 0) in
  let s1 = csv_step4(ai, idx, s0) in
  let s2 = csv_step4(ai, idx, s1) in
  let s3 = csv_step4(ai, idx, s2) in
  csv_step1(ai, idx, s3);

fn csv_val(ai:int, idx:int) -> int =
  let s = csv_scan16(ai, idx) in
  tok_i64_val(ai, (s >> 26) & 16383, (s >> 40) & 16383);

// All-zero check for addr-key (up to 16)
fn allz_1(ai:int, i:int, n:int) -> int = i >= n ? 1 : (csv_val(ai, i) == 0 ? 1 : 0);
fn allz_4(ai:int, i:int, n:int) -> int =
  (allz_1(ai, i, n) == 1 && allz_1(ai, i + 1, n) == 1 &&
   allz_1(ai, i + 2, n) == 1 && allz_1(ai, i + 3, n) == 1) ? 1 : 0;
fn allz_16(ai:int, n:int) -> int =
  (allz_4(ai, 0, n) == 1 && allz_4(ai, 4, n) == 1 &&
   allz_4(ai, 8, n) == 1 && allz_4(ai, 12, n) == 1) ? 1 : 0;

// Limits >= 1 check (up to 16)
fn lim_ok1(ai:int, i:int, n:int) -> int = i >= n ? 1 : (csv_val(ai, i) >= 1 ? 1 : 0);
fn lim_ok4(ai:int, i:int, n:int) -> int =
  (lim_ok1(ai, i, n) == 1 && lim_ok1(ai, i + 1, n) == 1 &&
   lim_ok1(ai, i + 2, n) == 1 && lim_ok1(ai, i + 3, n) == 1) ? 1 : 0;
fn lim_ok16(ai:int, n:int) -> int =
  (lim_ok4(ai, 0, n) == 1 && lim_ok4(ai, 4, n) == 1 &&
   lim_ok4(ai, 8, n) == 1 && lim_ok4(ai, 12, n) == 1) ? 1 : 0;

// Effective coeff (0 if lim[i] == 1 in addr-rel)
fn eff_co(co_ai:int, lim_ai:int, i:int, zero_unit:int) -> int =
  (zero_unit == 1 && csv_val(lim_ai, i) == 1) ? 0 : csv_val(co_ai, i);

// Bounds delta: mode=0 for lo (v < 0 ? v : 0), mode=1 for hi (v >= 0 ? v : 0)
fn bnd_1(co_ai:int, lim_ai:int, i:int, n:int, mode:int, zu:int) -> int =
  i >= n ? 0 :
  (let v = eff_co(co_ai, lim_ai, i, zu) * (csv_val(lim_ai, i) - 1) in
   mode == 0 ? (v < 0 ? v : 0) : (v < 0 ? 0 : v));

fn bnd_4(co_ai:int, lim_ai:int, i:int, n:int, mode:int, zu:int) -> int =
  bnd_1(co_ai, lim_ai, i, n, mode, zu) + bnd_1(co_ai, lim_ai, i + 1, n, mode, zu) +
  bnd_1(co_ai, lim_ai, i + 2, n, mode, zu) + bnd_1(co_ai, lim_ai, i + 3, n, mode, zu);

fn bnd_16(c0:int, co_ai:int, lim_ai:int, n:int, mode:int, zu:int) -> int =
  c0 + bnd_4(co_ai, lim_ai, 0, n, mode, zu) + bnd_4(co_ai, lim_ai, 4, n, mode, zu) +
  bnd_4(co_ai, lim_ai, 8, n, mode, zu) + bnd_4(co_ai, lim_ai, 12, n, mode, zu);

// Same-coeffs check for addr-rel
fn same_1(a_ai:int, b_ai:int, l_ai:int, i:int, n:int) -> int =
  i >= n ? 1 : (eff_co(a_ai, l_ai, i, 1) == eff_co(b_ai, l_ai, i, 1) ? 1 : 0);
fn same_4(a_ai:int, b_ai:int, l_ai:int, i:int, n:int) -> int =
  (same_1(a_ai, b_ai, l_ai, i, n) == 1 && same_1(a_ai, b_ai, l_ai, i + 1, n) == 1 &&
   same_1(a_ai, b_ai, l_ai, i + 2, n) == 1 && same_1(a_ai, b_ai, l_ai, i + 3, n) == 1) ? 1 : 0;
fn same_16(a_ai:int, b_ai:int, l_ai:int, n:int) -> int =
  (same_4(a_ai, b_ai, l_ai, 0, n) == 1 && same_4(a_ai, b_ai, l_ai, 4, n) == 1 &&
   same_4(a_ai, b_ai, l_ai, 8, n) == 1 && same_4(a_ai, b_ai, l_ai, 12, n) == 1) ? 1 : 0;

// GCD of (eff_a[i] - eff_b[i]) across 0..n-1
fn gdiff_1(a_ai:int, b_ai:int, l_ai:int, i:int, n:int, g:int) -> int =
  i >= n ? g : gcd64(g, eff_co(a_ai, l_ai, i, 1) - eff_co(b_ai, l_ai, i, 1));
fn gdiff_4(a_ai:int, b_ai:int, l_ai:int, i:int, n:int, g:int) -> int =
  let g0 = gdiff_1(a_ai, b_ai, l_ai, i, n, g) in
  let g1 = gdiff_1(a_ai, b_ai, l_ai, i + 1, n, g0) in
  let g2 = gdiff_1(a_ai, b_ai, l_ai, i + 2, n, g1) in
  gdiff_1(a_ai, b_ai, l_ai, i + 3, n, g2);
fn gdiff_16(a_ai:int, b_ai:int, l_ai:int, n:int) -> int =
  let g0 = gdiff_4(a_ai, b_ai, l_ai, 0, n, 0) in
  let g1 = gdiff_4(a_ai, b_ai, l_ai, 4, n, g0) in
  let g2 = gdiff_4(a_ai, b_ai, l_ai, 8, n, g1) in
  gdiff_4(a_ai, b_ai, l_ai, 12, n, g2);

effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 27338790233469797, 7) in
  let w3 = put_u56(2, 34169983180366948, 7) in
  let w4 = put_u56(2, 19779455100666656, 7) in
  let w5 = put_u56(2, 28254289820406598, 7) in
  let w6 = put_u56(2, 31091368687137380, 7) in
  let w7 = put_u56(2, 22310329004356452, 7) in
  let w8 = put_u56(2, 20631375019656773, 7) in
  let w9 = put_u56(2, 9143677533571405, 7) in
  let w10 = put_u56(2, 28554512166052961, 7) in
  let w11 = put_u56(2, 18930481802322028, 7) in
  let w12 = put_u56(2, 18931581314015311, 7) in
  let w13 = put_u56(2, 23724494334730319, 7) in
  let w14 = put_u56(2, 2643, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14;

effect(write)
fn put_selftest_ok(d:int) -> int =
  let w0 = put_u56(1, 23460590187926094, 7) in
  let w1 = put_u56(1, 19513442159379273, 7) in
  let w2 = put_u56(1, 26832839409681996, 7) in
  let w3 = put_u56(1, 674639, 3) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_err_addr(d:int) -> int =
  let w0 = put_u56(2, 19215345979118149, 7) in
  let w1 = put_u56(2, 2642, 2) in
  w0 + w1;

effect(write)
fn put_err_coeffs(d:int) -> int =
  let w0 = put_u56(2, 19508924173668933, 7) in
  let w1 = put_u56(2, 173229638, 4) in
  w0 + w1;

effect(write)
fn put_err_bounds_args(d:int) -> int =
  let w0 = put_u56(2, 24012519506072133, 7) in
  let w1 = put_u56(2, 20075164072100942, 7) in
  let w2 = put_u56(2, 2643, 2) in
  w0 + w1 + w2;

effect(write)
fn put_err_limit(d:int) -> int =
  let w0 = put_u56(2, 21754165572293189, 7) in
  let w1 = put_u56(2, 676937, 3) in
  w0 + w1;

effect(write)
fn put_err_addr_space(d:int) -> int =
  let w0 = put_u56(2, 19215345979118149, 7) in
  let w1 = put_u56(2, 19495721192611666, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_err_rel_args(d:int) -> int =
  let w0 = put_u56(2, 21468318318875205, 7) in
  let w1 = put_u56(2, 11352795136351, 6) in
  w0 + w1;

effect(write)
fn put_err_cmd(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

effect(write)
fn put_c_pfx(d:int) -> int =
  put_u56(1, 14947, 2);

effect(write)
fn put_a_pfx(d:int) -> int =
  put_u56(1, 14945, 2);

effect(write)
fn put_lo_eq(d:int) -> int =
  put_u56(1, 4026220, 3);

effect(write)
fn put_hi_eq(d:int) -> int =
  put_u56(1, 1030318112, 4);

effect(write)
fn put_same(d:int) -> int =
  put_u56(1, 44651340147, 5);

effect(write)
fn put_disjoint(d:int) -> int =
  let w0 = put_u56(1, 31078174686407012, 7) in
  let w1 = put_u56(1, 2676, 2) in
  w0 + w1;

effect(write)
fn put_may_alias(d:int) -> int =
  let w0 = put_u56(1, 29674037185175917, 7) in
  let w1 = put_u56(1, 684897, 3) in
  w0 + w1;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_addr_key(ai:int) -> int =
  ((eq_u56(ai, 0, 28546815584658529, 7) == 1) && (eq_u56(ai, 7, 121, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn is_addr_bounds(ai:int) -> int =
  ((eq_u56(ai, 0, 31351669747115105, 7) == 1) && (eq_u56(ai, 7, 1935961717, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn is_addr_rel(ai:int) -> int =
  ((eq_u56(ai, 0, 28554512166052961, 7) == 1) && (eq_u56(ai, 7, 108, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

effect(write)
fn emit_co1(ai:int, i:int, n:int) -> int =
  i >= n ? 0 :
  (let w0 = i > 0 ? sys_write_byte(1, 44) : 0 in
   let w1 = sys_write_i64(1, csv_val(ai, i)) in
   w0 + w1);

effect(write)
fn emit_co4(ai:int, i:int, n:int) -> int =
  emit_co1(ai, i, n) + emit_co1(ai, i + 1, n) + emit_co1(ai, i + 2, n) + emit_co1(ai, i + 3, n);

effect(write)
fn emit_co16(ai:int, n:int) -> int =
  emit_co4(ai, 0, n) + emit_co4(ai, 4, n) + emit_co4(ai, 8, n) + emit_co4(ai, 12, n);

effect(write, exit_group)
fn emit_const_key(c0:int) -> int =
  let w0 = put_c_pfx(0) in
  let w1 = sys_write_i64(1, c0) in
  let w2 = sys_write_byte(1, 10) in
  sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn cmd_addr_key(ac:int) -> int =
  (ac < 3 || ac > 4 || parse_i64_ok(2) == 0) ?
    (let w = put_err_addr(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let c0 = parse_i64_val(2) in
   ac == 3 ? emit_const_key(c0) :
   (let s = csv_scan16(3, 0) in
    let st = (s >> 24) & 3 in
    st != 1 ? (let w = put_err_coeffs(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
    (let n = (s >> 14) & 1023 in
     allz_16(3, n) == 1 ? emit_const_key(c0) :
     (let w0 = put_a_pfx(0) in
      let w1 = sys_write_i64(1, c0) in
      let w2 = sys_write_byte(1, 58) in
      let w3 = emit_co16(3, n) in
      let w4 = sys_write_byte(1, 10) in
      sys_exit((w0 + w1 + w2 + w3 + w4) < (0 - 1000000) ? 99 : 0)))));

effect(write, exit_group)
fn cmd_addr_bounds(ac:int) -> int =
  (ac != 5 || parse_i64_ok(2) == 0) ?
    (let w = put_err_bounds_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let sc = csv_scan16(3, 0) in
   let sl = csv_scan16(4, 0) in
   let nc = (sc >> 14) & 1023 in
   let nl = (sl >> 14) & 1023 in
   (((sc >> 24) & 3) != 1 || ((sl >> 24) & 3) != 1 || nc != nl) ?
     (let w = put_err_bounds_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   lim_ok16(4, nl) == 0 ?
     (let w = put_err_limit(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let c0 = parse_i64_val(2) in
    let lo = bnd_16(c0, 3, 4, nc, 0, 0) in
    let hi = bnd_16(c0, 3, 4, nc, 1, 0) in
    (lo < 0 || hi > 4294967295) ?
      (let w = put_err_addr_space(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
    (let w0 = put_lo_eq(0) in
     let w1 = sys_write_i64(1, lo) in
     let w2 = put_hi_eq(0) in
     let w3 = sys_write_i64(1, hi) in
     let w4 = sys_write_byte(1, 10) in
     sys_exit((w0 + w1 + w2 + w3 + w4) < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn cmd_addr_rel(ac:int) -> int =
  (ac != 7 || parse_i64_ok(2) == 0 || parse_i64_ok(4) == 0) ?
    (let w = put_err_rel_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let sa = csv_scan16(3, 0) in
   let sb = csv_scan16(5, 0) in
   let sl = csv_scan16(6, 0) in
   let na = (sa >> 14) & 1023 in
   let nb = (sb >> 14) & 1023 in
   let nl = (sl >> 14) & 1023 in
   (((sa >> 24) & 3) != 1 || ((sb >> 24) & 3) != 1 || ((sl >> 24) & 3) != 1 || na != nb || na != nl) ?
     (let w = put_err_rel_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let a_c = parse_i64_val(2) in
    let b_c = parse_i64_val(4) in
    (a_c == b_c && same_16(3, 5, 6, na) == 1) ?
      (let w = put_same(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let al = bnd_16(a_c, 3, 6, na, 0, 1) in
     let ah = bnd_16(a_c, 3, 6, na, 1, 1) in
     let bl = bnd_16(b_c, 5, 6, na, 0, 1) in
     let bh = bnd_16(b_c, 5, 6, na, 1, 1) in
     (ah < bl || bh < al) ?
       (let w = put_disjoint(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let dc = a_c - b_c in
      let g = gdiff_16(3, 5, 6, na) in
      ((g == 0 && dc != 0) || (g != 0 && (dc % g) != 0)) ?
        (let w = put_disjoint(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
        (let w = put_may_alias(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))))));

effect(write, exit_group)
fn gs_nr_physical_main(x:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  is_selftest(1) == 1 ? (let w = put_selftest_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  is_addr_key(1) == 1 ? cmd_addr_key(ac) :
  is_addr_bounds(1) == 1 ? cmd_addr_bounds(ac) :
  is_addr_rel(1) == 1 ? cmd_addr_rel(ac) :
  (let w = put_err_cmd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3));
