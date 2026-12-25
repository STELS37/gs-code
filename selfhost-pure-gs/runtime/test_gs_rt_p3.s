.intel_syntax noprefix
.text
.global _start

.extern gs_http_build_get
.extern gs_http_find_header
.extern gs_http_parse_response
.extern gs_http_get_ipv4
.extern gs_arena_init
.extern gs_mem_eq
.extern gs_sys_socket
.extern gs_sys_setsockopt
.extern gs_sys_bind
.extern gs_sys_listen
.extern gs_sys_accept4
.extern gs_sys_recvfrom
.extern gs_sys_sendto
.extern gs_sys_shutdown
.extern gs_sys_close
.extern gs_sys_fork
.extern gs_sys_wait4
.extern gs_sys_write_all
.extern gs_sys_exit_group

.macro FAIL code
    mov edi, \code
    call gs_sys_exit_group
.endm

_start:
    # 1. Build GET request
    lea rdi, [rip + req_arena]
    lea rsi, [rip + req_buf]
    mov edx, 512
    call gs_arena_init

    lea rdi, [rip + req_arena]
    lea rsi, [rip + host_str]
    lea rdx, [rip + path_str]
    call gs_http_build_get
    test rax, rax
    jnz .f1
    cmp qword ptr [rip + req_arena + 16], 16
    jl .f2

    # 2. Parse valid 200 OK HTTP/1.1 response (77 bytes)
    lea rdi, [rip + resp_ok]
    mov esi, 77
    lea rdx, [rip + hresp]
    call gs_http_parse_response
    test rax, rax
    jnz .f3
    cmp qword ptr [rip + hresp], 200
    jne .f4
    cmp qword ptr [rip + hresp + 24], 7
    jne .f5
    mov rdi, [rip + hresp + 16]
    lea rsi, [rip + exp_body]
    mov edx, 7
    call gs_mem_eq
    cmp rax, 1
    jne .f6

    # 3. Case-insensitive header lookup ("content-type" matches "Content-Type")
    lea rdi, [rip + resp_ok]
    mov rsi, [rip + hresp + 8]
    lea rdx, [rip + hdr_q]
    lea rcx, [rip + vptr]
    lea r8, [rip + vlen]
    call gs_http_find_header
    cmp rax, 1
    jne .f7
    cmp qword ptr [rip + vlen], 16
    jne .f8

    # 4. Chunked Transfer-Encoding MUST fail-closed (-4) (52 bytes)
    lea rdi, [rip + resp_chunked]
    mov esi, 52
    lea rdx, [rip + hresp]
    call gs_http_parse_response
    cmp rax, -4
    jne .f9

    # 5. Malformed response MUST fail (-1)
    lea rdi, [rip + resp_bad]
    mov esi, 10
    lea rdx, [rip + hresp]
    call gs_http_parse_response
    cmp rax, -1
    jne .f10

    # 6. Live loopback HTTP/1.1 server/client roundtrip on 127.0.0.1:18998
    mov edi, 2              # AF_INET
    mov esi, 0x80001        # SOCK_STREAM | SOCK_CLOEXEC
    xor edx, edx
    call gs_sys_socket
    test rax, rax
    js .f11
    mov r12, rax

    mov rdi, r12
    mov esi, 1              # SOL_SOCKET
    mov edx, 2              # SO_REUSEADDR
    lea rcx, [rip + one_val]
    mov r8d, 4
    call gs_sys_setsockopt
    test rax, rax
    jnz .f12

    mov rdi, r12
    lea rsi, [rip + sa_http]
    mov edx, 16
    call gs_sys_bind
    test rax, rax
    jnz .f13

    mov rdi, r12
    mov esi, 4
    call gs_sys_listen
    test rax, rax
    jnz .f14

    call gs_sys_fork
    test rax, rax
    js .f15
    jz .http_server_child

    mov r13, rax            # server child pid
    mov rdi, r12
    call gs_sys_close

    # Client: gs_http_get_ipv4(127.0.0.1, 18998, "127.0.0.1", "/health", 2000, &c_arena, &hresp)
    lea rdi, [rip + c_arena]
    lea rsi, [rip + c_buf]
    mov edx, 4096
    call gs_arena_init

    mov edi, 0x0100007F     # 127.0.0.1 BE
    mov esi, 0x364A         # 18998 (0x4A36) BE
    lea rdx, [rip + host_str]
    lea rcx, [rip + path_str]
    mov r8d, 2000
    lea r9, [rip + c_arena]
    lea rax, [rip + hresp]
    push rax
    call gs_http_get_ipv4
    add rsp, 8
    test rax, rax
    jnz .f16

    cmp qword ptr [rip + hresp], 200
    jne .f17
    cmp qword ptr [rip + hresp + 24], 7
    jne .f18
    mov rdi, [rip + hresp + 16]
    lea rsi, [rip + exp_body]
    mov edx, 7
    call gs_mem_eq
    cmp rax, 1
    jne .f19

    mov rdi, r13
    lea rsi, [rip + wstatus]
    xor edx, edx
    xor ecx, ecx
    call gs_sys_wait4
    cmp rax, r13
    jne .f20
    cmp dword ptr [rip + wstatus], 0
    jne .f21

    mov edi, 1
    lea rsi, [rip + ok_msg]
    mov edx, 29             # "GS_RT_P3_SELFTEST=PASS 21/21\n"
    call gs_sys_write_all

    xor edi, edi
    call gs_sys_exit_group

