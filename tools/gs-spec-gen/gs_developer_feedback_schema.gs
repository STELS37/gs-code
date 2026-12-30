import "std/arena.gs"
// Read-only bounded JSON schema validator for manual GS developer feedback receipts.
// Shape only: never opens a referenced path, verifies a source hash, runs a command,
// submits a receipt, changes Atlas, or proves an observed execution.
/// Resolve a canonical unescaped ASCII field name within its object context.
fn qf_key(ctx:int,b:int,p:int,n:int) -> int =
  ctx==1 ? (
    n==14 && buf_u64(b,p+0)==8529643341743678323 && buf_byte(b,p+8)==101 && buf_byte(b,p+9)==114 && buf_byte(b,p+10)==115 && buf_byte(b,p+11)==105 && buf_byte(b,p+12)==111 && buf_byte(b,p+13)==110 ? 1 :
    n==11 && buf_u64(b,p+0)==7809650151302066800 && buf_byte(b,p+8)==95 && buf_byte(b,p+9)==105 && buf_byte(b,p+10)==100 ? 2 :
    n==12 && buf_u64(b,p+0)==6874019636378171493 && buf_byte(b,p+8)==111 && buf_byte(b,p+9)==110 && buf_byte(b,p+10)==108 && buf_byte(b,p+11)==121 ? 3 :
    n==6 && buf_byte(b,p+0)==115 && buf_byte(b,p+1)==116 && buf_byte(b,p+2)==97 && buf_byte(b,p+3)==116 && buf_byte(b,p+4)==117 && buf_byte(b,p+5)==115 ? 4 :
    n==10 && buf_u64(b,p+0)==7598543892948088179 && buf_byte(b,p+8)==111 && buf_byte(b,p+9)==110 ? 5 :
    n==5 && buf_byte(b,p+0)==115 && buf_byte(b,p+1)==99 && buf_byte(b,p+2)==111 && buf_byte(b,p+3)==112 && buf_byte(b,p+4)==101 ? 6 :
    n==6 && buf_byte(b,p+0)==116 && buf_byte(b,p+1)==97 && buf_byte(b,p+2)==114 && buf_byte(b,p+3)==103 && buf_byte(b,p+4)==101 && buf_byte(b,p+5)==116 ? 7 :
    n==7 && buf_byte(b,p+0)==114 && buf_byte(b,p+1)==117 && buf_byte(b,p+2)==110 && buf_byte(b,p+3)==116 && buf_byte(b,p+4)==105 && buf_byte(b,p+5)==109 && buf_byte(b,p+6)==101 ? 8 :
    n==7 && buf_byte(b,p+0)==112 && buf_byte(b,p+1)==114 && buf_byte(b,p+2)==111 && buf_byte(b,p+3)==98 && buf_byte(b,p+4)==108 && buf_byte(b,p+5)==101 && buf_byte(b,p+6)==109 ? 9 :
    n==10 && buf_u64(b,p+0)==7166744811854128498 && buf_byte(b,p+8)==101 && buf_byte(b,p+9)==114 ? 10 :
    n==8 && buf_u64(b,p+0)==7234316346693023845 ? 11 :
    n==8 && buf_u64(b,p+0)==7234318610140979823 ? 12 :
    n==15 && buf_u64(b,p+0)==7234315298905485936 && buf_byte(b,p+8)==95 && buf_byte(b,p+9)==99 && buf_byte(b,p+10)==104 && buf_byte(b,p+11)==97 && buf_byte(b,p+12)==110 && buf_byte(b,p+13)==103 && buf_byte(b,p+14)==101 ? 13 :
    n==4 && buf_byte(b,p+0)==116 && buf_byte(b,p+1)==101 && buf_byte(b,p+2)==115 && buf_byte(b,p+3)==116 ? 14 :
    n==6 && buf_byte(b,p+0)==105 && buf_byte(b,p+1)==109 && buf_byte(b,p+2)==112 && buf_byte(b,p+3)==97 && buf_byte(b,p+4)==99 && buf_byte(b,p+5)==116 ? 15 :
    n==12 && buf_u64(b,p+0)==8386093285582599524 && buf_byte(b,p+8)==101 && buf_byte(b,p+9)==95 && buf_byte(b,p+10)==111 && buf_byte(b,p+11)==102 ? 16 :
    n==6 && buf_byte(b,p+0)==114 && buf_byte(b,p+1)==101 && buf_byte(b,p+2)==118 && buf_byte(b,p+3)==105 && buf_byte(b,p+4)==101 && buf_byte(b,p+5)==119 ? 17 :
    n==11 && buf_u64(b,p+0)==8386093285581682032 && buf_byte(b,p+8)==105 && buf_byte(b,p+9)==111 && buf_byte(b,p+10)==110 ? 18 :
    0) :
  ctx==2 ? (
    n==6 && buf_byte(b,p+0)==115 && buf_byte(b,p+1)==116 && buf_byte(b,p+2)==97 && buf_byte(b,p+3)==116 && buf_byte(b,p+4)==117 && buf_byte(b,p+5)==115 ? 1 :
    n==10 && buf_u64(b,p+0)==8241437120556066162 && buf_byte(b,p+8)==101 && buf_byte(b,p+9)==102 ? 2 :
    0) :
  ctx==3 ? (
    n==11 && buf_u64(b,p+0)==7885630733924131170 && buf_byte(b,p+8)==109 && buf_byte(b,p+9)==105 && buf_byte(b,p+10)==116 ? 1 :
    n==10 && buf_u64(b,p+0)==8241417320907763571 && buf_byte(b,p+8)==101 && buf_byte(b,p+9)==102 ? 2 :
    n==13 && buf_u64(b,p+0)==8313474914945691507 && buf_byte(b,p+8)==104 && buf_byte(b,p+9)==97 && buf_byte(b,p+10)==50 && buf_byte(b,p+11)==53 && buf_byte(b,p+12)==54 ? 3 :
    n==11 && buf_u64(b,p+0)==7018986872800372083 && buf_byte(b,p+8)==50 && buf_byte(b,p+9)==53 && buf_byte(b,p+10)==54 ? 4 :
    n==21 && buf_u64(b,p+0)==7020372283271246963 && buf_u64(b,p+8)==8313491476120496494 && buf_byte(b,p+16)==104 && buf_byte(b,p+17)==97 && buf_byte(b,p+18)==50 && buf_byte(b,p+19)==53 && buf_byte(b,p+20)==54 ? 5 :
    n==17 && buf_u64(b,p+0)==8746658315437700211 && buf_u64(b,p+8)==7162245558415091060 && buf_byte(b,p+16)==107 ? 6 :
    0) :
  ctx==4 ? (
    n==9 && buf_u64(b,p+0)==7592915475646013812 && buf_byte(b,p+8)==100 ? 1 :
    n==3 && buf_byte(b,p+0)==97 && buf_byte(b,p+1)==98 && buf_byte(b,p+2)==105 ? 2 :
    n==16 && buf_u64(b,p+0)==7234298801751879273 && buf_u64(b,p+8)==7308613719082496607 ? 3 :
    0) :
  ctx==5 ? (
    n==4 && buf_byte(b,p+0)==107 && buf_byte(b,p+1)==105 && buf_byte(b,p+2)==110 && buf_byte(b,p+3)==100 ? 1 :
    n==7 && buf_byte(b,p+0)==104 && buf_byte(b,p+1)==111 && buf_byte(b,p+2)==115 && buf_byte(b,p+3)==116 && buf_byte(b,p+4)==95 && buf_byte(b,p+5)==111 && buf_byte(b,p+6)==115 ? 2 :
    n==9 && buf_u64(b,p+0)==7165897019703390056 && buf_byte(b,p+8)==104 ? 3 :
    n==7 && buf_byte(b,p+0)==118 && buf_byte(b,p+1)==101 && buf_byte(b,p+2)==114 && buf_byte(b,p+3)==115 && buf_byte(b,p+4)==105 && buf_byte(b,p+5)==111 && buf_byte(b,p+6)==110 ? 4 :
    n==11 && buf_u64(b,p+0)==8390322045806929252 && buf_byte(b,p+8)==105 && buf_byte(b,p+9)==111 && buf_byte(b,p+10)==110 ? 5 :
    0) :
  ctx==6 ? (
    n==5 && buf_byte(b,p+0)==116 && buf_byte(b,p+1)==105 && buf_byte(b,p+2)==116 && buf_byte(b,p+3)==108 && buf_byte(b,p+4)==101 ? 1 :
    n==7 && buf_byte(b,p+0)==115 && buf_byte(b,p+1)==117 && buf_byte(b,p+2)==109 && buf_byte(b,p+3)==109 && buf_byte(b,p+4)==97 && buf_byte(b,p+5)==114 && buf_byte(b,p+6)==121 ? 2 :
    0) :
  ctx==7 ? (
    n==4 && buf_byte(b,p+0)==112 && buf_byte(b,p+1)==97 && buf_byte(b,p+2)==116 && buf_byte(b,p+3)==104 ? 1 :
    n==10 && buf_u64(b,p+0)==8026385814515900784 && buf_byte(b,p+8)==112 && buf_byte(b,p+9)==101 ? 2 :
    n==6 && buf_byte(b,p+0)==115 && buf_byte(b,p+1)==104 && buf_byte(b,p+2)==97 && buf_byte(b,p+3)==50 && buf_byte(b,p+4)==53 && buf_byte(b,p+5)==54 ? 3 :
    n==4 && buf_byte(b,p+0)==116 && buf_byte(b,p+1)==111 && buf_byte(b,p+2)==111 && buf_byte(b,p+3)==108 ? 4 :
    n==9 && buf_u64(b,p+0)==8028075772644520047 && buf_byte(b,p+8)==110 ? 5 :
    n==14 && buf_u64(b,p+0)==8243113893085146979 && buf_byte(b,p+8)==95 && buf_byte(b,p+9)==102 && buf_byte(b,p+10)==108 && buf_byte(b,p+11)==97 && buf_byte(b,p+12)==103 && buf_byte(b,p+13)==115 ? 6 :
    n==12 && buf_u64(b,p+0)==7954874742130894180 && buf_byte(b,p+8)==99 && buf_byte(b,p+9)==105 && buf_byte(b,p+10)==101 && buf_byte(b,p+11)==115 ? 7 :
    n==5 && buf_byte(b,p+0)==105 && buf_byte(b,p+1)==110 && buf_byte(b,p+2)==112 && buf_byte(b,p+3)==117 && buf_byte(b,p+4)==116 ? 8 :
    n==12 && buf_u64(b,p+0)==8313482602987020653 && buf_byte(b,p+8)==116 && buf_byte(b,p+9)==101 && buf_byte(b,p+10)==112 && buf_byte(b,p+11)==115 ? 9 :
    0) :
  ctx==8 ? (
    n==5 && buf_byte(b,p+0)==112 && buf_byte(b,p+1)==104 && buf_byte(b,p+2)==97 && buf_byte(b,p+3)==115 && buf_byte(b,p+4)==101 ? 1 :
    n==7 && buf_byte(b,p+0)==111 && buf_byte(b,p+1)==117 && buf_byte(b,p+2)==116 && buf_byte(b,p+3)==99 && buf_byte(b,p+4)==111 && buf_byte(b,p+5)==109 && buf_byte(b,p+6)==101 ? 2 :
    n==9 && buf_u64(b,p+0)==7237112387833788517 && buf_byte(b,p+8)==101 ? 3 :
    n==11 && buf_u64(b,p+0)==8390322045806929252 && buf_byte(b,p+8)==105 && buf_byte(b,p+9)==111 && buf_byte(b,p+10)==110 ? 4 :
    0) :
  ctx==9 ? (
    n==5 && buf_byte(b,p+0)==115 && buf_byte(b,p+1)==116 && buf_byte(b,p+2)==97 && buf_byte(b,p+3)==116 && buf_byte(b,p+4)==101 ? 1 :
    n==5 && buf_byte(b,p+0)==112 && buf_byte(b,p+1)==104 && buf_byte(b,p+2)==97 && buf_byte(b,p+3)==115 && buf_byte(b,p+4)==101 ? 2 :
    n==7 && buf_byte(b,p+0)==111 && buf_byte(b,p+1)==117 && buf_byte(b,p+2)==116 && buf_byte(b,p+3)==99 && buf_byte(b,p+4)==111 && buf_byte(b,p+5)==109 && buf_byte(b,p+6)==101 ? 3 :
    n==9 && buf_u64(b,p+0)==7237112387833788517 && buf_byte(b,p+8)==101 ? 4 :
    n==10 && buf_u64(b,p+0)==8391173050692888932 && buf_byte(b,p+8)==105 && buf_byte(b,p+9)==99 ? 5 :
    n==13 && buf_u64(b,p+0)==8313491484895901039 && buf_byte(b,p+8)==104 && buf_byte(b,p+9)==97 && buf_byte(b,p+10)==50 && buf_byte(b,p+11)==53 && buf_byte(b,p+12)==54 ? 6 :
    n==5 && buf_byte(b,p+0)==110 && buf_byte(b,p+1)==111 && buf_byte(b,p+2)==116 && buf_byte(b,p+3)==101 && buf_byte(b,p+4)==115 ? 7 :
    0) :
  ctx==10 ? (
    n==18 && buf_u64(b,p+0)==6873730456246905968 && buf_u64(b,p+8)==8241439323874026870 && buf_byte(b,p+16)==101 && buf_byte(b,p+17)==102 ? 1 :
    n==8 && buf_u64(b,p+0)==8317145149216812899 ? 2 :
    n==13 && buf_u64(b,p+0)==7091327050118426467 && buf_byte(b,p+8)==105 && buf_byte(b,p+9)==108 && buf_byte(b,p+10)==105 && buf_byte(b,p+11)==116 && buf_byte(b,p+12)==121 ? 3 :
    0) :
  ctx==11 ? (
    n==6 && buf_byte(b,p+0)==109 && buf_byte(b,p+1)==101 && buf_byte(b,p+2)==116 && buf_byte(b,p+3)==114 && buf_byte(b,p+4)==105 && buf_byte(b,p+5)==99 ? 1 :
    n==4 && buf_byte(b,p+0)==117 && buf_byte(b,p+1)==110 && buf_byte(b,p+2)==105 && buf_byte(b,p+3)==116 ? 2 :
    n==8 && buf_u64(b,p+0)==7308895159548338530 ? 3 :
    n==6 && buf_byte(b,p+0)==116 && buf_byte(b,p+1)==97 && buf_byte(b,p+2)==114 && buf_byte(b,p+3)==103 && buf_byte(b,p+4)==101 && buf_byte(b,p+5)==116 ? 4 :
    n==11 && buf_u64(b,p+0)==7882832571554424173 && buf_byte(b,p+8)==101 && buf_byte(b,p+9)==110 && buf_byte(b,p+10)==116 ? 5 :
    0) :
  ctx==12 ? (
    n==8 && buf_u64(b,p+0)==7957695010997232996 ? 1 :
    n==9 && buf_u64(b,p+0)==7809644653626810738 && buf_byte(b,p+8)==101 ? 2 :
    0) :
  ctx==13 ? (
    n==9 && buf_u64(b,p+0)==7160553483302430066 && buf_byte(b,p+8)==105 ? 1 :
    n==16 && buf_u64(b,p+0)==6874027268401554802 && buf_u64(b,p+8)==8386654023577793121 ? 2 :
    0) :
  ctx==14 ? (
    n==4 && buf_byte(b,p+0)==112 && buf_byte(b,p+1)==97 && buf_byte(b,p+2)==116 && buf_byte(b,p+3)==104 ? 1 :
    n==6 && buf_byte(b,p+0)==115 && buf_byte(b,p+1)==104 && buf_byte(b,p+2)==97 && buf_byte(b,p+3)==50 && buf_byte(b,p+4)==53 && buf_byte(b,p+5)==54 ? 2 :
    0) :
  0;

