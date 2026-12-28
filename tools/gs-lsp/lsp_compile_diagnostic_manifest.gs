import "tools/gs-lsp/lsp_compiler_diagnostic_receipt.gs"

// Inert LOCAL compile manifest over an explicit caller-certified transitive
// source graph. No compiler dependency discovery/hosted or live proof claim.
// Up to four authoritative cache snapshots: exact sorted opaque compiler paths,
// unique URIs, root index and adjacency masks, all declared nodes reachable.
// Manifest20480 bytes: schema,count,root,compile id,session,generation,policy1;
// edge masks slots8..11; compiler SHA+128, seal+160; four 4096-byte tickets
// starting+4096. Bind each exact path/URI/source version/epoch/raw SHA.
// Full manifest validity requires every declared source CURRENT, not only
// diagnostic target. Closed/missing dependency has no disk fallback.
// Receipt1024 binds manifest seal+raw stderr SHA, exactly one module match;
// selected strict point receipt+512. Unknown/malformed/stale no range.
// Caller supplies exact complete graph and trusted local compile output;
// not an authenticated compiler invocation or discovered global closure.
// All buffers distinct; work640000 bytes. No live editor/compiler dispatch.

/// Return fixed manifest and local work sizes.
fn ldm_manifest_bytes()->int = 20480;
/// Return required caller scratch extending the existing diagnostic work region.
fn ldm_work_bytes()->int = 640000;
/// Return an exact fixed member source ticket pointer.
fn ldm_ticket(m:int,i:int)->int = m+4096+i*4096;
/// Compare one unsigned opaque path byte lexicographically.
fn ldm_cmp_step(rc:int,i:int,a:int,b:int)->int =
  rc!=0 ? rc : let x=buf_byte(a,i)&255,y=buf_byte(b,i)&255 in x<y ? -1 : x>y ? 1 : 0;
/// Require strictly increasing exact compiler path bytes, no normalization guess.
fn ldm_path_less(a:int,b:int)->int =
  let n=ldp_get(a,7),m=ldp_get(b,7),k=n<m ? n : m in
  let rc=iterate(ldm_cmp_step,k,0,a+1280,b+1280) in
  rc<0 || (rc==0 && n<m) ? 1 : 0;
/// Reject any prior module with the exact same opaque URI.
fn ldm_uri_unique_step(ok:int,i:int,m:int,t:int)->int =
  ok==0 ? 0 :
  let p=ldm_ticket(m,i),u=ldp_get(t,6) in u==ldp_get(p,6) && lsc_equal(t+256,p+256,u)==1 ? 0 : 1;
/// Verify exact per-source ticket shape/compile identity and canonical ordering.
effect(mmap) fn ldm_ticket_step(ok:int,i:int,m:int,w:int)->int =
  ok==0 ? 0 : let t=ldm_ticket(m,i) in
  ldp_ticket_valid(t,w)!=1 || ldp_get(t,8)!=ldp_get(m,3) || ldp_get(t,1)!=ldp_get(m,4) ||
  ldp_get(t,2)!=ldp_get(m,5) || lsc_equal(t+160,m+128,32)!=1 ? 0 :
  i>0 && ldm_path_less(ldm_ticket(m,i-1),t)!=1 ? 0 :
  iterate(ldm_uri_unique_step,i,1,m,t);
/// Ensure each adjacency mask refers solely to declared module indices.
fn ldm_edge_step(ok:int,i:int,m:int,count:int)->int =
  let bits=ldp_get(m,8+i) in
  ok!=0 && bits>=0 && (i<count ? bits<(1<<count) : bits==0) ? 1 : 0;
/// Expand one reachable declared module by its exact adjacency mask.
fn ldm_expand_step(mask:int,i:int,m:int)->int =
  (mask&(1<<i))!=0 ? mask|ldp_get(m,8+i) : mask;
/// Expand bounded reachability once over the entire declared graph.
fn ldm_expand_round(mask:int,i:int,m:int,count:int)->int =
  iterate(ldm_expand_step,count,mask,m);
/// Require complete reachability within the provided declared graph, cycles bounded.
fn ldm_graph(m:int,count:int,root:int)->int =
  count<=0 || count>4 || root<0 || root>=count ||
  iterate(ldm_edge_step,4,1,m,count)!=1 ? 0 :
  iterate(ldm_expand_round,count,1<<root,m,count)==(1<<count)-1 ? 1 : 0;
