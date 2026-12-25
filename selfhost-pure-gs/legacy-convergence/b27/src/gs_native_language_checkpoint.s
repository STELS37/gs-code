.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_language_checkpoint <schema|error-prefix|default-capacity|default-max-entries|is-valid-size <n>>\n"
s_err_cmd: .asciz "unknown-command\n"
s_schema:  .asciz "gs-code/native-language-checkpoint-cache-v1\n"
s_pref:    .asciz "GS language checkpoint: \n"
s_cap:     .asciz "67108864\n"
s_max:     .asciz "32\n"
s_true:    .asciz "true\n"
s_false:   .asciz "false\n"

c_schema:  .asciz "schema"
c_pref:    .asciz "error-prefix"
c_cap:     .asciz "default-capacity"
c_max:     .asciz "default-max-entries"
c_vs:      .asciz "is-valid-size"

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

is_valid_size:
    movzx eax, byte ptr [rdi]; test al, al; jz .vs_no
    xor r8, r8
    mov r9, 9007199254740991
    mov r10, 900719925474099
.vs_l:
    movzx eax, byte ptr [rdi]; test al, al; jz .vs_yes
    cmp al, '0'; jb .vs_no
    cmp al, '9'; ja .vs_no
    sub al, '0'; movzx rcx, al
    cmp r8, r10; ja .vs_no; jb .vs_mul
    cmp rcx, 1; ja .vs_no
.vs_mul:
    imul r8, r8, 10; add r8, rcx
    cmp r8, r9; ja .vs_no
    inc rdi; jmp .vs_l
.vs_yes: mov eax, 1; ret
.vs_no:  xor eax, eax; ret

_start:
    mov r12, [rsp]; lea r13, [rsp + 8]
    cmp r12, 2; jb .usage
    mov rdi, [r13 + 8]; lea rsi, [rip + c_schema]; call gs_cstr_eq; test eax, eax; jnz .do_schema
    mov rdi, [r13 + 8]; lea rsi, [rip + c_pref];   call gs_cstr_eq; test eax, eax; jnz .do_pref
    mov rdi, [r13 + 8]; lea rsi, [rip + c_cap];    call gs_cstr_eq; test eax, eax; jnz .do_cap
    mov rdi, [r13 + 8]; lea rsi, [rip + c_max];    call gs_cstr_eq; test eax, eax; jnz .do_max
    mov rdi, [r13 + 8]; lea rsi, [rip + c_vs];     call gs_cstr_eq; test eax, eax; jnz .do_vs
    mov edi, 2; lea rsi, [rip + s_err_cmd]; call print_fd; mov edi, 2; call gs_sys_exit_group

.do_schema: cmp r12, 2; jne .usage; lea rsi, [rip + s_schema]; jmp .ok_print
.do_pref:   cmp r12, 2; jne .usage; lea rsi, [rip + s_pref];   jmp .ok_print
.do_cap:    cmp r12, 2; jne .usage; lea rsi, [rip + s_cap];    jmp .ok_print
.do_max:    cmp r12, 2; jne .usage; lea rsi, [rip + s_max];    jmp .ok_print
.do_vs:
    cmp r12, 3; jne .usage
    mov rdi, [r13 + 16]; call is_valid_size
    test eax, eax; jnz .yes; jmp .no

.yes: lea rsi, [rip + s_true]; jmp .ok_print
.no:  lea rsi, [rip + s_false]
.ok_print:
    mov edi, 1; call print_fd; xor edi, edi; call gs_sys_exit_group
.usage:
    mov edi, 2; lea rsi, [rip + s_usage]; call print_fd; mov edi, 2; call gs_sys_exit_group
