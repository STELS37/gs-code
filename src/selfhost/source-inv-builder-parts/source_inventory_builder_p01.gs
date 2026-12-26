// Native GS source-to-inventory compiler (raw ASCII bytes -> 61423 inventory).
// Self-contained Stage 1 frontend enabling full 5-stage self-reproduction with zero Stage-0 seed.
fn ib_g(s:ints,i:int) -> int = ints_get(s,i,-1);
fn ib_fail(s:ints) -> ints = ints_set(s,0,0);
fn ib_eq_step(ok:int,i:int,src:ints,a:int,b:int) -> int =
  ok==1&&ib_c(src,a+i)==ints_get(src,b+i,-2) ? 1 : 0;
fn ib_eq(src:ints,a:int,al:int,b:int,bl:int) -> bool =
  al==bl&&(al==0||(ib_c(src,a)==ints_get(src,b,-2)&&(al==1||(ib_c(src,a+al-1)==ints_get(src,b+al-1,-2)&&iterate(ib_eq_step,al-2,1,src,a+1,b+1)==1))));

fn ib_p2(src:ints,p:int) -> int = ib_c(src,p)+128*ib_c(src,p+1);
fn ib_p3(src:ints,p:int) -> int = ib_p2(src,p)+16384*ib_c(src,p+2);
fn ib_kw_go(src:ints,p:int,l:int,a:int,a2:int) -> int =
  l==2 ? (a2==14182 ? 10 : a2==14185 ? 12 : 1) :
  l==3 ? (a==1913580 ? 11 : a==1914729 ? 15 : a==1962220 ? 54 : 1) :
  l==4 ? (let c=ib_c(src,p+3) in a==1931636&&c==101 ? 13 : a==1832930&&c==108 ? 16 : a==1914729&&c==115 ? 17 : a==1668342&&c==119 ? 50 : a==1931109&&c==109 ? 55 : 1) :
  l==5&&a==1781990&&ib_p2(src,p+3)==13043 ? 14 :
  l==5&&a==1913069&&ib_p2(src,p+3)==13411 ? 56 :
  l==6&&a==1635058&&ib_p3(src,p+3)==1653103 ? 51 :
  l==6&&a==1684325&&ib_p3(src,p+3)==1913317 ? 53 :
  l==8&&a==1864434&&ib_p3(src,p+3)==1881333&&ib_p2(src,p+6)==14821 ? 18 :
  l==8&&a==1914082&&ib_p3(src,p+3)==1668326&&ib_p2(src,p+6)==12908 ? 52 :
  l==7&&a==1898341&&ib_p3(src,p+3)==1669493&&ib_c(src,p+6)==115 ? 19 : 1;