/// Return expected shape type for a context and field index.
fn qf_type(field:int) -> int =
  field==33 ? 15 :
  field==34 ? 4 :
  field==35 ? 6 :
  field==36 ? 7 :
  field==37 ? 102 :
  field==38 ? 103 :
  field==39 ? 104 :
  field==40 ? 105 :
  field==41 ? 106 :
  field==42 ? 107 :
  field==43 ? 108 :
  field==44 ? 109 :
  field==45 ? 1 :
  field==46 ? 110 :
  field==47 ? 111 :
  field==48 ? 10 :
  field==49 ? 112 :
  field==50 ? 113 :
  field==65 ? 7 :
  field==66 ? 8 :
  field==97 ? 2 :
  field==98 ? 5 :
  field==99 ? 3 :
  field==100 ? 3 :
  field==101 ? 3 :
  field==102 ? 7 :
  field==129 ? 7 :
  field==130 ? 1 :
  field==131 ? 1 :
  field==161 ? 7 :
  field==162 ? 8 :
  field==163 ? 8 :
  field==164 ? 8 :
  field==165 ? 1 :
  field==193 ? 1 :
  field==194 ? 1 :
  field==225 ? 5 :
  field==226 ? 7 :
  field==227 ? 3 :
  field==228 ? 5 :
  field==229 ? 1 :
  field==230 ? 201 :
  field==231 ? 203 :
  field==232 ? 1 :
  field==233 ? 202 :
  field==257 ? 7 :
  field==258 ? 1 :
  field==259 ? 12 :
  field==260 ? 1 :
  field==289 ? 7 :
  field==290 ? 16 :
  field==291 ? 8 :
  field==292 ? 12 :
  field==293 ? 8 :
  field==294 ? 9 :
  field==295 ? 1 :
  field==321 ? 1 :
  field==322 ? 202 :
  field==323 ? 202 :
  field==353 ? 1 :
  field==354 ? 1 :
  field==355 ? 14 :
  field==356 ? 13 :
  field==357 ? 1 :
  field==385 ? 7 :
  field==386 ? 1 :
  field==417 ? 7 :
  field==418 ? 7 :
  field==449 ? 5 :
  field==450 ? 3 :
  0;

