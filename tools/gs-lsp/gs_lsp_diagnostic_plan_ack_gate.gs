import "tools/gs-lsp/lsp_diagnostic_plan_ack.gs"
import "tools/gs-lsp/gs_lsp_diagnostic_publication_gate.gs"

// Native synthetic ACK fixtures layered on exact prior publication conformance.
// No LSP traffic, host/editor sends, executable actions, or auto-application.

/// Access local acknowledgment state.
fn laa_s(c:int)->int = lpg_ctx(c,32);
/// Access nonaliasing ACK work arena.
fn laa_w(c:int)->int = lpg_ctx(c,33);
/// Access candidate local batch.
fn laa_b(c:int)->int = lpg_ctx(c,34);
/// Access group ACK fixture by ordinal.
fn laa_a(c:int,i:int)->int = lpg_ctx(c,35+i);
/// Access state copy for byte-exact reject/no-change tests.
fn laa_old(c:int)->int = lpg_ctx(c,37);
/// Access retained committed receipt copy.
fn laa_saved(c:int)->int = lpg_ctx(c,38);
/// Query synthetic committed receipt, never delivery or editor authority.
effect(mmap) fn laa_active(c:int)->int =
  ldaa_active(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),laa_s(c),laa_w(c));
/// Offer candidate through exact dependency snapshot.
effect(mmap) fn laa_offer(c:int,b:int)->int =
  ldaa_offer(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),b,laa_s(c),laa_w(c));
/// Receive only synthetic exact group acknowledgment in the local fixture.
effect(mmap) fn laa_receive(c:int,a:int)->int =
  ldaa_receive(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),a,laa_s(c),laa_w(c));
/// Save exact state before duplicate or invalid receipt; assert entire byte identity.
fn laa_save(c:int)->int = buf_copy(laa_old(c),laa_s(c),28672);
/// Assert whole local state unchanged.
fn laa_same(c:int)->int = lsc_equal(laa_old(c),laa_s(c),28672);
/// Validate one absent group/ack sentinel field.
fn laa_dash(b:int,t:int,i:int)->int =
  ldp_get(t,i*2+1)-ldp_get(t,i*2)==1 && buf_byte(b,ldp_get(t,i*2))==45 ? 1 : 0;
/// Compare independent exact group and synthetic ACK SHA256 oracle.
effect(mmap) fn laa_expected_group(ok:int,i:int,c:int,b:int,t:int)->int =
  ok!=1 ? 0 : let a=laa_a(c,i),dg=t+128,actual=t+160,bb=laa_b(c) in
  i>=ldp_get(bb,1) ? (laa_dash(b,t,i+2)==1 && laa_dash(b,t,i+4)==1 ? 1 : 0) :
  lpg_field_hex(b,t,i+2,dg,32)!=32 || lsc_equal(dg,ldaa_group(bb,i)+288,32)!=1 ||
    ldaa_ack_make(bb,i,a,laa_w(c))!=0 || s256f_digest_buf(a,512,actual)!=0 ||
    lpg_field_hex(b,t,i+4,dg,32)!=32 || lsc_equal(dg,actual,32)!=1 ? 0 : 1;
/// Consume exactly one independent canonical batch/group/ACK digest oracle row.
effect(mmap) fn laa_expected(c:int,bid:int)->int =
  let b=lpg_ctx(c,40),n=ldp_get(c,51),lo=ldp_get(c,50),hi=lpg_find(b,lo,n,10),t=lpg_ctx(c,41) in
  lo>=n || hi>=n || iterate(lpg_fields_step,6,lo,b,hi,t,6)!=hi+1 || lpg_num(b,t,0)!=bid ||
    lpg_field_hex(b,t,1,t+128,32)!=32 || lsc_equal(t+128,laa_b(c)+224,32)!=1 ||
    iterate(laa_expected_group,2,1,c,b,t)!=1 ? 0 :
  1+(buf_set_u64(c,400,hi+1)&0);
/// Build candidate, check independent digest and group ACKs, then offer.
effect(mmap) fn laa_offer_id(c:int,bid:int,want:int)->int =
  ldaa_build(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),bid,laa_b(c),laa_w(c))!=0 ? 0 :
  laa_expected(c,bid)!=1 ? 0 : laa_offer(c,laa_b(c))==want ? 1 : 0;
