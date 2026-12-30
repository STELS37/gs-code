import "std/slice.gs"

// Read-only preflight receipt for all 16 historical verify-all obligations.
// Coverage metadata is not test-execution evidence. No command is evaluated.
// The aggregate release seal and all-trees master gate are separate post-verify-all obligations; this plan never asserts their completion.
// --plan returns a valid inventory receipt, never release success; default fails
// until a separately verified complete execution contract is implemented.
/// Constant byte matcher; no allocation for manifest token literals.
effect(mmap) fn qap_const_step(ok:int,i:int,p:int,lo:int,hi:int)->int =
  let c=i<8?((lo>>(8*i))&255):((hi>>(8*(i-8)))&255) in
  ok==1&&buf_byte(p,i)==c?1:0;
/// Compare a bounded NUL-terminated token with a packed constant.
effect(mmap) fn qap_eq_const(p:int,lo:int,hi:int,n:int)->int =
  p<=0||n<1||n>16 ? 0 : iterate(qap_const_step,n,1,p,lo,hi)==1&&buf_byte(p,n)==0?1:0;
/// Materialize one short constant in a private writable mapped page.
effect(mmap) fn qap_literal(a:int,b:int,c:int,d:int,e:int)->int =
  let p=sys_mmap_rw(4096) in
  p<=0 ? 0 : p+((buf_set_u64(p,0,a)+buf_set_u64(p,8,b)+buf_set_u64(p,16,c)+buf_set_u64(p,24,d)+buf_set_u64(p,32,e))&0);
/// Compare byte at a known offset in bounded strings.
effect(mmap) fn qap_eq_step(ok:int,i:int,a:int,b:int)->int =
  ok==1 && buf_byte(a,i)==buf_byte(b,i) ? 1 : 0;
/// Equality requires exact byte lengths.
effect(mmap) fn qap_eqn(a:int,n:int,b:int,m:int)->int =
  a>0 && b>0 && n==m && n>0 ? iterate(qap_eq_step,n,1,a,b) : 0;
/// Compare NUL terminated manifest tokens.
effect(mmap) fn qap_eq(a:int,b:int)->int =
  a>0 && b>0 ? qap_eqn(a,bslice_cstr_len(a,4096),b,bslice_cstr_len(b,4096)) : 0;
/// Return one metadata row's address (a count followed by 32 field pointers).
fn qap_row(t:int,r:int)->int = t+64+r*264;
/// Return a manifest field pointer, or zero for an absent field.
effect(mmap) fn qap_field(t:int,r:int,c:int)->int =
  c>=0 && c<buf_u64(qap_row(t,r),0) ? buf_u64(qap_row(t,r),8+c*8) : 0;
/// Read one bounded chunk, preserving read errors rather than treating them as EOF.
effect(read,mmap) fn qap_read_step(n:int,i:int,fd:int,b:int)->int =
  n<0 ? n : buf_u64(b,2097152)!=0 ? n :
  let got=sys_read(fd,b+n,2097152-n) in
  got<0 ? 0-1 : got==0 ? n+(buf_set_u64(b,2097152,1)&0) :
  n+got>=2097152 ? 0-1 : n+got;
/// Read a local regular input candidate without following its leaf symlink.
effect(openat,read,close,mmap) fn qap_read(path:int,b:int)->int =
  let fd=sys_openat(0-100,path,655360,0) in
  fd<0 ? 0-1 :
  let n=iterate(qap_read_step,512,0,fd,b) in
  let closed=sys_close(fd) in
  n>0 && buf_u64(b,2097152)==1 ? n+(closed&0) : 0-1;
