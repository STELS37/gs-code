.intel_syntax noprefix

# Pure zero-libc x86-64 ELF64 seccomp-BPF sandbox runner prototype.
# Functional parity with examples/cap-io-service/gs_cap_bpf_run.c.
# Link at high base: ld -static --no-dynamic-linker -s -nostdlib -e _start -Ttext-segment=0x1000000
# Uses syscall/ABI primitives from gs_rt_seccomp.s.

.equ AT_FDCWD,                -100
.equ O_RDONLY,                0
.equ O_NOFOLLOW,              0x20000

.equ PROT_READ,               1
.equ PROT_WRITE,              2
.equ PROT_EXEC,               4
.equ MAP_PRIVATE,             0x02
.equ MAP_FIXED,               0x10

.equ PT_LOAD,                 1
.equ PT_DYNAMIC,              2
.equ PT_INTERP,               3
.equ PF_X,                    1
.equ PF_W,                    2
.equ PF_R,                    4

.equ PR_SET_NO_NEW_PRIVS,     38
.equ SECCOMP_SET_MODE_FILTER, 1

.equ AUDIT_ARCH_X86_64,       0xc000003e
.equ SECCOMP_RET_ALLOW,       0x7fff0000
.equ SECCOMP_RET_EPERM,       0x00050001

.equ EHDR_SIZE,               64
.equ PHDR_SIZE,               56
.equ MAX_PHDRS,               16

.equ RUNNER_VADDR_LO,         0x01000000
.equ RUNNER_VADDR_HI,         0x02000000

.section .rodata

msg_usage:      .ascii "usage: gs_cap_bpf_run.elf <zero-libc-elf64>\n"
msg_usage_len = . - msg_usage

msg_open:       .ascii "ERR=OPEN_FAILED\n"
msg_open_len = . - msg_open

msg_ehdr:       .ascii "ERR=BAD_EHDR_READ\n"
msg_ehdr_len = . - msg_ehdr

msg_magic:      .ascii "ERR=BAD_ELF_MAGIC\n"
msg_magic_len = . - msg_magic

msg_type:       .ascii "ERR=NOT_X86_64_ET_EXEC\n"
msg_type_len = . - msg_type

msg_phdrs:      .ascii "ERR=BAD_PHDRS\n"
msg_phdrs_len = . - msg_phdrs

msg_phoff:      .ascii "ERR=UNEXPECTED_PHOFF\n"
msg_phoff_len = . - msg_phoff

msg_phread:     .ascii "ERR=BAD_PHDR_READ\n"
msg_phread_len = . - msg_phread

msg_nolibc:     .ascii "ERR=TARGET_NOT_ZERO_LIBC\n"
msg_nolibc_len = . - msg_nolibc

msg_vaddr:      .ascii "ERR=VADDR_COLLISION\n"
msg_vaddr_len = . - msg_vaddr

msg_mmap:       .ascii "ERR=MMAP_SEG_FAILED\n"
msg_mmap_len = . - msg_mmap

msg_noload:     .ascii "ERR=NO_PT_LOAD\n"
msg_noload_len = . - msg_noload

msg_seccomp:    .ascii "ERR=SECCOMP_INSTALL_FAILED\n"
msg_seccomp_len = . - msg_seccomp

# Exact 20-insn / 160-byte classic BPF filter matching gs_cap_bpf_gen.h
# (--profile pure-kv --allow-stack-seccomp, cap_mask=27, zero_libc=1)
.balign 8
gs_cap_bpf_filter:
    #  0: LD W ABS 4 (arch)
    .word 0x20; .byte 0, 0; .long 4
    #  1: JEQ AUDIT_ARCH_X86_64, jt=1, jf=0
    .word 0x15; .byte 1, 0; .long AUDIT_ARCH_X86_64
    #  2: RET SECCOMP_RET_EPERM
    .word 0x06; .byte 0, 0; .long SECCOMP_RET_EPERM
    #  3: LD W ABS 0 (syscall nr)
    .word 0x20; .byte 0, 0; .long 0
    #  4: read(0)
    .word 0x15; .byte 13, 0; .long 0
    #  5: write(1)
    .word 0x15; .byte 12, 0; .long 1
    #  6: close(3)
    .word 0x15; .byte 11, 0; .long 3
    #  7: munmap(11)
    .word 0x15; .byte 10, 0; .long 11
    #  8: brk(12)
    .word 0x15; .byte 9, 0;  .long 12
    #  9: exit(60)
    .word 0x15; .byte 8, 0;  .long 60
    # 10: prctl(157)
    .word 0x15; .byte 7, 0;  .long 157
    # 11: exit_group(231)
    .word 0x15; .byte 6, 0;  .long 231
    # 12: epoll_wait(291)
    .word 0x15; .byte 5, 0;  .long 291
    # 13: seccomp(317)
    .word 0x15; .byte 4, 0;  .long 317
    # 14: mmap(9) -> check PROT_EXEC
    .word 0x15; .byte 1, 0;  .long 9
    # 15: RET SECCOMP_RET_EPERM
    .word 0x06; .byte 0, 0;  .long SECCOMP_RET_EPERM
    # 16: LD W ABS 32 (args[2] = prot low 32b)
    .word 0x20; .byte 0, 0;  .long 32
    # 17: JSET PROT_EXEC, jt=1, jf=0
    .word 0x45; .byte 1, 0;  .long PROT_EXEC
    # 18: RET SECCOMP_RET_ALLOW
    .word 0x06; .byte 0, 0;  .long SECCOMP_RET_ALLOW
    # 19: RET SECCOMP_RET_EPERM
    .word 0x06; .byte 0, 0;  .long SECCOMP_RET_EPERM