/// Reject an exact distinct ACK field mutation with all state bytes unchanged.
effect(mmap) fn laa_mut_step(ok:int,i:int,c:int)->int =
  ok==0 ? 0 : let a=laa_a(c,0),t=lpg_ctx(c,39),z=buf_copy(t,a,512) in
  let off=i==0 ? 16 : i==1 ? 24 : i==2 ? 32 : i==3 ? 40 : i==4 ? 48 : i==5 ? 56 :
    i==6 ? 64 : i==7 ? 72 : i==8 ? 128 : i==9 ? 160 : i==10 ? 192 : i==11 ? 224 : i==12 ? 256 : 511 in
  let q=buf_set_byte(t,off,buf_byte(t,off)^1) in
  laa_receive(c+(z&0),t+(q&0))==20 && laa_same(c)==1 ? 1 : 0;
/// First two-group partial preview: reverse order, duplicate, invalid, then complete local receipt.
effect(mmap) fn laa_first(c:int)->int =
  let s=laa_s(c),b=laa_b(c),a=laa_a(c,0),d=laa_a(c,1),w=laa_w(c) in
  ldaa_init(s,ldp_get(lpg_ctx(c,28),0),w)!=0 || laa_offer_id(c,1001,17)!=1 ||
    ldp_get(b,1)!=2 || ldp_get(b,3)!=1 || ldp_get(ldaa_group(b,0),2)!=1 ||
    ldp_get(ldaa_group(b,1),2)!=1 || laa_active(c)!=0 ? 81 :
  laa_receive(c,d)!=21 || ldp_get(s,4)!=2 || ldp_get(s,7)!=0 || laa_active(c)!=0 ? 82 :
  let q=laa_save(c) in
  laa_receive(c+(q&0),d)!=18 || laa_same(c)!=1 || iterate(laa_mut_step,14,1,c)!=1 ||
    laa_offer(c,b)!=18 || laa_same(c)!=1 ? 83 :
  ldaa_build(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),9999,laa_saved(c),w)!=0 ||
    laa_offer(c,laa_saved(c))!=20 || laa_same(c)!=1 ? 83 :
  let t=laa_saved(c),v=buf_set_byte(t,225,buf_byte(t,225)^1) in
  laa_offer(c,t+(v&0))!=20 || laa_same(c)!=1 ? 83 :
  laa_receive(c,a)!=22 || ldp_get(s,4)!=3 || ldp_get(s,7)!=1 || lsc_equal(laa_active(c),b,8192)!=1 ? 84 :
  let z=laa_save(c),k=buf_copy(laa_saved(c),laa_active(c),8192) in
  laa_receive(c+((z+k)&0),a)!=18 || laa_same(c)!=1 || laa_offer(c,b)!=18 || laa_same(c)!=1 ? 85 :
  laa_offer_id(c,1002,17)!=1 || laa_receive(c,d)!=21 || ldp_get(s,7)!=1 ||
    lsc_equal(laa_active(c),laa_saved(c),8192)!=1 ? 86 :
  let t=lpg_ctx(c,39),q=buf_copy(t,a,512),v=buf_set_u64(t,8,1001) in
  let before=laa_save(c) in laa_receive(c+((q+v+before)&0),t)!=19 ? 87 :
  laa_same(c)!=1 ? 87 : 0;
/// A new partial dep-only plan makes earlier pending batch stale, with no partial commit.
effect(mmap) fn laa_dep(c:int)->int =
  let s=laa_s(c),b=laa_b(c),q=laa_save(c) in
  ldaa_build(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),1002,b,laa_w(c))!=0 ||
    laa_offer(c+(q&0),b)!=20 || laa_same(c)!=1 ? 88 :
  laa_active(c)!=0 || laa_receive(c,laa_a(c,0))!=19 || ldp_get(s,3)!=3 ||
    ldp_get(s,7)!=1 || lsc_equal(ldaa_slot(s,ldp_get(s,10)),laa_saved(c),8192)!=1 ? 88 :
  laa_offer_id(c,1003,17)!=1 || ldp_get(b,1)!=1 || ldp_get(b,2)!=2 ||
    ldp_get(ldaa_group(b,0),1)!=1 || ldp_get(ldaa_group(b,0),2)!=1 ? 89 :
  let q=laa_save(c),t=lpg_ctx(c,39),k=buf_copy(t,laa_a(c,0),512),v=buf_set_u64(t,16,1) in
  laa_receive(c+((q+k+v)&0),t)!=20 || laa_same(c)!=1 ? 90 :
  laa_receive(c,laa_a(c,0))!=22 || ldp_get(s,7)!=2 || lsc_equal(laa_active(c),b,8192)!=1 ? 91 :
  0+(buf_copy(laa_saved(c),laa_active(c),8192)&0);
