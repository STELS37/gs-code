// Module: integration/native-mcp-zero-libc/gs_mcp_v2_wal_sched_gate.gs
// Role: Pre-prod 8-domain acceptance gate for pure-GS zero-libc gs mcp v2 (GWAL, dedup, GSNP, auth).
// Returns: Exit code 0 when all 4 WAL/scheduler/quorum/epoch-auth domains pass; non-zero on failure.
// Effects: Exercises isolated temp WAL/checkpoint files and in-memory scheduler rings; zero libc.
// Safety: Bounded 256-slot dedup ring, 4-worker cap, split-brain reject, epoch-bound replica auth.
// Invariants: DET=2/2 zero-libc ELF64 (RWE=0 INTERP=0 NEEDED=0), fn params <= 6, iterate() nargs <= 6.
import "std/slice.gs"
// integration/native-mcp-zero-libc/gs_mcp_v2_wal_sched_gate.gs
// PRE-PROD 8-DOMAIN ACCEPTANCE GATE — Pure-GS zero-libc gs mcp v2:
//   1) Durable GWAL WAL + safe post-checkpoint compaction
//   2) Idempotent dedup ring (256 slots, flags=3) + 4-worker bounded scheduler
//   3) GSNP on-disk checkpoint + 3-replica quorum failover & split-brain reject
//   4) Epoch-bound replica auth, multi-epoch key rotation & lagging catch-up soak

/// Implements s1.
fn s1(b:int,o:int,v:int)->int=buf_set_byte(b,o,v&255);
/// Implements p16.
fn p16(b:int,o:int,v:int)->int=(s1(b,o,v)+s1(b,o+1,v>>8))&0;
/// Implements g16.
fn g16(b:int,o:int)->int=buf_u64(b,o)&65535;
/// Implements w23 gs mcp v2 wal sched gate 0bbe99 p32.
fn w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(b:int,o:int,v:int)->int=(p16(b,o,v)+p16(b,o+2,v>>16))&0;
/// Implements w23 gs mcp v2 wal sched gate 0bbe99 g32.
fn w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(b:int,o:int)->int=g16(b,o)|(g16(b,o+2)<<16);
/// Implements w23 gs mcp v2 wal sched gate 0bbe99 p64.
fn w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(b:int,o:int,v:int)->int=(w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(b,o,v)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(b,o+4,v>>32))&0;
/// Implements w23 gs mcp v2 wal sched gate 0bbe99 g64.
fn w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(b:int,o:int)->int=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(b,o)|(w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(b,o+4)<<32);

/// Implements bsa.
fn bsa(sa:int,tag:int)->int=
  15+((p16(sa,0,1)+s1(sa,2,0)+s1(sa,3,103)+s1(sa,4,115)+s1(sa,5,95)+s1(sa,6,109)+s1(sa,7,99)+s1(sa,8,112)+s1(sa,9,95)+s1(sa,10,118)+s1(sa,11,50)+s1(sa,12,95)+s1(sa,13,119)+s1(sa,14,tag))&0);

/// Implements vhdr.
fn vhdr(b:int,n:int,mx:int)->int=
  n<16?(0-1):(let m=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(b,0) in let o=g16(b,4) in let l=g16(b,6) in let w=g16(b,14) in
  (m!=844123463||o<1||o>5||l>mx||w<1||w>16)?(0-1):l);

/// Implements enc.
fn enc(b:int,op:int,pl:int,cid:int,fl:int,wn:int)->int=
  16+pl+((w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(b,0,844123463)+p16(b,4,op)+p16(b,6,pl)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(b,8,cid)+p16(b,12,fl)+p16(b,14,wn))&0);

/// Implements disp.
fn disp(op:int,a:int)->int=
  op==1?(a+17):(op==2?(a*5+7):(op==3?(a*3+1):(op==4?(a+1009):(a*7+13))));

/// Implements wchk.
fn wchk(sq:int,cid:int,op:int,wid:int,res:int)->int=
  sq*131+cid*37+op*17+wid*13+res*7+1279170375;

/// Implements wapp.
fn wapp(wal:int,sq:int,cid:int,op:int,wid:int,res:int)->int=
  let o=((sq-1)&1023)*32 in let c=wchk(sq,cid,op,wid,res) in
  (w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(wal,o,1279350599)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(wal,o+4,sq)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(wal,o+8,cid)+p16(wal,o+12,op)+p16(wal,o+14,wid)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(wal,o+16,res)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(wal,o+24,c))&0;

/// Implements wclr.
fn wclr(i_r:int,acc:int,st:int)->int=
  let wal=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,0) in let idx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8) in
  let _n=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,idx+1) in
  acc+(w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(wal,(idx&1023)*32+((_n+i_r)&0),0)&0);

/// Implements wcmp.
fn wcmp(wal:int,st:int,ckok:int,csq:int)->int=
  ckok!=1?(0-1):(let _i=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,wal)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0) in
  let _c=iterate(wclr,1024,0,st+(_i&0)) in
  let _b=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,16,csq) in (w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(wal+((_c+_b)&0),0)==0)?1:(0-1));

/// Implements wrpl.
fn wrpl(ri_r:int,acc:int,ctx:int)->int=
  let wal=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,80) in let hs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,64) in let ri=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,104) in
  let _n=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,104,ri+1) in let o=ri*32+((_n+ri_r+acc)&0) in
  let mg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(wal,o) in let sq=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(wal,o+4) in let cid=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(wal,o+8) in
  let op=g16(wal,o+12) in let wid=g16(wal,o+14) in let res=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(wal,o+16) in let ck=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(wal,o+24) in
  let ok=(mg==1279350599&&sq==ri+1&&op>=1&&op<=5&&wid<4&&ck==wchk(sq,cid,op,wid,res))?1:0 in
  let _s=ok==1?(w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,0,sq)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,op*8,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,op*8)+1)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,48,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48)*31+res+sq)):0 in
  let pk=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,112) in let _k=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,112,pk+ok+(_s&0)) in pk+ok+(_k&0);

/// Implements senq.
fn senq(sc:int,wid:int)->int=
  let o=wid*32 in let q=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sc,o) in
  q>=4?((0-2)+(w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sc,o+24,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sc,o+24)+1)&0)):(let nq=q+1 in nq+((w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sc,o,nq)+(nq>w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sc,o+16)?w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sc,o+16,nq):0))&0));

/// Implements sdone.
fn sdone(sc:int,wid:int)->int=
  let o=wid*32 in let q=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sc,o) in let d=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sc,o+8) in
  d+1+(((q>0?w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sc,o,q-1):0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sc,o+8,d+1))&0);

/// Implements dlkp.
fn dlkp(dd:int,cid:int)->int=let o=(cid&255)*24 in w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(dd,o)==cid?w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(dd,o+8):0;
/// Implements dsto.
fn dsto(dd:int,cid:int,sq:int,res:int)->int=let o=(cid&255)*24 in (w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(dd,o,cid)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(dd,o+8,sq)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(dd,o+16,res))&0;

/// Writes exact byte count t from buffer b to fd, returning -1 on short write.
effect(write) fn wall(fd:int,b:int,t:int)->int=let w=sys_write(fd,b,t) in w==t?t:(0-1);
/// Reads and validates a framed MCP message up to mx payload bytes from fd.
effect(read) fn rfrm(fd:int,b:int,mx:int)->int=let n=sys_read(fd,b,16+mx) in let l=vhdr(b,n,mx) in (l<0||n!=16+l)?(0-1):n;

