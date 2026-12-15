/**
 * meme-wiki.js · 梗百科（本地梗库小查询，2026-12-15）
 *
 * 灵感来自 thawline/dsh-memewiki 的「问梗时先查本地词库，别让模型硬猜」（MIT）。
 * 这里是另一套实现，不照搬它的插件：
 *   · 自带一小份常见热梗词库（几十条，离线就能查）
 *   · 如果本机装了 dsh-memewiki 的完整词库（data/memes.db），自动借来查
 *   · 收到的消息像「X 是什么梗 / 啥意思」时，先把词条查好给会话看；
 *     查不到就提醒「别硬编」——不知道就说不知道
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createRequire } from 'node:module'

/* ── 自带的小词库（常见热梗，自己写的释义）────────────────────────── */
const BUILTIN = [
  { title: '遥遥领先', tags: '热梗、夸、调侃', usage: '夸某人或某样东西明显压过对手，常带调侃；也能反着用。', origin: '出自华为发布会，余承东常说的词，2023 年被网友做成鬼畜后全网都在说。' },
  { title: '破防', tags: '情绪、游戏', usage: '被戳中软肋，心理防线一下没绷住（原指游戏里击破防御）。', origin: '最早是游戏术语，后来变成「情绪被打穿」的意思。' },
  { title: '典', tags: '单字判词', usage: '讽刺对方发言很典型、很套路；「典中典」是加强版。', origin: '贴吧/抽象文化里的单字评语，常和「孝」「急」「乐」一起用。' },
  { title: '急', tags: '单字判词', usage: '「急了急了」——笑对方被戳到、急着自证。', origin: '贴吧对线时的单字判词。' },
  { title: '乐', tags: '单字判词', usage: '看乐子、觉得好笑；有时就是懒得反驳。', origin: '抽象文化里「乐子人」带起来的说法。' },
  { title: '蚌埠住了', tags: '谐音、情绪', usage: '「绷不住了」的谐音——忍不住笑，或者绷不住哭了。', origin: '谐音梗，把安徽地名蚌埠当成「绷不」。' },
  { title: '尊嘟假嘟', tags: '卖萌、谐音', usage: '「真的假的」的卖萌说法，起哄、装傻时用。', origin: '网络卖萌口癖。' },
  { title: '绝绝子', tags: '口语、夸张', usage: '「绝了」的夸张可爱说法，夸东西；也能拿来反讽。', origin: '饭圈/小红书风的口头禅。' },
  { title: '栓Q', tags: '谐音、无语', usage: 'thank you 的谐音，谢谢里带点无语。', origin: '英文 thank you 的谐音说法。' },
  { title: '哈基米', tags: '萌宠、空耳', usage: '指可爱的小猫/小动物，配「哈基米哈基米」的歌。', origin: '日语「蜂蜜」的空耳，出自《赛马娘》角色的歌，后被大量用在萌宠视频里。' },
  { title: '家人们谁懂啊', tags: '句式、吐槽', usage: '夸张吐槽的开头，接下来讲一件离谱或尴尬的事。', origin: '短视频平台流行的句式。' },
  { title: '显眼包', tags: '吐槽、夸奖', usage: '形容爱出风头、行为很跳的人，多半是宠溺的调侃。', origin: '网络流行语。' },
  { title: '搭子', tags: '社交', usage: '一起做某件事的同伴：饭搭子、游戏搭子、上班搭子。', origin: '轻社交的说法，指临时或阶段性的同伴。' },
  { title: '躺平', tags: '生活态度', usage: '不卷了，放弃拼命往上爬，过简单日子。', origin: '网络热词，引申为低欲望的生活态度。' },
  { title: '内卷', tags: '竞争', usage: '形容同质竞争越卷越累、收益却不见涨。', origin: '原为学术词，后被网络借去形容过度竞争。' },
  { title: '摆烂', tags: '生活态度', usage: '明知会变差也就破罐子破摔，不努力了。', origin: '游戏和体育圈先开的说法。' },
  { title: '松弛感', tags: '夸奖', usage: '夸一个人不紧绷、不焦虑、很从容。', origin: '网络热词。' },
  { title: '班味', tags: '打工人', usage: '上班上久了带出来的疲惫、死气沉沉的气质。', origin: '网络热词。' },
  { title: '电子榨菜', tags: '生活', usage: '吃饭时配着看的视频/内容，没它吃不下饭。', origin: '网络热词。' },
  { title: '已老实求放过', tags: '认怂、句式', usage: '认怂服软：被教育了、被拿捏了，求别说。', origin: '网络梗。' },
  { title: '难绷', tags: '抽象', usage: '「很难绷住」的缩写，忍不住笑或者忍不住破防。', origin: '抽象文化。' },
  { title: '汗流浃背', tags: '调侃', usage: '「汗流浃背了吧」——被说中了、慌了。', origin: '剧情台词被网友做成了梗。' },
  { title: '小丑竟是我自己', tags: '自嘲', usage: '自嘲：以为占了便宜，结果被耍的是自己。', origin: '网络流行句式。' },
  { title: '大冤种', tags: '自嘲、调侃', usage: '吃了亏、背了锅、替人受累的那个人。', origin: '东北话「冤种」被网络带火。' },
  { title: '退退退', tags: '玩笑、拒绝', usage: '开玩笑地驱赶、拒绝，配着手掌往前推。', origin: '一位阿姨做驱邪手势的短视频火起来的。' },
  { title: '冷门歌手', tags: '反语、调侃', usage: '反语：把大家都认识的歌手说成「冷门歌手」。', origin: '起因是有人把孙燕姿称作「冷门歌手」，被网友拿来玩梗。' },
  { title: '原神启动', tags: '游戏、调侃', usage: '「原神，启动！」——开玩的调侃式口号，也能泛指开始干某件事。', origin: '《原神》相关的二创/主播句式。' },
  { title: '优势在我', tags: '嘴硬、游戏', usage: '嘴上不服输、自认为占上风时的调侃。', origin: '电影《建国大业》里的台词，被网友当作梗。' },
  { title: 'yyds', tags: '缩写、夸', usage: '「永远的神」的拼音缩写，夸人/东西很厉害。', origin: '饭圈先用的缩写，后来全网都在用。', aliases: '永远的神' },
  { title: '啊对对对', tags: '敷衍、阴阳', usage: '敷衍地附和：你说的都对（懒得争）。', origin: '网络对线/敷衍的说法。' },
  { title: '你礼貌吗', tags: '吐槽', usage: '吐槽对方说话不客气、不合时宜。', origin: '网络流行句式。' },
  { title: '让我康康', tags: '谐音、卖萌', usage: '「让我看看」的谐音卖萌说法。', origin: '谐音梗。' },
  { title: '我emo了', tags: '情绪', usage: '心情低落、突然丧。', origin: 'emo 原指情绪摇滚，后来直接当「情绪低落」用。' },
  { title: '互联网嘴替', tags: '网络', usage: '替大家把心声说出来的网友。', origin: '网络热词。' },
  { title: '双厨狂喜', tags: '二次元', usage: '两个都喜欢的东西撞一起时的兴奋。', origin: '二次元说法，「厨」＝粉丝。' },
]

