fn nd_g(g:ints,i:int) -> int = ints_get(g,i,0);

fn nd_envelope(g:ints) -> int =
 let hch=nd_g(g,1),mrev=nd_g(g,2),tk=nd_g(g,3),dist=nd_g(g,4),bk=nd_g(g,5),
     eok=nd_g(g,6),ptok=nd_g(g,7),scnt=nd_g(g,8),dup=nd_g(g,9),sver=nd_g(g,10),
     sch=nd_g(g,11),chm=nd_g(g,12),rrev=nd_g(g,13),sm=nd_g(g,14) in
 hch!=1?1:
 mrev<0?1:
 bk<0?1:
 bk>1?1:
 tk<=0?2:
 dist!=1?2:
 eok!=1?3:
 ptok!=1?3:
 scnt<=0?3:
 dup==1?4:
 sver!=1?5:
 sch!=1?6:
 chm!=1?7:
 rrev<mrev?7:
 sm!=1?8:0;

fn nd_key_sig(g:ints) -> int =
 let ispub=nd_g(g,1),algo=nd_g(g,2),dlen=nd_g(g,3),slen=nd_g(g,4),hm=nd_g(g,5),bk=nd_g(g,6) in
 bk<0?13:
 bk>1?13:
 ispub!=1?10:
 algo==0?slen!=64?12:0:
 algo==1?dlen!=1974?11:hm!=1?11:slen!=3309?12:0:
 11;

fn nd_b64_len_ok(exp:int,b64l:int,grp:int) -> int =
 grp<0?0:
 exp<0?0:
 exp==0?grp!=0?0:b64l!=0?0:1:
 grp==0?0:
 exp<=(grp-1)*3?0:
 exp>grp*3?0:
 b64l!=grp*4?0:1;

fn nd_b64_ref(g:ints) -> int =
 let ilen=nd_g(g,1),hexp=nd_g(g,2),exp=nd_g(g,3),b64l=nd_g(g,4),grp=nd_g(g,5),can=nd_g(g,6),dlen=nd_g(g,7),hok=nd_g(g,8),rsz=nd_g(g,9) in
 ilen<=0?20:
 b64l<=0?21:
 can!=1?21:
 hexp==1?nd_b64_len_ok(exp,b64l,grp)!=1?21:dlen!=exp?21:hok!=1?22:rsz<0?22:0:
 hok!=1?22:
 rsz<0?22:0;

fn nd_port(g:ints) -> int =
 let hcap=nd_g(g,1),cap=nd_g(g,2),isf=nd_g(g,3),fsz=nd_g(g,4) in
 hcap==1?cap<0?30:isf!=1?31:fsz<0?31:fsz>cap?32:0:
 isf!=1?31:
 fsz<0?31:0;

fn gs_native_deployment_core(g:ints) -> int =
 let op=nd_g(g,0) in
 ints_len(g)!=16?99:
 op==0?nd_envelope(g):
 op==1?nd_key_sig(g):
 op==2?nd_b64_ref(g):
 op==3?nd_port(g):
 98;