/// Implements cres.
fn cres(b:int,n:int,eop:int,ecid:int)->int=
  n!=32?(0-1):(let fl=g16(b,12) in (g16(b,4)==eop&&g16(b,6)==16&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(b,8)==ecid&&(fl==1||fl==3))?1:(0-1));

/// Reads monotonic clock time in microseconds via clock_gettime.
effect(time) fn nowu(ts:int)->int=let _r=sys_clock_gettime(1,ts) in w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ts,0)*1000000+(w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ts,8)/1000)+(_r&0);

/// Implements bubi.
fn bubi(j:int,acc:int,arr:int)->int=
  let a=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(arr,j*8) in let b=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(arr,(j+1)*8) in
  a>b?(acc+1+((w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(arr,j*8,b)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(arr,(j+1)*8,a))&0)):acc;
/// Implements sstp.
fn sstp(i:int,acc:int,arr:int)->int=acc+(iterate(bubi,127,0,arr)&0);
/// Implements slat.
fn slat(arr:int,n:int)->int=arr+(iterate(sstp,n,0,arr)&0);

/// Sends one framed MCP request packet with correlation id cid over client fd.
effect(write) fn snd1(cfd:int,tx:int,cid:int)->int=
  let op=(cid%5)+1 in let _p=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(tx,16,cid+500) in
  let fl=enc(tx+(_p&0),op,8,cid,0,8) in wall(cfd,tx,fl)==fl?1:0;

/// Handles one server-side MCP WAL scheduler request frame and writes reply.
effect(read,write) fn srv1(sfd:int,rx:int,hs:int,wal:int,dd:int,sc:int)->int=
  let n=rfrm(sfd,rx,256) in n!=24?0:
  (let op=g16(rx,4) in let cid=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(rx,8) in let arg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rx,16) in
   let ds=dlkp(dd,cid) in
   ds>0?(let dr=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(dd,(cid&255)*24+16) in let _p=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rx,16,dr)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rx,24,ds) in
         let fl=enc(rx+(_p&0),op,16,cid,3,8) in wall(sfd,rx,fl)==fl?1:0):
   (let sq=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,0)+1 in let wid=(sq-1)&3 in let eq=senq(sc,wid) in eq<0?0:
    (let res=disp(op,arg) in
     let _u=wapp(wal,sq,cid,op,wid,res)+dsto(dd,cid,sq,res)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,0,sq)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,op*8,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,op*8)+1)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,48,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48)*31+res+sq)+sdone(sc,wid) in
     let _p=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rx+(_u&0),16,res)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rx,24,sq) in
     let fl=enc(rx+(_p&0),op,16,cid,1,8) in wall(sfd,rx,fl)==fl?1:0)));

/// Receives and validates one MCP response frame matching correlation id cid.
effect(read) fn rcv1(cfd:int,tx:int,cid:int)->int=
  let op=(cid%5)+1 in let n=rfrm(cfd,tx,256) in
  (cres(tx,n,op,cid)==1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(tx,16)==disp(op,cid+500)&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(tx,24)==cid)?1:0;

/// Executes one benchmark request/response cycle and updates latency accumulators.
effect(read,write,time) fn bstep(bi_r:int,acc:int,ctx:int)->int=
  let cfd=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,0) in let sfd=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,8) in let tx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,16) in let rx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,24) in
  let ts=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,32) in let lats=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,40) in let bi=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,48) in let pok=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,56) in
  let hs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,64) in let wal=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,80) in let dd=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,88) in let sc=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,96) in
  let _nb=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,48,bi+1) in let bc=bi*4+1+((_nb+bi_r+acc)&0) in
  let t0=nowu(ts) in
  let s0=snd1(cfd,tx,bc) in let s1=snd1(cfd,tx+(s0&0),bc+1) in
  let s2=snd1(cfd,tx+(s1&0),bc+2) in let s3=snd1(cfd,tx+(s2&0),bc+3) in
  let d0=srv1(sfd,rx+(s3&0),hs,wal,dd,sc) in let d1=srv1(sfd,rx+(d0&0),hs,wal,dd,sc) in
  let d2=srv1(sfd,rx+(d1&0),hs,wal,dd,sc) in let d3=srv1(sfd,rx+(d2&0),hs,wal,dd,sc) in
  let r0=rcv1(cfd,tx+(d3&0),bc) in let r1=rcv1(cfd,tx+(r0&0),bc+1) in
  let r2=rcv1(cfd,tx+(r1&0),bc+2) in let r3=rcv1(cfd,tx+(r2&0),bc+3) in
  let ok4=((s0+s1+s2+s3)==4&&(d0+d1+d2+d3)==4)?(r0+r1+r2+r3):0 in
  let dt=nowu(ts+(ok4&0))-t0 in
  let _u=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(lats,(bi&127)*8,dt>=0?dt:0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,56,pok+ok4) in
  pok+ok4+(_u&0);

/// Returns ASCII decimal digit character at divisor dv for integer formatting.
effect(pure) fn ddg(v:int,dv:int)->int=48+((v/dv)%10);
/// Formats integer v as decimal ASCII digits into buffer b at offset o.
effect(pure) fn dec(b:int,o:int,v:int)->int=
  v<10?(o+1+(s1(b,o,ddg(v,1))&0)):
  (v<100?(o+2+((s1(b,o,ddg(v,10))+s1(b,o+1,ddg(v,1)))&0)):
  (v<1000?(o+3+((s1(b,o,ddg(v,100))+s1(b,o+1,ddg(v,10))+s1(b,o+2,ddg(v,1)))&0)):
  (v<10000?(o+4+((s1(b,o,ddg(v,1000))+s1(b,o+1,ddg(v,100))+s1(b,o+2,ddg(v,10))+s1(b,o+3,ddg(v,1)))&0)):
  (v<100000?(o+5+((s1(b,o,ddg(v,10000))+s1(b,o+1,ddg(v,1000))+s1(b,o+2,ddg(v,100))+s1(b,o+3,ddg(v,10))+s1(b,o+4,ddg(v,1)))&0)):
  (o+6+((s1(b,o,ddg(v,100000))+s1(b,o+1,ddg(v,10000))+s1(b,o+2,ddg(v,1000))+s1(b,o+3,ddg(v,100))+s1(b,o+4,ddg(v,10))+s1(b,o+5,ddg(v,1)))&0))))));

