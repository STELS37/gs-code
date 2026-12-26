  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 1294757372 + s256_get_u32(c, 776)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 1396182291 + s256_get_u32(c, 780)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 1695183700 + s256_get_u32(c, 784)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 1986661051 + s256_get_u32(c, 788)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 2177026350 + s256_get_u32(c, 792)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 2456956037 + s256_get_u32(c, 796)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = s256_set_u32(c, 128, a7) in let _1 = s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
fn s256_rnd5(c:int) -> int =
  let h0 = s256_get_u32(c, 128) in let h1 = s256_get_u32(c, 132) in
  let h2 = s256_get_u32(c, 136) in let h3 = s256_get_u32(c, 140) in
  let h4 = s256_get_u32(c, 144) in let h5 = s256_get_u32(c, 148) in
  let h6 = s256_get_u32(c, 152) in let h7 = s256_get_u32(c, 156) in
  let t0 = (h7 + ((((h4 >> 6) | (h4 << 26)) & 4294967295) ^ (((h4 >> 11) | (h4 << 21)) & 4294967295) ^ (((h4 >> 25) | (h4 << 7)) & 4294967295)) + ((h4 & h5) ^ ((4294967295 - h4) & h6)) + 2730485921 + s256_get_u32(c, 800)) & 4294967295 in
  let e0 = (h3 + t0) & 4294967295 in
  let a0 = (t0 + ((((((h0 >> 2) | (h0 << 30)) & 4294967295) ^ (((h0 >> 13) | (h0 << 19)) & 4294967295) ^ (((h0 >> 22) | (h0 << 10)) & 4294967295)) + ((h0 & h1) ^ (h0 & h2) ^ (h1 & h2))) & 4294967295)) & 4294967295 in
  let t1 = (h6 + ((((e0 >> 6) | (e0 << 26)) & 4294967295) ^ (((e0 >> 11) | (e0 << 21)) & 4294967295) ^ (((e0 >> 25) | (e0 << 7)) & 4294967295)) + ((e0 & h4) ^ ((4294967295 - e0) & h5)) + 2820302411 + s256_get_u32(c, 804)) & 4294967295 in
  let e1 = (h2 + t1) & 4294967295 in
  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 3259730800 + s256_get_u32(c, 808)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 3345764771 + s256_get_u32(c, 812)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 3516065817 + s256_get_u32(c, 816)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 3600352804 + s256_get_u32(c, 820)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 4094571909 + s256_get_u32(c, 824)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 275423344 + s256_get_u32(c, 828)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = s256_set_u32(c, 128, a7) in let _1 = s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
fn s256_rnd6(c:int) -> int =
  let h0 = s256_get_u32(c, 128) in let h1 = s256_get_u32(c, 132) in
  let h2 = s256_get_u32(c, 136) in let h3 = s256_get_u32(c, 140) in
  let h4 = s256_get_u32(c, 144) in let h5 = s256_get_u32(c, 148) in
  let h6 = s256_get_u32(c, 152) in let h7 = s256_get_u32(c, 156) in
  let t0 = (h7 + ((((h4 >> 6) | (h4 << 26)) & 4294967295) ^ (((h4 >> 11) | (h4 << 21)) & 4294967295) ^ (((h4 >> 25) | (h4 << 7)) & 4294967295)) + ((h4 & h5) ^ ((4294967295 - h4) & h6)) + 430227734 + s256_get_u32(c, 832)) & 4294967295 in
  let e0 = (h3 + t0) & 4294967295 in
  let a0 = (t0 + ((((((h0 >> 2) | (h0 << 30)) & 4294967295) ^ (((h0 >> 13) | (h0 << 19)) & 4294967295) ^ (((h0 >> 22) | (h0 << 10)) & 4294967295)) + ((h0 & h1) ^ (h0 & h2) ^ (h1 & h2))) & 4294967295)) & 4294967295 in
  let t1 = (h6 + ((((e0 >> 6) | (e0 << 26)) & 4294967295) ^ (((e0 >> 11) | (e0 << 21)) & 4294967295) ^ (((e0 >> 25) | (e0 << 7)) & 4294967295)) + ((e0 & h4) ^ ((4294967295 - e0) & h5)) + 506948616 + s256_get_u32(c, 836)) & 4294967295 in
  let e1 = (h2 + t1) & 4294967295 in
  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 659060556 + s256_get_u32(c, 840)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 883997877 + s256_get_u32(c, 844)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 958139571 + s256_get_u32(c, 848)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 1322822218 + s256_get_u32(c, 852)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 1537002063 + s256_get_u32(c, 856)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 1747873779 + s256_get_u32(c, 860)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = s256_set_u32(c, 128, a7) in let _1 = s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
