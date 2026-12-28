// Independent executable oracle for the semantic operator descriptor ABI v2.
/// Expected base field values independently pin all 21 rule identities.
fn expect_base(rule:int,field:int)->int =
  rule==0 ? ints_get(ints(124,124,10,11,-2,-2,-2,-2),field,-2) :
  rule==1 ? ints_get(ints(38,38,20,21,-2,-2,-2,-2),field,-2) :
  rule==2 ? ints_get(ints(61,61,30,31,-2,-2,-2,-2),field,-2) :
  rule==3 ? ints_get(ints(33,61,30,31,-2,-2,-2,-2),field,-2) :
  rule==4 ? ints_get(ints(60,-1,40,41,1,-2,-2,-2),field,-2) :
  rule==5 ? ints_get(ints(60,61,40,41,1,-2,-2,-2),field,-2) :
  rule==6 ? ints_get(ints(62,-1,40,41,1,-2,-2,-2),field,-2) :
  rule==7 ? ints_get(ints(62,61,40,41,1,-2,-2,-2),field,-2) :
  rule==8 ? ints_get(ints(43,-1,50,51,-2,-2,-2,-2),field,-2) :
  rule==9 ? ints_get(ints(45,-1,50,51,-2,-2,-2,-2),field,-2) :
  rule==10 ? ints_get(ints(42,-1,60,61,-2,-2,-2,-2),field,-2) :
  rule==11 ? ints_get(ints(47,-1,60,61,-2,-2,-2,-2),field,-2) :
  rule==12 ? ints_get(ints(37,-1,60,61,-2,-2,-2,-2),field,-2) :
  rule==13 ? ints_get(ints(33,-1,70,70,-2,-2,-2,-2),field,-2) :
  rule==14 ? ints_get(ints(45,-1,70,70,-2,-2,-2,-2),field,-2) :
  rule==15 ? ints_get(ints(63,58,0,0,-2,-2,-2,-2),field,-2) :
  rule==16 ? ints_get(ints(124,-1,22,23,-2,64,-2,-2),field,-2) :
  rule==17 ? ints_get(ints(94,-1,23,24,-2,64,-2,-2),field,-2) :
  rule==18 ? ints_get(ints(38,-1,25,26,-2,64,-2,-2),field,-2) :
  rule==19 ? ints_get(ints(60,60,45,46,-2,64,63,-2),field,-2) :
  rule==20 ? ints_get(ints(62,62,45,46,-2,64,63,1),field,-2) : -2;

/// Derive expected rank and binding after a valid uniform legacy rank mutation.
fn expect_field(rule:int,field:int,profile:int,delta:int)->int =
  let v=expect_base(rule,field) in
  (field==2 || field==3) && v>0 ? v+delta*10 :
  field==7 && rule==20 ? (profile==0 ? 1 : 2) : v;

/// Compare each scalar field across both explicit profiles.
fn verify_descriptor_step(acc:int,i:int,delta:int)->int =
  let rule=i/16,field=(i/2)%8,profile=i%2 in
  acc==0 && syntax_operator_field_v2(rule,field,profile)==expect_field(rule,field,profile,delta) ? 0 : 1;

/// Validate sentinels outside the profile, rule, and field domain.
fn verify_invalid_step(acc:int,i:int)->int =
  acc!=0 ||
  syntax_operator_field_v2(-1,i,0)!=-2 ||
  syntax_operator_field_v2(21,i,1)!=-2 ||
  syntax_operator_field_v2(16,i,-1)!=-2 ||
  syntax_operator_field_v2(20,i,2)!=-2 ||
  syntax_operator_field_v2(i,-1,0)!=-2 ||
  syntax_operator_field_v2(i,8,1)!=-2 ? 1 : 0;

/// Read the independent op vector for a selected bitwise operation.
fn case_rule(i:int)->int =
  i==0 ? 16 :
  i==1 ? 16 :
  i==2 ? 16 :
  i==3 ? 17 :
  i==4 ? 17 :
  i==5 ? 17 :
  i==6 ? 18 :
  i==7 ? 18 :
  i==8 ? 18 :
  i==9 ? 19 :
  i==10 ? 19 :
  i==11 ? 19 :
  i==12 ? 19 :
  i==13 ? 19 :
  i==14 ? 19 :
  i==15 ? 19 :
  i==16 ? 19 :
  i==17 ? 19 :
  i==18 ? 19 :
  i==19 ? 20 :
  i==20 ? 20 :
  i==21 ? 20 :
  i==22 ? 20 :
  i==23 ? 20 :
  i==24 ? 20 :
  i==25 ? 20 :
  i==26 ? 20 :
  i==27 ? 20 :
  i==28 ? 20 :
  i==29 ? 20 :
  i==30 ? 20 : 0;