/* ── 可选的完整词库：本机装了 dsh-memewiki 就借它的 data/memes.db ── */
let DatabaseSync = null
try { DatabaseSync = createRequire(import.meta.url)('node:sqlite').DatabaseSync } catch { /* 老 Node 没有 sqlite */ }

function findDb(dshHome) {
  const cands = [
    process.env.DSH_MEMEWIKI_DB || '',
    path.join(dshHome, 'plugins', 'dsh-memewiki', 'data', 'memes.db'),
    path.join(dshHome, 'memewiki', 'memes.db'),
  ].filter(Boolean)
  for (const f of cands) { try { if (fs.statSync(f).isFile()) return f } catch { /* 下一个 */ } }
  return ''
}

const dbCache = new Map()
function getDb(file) {
  if (!DatabaseSync || !file) return null
  if (dbCache.has(file)) return dbCache.get(file)
  let db = null
  try { db = new DatabaseSync(file, { readOnly: true }) } catch { db = null }
  dbCache.set(file, db)
  return db
}

function fromSqlite(file, q) {
  const db = getDb(file)
  if (!db) return null
  try {
    const exact = db.prepare('SELECT * FROM memes WHERE lower(title) = lower(?) LIMIT 1').get(q)
    if (exact) return exact
    const alias = db.prepare(
      "SELECT * FROM memes WHERE aliases IS NOT NULL AND instr(',' || lower(aliases) || ',', ',' || lower(?) || ',') > 0 LIMIT 1",
    ).get(q)
    if (alias) return alias
    const prefix = db.prepare('SELECT * FROM memes WHERE lower(title) LIKE lower(?) || \'%\' ORDER BY length(title) ASC LIMIT 1').get(q)
    if (prefix) return prefix
    const containsInQuery = db.prepare('SELECT * FROM memes WHERE length(title) >= 2 AND instr(?, title) > 0 ORDER BY length(title) DESC LIMIT 1').get(q)
    if (containsInQuery) return containsInQuery
    const shortOk = /^[\u4e00-\u9fa5]{3,}$/.test(q) || /^[\u4e00-\u9fa5A-Za-z0-9]{2,10}$/.test(q)
    if (shortOk) {
      const inTitle = db.prepare('SELECT * FROM memes WHERE instr(title, ?) > 0 ORDER BY length(title) ASC LIMIT 1').get(q)
      if (inTitle) return inTitle
    }
  } catch { /* 库坏了就当没有 */ }
  return null
}

