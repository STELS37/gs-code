import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
// Bounded read-only semantic projection of verified GSR1 raw source and
// actual canonical S1 metadata / S2 typed evidence. No independent source lexer.
// The trusted harness runs the pinned compiler stages on exact frame bytes.
// This reader validates structure/binding, NOT authenticity of supplied stages.
// v1: 1..8 sorted unqualified single-function objects, <=4096 source bytes,
// scalar int/bool and explicit body; direct calls only. Unknown closure rejects.
// GSM1 input: magic,u64 gsr_len,meta_len,typed_len,ordinal, then exact streams.
// GSM2 output: magic,total,ordinal,count,closure_mask,root64,source64,meta64,
// typed64,name_len,name, 5 SHA256 identities (exec/doc/signature/effect/contract),
// then each closure member length+name+u64 field-read mask 29 (exec/sig/effect/contract) in pinned order. All lengths little endian.
/// Read one native compiler u32 word from exact stage output.
effect(mmap) fn sm_w(p:int,i:int)->int=buf_u64(p,4*i)&4294967295;
/// Equal exact bytes.
effect(mmap) fn sm_eq_step(ok:int,i:int,a:int,b:int)->int=ok==1&&buf_byte(a,i)==buf_byte(b,i)?1:0;
/// Compare bounded exact byte slices.
effect(mmap) fn sm_eq(a:int,b:int,n:int)->int=iterate(sm_eq_step,n,1,a,b);
/// Copy exact source bytes.
effect(mmap) fn sm_copy_step(d:int,i:int,s:int)->int=d+(buf_set_byte(d,i,buf_byte(s,i))&0);
/// Copy a validated slice.
effect(mmap) fn sm_copy(d:int,s:int,n:int)->int=iterate(sm_copy_step,n,d,s);
/// Native SHA256 hex digest from exact preimage.
effect(mmap) fn sm_hash(c:int,p:int,n:int)->int=
  let a=s256_init(c) in let b=s256_update(c+(a&0),p,n) in
  let z=s256_final_hex(c+(b&0)) in c+240+(z&0);
/// Require canonical SHA spelling.
effect(mmap) fn sm_hex_step(ok:int,i:int,p:int)->int=
  let v=buf_byte(p,i) in ok==1&&((v>=48&&v<=57)||(v>=97&&v<=102))?1:0;
/// Compare name bytes in strict ascending order.
effect(mmap) fn sm_cmp_step(c:int,i:int,a:int,b:int)->int=
  c!=0?c:buf_byte(a,i)<buf_byte(b,i)?-1:buf_byte(a,i)>buf_byte(b,i)?1:0;
/// Compare exact bounded names.
effect(mmap) fn sm_lt(a:int,al:int,b:int,bl:int)->int=
  let c=iterate(sm_cmp_step,al<bl?al:bl,0,a,b) in c<0||(c==0&&al<bl)?1:0;
/// A narrow unqualified GS identifier in the pinned manifest.
effect(mmap) fn sm_name_step(ok:int,i:int,p:int)->int=
  let v=buf_byte(p,i) in
  ok==1&&((v>=65&&v<=90)||(v>=97&&v<=122)||v==95||(i>0&&v>=48&&v<=57))?1:0;
/// Find the first tab without crossing the row bound.
effect(mmap) fn sm_tab_step(k:int,i:int,p:int,n:int)->int=
  k>=0?k:i<n&&buf_byte(p,i)==9?i:-1;
