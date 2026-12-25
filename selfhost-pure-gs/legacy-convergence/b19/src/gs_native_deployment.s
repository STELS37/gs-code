.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_deployment <schema|store-schema|payload-type|is-content-hash <s>|is-revision <s>|is-text <s>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_schema:    .asciz "gs-code/native-deployment-v1\n"
s_store:     .asciz "gs-code/native-deployment-store-v1\n"
s_ptype:     .asciz "application/vnd.gs-code.native-deployment.v1+json\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_schema:    .asciz "schema"
c_store:     .asciz "store-schema"
c_ptype:     .asciz "payload-type"
c_hash:      .asciz "is-content-hash"
c_rev:       .asciz "is-revision"
c_text:      .asciz "is-text"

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

gs_cstr_eq:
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
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_schema]
    call gs_cstr_eq
    test eax, eax
    jnz .do_schema

    mov rdi, r14
    lea rsi, [rip + c_store]
    call gs_cstr_eq
    test eax, eax
    jnz .do_store

    mov rdi, r14
    lea rsi, [rip + c_ptype]
    call gs_cstr_eq
    test eax, eax
    jnz .do_ptype

    mov rdi, r14
    lea rsi, [rip + c_hash]
    call gs_cstr_eq
    test eax, eax
    jnz .do_hash

    mov rdi, r14
    lea rsi, [rip + c_rev]
    call gs_cstr_eq
    test eax, eax
    jnz .do_rev

    mov rdi, r14
    lea rsi, [rip + c_text]
    call gs_cstr_eq
    test eax, eax
    jnz .do_text

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_schema:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_schema]
    jmp .ok_print

.do_store:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_store]
    jmp .ok_print

.do_ptype:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_ptype]
    jmp .ok_print

.do_hash:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    xor ecx, ecx
.h_loop:
    mov al, [rdi + rcx]
    test al, al
    jz .h_end
    cmp al, '0'
    jb .no
    cmp al, '9'
    jbe .h_next
    cmp al, 'a'
    jb .no
    cmp al, 'f'
    ja .no
.h_next:
    inc rcx
    cmp rcx, 64
    jle .h_loop
    jmp .no
.h_end:
    cmp rcx, 64
    je .yes
    jmp .no

.do_rev:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    mov al, [rdi]
    test al, al
    jz .no
.r_loop:
    mov al, [rdi]
    test al, al
    jz .yes
    cmp al, '0'
    jb .no
    cmp al, '9'
    ja .no
    inc rdi
    jmp .r_loop

.do_text:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    mov al, [rdi]
    test al, al
    jnz .yes
    jmp .no

.yes:
    lea rsi, [rip + s_true]
    jmp .ok_print
.no:
    lea rsi, [rip + s_false]
.ok_print:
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