fn ib_builtin(src:ints,p:int,l:int) -> int =
  let a=ib_p3(src,p) in
  a==1914729&&ib_p2(src,p+3)==12275 ?
    (let t=ib_p3(src,p+5) in
      l==8 ? (t==1815276?2:t==1913575?3:t==1913587?4:1) :
      l==11&&t==1816547&&ib_p3(src,p+8)==1913059 ? 29 : 1) :
  l==7&&a==1669737&&ib_p3(src,p+3)==1913074&&ib_c(src,p+6)==101 ? 5 :
  l==4&&a==1783782&&ib_c(src,p+3)==100 ? 30 :
  a==825845 ?
    (l==3 ? 23 : ib_c(src,p+3)!=95 ? 1 :
      let t=ib_p3(src,p+4) in
      l==7 ? (t==1652577?6:t==1782899?8:t==1881203?9:t==1882104?18:t==1914862?19:t==1651297?20:t==1620723?22:t==1784557?24:1) :
      l==6&&ib_p2(src,p+4)==14703 ? 7 :
      l==8&&t==1914866 ? (let c=ib_c(src,p+7) in c==114?25:c==108?26:1) :
      l==10&&t==1784557&&ib_p3(src,p+7)==1733727 ? 28 :
      l==13&&t==1914866&&ib_p2(src,p+7)==12268&&ib_p3(src,p+9)==1732848&&ib_c(src,p+12)==114 ? 27 : 1) :
  a==1979124&&ib_p2(src,p+3)==12276 ?
    (let t=ib_p3(src,p+5) in
      l==8 ? (t==1815276?10:t==1913575?12:1) :
      l==7&&ib_p2(src,p+5)==14945 ? 11 :
      l==11&&t==1816547&&ib_p3(src,p+8)==1913059 ? 13 :
      l==10&&t==1734259&&ib_p2(src,p+8)==13027 ? 14 : 1) :
  a==1864435 ?
    (l==3 ? 15 : l==7&&ib_c(src,p+3)==95 ? (let t=ib_p3(src,p+4) in t==1815276?16:t==1913575?17:1) : 1) :
  a==1734243 ?
    (l==8&&ib_p3(src,p+3)==1880287&&ib_p2(src,p+6)==12775 ? 31 :
     l==13&&ib_p3(src,p+3)==1880287&&ib_p3(src,p+6)==1571687&&ib_p3(src,p+9)==1916130&&ib_c(src,p+12)==101 ? 32 :
     l==12&&ib_p3(src,p+3)==1880287&&ib_p3(src,p+6)==1571687&&ib_p3(src,p+9)==1882736 ? 38 :
    l==8&&ib_p3(src,p+3)==1815263&&ib_p2(src,p+6)==14454 ? 81 : 1) :
  a==1686242 ?
    (l==8&&ib_p3(src,p+3)==1995103&&ib_p2(src,p+6)==13044 ? 44 :
     l==12&&ib_p3(src,p+3)==1669599&&ib_p3(src,p+6)==1617908&&ib_p3(src,p+9)==1669753 ? 45 : 1) :
  a==1899763 ?
    (l==8&&ib_p3(src,p+3)==1979103&&ib_p2(src,p+6)==14953 ? 33 :
     l==9&&ib_p3(src,p+3)==1782239&&ib_p3(src,p+6)==1669615 ? 34 :
     l==8&&ib_p3(src,p+3)==1669471&&ib_p2(src,p+6)==12897 ? 35 :
     l==9&&ib_p3(src,p+3)==1883103&&ib_p3(src,p+6)==1669737 ? 36 :
     l==10&&ib_p3(src,p+3)==1849311&&ib_p3(src,p+6)==1603429&&ib_c(src,p+9)==116 ? 37 :
     l==14&&ib_p3(src,p+3)==1883103&&ib_p3(src,p+6)==1669737&&ib_p3(src,p+9)==1995103&&ib_p2(src,p+12)==13044 ? 39 :
     l==13&&ib_p3(src,p+3)==1883103&&ib_p3(src,p+6)==1669737&&ib_p3(src,p+9)==898271&&ib_c(src,p+12)==52 ? 40 :
     l==9&&ib_p3(src,p+3)==1897311&&ib_p3(src,p+6)==1913076 ? 41 :
     l==11&&ib_p3(src,p+3)==1799903&&ib_p3(src,p+6)==1570913&&ib_p2(src,p+9)==15346 ? 42 :
     l==14&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1667700&&ib_p3(src,p+9)==1899118&&ib_p2(src,p+12)==6710 ? 43 :
     l==11&&ib_p3(src,p+3)==1767135&&ib_p3(src,p+6)==1881316&&ib_p2(src,p+9)==14945 ? 46 :
     l==12&&ib_p3(src,p+3)==1817311&&ib_p3(src,p+6)==1815788&&ib_p3(src,p+9)==1913067 ? 47 :
     l==13&&ib_p3(src,p+3)==1669471&&ib_p3(src,p+6)==1798382&&ib_p3(src,p+9)==1913061&&ib_c(src,p+12)==50 ? 48 :
     l==9&&ib_p3(src,p+3)==1734751&&ib_p3(src,p+6)==832240 ? 49 :
     l==9&&ib_p3(src,p+3)==1686367&&ib_p3(src,p+6)==1767791 ? 50 :
     l==10&&ib_p3(src,p+3)==1979103&&ib_p3(src,p+6)==1946085&&ib_c(src,p+9)==101 ? 51 :
     l==9&&ib_p3(src,p+3)==1604575&&ib_p3(src,p+6)==866921 ? 52 :
     l==17&&ib_p3(src,p+3)==1782239&&ib_p3(src,p+6)==1765871&&ib_p3(src,p+9)==1668063&&ib_p3(src,p+12)==1735284&&ib_p2(src,p+15)==13037 ? 53 :
     l==8&&ib_p3(src,p+3)==1929823&&ib_p2(src,p+6)==6512 ? 54 :
     l==8&&ib_p3(src,p+3)==1833055&&ib_p2(src,p+6)==13932 ? 55 :
     l==9&&ib_p3(src,p+3)==1716703&&ib_p3(src,p+6)==1881316 ? 56 :
     l==9&&ib_p3(src,p+3)==1898079&&ib_p3(src,p+6)==1913076 ? 57 :
    l==9&&ib_p3(src,p+3)==1897311&&ib_p3(src,p+6)==1636217 ? 58 :
    l==10&&ib_p3(src,p+3)==1817311&&ib_p3(src,p+6)==1815788&&ib_c(src,p+9)==107 ? 59 :
    l==8&&ib_p3(src,p+3)==1831775&&ib_p2(src,p+6)==13810 ? 60 :
    l==10&&ib_p3(src,p+3)==1669471&&ib_p3(src,p+6)==1798382&&ib_c(src,p+9)==101 ? 61 :
    l==12&&ib_p3(src,p+3)==1669471&&ib_p3(src,p+6)==1782369&&ib_p3(src,p+9)==1767273 ? 62 :
    l==11&&ib_p3(src,p+3)==1767135&&ib_p3(src,p+6)==1881316&&ib_p2(src,p+9)==14945 ? 63 :
    l==12&&ib_p3(src,p+3)==1817311&&ib_p3(src,p+6)==1815788&&ib_p3(src,p+9)==1913067 ? 64 :
    l==13&&ib_p3(src,p+3)==1669471&&ib_p3(src,p+6)==1798382&&ib_p3(src,p+9)==1913061&&ib_c(src,p+12)==50 ? 65 :
    l==9&&ib_p3(src,p+3)==1782623&&ib_p3(src,p+6)==1765871 ? 66 :
    l==10&&ib_p3(src,p+3)==1635167&&ib_p3(src,p+6)==1832680&&ib_c(src,p+9)==100 ? 67 :
    l==9&&ib_p3(src,p+3)==1716703&&ib_p3(src,p+6)==1652717 ? 68 :
    l==12&&ib_p3(src,p+3)==1635167&&ib_p3(src,p+6)==1832680&&ib_p3(src,p+9)==1913060 ? 69 :
    l==14&&ib_p3(src,p+3)==1669471&&ib_p3(src,p+6)==1782369&&ib_p3(src,p+9)==1767273&&ib_p2(src,p+12)==14945 ? 70 :
    l==10&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1734772&&ib_c(src,p+9)==100 ? 71 :
    l==9&&ib_p3(src,p+3)==1898079&&ib_p3(src,p+6)==1766117 ? 72 :
    l==10&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1962484&&ib_c(src,p+9)==100 ? 73 :
    l==13&&ib_p3(src,p+3)==1603423&&ib_p3(src,p+6)==1898478&&ib_p3(src,p+9)==1667820&&ib_c(src,p+12)==112 ? 74 :
    l==8&&ib_p3(src,p+3)==1734111&&ib_p2(src,p+6)==13932 ? 75 :
    l==13&&ib_p3(src,p+3)==1915615&&ib_p3(src,p+6)==1668841&&ib_p3(src,p+9)==1604078&&ib_c(src,p+12)==116 ? 76 :
    l==13&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1603956&&ib_p3(src,p+9)==1831534&&ib_c(src,p+12)==109 ? 77 :
    l==13&&ib_p3(src,p+3)==1913695&&ib_p3(src,p+6)==1817330&&ib_p3(src,p+9)==1913059&&ib_c(src,p+12)==101 ? 78 :
    l==16&&ib_p3(src,p+3)==1668831&&ib_p3(src,p+6)==1651565&&ib_p3(src,p+9)==1880543&&ib_p3(src,p+12)==1913061&&ib_c(src,p+15)==101 ? 79 :
    l==10&&ib_p3(src,p+3)==1930975&&ib_p3(src,p+6)==1603310&&ib_c(src,p+9)==112 ? 80 :
    l==11&&ib_p3(src,p+3)==1799903&&ib_p3(src,p+6)==1570913&&ib_p2(src,p+9)==12902 ? 82 :
    l==9&&ib_p3(src,p+3)==1882207&&ib_p3(src,p+6)==1784419 ? 83 :
    l==11&&ib_p3(src,p+3)==1669599&&ib_p3(src,p+6)==1831395&&ib_p2(src,p+9)==14445 ? 84 :
    l==11&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1929972&&ib_p2(src,p+9)==12905 ? 85 :
    l==8&&ib_p3(src,p+3)==1734239&&ib_p2(src,p+6)==13806 ? 86 :
    l==11&&ib_p3(src,p+3)==1997279&&ib_p3(src,p+6)==1734253&&ib_p2(src,p+9)==13806 ? 87 :
    l==9&&ib_p3(src,p+3)==1734751&&ib_p3(src,p+6)==832240 ? 88 :
    l==8&&ib_p3(src,p+3)==1831775&&ib_p2(src,p+6)==13810 ? 89 :
    l==10&&ib_p3(src,p+3)==1979103&&ib_p3(src,p+6)==1946085&&ib_g(src,p+9)==101 ? 90 :
    l==9&&ib_p3(src,p+3)==1604575&&ib_p3(src,p+6)==866921 ? 91 :
    l==10&&ib_p3(src,p+3)==1817311&&ib_p3(src,p+6)==1815788&&ib_g(src,p+9)==107 ? 92 :
    l==9&&ib_p3(src,p+3)==1767135&&ib_p3(src,p+6)==1881316 ? 93 :
    l==9&&ib_p3(src,p+3)==1800543&&ib_p3(src,p+6)==1881316 ? 94 :
    l==10&&ib_p3(src,p+3)==1634527&&ib_p3(src,p+6)==1897187&&ib_g(src,p+9)==115 ? 95 :
    l==8&&ib_p3(src,p+3)==1915359&&ib_p2(src,p+6)==14945 ? 96 :
    l==9&&ib_p3(src,p+3)==1635167&&ib_p3(src,p+6)==1784430 ? 97 :
    l==11&&ib_p3(src,p+3)==1882207&&ib_p3(src,p+6)==1650917&&ib_p2(src,p+9)==6710 ? 98 :
    l==12&&ib_p3(src,p+3)==1964127&&ib_p3(src,p+6)==1914098&&ib_p3(src,p+9)==858981 ? 99 :
    l==11&&ib_p3(src,p+3)==1897311&&ib_p3(src,p+6)==1913076&&ib_p2(src,p+9)==14822 ? 100 :
    l==13&&ib_p3(src,p+3)==1651551&&ib_p3(src,p+6)==1604193&&ib_p3(src,p+9)==1817843&&ib_g(src,p+12)==99 ? 101 :
    l==12&&ib_p3(src,p+3)==1882719&&ib_p3(src,p+6)==1636213&&ib_p3(src,p+9)==1669729 ? 102 :
    l==9&&ib_p3(src,p+3)==1716703&&ib_p3(src,p+6)==1817583 ? 103 :
    l==10&&ib_p3(src,p+3)==1635167&&ib_p3(src,p+6)==1964008&&ib_g(src,p+9)==110 ? 104 :
    l==10&&ib_p3(src,p+3)==1635935&&ib_p3(src,p+6)==1964008&&ib_g(src,p+9)==110 ? 105 :
    l==10&&ib_p3(src,p+3)==1915359&&ib_p3(src,p+6)==1686113&&ib_g(src,p+9)==115 ? 106 :
    l==13&&ib_p3(src,p+3)==1602399&&ib_p3(src,p+6)==1832556&&ib_p3(src,p+9)==1913059&&ib_g(src,p+12)==101 ? 107 :
    l==9&&ib_p3(src,p+3)==1800927&&ib_p3(src,p+6)==1767905 ? 108 :
    l==13&&ib_p3(src,p+3)==1997279&&ib_p3(src,p+6)==1734253&&ib_p3(src,p+9)==1603054&&ib_g(src,p+12)==116 ? 109 :
    l==10&&ib_p3(src,p+3)==1997279&&ib_p3(src,p+6)==1683950&&ib_g(src,p+9)==115 ? 110 :
    l==9&&ib_p3(src,p+3)==1832159&&ib_p3(src,p+6)==1784419 ? 111 :
    l==10&&ib_p3(src,p+3)==1833439&&ib_p3(src,p+6)==1668579&&ib_g(src,p+9)==116 ? 112 :
    l==11&&ib_p3(src,p+3)==1831391&&ib_p3(src,p+6)==1668974&&ib_g(src,p+9)==99&&ib_g(src,p+10)==116 ? 113 :
    l==8&&ib_p3(src,p+3)==1732959&&ib_g(src,p+6)==110&&ib_g(src,p+7)==100 ? 114 :
    l==10&&ib_p3(src,p+3)==1734239&&ib_p3(src,p+6)==1669747&&ib_g(src,p+9)==110 ? 115 :
    l==9&&ib_p3(src,p+3)==1897311&&ib_p3(src,p+6)==1913076 ? 116 :
    l==10&&ib_p3(src,p+3)==1634527&&ib_p3(src,p+6)==1848035&&ib_g(src,p+9)==116 ? 117 :
    l==8&&ib_p3(src,p+3)==1833055&&ib_p2(src,p+6)==13932 ? 118 :
    l==15&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1833460&&ib_p3(src,p+9)==1816035&&ib_p3(src,p+12)==1668833 ? 119 :
    l==14&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1833460&&ib_p3(src,p+9)==1832419&&ib_p2(src,p+12)==14960 ? 120 : 1) : 1;