/// Address one bounded canonical source object record.
fn sm_obj(s:int,i:int)->int=s+512+128*i;
/// Mark validation failure without emitting bytes.
effect(mmap) fn sm_bad(s:int)->int=s+(buf_set_u64(s,168,1)&0);
/// Verify one exact GSR1 manifest row and its length-prefixed raw body.
effect(mmap) fn sm_raw_row(s:int,i:int)->int=
  buf_u64(s,168)!=0?s:
  let mp=buf_u64(s,16) in let ml=buf_u64(s,24) in let pos=buf_u64(s,32) in
  let raw=buf_u64(s,0) in let rl=buf_u64(s,8) in let rp=buf_u64(s,40) in
  pos>=ml||rp+8>rl?sm_bad(s):
  let key=mp+pos in let l=iterate(sm_tab_step,65,-1,key,ml-pos) in
  l<1||l>64||pos+l+131>ml||buf_byte(key,l+65)!=9||buf_byte(key,l+130)!=10||
  iterate(sm_name_step,l,1,key)!=1||iterate(sm_hex_step,64,1,key+l+1)!=1||
  iterate(sm_hex_step,64,1,key+l+66)!=1||
  (i>0&&sm_lt(buf_u64(sm_obj(s,i-1),0),buf_u64(sm_obj(s,i-1),8),key,l)!=1)?sm_bad(s):
  let n=buf_u64(raw,rp) in let so=buf_u64(s,48) in
  n<1||n>4096||so+n>4096||rp+8+n>rl||buf_byte(raw,rp+7+n)!=10?sm_bad(s):
  let digest=sm_hash(s+100000,raw+rp+8,n) in
  sm_eq(digest,key+l+1,64)!=1?sm_bad(s):
  let o=sm_obj(s,i) in let cp=sm_copy(s+16384+so,raw+rp+8,n) in
  s+((cp+buf_set_u64(o,0,key)+buf_set_u64(o,8,l)+buf_set_u64(o,16,so)+buf_set_u64(o,24,n)+
      buf_set_u64(s,32,pos+l+131)+buf_set_u64(s,40,rp+8+n)+buf_set_u64(s,48,so+n))&0);
/// Verify exact GSR1 source/root bytes; concatenate objects only in pinned order.
effect(mmap) fn sm_raw(s:int,r:int,n:int,ord:int)->int=
  n<96||n>8192||buf_u64(r,0)!=827478855||buf_u64(r,8)!=n?sm_bad(s):
  let cnt=buf_u64(r,16) in let ml=buf_u64(r,88) in
  cnt<1||cnt>8||ord<0||ord>=cnt||ml<132||96+ml>n||iterate(sm_hex_step,64,1,r+24)!=1?sm_bad(s):
  let h=sm_hash(s+100000,r+96,ml) in
  sm_eq(h,r+24,64)!=1?sm_bad(s):
  let z=buf_set_u64(s,0,r)+buf_set_u64(s,8,n)+buf_set_u64(s,16,r+96)+buf_set_u64(s,24,ml)+
  buf_set_u64(s,32,0)+buf_set_u64(s,40,96+ml)+buf_set_u64(s,48,0)+buf_set_u64(s,56,cnt)+buf_set_u64(s,64,ord) in
  let a=iterate(sm_raw_row,cnt,s+(z&0)) in
  buf_u64(a,32)!=ml||buf_u64(a,40)!=n?sm_bad(a):a;
/// Validate stage token coordinates independently against exact source bytes.
effect(mmap) fn sm_tok_step(s:int,i:int)->int=
  buf_u64(s,168)!=0?s:
  let t=buf_u64(s,104)+16*i in let k=sm_w(t,0) in let p=sm_w(t,1) in let n=sm_w(t,2) in
  k<1||k>66||n<1||p+n>buf_u64(s,48)||
  (i>0&&p<sm_w(t-16,1)+sm_w(t-16,2))?sm_bad(s):s;
/// Address one actual compiler token record.
effect(mmap) fn sm_tok(s:int,i:int)->int=buf_u64(s,104)+16*i;
/// Validate a token kind at an in-range compiler token index.
effect(mmap) fn sm_kind(s:int,i:int,k:int)->int=i>=0&&i<buf_u64(s,112)&&sm_w(sm_tok(s,i),0)==k?1:0;
/// Compare token spelling to one exact source span.
effect(mmap) fn sm_tok_eq(s:int,i:int,p:int,n:int)->int=
  i<0||i>=buf_u64(s,112)?0:
  let t=sm_tok(s,i) in sm_w(t,2)==n&&sm_eq(s+16384+sm_w(t,1),p,n)==1?1:0;
/// Parse an actual compiler-recorded prefix effect list, not raw source search.
effect(mmap) fn sm_eff_step(mask:int,i:int,s:int,first:int)->int=
  mask<0?mask:
  let t=sm_tok(s,first+i) in let kind=sm_w(t,0) in
  i%2==0?(kind!=1||sm_w(t,3)==0?-1:mask|sm_w(t,3)):(kind==22?mask:-1);
