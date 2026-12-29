// Canonical GS Standard Library: std/math (ABI v1)
// Pure scalar integer helpers compatible with zero-libc native ELF64 compilation.
/// [math] std abs. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_abs(x:int) -> int = x < 0 ? (0 - x) : x;
/// [math] std min. Params: (a, b). Returns: int (negative/non-zero signals contract error).
fn std_min(a:int, b:int) -> int = a < b ? a : b;
/// [math] std max. Params: (a, b). Returns: int (negative/non-zero signals contract error).
fn std_max(a:int, b:int) -> int = a > b ? a : b;
/// [math] std clamp. Params: (x, lo, hi). Returns: int (negative/non-zero signals contract error).
fn std_clamp(x:int, lo:int, hi:int) -> int = x < lo ? lo : (x > hi ? hi : x);
/// [math] std mix hash. Params: (h, v). Returns: int (negative/non-zero signals contract error).
fn std_mix_hash(h:int, v:int) -> int = ((h * 131 + std_abs(v) + 17) % 2147483647);

// Shared exact scalar arithmetic (native signed i64 and two's-complement 64-bit words).
/// Convert bounded signed radix-65536 column sum to Euclidean carry. Negative sums round down.
fn std_wide_floor16_v1(x:int)->int =
  x>=0 ? x/65536 : -1-((0-1-x)/65536);

/// Decode the signed highest 16-bit limb of an i64, with the other limbs unsigned.
fn std_wide_top16_v1(x:int)->int =
  let d=(x>>48)&65535 in d>=32768 ? d-65536 : d;

/// Pack four radix-65536 digits as the exact two's-complement 64-bit word.
fn std_wide_pack16_v1(a:int,b:int,c:int,d:int)->int =
  (a&65535)|((b&65535)<<16)|((c&65535)<<32)|((d&65535)<<48);

/// Internal selector: 0 low word, 1 high word, 2 signed-i64 fit predicate; other selectors return zero.
/// Each convolution column has at most four products of limbs of magnitude<=65535 plus carry.
/// Inductively |carry|<=262144 and |column|<17180131329 (<2^35), so signed intermediate sums cannot overflow.
/// Top operand limb is signed; Euclidean carries produce the signed 128-bit product without unsigned overflow.
fn std_wide_mul_select_v1(a:int,b:int,mode:int)->int =
  let a0=a&65535 in let a1=(a>>16)&65535 in let a2=(a>>32)&65535 in let a3=std_wide_top16_v1(a) in
  let b0=b&65535 in let b1=(b>>16)&65535 in let b2=(b>>32)&65535 in let b3=std_wide_top16_v1(b) in
  let p0=a0*b0 in
  let p1=a0*b1+a1*b0+std_wide_floor16_v1(p0) in
  let p2=a0*b2+a1*b1+a2*b0+std_wide_floor16_v1(p1) in
  let p3=a0*b3+a1*b2+a2*b1+a3*b0+std_wide_floor16_v1(p2) in
  let lo=std_wide_pack16_v1(p0,p1,p2,p3) in
  mode==0 ? lo :
  let p4=a1*b3+a2*b2+a3*b1+std_wide_floor16_v1(p3) in
  let p5=a2*b3+a3*b2+std_wide_floor16_v1(p4) in
  let p6=a3*b3+std_wide_floor16_v1(p5) in
  let hi=std_wide_pack16_v1(p4,p5,p6,std_wide_floor16_v1(p6)) in
  mode==1 ? hi : mode==2 ? (hi==(lo<0?-1:0) ? 1:0) : 0;

/// Exact signed product low word, even if the full product is not representable as i64.
fn std_i64_wide_mul_lo_v1(a:int,b:int)->int = std_wide_mul_select_v1(a,b,0);

/// Exact signed product high word; pair with std_i64_wide_mul_lo_v1 for signed 128-bit representation.
fn std_i64_wide_mul_hi_v1(a:int,b:int)->int = std_wide_mul_select_v1(a,b,1);

/// Determine if the exact signed product fits i64 by testing the high word against the low word's sign extension.
fn std_i64_wide_mul_fits_v1(a:int,b:int)->int =
  std_wide_mul_select_v1(a,b,2);

/// Return 1 when signed floor division is defined and quotient representable, otherwise 0.
fn std_i64_floor_div_ok_v1(a:int,b:int)->int =
  b==0 || (a==(-9223372036854775807-1) && b== -1) ? 0:1;

/// Return floor(a/b), or zero on undefined or out-of-range quotient. Inspect std_i64_floor_div_ok_v1 separately.
fn std_i64_floor_quot_v1(a:int,b:int)->int =
  std_i64_floor_div_ok_v1(a,b)!=1 ? 0 :
  let q=a/b in let r=a%b in
  (r<0 && b>0)||(r>0&&b<0) ? q-1 : q;

