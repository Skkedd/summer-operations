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
