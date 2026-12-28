import "tools/gs-lsp/lsp_compiler_attempt_receipt.gs"
import "tools/gs-lsp/gs_lsp_diagnostic_publication_gate.gs"

// Native exact local fixed-fixture capture checker. The external test harness
// invokes the actual compiler once per capture, never built artifact. This
// probe reads only its local capture files; it cannot run a compiler/editor.

/// Return exact known capture file suffix, never an arbitrary caller file.
fn lat_suffix(t:int,i:int)->int =
  i==0 ? 8+((buf_set_u64(t,0,7955998168421200481))&0) :
  i==1 ? 7+((buf_set_u64(t,0,31078117845397093))&0) :
  i==2 ? 6+((buf_set_u64(t,0,128047728850035))&0) :
  i==3 ? 6+((buf_set_u64(t,0,125835652920435))&0) :
  i==4 ? 10+((buf_set_u64(t,0,7290892855935198578)+buf_set_u64(t,8,26220))&0) :
  i==5 ? 8+((buf_set_u64(t,0,8392585648475306085))&0) :
  i==6 ? 8+((buf_set_u64(t,0,7234299921831391856))&0) :
  i==7 ? 9+((buf_set_u64(t,0,7306372618132877168)+buf_set_u64(t,8,100))&0) :
  i==8 ? 21+((buf_set_u64(t,0,7449363296712749680)+buf_set_u64(t,8,3833198011734782821)+buf_set_u64(t,16,357779723062))&0) :
  i==9 ? 22+((buf_set_u64(t,0,7022364366631825264)+buf_set_u64(t,8,3621255097498166631)+buf_set_u64(t,16,91591609103925))&0) :
  i==10 ? 13+((buf_set_u64(t,0,8030530980985270896)+buf_set_u64(t,8,495652336751))&0) :
  i==11 ? 14+((buf_set_u64(t,0,8227338950720843632)+buf_set_u64(t,8,126886998208367))&0) :
  i==12 ? 12+((buf_set_u64(t,0,7306014395227009648)+buf_set_u64(t,8,1936141936))&0) :
  i==13 ? 13+((buf_set_u64(t,0,7218533733701480304)+buf_set_u64(t,8,495652335717))&0) :
  i==14 ? 9+((buf_set_u64(t,0,7435008056795213153)+buf_set_u64(t,8,115))&0) :
  i==15 ? 8+((buf_set_u64(t,0,8315666297235189090))&0) :
  i==16 ? 29+((buf_set_u64(t,0,7449363296712749680)+buf_set_u64(t,8,7020090868420801381)+buf_set_u64(t,16,8097316434904051317)+buf_set_u64(t,24,439905234482))&0) :
  i==17 ? 45+((buf_set_u64(t,0,7449363296712749680)+buf_set_u64(t,8,8532478930839368549)+buf_set_u64(t,16,7237970023832235365)+buf_set_u64(t,24,7956009158974399789)+buf_set_u64(t,32,8461816663215596907)+buf_set_u64(t,40,439905234552))&0) :
  i==18 ? 42+((buf_set_u64(t,0,7449363296712749680)+buf_set_u64(t,8,8532478930839368549)+buf_set_u64(t,16,7237970023832235365)+buf_set_u64(t,24,8243122736305366317)+buf_set_u64(t,32,7290897292518321197)+buf_set_u64(t,40,26220))&0) :
  i==19 ? 46+((buf_set_u64(t,0,7449363296712749680)+buf_set_u64(t,8,8532478930839368549)+buf_set_u64(t,16,7237970023832235365)+buf_set_u64(t,24,7166760226508400941)+buf_set_u64(t,32,7814978101148871028)+buf_set_u64(t,40,55196557144929))&0) :
  i==20 ? 44+((buf_set_u64(t,0,7449363296712749680)+buf_set_u64(t,8,8532478930839368549)+buf_set_u64(t,16,7237970023832235365)+buf_set_u64(t,24,8386658438904705069)+buf_set_u64(t,32,8679965255892038255)+buf_set_u64(t,40,1718379822))&0) :
  i==21 ? 52+((buf_set_u64(t,0,7449363296712749680)+buf_set_u64(t,8,8532478930839368549)+buf_set_u64(t,16,7305808869231635813)+buf_set_u64(t,24,8031165417566136621)+buf_set_u64(t,32,7236274654156781938)+buf_set_u64(t,40,8679965255892038245)+buf_set_u64(t,48,1718379822))&0) :
  i==22 ? 53+((buf_set_u64(t,0,7449363296712749680)+buf_set_u64(t,8,8532478930839368549)+buf_set_u64(t,16,7305808869231635813)+buf_set_u64(t,24,8031165417566136621)+buf_set_u64(t,32,7813590758055573874)+buf_set_u64(t,40,8461816663215596918)+buf_set_u64(t,48,439905234552))&0) :
  i==23 ? 30+((buf_set_u64(t,0,7022364366631825264)+buf_set_u64(t,8,7809087165898646887)+buf_set_u64(t,16,6877671079967356257)+buf_set_u64(t,24,112615740027504))&0) :
  i==24 ? 46+((buf_set_u64(t,0,7022364366631825264)+buf_set_u64(t,8,7598805597151257959)+buf_set_u64(t,16,8245918730097091958)+buf_set_u64(t,24,7596496589395668324)+buf_set_u64(t,32,7956009159175269230)+buf_set_u64(t,40,112615740045429))&0) :
  i==25 ? 43+((buf_set_u64(t,0,7022364366631825264)+buf_set_u64(t,8,7598805597151257959)+buf_set_u64(t,16,8245918730097091958)+buf_set_u64(t,24,7310596091284893028)+buf_set_u64(t,32,3348555440025513330)+buf_set_u64(t,40,6712421))&0) :
  i==26 ? 47+((buf_set_u64(t,0,7022364366631825264)+buf_set_u64(t,8,7598805597151257959)+buf_set_u64(t,16,8245918730097091958)+buf_set_u64(t,24,8462954688905031012)+buf_set_u64(t,32,8386033933479408739)+buf_set_u64(t,40,14130318629101932))&0) :
  i==27 ? 45+((buf_set_u64(t,0,7022364366631825264)+buf_set_u64(t,8,7598805597151257959)+buf_set_u64(t,16,8245918730097091958)+buf_set_u64(t,24,7162247809296510308)+buf_set_u64(t,32,8461816663215599476)+buf_set_u64(t,40,439905234552))&0) :
  i==28 ? 53+((buf_set_u64(t,0,7022364366631825264)+buf_set_u64(t,8,7598805597151257959)+buf_set_u64(t,16,7165919078634055030)+buf_set_u64(t,24,8389754715170745701)+buf_set_u64(t,32,7811904093181014639)+buf_set_u64(t,40,8461816663215596900)+buf_set_u64(t,48,439905234552))&0) :
  i==29 ? 54+((buf_set_u64(t,0,7022364366631825264)+buf_set_u64(t,8,7598805597151257959)+buf_set_u64(t,16,7165919078634055030)+buf_set_u64(t,24,8389754715170745701)+buf_set_u64(t,32,8030874101595337327)+buf_set_u64(t,40,7956009159175272044)+buf_set_u64(t,48,112615740045429))&0) :
  0;