fn ib_tok(s:ints,k:int,p:int,l:int) -> ints =
  let tc=ib_g(s,2),at=520000+3*tc in
  ib_g(s,0)!=1||tc>=131000 ? ib_fail(s) :
  ints_set(ib_s3(s,at,k,p,l),2,tc+1);

fn ib_tok0(s:ints,k:int,p:int,l:int) -> ints = ib_tok(ints_set(s,4,0),k,p,l);
fn ib_adv(s:ints,t:int,m:int) -> ints = ib_set2(s,11,t,13,m);
fn ib_tk(s:ints,t:int,f:int) -> int = ib_g(s,520000+f+3*t);
fn ib_vt(s:ints,v:int) -> int = ib_g(s,368000+v-1);
fn ib_c(src:ints,p:int) -> int = ib_g(src,p);
fn ib_vpop(s:ints,v:int) -> ints = ints_set(s,14,v-1);
fn ib_vp(s:ints,v:int,k:int) -> ints = ints_set(s,14,v-k);
fn ib_opop(s:ints,o:int) -> ints = ints_set(s,15,o-1);
fn ib_st(s:ints,v:int) -> ints = ints_set(s,20,v);
fn ib_set2(s:ints,a:int,b:int,c:int,d:int) -> ints = ints_set(ints_set(s,a,b),c,d);
fn ib_lex_start(s:ints,i:int,c:int) -> ints =
  c==32||c==9||c==10||c==13 ? ints_set(s,4,0) :
  ((c>=97&&c<=122)||(c>=65&&c<=90)||c==95)||(c>=48&&c<=57) ? (ib_set2(s,4,(c>=48&&c<=57?2:1),19,i)) :
  c==47 ? ints_set(s,4,4) :
  c==34||c==45||c>=60&&c<=62||c==33||c==124||c==38 ? (ib_set2(s,4,(c==34?6:5),19,(c==34?i:c))) :
  let op=c>=40&&c<=41 ? c-20 : c==44 ? 22 : c>=58&&c<=59 ? c-35 : c==63 ? 27 : c==43 ? 36 : c==42 ? 38 : c==37 ? 43 : c==94 ? 45 : c==46 ? 60 : c==123 ? 61 : c==125 ? 62 : c==91 ? 63 : c==93 ? 64 : 0 in
  op>0 ? ib_tok0(s,op,i,1) : ib_fail(s);
fn ib_lex_flush_op(s:ints,i:int,c:int,prev:int) -> ints =
  let k2=c==61?(prev>=60&&prev<=62?(prev==61?30:prev-27):prev==33?31:0):prev==45&&c==62?25:prev==124&&c==124?28:prev==38&&c==38?29:prev==62&&c==62?41:prev==60&&c==60?46:prev==61&&c==62?47:0 in
  k2>0 ? ib_tok0(s,k2,i-1,2) :
  let k=prev>=60&&prev<=62?(prev==61?26:prev-28):prev==45?37:prev==33?39:prev==38?40:prev==124?44:0 in
  k==0 ? ib_fail(s) : ib_lex_start(ib_tok0(s,k,i-1,1),i,c);