/// Find the first actual compiler fn token in a bounded declaration prefix.
effect(mmap) fn sm_find_fn(old:int,i:int,s:int,first:int,last:int)->int=
  old>=0?old:first+i<=last&&sm_kind(s,first+i,10)==1?first+i:-1;
/// Match each compiler parameter's source/type metadata to actual lexical tokens.
effect(mmap) fn sm_param_step(ok:int,i:int,s:int,d:int,fn0:int)->int=
  ok!=1?0:
  let q=fn0+3+4*i in let p=d+32+12*i in let ty=sm_w(p,0) in
  let t=sm_tok(s,q) in
  ty<1||ty>2||sm_kind(s,q,1)!=1||sm_w(t,1)!=sm_w(p,1)||sm_w(t,2)!=sm_w(p,2)||
  sm_kind(s,q+1,23)!=1||sm_kind(s,q+2,ty==1?15:16)!=1?0:
  i+1<sm_w(d,2)&&sm_kind(s,q+3,22)!=1?0:1;
/// Whitespace is the only permitted non-token gap within a v1 declaration.
effect(mmap) fn sm_ws_step(ok:int,i:int,p:int)->int=
  let v=buf_byte(p,i) in ok==1&&(v==9||v==10||v==13||v==32)?1:0;
/// Validate one gap between actual compiler tokens.
effect(mmap) fn sm_gap_step(ok:int,i:int,s:int,first:int)->int=
  ok!=1?0:let a=sm_tok(s,first+i) in let b=a+16 in
  let e=sm_w(a,1)+sm_w(a,2) in
  iterate(sm_ws_step,sm_w(b,1)-e,1,s+16384+e);
/// Match one contract identifier to an actual compiler parameter.
effect(mmap) fn sm_cparam_step(ok:int,i:int,s:int,d:int,t:int)->int=
  ok==1?1:let p=d+32+12*i in
  sm_w(p,0)==1&&sm_w(t,2)==sm_w(p,2)&&sm_eq(s+16384+sm_w(t,1),s+16384+sm_w(p,1),sm_w(t,2))==1?1:0;
/// Reject contract calls or foreign names; only local scalar syntax is admitted.
effect(mmap) fn sm_contract_step(ok:int,i:int,s:int,d:int,lo:int,hi:int)->int=
  ok!=1?0:
  let t=sm_tok(s,lo+i) in let k=sm_w(t,0) in let p=s+16384+sm_w(t,1) in let n=sm_w(t,2) in
  k==1?
    ((lo+i+1<hi&&sm_kind(s,lo+i+1,20)==1)?0:
    (n==6&&buf_byte(p,0)==114&&buf_byte(p,1)==101&&buf_byte(p,2)==115&&buf_byte(p,3)==117&&buf_byte(p,4)==108&&buf_byte(p,5)==116)?1:
    iterate(sm_cparam_step,sm_w(d,2),0,s,d,t)):
  (k==2||k==19||k==20||k==21||k==23||(k>=27&&k<=45))?1:0;
/// Require simple local ensures clauses; unknown contract grammar needs a richer AST exporter.
effect(mmap) fn sm_clause_step(ok:int,i:int,s:int,d:int,lo:int)->int=
  ok!=1?0:
  let q=lo+4*i in let rt=sm_w(d,3) in let t=sm_tok(s,q+1) in
  let p=s+16384+sm_w(t,1) in let op=sm_w(sm_tok(s,q+2),0) in
  let rhs=sm_tok(s,q+3) in let k=sm_w(rhs,0) in
  sm_kind(s,q,19)!=1||sm_kind(s,q+1,1)!=1||sm_w(t,2)!=6||
  buf_byte(p,0)!=114||buf_byte(p,1)!=101||buf_byte(p,2)!=115||buf_byte(p,3)!=117||
  buf_byte(p,4)!=108||buf_byte(p,5)!=116||op<30||op>35||rt!=1?0:
  k==2?1:k==1&&iterate(sm_cparam_step,sm_w(d,2),0,s,d,rhs)==1?1:0;
