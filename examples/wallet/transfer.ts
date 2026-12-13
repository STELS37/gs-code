import { debit } from "./ledger";
export function transfer(balance: number, amount: number): number {
  return debit(balance, amount);
}