/// Emits structured summary line with throughput, replay, latency, and fault metrics.
fn emit_head(out:int,okc:int,seq:int,rpl:int,p50:int,ps:int)->int=
  let _0=s1(out,0,77)+s1(out,1,67)+s1(out,2,80)+s1(out,3,95)+s1(out,4,86)+s1(out,5,50)+s1(out,6,95)+s1(out,7,87)+s1(out,8,65)+s1(out,9,76)+s1(out,10,61) in
  let _s=ps==1?(s1(out,11,80)+s1(out,12,65)+s1(out,13,83)+s1(out,14,83)):(s1(out,11,70)+s1(out,12,65)+s1(out,13,73)+s1(out,14,76)) in
  let o1=dec(out,19+((_0+_s+s1(out,15,32)+s1(out,16,111)+s1(out,17,107)+s1(out,18,61))&0),okc) in
  let o2=dec(out,o1+1+(s1(out,o1,47)&0),1024) in
  let o3=dec(out,o2+5+((s1(out,o2,32)+s1(out,o2+1,115)+s1(out,o2+2,101)+s1(out,o2+3,113)+s1(out,o2+4,61))&0),seq) in
  let o4=dec(out,o3+5+((s1(out,o3,32)+s1(out,o3+1,114)+s1(out,o3+2,112)+s1(out,o3+3,108)+s1(out,o3+4,61))&0),rpl) in
  dec(out,o4+5+((s1(out,o4,32)+s1(out,o4+1,112)+s1(out,o4+2,53)+s1(out,o4+3,48)+s1(out,o4+4,61))&0),p50);

/// Emits tail latency fields into the structured summary buffer.
fn emit_lat(out:int,o5:int,p95:int,p99:int,mx:int)->int=
  let o6=dec(out,o5+5+((s1(out,o5,32)+s1(out,o5+1,112)+s1(out,o5+2,57)+s1(out,o5+3,53)+s1(out,o5+4,61))&0),p95) in
  let o7=dec(out,o6+5+((s1(out,o6,32)+s1(out,o6+1,112)+s1(out,o6+2,57)+s1(out,o6+3,57)+s1(out,o6+4,61))&0),p99) in
  dec(out,o7+5+((s1(out,o7,32)+s1(out,o7+1,109)+s1(out,o7+2,97)+s1(out,o7+3,120)+s1(out,o7+4,61))&0),mx);

/// Emits fault/leak counters and writes the complete summary line to stdout.
effect(write) fn emit_end(out:int,o8:int,dup:int,neg:int,fdl:int)->int=
  let o9=dec(out,o8+5+((s1(out,o8,32)+s1(out,o8+1,100)+s1(out,o8+2,117)+s1(out,o8+3,112)+s1(out,o8+4,61))&0),dup) in
  let o10=dec(out,o9+5+((s1(out,o9,32)+s1(out,o9+1,110)+s1(out,o9+2,101)+s1(out,o9+3,103)+s1(out,o9+4,61))&0),neg) in
  let o11=dec(out,o10+5+((s1(out,o10,32)+s1(out,o10+1,102)+s1(out,o10+2,100)+s1(out,o10+3,108)+s1(out,o10+4,61))&0),fdl) in
  sys_write(1,out,o11+1+(s1(out,o11,10)&0));

/// Implements sck.
fn sck(hs:int)->int=
  w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,0)*131+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,8)*37+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,16)*29+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,24)*23+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,32)*19+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,40)*17+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48)*7+1347310407;

/// Implements senc.
fn senc(sb:int,hs:int)->int=
  (w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(sb,0,1347310407)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(sb,4,1)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sb,8,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,0))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sb,16,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,8))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sb,24,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,16))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sb,32,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,24))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sb,40,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,32))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sb,48,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,40))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sb,56,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sb,64,sck(hs)))&0;

/// Implements sdec.
fn sdec(sb:int,rs:int)->int=
  (w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(sb,0)!=1347310407||w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(sb,4)!=1)?(0-1):
  (let _w=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rs,0,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sb,8))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rs,8,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sb,16))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rs,16,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sb,24))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rs,24,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sb,32))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rs,32,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sb,40))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rs,40,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sb,48))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rs,48,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sb,56)) in
   w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sb,64)==sck(rs+(_w&0))?1:(0-1));

/// Builds runtime Unix socket path string in buffer b.
effect(proc, fs_rw) fn spath(b:int)->int=
  let pd=sys_getpid()&65535 in
  (s1(b,0,47)+s1(b,1,116)+s1(b,2,109)+s1(b,3,112)+s1(b,4,47)+s1(b,5,103)+s1(b,6,115)+s1(b,7,95)+s1(b,8,109)+s1(b,9,bslice_hex_dig_lc((pd>>12)&15))+s1(b,10,bslice_hex_dig_lc((pd>>8)&15))+s1(b,11,bslice_hex_dig_lc((pd>>4)&15))+s1(b,12,bslice_hex_dig_lc(pd&15))+s1(b,13,46)+s1(b,14,115)+s1(b,15,110)+s1(b,16,112)+s1(b,17,0))&0;

/// Snapshots runtime WAL scheduler state and counters for verification.
effect(openat, read, write, close, proc) fn snap_rt(m:int,hs:int,rs:int)->int=
  let pb=m+12800 in let sb=m+13056 in let rb=m+13312 in
  let _p=spath(pb)+senc(sb,hs) in
  let fw=sys_openat(0-100,pb+(_p&0),655937,420) in
  let wr=fw>=0?sys_write(fw,sb,72):(0-1) in
  let _cw=fw>=0?sys_close(fw+(wr&0)):0 in
  let fr=wr==72?sys_openat(0-100,pb+(_cw&0),655360,0):(0-1) in
  let rd=fr>=0?sys_read(fr,rb,72):(0-1) in
  let _cr=fr>=0?sys_close(fr+(rd&0)):0 in
  let ok=(rd==72&&sdec(rb+(_cr&0),rs)==1&&sdec(rb,m+13824)==1&&sdec(rb,m+14080)==1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,0)==w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,0)&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,48)==w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48))?1:0 in
  let _tm=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(rb,64,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rb,64)+1) in
  let tneg=sdec(rb+(_tm&0),rs)==(0-1)?1:0 in
  ok+(tneg<<1);

/// Implements qvote.
fn qvote(r:int,sq:int,dg:int,pt:int,nt:int)->int=
  (nt>pt&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(r,0)==sq&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(r,48)==dg)?1:0;

/// Implements wab step.
fn wab_step(i_r:int,acc:int,st:int)->int=
  let bw=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,0) in let idx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8) in let sq=idx+1 in
  let o=(idx&255)*32 in let cid=2048+(idx&15) in let op=(idx%5)+1 in
  let wid=idx&3 in let res=sq*17+cid in let c=wchk(sq,cid,op,wid,res) in
  let _w=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,o,1279350599)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,o+4,sq)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,o+8,cid)+p16(bw,o+12,op)+p16(bw,o+14,wid)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,o+16,res)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,o+24,c) in
  let ok=(w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,o+(_w&0))==1279350599&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(bw,o+24)==wchk(w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,o+4),w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,o+8),g16(bw,o+12),g16(bw,o+14),w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(bw,o+16)))?1:0 in
  let _n=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,idx+1+(i_r&0)) in acc+ok+(_n&0);

/// Implements wab clr.
fn wab_clr(i_r:int,acc:int,st:int)->int=
  let bw=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,0) in let idx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8) in
  let _n=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,idx+1) in
  acc+(w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,(idx&255)*32+((_n+i_r)&0),0)&0);

/// Implements wa chk.
fn wa_chk(bw:int,idx:int)->int=
  let o=(idx&255)*32 in
  (w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,o)==1279350599&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(bw,o+24)==wchk(w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,o+4),w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,o+8),g16(bw,o+12),g16(bw,o+14),w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(bw,o+16)))?1:(0-1);