/// Unlocated-only partial failure is terminal no-groups, never a synthetic clear.
effect(mmap) fn laa_unknown(c:int)->int =
  let s=laa_s(c),b=laa_b(c) in
  laa_offer_id(c,1004,23)!=1 || ldp_get(b,1)!=0 || ldp_get(b,3)!=1 || ldp_get(b,9)<=0 ||
    ldp_get(s,3)!=4 || ldp_get(s,7)!=2 || laa_active(c)!=0 ||
    lsc_equal(ldaa_slot(s,ldp_get(s,10)),laa_saved(c),8192)!=1 ? 92 :
  let z=laa_save(c) in
  laa_offer(c+(z&0),b)!=18 || laa_same(c)!=1 || ldaa_ack_make(b,0,lpg_ctx(c,39),laa_w(c))!=20 ? 93 : 0;
/// Exact successful compiler artifact plan clears only after all local groups acknowledge.
effect(mmap) fn laa_clear(c:int)->int =
  let s=laa_s(c),b=laa_b(c),a=laa_a(c,0),d=laa_a(c,1) in
  laa_offer_id(c,1005,17)!=1 || ldp_get(b,1)!=2 || ldp_get(b,3)!=2 ||
    ldp_get(ldaa_group(b,0),2)!=2 || ldp_get(ldaa_group(b,1),2)!=2 ||
    ldp_get(ldaa_group(b,0),7)!=0 || ldp_get(ldaa_group(b,1),7)!=0 ? 94 :
  laa_receive(c,d)!=21 || ldp_get(s,7)!=2 || laa_active(c)!=0 ||
    lsc_equal(ldaa_slot(s,ldp_get(s,10)),laa_saved(c),8192)!=1 ? 95 :
  laa_receive(c,a)!=22 || ldp_get(s,7)!=3 || lsc_equal(laa_active(c),b,8192)!=1 ? 96 :
  let z=buf_copy(laa_saved(c),laa_active(c),8192),q=laa_save(c) in
  laa_receive(c+((z+q)&0),d)!=18 || laa_same(c)!=1 ? 97 : 0;
/// Bounded explicit abort, session monotonicity, close/reopen stale invalidation and seal tamper.
effect(mmap) fn laa_final(c:int)->int =
  let s=laa_s(c),b=laa_b(c),w=laa_w(c),cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),planner=lpg_ctx(c,5),m=lpg_ctx(c,3),meta=lpg_ctx(c,28) in
  laa_offer_id(c,1006,17)!=1 || laa_receive(c,laa_a(c,1))!=21 ||
    ldaa_abort(s,1006,w)!=24 || ldp_get(s,3)!=3 || ldp_get(s,7)!=3 || laa_active(c)!=0 ? 98 :
  let z=laa_save(c) in
  ldaa_abort(s+(z&0),1006,w)!=18 || laa_receive(c,laa_a(c,0))!=19 ||
    laa_offer(c,b)!=19 || ldaa_init(s,ldp_get(s,1),w)!=20 || laa_same(c)!=1 ? 99 :
  laa_offer_id(c,1007,17)!=1 || laa_receive(c,laa_a(c,0))!=21 || ldp_get(s,7)!=3 ? 100 :
  let u=ldp_get(meta,6),uri=lpg_ctx(c,11),v=ldp_get(meta,2),token=lpg_ctx(c,14),tn=ldp_get(meta,9),cw=lpg_ctx(c,1) in
  lsc_close(cache,uri,u)!=0 || laa_active(c)!=0 || laa_receive(c,laa_a(c,1))!=19 || ldp_get(s,3)!=3 ||
    ldp_get(s,7)!=3 || lsc_equal(ldaa_slot(s,ldp_get(s,10)),laa_saved(c),8192)!=1 ? 101 :
  lsc_open(cache,uri,u,v,token,tn,cw)!=0 || lsb_mark(bar,cache,uri,u)!=1 ||
    ldaa_current(bar,cache,m,planner,b,w)!=19 || laa_receive(c,laa_a(c,1))!=19 || laa_active(c)!=0 ? 102 :
  let q=laa_save(c),t=buf_set_u64(s,32,3) in
  ldaa_state_shape(s+((q+t)&0),w)!=0 || laa_receive(c,laa_a(c,1))!=20 ? 103 :
  let back=buf_copy(s,laa_old(c),28672),slot=ldaa_slot(s,ldp_get(s,10)),v=buf_byte(slot,225),r=buf_set_byte(slot,225,v^1) in
  ldaa_state_shape(s+((back+r)&0),w)!=0 || laa_active(c)!=0 ? 104 :
  let rr=buf_set_byte(slot,225,v),session=ldp_get(s,1) in
  ldaa_state_shape(s+(rr&0),w)!=1 || ldaa_init(s,session+1,w)!=0 ||
    ldp_get(s,2)!=0 || ldp_get(s,7)!=0 || laa_active(c)!=0 || ldaa_state_shape(s,w)!=1 ? 105 :
  let saved=laa_save(c) in
  laa_receive(c+(saved&0),laa_a(c,0))!=19 || laa_offer(c,b)!=20 || laa_same(c)!=1 ? 105 : 0;
