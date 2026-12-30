// Native x86-64 selection and lifetime allocation over the canonical
// topologically ordered arithmetic DAG. An input row has 11 words:
// operation, operand A, operand B, eight little-endian literal bytes.
// 1 argument (A is its SysV register), 2 literal, 3 add, 4 sub, 5 mul,
// 6 neg, 7..12 ordered/equality comparisons, 13 and, 14 or, 15 not,
// 16 select (false operand in slot 3), 17 false, 18 true.
// Comparison results are normalized to 0/1. Arithmetic remains modulo
// the word; independent verification establishes exact signed comparisons.
//
// State header: status, byte cursor (absolute word index), stack high
// water, aligned frame bytes, free stack slot, instruction count,
// stack writes, stack reads, code start, code length, failed node.
// Registers at 16+r; node rows at 32+2*(id-1): last use, location.
// Positive locations are register+1, negative locations stack-slot IDs.
// Free stack slots form a linked list at 32+2*n; byte region follows.
//
// RAX and R10 are transient calculation operands. All other allocatable
// registers are the existing caller-saved integer ABI registers.
/// Computes x86-codegen capacity.
fn xc_capacity(n:int) -> int ensures result==35*n+64;
/// Computes x86-codegen base offset.
fn xc_base(n:int) -> int ensures result==32+3*n;
// At most 80 emitted bytes per live scalar row: region equality can
// spill three implicit registers, load four operands, compare and save.
/// Computes x86-codegen scalar capacity.
fn xc_scalar_capacity(n:int) -> int ensures result==83*n+64;
/// Computes x86-codegen row.
fn xc_row(id:int) -> int ensures result==32+2*(id-1);
/// Computes x86-codegen fact.
fn xc_fact(s:ints,g:ints,id:int,slot:int) -> int
  ensures result==ints_get(g,ints_get(s,12,0)+11*(id-1)+slot,-1);
/// Computes x86-codegen last.
fn xc_last(s:ints,id:int) -> int
  ensures result==ints_get(s,32+2*(id-1),0);
/// Computes x86-codegen location.
fn xc_location(s:ints,id:int) -> int
  ensures result==ints_get(s,33+2*(id-1),0);
/// Updates state for x86-codegen error.
fn xc_error(s:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,0,2),10,id);

/// Returns whether x86-codegen argument.
fn xc_argument(r:int) -> bool
  ensures result==(r==7 || r==6 || r==2 || r==1 || r==8 || r==9);

/// Computes x86-codegen arity.
fn xc_arity(op:int) -> int
  ensures result==(op==1 || op==2 || op==17 || op==18 ? 0 :
    op==6 || op==15 ? 1 : op==16 ? 3 : op==42 || op==43 || op==51 || op==52 ? 4 :
    (op>=3 && op<=14) || op==19 || op==20 ? 2 : -1);

/// Updates state for x86-codegen mark.
fn xc_mark(s:ints,id:int,consumer:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,xc_row(id),xc_last(s,id)>consumer ? xc_last(s,id) : consumer);

/// Updates state for x86-codegen assign.
fn xc_assign(s:ints,id:int,location:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,xc_row(id)+1,location);