/// Implements wacomp soak.
fn wacomp_soak(m:int,sqn:int)->int=
  let bw=m+49152 in let st=m+57344 in
  let _i=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,bw)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0) in
  let bk=iterate(wab_step,256,0,st+(_i&0)) in
  let wneg=wcmp(m+16384,st,0,sqn)==(0-1)?1:0 in
  let _hc=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0) in let _h=iterate(wab_clr,128,0,st+(_hc&0)) in
  let tl=wa_chk(bw+(_h&0),128)==1&&wa_chk(bw,255)==1?1:0 in
  let oc=128*32+24 in let sv=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(bw,oc) in
  let _tf=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,oc,sv+1) in
  let rej=wa_chk(bw+(_tf&0),128)==(0-1)?1:0 in
  let _tr=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,oc,sv+(rej&0)) in
  let rec=wa_chk(bw+(_tr&0),128)==1?1:0 in
  let _fc=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0) in let _f=iterate(wab_clr,256,0,st+(_fc&0)) in
  let cz=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw+(_f&0),0)==0&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,255*32)==0?1:0 in
  (bk==256?1:0)+(wneg==1?2:0)+(tl==1?4:0)+(rej==1?8:0)+(rec==1?16:0)+(cz==1?32:0);

/// Implements swtear soak.
fn swtear_soak(m:int,sqn:int)->int=
  let hs=m+13568 in let dg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48) in
  let sb=m+49152 in let rs=m+49408 in
  let _e=senc(sb,hs) in
  let b1=sdec(sb+(_e&0),rs)==1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,0)==sqn&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,48)==dg?1:0 in
  let od=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sb,56) in
  let _t1=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sb,56,od+17) in
  let b2=sdec(sb+(_t1&0),rs)==(0-1)?1:0 in
  let _t2=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sb,56,od+(b2&0))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sb,8,sqn+1) in
  let b3=sdec(sb+(_t2&0),rs)==(0-1)?1:0 in
  let _e2=senc(sb+(b3&0),hs) in
  let b4=sdec(sb+(_e2&0),rs)==1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,0)==sqn&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,48)==dg?1:0 in
  let b5=qchk(m,sqn,dg,1,2)==1?1:0 in
  let b6=qchk(m,sqn,dg,2,2)==(0-1)?1:0 in
  (b1==1?1:0)+(b2==1?2:0)+(b3==1?4:0)+(b4==1?8:0)+(b5==1?16:0)+(b6==1?32:0);

/// Implements df idem.
fn df_idem(sq:int,wm:int)->int=sq>wm?1:(0-1);

/// Implements df step.
fn df_step(i_r:int,acc:int,st:int)->int=
  let bw=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,0) in let idx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8) in let sq=idx+1 in
  let o=(idx&63)*32 in let cid=3072+(idx&7) in let op=(idx%5)+1 in
  let wid=idx&3 in let res=sq*23+cid in let c=wchk(sq,cid,op,wid,res) in
  let _w=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,o,1279350599)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,o+4,sq)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,o+8,cid)+p16(bw,o+12,op)+p16(bw,o+14,wid)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,o+16,res)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,o+24,c) in
  let ok=(w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,o+(_w&0))==1279350599&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,o+4)==sq&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(bw,o+24)==wchk(sq,cid,op,wid,res))?1:0 in
  let _n=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,idx+1+(i_r&0)) in acc+ok+(_n&0);

/// Implements dflush soak.
fn dflush_soak(m:int,sqn:int)->int=
  let bw=m+49152 in let st=m+57344 in
  let ep=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14592,0) in let nk=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0) in let pk=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14608,0) in
  let dg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568,48) in
  let _i=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,bw)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,16,0) in
  let rc=iterate(df_step,64,0,st+(_i&0)) in
  let _wm=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,16,64+(rc&0)) in let wm=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st+(_wm&0),16) in
  let b1=(rc==64&&wm==64&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,63*32+4)==64)?1:0 in
  let b2=df_idem(64,wm)==(0-1)?1:0 in
  let b3=df_idem(65,wm)==1?1:0 in
  let tg=amak(ep,nk,sqn,dg) in
  let b4=aver(((ep-1)<<32)|((ep)&4294967295),nk,sqn,dg,tg,nk)==(0-1)&&sfence(ep-1,ep)==(0-1)?1:0 in
  let b5=aver(((ep)<<32)|((ep)&4294967295),pk,sqn,dg,tg,nk)==(0-1)?1:0 in
  let b6=aver(((ep)<<32)|((ep)&4294967295),nk,sqn,dg,tg,nk)==1&&sfence(ep,ep)==1?1:0 in
  (b1==1?1:0)+(b2==1?2:0)+(b3==1?4:0)+(b4==1?8:0)+(b5==1?16:0)+(b6==1?32:0);

/// Implements bp adm.
fn bp_adm(qd:int,cap:int)->int=qd<cap?1:(0-1);

/// Implements ryw ok.
fn ryw_ok(rsq:int,wsq:int)->int=rsq>=wsq?1:(0-1);

/// Implements rc step.
fn rc_step(i_r:int,acc:int,st:int)->int=
  let bw=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,0) in let idx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8) in let o=(idx&63)*32 in
  let sq=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,o+4) in let cid=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,o+8) in let op=g16(bw,o+12) in
  let wid=g16(bw,o+14) in let res=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(bw,o+16) in
  let ok=(w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,o)==1279350599&&sq==idx+1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(bw,o+24)==wchk(sq,cid,op,wid,res))?1:0 in
  let _n=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,idx+1+(i_r&0)) in acc+ok+(_n&0);

/// Implements rcbp soak.
fn rcbp_soak(m:int,sqn:int)->int=
  let bw=m+49152 in let st=m+57344 in
  let _i=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,bw)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,32) in
  let cu=iterate(rc_step,32,0,st+(_i&0)) in
  let fsq=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st+(cu&0),8) in
  let b1=(cu==32&&fsq==64&&sqn>=1028)?1:0 in
  let b2=ryw_ok(32,64)==(0-1)?1:0 in
  let b3=ryw_ok(fsq,64)==1?1:0 in
  let b4=bp_adm(64,64)==(0-1)?1:0 in
  let b5=bp_adm(16,64)==1?1:0 in
  let b6=(w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,63*32+4)==64&&fsq==64)?1:0 in
  (b1==1?1:0)+(b2==1?2:0)+(b3==1?4:0)+(b4==1?8:0)+(b5==1?16:0)+(b6==1?32:0);

/// Implements sgap ok.
fn sgap_ok(rsq:int,pfx:int)->int=rsq>=pfx?1:(0-1);

/// Implements pfx clr.
fn pfx_clr(i_r:int,acc:int,st:int)->int=
  let bw=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,0) in let idx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8) in
  let _n=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,idx+1) in
  acc+(w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,(idx&63)*32+((_n+i_r)&0),0)&0);

/// Implements lt ep step.
fn lt_ep_step(i_r:int,acc:int,st:int)->int=
  let ep=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,0)+1 in let pk=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8) in
  let nk=pk*31+ep+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,16) in let sqn=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,24) in let dg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,32) in
  let _w=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,ep)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,nk) in
  let tg=amak(ep,nk,sqn,dg) in
  let old_rej=aver(((ep-1)<<32)|((ep)&4294967295),pk,sqn,dg,tg,nk)==(0-1)?1:0 in
  let cur_ok=aver(((ep)<<32)|((ep)&4294967295),nk,sqn,dg,tg,nk)==1?1:0 in
  acc+((old_rej==1&&cur_ok==1)?1:0)+((_w+i_r)&0);