/// Verify all local ACK operations leave cache/barrier/planner unchanged aside from explicit final fixture close/reopen.
effect(mmap) fn laa_each(c:int,id:int)->int =
  let cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),planner=lpg_ctx(c,5),t=lpg_ctx(c,42) in
  s256f_digest_buf(cache,lsc_cache_bytes(),t)!=0 || s256f_digest_buf(bar,4096,t+32)!=0 ||
    s256f_digest_buf(planner,20480,t+64)!=0 ? 106 :
  let rc=id==0 ? laa_first(c) : id==4 ? laa_dep(c) : id==5 ? laa_unknown(c) : id==14 ? laa_clear(c) : laa_final(c) in
  rc!=0 ? rc :
  s256f_digest_buf(planner,20480,t+96)!=0 || lsc_equal(t+64,t+96,32)!=1 ? 106 :
  id==30 ? 0 :
  s256f_digest_buf(cache,lsc_cache_bytes(),t+96)!=0 || s256f_digest_buf(bar,4096,t+128)!=0 ||
    lsc_equal(t,t+96,32)!=1 || lsc_equal(t+32,t+128,32)!=1 ? 106 : 0;
/// Replay prior exact 31 rows and interleave independent ACK scenarios.
effect(mmap) fn laa_rows(pos:int,i:int,b:int,n:int,c:int)->int =
  let t=lpg_ctx(c,27) in pos>=n || ldp_get(c,53)!=0 || buf_u64(t,2304)!=0 ? pos :
  let id=buf_u64(t,2296),next=lpg_rows_step(pos,i,b,n,c),after=buf_u64(t,2296) in
  next<=pos || after==id || buf_u64(t,2304)!=0 ? next :
  (id==0 || id==4 || id==5 || id==14 || id==30) ? next+(buf_set_u64(c,424,laa_each(c,id))&0) : next;
/// Allocate distinct bounded ACK gate arenas.
effect(mmap) fn laa_alloc(ok:int,i:int,c:int)->int =
  ok==0 ? 0 : let idx=i+32,n=idx==32 || idx==37 ? 28672 : idx==33 ? 820000 :
    idx==34 || idx==38 ? 8192 : idx==40 ? 524289 : idx==41 || idx==42 ? 4096 : 512 in
  lpg_allocate(c,idx,n);
/// Fill one additional inert declared source row; no compiler discovery claim.
fn laa_extra(input:int,i:int,uri:int,path:int)->int =
  let r=input+256+i*64 in
  (buf_set_u64(r,0,uri)+buf_set_u64(r,8,26)+buf_set_u64(r,16,path)+buf_set_u64(r,24,18)+buf_set_u64(r,32,0))&0;
/// Create synthetic exact ACKs for all four supported declared groups.
effect(mmap) fn laa_four_step(ok:int,i:int,b:int,a:int,w:int)->int =
  ok==0 || ldp_get(ldaa_group(b,i),1)!=i || ldp_get(ldaa_group(b,i),2)!=2 ||
    ldp_get(ldaa_group(b,i),7)!=0 || ldaa_ack_make(b,i,a+i*512,w)!=0 ? 0 : 1;