/// Return the required bit mask of a schema object.
fn qf_required(ctx:int) -> int =
  ctx==1 ? 262143 :
  ctx==2 ? 3 :
  ctx==3 ? 63 :
  ctx==4 ? 7 :
  ctx==5 ? 31 :
  ctx==6 ? 3 :
  ctx==7 ? 511 :
  ctx==8 ? 15 :
  ctx==9 ? 127 :
  ctx==10 ? 7 :
  ctx==11 ? 31 :
  ctx==12 ? 3 :
  ctx==13 ? 3 :
  ctx==14 ? 3 :
  0;

/// Resolve one canonical enum value; zero means unknown.
fn qf_enum(field:int,b:int,p:int,n:int) -> int =
  field==36 ? (
    n==8 && buf_u64(b,p+0)==4919429768087032400 ? 1 :
    n==14 && buf_u64(b,p+0)==6216479671887152462 && buf_byte(b,p+8)==73 && buf_byte(b,p+9)==68 && buf_byte(b,p+10)==69 && buf_byte(b,p+11)==78 && buf_byte(b,p+12)==67 && buf_byte(b,p+13)==69 ? 2 :
    n==8 && buf_u64(b,p+0)==4919434123066885458 ? 3 :
    0) :
  field==65 ? (
    n==13 && buf_u64(b,p+0)==5567105905953361742 && buf_byte(b,p+8)==73 && buf_byte(b,p+9)==84 && buf_byte(b,p+10)==84 && buf_byte(b,p+11)==69 && buf_byte(b,p+12)==68 ? 1 :
    n==20 && buf_u64(b,p+0)==4995710560466261331 && buf_u64(b,p+8)==4995159743829270340 && buf_byte(b,p+16)==86 && buf_byte(b,p+17)==73 && buf_byte(b,p+18)==69 && buf_byte(b,p+19)==87 ? 2 :
    0) :
  field==102 ? (
    n==7 && buf_byte(b,p+0)==78 && buf_byte(b,p+1)==79 && buf_byte(b,p+2)==84 && buf_byte(b,p+3)==95 && buf_byte(b,p+4)==82 && buf_byte(b,p+5)==85 && buf_byte(b,p+6)==78 ? 1 :
    n==8 && buf_u64(b,p+0)==4919418734198801750 ? 2 :
    n==8 && buf_u64(b,p+0)==5207098233617336653 ? 3 :
    0) :
  field==129 ? (
    n==18 && buf_u64(b,p+0)==7794943938178463864 && buf_u64(b,p+8)==7380385135322295913 && buf_byte(b,p+16)==54 && buf_byte(b,p+17)==52 ? 1 :
    n==19 && buf_u64(b,p+0)==3257288252468650337 && buf_u64(b,p+8)==7810699124133489004 && buf_byte(b,p+16)==102 && buf_byte(b,p+17)==54 && buf_byte(b,p+18)==52 ? 2 :
    n==10 && buf_u64(b,p+0)==7866999320547123575 && buf_byte(b,p+8)==118 && buf_byte(b,p+9)==112 ? 3 :
    n==14 && buf_u64(b,p+0)==3275092674338515319 && buf_byte(b,p+8)==120 && buf_byte(b,p+9)==56 && buf_byte(b,p+10)==54 && buf_byte(b,p+11)==95 && buf_byte(b,p+12)==54 && buf_byte(b,p+13)==52 ? 4 :
    n==11 && buf_u64(b,p+0)==8241918766877991277 && buf_byte(b,p+8)==109 && buf_byte(b,p+9)==54 && buf_byte(b,p+10)==52 ? 5 :
    n==13 && buf_u64(b,p+0)==3270855156759293537 && buf_byte(b,p+8)==97 && buf_byte(b,p+9)==114 && buf_byte(b,p+10)==109 && buf_byte(b,p+11)==54 && buf_byte(b,p+12)==52 ? 6 :
    n==9 && buf_u64(b,p+0)==3921916612209504105 && buf_byte(b,p+8)==52 ? 7 :
    0) :
  field==161 ? (
    n==7 && buf_byte(b,p+0)==78 && buf_byte(b,p+1)==79 && buf_byte(b,p+2)==84 && buf_byte(b,p+3)==95 && buf_byte(b,p+4)==82 && buf_byte(b,p+5)==85 && buf_byte(b,p+6)==78 ? 1 :
    n==6 && buf_byte(b,p+0)==78 && buf_byte(b,p+1)==65 && buf_byte(b,p+2)==84 && buf_byte(b,p+3)==73 && buf_byte(b,p+4)==86 && buf_byte(b,p+5)==69 ? 2 :
    n==8 && buf_u64(b,p+0)==4919430807402401093 ? 3 :
    n==2 && buf_byte(b,p+0)==86 && buf_byte(b,p+1)==77 ? 4 :
    n==5 && buf_byte(b,p+0)==79 && buf_byte(b,p+1)==84 && buf_byte(b,p+2)==72 && buf_byte(b,p+3)==69 && buf_byte(b,p+4)==82 ? 5 :
    0) :
  field==226 ? (
    n==15 && buf_u64(b,p+0)==5716274449201775954 && buf_byte(b,p+8)==82 && buf_byte(b,p+9)==89 && buf_byte(b,p+10)==95 && buf_byte(b,p+11)==82 && buf_byte(b,p+12)==79 && buf_byte(b,p+13)==79 && buf_byte(b,p+14)==84 ? 1 :
    n==14 && buf_u64(b,p+0)==6869203607271720274 && buf_byte(b,p+8)==66 && buf_byte(b,p+9)==85 && buf_byte(b,p+10)==78 && buf_byte(b,p+11)==68 && buf_byte(b,p+12)==76 && buf_byte(b,p+13)==69 ? 2 :
    0) :
  field==257 ? (
    n==7 && buf_byte(b,p+0)==99 && buf_byte(b,p+1)==111 && buf_byte(b,p+2)==109 && buf_byte(b,p+3)==112 && buf_byte(b,p+4)==105 && buf_byte(b,p+5)==108 && buf_byte(b,p+6)==101 ? 1 :
    n==4 && buf_byte(b,p+0)==108 && buf_byte(b,p+1)==105 && buf_byte(b,p+2)==110 && buf_byte(b,p+3)==107 ? 2 :
    n==3 && buf_byte(b,p+0)==114 && buf_byte(b,p+1)==117 && buf_byte(b,p+2)==110 ? 3 :
    n==11 && buf_u64(b,p+0)==7882832571554424173 && buf_byte(b,p+8)==101 && buf_byte(b,p+9)==110 && buf_byte(b,p+10)==116 ? 4 :
    0) :
  field==289 ? (
    n==7 && buf_byte(b,p+0)==78 && buf_byte(b,p+1)==79 && buf_byte(b,p+2)==84 && buf_byte(b,p+3)==95 && buf_byte(b,p+4)==82 && buf_byte(b,p+5)==85 && buf_byte(b,p+6)==78 ? 1 :
    n==8 && buf_u64(b,p+0)==4919430880466847058 ? 2 :
    n==24 && buf_u64(b,p+0)==4921947653824335433 && buf_u64(b,p+8)==4995159773844622917 && buf_u64(b,p+16)==4919412201469465168 ? 3 :
    0) :
  field==290 ? (
    n==7 && buf_byte(b,p+0)==99 && buf_byte(b,p+1)==111 && buf_byte(b,p+2)==109 && buf_byte(b,p+3)==112 && buf_byte(b,p+4)==105 && buf_byte(b,p+5)==108 && buf_byte(b,p+6)==101 ? 1 :
    n==4 && buf_byte(b,p+0)==108 && buf_byte(b,p+1)==105 && buf_byte(b,p+2)==110 && buf_byte(b,p+3)==107 ? 2 :
    n==3 && buf_byte(b,p+0)==114 && buf_byte(b,p+1)==117 && buf_byte(b,p+2)==110 ? 3 :
    n==11 && buf_u64(b,p+0)==7882832571554424173 && buf_byte(b,p+8)==101 && buf_byte(b,p+9)==110 && buf_byte(b,p+10)==116 ? 4 :
    0) :
  field==385 ? (
    n==12 && buf_u64(b,p+0)==5284487432854851406 && buf_byte(b,p+8)==69 && buf_byte(b,p+9)==87 && buf_byte(b,p+10)==69 && buf_byte(b,p+11)==68 ? 1 :
    n==16 && buf_u64(b,p+0)==6869206888896087378 && buf_u64(b,p+8)==4990918871462008389 ? 2 :
    n==9 && buf_u64(b,p+0)==6071207754764145988 && buf_byte(b,p+8)==69 ? 3 :
    n==8 && buf_u64(b,p+0)==4919428681275163972 ? 4 :
    n==8 && buf_u64(b,p+0)==4919424244691191108 ? 5 :
    n==20 && buf_u64(b,p+0)==5928219566224068419 && buf_u64(b,p+8)==4706070704981755487 && buf_byte(b,p+16)==68 && buf_byte(b,p+17)==77 && buf_byte(b,p+18)==65 && buf_byte(b,p+19)==80 ? 6 :
    0) :
  field==417 ? (
    n==12 && buf_u64(b,p+0)==4995409320353222478 && buf_byte(b,p+8)==82 && buf_byte(b,p+9)==86 && buf_byte(b,p+10)==69 && buf_byte(b,p+11)==68 ? 1 :
    0) :
  field==418 ? (
    n==12 && buf_u64(b,p+0)==4995409320353222478 && buf_byte(b,p+8)==82 && buf_byte(b,p+9)==86 && buf_byte(b,p+10)==69 && buf_byte(b,p+11)==68 ? 1 :
    0) :
  0;

