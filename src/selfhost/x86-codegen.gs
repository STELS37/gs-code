// Native x86-64 selection and lifetime allocation over the canonical
// topologically ordered arithmetic DAG. An input row has 11 words:
// operation, operand A, operand B, eight little-endian literal bytes.
// 1 argument (A is its SysV register), 2 literal, 3 add, 4 sub, 5 mul,
// 6 neg. The final row is the result. No execution semantics are added.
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
fn xc_capacity(n:int) -> int ensures result==35*n+64;
fn xc_base(n:int) -> int ensures result==32+3*n;
fn xc_row(id:int) -> int ensures result==32+2*(id-1);
fn xc_fact(s:ints,g:ints,id:int,slot:int) -> int
  ensures result==ints_get(g,ints_get(s,12,0)+11*(id-1)+slot,-1);
fn xc_last(s:ints,id:int) -> int
  ensures result==ints_get(s,32+2*(id-1),0);
fn xc_location(s:ints,id:int) -> int
  ensures result==ints_get(s,33+2*(id-1),0);
fn xc_error(s:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,0,2),10,id);
fn xc_zero(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,i,0);

fn xc_argument(r:int) -> bool
  ensures result==(r==7 || r==6 || r==2 || r==1 || r==8 || r==9);

fn xc_arity(op:int) -> int
  ensures result==(op==1 || op==2 ? 0 : op==6 ? 1 :
    op>=3 && op<=5 ? 2 : -1);

fn xc_mark(s:ints,id:int,consumer:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,xc_row(id),consumer);

fn xc_assign(s:ints,id:int,location:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,xc_row(id)+1,location);