/// Recompute complete manifest seal over all fixed ticket bytes.
effect(mmap) fn ldm_digest(m:int,w:int,out:int)->int =
  let tmp=w+600000,copied=buf_copy(tmp,m,20480) in
  let z=iterate(ldp_zero_step,4,0,tmp+160+(copied&0)) in
  s256f_digest_buf(tmp+(z&0),20480,out)==0 ? 1 : 0;
/// Verify canonical zero padding and unused source ticket bytes.
fn ldm_zero_byte_step(ok:int,i:int,p:int)->int = ok!=0 && (buf_byte(p,i)&255)==0 ? 1 : 0;
/// Clear individual source publication flag when the whole manifest bind fails.
fn ldm_drop_step(z:int,i:int,m:int)->int = z+(buf_set_u64(ldm_ticket(m,i),0,0)&0);
/// Fail closed without any independently ready partial member ticket.
fn ldm_drop(m:int,status:int)->int =
  m<=0 ? status : status+((buf_set_u64(m,0,0)+iterate(ldm_drop_step,4,0,m))&0);
/// Validate the exact declared compile manifest before receipt association.
effect(mmap) fn ldm_shape(m:int,w:int)->int =
  m<=0 || w<=0 ? 0 :
  let count=ldp_get(m,1),root=ldp_get(m,2) in
  ldp_get(m,0)!=1 || ldp_get(m,3)<=0 || ldp_get(m,4)<=0 || ldp_get(m,5)<=0 ||
  ldp_get(m,6)!=1 || ldp_get(m,7)!=0 || ldp_get(m,12)!=0 || ldp_get(m,13)!=0 ||
  ldp_get(m,14)!=0 || ldp_get(m,15)!=0 || iterate(ldp_nonzero_step,32,0,m+128)!=1 ||
  ldm_graph(m,count,root)!=1 ? 0 :
  iterate(ldm_zero_byte_step,3904,1,m+192)!=1 ||
  iterate(ldm_zero_byte_step,(4-count)*4096,1,ldm_ticket(m,count))!=1 ? 0 :
  iterate(ldm_ticket_step,count,1,m,w)!=1 ? 0 :
  ldm_digest(m,w,w+620480)!=1 || lsc_equal(m+160,w+620480,32)!=1 ? 0 : 1;
/// Revalidate one current exact source in the complete declared graph.
effect(mmap) fn ldm_current_step(ok:int,i:int,m:int,bar:int,cache:int,w:int)->int =
  ok!=0 && ldp_current(bar,cache,ldm_ticket(m,i),w)==1 ? 1 : 0;
/// Require every declared transitive snapshot current, not just diagnostic target.
effect(mmap) fn ldm_current(bar:int,cache:int,m:int,w:int)->int =
  ldm_shape(m,w)!=1 ? 0 :
  iterate(ldm_current_step,ldp_get(m,1),1,m,bar,cache,w);
/// Bind one exact source ticket and adjacency row from caller-declared inputs.
effect(mmap) fn ldm_bind_step(rc:int,i:int,m:int,bar:int,cache:int,input:int,w:int)->int =
  rc!=0 ? rc :
  let row=input+256+i*64,bits=ldp_get(row,4),count=ldp_get(m,1),tmp=w+620544 in
  bits<0 || bits>=(1<<count) ? 20 :
  let z=buf_set_u64(m,(8+i)*8,bits)+buf_set_u64(tmp,0,ldp_get(row,0))+
    buf_set_u64(tmp,8,ldp_get(row,1))+buf_set_u64(tmp,16,ldp_get(row,2))+
    buf_set_u64(tmp,24,ldp_get(row,3))+buf_set_u64(tmp,32,ldp_get(input,2))+
    buf_set_u64(tmp,40,ldp_get(input,3)) in
  ldp_bind(bar,cache,tmp+(z&0),ldm_ticket(m,i),w);
