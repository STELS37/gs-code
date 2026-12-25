.intel_syntax noprefix
.text
.global _start

.extern gs_sys_socket
.extern gs_sys_connect
.extern gs_sys_bind
.extern gs_sys_listen
.extern gs_sys_accept4
.extern gs_sys_sendto
.extern gs_sys_recvfrom
.extern gs_sys_setsockopt
.extern gs_sys_shutdown
.extern gs_sys_poll
.extern gs_sys_epoll_create1
.extern gs_sys_epoll_ctl
.extern gs_sys_epoll_wait
.extern gs_sys_close
.extern gs_sys_fork
.extern gs_sys_wait4
.extern gs_sys_write_all
.extern gs_sys_exit_group
.extern gs_mem_eq
.extern gs_sha256
.extern gs_hex_encode
.extern gs_hex_decode
.extern gs_b64_encode
.extern gs_b64_decode

.macro FAIL code
    mov edi, \code
    call gs_sys_exit_group
.endm

_start:
    # 1. SHA-256("") == e3b0c442...b855
    lea rdi, [rip + empty_str]
    xor esi, esi
    lea rdx, [rip + digest]
    call gs_sha256

    lea rdi, [rip + digest]
    mov esi, 32
    lea rdx, [rip + hexbuf]
    call gs_hex_encode

    lea rdi, [rip + hexbuf]
    lea rsi, [rip + nist_empty]
    mov edx, 64
    call gs_mem_eq
    cmp rax, 1
    jne .f1

    # 2. SHA-256("abc") == ba7816bf...15ad
    lea rdi, [rip + vec_abc]
    mov esi, 3
    lea rdx, [rip + digest]
    call gs_sha256

    lea rdi, [rip + digest]
    mov esi, 32
    lea rdx, [rip + hexbuf]
    call gs_hex_encode

    lea rdi, [rip + hexbuf]
    lea rsi, [rip + nist_abc]
    mov edx, 64
    call gs_mem_eq
    cmp rax, 1
    jne .f2

    # 3. SHA-256(56B FIPS 180-4 2-block vector) == 248d6a61...06c1
    lea rdi, [rip + vec_56]
    mov esi, 56
    lea rdx, [rip + digest]
    call gs_sha256

    lea rdi, [rip + digest]
    mov esi, 32
    lea rdx, [rip + hexbuf]
    call gs_hex_encode

    lea rdi, [rip + hexbuf]
    lea rsi, [rip + nist_56]
    mov edx, 64
    call gs_mem_eq
    cmp rax, 1
    jne .f3

    # 4. hex_decode roundtrip
    lea rdi, [rip + nist_abc]
    mov esi, 64
    lea rdx, [rip + rawbuf]
    call gs_hex_decode
    cmp rax, 32
    jne .f4

    lea rdi, [rip + rawbuf]
    lea rsi, [rip + digest] # wait: digest holds vec_56, so check against nist_56
    # re-decode nist_56 to match digest
    lea rdi, [rip + nist_56]
    mov esi, 64
    lea rdx, [rip + rawbuf]
    call gs_hex_decode
    cmp rax, 32
    jne .f5
    lea rdi, [rip + rawbuf]
    lea rsi, [rip + digest]
    mov edx, 32
    call gs_mem_eq
    cmp rax, 1
    jne .f6

    # 5. hex_decode negative tests (odd len, invalid char)
    lea rdi, [rip + bad_hex_odd]
    mov esi, 3
    lea rdx, [rip + rawbuf]
    call gs_hex_decode
    cmp rax, -1
    jne .f7

    lea rdi, [rip + bad_hex_chr]
    mov esi, 4
    lea rdx, [rip + rawbuf]
    call gs_hex_decode
    cmp rax, -1
    jne .f8

    # 6. Base64 RFC 4648 vectors: "f"->"Zg==", "fo"->"Zm8=", "foo"->"Zm9v", "foobar"->"Zm9vYmFy"
    lea rdi, [rip + b64_src]
    mov esi, 1
    lea rdx, [rip + b64buf]
    call gs_b64_encode
    cmp rax, 4
    jne .f9
    lea rdi, [rip + b64buf]
    lea rsi, [rip + b64_e1]
    mov edx, 4
    call gs_mem_eq
    cmp rax, 1
    jne .f10

    lea rdi, [rip + b64_src]
    mov esi, 2
    lea rdx, [rip + b64buf]
    call gs_b64_encode
    cmp rax, 4
    jne .f11
    lea rdi, [rip + b64buf]
    lea rsi, [rip + b64_e2]
    mov edx, 4
    call gs_mem_eq
    cmp rax, 1
    jne .f12

    lea rdi, [rip + b64_src]
    mov esi, 6
    lea rdx, [rip + b64buf]
    call gs_b64_encode
    cmp rax, 8
    jne .f13
    lea rdi, [rip + b64buf]
    lea rsi, [rip + b64_e6]
    mov edx, 8
    call gs_mem_eq
    cmp rax, 1
    jne .f14

    # Base64 decode roundtrips
    lea rdi, [rip + b64_e1]
    mov esi, 4
    lea rdx, [rip + rawbuf]
    call gs_b64_decode
    cmp rax, 1
    jne .f15
    cmp byte ptr [rip + rawbuf], 0x66 # 'f'
    jne .f15

    lea rdi, [rip + b64_e2]
    mov esi, 4
    lea rdx, [rip + rawbuf]
    call gs_b64_decode
    cmp rax, 2
    jne .f16

    lea rdi, [rip + b64_e6]
    mov esi, 8
    lea rdx, [rip + rawbuf]
    call gs_b64_decode
    cmp rax, 6
    jne .f17
    lea rdi, [rip + rawbuf]
    lea rsi, [rip + b64_src]
    mov edx, 6
    call gs_mem_eq
    cmp rax, 1
    jne .f17

    # Base64 negative test (non-multiple of 4)
    lea rdi, [rip + b64_e6]
    mov esi, 5
    lea rdx, [rip + rawbuf]
    call gs_b64_decode
    cmp rax, -1
    jne .f18

    # 7. Loopback TCP socket + setsockopt + bind + listen + fork + connect + epoll + accept4 + poll + sendto/recvfrom + shutdown
    mov edi, 2              # AF_INET
    mov esi, 0x80001        # SOCK_STREAM(1) | SOCK_CLOEXEC(0x80000)
    xor edx, edx
    call gs_sys_socket
    test rax, rax
    js .f19
    mov r12, rax            # listen fd

    mov rdi, r12
    mov esi, 1              # SOL_SOCKET
    mov edx, 2              # SO_REUSEADDR
    lea rcx, [rip + one_val]
    mov r8d, 4
    call gs_sys_setsockopt
    test rax, rax
    jnz .f20

    mov rdi, r12
    lea rsi, [rip + sa_loopback]
    mov edx, 16
    call gs_sys_bind
    test rax, rax
    jnz .f21

    mov rdi, r12
    mov esi, 4
    call gs_sys_listen
    test rax, rax
    jnz .f22

    call gs_sys_fork
    test rax, rax
    js .f23
    jz .net_child

    mov r13, rax            # child pid

    # epoll_create1 + epoll_ctl + epoll_wait on listen fd
    mov edi, 0x80000        # EPOLL_CLOEXEC
    call gs_sys_epoll_create1
    test rax, rax
    js .f24
    mov r14, rax            # epfd

    mov dword ptr [rip + ep_ev], 1      # EPOLLIN
    mov [rip + ep_ev + 4], r12          # data.fd
    mov rdi, r14
    mov esi, 1              # EPOLL_CTL_ADD
    mov rdx, r12
    lea rcx, [rip + ep_ev]
    call gs_sys_epoll_ctl
    test rax, rax
    jnz .f25

    mov rdi, r14
    lea rsi, [rip + ep_out]
    mov edx, 1
    mov ecx, 2000           # 2000 ms timeout
    call gs_sys_epoll_wait
    cmp rax, 1
    jne .f26

    mov rdi, r14
    call gs_sys_close

    # accept4
    mov rdi, r12
    xor esi, esi
    xor edx, edx
    mov ecx, 0x80000        # SOCK_CLOEXEC
    call gs_sys_accept4
    test rax, rax
    js .f27
    mov r15, rax            # client conn fd

    # poll on accepted fd
    mov [rip + pfd], r15d
    mov word ptr [rip + pfd + 4], 1     # POLLIN
    mov word ptr [rip + pfd + 6], 0
    lea rdi, [rip + pfd]
    mov esi, 1
    mov edx, 2000
    call gs_sys_poll
    cmp rax, 1
    jne .f28

    # recvfrom
    mov rdi, r15
    lea rsi, [rip + rawbuf]
    mov edx, 16
    xor ecx, ecx
    xor r8d, r8d
    xor r9d, r9d
    call gs_sys_recvfrom
    cmp rax, 4
    jne .f29

    lea rdi, [rip + rawbuf]
    lea rsi, [rip + net_msg]
    mov edx, 4
    call gs_mem_eq
    cmp rax, 1
    jne .f30

    # shutdown + close
    mov rdi, r15
    mov esi, 2              # SHUT_RDWR
    call gs_sys_shutdown
    mov rdi, r15
    call gs_sys_close
    mov rdi, r12
    call gs_sys_close

    # wait4 child exit == 0
    mov rdi, r13
    lea rsi, [rip + wstatus]
    xor edx, edx
    xor ecx, ecx
    call gs_sys_wait4
    cmp rax, r13
    jne .f31
    cmp dword ptr [rip + wstatus], 0
    jne .f32

    mov edi, 1
    lea rsi, [rip + ok_msg]
    mov edx, 29             # "GS_RT_P2_SELFTEST=PASS 32/32\n"
    call gs_sys_write_all

    xor edi, edi
    call gs_sys_exit_group

