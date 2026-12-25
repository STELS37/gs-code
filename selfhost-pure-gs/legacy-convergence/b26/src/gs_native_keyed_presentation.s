.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_keyed_presentation <error-prefix|is-valid-key <k>|occurrence-id <id> <k>>\n"
s_err_cmd: .asciz "unknown-command\n"
s_err_key: .asciz "invalid-key\n"
s_pref:    .asciz "GS keyed presentation \n"
s_colon:   .asciz ":"
s_nl:      .asciz "\n"
s_true:    .asciz "true\n"
s_false:   .asciz "false\n"

c_pref:    .asciz "error-prefix"
c_vk:      .asciz "is-valid-key"
c_oid:     .asciz "occurrence-id"

.section .text

print_fd:
    push rbx; push r12
    mov rbx, rdi; mov r12, rsi
    mov rdi, rsi; call gs_cstr_len
    mov rdx, rax; mov rdi, rbx; mov rsi, r12
    call gs_sys_write_all
    pop r12; pop rbx; ret

gs_cstr_eq:
.eq_l:
    mov al, [rdi]; mov cl, [rsi]
    cmp al, cl; jne .eq_no
    test al, al; jz .eq_yes
    inc rdi; inc rsi; jmp .eq_l
.eq_yes: mov eax, 1; ret
.eq_no:  xor eax, eax; ret

# is_valid_key(rdi) -> eax=1 iff ^(0|-?[1-9][0-9]*)$
is_valid_key:
    movzx eax, byte ptr [rdi]
    test al, al; jz .vk_no
    cmp al, '0'
    jne .vk_not_zero
    cmp byte ptr [rdi + 1], 0
    je .vk_yes
    jmp .vk_no
.vk_not_zero:
    cmp al, '-'
    jne .vk_first_nz
    inc rdi
    movzx eax, byte ptr [rdi]
.vk_first_nz:
    cmp al, '1'; jb .vk_no
    cmp al, '9'; ja .vk_no
    inc rdi
.vk_rest:
    movzx eax, byte ptr [rdi]
    test al, al; jz .vk_yes
    cmp al, '0'; jb .vk_no
    cmp al, '9'; ja .vk_no
    inc rdi
    jmp .vk_rest
.vk_yes: mov eax, 1; ret
.vk_no:  xor eax, eax; ret

_start:
    mov r12, [rsp]; lea r13, [rsp + 8]
    cmp r12, 2; jb .usage
    mov rdi, [r13 + 8]; lea rsi, [rip + c_pref]; call gs_cstr_eq; test eax, eax; jnz .do_pref
    mov rdi, [r13 + 8]; lea rsi, [rip + c_vk];   call gs_cstr_eq; test eax, eax; jnz .do_vk
    mov rdi, [r13 + 8]; lea rsi, [rip + c_oid];  call gs_cstr_eq; test eax, eax; jnz .do_oid
    mov edi, 2; lea rsi, [rip + s_err_cmd]; call print_fd; mov edi, 2; call gs_sys_exit_group

.do_pref:
    cmp r12, 2; jne .usage
    lea rsi, [rip + s_pref]; jmp .ok_print

.do_vk:
    cmp r12, 3; jne .usage
    mov rdi, [r13 + 16]; call is_valid_key
    test eax, eax; jnz .yes; jmp .no

.do_oid:
    cmp r12, 4; jne .usage
    mov rdi, [r13 + 24]; call is_valid_key
    test eax, eax; jz .bad_key
    mov edi, 1; mov rsi, [r13 + 16]; call print_fd
    mov edi, 1; lea rsi, [rip + s_colon]; call print_fd
    mov edi, 1; mov rsi, [r13 + 24]; call print_fd
    mov edi, 1; lea rsi, [rip + s_nl]; call print_fd
    xor edi, edi; call gs_sys_exit_group

.yes: lea rsi, [rip + s_true]; jmp .ok_print
.no:  lea rsi, [rip + s_false]
.ok_print:
    mov edi, 1; call print_fd; xor edi, edi; call gs_sys_exit_group
.bad_key:
    mov edi, 2; lea rsi, [rip + s_err_key]; call print_fd; mov edi, 2; call gs_sys_exit_group
.usage:
    mov edi, 2; lea rsi, [rip + s_usage]; call print_fd; mov edi, 2; call gs_sys_exit_group