/// Return bounded NUL-terminated fixture path length.
fn lat_cstr_step(v:int,i:int,p:int)->int = v<0 ? v : buf_byte(p,v)==0 ? -v-1 : v+1;
/// Bounded C-string length or invalid sentinel.
fn lat_cstr(p:int)->int =
  let v=iterate(lat_cstr_step,512,0,p) in v<0 ? -v-1 : -1;
/// Build one exact fixture capture path from independent canonical directory.
fn lat_path(dir:int,n:int,id:int,out:int,tmp:int)->int =
  let len=lat_suffix(tmp,id) in len<=0 || n<=0 || n+1+len>1023 ? 0 :
  let z=buf_copy(out,dir,n)+buf_set_byte(out,n,47)+buf_copy(out+n+1,tmp,len)+buf_set_byte(out,n+1+len,0) in
  n+1+len+(z&0);
/// Locate one bounded captured byte record in caller context.
fn lat_file(c:int,i:int)->int = c+512+i*16;
/// Read one exact capture file, or explicit missing failure artifact only.
effect(openat,read,close,mmap) fn lat_load_step(ok:int,i:int,c:int,dir:int,n:int,kind:int)->int =
  ok!=1 ? 0 : let p=lpg_ctx(c,10),tmp=lpg_ctx(c,11),rs=lpg_ctx(c,12),r=lat_file(c,i) in
  lat_path(dir,n,i,p,tmp)<=0 ? 0 :
  i==4 && kind==1 ? (
    let fd=sys_openat(-100,p,131072,0) in fd== -2 ? 1 : (fd>=0 ? sys_close(fd)&0 : 0)) :
  let b=sys_mmap_rw(524289) in b<=0 ? 0 :
  let size=lpg_read(p,b,rs) in size<0 ? 0 : 1+((buf_set_u64(r,0,b)+buf_set_u64(r,8,size))&0);
