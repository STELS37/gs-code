// Native layout of the existing reduced ordered decision DAG. Blocks
// are in topological order and both branch targets are later identities.
// Each eight-word input record is:
// kind, yes, no, condition, left register, right register, data offset,
// data count. Kinds: 0 arithmetic leaf, 1 computed arithmetic guard,
// 2 register comparison, 3 literal comparison, 4 masked residue,
// 5 odd-modulus residue, 6 compact zero-residue test. Arithmetic payloads use x86-codegen.gs rows;
// constant payloads use exact little-endian 64-bit words.
//
// One arena: reusable arithmetic scratch, persistent control locations,
// temporary arithmetic bytes, and live output growing backwards. Each
// arithmetic block is compiled once. No source graph slice is copied.
/// Computes x86-control cc meta.
fn cc_meta(maxn:int) -> int ensures result==32+3*maxn;
/// Computes x86-control cc temp.
fn cc_temp(blocks:int,maxn:int) -> int ensures result==34+3*maxn+blocks;
/// Computes x86-control cc floor.
fn cc_floor(blocks:int,maxn:int) -> int ensures result==66+35*maxn+blocks;
/// Computes x86-control cc record.
fn cc_record(g:ints,id:int,k:int) -> int
  ensures result==ints_get(g,8*(id-1)+k,-1);

/// Computes x86-control cc location.
fn cc_location(s:ints,meta:int,id:int) -> int
  ensures result==ints_get(s,meta+1+id,-1);