/// Return the floor-division remainder with divisor's sign or zero, or zero on invalid quotient; inspect status separately.
fn std_i64_floor_rem_v1(a:int,b:int)->int =
  std_i64_floor_div_ok_v1(a,b)!=1 ? 0 :
  let r=a%b in (r<0 && b>0)||(r>0&&b<0) ? r+b : r;

// Euclidean gcd in nonpositive magnitude representation, avoiding abs(INT64_MIN).
// The longest descending remainder chain with magnitudes <=2^63 uses consecutive Fibonacci numbers.
// F(92)=7540113804746346429 <2^63; F(93)=12200160415121876738 >2^63.
// At most 92 divisions including initially smaller dividend; 96 statically bounded steps suffice.
/// Return negative gcd of signed i64 magnitudes, or zero for gcd(0,0). INT64_MIN represents magnitude 2^63.
fn std_i64_gcd_negative_v1(a:int,b:int)->int =
  let x=a>0?0-a:a in let y=b>0?0-b:b in
  y==0 ? x : y== -1 ? -1 :
  let r0=x%y in r0==0 ? y : r0== -1 ? -1 :
  let r1=y%r0 in r1==0 ? r0 : r1== -1 ? -1 :
  let r2=r0%r1 in r2==0 ? r1 : r2== -1 ? -1 :
  let r3=r1%r2 in r3==0 ? r2 : r3== -1 ? -1 :
  let r4=r2%r3 in r4==0 ? r3 : r4== -1 ? -1 :
  let r5=r3%r4 in r5==0 ? r4 : r5== -1 ? -1 :
  let r6=r4%r5 in r6==0 ? r5 : r6== -1 ? -1 :
  let r7=r5%r6 in r7==0 ? r6 : r7== -1 ? -1 :
  let r8=r6%r7 in r8==0 ? r7 : r8== -1 ? -1 :
  let r9=r7%r8 in r9==0 ? r8 : r9== -1 ? -1 :
  let r10=r8%r9 in r10==0 ? r9 : r10== -1 ? -1 :
  let r11=r9%r10 in r11==0 ? r10 : r11== -1 ? -1 :
  let r12=r10%r11 in r12==0 ? r11 : r12== -1 ? -1 :
  let r13=r11%r12 in r13==0 ? r12 : r13== -1 ? -1 :
  let r14=r12%r13 in r14==0 ? r13 : r14== -1 ? -1 :
  let r15=r13%r14 in r15==0 ? r14 : r15== -1 ? -1 :
  let r16=r14%r15 in r16==0 ? r15 : r16== -1 ? -1 :
  let r17=r15%r16 in r17==0 ? r16 : r17== -1 ? -1 :
  let r18=r16%r17 in r18==0 ? r17 : r18== -1 ? -1 :
  let r19=r17%r18 in r19==0 ? r18 : r19== -1 ? -1 :
  let r20=r18%r19 in r20==0 ? r19 : r20== -1 ? -1 :
  let r21=r19%r20 in r21==0 ? r20 : r21== -1 ? -1 :
  let r22=r20%r21 in r22==0 ? r21 : r22== -1 ? -1 :
  let r23=r21%r22 in r23==0 ? r22 : r23== -1 ? -1 :
  let r24=r22%r23 in r24==0 ? r23 : r24== -1 ? -1 :
  let r25=r23%r24 in r25==0 ? r24 : r25== -1 ? -1 :
  let r26=r24%r25 in r26==0 ? r25 : r26== -1 ? -1 :
  let r27=r25%r26 in r27==0 ? r26 : r27== -1 ? -1 :
  let r28=r26%r27 in r28==0 ? r27 : r28== -1 ? -1 :
  let r29=r27%r28 in r29==0 ? r28 : r29== -1 ? -1 :
  let r30=r28%r29 in r30==0 ? r29 : r30== -1 ? -1 :
  let r31=r29%r30 in r31==0 ? r30 : r31== -1 ? -1 :
  let r32=r30%r31 in r32==0 ? r31 : r32== -1 ? -1 :
  let r33=r31%r32 in r33==0 ? r32 : r33== -1 ? -1 :
  let r34=r32%r33 in r34==0 ? r33 : r34== -1 ? -1 :
  let r35=r33%r34 in r35==0 ? r34 : r35== -1 ? -1 :
  let r36=r34%r35 in r36==0 ? r35 : r36== -1 ? -1 :
  let r37=r35%r36 in r37==0 ? r36 : r37== -1 ? -1 :
  let r38=r36%r37 in r38==0 ? r37 : r38== -1 ? -1 :
  let r39=r37%r38 in r39==0 ? r38 : r39== -1 ? -1 :
  let r40=r38%r39 in r40==0 ? r39 : r40== -1 ? -1 :
  let r41=r39%r40 in r41==0 ? r40 : r41== -1 ? -1 :
  let r42=r40%r41 in r42==0 ? r41 : r42== -1 ? -1 :
  let r43=r41%r42 in r43==0 ? r42 : r43== -1 ? -1 :
  let r44=r42%r43 in r44==0 ? r43 : r44== -1 ? -1 :
  let r45=r43%r44 in r45==0 ? r44 : r45== -1 ? -1 :
  let r46=r44%r45 in r46==0 ? r45 : r46== -1 ? -1 :
  let r47=r45%r46 in r47==0 ? r46 : r47== -1 ? -1 :
  let r48=r46%r47 in r48==0 ? r47 : r48== -1 ? -1 :
  let r49=r47%r48 in r49==0 ? r48 : r49== -1 ? -1 :
  let r50=r48%r49 in r50==0 ? r49 : r50== -1 ? -1 :
  let r51=r49%r50 in r51==0 ? r50 : r51== -1 ? -1 :
  let r52=r50%r51 in r52==0 ? r51 : r52== -1 ? -1 :
  let r53=r51%r52 in r53==0 ? r52 : r53== -1 ? -1 :
  let r54=r52%r53 in r54==0 ? r53 : r54== -1 ? -1 :
  let r55=r53%r54 in r55==0 ? r54 : r55== -1 ? -1 :
  let r56=r54%r55 in r56==0 ? r55 : r56== -1 ? -1 :
  let r57=r55%r56 in r57==0 ? r56 : r57== -1 ? -1 :
  let r58=r56%r57 in r58==0 ? r57 : r58== -1 ? -1 :
  let r59=r57%r58 in r59==0 ? r58 : r59== -1 ? -1 :
  let r60=r58%r59 in r60==0 ? r59 : r60== -1 ? -1 :
  let r61=r59%r60 in r61==0 ? r60 : r61== -1 ? -1 :
  let r62=r60%r61 in r62==0 ? r61 : r62== -1 ? -1 :
  let r63=r61%r62 in r63==0 ? r62 : r63== -1 ? -1 :
  let r64=r62%r63 in r64==0 ? r63 : r64== -1 ? -1 :
  let r65=r63%r64 in r65==0 ? r64 : r65== -1 ? -1 :
  let r66=r64%r65 in r66==0 ? r65 : r66== -1 ? -1 :
  let r67=r65%r66 in r67==0 ? r66 : r67== -1 ? -1 :
  let r68=r66%r67 in r68==0 ? r67 : r68== -1 ? -1 :
  let r69=r67%r68 in r69==0 ? r68 : r69== -1 ? -1 :
  let r70=r68%r69 in r70==0 ? r69 : r70== -1 ? -1 :
  let r71=r69%r70 in r71==0 ? r70 : r71== -1 ? -1 :
  let r72=r70%r71 in r72==0 ? r71 : r72== -1 ? -1 :
  let r73=r71%r72 in r73==0 ? r72 : r73== -1 ? -1 :
  let r74=r72%r73 in r74==0 ? r73 : r74== -1 ? -1 :
  let r75=r73%r74 in r75==0 ? r74 : r75== -1 ? -1 :
  let r76=r74%r75 in r76==0 ? r75 : r76== -1 ? -1 :
  let r77=r75%r76 in r77==0 ? r76 : r77== -1 ? -1 :
  let r78=r76%r77 in r78==0 ? r77 : r78== -1 ? -1 :
  let r79=r77%r78 in r79==0 ? r78 : r79== -1 ? -1 :
  let r80=r78%r79 in r80==0 ? r79 : r80== -1 ? -1 :
  let r81=r79%r80 in r81==0 ? r80 : r81== -1 ? -1 :
  let r82=r80%r81 in r82==0 ? r81 : r82== -1 ? -1 :
  let r83=r81%r82 in r83==0 ? r82 : r83== -1 ? -1 :
  let r84=r82%r83 in r84==0 ? r83 : r84== -1 ? -1 :
  let r85=r83%r84 in r85==0 ? r84 : r85== -1 ? -1 :
  let r86=r84%r85 in r86==0 ? r85 : r86== -1 ? -1 :
  let r87=r85%r86 in r87==0 ? r86 : r87== -1 ? -1 :
  let r88=r86%r87 in r88==0 ? r87 : r88== -1 ? -1 :
  let r89=r87%r88 in r89==0 ? r88 : r89== -1 ? -1 :
  let r90=r88%r89 in r90==0 ? r89 : r90== -1 ? -1 :
  let r91=r89%r90 in r91==0 ? r90 : r91== -1 ? -1 :
  let r92=r90%r91 in r92==0 ? r91 : r92== -1 ? -1 :
  let r93=r91%r92 in r93==0 ? r92 : r93== -1 ? -1 :
  let r94=r92%r93 in r94==0 ? r93 : r94== -1 ? -1 :
  let r95=r93%r94 in r95==0 ? r94 : r95== -1 ? -1 :
  r95;

