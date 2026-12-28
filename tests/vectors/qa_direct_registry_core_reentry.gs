import "std/slice.gs"
import "tools/gs-canon/gs_direct_registry_core.gs"

/// Independent fixed lookup key and expected digest literal storage.
fn qrc_lit(st:int,k:int)->int=st+35000+k*256;
/// Materialize collision keys and external SHA256 fixture oracle.
effect(mmap) fn qrc_literals(st:int)->int=(buf_set_u64(qrc_lit(st,0),0,7521962881231054638)+
   buf_set_u64(qrc_lit(st,0),8,7307986992940396389)+
   buf_set_u64(qrc_lit(st,0),16,7380385138405159289)+
   buf_set_u64(qrc_lit(st,0),240,24)+
   buf_set_u64(qrc_lit(st,1),0,7521962881231054638)+
   buf_set_u64(qrc_lit(st,1),8,7307986992940396389)+
   buf_set_u64(qrc_lit(st,1),16,7380385138555761273)+
   buf_set_u64(qrc_lit(st,1),240,24)+
   buf_set_u64(qrc_lit(st,2),0,106847569016933)+
   buf_set_u64(qrc_lit(st,2),240,6)+
   buf_set_u64(qrc_lit(st,3),0,27353046319721569)+
   buf_set_u64(qrc_lit(st,3),240,7)+
   buf_set_u64(qrc_lit(st,4),0,3486178861500478777)+
   buf_set_u64(qrc_lit(st,4),8,3774353149623744562)+
   buf_set_u64(qrc_lit(st,4),16,3991985018835908658)+
   buf_set_u64(qrc_lit(st,4),24,7004285117333320504)+
   buf_set_u64(qrc_lit(st,4),32,3616729383197434677)+
   buf_set_u64(qrc_lit(st,4),40,7161062302789415473)+
   buf_set_u64(qrc_lit(st,4),48,3833514598391178038)+
   buf_set_u64(qrc_lit(st,4),56,3763096353809577572)+
   buf_set_u64(qrc_lit(st,4),240,64)+
   buf_set_u64(qrc_lit(st,5),0,3763094146260545584)+
   buf_set_u64(qrc_lit(st,5),8,4063152201742234724)+
   buf_set_u64(qrc_lit(st,5),16,4123158039503319600)+
   buf_set_u64(qrc_lit(st,5),24,7017234267687248993)+
   buf_set_u64(qrc_lit(st,5),32,7077516100798723889)+
   buf_set_u64(qrc_lit(st,5),40,4049636996176622182)+
   buf_set_u64(qrc_lit(st,5),48,3904728871268986981)+
   buf_set_u64(qrc_lit(st,5),56,7305745912607105330)+
   buf_set_u64(qrc_lit(st,5),240,64)+
   buf_set_u64(qrc_lit(st,6),0,3631370488639992885)+
   buf_set_u64(qrc_lit(st,6),8,7090408767973701683)+
   buf_set_u64(qrc_lit(st,6),16,3991703723388778850)+
   buf_set_u64(qrc_lit(st,6),24,4064044802565957218)+
   buf_set_u64(qrc_lit(st,6),32,3904964132350407480)+
   buf_set_u64(qrc_lit(st,6),40,3474298835813283891)+
   buf_set_u64(qrc_lit(st,6),48,3702583851776031026)+
   buf_set_u64(qrc_lit(st,6),56,3558746831518250292)+
   buf_set_u64(qrc_lit(st,6),240,64))&0;
