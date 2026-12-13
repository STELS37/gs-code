export function debit(balance: number, amount: number): number {
  if (amount < 0 || amount > balance) throw new Error("invalid debit");
  return balance - amount;
}