/// Divide a nonpositive magnitude by a negative common divisor, keeping the quotient nonpositive.
fn std_rational_negative_mag_v1(n:int,g:int)->int =
  g== -1 ? n : 0-(n/g);

/// Internal rational component selector: 0 status, 1 numerator, 2 denominator. Invalid result or mode returns zero.
fn std_rational_select_v1(n:int,d:int,mode:int)->int =
  d==0 ? 0 :
  let g=std_i64_gcd_negative_v1(n,d) in
  let den=std_rational_negative_mag_v1(d>0?0-d:d,g) in
  let num=std_rational_negative_mag_v1(n>0?0-n:n,g) in
  let negative=(n<0&&d>0)||(n>0&&d<0) in
  den==(-9223372036854775807-1) || (!negative && num==(-9223372036854775807-1)) ? 0 :
  mode==0 ? 1 : mode==1 ? (negative ? num : 0-num) : mode==2 ? 0-den : 0;

/// Return 1 when a signed rational n/d has a representable reduced numerator and strictly positive denominator.
/// Return 0 for zero denominator or unrepresentable result; reduce magnitudes before any sign flip.
fn std_i64_rational_ok_v1(n:int,d:int)->int = std_rational_select_v1(n,d,0);

/// Return exact reduced numerator, or zero if invalid. Inspect std_i64_rational_ok_v1 separately.
fn std_i64_rational_num_v1(n:int,d:int)->int = std_rational_select_v1(n,d,1);