/// Read one state word.
fn qf_get(s:int,o:int) -> int = buf_u64(s,o);
/// Replace one state word.
effect(mmap) fn qf_put(s:int,o:int,v:int) -> int = let w=buf_set_u64(s,o,v) in s+w*0;
/// Preserve first failure reason (1 syntax,2 field,3 duplicate,4 limit,5 semantics).
effect(mmap) fn qf_bad(s:int,r:int) -> int = qf_get(s,0)!=0 ? s : qf_put(s,0,r);
/// Test a decimal digit.
fn qf_digit(c:int) -> bool = c>=48&&c<=57;
/// Parse one hexadecimal digit.
fn qf_hex(c:int) -> int = c>=48&&c<=57 ? c-48 : c>=65&&c<=70 ? c-55 : c>=97&&c<=102 ? c-87 : -1;
/// Canonical JSON whitespace excludes raw CR (LF receipt convention).
fn qf_ws(c:int) -> bool = c==32||c==9||c==10;
/// Return a punctuation token kind or zero.
fn qf_punct(c:int) -> int = c==123?1:c==125?2:c==91?3:c==93?4:c==58?5:c==44?6:0;
/// Validate one byte of a strict UTF-8 input; pending state carries continuation bounds.
fn qf_utf8_step(st:int,i:int,b:int) -> int =
 st<0 ? st : let c=buf_byte(b,i) in
 st!=0 ? (
  let rem=st&255,lo=(st>>8)&255,hi=(st>>16)&255 in
  c<lo||c>hi ? -1 : rem==1 ? 0 : rem-1+128*256+191*65536
 ) : c<128 ? 0 :
 c>=194&&c<=223 ? 1+128*256+191*65536 :
 c==224 ? 2+160*256+191*65536 :
 c==237 ? 2+128*256+159*65536 :
 c>=225&&c<=239 ? 2+128*256+191*65536 :
 c==240 ? 3+144*256+191*65536 :
 c==244 ? 3+128*256+143*65536 :
 c>=241&&c<=243 ? 3+128*256+191*65536 : -1;
