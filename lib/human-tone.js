/**
 * human-tone.js · 人味小工具（2026-12-15）
 *
 * 灵感来自 MX3a48c5/dsh-fish-tone 的「把话往人的方向掰一点点」（MIT）。
 * 没有照搬它的实现和数据 —— 按主人这半年定下的说话方式重写了一版：
 *   · 短句、带情绪、不列点、不总结；语气词偶尔加，别每句都加
 *   · 报数字、贴路径、写代码、给结论时一个字都别加
 *   · 只加不删，不改事实
 *
 * 两个函数：
 *   · softenTone(text, { strength, seed }) —— 可选：轻轻挂一个语气词（默认关着；
 *      由调用方决定开不开）
 *   · judgeTone(text) —— 体检：哪几处像人机（小标题 / 编号 / 长句 / 八股词……）
 */

export const TONE_DEFAULTS = { enabled: false, strength: 'light' }
export const TONE_LEVELS = ['off', 'light', 'normal']

const P = { off: 0, light: 0.12, normal: 0.25 }
const TAILS = ['啊', '啦', '嘛', '呢']
// 这些行不动：markdown 结构、代码、路径、语音/表情/群指令
const PROTECT_LINE = /^\s*(?:#{1,6}\s|[-*+•]\s|\d+[.、)）]\s?|>\s|\|)|```|^\[(?:语音|表情|群|图)/
// 句尾已经有语气词的，别再叠一个
const TAIL_END = /(?:啊|啦|嘛|呢|吧|哦|呀|哈|咯|诶|呗|吗|么|额|唔|喔|噢)[。！？!?~～…\s]*$/

function seedOf(s) {
  let h = 2166136261
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) }
  return h >>> 0
}
function rng(seed) {
  let s = (seed >>> 0) || 1
  return () => {
    s ^= s << 13; s >>>= 0
    s ^= s >>> 17
    s ^= s << 5; s >>>= 0
    return s / 4294967296
  }
}
const cjkCount = (s) => (String(s).match(/[\u4e00-\u9fff]/g) || []).length

function eligible(seg) {
  const t = String(seg).replace(/^\s+|\s+$/g, '')
  if (!t) return false
  if (PROTECT_LINE.test(t)) return false
  if (/https?:\/\//i.test(t) || /[A-Za-z]:[\\/]/.test(t) || t.includes('`')) return false
  if (/[\[\]{}]/.test(t) || /[「」『』“”"]/.test(t)) return false
  if (/[？?]\s*$/.test(t)) return false           // 问句别乱挂
  if (TAIL_END.test(t)) return false
  if (/\d/.test(t)) return false                  // 带数字的不动
  if (/[：:，,、]\s*$/.test(t)) return false       // 引出句不挂
  if (/[」』”"）)]\s*$/.test(t)) return false
  const bare = t.replace(/[。！？!?~～….…\s]+$/g, '')
  if (!bare) return false
  const n = cjkCount(bare)
  if (n < 2 || n > 24) return false
  return true
}

/**
 * 轻轻掰一点：在句尾挂一个语气词（一句最多一个），只加不删。
 * strength: off | light | normal
 */
export function softenTone(text, { strength = 'light', seed = 0 } = {}) {
  const p = P[strength] ?? 0
  const src = String(text ?? '')
  if (!p) return { text: src, changed: 0 }
  const rnd = rng((seedOf(src) ^ seedOf(`tone:${seed}`)) >>> 0)
  let changed = 0
  const out = src.split('\n').map((line) => {
    const segs = line.match(/[^。！？!?]+[。！？!?]?/g) || [line]
    return segs.map((seg) => {
      if (!eligible(seg)) return seg
      if (rnd() >= p) return seg
      const m = seg.match(/^([\s\S]*?)([。！？!?]?)$/)
      const tail = TAILS[Math.floor(rnd() * TAILS.length)]
      changed += 1
      return m[1] + tail + m[2]
    }).join('')
  }).join('\n')
  return { text: out, changed }
}

/**
 * 体检：看这段文字哪里像人机（不做修改，只给单子）。
 * @returns {{ ok: boolean, issues: string[] }}
 */
export function judgeTone(text) {
  const s = String(text ?? '')
  const issues = []
  if (/^\s*#{1,6}\s/m.test(s)) issues.push('小标题')
  if (/^\s*(?:[-*•]|\d+[.、)）])\s+/m.test(s)) issues.push('列点或编号')
  if (s.split(/\n/).some((l) => l.trim().length > 70)) issues.push('长句/长段')
  const formal = ['首先', '其次', '再者', '总而言之', '综上所述', '总的来说', '值得注意的是', '不难看出', '由此可见', '换句话说']
  if (formal.some((w) => s.includes(w))) issues.push('八股连接词')
  if (/不是[^。\n]{1,24}而是/.test(s)) issues.push('「不是…而是…」')
  if (/最[^。\n]{1,24}的是/.test(s)) issues.push('「最…的是」')
  if (!/(?:[嗯啊呃哦呀啦嘛呢吧诶哈]|……|\.\.\.)/.test(s)) issues.push('一句语气词都没有')
  return { ok: issues.length === 0, issues }
}
