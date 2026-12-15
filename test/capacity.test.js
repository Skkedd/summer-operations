import test from 'node:test'
import assert from 'node:assert/strict'
import {capacity} from '../src/capacity.js'
test('staffing comparison survives serialization',()=>{
  const plan={staff:4,hours:6,days:20,work:540}
  assert.deepEqual(capacity(plan),{available:480,shortfall:60,finish:23})
  plan.staff++
  assert.deepEqual(capacity(JSON.parse(JSON.stringify(plan))),{available:600,shortfall:0,finish:18})
  assert.equal(capacity({...plan,hours:0}),null)
})

test('staffing exceptions match the synthetic Scheduler workbook scenario',()=>{
  const plan={staff:4,hours:6,days:20,work:540,changes:{1:{absent:2,help:0},2:{absent:0,help:1}}}
  assert.deepEqual(capacity(JSON.parse(JSON.stringify(plan))),{available:474,shortfall:66,finish:23})
  assert.equal(capacity({...plan,days:1}),null)
  assert.equal(capacity({...plan,work:12}).finish,1)
})