/// Capture exact bounded declared transitive graph before local compilation.
/// Input header count,root,compiler SHA pointer,compile id; rows+256 stride64:
/// URI ptr/len, opaque compiler path ptr/len, adjacency mask.
effect(mmap) fn ldm_bind(bar:int,cache:int,input:int,m:int,w:int)->int =
  m<=0 || w<=0 ? 201 :
  let cleared=iterate(ldp_zero_step,2560,0,m) in input<=0 ? 201+(cleared&0) :
  let count=ldp_get(input,0),root=ldp_get(input,1),compiler=ldp_get(input,2),cid=ldp_get(input,3) in
  count<=0 || count>4 || root<0 || root>=count || compiler<=0 || cid<=0 ||
  iterate(ldp_nonzero_step,32,0,compiler)!=1 ? 20+(cleared&0) :
  lsb_valid(bar,cache)!=1 ? 19 :
  let z=buf_set_u64(m,8,count)+buf_set_u64(m,16,root)+buf_set_u64(m,24,cid)+
    buf_set_u64(m,32,lsb_get(bar,0))+buf_set_u64(m,40,lsb_get(bar,1))+buf_set_u64(m,48,1)+buf_copy(m+128,compiler,32) in
  let rc=iterate(ldm_bind_step,count,0,m+(z&0),bar,cache,input,w) in rc!=0 ? ldm_drop(m,rc) :
  let ready=buf_set_u64(m,0,1) in
  ldm_digest(m+(ready&0),w,w+620480)!=1 ? ldm_drop(m,201) :
  let seal=buf_copy(m+160,w+620480,32) in
  ldm_shape(m+(seal&0),w)!=1 ? ldm_drop(m,20) :
  ldm_current(bar,cache,m,w)!=1 ? ldm_drop(m,19) : 0;
/// Associate one exact typed stderr receipt only to its declared source module.
effect(mmap) fn ldm_assoc_step(acc:int,i:int,m:int,log:int,n:int,w:int,r:int)->int =
  let tmp=w+623000,rc=ldp_receipt(ldm_ticket(m,i),log,n,tmp,w) in
  ldp_get(tmp,0)!=1 || (rc!=17 && rc!=18 && rc!=21) ? acc+(buf_set_u64(r,48,1)&0) :
  rc==21 ? acc :
  let count=ldp_get(r,5)+1 in
  count!=1 ? acc+(buf_set_u64(r,40,count)+buf_set_u64(r,48,1)&0) :
  let z=buf_copy(r+512,tmp,512)+buf_set_u64(r,8,rc)+buf_set_u64(r,16,i)+buf_set_u64(r,40,count) in acc+(z&0);
/// Create exact manifest-bound diagnostic receipt for one complete local stderr.
effect(mmap) fn ldm_receipt(m:int,log:int,n:int,r:int,w:int)->int =
  r<=0 || w<=0 ? 201 :
  let cleared=iterate(ldp_zero_step,128,0,r) in
  log<=0 || n<=0 || n>65536 ? 201+(cleared&0) :
  ldm_shape(m,w)!=1 ? 20 :
  let init=buf_set_u64(r,8,21)+buf_set_u64(r,16,-1) in
  let q=iterate(ldm_assoc_step,ldp_get(m,1),0,m,log,n,w,r+(init&0)) in
  let bad=ldp_get(r,6)!=0 || ldp_get(r,5)>1 in
  let z=bad ? (buf_set_u64(r,8,20)+buf_set_u64(r,16,-1)+iterate(ldp_zero_step,64,0,r+512)) : 0 in
  let a=buf_set_u64(r,24,ldp_get(m,3))+buf_set_u64(r,32,n)+buf_copy(r+128,m+160,32) in
  s256f_digest_buf(log,n,r+160+((q+z+a)&0))!=0 ? 201 :
  ldp_get(r,1)+(buf_set_u64(r,0,1)&0);
/// Explicitly suppress any range and selected module on failed manifest projection.
fn ldm_no_range(out:int,status:int)->int =
  ldp_no_range(out,status)+(out>0 ? buf_set_u64(out,56,-1)&0 : 0);
/// Revalidate all declared source identities and exact raw receipt, then project point.
effect(mmap) fn ldm_project(bar:int,cache:int,m:int,r:int,log:int,n:int,w:int,out:int)->int =
  w<=0 || out<=0 ? 201 :
  let reset=ldm_no_range(out,20) in
  ldm_shape(m,w)!=1 ? 20+(reset&0) :
  ldm_current(bar,cache,m,w)!=1 ? ldm_no_range(out,19) :
  r<=0 || ldp_get(r,0)!=1 ? 20 :
  let again=w+621000,rc=ldm_receipt(m,log,n,again,w) in
  ldp_get(again,0)!=1 || lsc_equal(r,again,1024)!=1 ? 20 :
  rc!=17 ? ldm_no_range(out,rc) :
  let i=ldp_get(r,2),count=ldp_get(m,1) in i<0 || i>=count ? 20 :
  let result=ldp_project(bar,cache,ldm_ticket(m,i),r+512,log,n,w,out) in
  result!=17 ? ldm_no_range(out,result) :
  ldm_current(bar,cache,m,w)!=1 ? ldm_no_range(out,19) :
  17+(buf_set_u64(out,56,i)&0);