/* ── 问梗识别 ──────────────────────────────────────────────────── */
const ASK_RE = /^(.*?)\s*(?:到底|究竟)?(?:是)?(?:什么梗|啥梗|什么来头|什么来历|什么出处|什么意思|啥意思|怎么用|怎么接|怎么玩|什么含义)\s*(?:啊|呀|呢|的)?\s*[？?。！!~～]*$/
const BARE_RE = /^[\u4e00-\u9fa5A-Za-z0-9·]{2,10}$/
const STOP = new Set(['在吗', '在不在', '哈哈', '哈哈哈', '笑死', '好的', '好吧', '晚安', '早安', '睡觉', '吃饭', '干嘛', '没事', '收到', '谢谢', '好耶', '草', '典', '乐', '我是谁', '在干嘛'])
const 句子成分 = /怎么样|怎么|多少|为什么|能不能|是不是|什么|了吗|了没|一下|你说|要不要|有没有/

/** 从一句话里提「要查的梗」；不像问梗就返回空串 */
export function extractMemeQuery(text) {
  let t = String(text ?? '').trim()
  t = t.replace(/^(@\S+\s*)+/, '').replace(/^[，,。.！!？?\s]+|[，,。.！!？?\s]+$/g, '')
  if (!t) return ''
  const m = ASK_RE.exec(t)
  let head = ''
  if (m) {
    head = m[1].replace(/^[，,。.\s]+|[，,。.\s]+$/g, '').replace(/^[是]+|[是]+$/g, '').trim()
  } else if (BARE_RE.test(t) && !STOP.has(t) && !句子成分.test(t)) {
    head = t
  }
  head = head.replace(/(?:这个|那个)?(?:梗)$/, '').trim()
  if (!head || head.length < 2 || head.length > 12) return ''
  if (/^(?:这|那|它|他|她|这个|那个|你|我|什么|啥)$/.test(head)) return ''
  return head
}

function cut(s, n) {
  const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n) + '…' : t
}

function normBuiltin(e) {
  return { title: e.title, tags: e.tags || '', usage: e.usage || '', origin: e.origin || '', summary: e.summary || '', aliases: e.aliases || '', source: '内置小词库' }
}

function lookupLocal(q) {
  const k = q.toLowerCase()
  const b = BUILTIN.find((e) => e.title.toLowerCase() === k)
    || BUILTIN.find((e) => String(e.aliases || '').toLowerCase().split(',').includes(k))
    || BUILTIN.find((e) => e.title.toLowerCase().includes(k) && k.length >= 2)
    || BUILTIN.find((e) => k.includes(e.title.toLowerCase()) && e.title.length >= 2)
  return b ? normBuiltin(b) : null
}

function formatEntry(e) {
  const out = [`[梗百科·本地]「${e.title}」`]
  if (e.tags) out.push(`标签：${cut(e.tags, 120)}`)
  if (e.usage) out.push(`怎么用 / 怎么接：${cut(e.usage, 500)}`)
  const o = e.summary || e.origin
  if (o) out.push(`出处与含义：${cut(o, 400)}`)
  return out.join('\n')
}

const wikiCache = new Map()
function getWiki(dshHome) {
  if (wikiCache.has(dshHome)) return wikiCache.get(dshHome)
  const w = {
    lookup(q) {
      const term = String(q ?? '').trim()
      if (!term) return null
      const dbFile = findDb(dshHome)
      const row = dbFile ? fromSqlite(dbFile, term) : null
      if (row) return { title: row.title, tags: row.tags || '', usage: row.usage || '', origin: row.origin || '', summary: row.summary || '', aliases: row.aliases || '', source: 'dsh-memewiki 词库' }
      return lookupLocal(term)
    },
    extractQuery: extractMemeQuery,
    formatEntry,
  }
  wikiCache.set(dshHome, w)
  return w
}

/**
 * 给一段「主人说的话」做个梗百科预查；命中就返回要附在投递里的文字，没命中返回空串。
 * @param {string} text
 * @param {{ dshHome?: string }} [opts]
 */
export function memeNoteFor(text, { dshHome } = {}) {
  const home = dshHome || process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  const w = getWiki(home)
  const q = extractMemeQuery(text)
  if (!q) return ''
  const e = w.lookup(q)
  if (!e) return `[梗百科·本地] 词库里没查到「${q}」——不知道就直说，别硬编。`
  return `${formatEntry(e)}\n（只是参考：接不接、怎么接看当时气氛，别硬玩梗）`
}

export { BUILTIN }