/// Return exact reduced strictly positive denominator, or zero if invalid.
fn std_i64_rational_den_v1(n:int,d:int)->int = std_rational_select_v1(n,d,2);

/// Return the row-major element count for a zero-based dense matrix in a capacity measured in elements, not bytes.
/// Rows, columns, and capacity must be nonnegative i64. Either zero axis is a valid empty shape. No storage is touched.
/// Return -1 if invalid or if the exact count exceeds capacity. Test the bound before multiplying.
fn std_matrix_dense_count_v1(rows:int, cols:int, capacity:int)->int =
  rows<0 || cols<0 || capacity<0 ? -1 :
  rows==0 || cols==0 ? 0 :
  rows>capacity/cols ? -1 : rows*cols;

/// Return a zero-based row-major element index, or -1 for an invalid shape, insufficient capacity, or out-of-range coordinate.
/// Capacity is in elements. Empty matrices have no valid index; neither the success nor failure path accesses storage.
fn std_matrix_dense_index_v1(rows:int, cols:int, capacity:int, row:int, col:int)->int =
  std_matrix_dense_count_v1(rows,cols,capacity)<0 ? -1 :
  row<0 || row>=rows || col<0 || col>=cols ? -1 : row*cols+col;

// Explicit checked signed-i64 scalar arithmetic; no implicit arithmetic mode.
/// Return 1 iff a+b fits signed i64, else 0. Thresholds stay representable at either sign of b.
fn std_i64_add_ok_v1(a:int,b:int)->int =
  b>0 ? (a<=9223372036854775807-b ? 1:0) :
  b<0 ? (a>=(-9223372036854775807-1)-b ? 1:0) : 1;

/// Return exact a+b when representable, else zero. Inspect std_i64_add_ok_v1; zero may be valid.
fn std_i64_add_value_v1(a:int,b:int)->int =
  std_i64_add_ok_v1(a,b)==1 ? a+b : 0;

/// Return 1 iff a-b fits signed i64, else 0. Thresholds stay representable without negating b.
fn std_i64_sub_ok_v1(a:int,b:int)->int =
  b>0 ? (a>=(-9223372036854775807-1)+b ? 1:0) :
  b<0 ? (a<=9223372036854775807+b ? 1:0) : 1;

/// Return exact a-b when representable, else zero. Inspect std_i64_sub_ok_v1; zero may be valid.
fn std_i64_sub_value_v1(a:int,b:int)->int =
  std_i64_sub_ok_v1(a,b)==1 ? a-b : 0;
