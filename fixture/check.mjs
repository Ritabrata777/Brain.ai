import assert from 'node:assert/strict'
import {total} from './price.mjs'
assert.equal(total([]), 0)
assert.equal(total([{cents:125,qty:2},{cents:40,qty:3}]), 370)
assert.equal(total([{cents:999,qty:0}]), 0)