/// Validate object-to-declaration identity and canonical field boundaries.
effect(mmap) fn sm_decl_step(s:int,i:int)->int=
  buf_u64(s,168)!=0?s:
  let o=sm_obj(s,i) in let d=buf_u64(s,120)+128*i in
  let first=i==0?0:buf_u64(sm_obj(s,i-1),40)+1 in
  let b0=sm_w(d,4) in let b1=sm_w(d,5) in let ar=sm_w(d,2) in let rt=sm_w(d,3) in
  first>=b0||b0>=b1||b1>=buf_u64(s,112)||ar>6||rt<1||rt>2||sm_w(d,6)!=i+2||sm_w(d,7)>1?sm_bad(s):
  let fn0=iterate(sm_find_fn,32,-1,s,first,b0-1) in
  fn0<first||fn0+5>=b0?sm_bad(s):
  let eff=fn0==first?0:
    (sm_kind(s,first,53)!=1||sm_kind(s,first+1,20)!=1||sm_kind(s,fn0-1,21)!=1||fn0-first<4||(fn0-first)%2!=0?-1:
    iterate(sm_eff_step,fn0-first-3,0,s,first+2)) in
  let close=fn0+3+(ar==0?0:4*ar-1) in let ret=close+2 in
  eff<0||ret>=b0-1||sm_kind(s,fn0+1,1)!=1||sm_kind(s,fn0+2,20)!=1||
  sm_kind(s,close,21)!=1||sm_kind(s,close+1,25)!=1||sm_kind(s,ret,rt==1?15:16)!=1||
  sm_kind(s,b0-1,26)!=1||sm_kind(s,b1,24)!=1||
  sm_w(sm_tok(s,fn0+1),1)!=sm_w(d,0)||sm_w(d,1)!=buf_u64(o,8)||
  sm_tok_eq(s,fn0+1,buf_u64(o,0),buf_u64(o,8))!=1||
  iterate(sm_param_step,ar,1,s,d,fn0)!=1?sm_bad(s):
  let start=buf_u64(o,16) in let end=start+buf_u64(o,24) in
  let fp=sm_w(sm_tok(s,first),1) in let lp=sm_w(sm_tok(s,b1),1)+sm_w(sm_tok(s,b1),2) in
  let lo=ret+1 in let hi=b0-1 in
  fp<start||lp>end||iterate(sm_gap_step,b1-first,1,s,first)!=1||
  iterate(sm_ws_step,end-lp,1,s+16384+lp)!=1||
  (hi>lo&&((hi-lo)%4!=0||iterate(sm_clause_step,(hi-lo)/4,1,s,d,lo)!=1||iterate(sm_contract_step,hi-lo,1,s,d,lo,hi)!=1))?sm_bad(s):
  s+((buf_set_u64(o,32,b0)+buf_set_u64(o,40,b1)+buf_set_u64(o,48,first)+buf_set_u64(o,56,fn0)+
  buf_set_u64(o,64,ret)+buf_set_u64(o,72,lo)+buf_set_u64(o,80,hi-lo)+buf_set_u64(o,88,eff)+buf_set_u64(o,96,sm_w(d,7))+buf_set_u64(o,120,fp-start))&0);
/// Decode admitted v1 plain or v2/v3 position-bearing raw operation tags.
effect(mmap) fn sm_ir_op(p:int,ver:int)->int=
  let t=sm_w(p,0) in ver>=2?t&255:t;
/// Verify one canonical lowered row; dynamic/unsupported calls fail closed.
effect(mmap) fn sm_ir_step(mask:int,i:int,p:int,n:int,ver:int,srcn:int)->int=
  mask<0?mask:
  let r=p+44*i in let op=sm_ir_op(r,ver) in
  op<1||op>19||(ver>=2&&(sm_w(r,0)>>8)>srcn)?-1:
  op!=19?mask:
  let id=sm_w(r,1) in id<2||id>=n+2?-1:mask|(1<<(id-2));