/// Exact lowercase hash syntax.
fn qf_hex_step(ok:int,i:int,b:int) -> int =
 let c=buf_byte(b,i) in ok==1&&(qf_digit(c)||(c>=97&&c<=102))?1:0;
/// Validate a canonical lowercase hexadecimal string of the required width.
fn qf_hash(b:int,p:int,n:int,w:int) -> int = n==w?iterate(qf_hex_step,n,1,b+p):0;
/// Nonempty canonical identifier segments.
fn qf_id_step(st:int,i:int,b:int) -> int =
 let c=buf_byte(b,i) in st==0?0:(c>=65&&c<=90)||qf_digit(c)?1:c==45&&st==1?2:0;
/// Validate a nonempty GS identifier with bounded canonical segments.
fn qf_id(b:int,p:int,n:int) -> int =
 n>=4&&n<=128&&buf_byte(b,p)==71&&buf_byte(b,p+1)==83&&buf_byte(b,p+2)==45&&iterate(qf_id_step,n-3,2,b+p+3)==1?1:0;
/// Nonblank raw text; lexical escapes are validated separately.
fn qf_text_step(ok:int,i:int,b:int) -> int = ok==1||buf_byte(b,i)>32?1:0;
/// Return whether a raw text field contains a nonblank character.
fn qf_text(b:int,p:int,n:int) -> int = n>0?iterate(qf_text_step,n,0,b+p):0;
/// Relative path syntax; do not resolve or read a path named by a receipt.
fn qf_path_step(ok:int,i:int,b:int,n:int) -> int =
 ok==0?0:let c=buf_byte(b,i) in
 c==92 || c==58 || (c==46&&i+1<n&&buf_byte(b,i+1)==46&&(i==0||buf_byte(b,i-1)==47)&&(i+2==n||buf_byte(b,i+2)==47)) ? 0 : 1;