.net_child:
    mov rdi, r12
    call gs_sys_close
    mov edi, 2              # AF_INET
    mov esi, 0x80001        # SOCK_STREAM | SOCK_CLOEXEC
    xor edx, edx
    call gs_sys_socket
    test rax, rax
    js .c_fail
    mov r12, rax
    mov rdi, r12
    lea rsi, [rip + sa_loopback]
    mov edx, 16
    call gs_sys_connect
    test rax, rax
    jnz .c_fail
    mov rdi, r12
    lea rsi, [rip + net_msg]
    mov edx, 4
    xor ecx, ecx
    xor r8d, r8d
    xor r9d, r9d
    call gs_sys_sendto
    cmp rax, 4
    jne .c_fail
    mov rdi, r12
    mov esi, 1              # SHUT_WR
    call gs_sys_shutdown
    mov rdi, r12
    call gs_sys_close
    xor edi, edi
    call gs_sys_exit_group
.c_fail:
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
.f22: FAIL 22
.f23: FAIL 23
.f24: FAIL 24
.f25: FAIL 25
.f26: FAIL 26
.f27: FAIL 27
.f28: FAIL 28
.f29: FAIL 29
.f30: FAIL 30
.f31: FAIL 31
.f32: FAIL 32

.section .rodata
empty_str:  .byte 0
vec_abc:    .ascii "abc"
vec_56:     .ascii "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"
nist_empty: .ascii "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
nist_abc:   .ascii "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
nist_56:    .ascii "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"
bad_hex_odd:.ascii "abc"
bad_hex_chr:.ascii "abzz"
b64_src:    .ascii "foobar"
b64_e1:     .ascii "Zg=="
b64_e2:     .ascii "Zm8="
b64_e6:     .ascii "Zm9vYmFy"
net_msg:    .ascii "PING"
ok_msg:     .ascii "GS_RT_P2_SELFTEST=PASS 32/32\n"
.align 4
one_val:    .long 1
# struct sockaddr_in: AF_INET(2), port=18997 (0x4A35 -> BE 0x354A), 127.0.0.1 (0x0100007F), zero[8]
sa_loopback:
    .word 2
    .byte 0x4A, 0x35
    .byte 127, 0, 0, 1
    .quad 0

.bss
.align 8
digest:  .skip 32
hexbuf:  .skip 64
b64buf:  .skip 32
rawbuf:  .skip 64
ep_ev:   .skip 16
ep_out:  .skip 16
pfd:     .skip 8
wstatus: .skip 4
