// PostgreSQL v3 authentication composed from postgres.gs and scram.gs.
// Receives one complete backend frame from pg_receive. SCRAM payloads
// remain borrowed windows in that frame; outgoing PasswordMessage headers
// are prepended inside already-cleared scratch, without copying the proof.
// Header is the SCRAM header. Phase 3 means the server signature was
// verified; phase 5 additionally means PostgreSQL AuthenticationOk arrived.
// Status 9 means no mechanism satisfies the caller's binding selection.
// bindingMode: 0 disabled, 1 prefer PLUS when connection binding is present,
// 2 require PLUS. Connection binding bytes are supplied by the TLS owner.
fn pg_scram_reset(s:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(iterate(sha256_zero_word,ints_len(s),s,0),0,1);
fn pg_scram_mech_byte(i:int)->int =
  ints_get(ints(83,67,82,65,77,45,83,72,65,45,50,53,54,45,80,76,85,83),i,0);
fn pg_scram_mechanism_step(v:int,i:int,input:ints,base:int)->int =
  let c=pg_byte(input,base+9+i),pos=u32_and(v,31),found=u32_and(v,384),matched=u32_and(u32_shr(v,5),3) in
  v<0||u32_and(v,512)!=0?-1:
  c==0?(pos==0?u32_or(found,512):u32_or(96,u32_or(found,
    pos==13&&u32_and(matched,1)!=0?128:pos==18&&u32_and(matched,2)!=0?256:0))):
  pos>=20||!((c>=65&&c<=90)||(c>=48&&c<=57)||c==45||c==95)?-1:
  found+pos+1+(pos<13&&u32_and(matched,1)!=0&&c==pg_scram_mech_byte(pos)?32:0)+
    (pos<18&&u32_and(matched,2)!=0&&c==pg_scram_mech_byte(pos)?64:0);
fn pg_scram_mechanisms(input:ints,base:int,n:int)->int =
  let scanned=iterate(pg_scram_mechanism_step,n-9,96,input,base) in
  scanned<0||u32_and(scanned,512)==0?-1:u32_and(u32_shr(scanned,7),3);
fn pg_scram_binding_step(diff:int,i:int,input:ints)->int =
  u32_or(diff,u32_xor(pg_byte(input,i),ints_get(ints(116,108,115,45,115,101,114,118,101,114,45,101,110,100,45,112,111,105,110,116),i,0)));
fn pg_scram_selection(input:ints,base:int,n:int,channelType:ints,typeBytes:int,channel:ints,channelBytes:int,mode:int)->int =
  !scram_geometry(channelType,typeBytes)||!scram_geometry(channel,channelBytes)||mode<0||mode>2?-2:
  (typeBytes==0)!=(channelBytes==0)?-2:
  typeBytes!=0&&(typeBytes!=20||iterate(pg_scram_binding_step,20,0,channelType)!=0)?-2:
  let offered=pg_scram_mechanisms(input,base,n),bound=mode!=0&&channelBytes!=0 in
  offered<0?-2:bound&&u32_and(offered,2)!=0?2:mode==2?-9:
  u32_and(offered,1)==0?-9:bound?1:0;
fn pg_scram_mechanism_write(s:ints,i:int,start:int)->ints=pg_put(s,start+i,pg_scram_mech_byte(i));
fn pg_scram_wrap_initial(s:ints,plus:bool)->ints =
  scram_status(s)!=1?s:
  let name=plus?18:13,body=ints_get(s,1,0),count=ints_get(s,2,0),prefix=10+name,start=body-prefix,total=count+prefix in
  body<prefix||total>2147483648?scram_fail(s,2):
  let tag=pg_put32(pg_put(s,start,112),start+1,total-1),
    mechanism=pg_put(iterate(pg_scram_mechanism_write,name,tag,start+5),start+5+name,0),
    length=pg_put32(mechanism,body-4,count) in
  ints_set(ints_set(length,1,start),2,total);
fn pg_scram_wrap_response(s:ints)->ints =
  scram_status(s)!=1?s:
  let body=ints_get(s,1,0),count=ints_get(s,2,0),start=body-5 in
  body<5||count>2147483643?scram_fail(s,2):
  ints_set(ints_set(pg_put32(pg_put(s,start,112),start+1,count+4),1,start),2,count+5);
fn pg_scram_begin_selected(s:ints,user:ints,userBytes:int,nonce:ints,nonceBytes:int,channelType:ints,typeBytes:int,channel:ints,channelBytes:int,flag:int)->ints =
  flag<0?scram_fail(s,flag==-9?9:2):
  pg_scram_wrap_initial(scram_begin(s,user,userBytes,nonce,nonceBytes,channelType,flag==2?typeBytes:0,channel,flag==2?channelBytes:0,flag),flag==2);
fn pg_scram_verified(s:ints)->ints =
  scram_status(s)!=1?s:ints_set(ints_set(s,256,scram_magic()),257,3);
fn pg_scram_ack(s:ints,n:int)->ints =
  n!=9?scram_fail(s,2):
  scram_status(s)!=1||ints_get(s,3,0)!=3||ints_get(s,256,0)!=scram_magic()||ints_get(s,257,0)!=3?scram_fail(s,4):
  ints_set(ints_set(iterate(sha256_zero_word,ints_len(s),s,0),0,1),3,5);
fn pg_scram_step_range(s:ints,input:ints,base:int,n:int,user:ints,userBytes:int,nonce:ints,nonceBytes:int,
  channelType:ints,typeBytes:int,channel:ints,channelBytes:int,password:ints,passwordBytes:int,maxIterations:int,bindingMode:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<288?scram_fail(s,3):
    !pg_geometry(s,input,n)||!scram_window(input,base,n)||n<5||pg_u32(input,base+1)!=n-1?scram_fail(s,2):
    pg_byte(input,base)==69?scram_fail(s,7):
    pg_byte(input,base)!=82||n<9?scram_fail(s,2):
    let method=pg_u32(input,base+5),phase=ints_get(s,3,0) in
    method==10?(phase!=0||ints_get(s,256,0)!=0||ints_get(s,257,0)!=0?scram_fail(s,4):
      pg_scram_begin_selected(s,user,userBytes,nonce,nonceBytes,channelType,typeBytes,channel,channelBytes,
        pg_scram_selection(input,base,n,channelType,typeBytes,channel,channelBytes,bindingMode))):
    method==11?(phase!=1?scram_fail(s,4):pg_scram_wrap_response(scram_continue_range(s,password,passwordBytes,input,base+9,n-9,maxIterations))):
    method==12?(phase!=2?scram_fail(s,4):pg_scram_verified(scram_finish_range(s,input,base+9,n-9))):
    method==0?pg_scram_ack(s,n):scram_fail(s,9);
fn pg_scram_step(s:ints,input:ints,n:int,user:ints,userBytes:int,nonce:ints,nonceBytes:int,
  channelType:ints,typeBytes:int,channel:ints,channelBytes:int,password:ints,passwordBytes:int,maxIterations:int,bindingMode:int)->ints
  ensures ints_len(result)==ints_len(s)
  = pg_scram_step_range(s,input,0,n,user,userBytes,nonce,nonceBytes,channelType,typeBytes,channel,channelBytes,password,passwordBytes,maxIterations,bindingMode);
