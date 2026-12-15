// Constant cleaning staff, zero absences, temporary staff and carpet reservations.
// Matches remaining_capacity_through_deadline for this subset of the legacy engine.
export function capacity({staff,hours,days,work}) {
  if (![staff,days,work,hours].every(n=>Number.isFinite(n) && n>0) ||
      !Number.isInteger(staff) || !Number.isInteger(days) || hours>24 ||
      staff>10000 || days>366 || work>1e8 || hours<0.01) return null
  const available = Math.round(staff*hours*days*100)/100
  return {available,shortfall:Math.max(0,Math.round((work-available)*100)/100),
    finish:Math.ceil(work/(staff*hours))}
}