fn ib_lex_byte_go(s:ints,src:ints,i:int,st:int,c:int) -> ints =
  st==1 ? (((c>=97&&c<=122)||c==95||(c>=48&&c<=57)||(c>=65&&c<=90)) ? s :
    let p=ib_g(s,19),l=i-p in
    ib_lex_start(ib_tok0(s,(l>=2&&l<=8 ? (let a2=ib_p2(src,p) in ib_kw_go(src,p,l,(l==2 ? 0 : a2+16384*ib_c(src,p+2)),a2)) : 1),p,l),i,c)) :
  st==0 ? (c==32||c==10||c==13||c==9 ? s : ib_lex_start(s,i,c)) :
  st==2 ? (c>=48&&c<=57 ? s : let p=ib_g(s,19) in ib_lex_start(ib_tok0(s,2,p,i-p),i,c)) :
  st==3 ? (c==10 ? ints_set(s,4,0) : s) :
  st==4 ? (c==47 ? ints_set(s,4,3) : ib_lex_start(ib_tok0(s,42,i-1,1),i,c)) :
  st==6 ? (c==92 ? ints_set(s,4,7) : c==34 ? let p=ib_g(s,19) in ib_tok0(s,3,p,i-p+1) : s) :
  st==7 ? ints_set(s,4,6) :
  ib_lex_flush_op(s,i,c,ib_g(s,19));

fn ib_lex_byte(s:ints,i:int,src:ints) -> ints =
  ib_g(s,0)!=1 ? s :
  ib_lex_byte_go(s,src,i,ib_g(s,4),ints_get(src,i,0));
fn ib_lex_end_go(s:ints,src:ints,n:int,st:int,p:int) -> ints =
  st==0||st==3 ? s :
  st>=1&&st<=2 ? ib_tok0(s,st==1?(ib_kw_go(src,p,(n-p),ib_p3(src,p),ib_p2(src,p))):2,p,n-p) :
  st==5 ? ib_lex_flush_op(s,n,32,p) : st==4 ? ib_tok0(s,42,n-1,1) : ib_fail(s);

fn ib_type_code_src(src:ints,tk:int,tp:int,tl:int) -> int =
  tk==1 ? ((tl==4&&ib_p3(src,tp)==1979124&&ib_c(src,tp+3)==116) ? 5 : tl==3&&ib_p3(src,tp)==1864435 ? 6 : 0) : (tk==15 ? 1 : tk==16 ? 2 : tk==17 ? 4 : 0);

fn ib_pf_at(fi:int,k:int,m:int) -> int = k<12 ? 380008+48*fi+12*m+k : 431988+8192*m+8*fi+k;
fn ib_pdec_step(acc:int,i:int,src:ints,p:int) -> int = acc*10+(ib_c(src,p+i)-48);
fn ib_pdec(src:ints,p:int,l:int) -> int = iterate(ib_pdec_step,l,0,src,p);
fn ib_is_stride(src:ints,p:int,l:int) -> bool = l==6&&ib_p3(src,p)==1882739&&ib_p3(src,p+3)==1667689;
fn ib_fld_commit(s:ints,off:int,sh:int,w:int) -> ints =
  let fdc=ib_g(s,29),fb=913000+8*fdc in
  fdc>=250 ? ib_fail(s) :
  ints_set(ib_s4(ib_s4(s,fb,ib_g(s,915001),ib_g(s,915004),ib_g(s,915005),off),fb+4,sh,w,ib_g(s,915002),ib_g(s,915000)),29,fdc+1);
fn ib_find_fld_step(found:int,k:int,s:ints,src:ints,p:int,l:int) -> int =
  found>=0 ? found :
  let fb=913000+8*k,fl=ib_g(s,fb+2) in
  fl==l&&ib_eq(src,ib_g(s,fb+1),fl,p,l) ? k : -1;
fn ib_find_fld(s:ints,src:ints,p:int,l:int) -> int =
  let fdc=ib_g(s,29) in
  fdc<=0 ? -1 : iterate(ib_find_fld_step,fdc,-1,s,src,p,l);
fn ib_emit_c64(s:ints,v:int) -> ints =
  let oc=ib_g(s,8),s0=ib_row_alloc(s,2,0,0,0,0) in
  ib_s4(ib_s4(s0,oc+3,v&255,(v>>8)&255,(v>>16)&255,(v>>24)&255),oc+7,(v>>32)&255,(v>>40)&255,(v>>48)&255,(v>>56)&255);
fn ib_emit_rc(s:ints,op:int,r:int,v:int) -> ints =
  let rc=ib_g(s,17)+1 in
  ib_row_alloc(ib_vpop1(ib_emit_c64(s,v)),op,r,rc,0,0);
fn ib_emit_bf_get2(s:ints,r:int,w:int) -> ints =
  w<64 ? ib_emit_rc(ib_vpop1(s),49,r,(1<<w)-1) : s;
fn ib_emit_bf_get(s:ints,sh:int,w:int) -> ints =
  sh>0 ? (let r=ib_vt(s,ib_g(s,14)) in ib_emit_bf_get2(ib_emit_rc(ib_vpop1(s),52,r,sh),ib_g(s,17)+2,w)) : ib_emit_bf_get2(s,ib_vt(s,ib_g(s,14)),w);
fn ib_emit_fld_idx2(s:ints,off:int) -> ints =
  off!=0 ? ib_emit_rc(ib_vpop1(s),3,ib_vt(s,ib_g(s,14)),off) : s;
fn ib_emit_fld_idx(s:ints,idx:int,off:int,st:int) -> ints =
  idx==0 ? ib_emit_c64(s,off) :
  st>1 ? ib_emit_fld_idx2(ib_emit_rc(s,5,idx,st),off) :
  (off!=0 ? ib_emit_rc(s,3,idx,off) : ib_vpush(s,idx));
fn ib_emit_fld_get_fin(s:ints,base:int,r_idx:int,sh:int,w:int,kd:int) -> ints =
  let r_z=ib_vt(s,ib_g(s,14)),s3=ib_row_alloc(ib_vp(s,ib_g(s,14),2),26,base,r_idx,r_z,0) in
  kd==3 ? ib_emit_bf_get(s3,sh,w) : s3;
fn ib_emit_fld_get2(s:ints,base:int,sh:int,w:int,kd:int) -> ints =
  ib_emit_fld_get_fin(ib_emit_c64(s,0),base,ib_vt(s,ib_g(s,14)),sh,w,kd);
fn ib_emit_fld_get(s:ints,base:int,idx:int,fi:int) -> ints =
  let fb=913000+8*fi,off=ib_g(s,fb+3),sh=ib_g(s,fb+4),w=ib_g(s,fb+5),st=ib_g(s,fb+6),kd=ib_g(s,fb+7) in
  ib_emit_fld_get2(ib_emit_fld_idx(s,idx,off,st),base,sh,w,kd);
fn ib_emit_bf_set_end(s:ints,base:int,r_idx:int) -> ints =
  let r_m=ib_vt(s,ib_g(s,14)) in
  ib_row_alloc(ib_vp(s,ib_g(s,14),2),23,base,r_idx,r_m,0);
fn ib_emit_bf_set_fin(s:ints,base:int,r_idx:int,r_clr:int) -> ints =
  let r_vs=ib_vt(s,ib_g(s,14)) in
  ib_emit_bf_set_end(ib_row_alloc(ib_vp(s,ib_g(s,14),2),50,r_clr,r_vs,0,0),base,r_idx);
fn ib_emit_bf_set_vs(s:ints,base:int,r_idx:int,r_clr:int,sh:int) -> ints =
  let r_vm=ib_vt(s,ib_g(s,14)) in
  sh>0 ? ib_emit_bf_set_fin(ib_emit_rc(ib_vpop1(s),53,r_vm,sh),base,r_idx,r_clr) : ib_emit_bf_set_fin(s,base,r_idx,r_clr);
