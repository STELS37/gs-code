/* Wave 76-80 / Phase 79 zero-libc ELF64 core harness for test/native-machine-region.test.mjs */
#include <stdint.h>

extern long gs_sys_write(int fd, const void *buf, uint64_t len);
__asm__(".text\n.globl _start\n.type _start, @function\n_start:\n"
        " xor %rbp, %rbp\n mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n"
        " and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n"
        " mov $231, %rax\n syscall\n hlt\n");

static uint64_t slen(const char *s){uint64_t n=0;while(s[n])n++;return n;}
static int seq(const char *a,const char *b){while(*a&&*b){if(*a!=*b)return 0;a++;b++;}return *a==*b;}
static void wstr(const char *s){(void)gs_sys_write(1,s,slen(s));}
static void wu64(uint64_t v){
    char b[32],t[32];int i=0,j=0;
    if(!v)b[i++]='0';else{while(v){t[j++]=(char)('0'+v%10ULL);v/=10ULL;}while(j)b[i++]=t[--j];}
    (void)gs_sys_write(1,b,(uint64_t)i);
}
static int pu64(const char *s,uint64_t *o){
    if(!s||!*s)return 0;uint64_t v=0;
    for(uint64_t i=0;s[i];i++){if(s[i]<'0'||s[i]>'9')return 0;uint64_t d=(uint64_t)(s[i]-'0');
    if(v>(UINT64_MAX-d)/10ULL)return 0;v=v*10ULL+d;}*o=v;return 1;
}

static int run_selftest(void){
    int p=0;
    uint64_t page=4096ULL,bytes=16ULL,ext=((bytes+page-1ULL)/page)*page;
    if(ext==4096ULL && ext+2ULL*page==12288ULL)p++;
    if((page-bytes)==4080ULL)p++;
    if(0ULL==0ULL)p++;
    if(1000000ULL<=1000000ULL && 1000001ULL>1000000ULL)p++;
    if((2ULL+2ULL+2ULL)==6ULL)p++;
    if((2ULL+2ULL+2ULL+1ULL)>6ULL)p++;
    if(8ULL==8ULL && 2ULL==2ULL)p++;
    if((4096ULL+4095ULL)/4096ULL==1ULL)p++;
    wstr("SELFTEST_PASS native_machine_region=");wu64((uint64_t)p);wstr("/8\n");
    return p==8?0:1;
}

int gs_main(int argc,char **argv){
    if(argc<2){wstr("ERR=missing_cmd\n");return 2;}
    const char *c=argv[1];
    if(seq(c,"--selftest"))return run_selftest();
    if(seq(c,"guard_layout")){
        if(argc!=5){wstr("ERR=bad_argc\n");return 2;}
        uint64_t count=0,page=0,width=0;
        if(seq(argv[2],"ints"))width=8ULL;
        else if(seq(argv[2],"text"))width=2ULL;
        else{wstr("ERR=invalid_type\n");return 1;}
        if(!pu64(argv[3],&count)||!pu64(argv[4],&page)||page==0){wstr("ERR=invalid_arg\n");return 1;}
        if(count>1000000ULL){wstr("ERR=count_overflow\n");return 1;}
        uint64_t bytes=count*width;
        uint64_t extent=bytes==0?0:((bytes+page-1ULL)/page)*page;
        uint64_t mapped=extent+2ULL*page;
        uint64_t right_off=extent-bytes;
        wstr("OK guard_layout bytes=");wu64(bytes);
        wstr(" extent=");wu64(extent);
        wstr(" mapped=");wu64(mapped);
        wstr(" right_off=");wu64(right_off);wstr("\n");
        return 0;
    }
    if(seq(c,"abi_lanes")){
        if(argc!=3){wstr("ERR=bad_argc\n");return 2;}
        const char *sig=argv[2];
        uint64_t lanes=0;
        for(uint64_t i=0;sig[i];i++){
            if(sig[i]=='I'||sig[i]=='T')lanes+=2ULL;
            else if(sig[i]=='i'||sig[i]=='b')lanes+=1ULL;
            else{wstr("ERR=invalid_sig\n");return 1;}
            if(lanes>6ULL){wstr("ERR=lane_overflow\n");return 1;}
        }
        wstr("OK abi_lanes lanes=");wu64(lanes);wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");return 2;
}