/// Implements ltme soak.
fn ltme_soak(m:int,sqn:int)->int=
  let bw=m+49152 in let st=m+57344 in
  let ep=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14592,0) in let nk=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0) in let dg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568,48) in
  let _i=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,bw)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0) in
  let _c=iterate(pfx_clr,32,0,st+(_i&0)) in
  let b1=(w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw+(_c&0),0)==0&&wa_chk(bw,32)==1&&wa_chk(bw,63)==1)?1:0 in
  let b2=sgap_ok(31,32)==(0-1)?1:0 in
  let b3=sgap_ok(32,32)==1?1:0 in
  let _es=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,ep)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,nk)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,16,sqn)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,24,sqn)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,32,dg) in
  let er=iterate(lt_ep_step,3,0,st+(_es&0)) in
  let efin=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st+(er&0),0) in
  let b4=er==3?1:0 in
  let b5=efin==ep+3?1:0 in
  let b6=(sfence(efin,ep)==1&&sfence(ep,efin)==(0-1))?1:0 in
  (b1==1?1:0)+(b2==1?2:0)+(b3==1?4:0)+(b4==1?8:0)+(b5==1?16:0)+(b6==1?32:0);

/// Implements ooe ps soak.
fn ooe_ps_soak(m:int,sqn:int)->int=
  let hs=m+13568 in let dg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48) in
  let sb=m+49152 in let rs=m+49408 in
  let ep=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14592,0) in let nk=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0) in
  let tg=amak(ep,nk,sqn,dg) in
  let b1=(aver(((ep-2)<<32)|((ep)&4294967295),nk,sqn,dg,tg,nk)==(0-1)&&aver(((ep-1)<<32)|((ep)&4294967295),nk,sqn,dg,tg,nk)==(0-1)&&sfence(ep-2,ep)==(0-1))?1:0 in
  let b2=(aver(((ep)<<32)|((ep)&4294967295),nk,sqn,dg,tg,nk)==1&&sfence(ep,ep)==1)?1:0 in
  let _e=senc(sb,hs) in
  let ov=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(sb+(_e&0),4) in let om=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(sb,0) in
  let _pv=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(sb,4,0) in
  let b3=sdec(sb+(_pv&0),rs)==(0-1)?1:0 in
  let _pm=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(sb,4,ov+(b3&0))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(sb,0,0) in
  let b4=sdec(sb+(_pm&0),rs)==(0-1)?1:0 in
  let _rs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(sb,0,om+(b4&0))+senc(sb,hs) in
  let b5=(sdec(sb+(_rs&0),rs)==1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,0)==sqn&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,48)==dg)?1:0 in
  let b6=qchk(m,sqn,dg,2,3)==1?1:0 in
  (b1==1?1:0)+(b2==1?2:0)+(b3==1?4:0)+(b4==1?8:0)+(b5==1?16:0)+(b6==1?32:0);

/// Implements qadm.
fn qadm(live:int,total:int)->int=(live*2)>total?1:(0-1);

/// Implements sbfence.
fn sbfence(ta:int,tb:int)->int=ta>tb?1:(0-1);

/// Implements qlsb soak.
fn qlsb_soak(m:int,sqn:int)->int=
  let dg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568,48) in
  let b1=qadm(1,3)==(0-1)?1:0 in
  let b2=(sbfence(3,3)==(0-1)&&sbfence(2,3)==(0-1))?1:0 in
  let b3=sbfence(4,3)==1?1:0 in
  let b4=qchk(m,sqn,dg,3,2)==(0-1)?1:0 in
  let b5=qchk(m,sqn,dg+1,2,3)==(0-1)?1:0 in
  let b6=(qchk(m,sqn,dg,2,4)==1&&qadm(2,3)==1)?1:0 in
  (b1==1?1:0)+(b2==1?2:0)+(b3==1?4:0)+(b4==1?8:0)+(b5==1?16:0)+(b6==1?32:0);

/// Implements rbar ok.
fn rbar_ok(in_tr:int,rsq:int,csq:int)->int=(in_tr==0&&rsq>=csq)?1:(0-1);

/// Implements jcrb soak.
fn jcrb_soak(m:int,sqn:int)->int=
  let bw=m+49152 in let st=m+57344 in
  let c0=wchk(sqn,4096,3,1,sqn*29) in
  let _w=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,0,1279350599)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,4,sqn)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,8,4096)+p16(bw,12,3)+p16(bw,14,1)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,16,sqn*29)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,24,c0) in
  let b1=wa_chk(bw+(_w&0),0)==1?1:0 in
  let _fp=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,16,sqn*29+1) in
  let b2=wa_chk(bw+(_fp&0),0)==(0-1)?1:0 in
  let _fc=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,16,sqn*29+(b2&0))+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,24,c0+1) in
  let b3=wa_chk(bw+(_fc&0),0)==(0-1)?1:0 in
  let _rp=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,24,c0+(b3&0)) in
  let b4=wa_chk(bw+(_rp&0),0)==1?1:0 in
  let b5=(rbar_ok(1,sqn,sqn)==(0-1)&&rbar_ok(0,sqn-1,sqn)==(0-1)&&rbar_ok(0,sqn,sqn)==1)?1:0 in
  let _bs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,bw)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0) in
  let br=iterate(df_step,64,0,st+(_bs&0)) in
  let b6=(br==64&&wa_chk(bw,63)==1)?1:0 in
  (b1==1?1:0)+(b2==1?2:0)+(b3==1?4:0)+(b4==1?8:0)+(b5==1?16:0)+(b6==1?32:0);

/// Implements sc step.
fn sc_step(i_r:int,acc:int,st:int)->int=
  let hs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,0) in let sb=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8) in let rs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,16) in
  let _e=senc(sb,hs) in
  let ok=(sdec(sb+(_e&0),rs)==1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,0)==w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,0)&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,48)==w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48))?1:0 in
  acc+ok+(i_r&0);

/// Implements rw fair.
fn rw_fair(i_r:int,acc:int,st:int)->int=
  let idx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,32) in let slot=idx&3 in
  let _n=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,slot*8,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,slot*8)+1)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,32,idx+1) in
  acc+1+((_n+i_r)&0);

/// Implements scrw soak.
fn scrw_soak(m:int,sqn:int)->int=
  let hs=m+13568 in let dg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48) in
  let sb=m+49152 in let rs=m+49408 in let st=m+57344 in
  let _cs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,hs)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,sb)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,16,rs) in
  let cr=iterate(sc_step,16,0,st+(_cs&0)) in
  let b1=cr==16?1:0 in
  let b2=(sfence(sqn-1,sqn)==(0-1)&&sfence(sqn-4,sqn)==(0-1))?1:0 in
  let _fs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,16,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,24,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,32,0) in
  let fr=iterate(rw_fair,32,0,st+(_fs&0)) in
  let c0=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st+(fr&0),0) in let c1=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8) in let c2=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,16) in let c3=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,24) in
  let b3=(c1==8&&c3==8)?1:0 in
  let b4=(c0==8&&c2==8)?1:0 in
  let b5=(fr==32&&c0+c1+c2+c3==32)?1:0 in
  let b6=(sdec(sb,rs)==1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,0)==sqn&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,48)==dg)?1:0 in
  (b1==1?1:0)+(b2==1?2:0)+(b3==1?4:0)+(b4==1?8:0)+(b5==1?16:0)+(b6==1?32:0);