/// Computes updated state for x86-codegen arg.
fn xc_arg(s:ints,id:int,r:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_argument(r) && ints_get(s,16+r,0)==0 ?
      ints_set(xc_assign(s,id,r+1),16+r,id) : xc_error(s,id);

/// Computes updated state for x86-codegen scan.
fn xc_scan(s:ints,index:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=index+1,op=xc_fact(s,g,id,0),a=xc_fact(s,g,id,1),
      b=xc_fact(s,g,id,2),c=xc_fact(s,g,id,3),d=xc_fact(s,g,id,4),arity=xc_arity(op) in
    ints_get(s,0,2)!=0 ? s :
    op==1 ? xc_arg(s,id,a) :
    arity<0 || arity>0 && (a<1 || a>=id) ||
      arity>=2 && (b<1 || b>=id) || arity>=3 && (c<1 || c>=id) ||
      arity==4 && (d<1 || d>=id) ? xc_error(s,id) :
    arity==4 ? xc_mark(xc_mark(xc_mark(xc_mark(s,a,id),b,id),c,id),d,id) :
    arity==3 ? xc_mark(xc_mark(xc_mark(s,a,id),b,id),c,id) :
    arity==2 ? xc_mark(xc_mark(s,a,id),b,id) :
    arity==1 ? xc_mark(s,a,id) : s;

/// Computes updated state for x86-codegen scan live.
fn xc_scan_live(s:ints,i:int,g:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_last(s,n-i)==0 ? s : xc_scan(s,n-i-1,g);

/// Computes x86-codegen REX.
fn xc_rex(r:int,b:int) -> int
  ensures result==72+(r>=8 ? 4 : 0)+(b>=8 ? 1 : 0);
/// Computes x86-codegen lower.
fn xc_low(r:int) -> int ensures result==(r>=8 ? r-8 : r);
/// Computes x86-codegen ModRM.
fn xc_modrm(r:int,b:int) -> int
  ensures result==192+8*(r>=8 ? r-8 : r)+(b>=8 ? b-8 : b);

/// Updates state for x86-codegen inc.
fn xc_inc(s:ints,k:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,k,ints_get(s,k,0)+1);

/// Computes updated state for x86-codegen write.
fn xc_put(s:ints,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=ints_get(s,1,-1) in
    ints_get(s,0,2)!=0 ? s :
    at<0 || at>=ints_len(s) || value<0 || value>255 ?
      xc_error(s,0) : ints_set(ints_set(s,at,value),1,at+1);

/// Computes updated state for x86-codegen put2.
fn xc_put2(s:ints,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(xc_put(s,a),b);
/// Computes updated state for x86-codegen put3.
fn xc_put3(s:ints,a:int,b:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(xc_put2(s,a,b),c);
/// Computes updated state for x86-codegen put4.
fn xc_put4(s:ints,a:int,b:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(xc_put3(s,a,b,c),d);

// An exact base-256 digit, obtained by eight binary decisions. It
// avoids a host-dependent division instruction in the bootstrap itself.
/// Computes x86-codegen digit.
fn xc_digit(n:int,base:int) -> int
  ensures result==(let a=n>=128*base ? 128 : 0,r=n-a*base,
    b=r>=64*base ? 64 : 0,t=r-b*base,
    c=t>=32*base ? 32 : 0,u=t-c*base,
    d=u>=16*base ? 16 : 0,v=u-d*base,
    e=v>=8*base ? 8 : 0,w=v-e*base,
    f=w>=4*base ? 4 : 0,x=w-f*base,
    g=x>=2*base ? 2 : 0,y=x-g*base in
    a+b+c+d+e+f+g+(y>=base ? 1 : 0));

/// Computes updated state for x86-codegen u32.
fn xc_u32(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=xc_digit(n,16777216),r=n-a*16777216,
      b=xc_digit(r,65536),t=r-b*65536,
      c=xc_digit(t,256) in
    xc_put4(s,t-c*256,c,b,a);

/// Computes updated state for x86-codegen mov.
fn xc_mov(s:ints,dst:int,src:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = dst==src ? s : xc_inc(xc_put3(s,xc_rex(src,dst),137,xc_modrm(src,dst)),5);

/// Computes updated state for x86-codegen stack.
fn xc_stack(s:ints,read:bool,r:int,slot:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let offset=8*(slot-1),rex=xc_rex(r,0),op=read ? 139 : 137,
      rm=8*xc_low(r)+4 in
    xc_inc(xc_inc(offset==0 ? xc_put4(s,rex,op,rm,36) :
      offset<=127 ? xc_put(xc_put4(s,rex,op,64+rm,36),offset) :
      xc_u32(xc_put4(s,rex,op,128+rm,36),offset),5),read ? 7 : 6);

/// Computes updated state for x86-codegen load.
fn xc_load(s:ints,r:int,location:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = location>0 ? xc_mov(s,r,location-1) :
    location<0 ? xc_stack(s,true,r,-location) : xc_error(s,0);

/// Computes updated state for x86-codegen arithmetic.
fn xc_arithmetic(s:ints,op:int,dst:int,src:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_inc(op==6 ? xc_put3(s,xc_rex(0,dst),247,xc_modrm(3,dst)) :
    op==5 ? xc_put4(s,xc_rex(dst,src),15,175,xc_modrm(dst,src)) :
    xc_put3(s,xc_rex(src,dst),op==3 ? 1 : 41,xc_modrm(src,dst)),5);

// Exact flag consumers. REX is explicit even for low byte registers
// so SIL/DIL never alias the legacy high-byte registers.
/// Computes x86-codegen cc.
fn xc_cc(op:int) -> int
  ensures result==(op==7 ? 156 : op==8 ? 158 : op==9 ? 159 :
    op==10 ? 157 : op==11 || op==15 ? 148 : 149);

/// Computes updated state for x86-codegen setcc.
fn xc_setcc(s:ints,r:int,cond:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_inc(xc_inc(xc_put4(xc_put4(s,r>=8 ? 65 : 64,15,cond,192+xc_low(r)),
    xc_rex(r,r),15,182,xc_modrm(r,r)),5),5);

/// Computes updated state for x86-codegen test.
fn xc_test(s:ints,r:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_inc(xc_put3(s,xc_rex(r,r),133,xc_modrm(r,r)),5);

/// Computes updated state for x86-codegen idiv opcode.
fn xc_idiv_op(s:ints,op:int,dst:int,src:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let divr=(src==0 || src==2) ? 10 : src,
      s0=(src==0 || src==2) ? xc_mov(s,10,src) : s,
      s1=xc_mov(s0,0,dst),
      s2=xc_put2(xc_put2(xc_test(s1,divr),117,2),15,11),
      s3=xc_put4(xc_put2(xc_put4(xc_put4(s2,xc_rex(0,divr),131,248+xc_low(divr),255),117,15),73,184),0,0),
      s4=xc_put2(xc_put2(xc_put3(xc_put4(xc_put4(xc_put2(s3,0,0),0,0),0,128),76,57,192),117,2),15,11),
      s5=xc_inc(xc_inc(xc_put3(xc_put2(s4,72,153),xc_rex(0,divr),247,248+xc_low(divr)),5),5) in
    xc_mov(s5,dst,op==19 ? 0 : 2);

/// Computes updated state for x86-codegen scalar opcode.
fn xc_scalar_op(s:ints,op:int,dst:int,src:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op<=6 ? xc_arithmetic(s,op,dst,src) :
    op<=12 ? xc_setcc(xc_inc(xc_put3(s,xc_rex(src,dst),57,xc_modrm(src,dst)),5),dst,xc_cc(op)) :
    op<=14 ? xc_inc(xc_put3(s,xc_rex(src,dst),op==13 ? 33 : 9,xc_modrm(src,dst)),5) :
    op==19 || op==20 ? xc_idiv_op(s,op,dst,src) :
    xc_setcc(xc_test(s,dst),dst,148);

/// Computes updated state for x86-codegen boolean literal.
fn xc_bool_literal(s:ints,dst:int,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_inc(xc_u32(xc_u32(xc_put2(s,xc_rex(0,dst),184+xc_low(dst)),value),0),5);

/// Computes updated state for x86-codegen literal byte.
fn xc_literal_byte(s:ints,i:int,g:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(s,xc_fact(s,g,id,3+i));

/// Computes updated state for x86-codegen literal.
fn xc_literal(s:ints,g:ints,id:int,dst:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_inc(iterate(xc_literal_byte,8,xc_put2(s,xc_rex(0,dst),184+xc_low(dst)),g,id),5);

/// Computes updated state for x86-codegen release.
fn xc_release(s:ints,n:int,id:int,consumer:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let loc=xc_location(s,id) in
    xc_last(s,id)!=consumer ? s :
    loc>0 ? ints_set(s,15+loc,0) :
    loc<0 ? ints_set(ints_set(s,32+2*n-loc-1,ints_get(s,4,0)),4,-loc) :
    xc_error(s,id);

/// Computes x86-codegen choose.
fn xc_choose(s:ints,preferred:int,exclude:int) -> int
  ensures result==(preferred>0 && preferred!=exclude && preferred<=11 &&
      ints_get(s,16+preferred,0)==0 ? preferred :
    7!=exclude && ints_get(s,23,0)==0 ? 7 :
    6!=exclude && ints_get(s,22,0)==0 ? 6 :
    2!=exclude && ints_get(s,18,0)==0 ? 2 :
    1!=exclude && ints_get(s,17,0)==0 ? 1 :
    8!=exclude && ints_get(s,24,0)==0 ? 8 :
    9!=exclude && ints_get(s,25,0)==0 ? 9 :
    11!=exclude && ints_get(s,27,0)==0 ? 11 : 0);

/// Computes updated state for x86-codegen spill.
fn xc_spill(s:ints,n:int,id:int,r:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let free=ints_get(s,4,0),high=ints_get(s,2,0),
      slot=free>0 ? free : high+1,
      next=free>0 ? ints_get(s,32+2*n+free-1,0) : 0,
      frame=ints_get(s,3,0) in
    slot<1 || slot>n ? xc_error(s,id) :
    xc_assign(xc_stack(ints_set(ints_set(ints_set(s,4,next),2,
      free>0 ? high : slot),3,8*slot>frame ? frame+16 : frame),false,r,slot),id,-slot);

/// Updates state for x86-codegen save.
fn xc_save(s:ints,n:int,id:int,r:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_last(s,id)==n+1 ? s : r>0 ? xc_assign(ints_set(s,16+r,id),id,r+1) :
    xc_spill(s,n,id,r);

// Scalar snapshots cross a mutation boundary explicitly; no old owned
// collection is captured or re-read by a later state transition.
/// Packs two signed values in [-1048576, 1048575] into one integer.
fn xc_sp2(a:int,b:int) -> int = (a+1048576)*2097152+(b+1048576);
/// Extracts the high signed value packed by xc_sp2.
fn xc_shi(p:int) -> int = (p/2097152)-1048576;
/// Extracts the low signed value packed by xc_sp2.
fn xc_slo(p:int) -> int = (p-(p/2097152)*2097152)-1048576;
/// Computes updated state for x86-codegen after release.
fn xc_after_release(s:ints,g:ints,nid:int,oar:int,ab:int,xy:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let n=xc_shi(nid),id=xc_slo(nid),op=xc_shi(oar),arity=xc_slo(oar),
      a=xc_shi(ab),b=xc_slo(ab),x=xc_shi(xy),y=xc_slo(xy),
      dst=xc_last(s,id)==n+1 ? 0 : xc_choose(s,x-1,arity==2 && a!=b && y>0 ? y-1 : -1),
      src=arity==2 && a==b ? dst : y>0 ? y-1 : 10 in
    xc_save(op==2 ? xc_literal(s,g,id,dst) :
      op==17 || op==18 ? xc_bool_literal(s,dst,op-17) :
      xc_scalar_op(arity==2 && a!=b && y<0 ?
        xc_load(xc_load(s,dst,x),10,y) :
        xc_load(s,dst,x),op,dst,src),n,id,dst);

/// Computes updated state for x86-codegen compute bound.
fn xc_compute_bound(s:ints,g:ints,nid:int,oar:int,ab:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let n=xc_shi(nid),id=xc_slo(nid),arity=xc_slo(oar),a=xc_shi(ab),b=xc_slo(ab),
      x=arity>0 ? xc_location(s,a) : 0,y=arity==2 ? xc_location(s,b) : 0 in
    xc_after_release(arity==0 ? s : arity==1 || a==b ? xc_release(s,n,a,id) :
      xc_release(xc_release(s,n,a,id),n,b,id),g,nid,oar,ab,xc_sp2(x,y));

/// Computes updated state for x86-codegen cmov.
fn xc_cmov(s:ints,dst:int,src:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = dst==src ? s : xc_inc(xc_put4(s,xc_rex(dst,src),15,69,xc_modrm(dst,src)),5);

/// Computes updated state for x86-codegen select emit.
fn xc_select_emit(s:ints,n:int,id:int,x:int,y:int,z:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let cond=x>0 ? x-1 : 10, dst=xc_last(s,id)==n+1 ? 0 :
      xc_choose(s,z-1,y!=z && y>0 ? y-1 : -1),
      src=y==z ? dst : y>0 ? y-1 : 10 in
    xc_save(xc_cmov(y!=z && y<0 ?
      xc_load(xc_load(xc_test(xc_load(s,cond,x),cond),dst,z),10,y) :
      xc_load(xc_test(xc_load(s,cond,x),cond),dst,z),dst,src),n,id,dst);

/// Computes updated state for x86-codegen select bound.
fn xc_select_bound(s:ints,nid:int,ab:int,c:int,xy:int,z:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let n=xc_shi(nid),id=xc_slo(nid),a=xc_shi(ab),b=xc_slo(ab),
      x=xc_shi(xy),y=xc_slo(xy) in
    xc_select_emit(a==b && b==c ? xc_release(s,n,a,id) :
      a==b ? xc_release(xc_release(s,n,a,id),n,c,id) :
      a==c || b==c ? xc_release(xc_release(s,n,a,id),n,b,id) :
      xc_release(xc_release(xc_release(s,n,a,id),n,b,id),n,c,id),n,id,x,y,z);

/// Computes updated state for x86-codegen select.
fn xc_select(s:ints,g:ints,n:int,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=xc_fact(s,g,id,1),b=xc_fact(s,g,id,2),c=xc_fact(s,g,id,3) in
    xc_select_bound(s,xc_sp2(n,id),xc_sp2(a,b),c,xc_sp2(xc_location(s,a),xc_location(s,b)),xc_location(s,c));

/// Computes updated state for x86-codegen compute.
fn xc_compute(s:ints,g:ints,n:int,id:int,op:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_compute_bound(s,g,xc_sp2(n,id),xc_sp2(op,xc_arity(op)),xc_sp2(xc_fact(s,g,id,1),xc_fact(s,g,id,2)));

// A region demand uses unsigned index comparison against a nonnegative
// actual count. A negative signed index is necessarily above the count.
// Only the admitted branch reads memory. RAX and R10 are scratch; input
// locations are kept live until both branches have finished.
/// Computes x86-codegen load size.
fn xc_load_size(location:int) -> int
  ensures result==(location>0 ? 3 : location== -1 ? 4 :
    location>= -16 ? 5 : 8);

/// Computes updated state for x86-codegen region read.
fn xc_region_read(s:ints,op:int,pointer:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bytes=op==42 ? 4 : 5 in
    xc_load(xc_inc(xc_put2(xc_inc(
      op==42 ? xc_put4(xc_load(xc_inc(xc_put2(s,115,xc_load_size(pointer)+bytes+2),5),0,pointer),74,139,4,208) :
        xc_put(xc_put4(xc_load(xc_inc(xc_put2(s,115,xc_load_size(pointer)+bytes+2),5),0,pointer),74,15,183,4),80),
      5),235,xc_load_size(fallback)),5),0,fallback);

/// Computes updated state for x86-codegen region bytes.
fn xc_region_bytes(s:ints,op:int,pointer:int,count:int,index:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_region_read(xc_inc(xc_put3(xc_load(xc_load(s,10,index),0,count),73,57,194),5),
      op,pointer,fallback);

/// Computes updated state for x86-codegen region release.
fn xc_region_release(s:ints,xc_sp2(nid:int,ab:int),xc_sp2(cd:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_region_release_tail(xc_release(s,xc_shi(nid)),xc_sp2(xc_shi(ab),xc_slo(nid))),nid,ab,cd);

/// Computes updated state for x86-codegen region release tail.
fn xc_region_release_tail(s:ints,nid:int,ab:int,cd:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let n=xc_shi(nid),id=xc_slo(nid),a=xc_shi(ab),b=xc_slo(ab),c=xc_shi(cd) in
    xc_region_release_last(c==a || c==b ? (b==a ? s : xc_release(s,n,b,id)) :
      xc_release(b==a ? s : xc_release(s,n,b,id),n,c,id),nid,ab,cd);

/// Computes updated state for x86-codegen region release last.
fn xc_region_release_last(s:ints,nid:int,ab:int,cd:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=xc_shi(ab),b=xc_slo(ab),c=xc_shi(cd),d=xc_slo(cd) in
    d==a || d==b || d==c ? s : xc_release(s,xc_shi(nid),d,xc_slo(nid));

/// Computes updated state for x86-codegen region save.
fn xc_region_save(s:ints,n:int,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let dst=xc_last(s,id)==n+1 ? 0 : xc_choose(s,0,-1) in
    xc_save(xc_mov(s,dst,0),n,id,dst);

/// Computes updated state for x86-codegen region.
fn xc_region(s:ints,g:ints,n:int,id:int,op:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=xc_fact(s,g,id,1),b=xc_fact(s,g,id,2),c=xc_fact(s,g,id,3),d=xc_fact(s,g,id,4) in
    xc_region_save(xc_region_release(xc_region_bytes(s,xc_sp2(op,xc_location(s),xc_sp2(a),xc_location(s),xc_sp2(b),
      xc_location(s,c)),xc_location(s,d)),n,id,a,b,c,d),n,id);

// A whole immutable-region equality is one counted observation. Spill
// every live implicit CMPS register before loading any operand; this also
// handles input aliases and values used after the comparison. No payload
// is copied and no machine stack pointer is changed inside the unit.
/// Computes updated state for x86-codegen equal clobber.
fn xc_equal_clobber(s:ints,n:int,r:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let owner=ints_get(s,16+r,0) in
    owner==0 ? s : ints_set(xc_spill(s,n,owner,r),16+r,0);

/// Computes updated state for x86-codegen equal prepare.
fn xc_equal_prepare(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_equal_clobber(xc_equal_clobber(xc_equal_clobber(s,n,1),n,6),n,7);

// CMP sets ZF before the length mismatch branch. MOV and CLD preserve
// it; zero-count REPE therefore returns true without reading memory.
// Nonzero REPE compares at most count elements and stops on a mismatch.
/// Computes updated state for x86-codegen equal bytes.
fn xc_equal_bytes(s:ints,op:int,a:int,b:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let compared=xc_inc(xc_put3(xc_load(xc_load(s,0,b),10,d),76,57,208),5),
      branch=xc_inc(xc_put2(compared,117,7+xc_load_size(a)+xc_load_size(c)),5),
      pointers=xc_load(xc_load(xc_mov(branch,1,0),6,a),7,c),
      repeated=xc_inc(xc_put3(xc_inc(xc_put(pointers,252),5),243,op==51 ? 72 : 102,167),5) in
    xc_inc(xc_put3(xc_inc(xc_put3(repeated,15,148,192),5),15,182,192),5);

/// Computes updated state for x86-codegen equal bound.
fn xc_equal_bound(s:ints,g:ints,n:int,id:int,op:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=xc_fact(s,g,id,1),b=xc_fact(s,g,id,2),c=xc_fact(s,g,id,3),d=xc_fact(s,g,id,4) in
    xc_region_save(xc_region_release(xc_equal_bytes(s,xc_sp2(op,xc_location(s),xc_sp2(a),xc_location(s),xc_sp2(b),
      xc_location(s,c)),xc_location(s,d)),n,id,a,b,c,d),n,id);

/// Computes updated state for x86-codegen emit node.
fn xc_emit_node(s:ints,index:int,g:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=index+1,op=xc_fact(s,g,id,0) in
    ints_get(s,0,2)!=0 ? s : xc_last(s,id)==0 ? (ints_get(s,14,0)==1 ? s : xc_error(s,id)) :
    op==1 ? (xc_last(s,id)==n+1 ? xc_load(s,0,xc_location(s,id)) : s) :
    op==16 ? xc_select(s,g,n,id) : op==42 || op==43 ? xc_region(s,g,n,id,op) :
    op==51 || op==52 ? xc_equal_bound(xc_equal_prepare(s,n),g,n,id,op) : xc_compute(s,g,n,id,op);

/// Computes updated state for x86-codegen frame opcode.
fn xc_frame_op(s:ints,frame:int,release:bool) -> ints
  ensures ints_len(result)==ints_len(s)
  = frame==0 ? s : xc_inc(frame<=127 ?
    xc_put4(s,72,131,release ? 196 : 236,frame) :
    xc_u32(xc_put3(s,72,129,release ? 196 : 236),frame),5);

/// Computes updated state for x86-codegen done.
fn xc_done(s:ints,start:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_set(ints_set(ints_set(ints_set(s,0,1),1,end),8,start),9,end-start);

/// Computes updated state for x86-codegen prologue.
fn xc_prologue(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let base=ints_get(s,11,0),frame=ints_get(s,3,0),end=ints_get(s,1,0),
      start=base+(frame==0 ? 7 : frame<=127 ? 3 : 0) in
    xc_done(xc_frame_op(ints_set(s,1,start),frame,false),start,end);

/// Computes updated state for x86-codegen finalize.
fn xc_finish(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_prologue(xc_inc(xc_put(xc_frame_op(s,ints_get(s,3,0),true),195),5),n);

// Arithmetic windows share an immutable input graph. The caller may
// retain disjoint state and output regions above the local scratch.
/// Computes updated state for x86-codegen build window.
fn xc_build_window(work:ints,graph:ints,n:int,origin:int,offset:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = n<1 || offset<0 || offset+11*n>ints_len(graph) || origin<xc_base(n) ||
    ints_len(work)<origin+32*n+32 ? xc_error(work,0) :
    xc_finish(iterate(xc_emit_node,n,xc_mark(
      iterate(xc_scan,n,ints_set(ints_set(ints_set(iterate(arena_zero,xc_base(n),work),
        1,origin+7),11,origin),12,offset),graph),
      n,n+1),graph,n),n);

// Reachability and lifetime are one reverse pass for source graphs.
// Unused pure bindings and earlier aliases need no executable rows.
/// Updates state for x86-codegen scalar initialize.
fn xc_scalar_init(work:ints,n:int,origin:int,offset:int,root:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = xc_mark(ints_set(ints_set(ints_set(ints_set(iterate(arena_zero,xc_base(n),work),
      1,origin+7),11,origin),12,offset),14,1),root,n+1);

/// Computes updated state for x86-codegen build scalar window.
fn xc_build_scalar_window(work:ints,graph:ints,n:int,origin:int,offset:int,root:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = n<1 || root<1 || root>n || offset<0 || offset+11*n>ints_len(graph) ||
    origin<xc_base(n) || ints_len(work)<origin+80*n+32 ? xc_error(work,0) :
    xc_finish(iterate(xc_emit_node,n,iterate(xc_scan_live,n,
      xc_scalar_init(work,n,origin,offset,root),graph,n),graph,n),n);

/// Computes updated state for x86-codegen build at.
fn xc_build_at(work:ints,graph:ints,n:int,origin:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = ints_len(graph)!=11*n ? xc_error(work,0) :
    xc_build_window(work,graph,n,origin,0);

/// Computes updated state for x86-codegen build.
fn xc_build(work:ints,graph:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = xc_build_at(work,graph,n,xc_base(n));

// Native ELF assembly uses the existing canonical wrapper template as
// a read-only prefix. Its call relocations already target the adjacent
// computation; the only image-dependent fields are the PT_LOAD sizes.
// The computation is not copied: the prefix is emitted immediately
// before it, and the final output is a single contiguous byte view.
/// Computes updated state for x86-codegen prefix byte.
fn xc_prefix_byte(s:ints,i:int,prefix:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(s,ints_get(prefix,i,-1));

/// Updates state for x86-codegen image sizes.
fn xc_image_sizes(s:ints,start:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_done(xc_put4(xc_u32(xc_put4(xc_u32(ints_set(s,1,start+96),end-start),0,0,0,0),
      end-start),0,0,0,0),start,end);

/// Computes updated state for x86-codegen prepend.
fn xc_prepend(s:ints,prefix:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=ints_get(s,8,0),size=ints_get(s,9,0),
      start=at-ints_len(prefix) in
    ints_get(s,0,2)!=1 ? s :
    ints_len(prefix)<176 || start<0 || at+size>ints_len(s) ? xc_error(s,0) :
    xc_image_sizes(iterate(xc_prefix_byte,ints_len(prefix),
      ints_set(ints_set(s,0,0),1,start),prefix),start,at+size);

/// Computes updated state for x86-codegen build image.
fn xc_build_image(work:ints,graph:ints,prefix:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = xc_prepend(xc_build_at(work,graph,n,xc_base(n)+ints_len(prefix)),prefix);