fn ib_emit_bf_set_clr(s:ints,base:int,r_idx:int,val:int,sh:int,mask:int) -> ints =
  ib_emit_bf_set_vs(ib_emit_rc(s,49,val,mask),base,r_idx,ib_vt(s,ib_g(s,14)),sh);
fn ib_emit_bf_set_old(s:ints,base:int,r_idx:int,val:int,sh:int,mask:int,inv:int) -> ints =
  ib_emit_bf_set_clr(ib_emit_rc(ib_vpop1(s),49,ib_vt(s,ib_g(s,14)),inv),base,r_idx,val,sh,mask);
fn ib_emit_bf_set_z(s:ints,base:int,r_idx:int,val:int,sh:int,mask:int,inv:int) -> ints =
  ib_emit_bf_set_old(ib_row_alloc(ib_vpop1(s),26,base,r_idx,ib_vt(s,ib_g(s,14)),0),base,r_idx,val,sh,mask,inv);
fn ib_emit_bf_set(s:ints,base:int,r_idx:int,val:int,sh:int,w:int) -> ints =
  let mask=(1<<w)-1,inv=(0-1)^(mask<<sh) in
  ib_emit_bf_set_z(ib_emit_c64(s,0),base,r_idx,val,sh,mask,inv);
fn ib_emit_fld_set2(s:ints,base:int,val:int,sh:int,w:int,kd:int) -> ints =
  let r_idx=ib_vt(s,ib_g(s,14)) in
  kd!=3 ? ib_row_alloc(ib_vpop1(s),23,base,r_idx,val,0) : ib_emit_bf_set(s,base,r_idx,val,sh,w);
fn ib_emit_fld_set(s:ints,base:int,idx:int,fi:int,val:int) -> ints =
  let fb=913000+8*fi,off=ib_g(s,fb+3),sh=ib_g(s,fb+4),w=ib_g(s,fb+5),st=ib_g(s,fb+6),kd=ib_g(s,fb+7) in
  ib_emit_fld_set2(ib_emit_fld_idx(s,idx,off,st),base,val,sh,w,kd);
fn ib_scan_rec(s:ints,src:ints,st:int,tk:int,tp:int,tl:int) -> ints =
  st==20 ? (tk==1 ? ib_st(ib_s2(s,915008,tp,tl),21) : ib_fail(s)) :
  st==21 ? (tk==61 ? ib_st(ints_set(s,915003,0),22) : tk==1&&ib_is_stride(src,tp,tl) ? ib_st(s,26) : ib_fail(s)) :
  st==26 ? (tk==2 ? ib_st(ints_set(s,915002,ib_pdec(src,tp,tl)),21) : ib_fail(s)) :
  st==22 ? (tk==62 ? ib_st(s,0) : tk==22||tk==24 ? s : tk==1 ? ib_st(ib_s2(s,915004,tp,tl),23) : ib_fail(s)) :
  st==23 ? (tk==23 ? ib_st(s,24) : ib_fail(s)) :
  st==24 ? (tk==2 ? ib_st(ints_set(s,915006,ib_pdec(src,tp,tl)),25) :
    (tk>=15&&tk<=17||tk==1) ? (let ao=ib_g(s,915003) in ib_st(ints_set(ib_fld_commit(s,ao,0,64),915003,ao+1),22)) : ib_fail(s)) :
  st==25 ? (let n1=ib_g(s,915006),kd=ib_g(s,915000) in
    tk==60 ? ib_st(s,27) :
    tk==22||tk==24||tk==62 ? ib_st((kd==3 ? ib_fld_commit(s,0,n1,1) : ib_fld_commit(s,n1,0,64)),tk==62?0:22) : ib_fail(s)) :
  st==27 ? (tk==60 ? s : tk==2 ? (let n1=ib_g(s,915006),n2=ib_pdec(src,tp,tl) in
    n2<n1||n2>=64 ? ib_fail(s) : ib_st(ib_fld_commit(s,0,n1,n2-n1+1),22)) : ib_fail(s)) :
  ib_fail(s);
fn ib_scan_st9_go(s:ints,tk:int,ti:int,fb:int,fc:int,pd:int,ld:int) -> ints =
  tk>=20&&tk<=21 ? ints_set(s,21,tk==20 ? pd+1 : pd>0 ? pd-1 : 0) :
  pd!=0 ? s :
  tk==11||tk==61 ? ints_set(s,28,ld+1) :
  tk==12||tk==62 ? ints_set(s,28,ld>0 ? ld-1 : 0) :
  tk==19 ? ints_set(s,26,1) :
  tk==30&&ib_g(s,26)==1&&ib_g(s,fb+4)==0 ? ints_set(s,fb+4,ti+1) :
  tk==26&&ld==0 ? ib_st(ints_set(s,fb+4,ti+1),10) :
  tk==24 ? (ld>0 ? ints_set(s,28,ld-1) : ib_st(ib_set2(s,fb+5,ib_g(s,fb+4)>0 ? ti : 0,5,fc+1),0)) : s;

fn ib_scan_lo(s:ints,src:ints,ti:int,st:int,tk:int,tp:int,tl:int,fc:int,fb:int,ar:int) -> ints =
  st==2||st==4||st==6 ? (tk==(st==2?20:st+19) ? ib_st(s,st==6?8:st+1) : ib_fail(s)) :
  st==3 ? (tk==21 ? ib_st(s,6) : tk==1 ? ib_st(ar<20 ? ib_set2(s,ib_pf_at(fc,ar,1),tp,ib_pf_at(fc,ar,2),tl) : s,4) : ib_fail(s)) :
  (st==5||st==8 ? (let tc=ib_type_code_src(src,tk,tp,tl) in
  st==5 ? ib_st(ar<20 ? ib_set2(s,ib_pf_at(fc,ar,0),tc,fb+2,ar+1) : ints_set(s,fb+2,ar+1),tc==6 ? 11 : 7) :
  ib_st(ints_set(ib_set2(ib_s2(s,fb+3,tc,0),21,0,26,0),28,0),tc==6 ? 12 : 9)) :
  st>=11&&st<=12 ? (tk==21 ? ib_st(s,st==11?7:9) : s) :
  st==7 ? (tk>=21&&tk<=22 ? ib_st(s,tk==22?3:6) : ib_fail(s)) :
  st==9 ? (ib_scan_st9_go(s,tk,ti,fb,fc,ib_g(s,21),ib_g(s,28))) :
  st==10 ? (let pd=ib_g(s,21),ld=ib_g(s,28) in tk>=20&&tk<=21 ? ints_set(s,21,tk==20 ? pd+1 : pd>0 ? pd-1 : 0) : pd!=0 ? s : tk==11||tk==61 ? ints_set(s,28,ld+1) : tk==12||tk==62 ? ints_set(s,28,ld>0 ? ld-1 : 0) : tk==24 ? (ld>0 ? ints_set(s,28,ld-1) : ib_st(ib_set2(s,fb+5,ti,5,fc+1),0)) : s) :
  ib_fail(s));

fn ib_b7(v:int) -> int = v>=0&&v<128 ? v : 0;
fn ib_fn_slot(src:ints,p:int,l:int) -> int =
  (ib_b7(ib_c(src,p))*31+ib_b7(ib_c(src,p+l-1))*17+ib_b7(ib_c(src,p+(l>=3?2:0)))*13+ib_b7(l)*7) & 4095;