/// Copy exact captured pointer/length pair into receipt input.
fn lat_pair_copy(dst:int,slot:int,c:int,id:int)->int =
  let r=lat_file(c,id) in (buf_set_u64(dst,slot*8,ldp_get(r,0))+buf_set_u64(dst,slot*8+8,ldp_get(r,1)))&0;
/// Allocate bounded distinct fixture state; no live document.
effect(mmap) fn lat_alloc(ok:int,i:int,c:int)->int =
  ok!=1 ? 0 : let n=i==0 ? lsc_cache_bytes() : i==1 ? lsc_work_bytes() : i==3 ? ldm_manifest_bytes() :
    i==4 ? ldat_work_bytes() : i==6 || i==7 ? 8192 : i==9 ? 16384 : i==13 ? 1048576 : 4096 in
  lpg_allocate(c,i,n);
/// Return exact local benign source JSON token independently of captured raw files.
fn lat_token(t:int,kind:int,i:int)->int =
  i==0 ? 47+((buf_set_u64(t,0,2338619929465284898)+buf_set_u64(t,8,3346286004068819548)+buf_set_u64(t,16,7955167133789090663)+buf_set_u64(t,24,3254176660431400224)+buf_set_u64(t,32,8098989720004880702)+buf_set_u64(t,40,9691491616764200))&0) :
  kind==1 ? 34+((buf_set_u64(t,0,2913940439623951906)+buf_set_u64(t,8,4480282784348846712)+buf_set_u64(t,16,7956574616501382761)+buf_set_u64(t,24,6645951271166441327)+buf_set_u64(t,32,8814))&0) :
  kind==2 ? 27+((buf_set_u64(t,0,2913940439623951906)+buf_set_u64(t,8,4480282784348846712)+buf_set_u64(t,16,4265238117523680873)+buf_set_u64(t,24,2256476))&0) :
  0;
/// Open exact declared source and capture its independent path association.
effect(mmap) fn lat_member(ok:int,i:int,c:int,dir:int,n:int,kind:int)->int =
  ok!=1 ? 0 :
  let d=lpg_ctx(c,9)+i*4096,p=d,uri=d+1024,tok=d+2048,tmp=lpg_ctx(c,11),input=lpg_ctx(c,5),mr=lpg_ctx(c,8)+256+i*64 in
  let pn=lat_path(dir,n,14+i,p,tmp),tn=lat_token(tok,kind,i),cache=lpg_ctx(c,0),bar=lpg_ctx(c,2) in
  pn<=0 || tn<2 ? 0 :
  let z=buf_set_u64(uri,0,13281251761613158)+buf_copy(uri+7,p,pn) in
  lsc_open(cache,uri+(z&0),pn+7,1,tok,tn,lpg_ctx(c,1))!=0 || lsb_mark(bar,cache,uri,pn+7)!=1 ? 0 :
  let row=ldat_source_row(input,i),pre=10+i*2,post=pre+1 in
  let q=lat_pair_copy(row,0,c,pre)+lat_pair_copy(row,2,c,post)+buf_set_u64(row,32,p)+buf_set_u64(row,40,pn) in
  let h=buf_set_u64(mr,0,uri)+buf_set_u64(mr,8,pn+7)+buf_set_u64(mr,16,p)+
    buf_set_u64(mr,24,pn)+buf_set_u64(mr,32,i==0 ? 2 : 0) in
  let actual=lat_file(c,14+i),captured=lat_file(c,post) in
  ldat_pair(ldp_get(actual,0)+(q&0),ldp_get(actual,1),ldp_get(captured,0)+(h&0),ldp_get(captured,1))==1 ? 1 : 0;