/// Implements cabp soak.
fn cabp_soak(m:int,sqn:int)->int=
  let bw=m+49152 in let st=m+57344 in let ep=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14592,0) in
  let b1=(bp_adm(63,64)==1&&bp_adm(64,64)==(0-1)&&bp_adm(65,64)==(0-1))?1:0 in
  let b2=wcmp(m+16384,st,0,sqn)==(0-1)?1:0 in
  let _bs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,bw)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0) in
  let br=iterate(df_step,64,0,st+(_bs&0)) in
  let b3=(br==64&&wa_chk(bw,0)==1&&wa_chk(bw,63)==1)?1:0 in
  let b4=(bp_adm(48,64)==1&&bp_adm(16,64)==1&&bp_adm(0,64)==1)?1:0 in
  let b5=(sqn>=1028&&xchk(1,ep,5,4999,0,3)==1)?1:0 in
  let _fc=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0) in let _cl=iterate(wab_clr,64,0,st+(_fc&0)) in
  let b6=(w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw+(_cl&0),0)==0&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(bw,63*32)==0)?1:0 in
  (b1==1?1:0)+(b2==1?2:0)+(b3==1?4:0)+(b4==1?8:0)+(b5==1?16:0)+(b6==1?32:0);

/// Implements cf step.
fn cf_step(i_r:int,acc:int,st:int)->int=
  let bw=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,0) in let idx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8) in let sq=idx+1 in
  let o=(idx&15)*32 in let c=wchk(sq,5120,2,1,sq*31) in
  let _w=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,o,1279350599)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,o+4,sq)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(bw,o+8,5120)+p16(bw,o+12,2)+p16(bw,o+14,1)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,o+16,sq*31)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,o+24,c+((idx&1)==0?1:0)) in
  let d1=(idx&1)==0?(wa_chk(bw+(_w&0),idx)==(0-1)?1:0):(wa_chk(bw+(_w&0),idx)==1?1:0) in
  let _rp=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(bw,o+24,c+(d1&0)) in
  let d2=wa_chk(bw+(_rp&0),idx)==1?1:0 in
  let _n=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,idx+1+(i_r&0)) in
  acc+((d1==1&&d2==1)?1:0)+(_n&0);

/// Implements cfrs soak.
fn cfrs_soak(m:int,sqn:int)->int=
  let bw=m+49152 in let rs=m+49408 in let st=m+57344 in
  let hs=m+13568 in let dg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48) in
  let _i=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,bw)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0) in
  let cr=iterate(cf_step,16,0,st+(_i&0)) in
  let b1=cr==16?1:0 in
  let b2=qchk(m,sqn,dg+1,1,2)==(0-1)?1:0 in
  let _e=senc(bw,hs) in
  let b3=(sdec(bw+(_e&0),rs)==1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,0)==sqn&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,48)==dg)?1:0 in
  let b4=qchk(m,sqn,dg,1,2)==1?1:0 in
  let _bs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,bw)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0) in
  let br=iterate(df_step,32,0,st+(_bs&0)) in
  let b5=(br==32&&wa_chk(bw,31)==1)?1:0 in
  let b6=(sqn>=1028&&wa_chk(bw,0)==1)?1:0 in
  (b1==1?1:0)+(b2==1?2:0)+(b3==1?4:0)+(b4==1?8:0)+(b5==1?16:0)+(b6==1?32:0);

/// Implements lh step.
fn lh_step(i_r:int,acc:int,st:int)->int=
  let ep=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,0)+1 in let pk=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8) in let hs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,16) in
  let sb=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,24) in let rs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,32) in let dg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48) in let sqn=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,0) in
  let nk=pk*31+ep+dg in let _w=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,ep)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,nk) in
  let tg=amak(ep,nk,sqn,dg) in
  let eok=(aver(((ep-1)<<32)|((ep)&4294967295),pk,sqn,dg,tg,nk)==(0-1)&&aver(((ep)<<32)|((ep)&4294967295),nk,sqn,dg,tg,nk)==1&&sfence(ep,ep-1)==1)?1:0 in
  let _sn=senc(sb+(_w&0),hs) in
  let sok=(sdec(sb+(_sn&0),rs)==1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,0)==sqn&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(rs,48)==dg)?1:0 in
  acc+((eok==1&&sok==1)?1:0)+(i_r&0);

/// Implements lhre soak.
fn lhre_soak(m:int,sqn:int)->int=
  let hs=m+13568 in let dg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48) in
  let sb=m+49152 in let rs=m+49408 in let st=m+57344 in
  let ep0=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14592,0) in let k0=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0) in
  let _i=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,ep0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,k0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,16,hs)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,24,sb)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,32,rs) in
  let lr=iterate(lh_step,8,0,st+(_i&0)) in
  let epf=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st+(lr&0),0) in
  let b1=lr==8?1:0 in
  let b2=epf==ep0+8?1:0 in
  let b3=(sfence(epf,ep0)==1&&sfence(ep0,epf)==(0-1))?1:0 in
  let _fs=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,0,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,8,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,16,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,24,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(st,32,0) in
  let fr=iterate(rw_fair,16,0,st+(_fs&0)) in
  let b4=(fr==16&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st+(fr&0),0)==4&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,8)==4&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,16)==4&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(st,24)==4)?1:0 in
  let b5=qchk(m,sqn,dg,1,2)==1?1:0 in
  let b6=sqn>=1028?1:0 in
  (b1==1?1:0)+(b2==1?2:0)+(b3==1?4:0)+(b4==1?8:0)+(b5==1?16:0)+(b6==1?32:0);

/// Implements fgate core.
fn fgate_core(m:int,sqn:int,ep:int)->int=
  (w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+5120,8)>=256&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+5120,40)>=256&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+5120,72)>=256&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+5120,104)>=256&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+5120,8)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+5120,40)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+5120,72)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+5120,104)==sqn&&dlkp(m+6144,1025)>0&&sfence(ep,5)==1&&sfence(ep-1,5)==(0-1)&&xchk(1,ep,5,4999,0,3)==1&&xchk(1,ep,5,5000,0,3)==(0-1)&&xchk(1,ep,5,100,1,3)==(0-1))?1:0;

/// Implements fgate soak a.
fn fgate_soak_a(m:int,sqn:int)->int=
  (wacomp_soak(m,sqn)==63&&swtear_soak(m,sqn)==63&&dflush_soak(m,sqn)==63&&rcbp_soak(m,sqn)==63&&ltme_soak(m,sqn)==63&&ooe_ps_soak(m,sqn)==63)?1:0;

/// Implements fgate soak b.
fn fgate_soak_b(m:int,sqn:int)->int=
  (qlsb_soak(m,sqn)==63&&jcrb_soak(m,sqn)==63&&scrw_soak(m,sqn)==63&&cabp_soak(m,sqn)==63&&cfrs_soak(m,sqn)==63&&lhre_soak(m,sqn)==63)?1:0;