/// Computes updated state for x86-control cc copy word.
fn cc_copy_word(s:ints,i:int,origin:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(s,ints_get(s,origin+i,-1));

/// Computes updated state for x86-control cc input word.
fn cc_input_word(s:ints,i:int,g:ints,origin:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(s,ints_get(g,origin+i,-1));

/// Computes updated state for x86-control cc immediate.
fn cc_immediate(s:ints,g:ints,r:int,origin:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = iterate(cc_input_word,8,xc_put2(s,xc_rex(0,r),184+xc_low(r)),g,origin);

/// Computes updated state for x86-control cc compare.
fn cc_compare(s:ints,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put3(s,xc_rex(b,a),57,xc_modrm(b,a));

// Select the shortest signed immediate representation directly from
// the exact bytes, preserving the independent decoder's comparison ABI.
/// Computes x86-control cc immediate width.
fn cc_immediate_width(g:ints,offset:int) -> int
  ensures result==(let a=ints_get(g,offset,-1),b=ints_get(g,offset+1,-1),
    c=ints_get(g,offset+2,-1),d=ints_get(g,offset+3,-1),
    e=ints_get(g,offset+4,-1),f=ints_get(g,offset+5,-1),
    h=ints_get(g,offset+6,-1),j=ints_get(g,offset+7,-1),
    sign=d>=128 ? 255 : 0,small=a>=128 ? 255 : 0 in
    e==sign && f==sign && h==sign && j==sign ?
      (b==small && c==small && d==small ? 1 : 4) : 8);

/// Computes updated state for x86-control cc constant.
fn cc_constant(s:ints,g:ints,a:int,offset:int,width:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = width==8 ? cc_compare(cc_immediate(s,g,11,offset),a,11) :
    iterate(cc_input_word,width,xc_put3(s,xc_rex(0,a),width==1 ? 131 : 129,248+xc_low(a)),
      g,offset);

/// Computes updated state for x86-control cc mask.
fn cc_mask(s:ints,g:ints,a:int,offset:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = cc_compare(cc_immediate(xc_put3(cc_immediate(xc_mov(s,0,a),g,11,offset),
      76,33,216),g,11,offset+8),0,11);

/// Computes updated state for x86-control cc odd.
fn cc_odd(s:ints,g:ints,a:int,offset:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = cc_compare(cc_immediate(xc_put4(cc_immediate(xc_put3(
      cc_immediate(xc_mov(s,0,a),g,11,offset),76,1,216),
      g,11,offset+8),73,15,175,195),g,11,offset+16),0,11);

/// Computes updated state for x86-control cc test mask.
fn cc_test_mask(s:ints,g:ints,a:int,offset:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = iterate(cc_input_word,4,xc_put3(s,xc_rex(0,a),247,192+xc_low(a)),g,offset);

/// Computes x86-control cc arg register.
fn cc_arg_register(i:int) -> int
  ensures result==(i==0 ? 7 : i==1 ? 6 : i==2 ? 2 : i==3 ? 1 : i==4 ? 8 : 9);

/// Computes x86-control cc guard frame.
fn cc_guard_frame(arity:int) -> int
  ensures result==(arity<=0 ? 0 : (((arity+1)/2)*16));

/// Computes x86-control cc arg stack offset.
fn cc_arg_stack_offset(arity:int,i:int) -> int
  ensures result==(i<6 ? 8*i : cc_guard_frame(arity)+8+8*(i-6));

/// Computes updated state for x86-control cc arg access.
fn cc_arg_access(s:ints,i:int,load:bool) -> ints
  ensures ints_len(result)==ints_len(s)
  = let r=cc_arg_register(i) in
    xc_put(xc_put4(s,xc_rex(r,4),load ? 139 : 137,68+8*xc_low(r),36),8*i);

/// Computes updated state for x86-control cc arg access ext.
fn cc_arg_access_ext(s:ints,i:int,arity:int,load:bool) -> ints
  ensures ints_len(result)==ints_len(s)
  = i<6 ? cc_arg_access(s,i,load) :
    let off=cc_arg_stack_offset(arity,i),s1=xc_put4(s,xc_rex(11,4),load ? 139 : 137,off<=127 ? 92 : 156,36) in
      off<=127 ? xc_put(s1,off) : xc_u32(s1,off);

/// Computes x86-control cc diag severity code.
fn cc_diag_severity_code(sev:int) -> int
  ensures result==(sev==0 ? 105 : sev==1 ? 119 : 101);

/// Computes updated state for x86-control cc computed prefix.
fn cc_computed_prefix(s:ints,raw:int,len:int,arity:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put(iterate(cc_arg_access_ext,arity,xc_put4(
      iterate(cc_copy_word,len-1,
        iterate(cc_arg_access_ext,arity,xc_put4(s,72,131,236,cc_guard_frame(arity)),arity,false),raw),
      72,131,248,0),arity,true),72);

/// Computes updated state for x86-control cc computed.
fn cc_computed(s:ints,raw:int,len:int,arity:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = xc_put4(cc_computed_prefix(s,raw,len,arity),141,100,36,cc_guard_frame(arity));

/// Computes updated state for x86-control cc leaf.
fn cc_leaf(s:ints,raw:int,len:int,shift:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = shift==0 ? iterate(cc_copy_word,len,s,raw) :
    xc_put(xc_put4(iterate(cc_copy_word,len-1,s,raw),72,193,248,shift),195);

/// Computes x86-control cc prefix length.
fn cc_prefix_length(kind:int,rawlen:int,arity:int,width:int,shift:int) -> int
  ensures result==(kind==0 ? rawlen+(shift>0 ? 4 : 0) : kind==1 ? rawlen+12+10*arity :
    kind==2 ? 3 : kind==3 ? (width==8 ? 13 : 3+width) : kind==4 ? 29 : kind==5 ? 43 : 7);

/// Packs two non-negative 31-bit values into one integer.
fn cc_pack2(a:int,b:int) -> int = a*2147483648+b;
/// Extracts the high 31-bit value packed by cc_pack2.
fn cc_hi(p:int) -> int = p/2147483648;
/// Extracts the low 31-bit value packed by cc_pack2.
fn cc_lo(p:int) -> int = p-(p/2147483648)*2147483648;
/// Computes updated state for x86-control cc prefix.
fn cc_prefix(s:ints,g:ints,kaw:int,rr:int,ab:int,os:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let width=kaw-((kaw/16)*16),ka=kaw/16,arity=ka-((ka/8)*8),kind=ka/8,
      raw=cc_hi(rr),rawlen=cc_lo(rr),a=cc_hi(ab),b=cc_lo(ab),
      offset=cc_hi(os),shift=cc_lo(os) in
    kind==0 ? cc_leaf(s,raw,rawlen,shift) :
    kind==1 ? cc_computed(s,raw,rawlen,arity) :
    kind==2 ? cc_compare(s,a,b) :
    kind==3 ? cc_constant(s,g,a,offset,width) :
    kind==4 ? cc_mask(s,g,a,offset) : kind==5 ? cc_odd(s,g,a,offset) : cc_test_mask(s,g,a,offset);

/// Computes updated state for x86-control cc jump.
fn cc_jump(s:ints,delta:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = delta<=127 ? xc_put2(s,235,delta) : xc_u32(xc_put(s,233),delta);

/// Computes updated state for x86-control cc branch.
fn cc_branch(s:ints,condition:int,delta:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = delta<=127 ? xc_put2(s,condition-16,delta) :
    xc_u32(xc_put2(s,15,condition),delta);

/// Computes updated state for x86-control cc transfers.
fn cc_transfers(s:ints,kind:int,condition:int,delta:int,jumplen:int,jumpdelta:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = kind==0 ? s : jumplen==0 ? cc_branch(s,condition,delta) :
    cc_jump(cc_branch(s,condition,delta),jumpdelta);

/// Computes updated state for x86-control cc publish.
fn cc_publish(s:ints,meta:int,id:int,start:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 || ints_get(s,1,-1)!=end ? xc_error(s,id) :
    ints_set(ints_set(s,meta,start),meta+1+id,start);

/// Computes updated state for x86-control cc write block.
fn cc_write_block(s:ints,g:ints,mid:int,se:int,akjc:int,dj:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let meta=cc_hi(mid),id=cc_lo(mid),start=cc_hi(se),end=cc_lo(se),
      condition=akjc-((akjc/256)*256),akj=akjc/256,
      jumplen=akj-((akj/8)*8),ak=akj/8,
      kind=ak-((ak/8)*8),arity=ak/8,
      delta=cc_hi(dj),jumpdelta=cc_lo(dj),
      raw=kind<=1 ? ints_get(s,8,0) : 0,rawlen=kind<=1 ? ints_get(s,9,0) : 0,
      a=cc_record(g,id,4),b=cc_record(g,id,5),offset=cc_record(g,id,6),
      width=kind==3 ? cc_immediate_width(g,offset) : 0,
      shift=kind==0 ? condition : 0 in
    cc_publish(cc_transfers(cc_prefix(ints_set(ints_set(s,0,0),1,start),
      g,(kind*8+arity)*16+width,cc_pack2(raw,rawlen),cc_pack2(a,b),cc_pack2(offset,shift)),
      kind,condition,delta,jumplen,jumpdelta),
      meta,id,start,end);

/// Computes updated state for x86-control cc place bound.
fn cc_place_bound(s:ints,g:ints,mid:int,arity:int,fe:int,yn:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let meta=cc_hi(mid),id=cc_lo(mid),floor=cc_hi(fe),end=cc_lo(fe),
      yes=cc_hi(yn),no=cc_lo(yn),kind=cc_record(g,id,0),
      rawlen=kind<=1 ? ints_get(s,9,0) : 0,condition=cc_record(g,id,3),
      fallno=kind!=0 && no==end,fallyes=kind!=0 && yes==end && !fallno,
      jumpdelta=kind==0 ? 0 : no-end,
      jumplen=kind==0 || fallno || fallyes ? 0 : jumpdelta<=127 ? 2 : 5,
      delta=kind==0 ? 0 : (fallyes ? no : yes)-end+jumplen,
      branchlen=kind==0 ? 0 : delta<=127 ? 2 : 6,
      width=kind==3 ? cc_immediate_width(g,cc_record(g,id,6)) : 0,
      start=end-cc_prefix_length(kind,rawlen,arity,width,kind==0 ? condition : 0)-jumplen-branchlen in
    end>ints_len(s) || start<floor || start>=end ||
      kind!=0 && (yes<end || no<end || yes>=ints_len(s) || no>=ints_len(s) ||
        delta>65536 || jumpdelta>65536) ? xc_error(s,id) :
    cc_write_block(s,g,mid,cc_pack2(start,end),
      ((arity*8+kind)*8+jumplen)*256+condition+(fallyes ? 1 : 0),
      cc_pack2(delta,jumpdelta));

/// Computes updated state for x86-control cc place.
fn cc_place(s:ints,g:ints,bm:int,id:int,kind:int,af:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let blocks=cc_hi(bm),maxn=cc_lo(bm),arity=cc_hi(af),floor=cc_lo(af),
      meta=cc_meta(maxn),end=ints_get(s,meta,-1),
      raw=kind<=1 ? ints_get(s,8,0) : 0,rawlen=kind<=1 ? ints_get(s,9,0) : 0,
      yes=kind==0 ? end : cc_location(s,meta,cc_record(g,id,1)),
      no=kind==0 ? end : cc_location(s,meta,cc_record(g,id,2)) in
    kind<=1 && (ints_get(s,0,2)!=1 || rawlen<1 || raw<cc_temp(blocks,maxn) ||
      raw+rawlen>cc_floor(blocks,maxn) || ints_get(s,raw+rawlen-1,-1)!=195) ? xc_error(s,id) :
    cc_place_bound(s,g,cc_pack2(meta,id),arity,cc_pack2(floor,end),cc_pack2(yes,no));

/// Returns whether x86-control cc valid.
fn cc_valid(g:ints,bm:int,id:int,kind:int,oc:int) -> bool
  ensures result==(let blocks=cc_hi(bm),maxn=cc_lo(bm),offset=cc_hi(oc),count=cc_lo(oc),
      a=ints_get(g,8*(id-1)+4,-1),b=ints_get(g,8*(id-1)+5,-1) in
    kind>=0 && kind<=6 &&
    (kind<2 || a==1 || a==2 || a==6 || a==7 || a==8 || a==9) &&
    (kind!=2 || b==1 || b==2 || b==6 || b==7 || b==8 || b==9) &&
    (kind==0 ? ints_get(g,8*(id-1)+3,-1)>=0 && ints_get(g,8*(id-1)+3,-1)<64 :
      (ints_get(g,8*(id-1)+1,-1)>id && ints_get(g,8*(id-1)+1,-1)<=blocks &&
       ints_get(g,8*(id-1)+2,-1)>id && ints_get(g,8*(id-1)+2,-1)<=blocks &&
       (ints_get(g,8*(id-1)+3,-1)==132 || ints_get(g,8*(id-1)+3,-1)==134 ||
        ints_get(g,8*(id-1)+3,-1)==140))) &&
    (kind<=1 ? (count>=1 && count<=maxn && offset>=8*blocks && offset+11*count<=ints_len(g)) :
      kind==2 ? true :
      offset>=8*blocks && count==(kind==3 ? 8 : kind==4 ? 16 : kind==5 ? 24 : 4) && offset+count<=ints_len(g)));

/// Computes updated state for x86-control cc step bound.
fn cc_step_bound(s:ints,g:ints,bm:int,ik:int,af:int,oc:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let blocks=cc_hi(bm),maxn=cc_lo(bm),id=cc_hi(ik),kind=cc_lo(ik),
      offset=cc_hi(oc),count=cc_lo(oc) in
    !cc_valid(g,bm,id,kind,oc) ? xc_error(s,id) :
    cc_place(kind<=1 ? xc_build_window(s,g,count,cc_temp(blocks,maxn),offset) : s,
      g,bm,id,kind,af);

/// Computes updated state for x86-control cc step.
fn cc_step(s:ints,i:int,g:ints,bm:int,af:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let blocks=cc_hi(bm),id=blocks-i,kind=cc_record(g,id,0) in
    ints_get(s,0,2)!=0 ? s :
    cc_step_bound(s,g,bm,cc_pack2(id,kind),af,cc_pack2(cc_record(g,id,6),cc_record(g,id,7)));

/// Computes updated state for x86-control cc complete.
fn cc_complete(s:ints,maxn:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    xc_done(s,ints_get(s,cc_meta(maxn),0),ints_len(s));

/// Computes updated state for x86-control cc build at.
fn cc_build_at(work:ints,graph:ints,blocks:int,maxn:int,arity:int,reserve:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = blocks<1 || maxn<1 || arity<0 || arity>6 || reserve<0 ||
    ints_len(graph)<8*blocks || ints_len(work)<=cc_floor(blocks,maxn)+reserve ? xc_error(work,0) :
    cc_complete(iterate(cc_step,blocks,ints_set(ints_set(work,0,0),cc_meta(maxn),ints_len(work)),
      graph,cc_pack2(blocks,maxn),cc_pack2(arity,cc_floor(blocks,maxn)+reserve)),maxn);

/// Computes updated state for x86-control cc build.
fn cc_build(work:ints,graph:ints,blocks:int,maxn:int,arity:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = cc_build_at(work,graph,blocks,maxn,arity,0);

/// Computes updated state for x86-control cc build image.
fn cc_build_image(work:ints,graph:ints,prefix:ints,blocks:int,maxn:int,arity:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = xc_prepend(cc_build_at(work,graph,blocks,maxn,arity,ints_len(prefix)),prefix);