/// Check relative path syntax without resolving or reading the named path.
fn qf_path(b:int,p:int,n:int) -> int =
 qf_text(b,p,n)==1&&buf_byte(b,p)!=47&&iterate(qf_path_step,n,1,b+p,n)==1?1:0;
/// JSON number grammar (integer, fraction, exponent); no numeric evaluation.
fn qf_num_step(st:int,i:int,b:int) -> int =
 let c=buf_byte(b,i) in
 st<0?st:
 st==0? (c==45?1:c==48?2:c>=49&&c<=57?3:-1):
 st==1? (c==48?2:c>=49&&c<=57?3:-1):
 st==2? (c==46?4:c==101||c==69?6:-1):
 st==3? (qf_digit(c)?3:c==46?4:c==101||c==69?6:-1):
 st==4? (qf_digit(c)?5:-1):
 st==5? (qf_digit(c)?5:c==101||c==69?6:-1):
 st==6? (c==43||c==45?7:qf_digit(c)?8:-1):
 st==7? (qf_digit(c)?8:-1):
 st==8? (qf_digit(c)?8:-1) : -1;
/// Classify a complete JSON number token as integer or fractional.
fn qf_num(b:int,p:int,n:int) -> int =
 n<=0?0:let r=iterate(qf_num_step,n,0,b+p) in
 r==2||r==3?1:r==5||r==8?2:0;
/// Token kinds: object begin/end=1/2, array begin/end=3/4, colon=5, comma=6,
/// string=7 (raw interior), number=8, true=9, false=10, null=11.
fn qf_atom_kind(b:int,p:int,n:int) -> int =
 n==4&&buf_byte(b,p)==116&&buf_byte(b,p+1)==114&&buf_byte(b,p+2)==117&&buf_byte(b,p+3)==101?9:
 n==5&&buf_byte(b,p)==102&&buf_byte(b,p+1)==97&&buf_byte(b,p+2)==108&&buf_byte(b,p+3)==115&&buf_byte(b,p+4)==101?10:
 n==4&&buf_byte(b,p)==110&&buf_byte(b,p+1)==117&&buf_byte(b,p+2)==108&&buf_byte(b,p+3)==108?11:
 qf_num(b,p,n)>0?8:0;
/// Scalar shape checks. Structured identifiers, hashes, enums, paths use raw canonical form.
fn qf_scalar(field:int,ty:int,k:int,b:int,p:int,n:int) -> int =
 ty==1 ? (k==7?qf_text(b,p,n):0) :
 ty==2||ty==3 ? (k==7?qf_hash(b,p,n,ty==2?40:64):0) :
 ty==4 ? (k==7?qf_id(b,p,n):0) :
 ty==5 ? (k==7?qf_path(b,p,n):0) :
 ty==6 ? (k==9?1:k==10?2:0) :
 ty==7 ? (k==7?qf_enum(field,b,p,n):0) :
 ty==8 ? (k==11?1:k==7?qf_text(b,p,n):0) :
 ty==9 ? (k==11?1:k==7?qf_hash(b,p,n,64):0) :
 ty==10 ? (k==11?1:k==7?qf_id(b,p,n):0) :
 ty==11||ty==12 ? (ty==12&&k==11?1:k==8&&n<=20&&qf_num(b,p,n)==1?1:0) :
 ty==13||ty==14 ? (ty==14&&k==11||k==8?1:k==7?qf_text(b,p,n):0) :
 ty==15 ? (k==8&&n==1&&buf_byte(b,p)==49?1:0) :
 ty==16 ? (k==11?1:k==7?qf_enum(field,b,p,n):0) : 0;
// State: error0, fd8, byte count16, io state24, lex mode32, start40,
// unicode count48/value56/low flag64, depth72, root complete80.
// Frames @256: ctx, phase, seen mask, pending field, element count (40 B each).
// Value metadata @4096: field id*16 => token kind and enum code.
/// Return the address of the current parser stack frame.
fn qf_frame(s:int) -> int = s+256+(qf_get(s,72)-1)*40;
/// Read the recorded token kind for a validated receipt field.
fn qf_kind(s:int,f:int) -> int = qf_get(s,4096+f*16);
/// Read the recorded enumeration or validation code for a receipt field.
fn qf_code(s:int,f:int) -> int = qf_get(s,4104+f*16);
/// Push a bounded parser frame for an object or array context.
effect(mmap) fn qf_push(s:int,ctx:int) -> int =
 let depth=qf_get(s,72) in depth>=8?qf_bad(s,4):
 let fr=s+256+depth*40 in let w=buf_set_u64(fr,0,ctx)+buf_set_u64(fr,8,0)+buf_set_u64(fr,16,0)+buf_set_u64(fr,24,0)+buf_set_u64(fr,32,0)+buf_set_u64(s,72,depth+1) in s+w*0;
/// Close the current frame and mark root completion when appropriate.
effect(mmap) fn qf_pop(s:int) -> int =
 let depth=qf_get(s,72) in let w=buf_set_u64(s,72,depth-1)+buf_set_u64(s,80,depth==1?1:0) in s+w*0;
