export type AllowanceInput = {
  id: string;
  name: string;
  budget: number;
  spent: number;
  // Bisa kosong pada snapshot cache lama.
  spentByDay?: Record<string, number>;
};

/** Jatah hari ini = sisa anggaran sebelum hari ini dibagi sisa hari, termasuk hari ini. */
export function dailyAllowance(categories: AllowanceInput[], today: string) {
  const [year = 0, month = 1, day = 1] = today.split("-").map(Number);
  const daysLeft = new Date(year, month, 0).getDate() - day + 1;
  const items = categories
    .filter((c) => c.budget > 0)
    .map((c) => {
      const used = c.spentByDay?.[today] ?? 0;
      const quota = Math.floor(Math.max(0, c.budget - (c.spent - used)) / daysLeft);
      return {
        id: c.id,
        name: c.name,
        budget: c.budget,
        spent: c.spent,
        used,
        quota,
        left: quota - used,
      };
    });
  const quota = items.reduce((sum, i) => sum + i.quota, 0);
  const left = items.reduce((sum, i) => sum + i.left, 0);
  return { items, quota, left, daysLeft };
}