/// Load exact bounded registry fixture bytes into selected shared input arena.
effect(mmap) fn qrc_load(st:int,which:int)->int=
  which==0?(128+((buf_set_u64(drc_input(st,0),0,6878234025876616227)+
   buf_set_u64(drc_input(st,0),8,7381244139803143269)+
   buf_set_u64(drc_input(st,0),16,7309474570566986857)+
   buf_set_u64(drc_input(st,0),24,676510123067536483)+
   buf_set_u64(drc_input(st,0),32,8315665859433951841)+
   buf_set_u64(drc_input(st,0),40,7147042632678597421)+
   buf_set_u64(drc_input(st,0),48,3905035828403860321)+
   buf_set_u64(drc_input(st,0),56,7305974831011671600)+
   buf_set_u64(drc_input(st,0),64,662039540863951206)+
   buf_set_u64(drc_input(st,0),72,4710559967990599759)+
   buf_set_u64(drc_input(st,0),80,7161113929356619274)+
   buf_set_u64(drc_input(st,0),88,7723518748076762472)+
   buf_set_u64(drc_input(st,0),96,7810699951900621157)+
   buf_set_u64(drc_input(st,0),104,7310518073070324070)+
   buf_set_u64(drc_input(st,0),112,5695137286854374515)+
   buf_set_u64(drc_input(st,0),120,739258040230953296))&0)):
  which==1?(87+((buf_set_u64(drc_input(st,0),0,6878234025876616227)+
   buf_set_u64(drc_input(st,0),8,7381244139803143269)+
   buf_set_u64(drc_input(st,0),16,7309474570566986857)+
   buf_set_u64(drc_input(st,0),24,676510123067536483)+
   buf_set_u64(drc_input(st,0),32,8315665859433951841)+
   buf_set_u64(drc_input(st,0),40,7147042632678597421)+
   buf_set_u64(drc_input(st,0),48,3905035828403860321)+
   buf_set_u64(drc_input(st,0),56,7305974831011671600)+
   buf_set_u64(drc_input(st,0),64,662039540863951206)+
   buf_set_u64(drc_input(st,0),72,4854675156066455631)+
   buf_set_u64(drc_input(st,0),80,2889814106849608))&0)):
  which==2?(125+((buf_set_u64(drc_input(st,0),0,6878234025876616227)+
   buf_set_u64(drc_input(st,0),8,7381244139803143269)+
   buf_set_u64(drc_input(st,0),16,7309474570566986857)+
   buf_set_u64(drc_input(st,0),24,676510123067536483)+
   buf_set_u64(drc_input(st,0),32,8315665859433951841)+
   buf_set_u64(drc_input(st,0),40,7147042632678597421)+
   buf_set_u64(drc_input(st,0),48,3905035828403860321)+
   buf_set_u64(drc_input(st,0),56,7305974831011671600)+
   buf_set_u64(drc_input(st,0),64,662039540863951206)+
   buf_set_u64(drc_input(st,0),72,4710559967990599759)+
   buf_set_u64(drc_input(st,0),80,7161113929356619274)+
   buf_set_u64(drc_input(st,0),88,7723518748076762472)+
   buf_set_u64(drc_input(st,0),96,7810699913346513253)+
   buf_set_u64(drc_input(st,0),104,7815259820786977126)+
   buf_set_u64(drc_input(st,0),112,5855049290945137012)+
   buf_set_u64(drc_input(st,0),120,44046435669))&0)):
  which==3?(80+((buf_set_u64(drc_input(st,0),0,6878234025876616227)+
   buf_set_u64(drc_input(st,0),8,7381244139803143269)+
   buf_set_u64(drc_input(st,0),16,7309474570566986857)+
   buf_set_u64(drc_input(st,0),24,676510123067536483)+
   buf_set_u64(drc_input(st,0),32,8315665859433951841)+
   buf_set_u64(drc_input(st,0),40,7147042632678597421)+
   buf_set_u64(drc_input(st,0),48,3905035828403860321)+
   buf_set_u64(drc_input(st,0),56,7305974831011671600)+
   buf_set_u64(drc_input(st,0),64,3544343302381068646)+
   buf_set_u64(drc_input(st,0),72,740091521248808713))&0)):
  which==4?(71+((buf_set_u64(drc_input(st,1),0,7381244139803011363)+
   buf_set_u64(drc_input(st,1),8,7309474570566986857)+
   buf_set_u64(drc_input(st,1),16,676510123067536483)+
   buf_set_u64(drc_input(st,1),24,7311705090646569569)+
   buf_set_u64(drc_input(st,1),32,7018408549631995235)+
   buf_set_u64(drc_input(st,1),40,7434890136756972661)+
   buf_set_u64(drc_input(st,1),48,3415250668475329907)+
   buf_set_u64(drc_input(st,1),56,3564992091072455011)+
   buf_set_u64(drc_input(st,1),64,2927365507133494))&0)):
  which==5?(29+((buf_set_u64(drc_input(st,1),0,7381244139803011363)+
   buf_set_u64(drc_input(st,1),8,7309474570566986857)+
   buf_set_u64(drc_input(st,1),16,676510123067536483)+
   buf_set_u64(drc_input(st,1),24,44936163937))&0)):
  which==6?(242+((buf_set_u64(drc_input(st,2),0,8247338215030417699)+
   buf_set_u64(drc_input(st,2),8,7160552319165490287)+
   buf_set_u64(drc_input(st,2),16,7955900612316327279)+
   buf_set_u64(drc_input(st,2),24,7234297732287918708)+
   buf_set_u64(drc_input(st,2),32,7018986873119797855)+
   buf_set_u64(drc_input(st,2),40,8246782935885559090)+
   buf_set_u64(drc_input(st,2),48,6879089492850142821)+
   buf_set_u64(drc_input(st,2),56,6992460973552527475)+
   buf_set_u64(drc_input(st,2),64,3533462230486051180)+
   buf_set_u64(drc_input(st,2),72,3544668469065756977)+
   buf_set_u64(drc_input(st,2),80,3544668469065756977)+
   buf_set_u64(drc_input(st,2),88,3544668469065756977)+
   buf_set_u64(drc_input(st,2),96,3544668469065756977)+
   buf_set_u64(drc_input(st,2),104,662364707548639537)+
   buf_set_u64(drc_input(st,2),112,3617008641903833650)+
   buf_set_u64(drc_input(st,2),120,3617008641903833650)+
   buf_set_u64(drc_input(st,2),128,3617008641903833650)+
   buf_set_u64(drc_input(st,2),136,3617008641903833650)+
   buf_set_u64(drc_input(st,2),144,3617008641903833650)+
   buf_set_u64(drc_input(st,2),152,3617008641903833650)+
   buf_set_u64(drc_input(st,2),160,3617008641903833650)+
   buf_set_u64(drc_input(st,2),168,3617008641903833650)+
   buf_set_u64(drc_input(st,2),176,3689348814741910281)+
   buf_set_u64(drc_input(st,2),184,3689348814741910323)+
   buf_set_u64(drc_input(st,2),192,3689348814741910323)+
   buf_set_u64(drc_input(st,2),200,3689348814741910323)+
   buf_set_u64(drc_input(st,2),208,3689348814741910323)+
   buf_set_u64(drc_input(st,2),216,3689348814741910323)+
   buf_set_u64(drc_input(st,2),224,3689348814741910323)+
   buf_set_u64(drc_input(st,2),232,3689348814741910323)+
   buf_set_u64(drc_input(st,2),240,2611))&0)):
  (241+((buf_set_u64(drc_input(st,2),0,8247338215030417699)+
   buf_set_u64(drc_input(st,2),8,7160552319165490287)+
   buf_set_u64(drc_input(st,2),16,7955900612316327279)+
   buf_set_u64(drc_input(st,2),24,7234297732287918708)+
   buf_set_u64(drc_input(st,2),32,7018986873119797855)+
   buf_set_u64(drc_input(st,2),40,8246782935885559090)+
   buf_set_u64(drc_input(st,2),48,6879089492850142821)+
   buf_set_u64(drc_input(st,2),56,6992460973552527475)+
   buf_set_u64(drc_input(st,2),64,3533462230486051180)+
   buf_set_u64(drc_input(st,2),72,3544668469065756977)+
   buf_set_u64(drc_input(st,2),80,3544668469065756977)+
   buf_set_u64(drc_input(st,2),88,3544668469065756977)+
   buf_set_u64(drc_input(st,2),96,3544668469065756977)+
   buf_set_u64(drc_input(st,2),104,662364707548639537)+
   buf_set_u64(drc_input(st,2),112,3617008641903833650)+
   buf_set_u64(drc_input(st,2),120,3617008641903833650)+
   buf_set_u64(drc_input(st,2),128,3617008641903833650)+
   buf_set_u64(drc_input(st,2),136,3617008641903833650)+
   buf_set_u64(drc_input(st,2),144,3617008641903833650)+
   buf_set_u64(drc_input(st,2),152,3617008641903833650)+
   buf_set_u64(drc_input(st,2),160,3617008641903833650)+
   buf_set_u64(drc_input(st,2),168,662647286348788274)+
   buf_set_u64(drc_input(st,2),176,3689348814741910323)+
   buf_set_u64(drc_input(st,2),184,3689348814741910323)+
   buf_set_u64(drc_input(st,2),192,3689348814741910323)+
   buf_set_u64(drc_input(st,2),200,3689348814741910323)+
   buf_set_u64(drc_input(st,2),208,3689348814741910323)+
   buf_set_u64(drc_input(st,2),216,3689348814741910323)+
   buf_set_u64(drc_input(st,2),224,3689348814741910323)+
   buf_set_u64(drc_input(st,2),232,3689348814741910323)+
   buf_set_u64(drc_input(st,2),240,10))&0));