fn s256_rnd7(c:int) -> int =
  let h0 = s256_get_u32(c, 128) in let h1 = s256_get_u32(c, 132) in
  let h2 = s256_get_u32(c, 136) in let h3 = s256_get_u32(c, 140) in
  let h4 = s256_get_u32(c, 144) in let h5 = s256_get_u32(c, 148) in
  let h6 = s256_get_u32(c, 152) in let h7 = s256_get_u32(c, 156) in
  let t0 = (h7 + ((((h4 >> 6) | (h4 << 26)) & 4294967295) ^ (((h4 >> 11) | (h4 << 21)) & 4294967295) ^ (((h4 >> 25) | (h4 << 7)) & 4294967295)) + ((h4 & h5) ^ ((4294967295 - h4) & h6)) + 1955562222 + s256_get_u32(c, 864)) & 4294967295 in
  let e0 = (h3 + t0) & 4294967295 in
  let a0 = (t0 + ((((((h0 >> 2) | (h0 << 30)) & 4294967295) ^ (((h0 >> 13) | (h0 << 19)) & 4294967295) ^ (((h0 >> 22) | (h0 << 10)) & 4294967295)) + ((h0 & h1) ^ (h0 & h2) ^ (h1 & h2))) & 4294967295)) & 4294967295 in
  let t1 = (h6 + ((((e0 >> 6) | (e0 << 26)) & 4294967295) ^ (((e0 >> 11) | (e0 << 21)) & 4294967295) ^ (((e0 >> 25) | (e0 << 7)) & 4294967295)) + ((e0 & h4) ^ ((4294967295 - e0) & h5)) + 2024104815 + s256_get_u32(c, 868)) & 4294967295 in
  let e1 = (h2 + t1) & 4294967295 in
  let a1 = (t1 + ((((((a0 >> 2) | (a0 << 30)) & 4294967295) ^ (((a0 >> 13) | (a0 << 19)) & 4294967295) ^ (((a0 >> 22) | (a0 << 10)) & 4294967295)) + ((a0 & h0) ^ (a0 & h1) ^ (h0 & h1))) & 4294967295)) & 4294967295 in
  let t2 = (h5 + ((((e1 >> 6) | (e1 << 26)) & 4294967295) ^ (((e1 >> 11) | (e1 << 21)) & 4294967295) ^ (((e1 >> 25) | (e1 << 7)) & 4294967295)) + ((e1 & e0) ^ ((4294967295 - e1) & h4)) + 2227730452 + s256_get_u32(c, 872)) & 4294967295 in
  let e2 = (h1 + t2) & 4294967295 in
  let a2 = (t2 + ((((((a1 >> 2) | (a1 << 30)) & 4294967295) ^ (((a1 >> 13) | (a1 << 19)) & 4294967295) ^ (((a1 >> 22) | (a1 << 10)) & 4294967295)) + ((a1 & a0) ^ (a1 & h0) ^ (a0 & h0))) & 4294967295)) & 4294967295 in
  let t3 = (h4 + ((((e2 >> 6) | (e2 << 26)) & 4294967295) ^ (((e2 >> 11) | (e2 << 21)) & 4294967295) ^ (((e2 >> 25) | (e2 << 7)) & 4294967295)) + ((e2 & e1) ^ ((4294967295 - e2) & e0)) + 2361852424 + s256_get_u32(c, 876)) & 4294967295 in
  let e3 = (h0 + t3) & 4294967295 in
  let a3 = (t3 + ((((((a2 >> 2) | (a2 << 30)) & 4294967295) ^ (((a2 >> 13) | (a2 << 19)) & 4294967295) ^ (((a2 >> 22) | (a2 << 10)) & 4294967295)) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295)) & 4294967295 in
  let t4 = (e0 + ((((e3 >> 6) | (e3 << 26)) & 4294967295) ^ (((e3 >> 11) | (e3 << 21)) & 4294967295) ^ (((e3 >> 25) | (e3 << 7)) & 4294967295)) + ((e3 & e2) ^ ((4294967295 - e3) & e1)) + 2428436474 + s256_get_u32(c, 880)) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let a4 = (t4 + ((((((a3 >> 2) | (a3 << 30)) & 4294967295) ^ (((a3 >> 13) | (a3 << 19)) & 4294967295) ^ (((a3 >> 22) | (a3 << 10)) & 4294967295)) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295)) & 4294967295 in
  let t5 = (e1 + ((((e4 >> 6) | (e4 << 26)) & 4294967295) ^ (((e4 >> 11) | (e4 << 21)) & 4294967295) ^ (((e4 >> 25) | (e4 << 7)) & 4294967295)) + ((e4 & e3) ^ ((4294967295 - e4) & e2)) + 2756734187 + s256_get_u32(c, 884)) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let a5 = (t5 + ((((((a4 >> 2) | (a4 << 30)) & 4294967295) ^ (((a4 >> 13) | (a4 << 19)) & 4294967295) ^ (((a4 >> 22) | (a4 << 10)) & 4294967295)) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295)) & 4294967295 in
  let t6 = (e2 + ((((e5 >> 6) | (e5 << 26)) & 4294967295) ^ (((e5 >> 11) | (e5 << 21)) & 4294967295) ^ (((e5 >> 25) | (e5 << 7)) & 4294967295)) + ((e5 & e4) ^ ((4294967295 - e5) & e3)) + 3204031479 + s256_get_u32(c, 888)) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let a6 = (t6 + ((((((a5 >> 2) | (a5 << 30)) & 4294967295) ^ (((a5 >> 13) | (a5 << 19)) & 4294967295) ^ (((a5 >> 22) | (a5 << 10)) & 4294967295)) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295)) & 4294967295 in
  let t7 = (e3 + ((((e6 >> 6) | (e6 << 26)) & 4294967295) ^ (((e6 >> 11) | (e6 << 21)) & 4294967295) ^ (((e6 >> 25) | (e6 << 7)) & 4294967295)) + ((e6 & e5) ^ ((4294967295 - e6) & e4)) + 3329325298 + s256_get_u32(c, 892)) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let a7 = (t7 + ((((((a6 >> 2) | (a6 << 30)) & 4294967295) ^ (((a6 >> 13) | (a6 << 19)) & 4294967295) ^ (((a6 >> 22) | (a6 << 10)) & 4294967295)) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295)) & 4294967295 in
  let _0 = s256_set_u32(c, 128, a7) in let _1 = s256_set_u32(c + (_0 & 0), 132, a6) in
  let _2 = s256_set_u32(c + (_1 & 0), 136, a5) in let _3 = s256_set_u32(c + (_2 & 0), 140, a4) in
  let _4 = s256_set_u32(c + (_3 & 0), 144, e7) in let _5 = s256_set_u32(c + (_4 & 0), 148, e6) in
  let _6 = s256_set_u32(c + (_5 & 0), 152, e5) in let _7 = s256_set_u32(c + (_6 & 0), 156, e4) in
  _7 & 0;
effect(mmap)
fn s256_compress_ptr(c:int, src:int) -> int =
  let _l0 = s256_ldw0(c, src) in let _l1 = s256_ldw1(c + (_l0 & 0), src) in
  let _e0 = s256_exp0(c + (_l1 & 0)) in let _e1 = s256_exp1(c + (_e0 & 0)) in
  let _e2 = s256_exp2(c + (_e1 & 0)) in let _e3 = s256_exp3(c + (_e2 & 0)) in
  let _e4 = s256_exp4(c + (_e3 & 0)) in let _e5 = s256_exp5(c + (_e4 & 0)) in
  let c1 = c + (_e5 & 0) in
  let _0 = s256_set_u32(c1, 128, s256_get_u32(c1, 0)) in
  let _1 = s256_set_u32(c1 + (_0 & 0), 132, s256_get_u32(c1, 4)) in
  let _2 = s256_set_u32(c1 + (_1 & 0), 136, s256_get_u32(c1, 8)) in
  let _3 = s256_set_u32(c1 + (_2 & 0), 140, s256_get_u32(c1, 12)) in
  let _4 = s256_set_u32(c1 + (_3 & 0), 144, s256_get_u32(c1, 16)) in
  let _5 = s256_set_u32(c1 + (_4 & 0), 148, s256_get_u32(c1, 20)) in
  let _6 = s256_set_u32(c1 + (_5 & 0), 152, s256_get_u32(c1, 24)) in
  let _7 = s256_set_u32(c1 + (_6 & 0), 156, s256_get_u32(c1, 28)) in
  let c2 = c1 + (_7 & 0) in
  let _r0 = s256_rnd0(c2) in let _r1 = s256_rnd1(c2 + (_r0 & 0)) in
  let _r2 = s256_rnd2(c2 + (_r1 & 0)) in let _r3 = s256_rnd3(c2 + (_r2 & 0)) in
  let _r4 = s256_rnd4(c2 + (_r3 & 0)) in let _r5 = s256_rnd5(c2 + (_r4 & 0)) in
  let _r6 = s256_rnd6(c2 + (_r5 & 0)) in let _r7 = s256_rnd7(c2 + (_r6 & 0)) in
  let c3 = c2 + (_r7 & 0) in
  let _a0 = s256_set_u32(c3, 0, (s256_get_u32(c3, 0) + s256_get_u32(c3, 128)) & 4294967295) in
  let _a1 = s256_set_u32(c3 + (_a0 & 0), 4, (s256_get_u32(c3, 4) + s256_get_u32(c3, 132)) & 4294967295) in
  let _a2 = s256_set_u32(c3 + (_a1 & 0), 8, (s256_get_u32(c3, 8) + s256_get_u32(c3, 136)) & 4294967295) in
  let _a3 = s256_set_u32(c3 + (_a2 & 0), 12, (s256_get_u32(c3, 12) + s256_get_u32(c3, 140)) & 4294967295) in
  let _a4 = s256_set_u32(c3 + (_a3 & 0), 16, (s256_get_u32(c3, 16) + s256_get_u32(c3, 144)) & 4294967295) in
  let _a5 = s256_set_u32(c3 + (_a4 & 0), 20, (s256_get_u32(c3, 20) + s256_get_u32(c3, 148)) & 4294967295) in
  let _a6 = s256_set_u32(c3 + (_a5 & 0), 24, (s256_get_u32(c3, 24) + s256_get_u32(c3, 152)) & 4294967295) in
  let _a7 = s256_set_u32(c3 + (_a6 & 0), 28, (s256_get_u32(c3, 28) + s256_get_u32(c3, 156)) & 4294967295) in
  _a7 & 0;

effect(mmap)
fn s256_compress(c:int) -> int = s256_compress_ptr(c, c + 32);

effect(mmap)
fn s256_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl, buf_byte(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_b & 0)) in
     let _wb = wr_u64_le(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = wr_u64_le(c + (_b & 0), 104, nbl) in
     src + (_wb & 0));

effect(mmap)
fn s256_update(c:int, src:int, n:int) -> int =
  let tl = rd_u64_le(c, 96) + n * 8 in
  let _wt = wr_u64_le(c, 96, tl) in
  let _f = n > 0 ? iterate(s256_feed_step, n, src, c + (_wt & 0)) : 0 in
  (_wt + _f) & 0;

effect(mmap)
fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

effect(mmap)
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, s256_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn s256_final_hex(c:int) -> int =
  let bits = rd_u64_le(c, 96) in
  let bl0 = rd_u64_le(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = wr_u64_le(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(s256_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = s256_compress(c1 + (_z & 0)) in
     let _w0 = wr_u64_le(c1 + (_cm & 0), 104, 0) in
     c1 + (_w0 & 0)) :
    (c1 + (_wb1 & 0)) in
  let bl2 = rd_u64_le(c2, 104) in
  let _z2 = (56 - bl2) > 0 ? iterate(s256_zero_pad_step, 56 - bl2, 0, c2) : 0 in
  let c3 = c2 + (_z2 & 0) in
  let _t0 = s256_set_u32(c3, 88, (bits >> 32) & 4294967295) in
  let _t1 = s256_set_u32(c3, 92, bits & 4294967295) in
  let _cm = s256_compress(c3 + ((_t0 + _t1) & 0)) in
  let _hx = iterate(s256_hex_step, 32, 0, c3 + (_cm & 0)) in
  (_hx + _cm) & 0;


effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

effect(mmap)
fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let z =
    buf_set_byte(b, off, v & 255) +
    buf_set_byte(b, off + 1, (v >> 8) & 255) +
    buf_set_byte(b, off + 2, (v >> 16) & 255) +
    buf_set_byte(b, off + 3, (v >> 24) & 255) +
    buf_set_byte(b, off + 4, (v >> 32) & 255) +
    buf_set_byte(b, off + 5, (v >> 40) & 255) +
    buf_set_byte(b, off + 6, (v >> 48) & 255) +
    buf_set_byte(b, off + 7, (v >> 56) & 255) in
  z != 999999999 ? b : b;

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(write)
fn put_s(b:int, off:int, n:int) -> int =
  let w = fx_write(1, b + off, n) in
  w != 999999999 ? 0 : 1;

effect(write)
fn put_e(b:int, off:int, n:int) -> int =
  let w = fx_write(2, b + off, n) in
  w != 999999999 ? 0 : 1;

// zero_mem
effect(mmap)
fn step_zero(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 157216) + i, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn zero_mem(b:int, dst:int, n:int) -> int =
  let z = wr64(b, 157216, dst) in
  iterate(step_zero, n, z);

// copy_mem
effect(mmap)
fn step_copy(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 157224) + i) in
  let z = buf_set_byte(b, rd64(b, 157216) + i, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_mem(b:int, dst:int, src:int, n:int) -> int =
  let z1 = wr64(b, 157216, dst) in
  let z2 = wr64(z1, 157224, src) in
  iterate(step_copy, n, z2);

// copy_cstr (cap <= 1024)
effect(mmap)
fn step_copy_cstr(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 157224) + i) in
    let z = buf_set_byte(b, rd64(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? wr64(b, 157264, 1) : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn copy_cstr(b:int, dst:int, src:int, cap:int) -> int =
  let z0 = wr64(b, 157216, dst) in
  let z1 = wr64(z0, 157224, src) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = iterate(step_copy_cstr, cap - 1, z2) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

// load_argv (cap <= 1024)
effect(mmap)
fn step_load_argv(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 157240), i) in
    let z = buf_set_byte(b, rd64(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? wr64(b, 157264, 1) : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn load_argv(b:int, idx:int, dst:int, cap:int) -> int =
  let z0 = wr64(b, 157240, idx) in
  let z1 = wr64(z0, 157216, dst) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = iterate(step_load_argv, cap - 1, z2) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

// st_len (bounded 1024)
effect(mmap)
fn step_st_len(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    buf_byte(b, rd64(b, 157224) + i) == 0 ? wr64(b, 157264, 1) : wr64(b, 157256, i + 1)
  );

effect(mmap)
fn st_len(b:int, off:int) -> int =
  let z0 = wr64(b, 157224, off) in
  let z1 = wr64(z0, 157264, 0) in
  let z2 = wr64(z1, 157256, 0) in
  let z3 = iterate(step_st_len, 1024, z2) in
  rd64(z3, 157256);

effect(mmap, write)
fn put_cstr(b:int, off:int) -> int =
  put_s(b, off, st_len(b, off));

// st_eq
effect(mmap)
fn step_st_eq(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let ba = buf_byte(b, rd64(b, 157272) + i) in
    let bc = buf_byte(b, rd64(b, 157280) + i) in
    ba != bc ? wr64(wr64(b, 157256, 0), 157264, 1) : (
      ba == 0 ? wr64(b, 157264, 1) : b
    )
  );

effect(mmap)
fn st_eq(b:int, a:int, c:int) -> int =
  let z0 = wr64(b, 157272, a) in
  let z1 = wr64(z0, 157280, c) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = wr64(z2, 157256, 1) in
  let z4 = iterate(step_st_eq, 1024, z3) in
  rd64(z4, 157256);

// st_starts
effect(mmap)
fn step_st_starts(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let bp = buf_byte(b, rd64(b, 157280) + i) in
    bp == 0 ? wr64(b, 157264, 1) : (
      buf_byte(b, rd64(b, 157272) + i) != bp ? wr64(wr64(b, 157256, 0), 157264, 1) : b
    )
  );

effect(mmap)
fn st_starts(b:int, s:int, pfx:int) -> int =
  let z0 = wr64(b, 157272, s) in
  let z1 = wr64(z0, 157280, pfx) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = wr64(z2, 157256, 1) in
  let z4 = iterate(step_st_starts, 1024, z3) in
  rd64(z4, 157256);

// find_sub
effect(mmap)
fn step_fsub_in(b:int, j:int) -> int =
  rd64(b, 157740) == 0 ? b : (
    let bc = buf_byte(b, rd64(b, 157700) + rd64(b, 157748) + j) in
    let nc = buf_byte(b, rd64(b, 157716) + j) in
    bc != nc ? wr64(b, 157740, 0) : b
  );

effect(mmap)
fn step_fsub_out(b:int, i:int) -> int =
  rd64(b, 157732) != 0 ? b : (
    let z0 = wr64(b, 157748, i) in
    let z1 = wr64(z0, 157740, 1) in
    let z2 = iterate(step_fsub_in, rd64(b, 157724), z1) in
    rd64(z2, 157740) == 1 ? wr64(z2, 157732, 1) : z2
  );

effect(mmap)
fn find_sub(b:int, hay:int, hlen:int, need:int, nlen:int) -> int =
  nlen == 0 ? 1 : (
    hlen < nlen ? 0 : (
      let z0 = wr64(b, 157700, hay) in
      let z1 = wr64(z0, 157708, hlen) in
      let z2 = wr64(z1, 157716, need) in
      let z3 = wr64(z2, 157724, nlen) in
      let z4 = wr64(z3, 157732, 0) in
      let z5 = iterate(step_fsub_out, hlen - nlen + 1, z4) in
      rd64(z5, 157732)
    )
  );

// put_u64
effect(mmap)
fn step_digits(b:int, k:int) -> int =
  let x = rd64(b, 157760) in
  x <= 0 ? b : (
    let ln = rd64(b, 157768) in
    let z = buf_set_byte(b, 156880 + ln, 48 + (x % 10)) in
    let z1 = wr64(b, 157760, x / 10) in
    let z2 = wr64(z1, 157768, ln + 1) in
    (z + z2) != 999999999 ? b : b
  );

effect(mmap)
fn step_rev_digits(b:int, j:int) -> int =
  let ln = rd64(b, 157768) in
  let c = buf_byte(b, 156880 + (ln - 1 - j)) in
  let z = buf_set_byte(b, 156880 + 32 + j, c) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn put_u64(b:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 156880, 48) in
    z != 999999999 ? put_s(b, 156880, 1) : 1
  ) : (
    let z0 = wr64(b, 157760, v) in
    let z1 = wr64(z0, 157768, 0) in
    let z2 = iterate(step_digits, 24, z1) in
    let ln = rd64(z2, 157768) in
    let z3 = iterate(step_rev_digits, ln, z2) in
    put_s(z3, 156880 + 32, ln)
  );

// put_hex64
effect(mmap)
fn step_hex(b:int, i:int) -> int =
  let v = rd64(b, 157248) in
  let nib = (v >> ((15 - i) * 4)) & 15 in
  let ch = buf_byte(b, 160000 + nib) in
  let z = buf_set_byte(b, 156944 + i, ch) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn put_hex64(b:int, v:int) -> int =
  let z0 = wr64(b, 157248, v) in
  let z1 = iterate(step_hex, 16, z0) in
  put_s(z1, 156944, 16);

// fnv1a_64
effect(mmap)
fn step_fnv(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 157224) + i) in
  let h = (rd64(b, 157256) ^ c) * 1099511628211 in
  wr64(b, 157256, h);

effect(mmap)
fn fnv1a_64(b:int, off:int, n:int) -> int =
  let z0 = wr64(b, 157224, off) in
  let z1 = wr64(z0, 157256, 0 - 3750763034362895579) in
  let z2 = iterate(step_fnv, n, z1) in
  rd64(z2, 157256);

// parse_u64
effect(mmap)
fn step_parse_u64(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 157224) + i) in
    c == 0 ? wr64(b, 157264, 1) : (
      (c < 48 || c > 57) ? wr64(wr64(b, 157256, 0 - 1), 157264, 1) : (
        let v = rd64(b, 157256) in
        let nv = v * 10 + (c - 48) in
        nv < v ? wr64(wr64(b, 157256, 0 - 1), 157264, 1) : wr64(b, 157256, nv)
      )
    )
  );

effect(mmap)
fn parse_u64(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? (0 - 1) : (
    let z0 = wr64(b, 157224, off) in
    let z1 = wr64(z0, 157264, 0) in
    let z2 = wr64(z1, 157256, 0) in
    let z3 = iterate(step_parse_u64, 64, z2) in
    rd64(z3, 157256)
  );

// has_dotdot
effect(mmap)
fn step_dd(b:int, i:int) -> int =
  rd64(b, 157256) != 0 ? b : (
    let off = rd64(b, 157224) in
    let n = rd64(b, 157232) in
    let c0 = buf_byte(b, off + i) in
    let c1 = (i + 1 < n) ? buf_byte(b, off + i + 1) : 0 in
    (c0 == 46 && c1 == 46) ? (
      let lo = (i == 0 || buf_byte(b, off + i - 1) == 47) ? 1 : 0 in
      let ro = (i + 2 == n || buf_byte(b, off + i + 2) == 47) ? 1 : 0 in
      (lo == 1 && ro == 1) ? wr64(b, 157256, 1) : b
    ) : b
  );

effect(mmap)
fn has_dotdot(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 1 : (
    let n = st_len(b, off) in
    let z0 = wr64(b, 157224, off) in
    let z1 = wr64(z0, 157232, n) in
    let z2 = wr64(z1, 157256, 0) in
    let z3 = iterate(step_dd, n, z2) in
    rd64(z3, 157256)
  );

// join_path
effect(mmap)
fn join_path(b:int, dst:int, a:int, c:int) -> int =
  let la = st_len(b, a) in
  let lb = st_len(b, c) in
  (la + lb + 2 >= 1024) ? 0 : (
    let b1 = copy_mem(b, dst, a, la) in
    let need_sl = (la > 0 && buf_byte(b1, dst + la - 1) != 47) ? 1 : 0 in
    let b2 = need_sl == 1 ? (let z = buf_set_byte(b1, dst + la, 47) in z != 999999999 ? b1 : b1) : b1 in
    let pos = la + need_sl in
    let b3 = copy_mem(b2, dst + pos, c, lb) in
    let z = buf_set_byte(b3, dst + pos + lb, 0) in
    z != 999999999 ? 1 : 0
  );

// read_file_nofollow
effect(mmap, read)
fn step_read_file(b:int, k:int) -> int =
  rd64(b, 157540) != 0 ? b : (
    let tot = rd64(b, 157524) in
    let cap = rd64(b, 157516) in
    tot + 1 >= cap ? wr64(wr64(b, 157532, 0 - 75), 157540, 1) : (
      let r = fx_read(rd64(b, 157500), b + rd64(b, 157508) + tot, cap - 1 - tot) in
      r < 0 ? wr64(wr64(b, 157532, r), 157540, 1) : (
        r == 0 ? wr64(b, 157540, 1) : wr64(b, 157524, tot + r)
      )
    )
  );

effect(mmap, openat, read, close)
fn read_file_nofollow(b:int, path:int, dst:int, cap:int) -> int =
  has_dotdot(b, path) != 0 ? (0 - 22) : (
    let fd = fx_open_nf(b + path) in
    fd < 0 ? fd : (
      let z0 = wr64(b, 157500, fd) in
      let z1 = wr64(z0, 157508, dst) in
      let z2 = wr64(z1, 157516, cap) in
      let z3 = wr64(z2, 157524, 0) in
      let z4 = wr64(z3, 157532, 0) in
      let z5 = wr64(z4, 157540, 0) in
      let z6 = iterate(step_read_file, 2048, z5) in
      let tot = rd64(z6, 157524) in
      let err = rd64(z6, 157532) in
      let zb = buf_set_byte(z6, dst + tot, 0) in
      let cl = fx_close(fd) in
      (zb + cl) != 999999999 ? (err != 0 ? err : tot) : (0 - 5)
    )
  );

// validate_json_object
effect(mmap)
fn step_skip_ws_jpos(b:int, step:int) -> int =
  let p = rd64(b, 157316) in
  let ln = rd64(b, 157308) in
  (p < ln && is_ws(buf_byte(b, rd64(b, 157300) + p)) == 1) ? wr64(b, 157316, p + 1) : b;

effect(mmap)
fn step_key_scan(b:int, step:int) -> int =
  rd64(b, 157404) != 0 ? b : (
    let kp = rd64(b, 157388) in
    let ln = rd64(b, 157308) in
    kp >= ln ? wr64(b, 157404, 1) : (
      let kc = buf_byte(b, rd64(b, 157300) + kp) in
      rd64(b, 157396) == 1 ? wr64(wr64(b, 157396, 0), 157388, kp + 1) : (
        kc == 92 ? wr64(wr64(b, 157396, 1), 157388, kp + 1) : (
          kc == 34 ? wr64(wr64(b, 157388, kp + 1), 157404, 1) : wr64(b, 157388, kp + 1)
        )
      )
    )
  );

effect(mmap)
fn step_key_ws(b:int, step:int) -> int =
  let kp = rd64(b, 157388) in
  let ln = rd64(b, 157308) in
  (kp < ln && is_ws(buf_byte(b, rd64(b, 157300) + kp)) == 1) ? wr64(b, 157388, kp + 1) : b;

effect(mmap)
fn step_json(b:int, step:int) -> int =
  rd64(b, 157380) != 0 ? b : (
    let p = rd64(b, 157316) in
    let ln = rd64(b, 157308) in
    p >= ln ? wr64(b, 157380, 1) : (
      let c = buf_byte(b, rd64(b, 157300) + p) in
      rd64(b, 157332) == 1 ? (
        rd64(b, 157340) == 1 ? wr64(wr64(b, 157340, 0), 157316, p + 1) : (
          c == 92 ? wr64(wr64(b, 157340, 1), 157316, p + 1) : (
            c == 34 ? wr64(wr64(b, 157332, 0), 157316, p + 1) : wr64(b, 157316, p + 1)
          )
        )
      ) : (
        c == 34 ? (
          let z0 = wr64(b, 157332, 1) in
          let z1 = wr64(z0, 157364, rd64(z0, 157364) + 1) in
          let z2 = rd64(z1, 157324) == 1 ? (
            let k0 = wr64(z1, 157388, p + 1) in
            let k1 = wr64(k0, 157396, 0) in
            let k2 = wr64(k1, 157404, 0) in
            let k3 = iterate(step_key_scan, ln - p, k2) in
            let k4 = iterate(step_key_ws, ln - rd64(k3, 157388), k3) in
            let kp = rd64(k4, 157388) in
            (kp < ln && buf_byte(k4, rd64(k4, 157300) + kp) == 58) ? wr64(k4, 157356, rd64(k4, 157356) + 1) : k4
          ) : z1 in
          wr64(z2, 157316, p + 1)
        ) : (
          c == 123 ? (
            let sp = rd64(b, 157348) in
            sp >= 64 ? wr64(b, 157380, 1) : (
              let zs = buf_set_byte(b, 157008 + sp, 1) in
              let z0 = wr64(b, 157348, sp + 1) in
              let z1 = wr64(z0, 157324, rd64(z0, 157324) + 1) in
              zs != 999999999 ? wr64(z1, 157316, p + 1) : b
            )
          ) : (
            c == 91 ? (
              let sp = rd64(b, 157348) in
              sp >= 64 ? wr64(b, 157380, 1) : (
                let zs = buf_set_byte(b, 157008 + sp, 2) in
                let z0 = wr64(b, 157348, sp + 1) in
                let z1 = wr64(z0, 157324, rd64(z0, 157324) + 1) in
                zs != 999999999 ? wr64(z1, 157316, p + 1) : b
              )
            ) : (
              c == 125 ? (
                let sp = rd64(b, 157348) in
                (sp == 0 || buf_byte(b, 157008 + sp - 1) != 1) ? wr64(b, 157380, 1) : (
                  let nd = rd64(b, 157324) - 1 in
                  let z0 = wr64(b, 157348, sp - 1) in
                  let z1 = wr64(z0, 157324, nd) in
                  nd == 0 ? (
                    let z2 = wr64(z1, 157316, p + 1) in
                    let z3 = iterate(step_skip_ws_jpos, ln - p, z2) in
                    rd64(z3, 157316) == ln ? wr64(wr64(z3, 157372, 1), 157380, 1) : wr64(z3, 157380, 1)
                  ) : wr64(z1, 157316, p + 1)
                )
              ) : (
                c == 93 ? (
                  let sp = rd64(b, 157348) in
                  (sp == 0 || buf_byte(b, 157008 + sp - 1) != 2) ? wr64(b, 157380, 1) : (
                    let z0 = wr64(b, 157348, sp - 1) in
                    let z1 = wr64(z0, 157324, rd64(z0, 157324) - 1) in
                    wr64(z1, 157316, p + 1)
                  )
                ) : wr64(b, 157316, p + 1)
              )
            )
          )
        )
      )
    )
  );

effect(mmap)
fn validate_json_object(b:int, buf:int, blen:int) -> int =
  let z0 = wr64(b, 157300, buf) in
  let z1 = wr64(z0, 157308, blen) in
  let z2 = wr64(z1, 157316, 0) in
  let z3 = iterate(step_skip_ws_jpos, blen, z2) in
  let p = rd64(z3, 157316) in
  (p >= blen || buf_byte(z3, buf + p) != 123) ? 0 : (
    let k0 = wr64(z3, 157324, 0) in
    let k1 = wr64(k0, 157332, 0) in
    let k2 = wr64(k1, 157340, 0) in
    let k3 = wr64(k2, 157348, 0) in
    let k4 = wr64(k3, 157356, 0) in
    let k5 = wr64(k4, 157364, 0) in
    let k6 = wr64(k5, 157372, 0) in
    let k7 = wr64(k6, 157380, 0) in
    let k8 = iterate(step_json, blen - p + 1, k7) in
    rd64(k8, 157372) == 1 ? (
      let o1 = wr64(k8, 157200, rd64(k8, 157356)) in
      let o2 = wr64(o1, 157208, rd64(o1, 157364)) in
      o2 != 999999999 ? 1 : 0
    ) : 0
  );

// valid_doc_name
effect(mmap)
fn step_docname(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 157224) + i) in
    c == 0 ? wr64(b, 157264, 1) : (
      ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || (i > 0 && c == 45)) ? b : wr64(wr64(b, 157256, 0), 157264, 1)
    )
  );

effect(mmap)
fn valid_doc_name(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 : (
    (st_eq(b, off, 160154) == 1 || st_eq(b, off, 160160) == 1) ? 0 : (
      let z0 = wr64(b, 157224, off) in
      let z1 = wr64(z0, 157264, 0) in
      let z2 = wr64(z1, 157256, 1) in
      let z3 = iterate(step_docname, 1024, z2) in
      rd64(z3, 157256)
    )
  );

// cmd_list
effect(write)
fn cmd_list(b:int) -> int =
  let a = put_s(b, 160281, 54) + put_s(b, 160336, 46) + put_s(b, 160383, 57) + put_s(b, 160441, 59) + put_s(b, 160501, 57) + put_s(b, 160559, 69) + put_s(b, 160629, 57) + put_s(b, 160687, 67) + put_s(b, 160755, 73) in
  a != 999999999 ? 0 : 1;

// cmd_docs
effect(mmap, openat, read, close)
fn step_docs_inner(b:int, step:int) -> int =
  let pos = rd64(b, 157484) in
  let nread = rd64(b, 157476) in
  pos >= nread ? b : (
    let reclen = rd16(b, 131072 + pos + 16) in
    let dtype = buf_byte(b, 131072 + pos + 18) in
    let name_off = 131072 + pos + 19 in
    let npos = pos + (reclen > 0 ? reclen : nread) in
    let z0 = wr64(b, 157484, npos) in
    (buf_byte(z0, name_off) == 46 || (dtype != 4 && dtype != 0)) ? z0 : (
      let z1 = wr64(z0, 157436, rd64(z0, 157436) + 1) in
      let jp1 = join_path(z1, 147456, rd64(z1, 157420), name_off) in
      let jp2 = jp1 == 1 ? join_path(z1, 148480, 147456, 160141) : 0 in
      jp2 != 1 ? z1 : (
        let sz = read_file_nofollow(z1, 148480, 0, 65536) in
        sz < 0 ? z1 : (
          validate_json_object(z1, 0, sz) == 0 ? wr64(z1, 157452, rd64(z1, 157452) + 1) : (
            find_sub(z1, 0, sz, 160265, 15) == 1 ? (
              valid_doc_name(z1, name_off) == 1 ? wr64(z1, 157444, rd64(z1, 157444) + 1) : wr64(z1, 157452, rd64(z1, 157452) + 1)
            ) : z1
          )
        )
      )
    )
  );

effect(mmap, openat, read, close)
fn step_docs_outer(b:int, outer:int) -> int =
  rd64(b, 157468) != 0 ? b : (
    let nread = fx_getdents64(rd64(b, 157428), b + 131072, 16384) in
    nread < 0 ? wr64(wr64(b, 157460, 1), 157468, 1) : (
      nread == 0 ? wr64(b, 157468, 1) : (
        let z0 = wr64(b, 157476, nread) in
        let z1 = wr64(z0, 157484, 0) in
        iterate(step_docs_inner, 1024, z1)
      )
    )
  );

effect(mmap, openat, read, write, close)
fn cmd_docs(b:int, dir_off:int) -> int =
  has_dotdot(b, dir_off) != 0 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
    let dfd = fx_open_dir(b + dir_off) in
    dfd < 0 ? (put_e(b, 160849, 18) != 999999999 ? 3 : 1) : (
      let z0 = wr64(b, 157420, dir_off) in
      let z1 = wr64(z0, 157428, dfd) in
      let z2 = wr64(z1, 157436, 0) in
      let z3 = wr64(z2, 157444, 0) in
      let z4 = wr64(z3, 157452, 0) in
      let z5 = wr64(z4, 157460, 0) in
      let z6 = wr64(z5, 157468, 0) in
      let z7 = iterate(step_docs_outer, 128, z6) in
      let cl = fx_close(dfd) in
      rd64(z7, 157460) == 1 ? ((cl + put_e(b, 160868, 13)) != 999999999 ? 3 : 1) : (
        let inv = rd64(z7, 157452) in
        let p = put_s(b, 160882, 16) + put_u64(z7, rd64(z7, 157436)) +
                put_s(b, 160899, 12) + put_u64(z7, rd64(z7, 157444)) +
                put_s(b, 160912, 9) + put_u64(z7, inv) + put_s(b, 160922, 17) in
        (cl + p) != 999999999 ? (inv == 0 ? 0 : 3) : 1
      )
    )
  );

// cmd_analyze
effect(mmap, openat, read, write, close)
fn cmd_analyze(b:int, path_off:int) -> int =
  let sz = read_file_nofollow(b, path_off, 0, 65536) in
  sz < 0 ? (put_e(b, 160940, 18) != 999999999 ? 3 : 1) : (
    validate_json_object(b, 0, sz) == 0 ? (put_e(b, 160959, 17) != 999999999 ? 3 : 1) : (
      let keys = rd64(b, 157200) in
      let strs = rd64(b, 157208) in
      let h = fnv1a_64(b, 0, sz) in
      let hi = find_sub(b, 0, sz, 162519, 9) in
      let hc = find_sub(b, 0, sz, 162529, 17) in
      let he = (find_sub(b, 0, sz, 162547, 9) == 1 || find_sub(b, 0, sz, 162557, 7) == 1) ? 1 : 0 in
      let p = put_s(b, 160977, 39) + put_u64(b, sz) +
              put_s(b, 161017, 16) + put_u64(b, keys) +
              put_s(b, 161034, 16) + put_u64(b, strs) +
              put_s(b, 161051, 14) + (hi == 1 ? put_s(b, 161117, 4) : put_s(b, 161122, 5)) +
              put_s(b, 161066, 22) + (hc == 1 ? put_s(b, 161117, 4) : put_s(b, 161122, 5)) +
              put_s(b, 161089, 14) + (he == 1 ? put_s(b, 161117, 4) : put_s(b, 161122, 5)) +
              put_s(b, 161104, 12) + put_hex64(b, h) + put_s(b, 161128, 3) in
      p != 999999999 ? ((hi == 0 && hc == 0 && he == 0) ? 2 : 0) : 1
    )
  );

// cmd_impact
effect(mmap, openat, read, close)
fn step_impact(b:int, k:int) -> int =
  rd64(b, 157592) != 0 ? b : (
    let i = 3 + k in
    i >= rd64(b, 157560) ? b : (
      let lt = load_argv(b, i, 151552, 1024) in
      (lt >= 0 && has_dotdot(b, 151552) != 0) ? wr64(b, 157592, 1) : (
        let fsz = read_file_nofollow(b, 151552, 65536, 65536) in
        fsz < 0 ? wr64(b, 157592, 2) : (
          let fh = fnv1a_64(b, 65536, fsz) in
          let nh = (rd64(b, 157584) ^ fh) * 1099511628211 in
          let z0 = wr64(b, 157568, rd64(b, 157568) + 1) in
          let z1 = wr64(z0, 157576, rd64(z0, 157576) + fsz) in
          wr64(z1, 157584, nh)
        )
      )
    )
  );

effect(mmap, openat, read, write, close)
fn cmd_impact(b:int, argc:int) -> int =
  argc < 4 ? (put_e(b, 161132, 16) != 999999999 ? 2 : 1) : (
    let lm = load_argv(b, 2, 149504, 1024) in
    let msz = lm >= 0 ? read_file_nofollow(b, 149504, 0, 65536) : (0 - 1) in
    msz < 0 ? (put_e(b, 160940, 18) != 999999999 ? 3 : 1) : (
      validate_json_object(b, 0, msz) == 0 ? (put_e(b, 160959, 17) != 999999999 ? 3 : 1) : (
        let mkeys = rd64(b, 157200) in
        let h0 = fnv1a_64(b, 0, msz) in
        let z0 = wr64(b, 157560, argc) in
        let z1 = wr64(z0, 157568, 0) in
        let z2 = wr64(z1, 157576, 0) in
        let z3 = wr64(z2, 157584, h0) in
        let z4 = wr64(z3, 157592, 0) in
        let z5 = iterate(step_impact, argc - 3, z4) in
        let ec = rd64(z5, 157592) in
        ec == 1 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
          ec == 2 ? (put_e(b, 161149, 16) != 999999999 ? 3 : 1) : (
            let p = put_s(b, 161166, 45) + put_u64(z5, mkeys) +
                    put_s(b, 161212, 17) + put_u64(z5, rd64(z5, 157568)) +
                    put_s(b, 161230, 20) + put_u64(z5, rd64(z5, 157576)) +
                    put_s(b, 161104, 12) + put_hex64(z5, rd64(z5, 157584)) + put_s(b, 161128, 3) in
            p != 999999999 ? 0 : 1
          )
        )
      )
    )
  );

// cmd_demo
effect(mmap, openat, read, write, close)
fn cmd_demo(b:int, path_off:int) -> int =
  let sz = read_file_nofollow(b, path_off, 0, 65536) in
  sz < 0 ? (put_e(b, 161251, 16) != 999999999 ? 3 : 1) : (
    find_sub(b, 0, sz, 162565, 16) == 0 ? (put_e(b, 161268, 27) != 999999999 ? 3 : 1) : (
      let p = put_s(b, 161296, 94) + put_u64(b, 130) + put_s(b, 161391, 27) + put_s(b, 161419, 6) + put_s(b, 161433, 13) + put_u64(b, 1) + put_s(b, 161447, 3) in
      p != 999999999 ? 0 : 1
    )
  );

// cmd_test_http
effect(mmap, openat, read, write, close)
fn cmd_test_http(b:int, dir_off:int) -> int =
  join_path(b, 148480, dir_off, 160141) != 1 ? (put_e(b, 161451, 9) != 999999999 ? 3 : 1) : (
    let sz = read_file_nofollow(b, 148480, 0, 65536) in
    sz < 0 ? (put_e(b, 161461, 22) != 999999999 ? 3 : 1) : (
      validate_json_object(b, 0, sz) == 0 ? (put_e(b, 161484, 26) != 999999999 ? 3 : 1) : (
        let p = put_s(b, 161511, 33) + put_u64(b, 70) +
                put_s(b, 161545, 15) + put_u64(b, rd64(b, 157200)) +
                put_s(b, 161561, 7) + put_u64(b, sz) +
                put_s(b, 160922, 17) in
        p != 999999999 ? 0 : 1
      )
    )
  );

// cmd_bootstrap
effect(mmap)
fn step_bootstrap(b:int, k:int) -> int =
  rd64(b, 157648) != 0 ? b : (
    let i = 2 + k * 2 in
    i >= rd64(b, 157600) ? b : (
      let lf = load_argv(b, i, 149504, 1024) in
      (lf >= 0 && i + 1 >= rd64(b, 157600)) ? wr64(b, 157648, 1) : (
        let lv = load_argv(b, i + 1, 151552, 1024) in
        (lv >= 0 && buf_byte(b, 151552) == 0) ? wr64(b, 157648, 1) : (
          st_eq(b, 149504, 162449) == 1 ? (
            let cp = copy_cstr(b, 152576, 151552, 1024) in
            cp >= 0 ? wr64(b, 157608, 1) : b
          ) : (
            (st_eq(b, 149504, 162458) == 1 && rd64(b, 157616) == 0) ? (
              let cp = copy_cstr(b, 153600, 151552, 1024) in
              cp >= 0 ? wr64(b, 157616, 1) : b
            ) : (
              (st_eq(b, 149504, 162466) == 1 && rd64(b, 157624) == 0) ? (
                let pv = parse_u64(b, 151552) in
                pv < 0 ? wr64(b, 157648, 2) : wr64(wr64(b, 157640, pv), 157624, 1)
              ) : (
                (st_eq(b, 149504, 162477) == 1 && rd64(b, 157632) == 0) ? (
                  let cp = copy_cstr(b, 154624, 151552, 1024) in
                  cp >= 0 ? wr64(b, 157632, 1) : b
                ) : wr64(b, 157648, 2)
              )
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn cmd_bootstrap(b:int, is_build:int, argc:int) -> int =
  let z0 = wr64(b, 157600, argc) in
  let z1 = wr64(z0, 157608, 0) in
  let z2 = wr64(z1, 157616, 0) in
  let z3 = wr64(z2, 157624, 0) in
  let z4 = wr64(z3, 157632, 0) in
  let z5 = wr64(z4, 157640, 0) in
  let z6 = wr64(z5, 157648, 0) in
  let npairs = argc > 2 ? ((argc - 1) / 2) : 0 in
  let z7 = iterate(step_bootstrap, npairs, z6) in
  let ec = rd64(z7, 157648) in
  ec == 1 ? (put_e(b, 161569, 28) != 999999999 ? 3 : 1) : (
    ec == 2 ? (put_e(b, 161598, 31) != 999999999 ? 3 : 1) : (
      (rd64(z7, 157624) == 1 && rd64(z7, 157616) == 0) ? (put_e(b, 161630, 28) != 999999999 ? 3 : 1) : (
        (rd64(z7, 157632) == 1 && has_dotdot(z7, 154624) != 0) ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
          let p = (is_build == 1 ? put_s(b, 161659, 21) : put_s(b, 161681, 21)) +
                  put_s(b, 161703, 8) + (rd64(z7, 157608) == 1 ? put_cstr(z7, 152576) : put_cstr(z7, 160170)) +
                  put_s(b, 161712, 7) + (rd64(z7, 157616) == 1 ? put_cstr(z7, 153600) : put_cstr(z7, 160174)) +
                  put_s(b, 161720, 5) + (rd64(z7, 157624) == 1 ? put_u64(z7, rd64(z7, 157640)) : put_cstr(z7, 160179)) +
                  put_s(b, 160922, 17) in
          p != 999999999 ? 0 : 1
        )
      )
    )
  );

// cmd_test
effect(mmap)
fn step_test_args(b:int, k:int) -> int =
  rd64(b, 157676) != 0 ? b : (
    let i = 2 + k in
    i >= rd64(b, 157660) ? b : (
      let la = load_argv(b, i, 151552, 1024) in
      (la >= 0 && st_eq(b, 151552, 162490) == 1) ? wr64(b, 157668, 1) : (
        st_eq(b, 151552, 162497) == 1 ? wr64(b, 157668, 0) : (
          st_starts(b, 151552, 162507) == 1 ? (
            let cp = copy_cstr(b, 155648, 151552 + 11, 1024) in
            cp >= 0 ? b : b
          ) : wr64(b, 157676, 1)
        )
      )
    )
  );

effect(mmap, proc, openat, fstat, read, write, close)
fn cmd_test(b:int, argc:int) -> int =
  argc < 3 ? (put_e(b, 164496, 6961) != 999999999 ? 1 : 1) : (
  let cp0 = copy_cstr(b, 155648, 160084, 1024) in
  let z0 = cp0 >= 0 ? wr64(b, 157660, argc) : b in
  let z1 = wr64(z0, 157668, 0) in
  let z2 = wr64(z1, 157676, 0) in
  let narg = argc > 2 ? (argc - 2) : 0 in
  let z3 = iterate(step_test_args, narg, z2) in
  rd64(z3, 157676) == 1 ? (put_e(b, 161726, 14) != 999999999 ? 3 : 1) : (
    has_dotdot(z3, 155648) != 0 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
      let fd = fx_open_nf(z3 + 155648) in
      fd < 0 ? (put_e(b, 161741, 18) != 999999999 ? 3 : 1) : (
        let z4 = zero_mem(z3, 156672, 144) in
        let fs = fx_fstat(fd, z4 + 156672) in
        fs < 0 ? ((fx_close(fd) + put_e(b, 161760, 19)) != 999999999 ? 3 : 1) : (
          let sm = rd32(z4, 156672 + 24) in
          (sm & 61440) != 32768 ? ((fx_close(fd) + put_e(b, 161780, 21)) != 999999999 ? 3 : 1) : (
            let z5 = zero_mem(z4, 156816, 4) in
            let r = fx_read(fd, z5 + 156816, 4) in
            let cl = r != 999999999 ? fx_close(fd) : (0 - 1) in
            (cl != 999999999 && (r != 4 || buf_byte(z5, 156816) != 127 || buf_byte(z5, 156816 + 1) != 69 || buf_byte(z5, 156816 + 2) != 76 || buf_byte(z5, 156816 + 3) != 70)) ? (
              put_e(b, 161802, 18) != 999999999 ? 3 : 1
            ) : (
              rd64(z5, 157668) == 0 ? (
                let p = put_s(b, 161840, 28) + put_cstr(z5, 155648) + put_s(b, 161869, 30) in
                p != 999999999 ? 0 : 1
              ) : (
                let a0 = wr64(z5, 157136, z5 + 155648) in
                let a1 = wr64(a0, 157136 + 8, a0 + 160017) in
                let a2 = wr64(a1, 157136 + 16, 0) in
                let e0 = wr64(a2, 157168, 0) in
                let ex = fx_execve(e0 + 155648, e0 + 157136, e0 + 157168) in
                (ex + put_e(b, 161821, 18)) != 999999999 ? 127 : 127
              )
            )
          )
        )
      )
    )
  ));

// cmd_selftest
effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  (validate_json_object(b, 160184, 26) == 0 || rd64(b, 157200) != 3) ? (
    put_e(b, 161900, 24) != 999999999 ? 1 : 1
  ) : (
    validate_json_object(b, 160211, 16) != 0 ? (
      put_e(b, 161925, 23) != 999999999 ? 1 : 1
    ) : (
      (valid_doc_name(b, 160228) == 0 ||
       valid_doc_name(b, 160154) != 0 ||
       valid_doc_name(b, 160160) != 0 ||
       valid_doc_name(b, 160240) != 0) ? (
        put_e(b, 161949, 22) != 999999999 ? 1 : 1
      ) : (
        (has_dotdot(b, 160248) == 0 || has_dotdot(b, 160037) != 0) ? (
          put_e(b, 161972, 21) != 999999999 ? 1 : 1
        ) : (
          ((100 - 30) != 70 || (100 + 30) != 130) ? (
            put_e(b, 161994, 21) != 999999999 ? 1 : 1
          ) : (
            fnv1a_64(b, 160262, 2) == 0 ? (
              put_e(b, 162016, 18) != 999999999 ? 1 : 1
            ) : (
              put_s(b, 162035, 82) != 999999999 ? 0 : 1
            )
          )
        )
      )
    )
  );

effect(mmap)
fn init_pool_0(b:int) -> int =
  let w0 = wr64(b, 160000, 3978425819141910832) in
  let w1 = wr64(b, 160008, 7378413942531504440) in
  let w2 = wr64(b, 160016, 8387510539003964672) in
  let w3 = wr64(b, 160024, 7881713198069740389) in
  let w4 = wr64(b, 160032, 7023474671494720624) in
  let w5 = wr64(b, 160040, 7023134316576927853) in
  let w6 = wr64(b, 160048, 7234307327512636524) in
  let w7 = wr64(b, 160056, 7277943940663371111) in
  let w8 = wr64(b, 160064, 3419188058521428344) in
  let w9 = wr64(b, 160072, 7809654265881064552) in
  let w10 = wr64(b, 160080, 7955942091349321068) in
  let w11 = wr64(b, 160088, 8028075772644648308) in
  let w12 = wr64(b, 160096, 7311146993654312814) in
  let w13 = wr64(b, 160104, 7308613719082496557) in
  let w14 = wr64(b, 160112, 7166460042653819949) in
  let w15 = wr64(b, 160120, 6877680937185259368) in
  let w16 = wr64(b, 160128, 7521983764486121828) in
  let w17 = wr64(b, 160136, 3275074605444523310) in
  let w18 = wr64(b, 160144, 8030879308033847139) in
  let w19 = wr64(b, 160152, 33888479228788846) in
  let w20 = wr64(b, 160160, 8243105097092919920) in
  let w21 = wr64(b, 160168, 8029355651322937459) in
  let w22 = wr64(b, 160176, 28254585835513198) in
  let w23 = wr64(b, 160184, 2462397222019474043) in
  let w24 = wr64(b, 160192, 6715760064130064994) in
  let w25 = wr64(b, 160200, 7741443917553541676) in
  let w26 = wr64(b, 160208, 4189017404128394530) in
  let w27 = wr64(b, 160216, 3628557844126772273) in
  let w28 = wr64(b, 160224, 8103229619579990828) in
  let w29 = wr64(b, 160232, 32762613647636269) in
  let w30 = wr64(b, 160240, 28549237342232898) in
  let w31 = wr64(b, 160248, 8083789207718276654) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_1(b:int) -> int =
  let w0 = wr64(b, 160256, 8315615668463694689) in
  let w1 = wr64(b, 160264, 7308626840223228416) in
  let w2 = wr64(b, 160272, 2481042943442515054) in
  let w3 = wr64(b, 160280, 6874581486586259200) in
  let w4 = wr64(b, 160288, 8391736016635522147) in
  let w5 = wr64(b, 160296, 8243128971772654437) in
  let w6 = wr64(b, 160304, 8375960156305645423) in
  let w7 = wr64(b, 160312, 8029460116537701746) in
  let w8 = wr64(b, 160320, 3476065807844011878) in
  let w9 = wr64(b, 160328, 2867733292134452) in
  let w10 = wr64(b, 160336, 7222212991414188593) in
  let w11 = wr64(b, 160344, 2335225758293717865) in
  let w12 = wr64(b, 160352, 7594299816736158567) in
  let w13 = wr64(b, 160360, 7290879623123005555) in
  let w14 = wr64(b, 160368, 7810775766611813996) in
  let w15 = wr64(b, 160376, 3602891197164909670) in
  let w16 = wr64(b, 160384, 7166135699340485690) in
  let w17 = wr64(b, 160392, 8101238474429984353) in
  let w18 = wr64(b, 160400, 8315667095194133868) in
  let w19 = wr64(b, 160408, 8316510674904638253) in
  let w20 = wr64(b, 160416, 7809653109287841391) in
  let w21 = wr64(b, 160424, 8026576055997391977) in
  let w22 = wr64(b, 160432, 753057083161452643) in
  let w23 = wr64(b, 160440, 8749475302779532032) in
  let w24 = wr64(b, 160448, 7235433442198578554) in
  let w25 = wr64(b, 160456, 5642820435954725985) in
  let w26 = wr64(b, 160464, 8315164890018966816) in
  let w27 = wr64(b, 160472, 7380959312236261236) in
  let w28 = wr64(b, 160480, 7166760226503288681) in
  let w29 = wr64(b, 160488, 8223614840161334644) in
  let w30 = wr64(b, 160496, 7582430097411630693) in
  let w31 = wr64(b, 160504, 7022864940488814701) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_2(b:int) -> int =
  let w0 = wr64(b, 160512, 7863396499913468268) in
  let w1 = wr64(b, 160520, 2338620985859206753) in
  let w2 = wr64(b, 160528, 8387223622006349867) in
  let w3 = wr64(b, 160536, 2318354800655298592) in
  let w4 = wr64(b, 160544, 2747302636537925190) in
  let w5 = wr64(b, 160552, 3819063914971886368) in
  let w6 = wr64(b, 160560, 7023146394158720058) in
  let w7 = wr64(b, 160568, 7090183278919249004) in
  let w8 = wr64(b, 160576, 8386112028831413353) in
  let w9 = wr64(b, 160584, 8243669183769767785) in
  let w10 = wr64(b, 160592, 8511924720519836517) in
  let w11 = wr64(b, 160600, 7308325565498335347) in
  let w12 = wr64(b, 160608, 3473169422622992416) in
  let w13 = wr64(b, 160616, 3539956258296575805) in
  let w14 = wr64(b, 160624, 8375065830847230003) in