/// Turn tab and LF delimiters into NUL and record exact row and field bounds.
effect(mmap) fn qap_parse_step(t:int,i:int,b:int)->int =
  buf_u64(t,24)!=0 ? t :
  let row=buf_u64(t,0) in let col=buf_u64(t,8) in let begin=buf_u64(t,16) in
  let c=buf_byte(b,i) in
  c==0 || c==13 ? t+(buf_set_u64(t,24,1)&0) :
  c!=9 && c!=10 ? t :
  row>=1024 || col>=32 || i==begin ? t+(buf_set_u64(t,24,1)&0) :
  let r=qap_row(t,row) in
  let w=buf_set_u64(r,8+col*8,b+begin)+buf_set_byte(b,i,0)+buf_set_u64(t,16,i+1) in
  let up=c==10 ? buf_set_u64(r,0,col+1)+buf_set_u64(t,0,row+1)+buf_set_u64(t,8,0) :
    buf_set_u64(t,8,col+1) in t+((w+up)&0);
/// Load a bounded TSV table and reject partial final records.
effect(openat,read,close,mmap) fn qap_table(path:int,t:int,b:int)->int =
  let n=qap_read(path,b) in n<=0 || buf_byte(b,n-1)!=10 ? 0 :
  let done=iterate(qap_parse_step,n,t,b) in
  buf_u64(done,24)==0 && buf_u64(done,0)>1 && buf_u64(done,16)==n ? 1 : 0;
/// Look up exact ID and reject duplicates by returning a negative value.
effect(mmap) fn qap_find_step(found:int,i:int,t:int,key:int)->int =
  i==0||qap_eq(qap_field(t,i,0),key)!=1 ? found : found==0 ? i : 0-1;
/// Resolve one manifest ID.
effect(mmap) fn qap_find(t:int,key:int)->int =
  iterate(qap_find_step,buf_u64(t,0),0,t,key);
/// Validate all canonical catalog rows and key uniqueness.
effect(mmap) fn qap_check_row(ok:int,i:int,t:int)->int =
  ok!=1||i==0 ? ok :
  buf_u64(qap_row(t,i),0)==8 && qap_find(t,qap_field(t,i,0))==i &&
  (qap_eq_const(qap_field(t,i,3),111559249781601,0,6)==1||qap_eq_const(qap_field(t,i,3),474147549799,0,5)==1) ? 1 : 0;
/// Match a packed chunk without requiring a NUL at internal boundaries.
effect(mmap) fn qap_chunk(p:int,a:int,b:int,n:int)->int=
  n>0&&n<=16?iterate(qap_const_step,n,1,p,a,b):0;
/// Require immutable historical commit and script digest and exact manifest header.
effect(mmap) fn qap_header(t:int)->int=
  buf_u64(t,0)==18&&buf_u64(qap_row(t,0),0)==3&&buf_u64(qap_row(t,1),0)==7&&
  (bslice_cstr_len(qap_field(t,0,0),4096)==14&&qap_chunk(qap_field(t,0,0)+0,6879639175782820899,127996156276579,14)==1)&&
  (bslice_cstr_len(qap_field(t,0,1),4096)==40&&qap_chunk(qap_field(t,0,1)+0,3474073221301613620,7005122047498334770,16)==1&&qap_chunk(qap_field(t,0,1)+16,3617060525179091298,3978428224374007142,16)==1&&qap_chunk(qap_field(t,0,1)+32,3847539976496757089,0,8)==1)&&
  (bslice_cstr_len(qap_field(t,0,2),4096)==64&&qap_chunk(qap_field(t,0,2)+0,7077187123500508725,7148954674004047411,16)==1&&qap_chunk(qap_field(t,0,2)+16,3846463546814706790,3702299979489098034,16)==1&&qap_chunk(qap_field(t,0,2)+32,3558184993994848307,7377512132576948537,16)==1&&qap_chunk(qap_field(t,0,2)+48,3486738723288724025,7221577193663849061,16)==1)&&
  (bslice_cstr_len(qap_field(t,1,0),4096)==8&&qap_chunk(qap_field(t,1,0)+0,7809644627772993315,0,8)==1)&&(bslice_cstr_len(qap_field(t,1,1),4096)==10&&qap_chunk(qap_field(t,1,1)+0,7598805568059105903,28271,10)==1)&&(bslice_cstr_len(qap_field(t,1,2),4096)==13&&qap_chunk(qap_field(t,1,2)+0,8241439310854186348,435677651813,13)==1)&&(bslice_cstr_len(qap_field(t,1,3),4096)==21&&qap_chunk(qap_field(t,1,3)+0,7163382505330141544,8098988783382260833,16)==1&&qap_chunk(qap_field(t,1,3)+16,435459875188,0,5)==1)&&(bslice_cstr_len(qap_field(t,1,4),4096)==8&&qap_chunk(qap_field(t,1,4)+0,7306916064388345699,0,8)==1)&&(bslice_cstr_len(qap_field(t,1,5),4096)==11&&qap_chunk(qap_field(t,1,5)+0,6874585867486519651,7562345,11)==1)&&(bslice_cstr_len(qap_field(t,1,6),4096)==15&&qap_chunk(qap_field(t,1,6)+0,7305804402280461925,15258139241247583,15)==1) ?1:0;
