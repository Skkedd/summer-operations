// One-based exceptions mirror ScenarioInput. After the deadline use base staffing.
export function capacity({staff,hours,days,work,changes={}}) {
  if (![staff,days,work,hours].every(n=>Number.isFinite(n) && n>0) ||
      !Number.isInteger(staff) || !Number.isInteger(days) || hours>24 ||
      staff>10000 || days>366 || work>1e8 || hours<0.01) return null
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return null
  for (const [day, delta] of Object.entries(changes)) {
    if (!/^[1-9]\d*$/.test(day) || +day > days || !delta ||
        ![delta.absent,delta.help].every(n => Number.isInteger(n) && n>=0 && n<=10000)) return null
  }
  let people=0, finish=0
  for (let day=1;day<=days;day++) {
    const {absent,help}=changes[day] || {absent:0,help:0}
    people+=Math.max(0,staff-absent+help)
    if (!finish && people*hours+1e-9>=work) finish=day
  }
  const available=Math.round(people*hours*100)/100
  return {available,shortfall:Math.max(0,Math.round((work-available)*100)/100),
    finish:finish || days+Math.ceil((work-people*hours)/(staff*hours)-1e-12)}
}