fn ib_fn_reg(s:ints,src:ints,fc:int,fb:int,tp:int,tl:int) -> ints =
  let sl=ib_fn_slot(src,tp,tl),s1=ints_set(ib_s2(s,fb,tp,tl),fb+7,fc+2) in
  ib_st(sl>=0&&sl<4096 ? ints_set(s1,344000+sl,fc+1) : s1,2);
fn ib_eff_bit(src:ints,p:int,l:int) -> int =
  let a=ib_p3(src,p) in
  l==3 ? (a==1767778 ? 64 : 0) :
  l==4 ? (let c=ib_c(src,p+3) in a==1602290&&c==100 ? 2 : a==1603309&&c==112 ? 64 : a==1833328&&c==99 ? 7680 : a==1850084&&c==50 ? 7680 : a==1783792&&c==108 ? 7680 : a==1882086&&c==107 ? 7680 : a==1815778&&c==100 ? 16 : a==1783019&&c==108 ? 7680 : a==1848560&&c==101 ? 7680 : 0) :
  l==5 ? (let t=ib_p2(src,p+3) in a==1735031&&t==13044 ? 4 : a==1832547&&t==13043 ? 8 : a==1848560&&t==6501 ? 512 : a==1831798&&t==13810 ? 1024 : a==1732855&&t==6772 ? 4096 : a==1651811&&t==14697 ? 7680 : a==1915366&&t==14945 ? 1 : a==1915372&&t==14945 ? 1 : a==1669612&&t==13797 ? 1 : a==1997286&&t==12782 ? 4 : a==1832550&&t==13795 ? 1 : a==1652205&&t==14697 ? 4 : a==1799267&&t==12911 ? 4 : a==1832035&&t==14199 ? 4 : a==1832547&&t==13038 ? 7680 : a==1815014&&t==13940 ? 1 : a==1604211&&t==15476 ? 1 : 0) :
  l==6 ? (let t=ib_p3(src,p+3) in a==1669231&&t==1913070 ? 1 : a==1636339&&t==1913579 ? 16 : a==1670245&&t==1669987 ? 2048 : a==1817325&&t==1847533 ? 64 : a==1783669&&t==1767273 ? 4 : a==1815282&&t==1668833 ? 4 : a==1716710&&t==1652717 ? 4 : a==1716710&&t==1817583 ? 4 : a==1897708&&t==1815284 ? 16 : a==1815283&&t==1833572 ? 16 : a==1913575&&t==1653731 ? 1 : a==1732855&&t==1651956 ? 4096 : a==1913575&&t==1651952 ? 7680 : a==1913575&&t==1651957 ? 7680 : 0) :
  l==7 ? (a==1652205&&ib_p3(src,p+3)==1603945&&ib_c(src,p+6)==116 ? 4 : a==1801459&&ib_p3(src,p+3)==1815788&&ib_c(src,p+6)==107 ? 4 : a==1634785&&ib_p3(src,p+3)==1914981&&ib_c(src,p+6)==52 ? 16 : a==1816547&&ib_p3(src,p+3)==1635054&&ib_c(src,p+6)==116 ? 16 : a==1669231&&ib_p3(src,p+3)==1913070&&ib_c(src,p+6)==50 ? 1 : a==1669488&&ib_p3(src,p+3)==897633&&ib_c(src,p+6)==52 ? 1 : a==1915366&&ib_p3(src,p+3)==1686113&&ib_c(src,p+6)==115 ? 1 : 0) :
  l==8 ? (a==1783669&&ib_p3(src,p+3)==1767273&&ib_p2(src,p+6)==14945 ? 4 : a==1602290&&ib_p3(src,p+3)==1734244&&ib_p2(src,p+6)==13806 ? 1 : a==1635058&&ib_p3(src,p+3)==1880950&&ib_p2(src,p+6)==14063 ? 16 : a==1883120&&ib_p3(src,p+3)==1669737&&ib_p2(src,p+6)==6710 ? 4 : 0) :
  l==9 ? (a==1815282&&ib_p3(src,p+3)==1668833&&ib_p3(src,p+6)==834145 ? 4 : a==1882726&&ib_p3(src,p+3)==1636213&&ib_p3(src,p+6)==1669729 ? 4 : a==1735285&&ib_p3(src,p+3)==1815277&&ib_p3(src,p+6)==1913075 ? 4 : a==1833061&&ib_p3(src,p+3)==1570412&&ib_p3(src,p+6)==1784419 ? 16 : a==1602150&&ib_p3(src,p+3)==1896692&&ib_p3(src,p+6)==1636217 ? 4 : a==1814766&&ib_p3(src,p+3)==1784303&&ib_p3(src,p+6)==1848037 ? 128 : a==1913575&&ib_p3(src,p+3)==1814770&&ib_p3(src,p+6)==1800164 ? 8 : 0) :
  l==10 ? (let t=ib_p3(src,p+3),u=ib_p3(src,p+6),c=ib_c(src,p+9) in
    a==1833061&&t==1570412&&u==1732855&&c==116 ? 32 :
    a==1735781&&t==1699828&&u==1931250&&c==112 ? 256 :
    a==1913575&&t==1815268&&u==899572&&c==52 ? 8192 :
    a==1962734&&t==1915366&&u==1604193&&c==116 ? 1 :
    a==1913587&&t==1636339&&u==1849323&&c==116 ? 16 :
    a==1602290&&t==1734244&&u==1603054&&c==116 ? 1 : 0) :
  l==12 ? (a==1798893&&ib_p3(src,p+3)==1569382&&ib_p3(src,p+6)==1669475&&ib_p3(src,p+9)==1669729 ? 4 : 0) :
  l==13 ? (a==1832547&&ib_p3(src,p+3)==1570275&&ib_p3(src,p+6)==1913575&&ib_p3(src,p+9)==1799412&&ib_c(src,p+12)==101 ? 128 : a==1833061&&ib_p3(src,p+3)==1570412&&ib_p3(src,p+6)==1669475&&ib_p3(src,p+9)==1669729&&ib_c(src,p+12)==49 ? 16 : 0) :
  l==15 ? (a==1832547&&ib_p3(src,p+3)==1570275&&ib_p3(src,p+6)==1814766&&ib_p3(src,p+9)==1784303&&ib_p3(src,p+12)==1848037 ? 128 : 0) : 0;
fn ib_scan_eff(s:ints,src:ints,st:int,tk:int,tp:int,tl:int) -> ints =
  st==30 ? (tk==20 ? ib_st(s,31) : ib_fail(s)) :
  st==31 ? (tk==21 ? ib_st(s,0) : tk==1 ? (let b=ib_eff_bit(src,tp,tl) in b==0 ? ib_fail(s) : ib_st(ints_set(s,915010,ib_g(s,915010)|b),32)) : ib_fail(s)) :
  st==33 ? (tk==1 ? (let b=ib_eff_bit(src,tp,tl) in b==0 ? ib_fail(s) : ib_st(ints_set(s,915010,ib_g(s,915010)|b),32)) : ib_fail(s)) :
  tk==22 ? ib_st(s,33) : tk==21 ? ib_st(s,0) : ib_fail(s);
