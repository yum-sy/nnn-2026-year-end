import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {roster} from '../shared/schemas.ts'
import {normalizeName} from '../shared/constants.ts'
const data=JSON.parse(readFileSync('data/examples/players.json','utf8'))
test('15 unique complete profiles',()=>{roster.parse(data);assert.equal(roster.safeParse([...data.slice(1),data[1]]).success,false)})
test('name normalization',()=>assert.equal(normalizeName(' 한 '.normalize('NFD')),'한'))