/// Fill one exact seven-stage raw pre/post capture row.
fn lat_stage_step(z:int,i:int,c:int,input:int)->int =
  let r=ldat_stage_row(input,i) in z+((lat_pair_copy(r,0,c,16+i)+lat_pair_copy(r,2,c,23+i))&0);
/// Construct exact local manifest and capture input from independently provided paths.
effect(openat,read,close,mmap) fn lat_prepare(c:int,dir:int,exe:int,kind:int)->int =
  let n=lat_cstr(dir),xl=lat_cstr(exe) in
  n<=0 || n>447 || xl<=0 || xl>511 || iterate(lat_alloc,14,1,c)!=1 ||
    iterate(lat_load_step,30,1,c,dir,n,kind)!=1 ? 0 :
  let cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),m=lpg_ctx(c,3),w=lpg_ctx(c,4),input=lpg_ctx(c,5),mi=lpg_ctx(c,8),cs=lpg_ctx(c,11)+1024 in
  lsc_init(cache,77)!=0 || lsb_init(bar,cache,77)!=0 || iterate(lat_member,2,1,c,dir,n,kind)!=1 ? 0 :
  let seed=lat_file(c,6) in ldat_sha(ldp_get(seed,0),ldp_get(seed,1),w,cs)!=1 ? 0 :
  let k=buf_set_u64(mi,0,2)+buf_set_u64(mi,8,0)+buf_set_u64(mi,16,cs)+buf_set_u64(mi,24,100+kind) in
  ldm_bind(bar,cache,mi+(k&0),m,w)!=0 ? 0 :
  let dst=lpg_ctx(c,9)+8192,dl=lat_path(dir,n,4,dst,lpg_ctx(c,11)),ex=lat_file(c,5) in
  dl<=0 || ldp_get(ex,1)!=2 || buf_byte(ldp_get(ex,0),0)!=(kind==1 ? 49 : 48) || buf_byte(ldp_get(ex,0),1)!=10 ? 0 :
  let z=buf_set_u64(input,0,1)+buf_set_u64(input,8,1000+kind)+buf_set_u64(input,16,kind==1 ? 1 : 0)+buf_set_u64(input,24,1)+
    lat_pair_copy(input,4,c,0)+lat_pair_copy(input,6,c,1)+lat_pair_copy(input,8,c,2)+lat_pair_copy(input,10,c,3)+lat_pair_copy(input,12,c,4)+
    lat_pair_copy(input,14,c,6)+lat_pair_copy(input,16,c,7)+lat_pair_copy(input,18,c,8)+lat_pair_copy(input,20,c,9)+
    buf_set_u64(input,176,exe)+buf_set_u64(input,184,xl)+buf_set_u64(input,192,dst)+buf_set_u64(input,200,dl)+
    buf_set_u64(input,208,2)+buf_set_u64(input,216,7)+buf_set_u64(input,224,1)+buf_set_u64(input,240,1) in
  1+(iterate(lat_stage_step,7,0,c,input+(z&0))&0);
/// Verify one exact receipt header, outcome, diagnostic POINT or no-location contract.
fn lat_shape(r:int,kind:int)->int =
  ldp_get(r,0)!=1 || ldp_get(r,1)!=(kind==1 ? 2 : 1) || ldp_get(r,2)!=1000+kind ||
  ldp_get(r,15)!=0 || ldp_get(r,16)!=1 || ldp_get(r,17)!=7 || ldp_get(r,6)!=2 ? 0 :
  kind==2 ? (ldp_get(r,14)== -1 && ldp_get(r,13)==0 && iterate(ldm_zero_byte_step,1088,1,r+4096)==1 ? 1 : 0) :
  let p=r+5120 in ldp_get(r,13)==17 && ldp_get(r,14)==1 && ldp_get(p,0)==1 &&
    ldp_get(p,2)==19 && ldp_get(p,3)==0 && ldp_get(p,4)==19 && ldp_get(p,5)==0 && ldp_get(p,6)==19 && ldp_get(p,7)==1 ? 1 : 0;