/// Record a field token and its validation code before advancing.
effect(mmap) fn qf_save(s:int,fr:int,field:int,k:int,code:int) -> int =
 let w=buf_set_u64(fr,8,4)+buf_set_u64(s,4096+field*16,k)+buf_set_u64(s,4104+field*16,code) in s+w*0;
/// Validate a complete object token and its required fields before closing.
effect(mmap) fn qf_obj_close(s:int,fr:int,ctx:int) -> int =
 qf_get(fr,16)!=qf_required(ctx)?qf_bad(s,2):qf_pop(s);
/// Recognize a field, reject unknown/duplicate names, and expect a colon.
effect(mmap) fn qf_obj_key(s:int,fr:int,ctx:int,b:int,p:int,n:int) -> int =
 let idx=qf_key(ctx,b,p,n) in idx==0?qf_bad(s,2):
 let bit=1<<(idx-1),seen=qf_get(fr,16) in (seen&bit)!=0?qf_bad(s,3):
 let w=buf_set_u64(fr,16,seen|bit)+buf_set_u64(fr,24,ctx*32+idx)+buf_set_u64(fr,8,2) in s+w*0;
/// Validate a field value or enter its required nested object/array.
effect(mmap) fn qf_obj_val(s:int,fr:int,k:int,b:int,p:int,n:int) -> int =
 let field=qf_get(fr,24),ty=qf_type(field) in
 ty>=101&&ty<=114 ? (k!=1?qf_bad(s,2):qf_push(qf_save(s,fr,field,k,1),ty-100)) :
 ty>=201&&ty<=203 ? (k!=3?qf_bad(s,2):qf_push(qf_save(s,fr,field,k,1),ty)) :
 let code=qf_scalar(field,ty,k,b,p,n) in code==0?qf_bad(s,2):qf_save(s,fr,field,k,code);
/// Parse one object token; phase 0 first key,1 next key,2 colon,3 value,4 comma/end.
effect(mmap) fn qf_object(s:int,fr:int,k:int,b:int,p:int,n:int) -> int =
 let ctx=qf_get(fr,0),phase=qf_get(fr,8) in
 phase==0||phase==1 ? (phase==0&&k==2?qf_obj_close(s,fr,ctx):k!=7?qf_bad(s,1):qf_obj_key(s,fr,ctx,b,p,n)) :
 phase==2 ? (k==5?qf_put(fr,8,3)+s-fr:qf_bad(s,1)) :
 phase==3 ? qf_obj_val(s,fr,k,b,p,n) :
 phase==4 ? (k==2?qf_obj_close(s,fr,ctx):k==6?qf_put(fr,8,1)+s-fr:qf_bad(s,1)) : qf_bad(s,1);
/// Close an array only when its required element count is present.
effect(mmap) fn qf_arr_close(s:int,fr:int,ctx:int) -> int =
 ctx==202&&qf_get(fr,32)==0?qf_bad(s,2):qf_pop(s);
/// Validate a single array element or open its required object frame.
effect(mmap) fn qf_arr_value(s:int,fr:int,k:int,b:int,p:int,n:int) -> int =
 let ctx=qf_get(fr,0) in (ctx==203?k!=1:k!=7||qf_text(b,p,n)!=1)?qf_bad(s,2):
 let w=buf_set_u64(fr,8,4)+buf_set_u64(fr,32,qf_get(fr,32)+1) in
 ctx==203?qf_push(s+w*0,14):s+w*0;
/// Advance the array grammar through value and delimiter phases.
effect(mmap) fn qf_array(s:int,fr:int,k:int,b:int,p:int,n:int) -> int =
 let ctx=qf_get(fr,0),phase=qf_get(fr,8) in
 phase==0||phase==1 ? (phase==0&&k==4?qf_arr_close(s,fr,ctx):qf_arr_value(s,fr,k,b,p,n)) :
 phase==4 ? (k==4?qf_arr_close(s,fr,ctx):k==6?qf_put(fr,8,1)+s-fr:qf_bad(s,1)) : qf_bad(s,1);
/// Send a lexer token to schema grammar state.
effect(mmap) fn qf_emit(s:int,b:int,k:int,p:int,n:int) -> int =
 qf_get(s,0)!=0?s:
 qf_get(s,72)==0 ? (qf_get(s,80)==0&&k==1?qf_push(s,1):qf_bad(s,1)):
 let fr=qf_frame(s),ctx=qf_get(fr,0) in
 ctx>=201?qf_array(s,fr,k,b,p,n):qf_object(s,fr,k,b,p,n);
/// With no active token, process a delimiter or begin a string/atom.
effect(mmap) fn qf_lex_struct(s:int,b:int,i:int,c:int) -> int =
 qf_ws(c)?s:c==34?
 (let w=buf_set_u64(s,32,1)+buf_set_u64(s,40,i) in s+w*0):
 let k=qf_punct(c) in k!=0?qf_emit(s,b,k,i,1):
 (let w=buf_set_u64(s,32,6)+buf_set_u64(s,40,i) in s+w*0);
/// Emit a completed literal/number atom.
effect(mmap) fn qf_finish_atom(s:int,b:int,i:int) -> int =
 let p=qf_get(s,40),n=i-p,k=qf_atom_kind(b,p,n) in
 k==0?qf_bad(s,1):qf_emit(qf_put(s,32,0),b,k,p,n);
/// Start a Unicode escape, optionally requiring a low surrogate.
effect(mmap) fn qf_ustart(s:int,low:int) -> int =
 let w=buf_set_u64(s,32,3)+buf_set_u64(s,48,0)+buf_set_u64(s,56,0)+buf_set_u64(s,64,low) in s+w*0;
/// Validate a completed Unicode escape and any required surrogate pair.
effect(mmap) fn qf_uend(s:int,v:int) -> int =
 qf_get(s,64)==1 ? (v>=56320&&v<=57343?qf_put(s,32,1):qf_bad(s,1)) :
 v>=55296&&v<=56319?qf_put(s,32,4):v>=56320&&v<=57343?qf_bad(s,1):qf_put(s,32,1);