/// Validate exact historical order and normalized recipe/acceptance texts.
effect(mmap) fn qap_legacy(t:int,r:int)->int=
  let o=qap_field(t,r,0) in let id=qap_field(t,r,1) in
  let recipe=qap_field(t,r,2) in let want=qap_field(t,r,3) in
  r==2?((bslice_cstr_len(o,4096)==1&&qap_chunk(o+0,49,0,1)==1)&&(bslice_cstr_len(id,4096)==9&&qap_chunk(id+0,7021802808247545698,112,9)==1)&&(bslice_cstr_len(recipe,4096)==20&&qap_chunk(recipe+0,3419204568258601843,8319396935838495591,16)==1&&qap_chunk(recipe+16,1885434484,0,4)==1)&&(bslice_cstr_len(want,4096)==50&&qap_chunk(want+0,7594793235007746387,7956012744315266424,16)==1&&qap_chunk(want+16,7953673829710372980,7306858877200638052,16)==1&&qap_chunk(want+32,7957695015158965614,8247343761545191968,16)==1&&qap_chunk(want+48,28769,0,2)==1)?1:0):
  r==3?((bslice_cstr_len(o,4096)==1&&qap_chunk(o+0,50,0,1)==1)&&(bslice_cstr_len(id,4096)==4&&qap_chunk(id+0,1953719668,0,4)==1)&&(bslice_cstr_len(recipe,4096)==15&&qap_chunk(recipe+0,3419204568258601843,32777976875610983,15)==1)&&(bslice_cstr_len(want,4096)==39&&qap_chunk(want+0,7809644627822735951,2334402177157656096,16)==1&&qap_chunk(want+16,2334392281553859954,3616707595872073075,16)==1&&qap_chunk(want+32,13571487595180087,0,7)==1)?1:0):
  r==4?((bslice_cstr_len(o,4096)==1&&qap_chunk(o+0,51,0,1)==1)&&(bslice_cstr_len(id,4096)==9&&qap_chunk(id+0,8386654075301556067,115,9)==1)&&(bslice_cstr_len(recipe,4096)==20&&qap_chunk(recipe+0,3419204568258601843,8247338242305717095,16)==1&&qap_chunk(recipe+16,1937007457,0,4)==1)&&(bslice_cstr_len(want,4096)==46&&qap_chunk(want+0,7310579611546251075,8243128972681245728,16)==1&&qap_chunk(want+16,8223682193905167727,7142820529604685429,16)==1&&qap_chunk(want+32,8319383681843359343,52987803218208,14)==1)?1:0):
  r==5?((bslice_cstr_len(o,4096)==1&&qap_chunk(o+0,52,0,1)==1)&&(bslice_cstr_len(id,4096)==5&&qap_chunk(id+0,448344778082,0,5)==1)&&(bslice_cstr_len(recipe,4096)==16&&qap_chunk(recipe+0,3419204568258601843,7521977184355906407,16)==1)&&(bslice_cstr_len(want,4096)==42&&qap_chunk(want+0,7310579611546251075,7598258067270625312,16)==1&&qap_chunk(want+16,7598805596899139939,7521977184355902838,16)==1&&qap_chunk(want+32,7599106529336385901,25972,10)==1)?1:0):
  r==6?((bslice_cstr_len(o,4096)==1&&qap_chunk(o+0,53,0,1)==1)&&(bslice_cstr_len(id,4096)==4&&qap_chunk(id+0,1936748641,0,4)==1)&&(bslice_cstr_len(recipe,4096)==15&&qap_chunk(recipe+0,3419204568258601843,32493250289890151,15)==1)&&(bslice_cstr_len(want,4096)==45&&qap_chunk(want+0,7163382505330141512,6998726215232154721,16)==1&&qap_chunk(want+16,7598805550879240304,7598819921985826415,16)==1&&qap_chunk(want+32,7738140083766715757,232720310387,13)==1)?1:0):
  r==7?((bslice_cstr_len(o,4096)==1&&qap_chunk(o+0,54,0,1)==1)&&(bslice_cstr_len(id,4096)==18&&qap_chunk(id+0,8299423169076422006,8245933057956996212,16)==1&&qap_chunk(id+16,29556,0,2)==1)&&(bslice_cstr_len(recipe,4096)==29&&qap_chunk(recipe+0,3419204568258601843,8299423169076422006,16)==1&&qap_chunk(recipe+16,8245933057956996212,448609022836,13)==1)&&(bslice_cstr_len(want,4096)==61&&qap_chunk(want+0,8316292675383620934,2336349386297208692,16)==1&&qap_chunk(want+16,8227360129120497001,2334111870319160437,16)==1&&qap_chunk(want+32,7578825264434802541,8751735915969606766,16)==1&&qap_chunk(want+48,7163369285386335776,474315584609,13)==1)?1:0):
  r==8?((bslice_cstr_len(o,4096)==1&&qap_chunk(o+0,55,0,1)==1)&&(bslice_cstr_len(id,4096)==6&&qap_chunk(id+0,125823019609956,0,6)==1)&&(bslice_cstr_len(recipe,4096)==17&&qap_chunk(recipe+0,3419204568258601843,8031153365580804967,16)==1&&qap_chunk(recipe+16,114,0,1)==1)&&(bslice_cstr_len(want,4096)==43&&qap_chunk(want+0,7163382505330141512,3275365353451973729,16)==1&&qap_chunk(want+16,8099004988361305965,2340027304415687535,16)==1&&qap_chunk(want+32,8391173050692888932,7562089,11)==1)?1:0):
  r==9?((bslice_cstr_len(o,4096)==1&&qap_chunk(o+0,56,0,1)==1)&&(bslice_cstr_len(id,4096)==19&&qap_chunk(id+0,7306085893513966707,7955735621298171256,16)==1&&qap_chunk(id+16,7566181,0,3)==1)&&(bslice_cstr_len(recipe,4096)==47&&qap_chunk(recipe+0,3419204568258601843,3419189986777527664,16)==1&&qap_chunk(recipe+16,7738140083770848103,7882833576326361951,16)==1&&qap_chunk(recipe+32,7955995097302330977,28829629451625828,15)==1)&&(bslice_cstr_len(want,4096)==24&&qap_chunk(want+0,7163384699739268435,7359014167995377952,16)==1&&qap_chunk(want+16,8319104461556639090,0,8)==1)?1:0):
  r==10?((bslice_cstr_len(o,4096)==1&&qap_chunk(o+0,57,0,1)==1)&&(bslice_cstr_len(id,4096)==9&&qap_chunk(id+0,8458997481041327219,112,9)==1)&&(bslice_cstr_len(recipe,4096)==28&&qap_chunk(recipe+0,3419204568258601843,3275074798953391476,16)==1&&qap_chunk(recipe+16,8458997481041327219,1752378992,12)==1)&&(bslice_cstr_len(want,4096)==53&&qap_chunk(want+0,7310579611546251075,7598258067270625312,16)==1&&qap_chunk(want+16,7953766454727041379,7091318030486102372,16)==1&&qap_chunk(want+32,7234298467079840114,8241999009646932085,16)==1&&qap_chunk(want+48,495874629993,0,5)==1)?1:0):
  r==11?((bslice_cstr_len(o,4096)==2&&qap_chunk(o+0,12337,0,2)==1)&&(bslice_cstr_len(id,4096)==12&&qap_chunk(id+0,8515572913085310322,1937204585,12)==1)&&(bslice_cstr_len(recipe,4096)==86&&qap_chunk(recipe+0,3419204568258601843,8245918730096243559,16)==1&&qap_chunk(recipe+16,2338042720203582820,8391173024907027827,16)==1&&qap_chunk(recipe+32,8315665150698156077,8227921923810617135,16)==1&&qap_chunk(recipe+48,7599311330674172773,7307199741777114981,16)==1&&qap_chunk(recipe+64,7308044090487038317,7306016311923388020,16)==1&&qap_chunk(recipe+80,119213082423158,0,6)==1)&&(bslice_cstr_len(want,4096)==36&&qap_chunk(want+0,7791337798008792402,2334956330984765295,16)==1&&qap_chunk(want+16,8603398619231710817,7886488383209300768,16)==1&&qap_chunk(want+32,1701015137,0,4)==1)?1:0):
  r==12?((bslice_cstr_len(o,4096)==2&&qap_chunk(o+0,12593,0,2)==1)&&(bslice_cstr_len(id,4096)==14&&qap_chunk(id+0,8299417658565486181,123615322530661,14)==1)&&(bslice_cstr_len(recipe,4096)==55&&qap_chunk(recipe+0,8391173024907027827,8315665150698156077,16)==1&&qap_chunk(recipe+16,7291173201317553967,7310236598059492966,16)==1&&qap_chunk(recipe+32,8458375210074071907,6873740295765519465,16)==1&&qap_chunk(recipe+48,29400040937317748,0,7)==1)&&(bslice_cstr_len(want,4096)==38&&qap_chunk(want+0,7163382505330141512,7162243372371962977,16)==1&&qap_chunk(want+16,8030609103219010932,7594873761656348780,16)==1&&qap_chunk(want+32,121424789660003,0,6)==1)?1:0):
  r==13?((bslice_cstr_len(o,4096)==2&&qap_chunk(o+0,12849,0,2)==1)&&(bslice_cstr_len(id,4096)==14&&qap_chunk(id+0,8028842213786347361,111267120246895,14)==1)&&(bslice_cstr_len(recipe,4096)==55&&qap_chunk(recipe+0,8391173024907027827,8315665150698156077,16)==1&&qap_chunk(recipe+16,7002942825165842223,8029755603107603815,16)==1&&qap_chunk(recipe+32,8458375161838906736,6873740295765519465,16)==1&&qap_chunk(recipe+48,29400040937317748,0,7)==1)&&(bslice_cstr_len(want,4096)==46&&qap_chunk(want+0,7163382505330141512,8389754650523364449,16)==1&&qap_chunk(want+16,7955925884004690989,8028075772644648308,16)==1&&qap_chunk(want+32,7594873761656348782,121424789660003,14)==1)?1:0):
  r==14?((bslice_cstr_len(o,4096)==2&&qap_chunk(o+0,13105,0,2)==1)&&(bslice_cstr_len(id,4096)==20&&qap_chunk(id+0,3257635668228860272,7380385434711384429,16)==1&&qap_chunk(id+16,1953719668,0,4)==1)&&(bslice_cstr_len(recipe,4096)==28&&qap_chunk(recipe+0,3419204568258601843,8299694727036236647,16)==1&&qap_chunk(recipe+16,7380385434706976872,1953719668,12)==1)&&(bslice_cstr_len(want,4096)==32&&qap_chunk(want+0,7163382505330141512,8295754077361433697,16)==1&&qap_chunk(want+16,2338620986093890661,8386654075301556067,16)==1)?1:0):
  r==15?((bslice_cstr_len(o,4096)==2&&qap_chunk(o+0,13361,0,2)==1)&&(bslice_cstr_len(id,4096)==23&&qap_chunk(id+0,3257635668228860272,8299417658499034473,16)==1&&qap_chunk(id+16,32777976880196709,0,7)==1)&&(bslice_cstr_len(recipe,4096)==31&&qap_chunk(recipe+0,3419204568258601843,7161128497714131815,16)==1&&qap_chunk(recipe+16,8299339305528274548,32777976880196709,15)==1)&&(bslice_cstr_len(want,4096)==35&&qap_chunk(want+0,7163382505330141512,7161128497713278049,16)==1&&qap_chunk(want+16,7310580710873702516,8247338242305717363,16)==1&&qap_chunk(want+32,7627617,0,3)==1)?1:0):
  r==16?((bslice_cstr_len(o,4096)==2&&qap_chunk(o+0,13617,0,2)==1)&&(bslice_cstr_len(id,4096)==15&&qap_chunk(id+0,3257635668228860272,28484382782745699,15)==1)&&(bslice_cstr_len(recipe,4096)==43&&qap_chunk(recipe+0,3419204568258601843,3419189986777527664,16)==1&&qap_chunk(recipe+16,6878249410482893671,6860515370125257072,16)==1&&qap_chunk(recipe+32,3343133709366291555,6712421,11)==1)&&(bslice_cstr_len(want,4096)==46&&qap_chunk(want+0,7163382505330141512,7020105119272299617,16)==1&&qap_chunk(want+16,7286904788977988978,7954814273533600878,16)==1&&qap_chunk(want+32,7594873761656348772,121424789660003,14)==1)?1:0):
  r==17?((bslice_cstr_len(o,4096)==2&&qap_chunk(o+0,13873,0,2)==1)&&(bslice_cstr_len(id,4096)==16&&qap_chunk(id+0,3270859271288546682,7163384699739268467,16)==1)&&(bslice_cstr_len(recipe,4096)==93&&qap_chunk(recipe+0,3419204568258601843,8295751964321411943,16)==1&&qap_chunk(recipe+16,3275369751335300197,3419189986777527664,16)==1&&qap_chunk(recipe+32,7597624744043897191,8462313407404665964,16)==1&&qap_chunk(recipe+48,3415263854122067314,6860515370125257072,16)==1&&qap_chunk(recipe+64,8386097640562128240,2319389432373128805,16)==1&&qap_chunk(recipe+80,2319389199166349360,206698455088,13)==1)&&(bslice_cstr_len(want,4096)==40&&qap_chunk(want+0,7163382505330141512,3273961234287848545,16)==1&&qap_chunk(want+16,7953758699403625549,7598247079351380340,16)==1&&qap_chunk(want+32,7957695015157983590,0,8)==1)?1:0):0;
