.intel_syntax noprefix
.global _start

.section .rodata
s_usage:    .asciz "USAGE: gs_native_syntax <infix|prefix|conditional>\n"
s_cmd_inf:  .asciz "infix"
s_cmd_pre:  .asciz "prefix"
s_cmd_cond: .asciz "conditional"

s_inf:
    .ascii "infix:or:||:1:2:0:\n"
    .ascii "infix:and:&&:2:3:0:\n"
    .ascii "infix:eq:==:3:4:0:\n"
    .ascii "infix:ne:!=:3:4:0:\n"
    .ascii "infix:lt:<:4:5:1:\n"
    .ascii "infix:lte:<=:4:5:1:\n"
    .ascii "infix:gt:>:4:5:1:\n"
    .ascii "infix:gte:>=:4:5:1:\n"
    .ascii "infix:add:+:5:6:0:\n"
    .ascii "infix:sub:-:5:6:0:\n"
    .asciz "infix:mul:*:6:7:0:\n"

s_pre:
    .ascii "prefix:not:!:7:7:0:\n"
    .asciz "prefix:neg:-:7:7:0:\n"

s_cond:
    .asciz "conditional:if:?:0:0:0::\n"

.section .text

print_fd:
    push rbx
    push r12
    mov rbx, rdi
    mov r12, rsi
    mov rdi, rsi
    call gs_cstr_len
    mov rdx, rax
    mov rdi, rbx
    mov rsi, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

eq_cstr:
.eq_l:
    mov al, [rdi]
    mov cl, [rsi]
    cmp al, cl
    jne .eq_no
    test al, al
    jz .eq_yes
    inc rdi
    inc rsi
    jmp .eq_l
.eq_yes:
    mov eax, 1
    ret
.eq_no:
    xor eax, eax
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jne .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + s_cmd_inf]
    call eq_cstr
    test eax, eax
    jz .chk_pre
    lea rsi, [rip + s_inf]
    jmp .ok

.chk_pre:
    mov rdi, r14
    lea rsi, [rip + s_cmd_pre]
    call eq_cstr
    test eax, eax
    jz .chk_cond
    lea rsi, [rip + s_pre]
    jmp .ok

.chk_cond:
    mov rdi, r14
    lea rsi, [rip + s_cmd_cond]
    call eq_cstr
    test eax, eax
    jz .usage
    lea rsi, [rip + s_cond]

.ok:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