/// Accumulate one hexadecimal Unicode escape digit.
effect(mmap) fn qf_uchar(s:int,c:int) -> int =
 let h=qf_hex(c) in h<0?qf_bad(s,1):
 let n=qf_get(s,48)+1,v=qf_get(s,56)*16+h in
 n==4?qf_uend(s,v):(let w=buf_set_u64(s,48,n)+buf_set_u64(s,56,v) in s+w*0);
/// Lex one byte, respecting JSON escapes and paired Unicode surrogates.
effect(mmap) fn qf_scan(s:int,i:int,b:int) -> int =
 qf_get(s,0)!=0?s:
 let c=buf_byte(b,i),mode=qf_get(s,32) in
 mode==0?qf_lex_struct(s,b,i,c):
 mode==6 ? (qf_ws(c)||qf_punct(c)!=0||c==34 ? qf_lex_struct(qf_finish_atom(s,b,i),b,i,c) : s) :
 mode==1 ? (c==34?qf_emit(qf_put(s,32,0),b,7,qf_get(s,40)+1,i-qf_get(s,40)-1):c==92?qf_put(s,32,2):c<32?qf_bad(s,1):s) :
 mode==2 ? (c==117?qf_ustart(s,0):c==34||c==92||c==47||c==98||c==102||c==110||c==114||c==116?qf_put(s,32,1):qf_bad(s,1)) :
 mode==3 ? qf_uchar(s,c) :
 mode==4 ? (c==92?qf_put(s,32,5):qf_bad(s,1)) :
 mode==5 ? (c==117?qf_ustart(s,1):qf_bad(s,1)) : qf_bad(s,1);
/// Cross-field observation, submission, review and example-only consistency.
effect(mmap) fn qf_semantics(s:int) -> int =
 let status=qf_code(s,36),dec=qf_code(s,385),submit=qf_code(s,65),runtime=qf_code(s,161),obs=qf_code(s,289) in
 !(status==1&&dec==1 || status==2&&dec==2 || status==3&&dec>=3&&dec<=6) ? qf_bad(s,5) :
 submit==1&&qf_kind(s,66)!=11 ? qf_bad(s,5) :
 runtime==1&&(qf_kind(s,162)!=11||qf_kind(s,163)!=11||qf_kind(s,164)!=11) ? qf_bad(s,5) :
 obs==1&&(runtime!=1||qf_kind(s,290)!=11||qf_kind(s,291)!=11||qf_kind(s,292)!=11||qf_kind(s,293)!=11||qf_kind(s,294)!=11) ? qf_bad(s,5) :
 obs!=1&&(qf_kind(s,290)==11||qf_kind(s,291)==11) ? qf_bad(s,5) :
 // A reported run cannot simultaneously claim that its actual runtime was not run.
 obs!=1&&qf_code(s,290)==3&&runtime==1 ? qf_bad(s,5) :
 qf_code(s,35)==1&&(status!=1||submit!=1||obs!=1||qf_code(s,102)!=1||qf_kind(s,355)!=11) ? qf_bad(s,5) : s;
/// Read fixed bounded chunks; EOF is required, not just a full buffer.
effect(read,mmap) fn qf_read_step(s:int,i:int,b:int) -> int =
 qf_get(s,24)!=0?s:
 let pos=qf_get(s,16),rem=65537-pos in rem<=0?qf_put(s,24,2):
 let want=rem>4096?4096:rem in
 let got=sys_read(qf_get(s,8),b+pos,want) in
 got<0||got>want?qf_put(s,24,2):got==0?qf_put(s,24,1):qf_put(s,16,pos+got);
/// Finish the lexer, grammar and cross-field checks.
effect(mmap) fn qf_finish(s:int,b:int,n:int) -> int =
 qf_get(s,0)!=0?s:
 let mode=qf_get(s,32) in
 let a=mode==6?qf_finish_atom(s,b,n):mode==0?s:qf_bad(s,1) in
 qf_get(a,0)!=0?a:qf_get(a,72)!=0||qf_get(a,80)!=1?qf_bad(a,1):qf_semantics(a);
/// Report only shape and never claim execution, submission or approval.
effect(write) fn qf_report(r:int) -> int =
 r==0 ? (let w=sys_write(1,"GS_DEV_FEEDBACK_SCHEMA=PASS format_only=1\n",42) in w*0) :
 let w=r==1?sys_write(2,"GS_DEV_FEEDBACK_SCHEMA=FAIL reason=json\n",40):
 r==2?sys_write(2,"GS_DEV_FEEDBACK_SCHEMA=FAIL reason=field\n",41):
 r==3?sys_write(2,"GS_DEV_FEEDBACK_SCHEMA=FAIL reason=duplicate_key\n",49):
 r==4?sys_write(2,"GS_DEV_FEEDBACK_SCHEMA=FAIL reason=limit\n",41):
 r==5?sys_write(2,"GS_DEV_FEEDBACK_SCHEMA=FAIL reason=consistency\n",47):
 sys_write(2,"GS_DEV_FEEDBACK_SCHEMA=FAIL reason=io_or_usage\n",47) in
 (r==6?2:1)+w*0;
/// Single local JSON receipt path; no other path is read or resolved.
effect(openat,read,close,mmap,write,exit_group) fn main(x:int) -> int =
 cli_argc()!=2?sys_exit(qf_report(6)):
 let fd=sys_openat(0-100,cli_argv_ptr(1),655360,0) in fd<0?sys_exit(qf_report(6)):
 let s=sys_mmap_rw(32768),b=sys_mmap_rw(69632) in
 s<=0||b<=0?(let c=sys_close(fd) in sys_exit(qf_report(6)+c*0)):
 let r=iterate(qf_read_step,128,qf_put(s,8,fd),b) in
 let c=sys_close(fd) in let n=qf_get(r,16+c*0) in
 n>65536?sys_exit(qf_report(4)):qf_get(r,24)!=1?sys_exit(qf_report(6)):
 iterate(qf_utf8_step,n,0,b)!=0?sys_exit(qf_report(1)):
 let z=iterate(qf_scan,n,r,b) in let done=qf_finish(z,b,n) in
 sys_exit(qf_report(qf_get(done,0)));