gs_cap_bpf_filter_insns = 20

.section .bss
.balign 16
g_ehdr:     .space 64
.balign 16
g_phdrs:    .space 16 * 56
.balign 16
g_fprog:    .space 16
.balign 16
g_stack:    .space 1048576

.text
.global _start

# Helper: err_exit(rdi=msg, rsi=len, rdx=code)
err_exit:
    push rdx
    mov rdx, rsi
    mov rsi, rdi
    mov rdi, 2
    call gs_sys_write
    pop rdi
    call gs_sys_exit_group

_start:
    xor rbp, rbp
    mov r12, [rsp]          # argc
    lea r13, [rsp + 8]      # argv
    and rsp, -16

    # Check argc >= 2 && argv[1] != NULL && argv[1][0] != 0
    cmp r12, 2
    jl .err_usage
    mov r14, [r13 + 8]      # r14 = argv[1]
    test r14, r14
    jz .err_usage
    cmp byte ptr [r14], 0
    je .err_usage

    # fd = openat(AT_FDCWD, argv[1], O_RDONLY | O_NOFOLLOW, 0)
    mov rdi, AT_FDCWD
    mov rsi, r14
    mov rdx, O_RDONLY | O_NOFOLLOW
    xor rcx, rcx
    call gs_sys_openat
    test rax, rax
    js .err_open
    mov r15, rax            # r15 = fd

    # Read Elf64_Ehdr (64 bytes)
    mov rdi, r15
    lea rsi, [rip + g_ehdr]
    mov rdx, EHDR_SIZE
    call gs_sys_read
    cmp rax, EHDR_SIZE
    jne .err_ehdr

    # Check ELF magic: 0x7f 'E' 'L' 'F' (little-endian dword 0x464c457f)
    lea rbx, [rip + g_ehdr]
    cmp dword ptr [rbx], 0x464c457f
    jne .err_magic

    # Check EI_CLASS==2 (ELF64), e_type==2 (ET_EXEC), e_machine==62 (EM_X86_64)
    cmp byte ptr [rbx + 4], 2
    jne .err_type
    cmp word ptr [rbx + 16], 2
    jne .err_type
    cmp word ptr [rbx + 18], 62
    jne .err_type

    # Check e_phnum in [1..16] and e_phentsize == 56
    movzx r12d, word ptr [rbx + 56]     # r12 = e_phnum
    test r12d, r12d
    jz .err_phdrs
    cmp r12d, MAX_PHDRS
    ja .err_phdrs
    cmp word ptr [rbx + 54], PHDR_SIZE
    jne .err_phdrs

    # Check e_phoff == 64
    cmp qword ptr [rbx + 32], EHDR_SIZE
    jne .err_phoff

    # Read e_phnum * 56 bytes into g_phdrs
    mov rdi, r15
    lea rsi, [rip + g_phdrs]
    imul rdx, r12, PHDR_SIZE
    mov r13, rdx            # save ph_bytes
    call gs_sys_read
    cmp rax, r13
    jne .err_phread

    # Iterate through program headers
    xor r13d, r13d          # r13 = loads counter
    xor ebx, ebx            # rbx = index i
    lea rbp, [rip + g_phdrs]

.ph_loop:
    cmp ebx, r12d
    jge .ph_done

    imul rcx, rbx, PHDR_SIZE
    lea r8, [rbp + rcx]     # r8 = &ph[i]
    mov eax, [r8]           # p_type

    cmp eax, PT_INTERP
    je .err_nolibc
    cmp eax, PT_DYNAMIC
    je .err_nolibc
    cmp eax, PT_LOAD
    jne .ph_next

    mov rcx, [r8 + 40]      # p_memsz
    test rcx, rcx
    jz .ph_next

    # page_off = p_vaddr & 0xfff
    mov rdi, [r8 + 16]      # p_vaddr
    mov rsi, rdi
    and rsi, 0xfff          # page_off

    sub rdi, rsi            # map_addr = p_vaddr - page_off
    mov r9, [r8 + 8]        # p_offset
    sub r9, rsi             # file_off = p_offset - page_off

    add rcx, rsi            # p_memsz + page_off
    add rcx, 0xfff
    and rcx, -0x1000        # map_len (page-aligned up)

    # Check vaddr collision with runner [0x01000000, 0x02000000)
    cmp rdi, RUNNER_VADDR_LO
    jb .no_collision
    cmp rdi, RUNNER_VADDR_HI
    jb .err_vaddr