/// Lookup stable fixture ID independently of overwritten input buffer.
effect(mmap) fn qrc_find(st:int,k:int,l:int)->int=
  let q=qrc_lit(st,l) in drc_find(st,k,q,buf_u64(q,240));
/// Compare exact stored raw row SHA to independent golden digest.
effect(mmap) fn qrc_digest(st:int,k:int,id:int,l:int)->int=
  id<0?0:drc_eq(drc_row(st,k,id)+64,64,qrc_lit(st,l),64);
/// Check both exact colliding keys, raw SHA, and independent exec kind.
effect(mmap) fn qrc_initial(st:int)->int=
  let n=qrc_load(st,0) in let rc=drc_parse(st,0,n) in
  let a=qrc_find(st,0,0) in let b=qrc_find(st,0,1) in
  let p=qrc_lit(st,0) in let q=qrc_lit(st,1) in
  let h1=iterate(tv_hash_step,buf_u64(p,240),0,p) in let h2=iterate(tv_hash_step,buf_u64(q,240),0,q) in
  rc!=0||drc_g(st,0)!=2||a!=0||b!=1||h1!=h2||qrc_digest(st,0,a,4)!=1?1:
  let en=qrc_load(st,4) in let er=drc_parse(st,1,en) in
  er!=0||drc_g(st,1)!=1||qrc_find(st,1,2)!=0||qrc_find(st,0,0)!=0||qrc_find(st,0,1)!=1?2:0;
