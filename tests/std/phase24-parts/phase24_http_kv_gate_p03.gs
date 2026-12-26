fn c246(s:ints) -> ints =
  c246_done(kv_snap_read_active(kv_snap_read(s, 20, 7840), 7850));

// 247: Distinct key-prefix CRC-32C isolation ("A:hp" != "B:hp")
fn c247_done(a:ints) -> ints =
  rec(a, 247, (he_rd(a, 7870) != he_rd(a, 7872) || he_rd(a, 7871) != he_rd(a, 7873)) ? 1 : 0);
fn c247(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7860, 65, 58, 104, 112), 7864, 66, 58, 104, 112) in
  c247_done(wal_crc32c(wal_crc32c(s0, 7860, 4, 7870, 7871), 7864, 4, 7872, 7873));

// 248: Unpin Namespace A (rev=20) -> zero-orphan final state (active=21, pin0=0, pin1=0)
fn c248(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(s, 20), 248, 21, 0, 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, base:int, dst:int) -> ints =
  he_wr(s, dst, he_rd(s, dst) + he_rd(s, base + i));

fn run_h1_a(s:ints) -> ints = c08(c07(c06(c05(c04(c03(c02(c01(s))))))));
fn run_h1_b(s:ints) -> ints = c16(c15(c14(c13(c12(c11(c10(c09(s))))))));
fn run_ws(s:ints) -> ints   = c24(c23(c22(c21(c20(c19(c17_18(s)))))));
fn run_h2(s:ints) -> ints   = c32(c31(c30(c29(c28(c27(c26(c25(s))))))));
fn run_wal(s:ints) -> ints  = c44(c43(c42(c41(c40(c39(c38(c34_37(c33(s)))))))));
fn run_idemp(s:ints) -> ints = c52(c51(c50(c49(c48(c47(c46(c45(s))))))));
fn run_snap(s:ints) -> ints  = c60(c59(c58(c57(c56(c55(c54(c53(s))))))));
fn run_mig(s:ints) -> ints   = c68(c67(c66(c65(c64(c63(c62(c61(s))))))));
fn run_e2e_a(s:ints) -> ints = c76(c75(c74(c73(c72(c71(c70(c69(s))))))));
fn run_e2e_b(s:ints) -> ints = c84(c83(c82(c81(c80(c79(c78(c77(s))))))));
fn run_e2e_c(s:ints) -> ints = c88(c87(c86(c85(s))));
fn run_v3_a(s:ints) -> ints  = c94(c93(c92(c91(c90(c89(s))))));
fn run_v3_b(s:ints) -> ints  = c102(c101(c100(c99(c98(c97(c96(c95(s))))))));
fn run_v3_c(s:ints) -> ints  = c108(c107(c106(c105(c104(c103(s))))));
fn run_v4_a(s:ints) -> ints  = c114(c113(c112(c111(c110(c109(s))))));
fn run_v4_b(s:ints) -> ints  = c121(c120(c119(c118(c117(c116(c115(s)))))));
fn run_v4_c(s:ints) -> ints  = c128(c127(c126(c125(c124(c123(c122(s)))))));
fn run_v5_a(s:ints) -> ints  = c135(c134(c133(c132(c131(c130(c129(s)))))));
fn run_v5_b(s:ints) -> ints  = c142(c141(c140(c139(c138(c137(c136(s)))))));
fn run_v5_c(s:ints) -> ints  = c148(c147(c146(c145(c144(c143(s))))));
fn run_v6_a(s:ints) -> ints  = c156(c155(c154(c153(c152(c151(c150(c149(s))))))));
fn run_v6_b(s:ints) -> ints  = c162(c161(c160(c159(c158(c157(s))))));
fn run_v6_c(s:ints) -> ints  = c168(c167(c166(c165(c164(c163(s))))));
fn run_v7_a(s:ints) -> ints  = c173(c172(c171(c170(c169(s)))));
fn run_v7_b(s:ints) -> ints  = c178(c177(c176(c175(c174(s)))));
fn run_v7_c(s:ints) -> ints  = c183(c182(c181(c180(c179(s)))));
fn run_v7_d(s:ints) -> ints  = c188(c187(c186(c185(c184(s)))));
fn run_v8_a(s:ints) -> ints  = c195(c194(c193(c192(c191(c190(c189(s)))))));
fn run_v8_b(s:ints) -> ints  = c202(c201(c200(c199(c198(c197(c196(s)))))));
fn run_v8_c(s:ints) -> ints  = c208(c207(c206(c205(c204(c203(s))))));
fn run_v9_a(s:ints) -> ints  = c215(c214(c213(c212(c211(c210(c209(s)))))));
fn run_v9_b(s:ints) -> ints  = c222(c221(c220(c219(c218(c217(c216(s)))))));
fn run_v9_c(s:ints) -> ints  = c228(c227(c226(c225(c224(c223(s))))));
fn run_v10_a(s:ints) -> ints = c235(c234(c233(c232(c231(c230(c229(s)))))));
fn run_v10_b(s:ints) -> ints = c242(c241(c240(c239(c238(c237(c236(s)))))));
fn run_v10_c(s:ints) -> ints = c248(c247(c246(c245(c244(c243(s))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_step, 32, he_wr(s, 1598, 0), 7944, 1598) in
  let s2 = iterate(sum_step, 216, he_wr(s1, 1597, 0), 7976, 1597) in
  let http_ok = he_rd(s2, 1598) == 32 ? 1 : 0 in
  let kv_ok = he_rd(s2, 1597) == 216 ? 1 : 0 in
  let passed = he_rd(s2, 1598) + he_rd(s2, 1597) in
  let ok = (passed == 248 && http_ok == 1 && kv_ok == 1) ? 1 : 0 in
  he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(s2,
    7936, ok), 7937, passed), 7938, 248), 7940, http_ok), 7941, kv_ok), 7942, 1), 7943, 1345467463);

fn main(s:ints) -> ints =
  let s0 = he_zero_range(s, 7936, 256) in
  let s1 = run_h1_b(run_h1_a(s0)) in
  let s2 = run_h2(run_ws(s1)) in
  let s3 = run_idemp(run_wal(s2)) in
  let s4 = run_mig(run_snap(s3)) in
  let s5 = run_e2e_c(run_e2e_b(run_e2e_a(s4))) in
  let s6 = run_v3_c(run_v3_b(run_v3_a(s5))) in
  let s7 = run_v4_c(run_v4_b(run_v4_a(s6))) in
  let s8 = run_v5_c(run_v5_b(run_v5_a(s7))) in
  let s9 = run_v6_c(run_v6_b(run_v6_a(s8))) in
  let s10 = run_v7_d(run_v7_c(run_v7_b(run_v7_a(s9)))) in
  let s11 = run_v8_c(run_v8_b(run_v8_a(s10))) in
  let s12 = run_v9_c(run_v9_b(run_v9_a(s11))) in
  let s13 = run_v10_c(run_v10_b(run_v10_a(s12))) in
  finish(s13);