.no_collision:

    # Compute prot from p_flags ([r8 + 4])
    mov eax, [r8 + 4]
    xor edx, edx
    test eax, PF_R
    jz .no_pr
    or edx, PROT_READ
.no_pr:
    test eax, PF_W
    jz .no_pw
    or edx, PROT_WRITE
.no_pw:
    test eax, PF_X
    jz .no_px
    or edx, PROT_EXEC
.no_px:

    # Save caller-clobbered loop regs across gs_sys_mmap
    push rbx
    push r12
    push r13
    push r14
    push r15
    push rdi                # save expected map_addr

    mov rsi, rcx            # len = map_len
    # rdx already holds prot
    mov rcx, MAP_PRIVATE | MAP_FIXED
    mov r8, r15             # fd
    # r9 already holds file_off
    call gs_sys_mmap

    pop rdi                 # expected map_addr
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx

    test rax, rax
    js .err_mmap
    cmp rax, rdi
    jne .err_mmap

    inc r13d

.ph_next:
    inc ebx
    jmp .ph_loop

.ph_done:
    # close(fd)
    mov rdi, r15
    call gs_sys_close

    test r13d, r13d
    jz .err_noload

    # Install classic BPF seccomp filter:
    # 1. prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0)
    mov rdi, PR_SET_NO_NEW_PRIVS
    mov rsi, 1
    xor rdx, rdx
    xor rcx, rcx
    xor r8, r8
    call gs_sys_prctl
    test rax, rax
    jnz .err_seccomp

    # 2. Build struct sock_fprog { u16 len; u8 pad[6]; const struct sock_filter *filter; }
    lea rbx, [rip + g_fprog]
    mov word ptr [rbx], gs_cap_bpf_filter_insns
    mov word ptr [rbx + 2], 0
    mov dword ptr [rbx + 4], 0
    lea rax, [rip + gs_cap_bpf_filter]
    mov [rbx + 8], rax

    # 3. seccomp(SECCOMP_SET_MODE_FILTER, 0, &g_fprog)
    mov rdi, SECCOMP_SET_MODE_FILTER
    xor rsi, rsi
    mov rdx, rbx
    call gs_sys_seccomp
    test rax, rax
    jnz .err_seccomp

    # Prepare minimal clean SysV initial stack:
    # argc=1, argv[0]=argv[1], NULL, envp={NULL}, auxv={AT_NULL, 0}
    lea rsi, [rip + g_stack + 1048576 - 128]
    mov qword ptr [rsi + 0], 1
    mov [rsi + 8], r14
    mov qword ptr [rsi + 16], 0
    mov qword ptr [rsi + 24], 0
    mov qword ptr [rsi + 32], 0
    mov qword ptr [rsi + 40], 0

    lea rax, [rip + g_ehdr]
    mov rdi, [rax + 24]     # e_entry
    call gs_rt_exec_at_entry

.err_usage:
    lea rdi, [rip + msg_usage]
    mov rsi, msg_usage_len
    mov rdx, 2
    jmp err_exit

.err_open:
    lea rdi, [rip + msg_open]
    mov rsi, msg_open_len
    mov rdx, 10
    jmp err_exit

.err_ehdr:
    lea rdi, [rip + msg_ehdr]
    mov rsi, msg_ehdr_len
    mov rdx, 11
    jmp err_exit

.err_magic:
    lea rdi, [rip + msg_magic]
    mov rsi, msg_magic_len
    mov rdx, 12
    jmp err_exit

.err_type:
    lea rdi, [rip + msg_type]
    mov rsi, msg_type_len
    mov rdx, 13
    jmp err_exit

.err_phdrs:
    lea rdi, [rip + msg_phdrs]
    mov rsi, msg_phdrs_len
    mov rdx, 14
    jmp err_exit

.err_phoff:
    lea rdi, [rip + msg_phoff]
    mov rsi, msg_phoff_len
    mov rdx, 15
    jmp err_exit

.err_phread:
    lea rdi, [rip + msg_phread]
    mov rsi, msg_phread_len
    mov rdx, 16
    jmp err_exit

.err_nolibc:
    lea rdi, [rip + msg_nolibc]
    mov rsi, msg_nolibc_len
    mov rdx, 17
    jmp err_exit

.err_vaddr:
    lea rdi, [rip + msg_vaddr]
    mov rsi, msg_vaddr_len
    mov rdx, 18
    jmp err_exit

.err_mmap:
    lea rdi, [rip + msg_mmap]
    mov rsi, msg_mmap_len
    mov rdx, 19
    jmp err_exit

.err_noload:
    lea rdi, [rip + msg_noload]
    mov rsi, msg_noload_len
    mov rdx, 20
    jmp err_exit

.err_seccomp:
    lea rdi, [rip + msg_seccomp]
    mov rsi, msg_seccomp_len
    mov rdx, 21
    jmp err_exit