/// Bind current capture through exact library.
effect(mmap) fn lat_bind(c:int,r:int)->int =
  ldat_bind(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),r,lpg_ctx(c,4));
/// Verify exact stored receipt against unchanged capture inputs.
effect(mmap) fn lat_verify(c:int,r:int)->int =
  ldat_verify(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),r,lpg_ctx(c,4));
/// Mutate one header field in scratch and require whole receipt remains invalid/zero.
effect(mmap) fn lat_header_mut(ok:int,i:int,c:int,kind:int)->int =
  ok!=1 ? 0 : let input=lpg_ctx(c,5),r=lpg_ctx(c,7) in
  let slot=i==0 ? 1 : i==1 ? 3 : i==2 ? 26 : i==3 ? 27 : i==4 ? 28 : i==5 ? 29 :
    i==6 ? 30 : i==7 ? 31 : i==8 ? 2 : i==9 ? 5 : i==10 ? 7 : i==11 ? 13 : 11 in
  let orig=ldp_get(input,slot),value=i==5 ? 9 : i==8 ? 137 : i==9 || i==10 ? orig-1 :
    i==11 ? (kind==1 ? 64 : 0) : i==12 ? (kind==1 ? -1 : 1) : i==7 ? 1 : 0 in
  let z=buf_set_u64(input,slot*8,value) in
  let rc=lat_bind(c+(z&0),r) in let back=buf_set_u64(input,slot*8,orig) in
  rc!=(i==5 || i==8 ? 21 : 20) || iterate(ldm_zero_byte_step,8192,1,r+(back&0))!=1 ? 0 : 1;
/// Mutate one raw capture byte and require fail-closed receipt without touching original file.
effect(mmap) fn lat_raw_mut(ok:int,i:int,c:int)->int =
  ok!=1 ? 0 : let input=lpg_ctx(c,5),r=lpg_ctx(c,7),row=i==0 ? ldat_source_row(input,1) : i==3 ? ldat_stage_row(input,2) : input in
  let slot=i==0 || i==3 ? 2 : i==1 ? 16 : i==2 ? 20 : i==4 ? 4 : i==5 ? 6 : 8,
    p=ldp_get(row,slot),v=buf_byte(p,0) in
  let z=buf_set_byte(p,0,v^1) in
  let rc=lat_bind(c+(z&0),r) in let back=buf_set_byte(p,0,v) in
  rc==20 && iterate(ldm_zero_byte_step,8192,1,r+(back&0))==1 ? 1 : 0;
/// Both sampled source reads changed equally cannot impersonate declared snapshot.
effect(mmap) fn lat_both_mut(c:int)->int =
  let row=ldat_source_row(lpg_ctx(c,5),1),a=ldp_get(row,0),b=ldp_get(row,2),v=buf_byte(a,0),x=buf_byte(b,0),r=lpg_ctx(c,7) in
  let z=buf_set_byte(a,0,v^1)+buf_set_byte(b,0,x^1) in
  let rc=lat_bind(c+(z&0),r) in let back=buf_set_byte(a,0,v)+buf_set_byte(b,0,x) in
  rc==20 && iterate(ldm_zero_byte_step,8192,1,r+(back&0))==1 ? 1 : 0;
/// Same changed stage manifest content on both samples still rejects raw digest mismatch.
effect(mmap) fn lat_manifest_mut(c:int)->int =
  let input=lpg_ctx(c,5),a=ldp_get(input,18),b=ldp_get(input,20),v=buf_byte(a,0),x=buf_byte(b,0),r=lpg_ctx(c,7) in
  let q=v==48 ? 49 : 48,z=buf_set_byte(a,0,q)+buf_set_byte(b,0,q) in
  let rc=lat_bind(c+(z&0),r) in let back=buf_set_byte(a,0,v)+buf_set_byte(b,0,x) in
  rc==20 && iterate(ldm_zero_byte_step,8192,1,r+(back&0))==1 ? 1 : 0;