/// Test maximum four-group all-or-none on a caller-declared synthetic graph.
effect(mmap) fn laa_four(c:int)->int =
  let cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),planner=lpg_ctx(c,5),m=lpg_ctx(c,3),meta=lpg_ctx(c,28),
    cw=lpg_ctx(c,1),w=laa_w(c),b=laa_b(c),token=lpg_ctx(c,14),tn=ldp_get(meta,9),
    input=lpg_ctx(c,22),p=lpg_ctx(c,4),pi=lpg_ctx(c,23),s=sys_mmap_rw(28672),a=sys_mmap_rw(2048),txt=sys_mmap_rw(64) in
  s<=0 || a<=0 || txt<=0 ? 108 :
  let str=buf_set_u64(txt,0,3399988171544226150)+buf_set_u64(txt,8,3415261741221177702)+
    buf_set_u64(txt,16,3342078243047288163)+buf_set_u64(txt,24,29543)+
    buf_set_u64(txt,32,3399988171544226150)+buf_set_u64(txt,40,3415261741221177702)+
    buf_set_u64(txt,48,3342078243047288164)+buf_set_u64(txt,56,29543) in
  lsc_open(cache,txt+(str&0),26,1,token,tn,cw)!=0 || lsb_mark(bar,cache,txt,26)!=1 ||
    lsc_open(cache,txt+32,26,1,token,tn,cw)!=0 || lsb_mark(bar,cache,txt+32,26)!=1 || lpg_manifest(c,108)!=1 ? 108 :
  let z=buf_set_u64(input,0,4)+buf_set_u64(input+256,32,14)+
    laa_extra(input,2,txt,txt+8)+laa_extra(input,3,txt+32,txt+40) in
  ldm_bind(bar,cache,input+(z&0),m,w)!=0 || lpg_success_input(c,0)!=1 ? 109 :
  let q=buf_set_u64(pi,0,2)+buf_set_u64(pi,8,0)+buf_set_u64(pi,16,lpg_ctx(c,24)) in
  ldq_plan(bar,cache,m,pi+(q&0),p,w)!=0 || ldq_commit(bar,cache,m,pi,p,planner,w)!=17 ||
    ldaa_init(s,ldp_get(meta,0),w)!=0 ||
    ldaa_build(bar,cache,m,planner,2001,b,w)!=0 || ldp_get(b,1)!=4 || ldp_get(b,2)!=15 ||
    iterate(laa_four_step,4,1,b,a,w)!=1 || ldaa_offer(bar,cache,m,planner,b,s,w)!=17 ? 110 :
  ldaa_receive(bar,cache,m,planner,a+1536,s,w)!=21 || ldp_get(s,4)!=8 || ldaa_active(bar,cache,m,planner,s,w)!=0 ||
    ldaa_receive(bar,cache,m,planner,a,s,w)!=21 || ldp_get(s,4)!=9 ||
    ldaa_receive(bar,cache,m,planner,a+1024,s,w)!=21 || ldp_get(s,4)!=13 ||
    ldp_get(s,7)!=0 || ldaa_active(bar,cache,m,planner,s,w)!=0 ? 111 :
  ldaa_receive(bar,cache,m,planner,a+512,s,w)!=22 || ldp_get(s,4)!=15 || ldp_get(s,7)!=1 ||
    lsc_equal(ldaa_active(bar,cache,m,planner,s,w),b,8192)!=1 ? 112 : 0;
/// Run exact inert local two-phase acknowledgment conformance; no live transport.
effect(openat,read,close,mmap,write,exit_group) fn ack_main()->int =
  cli_argc()!=4 ? sys_exit(201) :
  let c=sys_mmap_rw(4096),b=sys_mmap_rw(524289),rs=sys_mmap_rw(4096) in
  c<=0 || b<=0 || rs<=0 || iterate(lpg_alloc_step,32,1,c)!=1 || iterate(laa_alloc,11,1,c)!=1 ? sys_exit(201) :
  let n=lpg_read(cli_argv_ptr(1),b,rs) in n<0 ? sys_exit(201) : lpg_assets(c,b,n)!=1 ? sys_exit(12) :
  let e=lpg_ctx(c,40),en=lpg_read(cli_argv_ptr(3),e,rs) in en<=0 ? sys_exit(201) :
  let z=buf_set_u64(c,400,lpg_find(e,0,en,10)+1)+buf_set_u64(c,408,en) in
  let m=lpg_read(cli_argv_ptr(2),b,rs) in m<0 ? sys_exit(201) :
  let t=lpg_ctx(c,27),done=iterate(laa_rows,128,0,b,m,c+(z&0)) in
  ldp_get(c,53)!=0 ? sys_exit(ldp_get(c,53)) : buf_u64(t,2304)!=0 ? sys_exit(20+buf_u64(t,2304)) :
  done<m || buf_u64(t,2296)!=31 || ldp_get(c,50)!=ldp_get(c,51) ? sys_exit(11) :
  let four=laa_four(c) in four!=0 ? sys_exit(four) :
  let q=sys_write(1,"GS_LSP_DIAGNOSTIC_PLAN_ACK=PASS_ROWS31_ORACLE7_GROUP4_ATOMIC_STALE_SYNTHETIC\n",77) in sys_exit(q==77 ? 0 : 201);