/// Read the independent a vector for a selected bitwise operation.
fn case_a(i:int)->int =
  i==0 ? (-17) :
  i==1 ? (0-9223372036854775807-1) :
  i==2 ? 9223372036854775807 :
  i==3 ? (-1) :
  i==4 ? (0-9223372036854775807-1) :
  i==5 ? (-17) :
  i==6 ? (-17) :
  i==7 ? (0-9223372036854775807-1) :
  i==8 ? (-1) :
  i==9 ? 1 :
  i==10 ? (-1) :
  i==11 ? 1 :
  i==12 ? 1 :
  i==13 ? 1 :
  i==14 ? 1 :
  i==15 ? 1 :
  i==16 ? 9223372036854775807 :
  i==17 ? (0-9223372036854775807-1) :
  i==18 ? (-17) :
  i==19 ? (-17) :
  i==20 ? (-17) :
  i==21 ? (-17) :
  i==22 ? (-17) :
  i==23 ? (-17) :
  i==24 ? (-17) :
  i==25 ? (-17) :
  i==26 ? (-17) :
  i==27 ? (0-9223372036854775807-1) :
  i==28 ? 9223372036854775807 :
  i==29 ? (-17) :
  i==30 ? 17 : 0;

/// Read the independent b vector for a selected bitwise operation.
fn case_b(i:int)->int =
  i==0 ? 23 :
  i==1 ? 1 :
  i==2 ? (-1) :
  i==3 ? 5 :
  i==4 ? (-1) :
  i==5 ? (-17) :
  i==6 ? 23 :
  i==7 ? (-1) :
  i==8 ? 0 :
  i==9 ? 0 :
  i==10 ? 1 :
  i==11 ? 63 :
  i==12 ? 64 :
  i==13 ? 65 :
  i==14 ? (-1) :
  i==15 ? (-64) :
  i==16 ? 1 :
  i==17 ? 1 :
  i==18 ? 128 :
  i==19 ? 0 :
  i==20 ? 1 :
  i==21 ? 2 :
  i==22 ? 63 :
  i==23 ? 64 :
  i==24 ? 65 :
  i==25 ? (-1) :
  i==26 ? (-64) :
  i==27 ? 63 :
  i==28 ? 1 :
  i==29 ? 128 :
  i==30 ? 1 : 0;

/// Read the independent nat vector for a selected bitwise operation.
fn case_native_want(i:int)->int =
  i==0 ? (-1) :
  i==1 ? (-9223372036854775807) :
  i==2 ? (-1) :
  i==3 ? (-6) :
  i==4 ? 9223372036854775807 :
  i==5 ? 0 :
  i==6 ? 7 :
  i==7 ? (0-9223372036854775807-1) :
  i==8 ? 0 :
  i==9 ? 1 :
  i==10 ? (-2) :
  i==11 ? (0-9223372036854775807-1) :
  i==12 ? 1 :
  i==13 ? 2 :
  i==14 ? (0-9223372036854775807-1) :
  i==15 ? 1 :
  i==16 ? (-2) :
  i==17 ? 0 :
  i==18 ? (-17) :
  i==19 ? (-17) :
  i==20 ? 9223372036854775799 :
  i==21 ? 4611686018427387899 :
  i==22 ? 1 :
  i==23 ? (-17) :
  i==24 ? 9223372036854775799 :
  i==25 ? 1 :
  i==26 ? (-17) :
  i==27 ? 1 :
  i==28 ? 4611686018427387903 :
  i==29 ? (-17) :
  i==30 ? 8 : 0;

/// Exercise actual source-native operators rather than another model of their behavior.
fn native_bitop(rule:int,a:int,b:int)->int =
  rule==16 ? (a|b) : rule==17 ? (a^b) :
  rule==18 ? (a&b) : rule==19 ? (a<<b) : (a>>b);