/// Validate exact S1 inventory record and collect direct semantic call edge mask.
effect(mmap) fn sm_graph_step(s:int,i:int)->int=
  buf_u64(s,168)!=0?s:
  let g=buf_u64(s,128) in let used=buf_u64(s,136) in let pos=buf_u64(s,192) in
  pos+15>used?sm_bad(s):
  let r=g+4*pos in let id=sm_w(r,0)-2 in let nr=sm_w(r,5) in let rr=sm_w(r,6) in
  let n=buf_u64(s,56) in let mask=buf_u64(s,200) in
  id<0||id>=n||nr<1||nr>128||rr<1||rr>nr||pos+15+11*nr>used||(mask&(1<<id))!=0?sm_bad(s):
  let d=buf_u64(s,120)+128*id in let ar=sm_w(d,2) in
  sm_w(r,7)!=(ar==0?1:ar)||sm_w(r,8)!=sm_w(d,3)?sm_bad(s):
  let edges=iterate(sm_ir_step,nr,0,r+60,n,sm_w(g,1)&255,buf_u64(s,48)) in edges<0?sm_bad(s):
  let o=sm_obj(s,id) in
  s+((buf_set_u64(o,104,r)+buf_set_u64(o,112,edges)+buf_set_u64(s,192,pos+15+11*nr)+
  buf_set_u64(s,200,mask|(1<<id))+buf_set_u64(s,184,buf_u64(s,184)+nr))&0);
/// Expand actual direct edges for one included symbol.
effect(mmap) fn sm_closure_step(mask:int,i:int,s:int)->int=
  (mask&(1<<i))==0?mask:mask|buf_u64(sm_obj(s,i),112);
/// Bounded fixed-point closure over at most eight exact symbols.
effect(mmap) fn sm_closure_pass(mask:int,i:int,s:int)->int=iterate(sm_closure_step,buf_u64(s,56),mask,s);
/// Match canonical resolver opcode mapping for the admitted scalar subset.
fn sm_typed_op(v:int)->int=
  v==1?1:v==2||v==17||v==18?2:v==19?3:v==16?5:
  (v>=3&&v<=6)||(v>=13&&v<=15)?v+6:
  v>=7&&v<=10?v+8:v==11||v==12?v+2:0;
/// Reconstruct one actual constant's u32 word from compiler byte fields.
effect(mmap) fn sm_const(p:int,i:int)->int=
  sm_w(p,i)+256*sm_w(p,i+1)+65536*sm_w(p,i+2)+16777216*sm_w(p,i+3);
/// Check exact typed operands; a positive call value is its 1-based local row.
effect(mmap) fn sm_typed_arg(ok:int,i:int,a:int,b:int,off:int,call:int,ver:int,srcn:int)->int=
  ok!=1?0:let w=sm_w(a,(call>0?3:1)+i) in
  let packed=call>0&&ver==3 in let v=packed?w&16383:w in
  let d=packed?w>>14:0 in let c=sm_w(a,0)>>8 in
  (packed&&(v>=call||w>2147483647||(d>0&&(c<1||c+d-1>srcn))))||
  v<1||sm_w(b,6+i)!=off+v?0:1;
/// Verify one typed row's correspondence to the exact admitted lowered row.
effect(mmap) fn sm_typed_row(ok:int,i:int,a:int,b:int,off:int,ver:int,srcn:int)->int=
  ok!=1?0:
  let x=a+44*i in let y=b+104*i in let op=sm_ir_op(x,ver) in let ty=sm_w(y,1) in
  sm_w(y,0)!=sm_typed_op(op)||ty<1||ty>2?0:
  op==1?sm_w(y,2)==sm_w(x,1)+1?1:0:
  op==2?ty==1&&sm_w(y,3)==sm_const(x,3)&&sm_w(y,6)==sm_const(x,7)?1:0:
  op==17||op==18?ty==2&&sm_w(y,3)==op-17?1:0:
  op==19?(sm_w(y,4)!=sm_w(x,1)||sm_w(y,5)!=sm_w(x,2)||sm_w(x,2)>6?0:
  iterate(sm_typed_arg,sm_w(x,2),1,x,y,off,i+1,ver,srcn)):
  iterate(sm_typed_arg,op==16?3:op==15?1:2,1,x,y,off,0,ver,srcn);
