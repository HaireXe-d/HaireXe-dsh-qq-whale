import { test } from 'node:test'
import assert from 'node:assert/strict'
import { softenTone, judgeTone } from '../lib/human-tone.js'
import { memeNoteFor, extractMemeQuery } from '../lib/meme-wiki.js'

test('人味：只给文字行挂尾巴，不碰代码 / 指令，只加不删', () => {
  const src = '今天好累。明天还要早起。\n```js\nconst a = 1\n```\n[表情:abc] 看看这个'
  const out = softenTone(src, { strength: 'normal', seed: 7 }).text
  assert.ok(out.includes('```js'))
  assert.ok(out.includes('const a = 1'))
  assert.ok(out.includes('[表情:abc] 看看这个'))
  assert.equal(out.replace(/[啊啦嘛呢]/g, ''), src.replace(/[啊啦嘛呢]/g, ''))
})

test('人味：体检会指出编号和八股词', () => {
  const r = judgeTone('首先，\n1. 第一条\n2. 第二条')
  assert.equal(r.ok, false)
  assert.ok(r.issues.includes('列点或编号'))
})

test('梗百科：问梗能查，普通闲聊不查', () => {
  assert.equal(extractMemeQuery('破防是什么梗'), '破防')
  assert.equal(extractMemeQuery('你今天吃饭了吗'), '')
  const note = memeNoteFor('破防是什么梗')
  assert.match(note, /破防/)
  assert.match(note, /梗百科/)
})