/// Test one lowercase hexadecimal byte.
effect(mmap) fn qap_hex_step(ok:int,i:int,p:int)->int=
  let v=buf_byte(p,i) in ok==1&&((v>=48&&v<=57)||(v>=97&&v<=102))?1:0;
/// Require exact-length digest identity for local recipe eligibility.
effect(mmap) fn qap_digest(p:int)->int=
  bslice_cstr_len(p,65)==64?iterate(qap_hex_step,64,1,p):0;
/// Locate one exact catalog gate ID by a token slice.
effect(mmap) fn qap_find_token(found:int,i:int,t:int,p:int,n:int)->int=
  i==0||found!=0?found:
  let key=qap_field(t,i,0) in bslice_cstr_len(key,4096)==n&&qap_eqn(key,n,p,n)==1?i:0;
/// Reject repeated mapping IDs rather than count one gate twice.
effect(mmap) fn qap_duplicate(hit:int,i:int,list:int,p:int,n:int)->int=
  hit==1?1:(i==0||buf_byte(list,i-1)==44)&&qap_eqn(list+i,n,p,n)==1&&buf_byte(list,i+n)==44?1:0;
/// Resolve one mapped gate ID; LOCAL_CANDIDATE also requires explicit direct-v1 recipe.
effect(mmap) fn qap_map_step(state:int,i:int,t:int,list:int,nr:int)->int=
  let n=nr&4294967295 in let ready=nr>>32 in
  state<0?state:let pos=state&65535 in let count=state>>16 in
  pos>=n?state:
  let p=list+pos in let rem=n-pos in let e=bslice_find_byte(p,0,rem,64) in
  let len=e<0?rem:e in len<=0||(e>=0&&pos+len+1>=n)?0-1:
  let dup=iterate(qap_duplicate,pos,0,list,p,len) in dup==1?0-1:let found=iterate(qap_find_token,buf_u64(t,0),0,t,p,len) in found==0?0-1:
  ready==1&&qap_eq_const(qap_field(t,found,7),5279449444302147404,13887241294398802,15)!=1?0-1:
  ((count+1)<<16)|(pos+len+(e<0?0:1));