/// Append exact manifest diagnostic JSON literal to shared checked writer.
fn ldm_lit(w:int,id:int)->int =
  id==1 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,7811898643973352816)+buf_set_u64(w+512,24,8029468853725834597)+buf_set_u64(w+512,32,7953758458621817971)+buf_set_u64(w+512,40,3564088332309063273)+buf_set_u64(w+512,48,8463496752511724578)+buf_set_u64(w+512,56,8102082850993087091)+buf_set_u64(w+512,64,7953758410449773669)+buf_set_u64(w+512,72,7526464356023101033)+buf_set_u64(w+512,80,63918612755041) in law_append(w+(z&0),w+512,86)) :
  id==2 ? (let z=buf_set_u64(w+512,0,7308345369542074924)+buf_set_u64(w+512,8,4189042980279970143) in law_append(w+(z&0),w+512,16)) :
  id==3 ? (let z=buf_set_u64(w+512,0,8029468853725831724)+buf_set_u64(w+512,8,63919371154547) in law_append(w+(z&0),w+512,14)) :
  id==4 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,7811898643973352816)+buf_set_u64(w+512,24,8029468853725834597)+buf_set_u64(w+512,32,7953758458621817971)+buf_set_u64(w+512,40,3564088332309063273)+buf_set_u64(w+512,48,8463496752511724578)+buf_set_u64(w+512,56,7020388843504935539)+buf_set_u64(w+512,64,8224184395756826736)+buf_set_u64(w+512,72,8461764669280317025)+buf_set_u64(w+512,80,8219756) in law_append(w+(z&0),w+512,83)) :
  id==5 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,7811898643973352816)+buf_set_u64(w+512,24,8029468853725834597)+buf_set_u64(w+512,32,7953758458621817971)+buf_set_u64(w+512,40,3564088332309063273)+buf_set_u64(w+512,48,8463496752511724578)+buf_set_u64(w+512,56,7809651266681447027)+buf_set_u64(w+512,64,7453001576172233317)+buf_set_u64(w+512,72,9037717803842019941) in law_append(w+(z&0),w+512,80)) :
  id==6 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,7811898643973352816)+buf_set_u64(w+512,24,8029468853725834597)+buf_set_u64(w+512,32,7953758458621817971)+buf_set_u64(w+512,40,3564088332309063273)+buf_set_u64(w+512,48,8463496752511724578)+buf_set_u64(w+512,56,7022922066755723891)+buf_set_u64(w+512,64,7021712341974935916)+buf_set_u64(w+512,72,7815273924335593326)+buf_set_u64(w+512,80,32108) in law_append(w+(z&0),w+512,82)) :
  id==7 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,7811898643973352816)+buf_set_u64(w+512,24,8029468853725834597)+buf_set_u64(w+512,32,7953758458621817971)+buf_set_u64(w+512,40,3564088332309063273)+buf_set_u64(w+512,48,8463496752511724578)+buf_set_u64(w+512,56,7526748011481408115)+buf_set_u64(w+512,64,7166460029768920415)+buf_set_u64(w+512,72,7453001576172233320)+buf_set_u64(w+512,80,9037717803842019941) in law_append(w+(z&0),w+512,88)) :
  law_fail(w);
/// Render explicit no-location status with null range.
fn ldm_render_unknown(w:int,status:int)->int =
  ldm_lit(w,status==18 ? 4 : status==19 ? 5 : status==21 ? 7 : 6);
/// Render manifest-bound diagnostic envelope after complete transitive revalidation.
/// Input log pointer and length; nested diagnostic remains a zero-width point.
effect(mmap) fn ldm_render(bar:int,cache:int,m:int,r:int,input:int,w:int,out:int,cap:int)->int =
  input<=0 || w<=0 ? -1 :
  let log=ldp_get(input,0),n=ldp_get(input,1),p=w+624000,writer=w+634000,stage=w+628000 in
  let status=ldm_project(bar,cache,m,r,log,n,w,p) in
  status!=17 ? law_finish(ldm_render_unknown(law_init(writer,out,cap),status)) :
  let i=ldp_get(p,7),len=ldp_render(bar,cache,ldm_ticket(m,i),r+512,input,w,stage,4096) in
  len<=0 ? len : let q=law_init(writer,out,cap) in
  let a=law_hash(ldm_lit(q,1),m+160) in let b=law_decimal(ldm_lit(a,2),i) in
  let c=law_byte(law_append(ldm_lit(b,3),stage,len),125) in let size=law_finish(c) in
  size<0 ? -1 : ldm_current(bar,cache,m,w)!=1 ||
  s256f_digest_buf(log,n,w+620512)!=0 || lsc_equal(r+160,w+620512,32)!=1 ? -2+(law_fail(c)&0) : size;