fn xc_arg(s:ints,id:int,r:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_argument(r) && ints_get(s,16+r,0)==0 ?
      ints_set(xc_assign(s,id,r+1),16+r,id) : xc_error(s,id);

fn xc_scan(s:ints,index:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=index+1,op=xc_fact(s,g,id,0),a=xc_fact(s,g,id,1),
      b=xc_fact(s,g,id,2),arity=xc_arity(op) in
    ints_get(s,0,2)!=0 ? s :
    op==1 ? xc_arg(s,id,a) :
    arity<0 || arity>0 && (a<1 || a>=id) ||
      arity==2 && (b<1 || b>=id) ? xc_error(s,id) :
    arity==2 ? xc_mark(xc_mark(s,a,id),b,id) :
    arity==1 ? xc_mark(s,a,id) : s;

fn xc_rex(r:int,b:int) -> int
  ensures result==72+(r>=8 ? 4 : 0)+(b>=8 ? 1 : 0);
fn xc_low(r:int) -> int ensures result==(r>=8 ? r-8 : r);
fn xc_modrm(r:int,b:int) -> int
  ensures result==192+8*(r>=8 ? r-8 : r)+(b>=8 ? b-8 : b);

fn xc_inc(s:ints,k:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,k,ints_get(s,k,0)+1);

fn xc_put(s:ints,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=ints_get(s,1,-1) in
    ints_get(s,0,2)!=0 ? s :
    at<0 || at>=ints_len(s) || value<0 || value>255 ?
      xc_error(s,0) : ints_set(ints_set(s,at,value),1,at+1);

fn xc_put2(s:ints,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(xc_put(s,a),b);
fn xc_put3(s:ints,a:int,b:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(xc_put2(s,a,b),c);
fn xc_put4(s:ints,a:int,b:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(xc_put3(s,a,b,c),d);

// An exact base-256 digit, obtained by eight binary decisions. It
// avoids a host-dependent division instruction in the bootstrap itself.
fn xc_digit(n:int,base:int) -> int
  ensures result==(let a=n>=128*base ? 128 : 0,r=n-a*base,
    b=r>=64*base ? 64 : 0,t=r-b*base,
    c=t>=32*base ? 32 : 0,u=t-c*base,
    d=u>=16*base ? 16 : 0,v=u-d*base,
    e=v>=8*base ? 8 : 0,w=v-e*base,
    f=w>=4*base ? 4 : 0,x=w-f*base,
    g=x>=2*base ? 2 : 0,y=x-g*base in
    a+b+c+d+e+f+g+(y>=base ? 1 : 0));

fn xc_u32(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=xc_digit(n,16777216),r=n-a*16777216,
      b=xc_digit(r,65536),t=r-b*65536,
      c=xc_digit(t,256) in
    xc_put4(s,t-c*256,c,b,a);

fn xc_mov(s:ints,dst:int,src:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = dst==src ? s : xc_inc(xc_put3(s,xc_rex(src,dst),137,xc_modrm(src,dst)),5);

fn xc_stack(s:ints,read:bool,r:int,slot:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let offset=8*(slot-1),rex=xc_rex(r,0),op=read ? 139 : 137,
      rm=8*xc_low(r)+4 in
    xc_inc(xc_inc(offset==0 ? xc_put4(s,rex,op,rm,36) :
      offset<=127 ? xc_put(xc_put4(s,rex,op,64+rm,36),offset) :
      xc_u32(xc_put4(s,rex,op,128+rm,36),offset),5),read ? 7 : 6);

fn xc_load(s:ints,r:int,location:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = location>0 ? xc_mov(s,r,location-1) :
    location<0 ? xc_stack(s,true,r,-location) : xc_error(s,0);

fn xc_arithmetic(s:ints,op:int,dst:int,src:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_inc(op==6 ? xc_put3(s,xc_rex(0,dst),247,xc_modrm(3,dst)) :
    op==5 ? xc_put4(s,xc_rex(dst,src),15,175,xc_modrm(dst,src)) :
    xc_put3(s,xc_rex(src,dst),op==3 ? 1 : 41,xc_modrm(src,dst)),5);

fn xc_literal_byte(s:ints,i:int,g:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(s,xc_fact(s,g,id,3+i));

fn xc_literal(s:ints,g:ints,id:int,dst:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_inc(iterate(xc_literal_byte,8,xc_put2(s,xc_rex(0,dst),184+xc_low(dst)),g,id),5);

fn xc_release(s:ints,n:int,id:int,consumer:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let loc=xc_location(s,id) in
    xc_last(s,id)!=consumer ? s :
    loc>0 ? ints_set(s,15+loc,0) :
    loc<0 ? ints_set(ints_set(s,32+2*n-loc-1,ints_get(s,4,0)),4,-loc) :
    xc_error(s,id);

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

fn xc_spill(s:ints,n:int,id:int,r:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let free=ints_get(s,4,0),high=ints_get(s,2,0),
      slot=free>0 ? free : high+1,
      next=free>0 ? ints_get(s,32+2*n+free-1,0) : 0,
      frame=ints_get(s,3,0) in
    slot<1 || slot>n ? xc_error(s,id) :
    xc_assign(xc_stack(ints_set(ints_set(ints_set(s,4,next),2,
      free>0 ? high : slot),3,8*slot>frame ? frame+16 : frame),false,r,slot),id,-slot);

fn xc_save(s:ints,n:int,id:int,r:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = id==n ? s : r>0 ? xc_assign(ints_set(s,16+r,id),id,r+1) :
    xc_spill(s,n,id,r);

// Scalar snapshots cross a mutation boundary explicitly; no old owned
// collection is captured or re-read by a later state transition.
fn xc_after_release(s:ints,g:ints,n:int,id:int,op:int,a:int,b:int,arity:int,x:int,y:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let dst=id==n ? 0 : xc_choose(s,x-1,arity==2 && a!=b && y>0 ? y-1 : -1),
      src=arity==2 && a==b ? dst : y>0 ? y-1 : 10 in
    xc_save(op==2 ? xc_literal(s,g,id,dst) :
      xc_arithmetic(arity==2 && a!=b && y<0 ?
        xc_load(xc_load(s,dst,x),10,y) :
        xc_load(s,dst,x),op,dst,src),n,id,dst);

fn xc_compute_bound(s:ints,g:ints,n:int,id:int,op:int,a:int,b:int,arity:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_after_release(arity==0 ? s : arity==1 || a==b ? xc_release(s,n,a,id) :
      xc_release(xc_release(s,n,a,id),n,b,id),
      g,n,id,op,a,b,arity,arity>0 ? xc_location(s,a) : 0,
      arity==2 ? xc_location(s,b) : 0);

fn xc_compute(s:ints,g:ints,n:int,id:int,op:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_compute_bound(s,g,n,id,op,xc_fact(s,g,id,1),xc_fact(s,g,id,2),xc_arity(op));

fn xc_emit_node(s:ints,index:int,g:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=index+1,op=xc_fact(s,g,id,0) in
    ints_get(s,0,2)!=0 ? s : xc_last(s,id)==0 ? xc_error(s,id) :
    op==1 ? (id==n ? xc_load(s,0,xc_location(s,id)) : s) :
    xc_compute(s,g,n,id,op);

fn xc_frame_op(s:ints,frame:int,release:bool) -> ints
  ensures ints_len(result)==ints_len(s)
  = frame==0 ? s : xc_inc(frame<=127 ?
    xc_put4(s,72,131,release ? 196 : 236,frame) :
    xc_u32(xc_put3(s,72,129,release ? 196 : 236),frame),5);

fn xc_done(s:ints,start:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_set(ints_set(ints_set(ints_set(s,0,1),1,end),8,start),9,end-start);

fn xc_prologue(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let base=ints_get(s,11,0),frame=ints_get(s,3,0),end=ints_get(s,1,0),
      start=base+(frame==0 ? 7 : frame<=127 ? 3 : 0) in
    xc_done(xc_frame_op(ints_set(s,1,start),frame,false),start,end);

fn xc_finish(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_prologue(xc_inc(xc_put(xc_frame_op(s,ints_get(s,3,0),true),195),5),n);

// Arithmetic windows share an immutable input graph. The caller may
// retain disjoint state and output regions above the local scratch.
fn xc_build_window(work:ints,graph:ints,n:int,origin:int,offset:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = n<1 || offset<0 || offset+11*n>ints_len(graph) || origin<xc_base(n) ||
    ints_len(work)<origin+32*n+32 ? xc_error(work,0) :
    xc_finish(iterate(xc_emit_node,n,xc_mark(
      iterate(xc_scan,n,ints_set(ints_set(ints_set(iterate(xc_zero,xc_base(n),work),
        1,origin+7),11,origin),12,offset),graph),
      n,n+1),graph,n),n);

fn xc_build_at(work:ints,graph:ints,n:int,origin:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = ints_len(graph)!=11*n ? xc_error(work,0) :
    xc_build_window(work,graph,n,origin,0);

fn xc_build(work:ints,graph:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = xc_build_at(work,graph,n,xc_base(n));

// Native ELF assembly uses the existing canonical wrapper template as
// a read-only prefix. Its call relocations already target the adjacent
// computation; the only image-dependent fields are the PT_LOAD sizes.
// The computation is not copied: the prefix is emitted immediately
// before it, and the final output is a single contiguous byte view.
fn xc_prefix_byte(s:ints,i:int,prefix:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(s,ints_get(prefix,i,-1));

fn xc_image_sizes(s:ints,start:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_done(xc_put4(xc_u32(xc_put4(xc_u32(ints_set(s,1,start+96),end-start),0,0,0,0),
      end-start),0,0,0,0),start,end);

fn xc_prepend(s:ints,prefix:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=ints_get(s,8,0),size=ints_get(s,9,0),
      start=at-ints_len(prefix) in
    ints_get(s,0,2)!=1 ? s :
    ints_len(prefix)<176 || start<0 || at+size>ints_len(s) ? xc_error(s,0) :
    xc_image_sizes(iterate(xc_prefix_byte,ints_len(prefix),
      ints_set(ints_set(s,0,0),1,start),prefix),start,at+size);

fn xc_build_image(work:ints,graph:ints,prefix:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = xc_prepend(xc_build_at(work,graph,n,xc_base(n)+ints_len(prefix)),prefix);