/// Identically changed sampled seed/stage bytes still reject their declared digest.
effect(mmap) fn lat_stack_both(ok:int,i:int,c:int)->int =
  ok!=1 ? 0 : let input=lpg_ctx(c,5),row=i==0 ? input : ldat_stage_row(input,2),a=ldp_get(row,i==0 ? 14 : 0),
    b=ldp_get(row,i==0 ? 16 : 2),r=lpg_ctx(c,7),v=buf_byte(a,0),x=buf_byte(b,0) in
  let z=buf_set_byte(a,0,v^1)+buf_set_byte(b,0,x^1) in
  let rc=lat_bind(c+(z&0),r) in let back=buf_set_byte(a,0,v)+buf_set_byte(b,0,x) in
  rc==20 && iterate(ldm_zero_byte_step,8192,1,r+(back&0))==1 ? 1 : 0;
/// Mutate actual root argument identity without touching declared source files.
effect(mmap) fn lat_argv_root(c:int)->int =
  let input=lpg_ctx(c,5),b=ldp_get(input,4),n=ldp_get(input,5),r=lpg_ctx(c,7) in
  let a=ldat_find(b,0,n,0)+1,p=ldat_find(b,a,n,0)+1 in
  p>=n ? 0 : let v=buf_byte(b,p),z=buf_set_byte(b,p,v^1) in
  let rc=lat_bind(c+(z&0),r) in let restore=buf_set_byte(b,p,v) in
  rc==20 && iterate(ldm_zero_byte_step,8192,1,r+(restore&0))==1 ? 1 : 0;
/// Mutate actual successful artifact magic/content; exact stdout digest must bind raw bytes.
effect(mmap) fn lat_art_mut(ok:int,i:int,c:int)->int =
  ok!=1 ? 0 : let input=lpg_ctx(c,5),p=ldp_get(input,12),off=i==0 ? 0 : 64,r=lpg_ctx(c,7),
    v=buf_byte(p,off),z=buf_set_byte(p,off,v^1) in
  let rc=lat_bind(c+(z&0),r) in let restore=buf_set_byte(p,off,v) in
  rc==20 && iterate(ldm_zero_byte_step,8192,1,r+(restore&0))==1 ? 1 : 0;
/// Unknown exact failure stderr cannot create any selected module/point.
effect(mmap) fn lat_unknown(c:int)->int =
  let input=lpg_ctx(c,5),r=lpg_ctx(c,7),a=ldp_get(input,10),n=ldp_get(input,11),t=lpg_ctx(c,13) in
  let z=buf_set_u64(t,0,7597137617871990645)+buf_set_u64(t,8,8245935278256784756)+buf_set_u64(t,16,25610)+
    buf_set_u64(input,80,t)+buf_set_u64(input,88,18) in
  let rc=lat_bind(c+(z&0),r),verify=lat_verify(c,lpg_ctx(c,6)) in let back=buf_set_u64(input,80,a)+buf_set_u64(input,88,n) in
  rc==0 && verify==20 && ldp_get(r,1)==3 && ldp_get(r,14)== -1 && ldp_get(r+5120,0)==0 && ldp_get(r,15)==0+(back&0) ? 1 : 0;
/// Exact receipt and attempt ID tampering cannot verify.
effect(mmap) fn lat_receipt_mut(c:int)->int =
  let r=lpg_ctx(c,6),input=lpg_ctx(c,5),v=buf_byte(r,513),z=buf_set_byte(r,513,v^1) in
  let rc=lat_verify(c+(z&0),r) in let back=buf_set_byte(r,513,v) in
  rc!=20 || lat_verify(c+(back&0),r)!=0 ? 0 :
  let id=ldp_get(input,1),z=buf_set_u64(input,8,id+1) in
  let bad=lat_verify(c+(z&0),r) in let restore=buf_set_u64(input,8,id) in
  bad==20 && lat_verify(c+(restore&0),r)==0 ? 1 : 0;
