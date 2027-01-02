// Packs a learned net for the site: node pack.mjs net.bin vocab.json src/sim/cr/super   (writes brain.bin and brain.json)
import { readFileSync, writeFileSync } from 'node:fs'
import { SHAPES, unpack } from '../../../src/sim/cr/super/net.js'

const [net, voc, dir] = process.argv.slice(2), vocab = JSON.parse(readFileSync(voc, 'utf8')) as string[]
const flat = new Float32Array(new Uint8Array(readFileSync(net)).buffer), d = unpack(vocab, flat).d, out = new Int16Array(flat.length), scale: number[] = []
let at = 0
for (const [, s] of SHAPES(vocab.length, d)) {
  const n = s.reduce((a, b) => a * b, 1)
  let top = 0
  for (let i = at; i < at + n; i++) top = Math.max(top, Math.abs(flat[i]))
  const k = top / 32767 || 1
  scale.push(k)
  for (let i = at; i < at + n; i++) out[i] = Math.round(flat[i] / k)
  at += n
}
writeFileSync(`${dir}/brain.bin`, Buffer.from(out.buffer))
writeFileSync(`${dir}/brain.json`, JSON.stringify({ dims: d, scale, vocab }))
console.log('numbers', flat.length, 'bytes', out.byteLength)