.http_server_child:
    mov rdi, r12
    xor esi, esi
    xor edx, edx
    mov ecx, 0x80000
    call gs_sys_accept4
    test rax, rax
    js .sc_fail
    mov r14, rax

    mov rdi, r14
    lea rsi, [rip + c_buf]
    mov edx, 512
    xor ecx, ecx
    xor r8d, r8d
    xor r9d, r9d
    call gs_sys_recvfrom

    mov rdi, r14
    lea rsi, [rip + resp_ok]
    mov edx, 77
    xor ecx, ecx
    xor r8d, r8d
    xor r9d, r9d
    call gs_sys_sendto

    mov rdi, r14
    mov esi, 2
    call gs_sys_shutdown
    mov rdi, r14
    call gs_sys_close
    mov rdi, r12
    call gs_sys_close
    xor edi, edi
    call gs_sys_exit_group
.sc_fail:
    mov edi, 99
    call gs_sys_exit_group

.f1:  FAIL 1
.f2:  FAIL 2
.f3:  FAIL 3
.f4:  FAIL 4
.f5:  FAIL 5
.f6:  FAIL 6
.f7:  FAIL 7
.f8:  FAIL 8
.f9:  FAIL 9
.f10: FAIL 10
.f11: FAIL 11
.f12: FAIL 12
.f13: FAIL 13
.f14: FAIL 14
.f15: FAIL 15
.f16: FAIL 16
.f17: FAIL 17
.f18: FAIL 18
.f19: FAIL 19
.f20: FAIL 20
.f21: FAIL 21

.section .rodata
host_str: .asciz "127.0.0.1"
path_str: .asciz "/health"
hdr_q:    .asciz "content-type"
exp_body: .ascii "{\"o\":1}"
resp_ok:
    .ascii "HTTP/1.1 200 OK\r\n"
    .ascii "Content-Type: application/json\r\n"
    .ascii "Content-Length: 7\r\n\r\n"
    .ascii "{\"o\":1}"
resp_chunked:
    .ascii "HTTP/1.1 200 OK\r\n"
    .ascii "Transfer-Encoding: chunked\r\n\r\n"
    .ascii "0\r\n\r\n"
resp_bad: .ascii "NOT_HTTP\r\n"
ok_msg:   .ascii "GS_RT_P3_SELFTEST=PASS 21/21\n"
.align 4
one_val:  .long 1
sa_http:
    .word 2
    .byte 0x4A, 0x36        # port 18998 BE
    .byte 127, 0, 0, 1
    .quad 0

.bss
.align 8
req_arena: .skip 24
c_arena:   .skip 24
hresp:     .skip 32
vptr:      .skip 8
vlen:      .skip 8
wstatus:   .skip 4
req_buf:   .skip 512
c_buf:     .skip 4096