/// Validate mapped gate list with nonempty exact existing IDs.
effect(mmap) fn qap_mapping(c:int,p:int,ready:int)->int=
  qap_eq_const(p,45,0,1)==1?(ready==1?0:1):
  let n=bslice_cstr_len(p,4096) in
  n<=0||n>=4096?0:
  let st=iterate(qap_map_step,n,0,c,p,(ready<<32)|(n&4294967295)) in st>=0&&(st&65535)==n?1:0;
/// Classify a local-ready row without implying execution or approved full release.
effect(mmap) fn qap_local(t:int,r:int,c:int)->int=
  let cov=qap_field(t,r,4) in let mapping=qap_field(t,r,5) in let evidence=qap_field(t,r,6) in
  let excluded=r==6||r==12||r==13||r==16?1:0 in
  let ready=qap_eq_const(cov,4702707217022013260,19514412688294990,15) in
  excluded==1&&qap_eq_const(cov,5644522459283538771,4919433053720495442,16)!=1?0-1:
  ready==1 ? (
    qap_digest(evidence)!=1||qap_mapping(c,mapping,1)!=1?0-1:1
  ) : (
    (qap_eq_const(cov,21463881433104720,0,7)==1||qap_eq_const(cov,6865542233787156813,6071768492759339585,16)==1||qap_eq_const(cov,4919426473595326037,0,8)==1||qap_eq_const(cov,5575251019154411347,293220667457,13)==1||qap_eq_const(cov,5644522459283538771,4919433053720495442,16)==1)&&
    qap_eq_const(evidence,45,0,1)==1&&qap_mapping(c,mapping,0)==1&&
    ((qap_eq_const(cov,4919426473595326037,0,8)==1||qap_eq_const(cov,6865542233787156813,6071768492759339585,16)==1)?qap_eq_const(mapping,45,0,1)==1:true)&&
    (qap_eq_const(cov,5575251019154411347,293220667457,13)==1?qap_eq_const(mapping,45,0,1)!=1:true)?0:0-1
  );
