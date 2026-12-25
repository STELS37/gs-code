.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_http <asset-mime|is-asset <path>>\n"
s_err_cmd: .asciz "unknown-command\n"
s_mime:    .asciz "text/javascript; charset=utf-8\n"
s_true:    .asciz "true\n"
s_false:   .asciz "false\n"

c_mime:    .asciz "asset-mime"
c_asset:   .asciz "is-asset"

a0: .asciz "/app-client.mjs"
a1: .asciz "/native-values.mjs"
a2: .asciz "/native-semantics.mjs"
a3: .asciz "/native-layout.mjs"
a4: .asciz "/native-vector.mjs"
a5: .asciz "/native-motion.mjs"
a6: .asciz "/native-affine.mjs"
a7: .asciz "/native-raster.mjs"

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
    jb .usage

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_mime]
    call gs_cstr_eq
    test eax, eax
    jnz .do_mime

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_asset]
    call gs_cstr_eq
    test eax, eax
    jnz .do_asset

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_mime:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_mime]
    jmp .ok_print

.do_asset:
    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14; lea rsi, [rip + a0]; call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + a1]; call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + a2]; call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + a3]; call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + a4]; call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + a5]; call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + a6]; call gs_cstr_eq; test eax, eax; jnz .yes
    mov rdi, r14; lea rsi, [rip + a7]; call gs_cstr_eq; test eax, eax; jnz .yes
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
