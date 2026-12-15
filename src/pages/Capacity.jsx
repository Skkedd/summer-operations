import {useState} from 'react'
import {useFleetContext} from '../foundation/react-context.js'
import {capacity} from '../capacity.js'

const sample={staff:4,hours:6,days:20,work:540}
const fields={staff:'Cleaning staff',hours:'Productive hours per person per day',
  days:'Workdays to deadline',work:'Required labor hours'}

export default function Capacity() {
  const fleet=useFleetContext()
  const id=['capacity-v1',fleet.user.id,fleet.organization.id].join('/')
  return <Plan key={id} id={id}/>
}

function Plan({id}) {
  const [plan,change]=useState(()=>{
    try {
      const saved=JSON.parse(localStorage.getItem(id))
      if (saved && capacity(saved)) return saved
    } catch { /* local storage is optional */ }
    return sample
  })
  const [notice,set]=useState('')
  const [day,pick]=useState(1)
  const result=capacity(plan)
  const delta=plan.changes?.[day] || {absent:0,help:0}
  function adjust(key,value) {
    const changes={...plan.changes,[day]:{...delta,[key]:value===''?'':Number(value)}}
    change({...plan,changes})
    set('Unsaved changes')
  }
  function save() {
    try {localStorage.setItem(id,JSON.stringify(plan));set('Saved on this device.')}
    catch {set('Unable to save. Your inputs are still here.')}
  }
  return <section className="summer-card" aria-labelledby="capacity-heading">
    <h2 id="capacity-heading">Compare staffing</h2>
    <p>Use sample numbers only. Excludes carpet crews. After the deadline the estimate uses base staffing.</p>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:16}}>
      {Object.entries(fields).map(([name,label])=><label key={name}>{label}
        <input type="number" min="0" step={name==='hours'||name==='work'?0.01:1}
          style={{display:'block',padding:8,width:'90%'}} value={plan[name]}
          onChange={e=>{set('Unsaved changes');change({...plan,[name]:e.target.value===''?'':Number(e.target.value)})}}/>
      </label>)}
    </div>
    <fieldset>
      <legend>Daily staffing exceptions</legend>
      <label>Workday <input type="number" min="1" max={plan.days} value={day}
        onChange={e=>pick(e.target.value)}/></label>
      {['absent','help'].map(key=><label key={key}>{key==='absent'?' Absences ':' Temporary help '}
        <input type="number" min="0" value={delta[key]}
          disabled={!Number.isInteger(+day)||day<1||day>plan.days||String(+day)!==String(day)}
          onChange={e=>adjust(key,e.target.value)}/></label>)}
      {Object.entries(plan.changes||{}).map(([d,item])=><p key={d}>
        Day {d} · {item.absent} absent · {item.help} helping{' '}
        <button onClick={()=>{const changes={...plan.changes};delete changes[d]
          change({...plan,changes});set('Unsaved changes')}}>Remove day {d}</button></p>)}
    </fieldset>
    <p aria-live="polite">{result ? result.available+' hours available • '+result.shortfall+
      ' hours short • Estimated finish on workday '+result.finish :
      'Enter positive values, whole staff and workdays, up to 24 hours per day and 366 days.'}</p>
    <button disabled={!result} onClick={save}>Save on this device</button>
    <button onClick={()=>{change(sample);set('Sample restored. Save to replace the local plan.')}}>Compare with sample</button>
    <p role="status">{notice}</p>
  </section>
}