// Native enum table & exhaustive match lowering (state 916200..917499)
// 916200=ec(<=16) 916201=vc(<=64) 916202=cur_ei 916203=cur_tag 916204=md(<=16)
// 916210+4*ei=(np,nl,start_vi,count)  916280+4*vi=(np,nl,eid,tag)  916550+4*md=(subj,eid,seen,cnt)
fn ib_find_var_step(found:int,k:int,s:ints,src:ints,p:int,l:int) -> int =
  found>=0 ? found :
  let vb=916280+4*k,vl=ib_g(s,vb+1) in
  vl==l&&ib_eq(src,ib_g(s,vb),vl,p,l) ? k : -1;
fn ib_find_var(s:ints,src:ints,p:int,l:int) -> int =
  let vc=ib_g(s,916201) in
  vc<=0 ? -1 : iterate(ib_find_var_step,vc,-1,s,src,p,l);
fn ib_enum_add_var(s:ints,tp:int,tl:int) -> ints =
  let vc=ib_g(s,916201),ei=ib_g(s,916202),tg=ib_g(s,916203),eb=916210+4*ei in
  vc>=64||tg>=60 ? ib_fail(s) :
  ib_st(ib_set2(ib_s4(ib_set2(s,916201,vc+1,916203,tg+1),916280+4*vc,tp,tl,ei,tg),eb+3,ib_g(s,eb+3)+1,0,1),43);
fn ib_scan_enum(s:ints,st:int,tk:int,tp:int,tl:int) -> ints =
  st==41 ? (
    tk==1 ? (let ec=ib_g(s,916200) in
      ec>=16 ? ib_fail(s) :
      ib_s4(ib_set2(ib_set2(s,916200,ec+1,916202,ec),916203,0,21,1),916210+4*ec,tp,tl,ib_g(s,916201),0)) :
    tk==61 ? ib_st(s,42) :
    tk==24 ? ib_st(s,0) : s
  ) :
  st==42 ? (
    tk==1 ? ib_enum_add_var(s,tp,tl) :
    tk==62 ? ib_st(s,0) :
    tk==22 ? s : s
  ) :
  (tk==22 ? ib_st(s,42) : tk==62 ? ib_st(s,0) : s);
fn ib_scan_decl(s:ints,st:int,tk:int,tp:int,tl:int) -> ints =
  let d=ib_g(s,21) in
  st==40 ? (tk==20 ? ints_set(s,21,d+1) : tk==21 ? ints_set(s,21,d>0 ? d-1 : 0) : tk==24&&d==0 ? ib_st(s,0) : s) :
  ib_scan_enum(s,st,tk,tp,tl);
fn ib_scan_tok_go(s:ints,src:ints,ti:int,st:int,tk:int,tp:int,tl:int,fc:int,fb:int) -> ints =
  st>=40 ? ib_scan_decl(s,st,tk,tp,tl) :
  st>=30 ? ib_scan_eff(s,src,st,tk,tp,tl) :
  st>=20 ? ib_scan_rec(s,src,st,tk,tp,tl) :
  st==0 ? (tk==10&&fc<1024 ? ib_st(ib_set2(s,fb+2,0,fb+6,0),1) : tk>=50&&tk<=52 ? ib_st(ib_s4(s,915000,tk-49,ib_g(s,915001)+1,1,0),20) : tk==53 ? ib_st(s,30) : tk==54 ? ib_st(ints_set(s,21,0),40) : tk==55 ? ib_st(ints_set(s,21,0),41) : tk==24 ? s : ib_fail(s)) :
  st==1 ? (tk==1 ? ib_fn_reg(s,src,fc,fb,tp,tl) : ib_fail(s)) :
  ib_scan_lo(s,src,ti,st,tk,tp,tl,fc,fb,ib_g(s,fb+2));

fn ib_scan_tok(s:ints,ti:int,src:ints) -> ints =
  ib_g(s,0)!=1 ? s :
  let st=ib_g(s,20),fc=ib_g(s,5),fb=380000+48*fc,tk=ib_tk(s,ti,0) in
  st==9 ? ib_scan_st9_go(s,tk,ti,fb,fc,ib_g(s,21),ib_g(s,28)) :
  ib_scan_tok_go(s,src,ti,st,tk,ib_tk(s,ti,1),ib_tk(s,ti,2),fc,fb);
fn ib_find_fn_step(found:int,fi:int,s:ints,src:ints) -> int =
  found>=0 ? found :
  let fb=380000+48*fi,l=ib_g(s,23) in
  ib_g(s,fb+1)==l&&ib_eq(src,ib_g(s,fb),l,ib_g(s,22),l) ? fi : -1;
fn ib_fn_chk(s:ints,src:ints,c:int) -> int =
  c>=0&&c<ib_g(s,5)&&ib_eq(src,ib_g(s,380000+48*c),ib_g(s,380000+48*c+1),ib_g(s,22),ib_g(s,23)) ? c :
  iterate(ib_find_fn_step,ib_g(s,5),-1,s,src);
fn ib_find_fn_go(s:ints,src:ints) -> int =
  let sl=ib_fn_slot(src,ib_g(s,22),ib_g(s,23)) in
  sl>=0&&sl<4096 ? ib_fn_chk(s,src,ib_g(s,344000+sl)-1) : iterate(ib_find_fn_step,ib_g(s,5),-1,s,src);

fn ib_find_param_step(found:int,k:int,s:ints,src:ints,fi:int,p:int,l:int) -> int =
  found>=0 ? found :
  let bl=ib_g(s,ib_pf_at(fi,k,2)) in
  bl==l&&ib_eq(src,ib_g(s,ib_pf_at(fi,k,1)),bl,p,l) ? k : -1;
fn ib_find_param_go(s:ints,src:ints) -> int =
  let fi=ib_g(s,10),fb=380000+48*fi in
  iterate(ib_find_param_step,ib_g(s,fb+2),-1,s,src,fi,ib_g(s,22),ib_g(s,23));

fn ib_find_env_step(found:int,i:int,s:ints,src:ints,p:int,l:int,esp:int) -> int =
  found>=0 ? found :
  let eb=340000+3*(esp-1-i),bl=ib_g(s,eb+1) in
  bl==l&&ib_eq(src,ib_g(s,eb),bl,p,l) ? ib_g(s,eb+2) : -1;
fn ib_find_env_go(s:ints,src:ints) -> int =
  let esp=ib_g(s,16),r=iterate(ib_find_env_step,esp,-1,s,src,ib_g(s,22),ib_g(s,23),esp) in
  r>0 ? r : 0;

fn ib_queue_fn_go(s:ints,fi:int,fb:int,qc:int) -> ints =
  fi<0||fi>=ib_g(s,5) ? ib_fail(s) :
  ib_g(s,fb+6)==1 ? s :
  qc>=1024 ? ib_fail(s) :
  ints_set(ib_set2(s,fb+6,1,430000+qc,fi),6,qc+1);

fn ib_queue_fn(s:ints,fi:int) -> ints =
  ib_queue_fn_go(s,fi,380000+48*fi,ib_g(s,6));
fn ib_vpush(s:ints,r:int) -> ints =
  let sp=ib_g(s,14) in
  sp>=8192 ? ib_fail(s) : ib_set2(s,368000+sp,r,14,sp+1);

fn ib_opush(s:ints,tag:int,a1:int,a2:int,a3:int) -> ints =
  let sp=ib_g(s,15),at=335000+4*sp in
  sp>=1024 ? ib_fail(s) :
  ints_set(ib_s4(s,at,tag,a1,a2,a3),15,sp+1);

