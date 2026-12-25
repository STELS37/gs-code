.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_journal <schema|checkpoint-schema|retired-schema|conflict-error|is-hash <hex>>\n"
s_err_cmd: .asciz "unknown-command\n"
s_schema:  .asciz "gs-code/native-journal-v1\n"
s_chk:     .asciz "gs-code/native-checkpoint-v1\n"
s_ret:     .asciz "gs-code/native-retired-slot-v1\n"
s_conf:    .asciz "GS journal revision conflict\n"
s_true:    .asciz "true\n"
s_false:   .asciz "false\n"

c_schema:  .asciz "schema"
c_chk:     .asciz "checkpoint-schema"
c_ret:     .asciz "retired-schema"
c_conf:    .asciz "conflict-error"
c_hash:    .asciz "is-hash"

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

is_hash64:
    xor ecx, ecx
.ih_l:
    movzx eax, byte ptr [rdi + rcx]
    test al, al; jz .ih_end
    cmp ecx, 64; jae .ih_no
    cmp al, '0'; jb .ih_no
    cmp al, '9'; jbe .ih_ok
    cmp al, 'a'; jb .ih_no
    cmp al, 'f'; ja .ih_no
.ih_ok: inc ecx; jmp .ih_l
.ih_end:
    cmp ecx, 64; jne .ih_no
    mov eax, 1; ret
.ih_no: xor eax, eax; ret

_start:
    mov r12, [rsp]; lea r13, [rsp + 8]
    cmp r12, 2; jb .usage
    mov rdi, [r13 + 8]; lea rsi, [rip + c_schema]; call gs_cstr_eq; test eax, eax; jnz .do_schema
    mov rdi, [r13 + 8]; lea rsi, [rip + c_chk];    call gs_cstr_eq; test eax, eax; jnz .do_chk
    mov rdi, [r13 + 8]; lea rsi, [rip + c_ret];    call gs_cstr_eq; test eax, eax; jnz .do_ret
    mov rdi, [r13 + 8]; lea rsi, [rip + c_conf];   call gs_cstr_eq; test eax, eax; jnz .do_conf
    mov rdi, [r13 + 8]; lea rsi, [rip + c_hash];   call gs_cstr_eq; test eax, eax; jnz .do_hash
    mov edi, 2; lea rsi, [rip + s_err_cmd]; call print_fd; mov edi, 2; call gs_sys_exit_group

.do_schema: cmp r12, 2; jne .usage; lea rsi, [rip + s_schema]; jmp .ok_print
.do_chk:    cmp r12, 2; jne .usage; lea rsi, [rip + s_chk];    jmp .ok_print
.do_ret:    cmp r12, 2; jne .usage; lea rsi, [rip + s_ret];    jmp .ok_print
.do_conf:   cmp r12, 2; jne .usage; lea rsi, [rip + s_conf];   jmp .ok_print
.do_hash:
    cmp r12, 3; jne .usage
    mov rdi, [r13 + 16]; call is_hash64
    test eax, eax; jnz .yes; jmp .no

.yes: lea rsi, [rip + s_true]; jmp .ok_print
.no:  lea rsi, [rip + s_false]
.ok_print:
    mov edi, 1; call print_fd; xor edi, edi; call gs_sys_exit_group
.usage:
    mov edi, 2; lea rsi, [rip + s_usage]; call print_fd; mov edi, 2; call gs_sys_exit_group
