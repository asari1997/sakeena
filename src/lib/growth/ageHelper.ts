// src/lib/growth/ageHelper.ts

export function calculateChildAge(birthDateStr: string) {
  const birth = new Date(birthDateStr);
  const now = new Date();

  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  let days = now.getDate() - birth.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalMonths = Math.max(0, years * 12 + months);

  let label = '';
  if (years > 0) {
    label = months > 0 ? `${years} thn ${months} bln` : `${years} thn`;
  } else {
    label = `${months} bln ${days} hr`;
  }

  return { years, months, days, totalMonths, label };
}