fn ib_zero_at(s:ints,k:int,base:int) -> ints = ints_set(s,base+k,0);
fn ib_s2(s:ints,o:int,a:int,b:int) -> ints = ints_set(ints_set(s,o,a),o+1,b);
fn ib_s3(s:ints,o:int,a:int,b:int,c:int) -> ints = ints_set(ib_s2(s,o,a,b),o+2,c);
fn ib_s4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints = ib_s2(ib_s2(s,o,a,b),o+2,c,d);
fn ib_s5(s:ints,o:int,a:int,b:int,c:int,d:int,e:int) -> ints = ints_set(ib_s4(s,o,a,b,c,d),o+4,e);

fn ib_row_alloc(s:ints,t:int,w1:int,w2:int,w3:int,w4:int) -> ints =
  let nr=ib_g(s,17),oc=ib_g(s,8),
      ef=(t>=62&&t<=151)||t==160||(t==16&&w2>0&&w2<8192&&w3>0&&w3<8192&&(ib_g(s,353300+w2)!=0||ib_g(s,353300+w3)!=0)) ? 1 : 0 in
  ib_g(s,0)!=1||nr>=8192||oc+11>315000 ? ib_fail(s) :
  ib_vpush(ints_set(ints_set(ib_set2(
    ib_s4(ib_s2(ib_s5(s,oc,t,w1,w2,w3,w4),oc+5,0,0),oc+7,0,0,0,0),
    17,nr+1,9,ib_g(s,9)+1),8,oc+11),353300+nr+1,ef),nr+1);
fn ib_rap(s:ints,v:int,t:int,w1:int,w2:int) -> ints = (ib_row_alloc((ib_vp(s,v,2)),t,w1,w2,0,0));
fn ib_rapk(s:ints,v:int,k:int,t:int,w1:int,w2:int) -> ints = (ib_row_alloc((ib_vp(s,v,k)),t,w1,w2,0,0));
fn ib_rap3w(s:ints,v:int,t:int,w1:int,w2:int,w3:int) -> ints = ib_row_alloc(ib_vp(s,v,3),t,w1,w2,w3,0);
// Decimal literal -> 8 little-endian bytes at row+3..row+10 (native & and >>)
fn ib_dec_carry(s:ints,k:int,base:int) -> ints =
  let v=10*ib_g(s,base+k)+ib_g(s,24) in
  ib_set2(s,base+k,v&255,24,v>>8);

fn ib_dec_digit(s:ints,i:int,src:ints,start:int) -> ints =
  let d=ints_get(src,start+i,48)-48,base=ib_g(s,25) in
  iterate(ib_dec_carry,8,ints_set(s,24,d),base);

fn ib_emit_int_go(s:ints,src:ints,p:int,l:int,oc:int) -> ints =
  ib_g(s,0)!=1 ? s : iterate(ib_dec_digit,l,ints_set(s,25,oc+3),src,p);


// Operator precedence & reduction


fn ib_let_seq_step(s:ints,k:int,esp:int) -> ints =
  let r=ib_g(s,340000+3*(esp-1-k)+2),vsp=ib_g(s,14) in
  ib_g(s,0)!=1||r<1||r>=8192||ib_g(s,353300+r)==0||vsp<1 ? s :
  ib_row_alloc(ib_vpop(s,vsp),160,r,ib_vt(s,vsp),0,0);
fn ib_reduce_go(s:ints,min_prec:int,osp:int,vsp:int,tag:int,a1:int,a2:int) -> ints =
  let b1=tag==1&&a2>=min_prec,b6=tag==6&&min_prec==0,bf=(tag==12||tag==13)&&min_prec==0,want=b1 ? 2 : tag==2||b6||bf ? 1 : 0 in
  want>0&&vsp<want ? ib_fail(s) :
  b1 ? ib_rap(ib_opop(s,osp),vsp,(a1>=36&&a1<=38 ? a1-33 : a1>=32&&a1<=35 ? a1-25 : a1>=30&&a1<=31 ? a1-19 : a1>=28&&a1<=29 ? 42-a1 : a1==40 ? 49 : a1==41 ? 52 : a1==42 ? 47 : a1==43 ? 48 : a1==44 ? 50 : a1==45 ? 51 : a1==46 ? 53 : 0),ib_g(s,368000+vsp-2),ib_vt(s,vsp)) :
  tag==2 ? (ib_row_alloc((ib_vpop(ib_opop(s,osp),vsp)),(a1==37 ? 6 : 15),(ib_vt(s,vsp)),0,0,0)) :
  b6 ? ib_row_alloc(ib_vpop(ib_opop(s,osp),vsp),16,a1,a2,ib_vt(s,vsp),0) :
  bf ? ib_emit_fld_set(ib_vpop(ib_opop(s,osp),vsp),a1,(tag==13 ? ib_g(s,335000+4*(osp-1)+3) : 0),a2,ib_vt(s,vsp)) :
  tag==8&&min_prec==0 ? (let esp=ib_g(s,16),n=esp-a1 in
    ints_set(n>0 ? iterate(ib_let_seq_step,n,ib_opop(s,osp),esp) : ib_opop(s,osp),16,a1)) : s;

fn ib_can_reduce(s:ints,min_prec:int) -> int =
  let osp=ib_g(s,15),at=335000+4*(osp-1) in
  ib_g(s,0)==1&&osp>0&&((ib_g(s,at)==1&&ib_g(s,at+2)>=min_prec)||ib_g(s,at)==2||((ib_g(s,at)==6||ib_g(s,at)==8||ib_g(s,at)==12||ib_g(s,at)==13)&&min_prec==0)) ? 1 : 0;
fn ib_reduce_step(s:ints,k:int,min_prec:int) -> ints = (let osp=ib_g(s,15),at=335000+4*(osp-1) in
  ib_g(s,0)!=1||osp<=0 ? s :
  ib_reduce_go(s,min_prec,osp,ib_g(s,14),ib_g(s,at),ib_g(s,at+1),ib_g(s,at+2)));
fn ib_reduce_deep(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? iterate(ib_reduce_step,448,s,min_prec) : s;
fn ib_reduce_tail(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? ib_reduce_deep(iterate(ib_reduce_step,60,s,min_prec),min_prec) : s;
fn ib_reduce_rest(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? ib_reduce_tail(iterate(ib_reduce_step,3,s,min_prec),min_prec) : s;
fn ib_reduce(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? ib_reduce_rest(ib_reduce_step(s,0,min_prec),min_prec) : s;

// Call emission on ')'
fn ib_copy_arg(s:ints,k:int,base:int,vbase:int) -> ints =
  ints_set(s,base+k,ib_g(s,vbase+k));

fn ib_emit_call_ext(s:ints,argc:int,oc:int,vb:int) -> ints =
  let nr=ib_g(s,17),oc2=oc+11 in
  ib_g(s,0)!=1||argc<=8 ? s :
  nr>=8192||oc2+11>315000 ? ib_fail(s) :
  iterate(ib_copy_arg,argc-8,
    ints_set(ib_set2(iterate(ib_zero_at,11,s,oc2),17,nr+1,9,ib_g(s,9)+1),8,oc2+11),
    oc2+1,vb+8);