/// Reparse same kind after consumer metadata writes; row and map are fresh.
effect(mmap) fn qrc_reentry(st:int)->int=
  let r=drc_row(st,0,0) in
  let w=buf_set_u64(r,32,1)+buf_set_u64(r,40,2)+buf_set_u64(r,48,3)+buf_set_u64(r,56,4)+buf_set_u64(r,128,5)+buf_set_u64(r,136,6)+buf_set_u64(r,144,7)+buf_set_u64(r,152,8) in
  let n=qrc_load(st+(w&0),1) in let rc=drc_parse(st,0,n) in
  rc!=0||drc_g(st,0)!=1||qrc_find(st,0,0)!=0||qrc_find(st,0,1)>=0||qrc_digest(st,0,0,5)!=1||
  buf_u64(r,32)+buf_u64(r,40)+buf_u64(r,48)+buf_u64(r,56)+buf_u64(r,128)+buf_u64(r,136)+buf_u64(r,144)+buf_u64(r,152)!=0||
  drc_g(st,1)!=1||qrc_find(st,1,2)!=0?3:0;
/// Duplicate and malformed rows leave no accepted partial map; valid reentry follows.
effect(mmap) fn qrc_failures(st:int)->int=
  let n=qrc_load(st,2) in let rc=drc_parse(st,0,n) in
  rc!=11||drc_g(st,0)!=0||qrc_find(st,0,0)>=0||qrc_find(st,1,2)!=0?4:
  let m=qrc_load(st,3) in let r2=drc_parse(st,0,m) in
  r2!=10||drc_g(st,0)!=0||qrc_find(st,0,0)>=0?5:
  let v=qrc_load(st,1) in let r3=drc_parse(st,0,v) in
  r3!=0||drc_g(st,0)!=1||qrc_find(st,0,0)!=0||qrc_digest(st,0,0,5)!=1?6:0;
/// Alias ledger schema and exact row hash; bad digest width clears only alias map.
effect(mmap) fn qrc_ledger(st:int)->int=
  let n=qrc_load(st,6) in let rc=drc_parse(st,2,n) in
  rc!=0||drc_g(st,2)!=1||qrc_find(st,2,3)!=0||qrc_digest(st,2,0,6)!=1?7:
  let m=qrc_load(st,7) in let r2=drc_parse(st,2,m) in
  r2!=10||drc_g(st,2)!=0||qrc_find(st,2,3)>=0||qrc_find(st,0,0)!=0||qrc_find(st,1,2)!=0?8:0;
/// Header-only reentry clears exact exec map, invalid kind leaves accepted maps unchanged.
effect(mmap) fn qrc_empty(st:int)->int=
  let n=qrc_load(st,5) in let rc=drc_parse(st,1,n) in
  rc!=0||drc_g(st,1)!=0||qrc_find(st,1,2)>=0||qrc_find(st,0,0)!=0?9:
  let bad=drc_parse(st,3,0) in bad!=10||drc_g(st,0)!=1||qrc_find(st,0,0)!=0?10:0;
/// Native callable-core exact reentry, collision, and fail-closed fixture.
effect(mmap,write,exit_group) fn main(x:int)->int=
  let st=sys_mmap_rw(67108864) in st<=0?sys_exit(99):
  let l=qrc_literals(st) in let a=qrc_initial(st+(l&0)) in a!=0?sys_exit(a):
  let b=qrc_reentry(st) in b!=0?sys_exit(b):
  let c=qrc_failures(st) in c!=0?sys_exit(c):
  let d=qrc_ledger(st) in d!=0?sys_exit(d):
  let e=qrc_empty(st) in e!=0?sys_exit(e):
  let w=sys_write(1,"GS_QA_DIRECT_REGISTRY_CORE_REENTRY=PASS_COLLISION_SHA_KINDS_RESET_FAIL_CLOSED\n",78) in sys_exit(w<=0?98:0);