/// Validate each required obligation and aggregate local eligibility.
effect(mmap) fn qap_contract_step(total:int,i:int,t:int,c:int)->int=
  total<0?total:i<2?total:
  buf_u64(qap_row(t,i),0)!=7||qap_legacy(t,i)!=1?0-1:
  let v=qap_local(t,i,c) in v<0?0-1:total+v;
/// Write a complete field or fail the receipt.
effect(write,mmap) fn qap_write(p:int,n:int)->int=sys_write(1,p,n)==n?0:1;
/// Print all exact contract fields in order.
effect(write,mmap) fn qap_emit_fields(err:int,col:int,t:int,r:int)->int=
  err!=0?err:let p=qap_field(t,r,col) in
  let a=sys_write(1,"\t",1) in let w=qap_write(p,bslice_cstr_len(p,4096)) in a!=1||w!=0?1:0;
/// Write an ordered obligation record with mapping and evidence metadata.
effect(write,mmap) fn qap_emit_row(err:int,i:int,t:int)->int=
  err!=0?err:i<2?err:
  let p=sys_write(1,"OBLIGATION",10) in
  let e=iterate(qap_emit_fields,7,0,t,i) in let a=sys_write(1,"\n",1) in p!=10||e!=0||a!=1?1:0;
/// Encode two decimal digits for a count <=16; omits leading zero.
effect(mmap,write) fn qap_count(p:int,v:int)->int=
  let z=buf_set_byte(p,0,48+v/10)+buf_set_byte(p,1,48+v%10) in
  qap_write(p+(v<10?1:0)+(z&0),v<10?1:2);