/// Verify typed compiler output symbol table, not an asserted text graph.
effect(mmap) fn sm_typed_step(mask:int,i:int,s:int,t:int,n:int)->int=
  mask<0?mask:
  let q=t+4*(9+26*n+44*i) in let id=sm_w(q,0)-2 in let g=buf_u64(s,200) in
  id<0||id>=buf_u64(s,56)||(g&(1<<id))==0||(mask&(1<<id))!=0||sm_w(q,1)<1||sm_w(q,1)>n?-1:
  let d=buf_u64(s,120)+128*id in let ar=sm_w(d,2) in
  let r=buf_u64(sm_obj(s,id),104) in let nr=sm_w(r,5) in let off=buf_u64(s,208) in
  sm_w(q,2)!=(ar==0?1:ar)||sm_w(q,3)!=sm_w(d,3)||off+nr>n||sm_w(q,1)!=off+sm_w(r,6)||
  iterate(sm_typed_row,nr,1,r+60,t+4*(9+26*off),off,sm_w(buf_u64(s,128),1)&255,buf_u64(s,48))!=1?-1:
  (mask|(1<<id))+(buf_set_u64(s,208,off+nr)&0);
/// Bind verified typed evidence shape to actual S1 reachable declaration set.
effect(mmap) fn sm_typed(s:int,t:int,tn:int)->int=
  tn<8240||tn>65536||sm_w(t,0)!=1||sm_w(t,2047)!=0?sm_bad(s):
  let used=sm_w(t,1) in let p=t+8192 in let nr=sm_w(p,1) in let nf=sm_w(p,2) in
  sm_w(p,0)!=61101||tn!=8192+4*used||nr!=buf_u64(s,184)||nf!=buf_u64(s,176)||
  sm_w(p,4)!=4294967294||
  sm_w(p,3)!=nf+(sm_w(buf_u64(s,128),1)>>8)*65536?sm_bad(s):
  let orig=9+26*nr+44*nf in let gu=buf_u64(s,136) in
  used!=orig+4+gu?sm_bad(s):
  let bind=p+4*orig in
  sm_w(bind,0)!=827608916||sm_w(bind,1)!=1||sm_w(bind,2)!=orig||sm_w(bind,3)!=gu||
  sm_eq(bind+16,buf_u64(s,128),4*gu)!=1?sm_bad(s):
  let z=buf_set_u64(s,208,0) in
  let m=iterate(sm_typed_step,nf,0,s+(z&0),p,nr) in
  m!=buf_u64(s,200)||buf_u64(s,208)!=nr||sm_w(p,9+26*nr+44*(nf-1))!=buf_u64(s,64)+2?sm_bad(s):s;
/// Match every byte admitted by the actual compiler wrapper to pinned GSR1 source.
effect(mmap) fn sm_source_step(ok:int,i:int,s:int,p:int)->int=
  ok==1&&sm_w(p,i)==buf_byte(s+16384,i)?1:0;
/// Verify Stage1 exact inventory and appended actual compiler metadata.
effect(mmap) fn sm_metadata(s:int,m:int,mn:int,t:int,tn:int)->int=
  mn<8240||mn>65536||sm_w(m,0)!=1||sm_w(m,2047)!=0?sm_bad(s):
  let sz=sm_w(m,1) in let g=m+8192 in let used=sm_w(g,5) in let nf=sm_w(g,2) in let nr=sm_w(g,3) in
  let cnt=buf_u64(s,56) in let ord=buf_u64(s,64) in
  sm_w(g,0)!=61423||((sm_w(g,1)&255)<1||(sm_w(g,1)&255)>3)||nf<1||nf>cnt||nr<1||nr>256||
  sm_w(g,4)!=ord+2||sm_w(g,7)!=0||used!=8+15*nf+11*nr||mn!=8192+4*sz||sz<=used+8?sm_bad(s):
  let p=g+4*used in let fc=sm_w(p,5) in let tc=sm_w(p,6) in
  sm_w(p,0)!=827608912||sm_w(p,1)!=1||sm_w(p,2)!=buf_u64(s,48)||sm_w(p,3)!=ord||sm_w(p,4)!=used||
  fc!=cnt||tc<1||tc>512||sz!=used+8+32*fc+4*tc+buf_u64(s,48)||
  iterate(sm_source_step,buf_u64(s,48),1,s,p+32+128*fc+16*tc)!=1?sm_bad(s):
  let z=buf_set_u64(s,104,p+32+128*fc)+buf_set_u64(s,112,tc)+buf_set_u64(s,120,p+32)+
  buf_set_u64(s,128,g)+buf_set_u64(s,136,used)+buf_set_u64(s,176,nf)+buf_set_u64(s,192,8)+buf_set_u64(s,184,0)+buf_set_u64(s,200,0) in
  let a=iterate(sm_tok_step,tc,s+(z&0)) in
  let b=iterate(sm_decl_step,fc,a) in
  buf_u64(b,168)!=0||buf_u64(sm_obj(b,fc-1),40)!=tc-1?sm_bad(b):
  let c=iterate(sm_graph_step,nf,b) in
  let mask=iterate(sm_closure_pass,fc,1<<ord,c) in
  buf_u64(c,168)!=0||buf_u64(c,192)!=used||buf_u64(c,184)!=nr||mask!=buf_u64(c,200)?sm_bad(c):
  let z2=buf_set_u64(c,152,mask) in sm_typed(c+(z2&0),t,tn);