/// Same URI/version/bytes reopened changes epoch and invalidates receipt.
effect(mmap) fn lat_stale(c:int,kind:int)->int =
  let mi=lpg_ctx(c,8)+256,uri=ldp_get(mi,0),u=ldp_get(mi,1),cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),tok=lpg_ctx(c,9)+2048,tn=lat_token(tok,kind,0) in
  lsc_close(cache,uri,u)!=0 || lsc_open(cache,uri,u,1,tok,tn,lpg_ctx(c,1))!=0 || lsb_mark(bar,cache,uri,u)!=1 ? 0 :
  lat_verify(c,lpg_ctx(c,6))==19 && lat_bind(c,lpg_ctx(c,7))==19 &&
    iterate(ldm_zero_byte_step,8192,1,lpg_ctx(c,7))==1 ? 1 : 0;
/// Run bounded exact result tests and all no-authority mutations for one local capture.
effect(openat,read,close,mmap,write) fn lat_case(dir:int,exe:int,kind:int,emit:int)->int =
  let c=sys_mmap_rw(4096) in c<=0 || lat_prepare(c,dir,exe,kind)!=1 ? 31 :
  let r=lpg_ctx(c,6),q=lpg_ctx(c,7),cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),m=lpg_ctx(c,3),t=lpg_ctx(c,12)+512 in
  s256f_digest_buf(cache,lsc_cache_bytes(),t)!=0 || s256f_digest_buf(bar,4096,t+32)!=0 || s256f_digest_buf(m,ldm_manifest_bytes(),t+64)!=0 ? 32 :
  lat_bind(c,r)!=0 || lat_shape(r,kind)!=1 || lat_bind(c,q)!=0 || lsc_equal(r,q,8192)!=1 || lat_verify(c,r)!=0 ? 33 :
  emit!=0 ? (sys_write(1,r,8192)==8192 ? 0 : 201) :
  iterate(lat_header_mut,13,1,c,kind)!=1 ? 34 : iterate(lat_raw_mut,7,1,c)!=1 ? 35 :
  lat_both_mut(c)!=1 || lat_manifest_mut(c)!=1 || iterate(lat_stack_both,2,1,c)!=1 || lat_argv_root(c)!=1 ||
    (kind==2 && iterate(lat_art_mut,2,1,c)!=1) ? 36 :
  (kind==1 && lat_unknown(c)!=1) || lat_receipt_mut(c)!=1 ? 37 :
  s256f_digest_buf(cache,lsc_cache_bytes(),t+96)!=0 || s256f_digest_buf(bar,4096,t+128)!=0 || s256f_digest_buf(m,ldm_manifest_bytes(),t+160)!=0 ||
    lsc_equal(t,t+96,96)!=1 ? 38 :
  lat_stale(c,kind)!=1 ? 39 : 0;
/// Test-only exact capture gate; optional receipt emission for independent local oracle.
effect(openat,read,close,mmap,write,exit_group) fn attempt_main()->int =
  cli_argc()!=4 && cli_argc()!=5 ? sys_exit(201) :
  let a=cli_argv_ptr(1),b=cli_argv_ptr(2),exe=cli_argv_ptr(3),em=cli_argc()==5 ? buf_byte(cli_argv_ptr(4),0)-48 : 0 in
  em==1 ? sys_exit(lat_case(a,exe,1,1)) : em==2 ? sys_exit(lat_case(b,exe,2,1)) : em!=0 ? sys_exit(201) :
  let f=lat_case(a,exe,1,0) in f!=0 ? sys_exit(f) :
  let s=lat_case(b,exe,2,0) in s!=0 ? sys_exit(s+40) :
  let q=sys_write(1,"GS_LSP_COMPILER_ATTEMPT=PASS_ACTUAL_FAILURE_SUCCESS_PREPOST_STACK_ARGV_STALE_NO_INVENTORY\n",90) in sys_exit(q==90 ? 0 : 201);