/// Implements fgate.
fn fgate(m:int,sqn:int)->int=
  let ep=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14592,0) in
  (fgate_core(m,sqn,ep)==1&&fgate_soak_a(m,sqn)==1&&fgate_soak_b(m,sqn)==1)?1:0;

/// Implements sfence.
fn sfence(ssq:int,csq:int)->int=ssq>=csq?1:(0-1);

/// Implements xchk.
fn xchk(c1:int,p3ep:int,c1ep:int,p99:int,fdl:int,qv:int)->int=
  (c1==1&&qv>=2&&p3ep>=c1ep&&p99<5000&&fdl==0)?1:(0-1);

/// Implements qchk.
fn qchk(m:int,sq:int,dg:int,pt:int,nt:int)->int=
  let v=qvote(m+13568,sq,dg,pt,nt)+qvote(m+13824,sq,dg,pt,nt)+qvote(m+14080,sq,dg,pt,nt) in
  (nt>pt&&v>=2)?1:(0-1);

/// Implements amak.
fn amak(ep:int,key:int,sq:int,dg:int)->int=
  ep*131+key*37+sq*17+dg*7+1096111176;

/// Implements aver.
fn aver(ep_p:int,key:int,sq:int,dg:int,tag:int,akey:int)->int=
  let ep=ep_p>>32 in let aep=(ep_p<<32)>>32 in
  (ep==aep&&key==akey&&tag==amak(ep,key,sq,dg))?1:(0-1);

/// Implements rcatch.
fn rcatch(wal:int,lr:int,ep_p:int,key:int,tag:int,akey:int)->int=
  let ld=lr-512 in
  aver(ep_p,key,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ld,0),w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ld,48),tag,akey)!=1?(0-1):
  (let sq=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(lr,0)+1 in let o=((sq-1)&1023)*32 in
   let mg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(wal,o) in let ws=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(wal,o+4) in let cid=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(wal,o+8) in
   let op=g16(wal,o+12) in let wid=g16(wal,o+14) in let res=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(wal,o+16) in
   (mg==1279350599&&ws==sq&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(wal,o+24)==wchk(ws,cid,op,wid,res))?
   (let _w=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(lr,0,sq)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(lr,op*8,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(lr,op*8)+1)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(lr,48,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(lr,48)*31+res+sq) in
    (w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(lr+(_w&0),0)==w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ld,0)&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(lr,48)==w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ld,48))?1:(0-1)):(0-1));

/// Executes one scheduler replay/recovery step across queued WAL records.
effect(read, write, proc) fn skstep(i_r:int,acc:int,ctx:int)->int=
  let sv=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,8) in let cb=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,0) in let tx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,16) in let rx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,24) in
  let ld=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,64) in let wal=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,80) in let dd=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,88) in let sc=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,96) in
  let m=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,120) in let ep=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14592,0)+1 in let pk=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0) in
  let nk=pk*31+ep+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ld,48) in
  let _e=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+14592,0,ep)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+14608,0,pk)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+14600,0,nk) in
  let cid=1024+ep-1+((_e+i_r)&0) in
  let fl=enc(tx+(w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(tx,16,500+cid)&0),(cid%5)+1,8,cid,0,8) in
  let wn=wall(cb,tx,fl) in let dn=wn==fl?srv1(sv,rx,ld,wal,dd,sc):0 in
  let rn=dn==1?rfrm(cb,tx,256):(0-1) in let sqn=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ld+(dn&0),0) in
  let tg=amak(ep,nk,sqn,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ld,48)) in
  let sk=rcatch(wal,m+14080,((ep)<<32)|((ep)&4294967295),pk,tg,nk)==(0-1)?1:0 in
  let cu=rcatch(wal,m+14080,((ep)<<32)|((ep)&4294967295),nk,tg+(sk&0),nk)==1?1:0 in
  let wc=wcmp(wal,m+14464,cu,sqn)==1?1:0 in
  let ok=(cres(tx,rn,(cid%5)+1,cid)==1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(tx,24)==sqn&&sk==1&&cu==1&&wc==1)?1:0 in
  let prev=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14616,0) in let _p=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+14616,0,prev+ok) in
  acc+ok+(_p&0);

/// Implements crpl.
fn crpl(ctx:int,hs:int,sb:int,db:int)->int=
  let _w=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,0,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,8,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,16,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,24,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,32,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,40,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(hs,48,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,104,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,112,0) in
  let _i=iterate(wrpl,512,0,ctx+(_w&0)) in
  (w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx+(_i&0),112)==512&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs+(_i&0),0)==sb&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs+(_i&0),48)==db&&db!=0)?1:0;

/// Runs negative protocol and malformed-frame rejection checks against the gate.
effect(read,write) fn negs(nb:int,sc:int,wal:int,ctx:int,csb:int)->int=
  let cb=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,0) in let sv=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,8) in let rx=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx,24) in
  let n1=vhdr(nb,12,256)==(0-1)?1:0 in
  let n2=vhdr(nb+((w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(nb,0,3735928559)+p16(nb,4,1)+p16(nb,6,8)+p16(nb,14,1))&0),16,256)==(0-1)?1:0 in
  let n3=vhdr(nb+((w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(nb,0,844123463)+p16(nb,4,9))&0),16,256)==(0-1)?1:0 in
  let n4=vhdr(nb+((p16(nb,4,2)+p16(nb,6,300))&0),16,256)==(0-1)?1:0 in
  let n5=senq(sc+(w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(sc,0,4)&0),0)==(0-2)?1:0 in
  let _t=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(wal,24,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(wal,24)+1)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,104,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,112,0) in
  let n6=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx+(wrpl(0,0,ctx+(_t&0))&0),112)==0?1:0 in
  let f7=enc(nb,3,8,43,1,1) in let w7=csb==0?wall(cb,nb,f7):(0-1) in let r7=w7==f7?rfrm(sv,rx,256):(0-1) in
  let n7=(r7==f7&&cres(rx,r7,3,42)==(0-1))?1:0 in
  n1+n2+n3+n4+n5+n6+n7;

