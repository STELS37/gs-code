.section .text
.global _start
.extern gs_main

_start:
    xor %rbp, %rbp
    mov (%rsp), %rdi        /* argc */
    lea 8(%rsp), %rsi       /* argv */
    and $-16, %rsp
    call gs_main
    mov %rax, %rdi
    mov $60, %rax           /* SYS_exit */
    syscall
    hlt

.section .note.GNU-stack,"",@progbits