/// Check native compatibility against explicit independently generated i64 expected values.
fn verify_native_step(acc:int,i:int)->int =
  let a=case_a(i),b=case_b(i),rule=case_rule(i) in
  acc!=0 || native_bitop(rule,a,b)!=case_native_want(i) ||
  syntax_shift_count_v2(b)!=(b&63) ? 1 : 0;

/// Independent native precedence witness and-negative.
fn native_precedence_0(a:int,b:int,c:int)->int = a & b;
/// Independent native precedence witness or-negative.
fn native_precedence_1(a:int,b:int,c:int)->int = a | b;
/// Independent native precedence witness xor-negative.
fn native_precedence_2(a:int,b:int,c:int)->int = a ^ b;
/// Independent native precedence witness xor-cancel.
fn native_precedence_3(a:int,b:int,c:int)->int = a ^ b;
/// Independent native precedence witness or-and.
fn native_precedence_4(a:int,b:int,c:int)->int = a | b & c;
/// Independent native precedence witness or-xor.
fn native_precedence_5(a:int,b:int,c:int)->int = a | b ^ c;
/// Independent native precedence witness xor-and.
fn native_precedence_6(a:int,b:int,c:int)->int = a ^ b & c;
/// Independent native precedence witness or-and-grouped.
fn native_precedence_7(a:int,b:int,c:int)->int = a | (b & c);
/// Independent native precedence witness shift-vs-add-left.
fn native_precedence_8(a:int,b:int,c:int)->int = a + b << c;
/// Independent native precedence witness shift-vs-add-right.
fn native_precedence_9(a:int,b:int,c:int)->int = a << b + c;
/// Independent native precedence witness shift-vs-and-right.
fn native_precedence_10(a:int,b:int,c:int)->int = a & b << c;
/// Independent native precedence witness shift-vs-and-left.
fn native_precedence_11(a:int,b:int,c:int)->int = a << b & c;
/// Independent native precedence witness shift-left-associative.
fn native_precedence_12(a:int,b:int,c:int)->int = a << b << c;
/// Independent native precedence witness shift-add-grouped.
fn native_precedence_13(a:int,b:int,c:int)->int = (a + b) << c;
/// Independent native precedence witness bit-compare-parenthesized.
fn native_precedence_14(a:int,b:int,c:int)->int = ((a & b) == c) ? 1 : 0;

/// Compare each native source expression's grouping to independently fixed expected values.
fn verify_precedence_step(acc:int,i:int)->int =
  acc!=0 ? 1 :
  i==0 ? (native_precedence_0(-17,23,0)==7 ? 0 : 1) :
  i==1 ? (native_precedence_1(-8,3,0)==-5 ? 0 : 1) :
  i==2 ? (native_precedence_2(-1,5,0)==-6 ? 0 : 1) :
  i==3 ? (native_precedence_3(9223372036854775807,9223372036854775807,0)==0 ? 0 : 1) :
  i==4 ? (native_precedence_4(1,2,0)==1 ? 0 : 1) :
  i==5 ? (native_precedence_5(1,2,3)==1 ? 0 : 1) :
  i==6 ? (native_precedence_6(7,3,2)==5 ? 0 : 1) :
  i==7 ? (native_precedence_7(1,2,0)==1 ? 0 : 1) :
  i==8 ? (native_precedence_8(3,4,1)==14 ? 0 : 1) :
  i==9 ? (native_precedence_9(1,2,1)==8 ? 0 : 1) :
  i==10 ? (native_precedence_10(3,3,1)==2 ? 0 : 1) :
  i==11 ? (native_precedence_11(1,2,1)==0 ? 0 : 1) :
  i==12 ? (native_precedence_12(1,1,2)==8 ? 0 : 1) :
  i==13 ? (native_precedence_13(3,4,1)==14 ? 0 : 1) :
  i==14 ? (native_precedence_14(15,3,3)==1 ? 0 : 1) : 1;



/// Validate descriptor metadata and the actual native compatibility profile.
effect(exit) fn main()->int =
  let delta=cli_argc()-1 in
  sys_exit(syntax_operator_count_v2()!=21 ? 1 :
    iterate(verify_descriptor_step,336,0,delta)!=0 ? 2 :
    iterate(verify_invalid_step,8,0)!=0 ? 3 :
    iterate(verify_native_step,31,0)!=0 ? 4 :
    iterate(verify_precedence_step,15,0)!=0 ? 5 : 0);