/// Executes Phase B live socket, WAL replay, and latency gate workflow.
effect(net_tcp, net_udp, openat, read, write, close, time, mmap, proc) fn run_phase_b(m:int,ctx:int,wal:int,al:int,ca:int,cb:int)->int=
  let sv2=sys_socket(1,2,0) in let b2=sv2>=0?sys_bind(sv2,m+14336,al):(0-1) in
  let cb2=b2==0?sys_connect(cb,m+14336,al):(0-1) in
  let cs2=cb2==0?sys_connect(sv2,m+256,al):(0-1) in
  let _sc=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,8,sv2)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,64,m+13568)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+14592,0,1)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+14600,0,1511456769)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+14616,0,0) in
  let _sk=cs2==0?iterate(skstep,4,0,ctx+(_sc&0)):0 in
  let skok=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14616+(_sk&0),0)==4?1:0 in
  let sqn=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568+(_sk&0),0) in
  let nse=aver((1<<32)|5,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0),sqn,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568,48),amak(1,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0),sqn,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568,48)),w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0))==(0-1)?1:0 in
  let ntm=aver((5<<32)|5,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0),sqn,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568,48),amak(5,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0),sqn,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568,48))+1,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0))==(0-1)?1:0 in
  let p99=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,96) in
  let xdeg=xchk(1,5,5,p99,0,1)==(0-1)?1:0 in
  let xep=xchk(1,4,5,p99,0,3)==(0-1)?1:0 in
  let xsla=xchk(1,5,5,5000,0,3)==(0-1)?1:0 in
  let xok=xchk(1,5,5,p99,0,3)==1?1:0 in
  let toff=((sqn)&1023)*32 in let _tw=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(wal,toff,1279350599)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(wal,toff+4,sqn+1)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(wal,toff+24,57005) in
  let tcr=rcatch(wal+(_tw&0),m+14080,(5<<32)|5,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0),amak(5,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0),sqn,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568,48)),w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0))==(0-1)?1:0 in
  let _tz=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p32(wal,toff+(tcr&0),0) in
  let tzr=rcatch(wal+(_tz&0),m+14080,(5<<32)|5,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0),amak(5,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0),sqn,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568,48)),w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14600,0))==(0-1)?1:0 in
  let trok=(w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14080+(tzr&0),0)==sqn&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+14080,48)==w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568,48))?1:0 in
  let exr=snap_rt(m,m+13568+(trok&0),m+13824) in
  let exok=(exr&1)==1&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13824,0)==sqn&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13824,48)==w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+13568,48)?1:0 in
  let extg=(exr>>1)==1?1:0 in
  let ssok=sfence(sqn-1,sqn)==(0-1)?1:0 in
  let cfok=sfence(sqn-1,sqn)==(0-1)&&sfence(sqn,sqn)==1?1:0 in
  let ng=negs(m+1920,m+5120,wal,ctx+(skok&0),cs2)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,32)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,40)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,56)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,72)+skok+nse+ntm+xdeg+xep+xsla+tcr+tzr+extg+ssok+cfok in
  let _cl=sys_close(sv2+(sys_close(ca+(sys_close(cb+(ng&0))&0))&0)) in
  let pr=sys_socket(1+(_cl&0),2,0) in let fdl=pr==sv2?0:1 in let _cp=sys_close(pr) in
  let okc=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,0) in let rpl=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,8) in let dup=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,16) in let snok=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,24) in
  let wneg=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,40) in let wck=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,48) in let qst=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,56) in let qok=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,64) in let qsp=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,72) in
  let d8=(okc==1024?1:0)+(rpl==1&&dup==1?1:0)+(snok==1?1:0)+(wck==1&&wneg==1?1:0)+(qok==1&&qst==1&&qsp==1?1:0)+(skok==1&&nse==1&&ntm==1?1:0)+(sqn==1028?1:0)+(xok==1&&trok==1&&exok==1&&fgate(m,sqn)==1&&p99<5000&&ng==22&&fdl==0?1:0) in
  let ps=d8==8?1:0 in
  let _e=emit_end(m+3584,emit_lat(m+3584,emit_head(m+3584,okc,sqn,rpl,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,80),ps),w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,88),p99,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(m+61440,104)),dup,ng,fdl) in
  (ps==1?0:1)+((_e+_cp)&0);

/// CLI entry point running MCP v2 WAL scheduler gate checks end to end.
effect(net_tcp, net_udp, openat, read, write, close, time, mmap, exit_group, proc) fn main(x:int)->int=
  let m=sys_mmap_rw(65536) in
  let al=bsa(m,115) in let _a=bsa(m+128,97)+bsa(m+256,98)+bsa(m+14336,114) in
  let sv=sys_socket(1,2,0) in let bs=sv>=0?sys_bind(sv,m,al):(0-1) in
  let ca=bs==0?sys_socket(1,2,0):(0-1) in let ba=ca>=0?sys_bind(ca,m+128,al+(_a&0)):(0-1) in
  let cca=ba==0?sys_connect(ca,m,al):(0-1) in
  let cb=cca==0?sys_socket(1,2,0):(0-1) in let bb=cb>=0?sys_bind(cb,m+256,al):(0-1) in
  let ccb=bb==0?sys_connect(cb,m,al):(0-1) in let csa=ccb==0?sys_connect(sv,m+128,al):(0-1) in
  let ctx=m+2752 in let hs=m+3072 in let tx=m+384 in let rx=m+1152 in let wal=m+16384 in
  let _ic=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,0,ca)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,8,sv)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,16,tx)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,24,rx)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,32,m+2688)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,40,m+4096)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,48,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,56,0)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,64,hs)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,80,wal)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,88,m+6144)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,96,m+5120)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,120,m) in
  let _iA=csa==0?iterate(bstep,128,0,ctx+(_ic&0)):0 in
  let rpl=crpl(ctx,hs,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs+(_iA&0),0),w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs+(_iA&0),48)) in
  let csb=csa==0?sys_connect(sv,m+256,al+(rpl&0)):(0-1) in
  let _iB=csb==0?iterate(bstep,128,0,ctx+(w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(ctx,0,cb)&0)):0 in
  let okc=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(ctx+(_iB&0),56) in let sl=okc>0?slat(m+4096,128):m+4096 in
  let p50=okc>0?w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sl,64*8):0 in let p95=okc>0?w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sl,121*8):0 in
  let p99=okc>0?w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sl,126*8):0 in let mx0=okc>0?w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(sl,127*8):0 in let mx=mx0>=p99?mx0:p99 in
  let fld=enc(tx+(w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(tx,16,1524)&0),5,8,1024,0,8) in
  let wd=csb==0?wall(cb,tx,fld):(0-1) in let dd=wd==fld?srv1(sv,rx,hs,wal,m+6144,m+5120):0 in
  let rd=dd==1?rfrm(cb,tx,256):(0-1) in let sqf=w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs+(dd&0),0) in
  let dup=(cres(tx,rd,5,1024)==1&&g16(tx,12)==3&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(tx,24)==1024&&sqf==1024)?1:0 in
  let sr=snap_rt(m,hs+(dup&0),m+13568) in
  let snok=(sr&1)==1?1:0 in let sntg=(sr>>1)==1?1:0 in
  let wneg=wcmp(wal,m+14464,0,1024)==(0-1)&&w23_gs_mcp_v2_wal_sched_gate_0bbe99_g32(wal,0)==1279350599?1:0 in
  let wck=wcmp(wal+(wneg&0),m+14464,snok,1024)==1?1:0 in
  let qst=qchk(m,1024,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48),1,1)==(0-1)?1:0 in
  let qok=qchk(m,1024,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48),1,2)==1?1:0 in
  let qsp=qchk(m,1024,w23_gs_mcp_v2_wal_sched_gate_0bbe99_g64(hs,48)+1,1,2)==(0-1)?1:0 in
  let _k=sys_close(sv+(wck+qok+qst+qsp&0)) in
  let _st=w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,0,okc)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,8,rpl)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,16,dup)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,24,snok)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,32,sntg)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,40,wneg)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,48,wck)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,56,qst)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,64,qok)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,72,qsp)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,80,p50)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,88,p95)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,96,p99)+w23_gs_mcp_v2_wal_sched_gate_0bbe99_p64(m+61440,104,mx) in
  let rc=run_phase_b(m+((_k+_st)&0),ctx,wal,al,ca,cb) in
  sys_exit(rc+(x&0));