/// Append one fixed-width integer to canonical field preimage.
effect(mmap) fn sm_u(dst:int,pos:int,v:int)->int=pos+8+(buf_set_u64(dst,pos,v)&0);
/// Append exact arbitrary bytes to canonical field preimage.
effect(mmap) fn sm_b(dst:int,pos:int,p:int,n:int)->int=pos+n+(sm_copy(dst+pos,p,n)&0);
/// Serialize one compiler parameter signature with exact type and name.
effect(mmap) fn sm_sig_step(pos:int,i:int,s:int,d:int,out:int)->int=
  let p=d+32+12*i in let n=sm_w(p,2) in
  sm_b(out,sm_u(out,sm_u(out,pos,sm_w(p,0)),n),s+16384+sm_w(p,1),n);
/// Serialize one actual contract token from the compiler lexer, no raw scanner.
effect(mmap) fn sm_contract_hash_step(pos:int,i:int,s:int,lo:int,out:int)->int=
  let t=sm_tok(s,lo+i) in let n=sm_w(t,2) in
  sm_b(out,sm_u(out,sm_u(out,pos,sm_w(t,0)),n),s+16384+sm_w(t,1),n);
/// Normalize one v3 call operand without changing adjacent canonical bytes.
effect(mmap) fn sm_exec_arg_canon(out:int,i:int,p:int,pos:int)->int=
  out+(buf_set_u64(out,pos+12+4*i,(sm_w(p,3+i)&16383)+(sm_w(p,4+i)<<32))&0);
/// Serialize actual local lowered rows; replace ordinal call target with stable key.
effect(mmap) fn sm_exec_step(pos:int,i:int,s:int,r:int,out:int)->int=
  let p=r+60+44*i in let ver=sm_w(buf_u64(s,128),1)&255 in let op=sm_ir_op(p,ver) in let x=sm_b(out,pos,p,44) in
  // The semantic exec identity excludes authored position metadata.
  let c=ver>=2?buf_set_u64(out+(x&0),pos,op+(sm_w(p,1)<<32)):0 in
  op!=19?sm_u(out,x+(c&0),0):
  let o=sm_obj(s,sm_w(p,1)-2) in let n=buf_u64(o,8) in
  let c2=ver==3?iterate(sm_exec_arg_canon,sm_w(p,2),out+(c&0),p,pos):out+(c&0) in
  let z=buf_set_u64(c2,pos+4,sm_w(p,2)<<32) in
  sm_b(out,sm_u(out,x+(z&0),n),buf_u64(o,0),n);
