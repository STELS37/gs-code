.section .bss
.align 8
.global gs_environ
gs_environ:
    .skip 8

.section .text
.global _start
.extern gs_main

_start:
    xor %rbp, %rbp
    mov (%rsp), %rdi          /* argc */
    lea 8(%rsp), %rsi         /* argv */
    lea 16(%rsp,%rdi,8), %rdx /* envp */
    mov %rdx, gs_environ(%rip)
    and $-16, %rsp
    call gs_main
    mov %rax, %rdi
    mov $60, %rax             /* SYS_exit */
    syscall
    hlt

.section .note.GNU-stack,"",@progbits
