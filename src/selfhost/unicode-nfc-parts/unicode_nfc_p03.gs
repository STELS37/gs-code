fn nfc_data_compose(c:int)->int
  ensures result>=-1 && result<=1114111
  = c<0?-1:(c<614990598?(c<112526097?(c<88015627?(c<76874502?nfc_data_compose_part_0(c):(c<81330979?nfc_data_compose_part_1(c):nfc_data_compose_part_2(c))):(c<94700294?nfc_data_compose_part_3(c):(c<108069634?nfc_data_compose_part_4(c):nfc_data_compose_part_5(c)))):(c<130351882?(c<118096643?nfc_data_compose_part_6(c):(c<123667217?nfc_data_compose_part_7(c):nfc_data_compose_part_8(c))):(c<256246530?(c<187171650?nfc_data_compose_part_9(c):nfc_data_compose_part_10(c)):(c<385483527?nfc_data_compose_part_11(c):nfc_data_compose_part_12(c))))):(c<8868332288?(c<1167590144?(c<1039467273?nfc_data_compose_part_13(c):(c<1068434197?nfc_data_compose_part_14(c):nfc_data_compose_part_15(c))):(c<3643149526?(c<1219953416?nfc_data_compose_part_16(c):nfc_data_compose_part_17(c)):(c<8762491650?nfc_data_compose_part_18(c):nfc_data_compose_part_19(c)))):(c<9700574009?(c<8896185089?nfc_data_compose_part_20(c):(c<8955233094?nfc_data_compose_part_21(c):nfc_data_compose_part_22(c))):(c<13889646745?(c<9896657721?nfc_data_compose_part_23(c):nfc_data_compose_part_24(c)):(c<78512657240?nfc_data_compose_part_25(c):nfc_data_compose_part_26(c))))));

fn nfc_hangul_l(c:int)->int
  ensures result>=0 && result<19
  = (c<5292?(c<2352?(c<1176?(c<588?0:1):(c<1764?2:3)):(c<3528?(c<2940?4:5):(c<4116?6:(c<4704?7:8)))):(c<8232?(c<6468?(c<5880?9:10):(c<7056?11:(c<7644?12:13))):(c<9408?(c<8820?14:15):(c<9996?16:(c<10584?17:18)))));

fn nfc_hangul_v(c:int)->int
  ensures result>=0 && result<21
  = (c<280?(c<140?(c<56?(c<28?0:1):(c<84?2:(c<112?3:4))):(c<196?(c<168?5:6):(c<224?7:(c<252?8:9)))):(c<420?(c<336?(c<308?10:11):(c<364?12:(c<392?13:14))):(c<504?(c<448?15:(c<476?16:17)):(c<532?18:(c<560?19:20)))));
// END GENERATED UCD 17.0 TABLES

// Hangul syllables are decomposed/composed arithmetically. The quotient
// trees cover the exact 19 L and 21 V choices in the Hangul syllable block.
fn nfc_hangul_decompose(dst:ints,c:int)->ints
  ensures true
  = let s=c-44032,l=nfc_hangul_l(s),r=s-588*l,v=nfc_hangul_v(r),t=r-28*v in
    t==0?ints_concat(dst,ints(4352+l,4449+v)):ints_concat(dst,ints(4352+l,4449+v,4519+t));
fn nfc_decompose(dst:ints,c:int)->ints
  ensures true
  = c>=44032 && c<55204?nfc_hangul_decompose(dst,c):nfc_data_decompose(dst,c);
fn nfc_compose(a:int,b:int)->int
  ensures true
  = a>=4352 && a<4371 && b>=4449 && b<4470?
    44032+(a-4352)*588+(b-4449)*28:
    a>=44032 && a<55204 && b>4519 && b<4547?
    (let s=a-44032,l=nfc_hangul_l(s),r=s-588*l,v=nfc_hangul_v(r) in
      r==28*v?a+b-4519:nfc_data_compose(a*1114112+b)):
    nfc_data_compose(a*1114112+b);

// Header-based immutable scalar states use the same sequence ABI as
// the existing GS frontend, with no extra record grammar dependency.
fn nfc_copy(s:ints,i:int,source:ints,offset:int)->ints
  ensures true
  = ints_concat(s,ints(ints_get(source,i+offset,0)));
fn nfc_drop(s:ints,offset:int)->ints
  ensures true
  = iterate(nfc_copy,ints_len(s)-offset,ints(),s,offset);

// Stable canonical ordering: insert a nonstarter only across marks with a
// strictly greater class. A class-zero starter is never crossed.
// The first word is the moving position in the remaining scalar sequence.
fn nfc_move(s:ints,i:int,kind:int)->ints
  ensures true
  = let p=ints_get(s,0,0),prev=ints_get(s,p-1,0),cur=ints_get(s,p,0) in
    p<=1 || nfc_ccc(prev)<=kind?s:
    ints_set(ints_set(ints_set(s,p,prev),p-1,cur),0,p-1);
fn nfc_insert(s:ints,c:int,i:int)->ints
  ensures true
  = let n=ints_len(s),kind=nfc_ccc(c),out=ints_concat(s,ints(c)) in
    n==0 || kind==0 || nfc_ccc(ints_get(s,n-1,0))<=kind?out:
    nfc_drop(iterate(nfc_move,n,ints_concat(ints(n+1),out),kind),1);
fn nfc_decompose_step(s:ints,c:int,i:int)->ints
  ensures true
  = fold(nfc_insert,nfc_decompose(ints(),c),s);
fn nfc_ordered_nfd(s:ints)->ints
  ensures true
  = fold(nfc_decompose_step,s,ints());

// State header: starter position and last blocking class; the output
// begins at word 2. Successful composition preserves the blocking class.
fn nfc_compose_step(s:ints,c:int,i:int)->ints
  ensures true
  = let starter=ints_get(s,0,-1),last=ints_get(s,1,0),kind=nfc_ccc(c),
      a=ints_get(s,starter,-1),
      replacement=starter>=2 && (last==0 || last<kind)?nfc_compose(a,c):-1 in
    replacement>=0?ints_set(s,starter,replacement):
    ints_set(ints_set(ints_concat(s,ints(c)),0,kind==0?ints_len(s):starter),1,kind);
fn unicode_nfc(s:ints)->ints
  ensures true
  = nfc_drop(fold(nfc_compose_step,nfc_ordered_nfd(s),ints(-1,0)),2);