/// Store one canonical field's full digest into exact output frame.
effect(mmap) fn sm_field(s:int,i:int,o:int,d:int,r:int,out:int)->int=
  let p=s+65536 in let tag=sm_u(p,0,i+1) in
  let n=i==0?iterate(sm_exec_step,sm_w(r,5),sm_u(p,sm_u(p,tag,sm_w(r,5)),sm_w(r,6)),s,r,p):
  i==1?sm_b(p,sm_u(p,tag,buf_u64(o,120)),s+16384+buf_u64(o,16),buf_u64(o,120)):
  i==2?iterate(sm_sig_step,sm_w(d,2),sm_u(p,sm_u(p,tag,sm_w(d,2)),sm_w(d,3)),s,d,p):
  i==3?sm_u(p,sm_u(p,tag,buf_u64(o,88)),buf_u64(o,96)):
  iterate(sm_contract_hash_step,buf_u64(o,80),sm_u(p,tag,buf_u64(o,80)),s,buf_u64(o,72),p) in
  let h=sm_hash(s+100000,p,n) in sm_copy(out+64*i,h,64)&0;
/// Emit selected field identity record in exact canonical closure order.
effect(mmap) fn sm_fields_step(s:int,i:int,o:int,d:int,r:int,out:int)->int=
  s+(sm_field(s,i,o,d,r,out)&0);
/// Serialize each reached symbol key, pinned order.
effect(mmap) fn sm_readkey_step(pos:int,i:int,s:int,out:int)->int=
  (buf_u64(s,152)&(1<<i))==0?pos:
  let o=sm_obj(s,i) in sm_u(out,sm_b(out,sm_u(out,pos,buf_u64(o,8)),buf_u64(o,0),buf_u64(o,8)),29);
/// Build bounded projection frame; no bytes emitted before all validation.
effect(mmap,write) fn sm_emit(s:int,m:int,mn:int,t:int,tn:int)->int=
  let out=s+32768 in let ord=buf_u64(s,64) in let o=sm_obj(s,ord) in let d=buf_u64(s,120)+128*ord in let r=buf_u64(o,104) in
  let z=buf_set_u64(out,0,843928391)+buf_set_u64(out,16,ord)+buf_set_u64(out,24,buf_u64(s,56))+buf_set_u64(out,32,buf_u64(s,152)) in
  let a=sm_copy(out+40+(z&0),buf_u64(s,0)+24,64) in
  let b=sm_copy(out+104+(a&0),sm_hash(s+100000,s+16384,buf_u64(s,48)),64) in
  let c=sm_copy(out+168+(b&0),sm_hash(s+100000,m,mn),64) in
  let e=sm_copy(out+232+(c&0),sm_hash(s+100000,t,tn),64) in
  let pos=sm_b(out,sm_u(out,296+(e&0),buf_u64(o,8)),buf_u64(o,0),buf_u64(o,8)) in
  let q=iterate(sm_fields_step,5,s,o,d,r,out+pos) in
  let n=iterate(sm_readkey_step,buf_u64(q,56),pos+320,q,out) in
  let w=buf_set_u64(out,8,n) in sys_write(1,out+(w&0),n)==n?0:1;
/// Read at most one inert framed compiler evidence stream.
effect(read,mmap) fn sm_read(n:int,i:int,p:int)->int=
  n<0||n>=262144?n:
  let got=sys_read(0,p+n,262144-n) in got<0?-1:n+got;
/// Projection entry: no path, process, network, mutation or arbitrary parser.
effect(read,mmap,write,exit) fn main()->int=
  cli_argc()!=1?sys_exit(2):
  let p=sys_mmap_rw(524288) in p<=0?sys_exit(2):
  let n=iterate(sm_read,64,0,p) in
  n<40||n>=262144||buf_u64(p,0)!=827151175?sys_exit(2):
  let gl=buf_u64(p,8) in let ml=buf_u64(p,16) in let tl=buf_u64(p,24) in let ord=buf_u64(p,32) in
  gl<96||gl>8192||ml<8240||ml>65536||tl<8240||tl>65536||ord<0||ord>7||40+gl+ml+tl!=n?sys_exit(2):
  let g=p+40 in let m=g+gl in let t=m+ml in let s=p+262144 in
  let a=sm_raw(s,g,gl,ord) in
  buf_u64(a,168)!=0?sys_exit(1):
  let b=sm_metadata(a,m,ml,t,tl) in
  buf_u64(b,168)!=0?sys_exit(1):sys_exit(sm_emit(b,m,ml,t,tl));