/// Print report status without claiming any test executed.
effect(write,mmap) fn qap_summary(s:int,ready:int)->int=
  let a=sys_write(1,"GS_VERIFY_ALL_PLAN=VALID required=16 eligible_local=",52) in
  let b=qap_count(s,ready) in
  let c=sys_write(1," unresolved=",12) in let d=qap_count(s,16) in
  let e=sys_write(1," planning_only=1 executed=0 release_ready=0 evidence_verified=0\n",64) in
  a!=52||b!=0||c!=12||d!=0||e!=64?1:0;
/// Explicit invalid input status, distinct from valid but unresolved plan.
effect(write,exit_group) fn qap_invalid()->int=
  sys_exit(2+(sys_write(2,"GS_VERIFY_ALL_PLAN=INVALID contract_or_catalog\n",47)&0));
/// Validate the manifest and catalog; never execute the legacy recipe strings.
effect(mmap,fs_ro,read,write,close,exit_group) fn main(x:int)->int=
  let argc=cli_argc() in
  argc>2||(argc==2&&qap_eq_const(cli_argv_ptr(1),121364710173997,0,6)!=1)?qap_invalid():
  let t=sys_mmap_rw(300000) in let c=sys_mmap_rw(300000) in
  let a=sys_mmap_rw(2101248) in let b=sys_mmap_rw(2101248) in
  let s=sys_mmap_rw(4096) in t<=0||c<=0||a<=0||b<=0||s<=0?qap_invalid():
  qap_table(qap_literal(7379555244523350371,8026308904602381689,8371756727513805934,30323,0),t,a)!=1||
  qap_table(qap_literal(7738140083767699811,508743134835,0,0,0),c,b)!=1||qap_header(t)!=1||
  qap_eq_const(qap_field(c,0,0),6580515,0,3)!=1||iterate(qap_check_row,buf_u64(c,0),1,c)!=1?qap_invalid():
  let ready=iterate(qap_contract_step,buf_u64(t,0),0,t,c) in ready<0?qap_invalid():
  let err=iterate(qap_emit_row,buf_u64(t,0),0,t) in
  err!=0||qap_summary(s,ready)!=0?qap_invalid():
  argc==2?sys_exit(0):
  let w=ready<16?sys_write(2,"GS_VERIFY_ALL=FAIL reason=unresolved_contracts\n",47):
    sys_write(2,"GS_VERIFY_ALL=FAIL reason=execution_not_implemented\n",52) in sys_exit(1+(w&0));
