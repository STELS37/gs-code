.intel_syntax noprefix
.text
.global _start

_start:
    mov rax, [rsp]          # argc
    cmp rax, 2
    jl .fail
    mov rdi, [rsp + 16]     # argv[1] = program path
    lea rsi, [rsp + 16]     # argv_out = &argv[1]
    lea rdx, [rip + null_env]
    mov eax, 59             # SYS_execve
    syscall
.fail:
    mov eax, 60             # SYS_exit
    mov edi, 127
    syscall

.section .rodata
.align 8
null_env:
    .quad 0
