export async function loadBalance(): Promise<number> {
  const response = await fetch("/wallet/balance");
  if (!response.ok) throw new Error("Wallet request failed");
  const data = await response.json() as { balance: number };
  return data.balance;
}
