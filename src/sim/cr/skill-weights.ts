// Jeff's skills' weights (see SKILLS in ai.ts), learned from the replays by tools/cookierun/skill-fit.py (931 turns). Win-chance points per unit of each skill.
export const SKILL_W: { global: Record<string, number>; groups: Record<string, Record<string, number>> } = {
 "global": {
  "koLv": 0.3961,
  "focus": 0.2803,
  "spread": -0.1402,
  "trapReady": 0.523,
  "counter": -0.187,
  "nextKo": 0.0911,
  "dmgWipe": -0.0758,
  "counterRush": -0.0436,
  "pass": 0.0448,
  "weak": 0.4559,
  "endOpen": 1.4016,
  "leave": -1.4094,
  "tuckWaste": 0.1353,
  "drain": 0.0328
 },
 "groups": {
  "deck:Black|Special Play bodies": {
   "koLv": 0.0032,
   "focus": -0.0036,
   "spread": -0.0119,
   "trapReady": -0.0064,
   "counter": -0.0028,
   "nextKo": -0.007,
   "pass": -0.0146,
   "endOpen": 0.1058
  },
  "deck:Blue|Tuck and reveal": {
   "koLv": 0.0028,
   "trapReady": -0.011,
   "counter": -0.0273,
   "nextKo": -0.0021,
   "dmgWipe": -0.0033,
   "pass": -0.0143,
   "weak": -0.0092,
   "endOpen": -0.0379
  },
  "deck:Green|FLIP flood": {
   "spread": 0.0039,
   "trapReady": -0.0055,
   "nextKo": -0.0043,
   "counterRush": 0.0021,
   "pass": -0.0104,
   "weak": -0.0114,
   "endOpen": -0.0156
  },
  "deck:Green|Fair fight": {
   "koLv": 0.0052,
   "spread": -0.0074,
   "trapReady": -0.0023,
   "counter": 0.0061,
   "dmgWipe": 0.0048,
   "counterRush": 0.0023,
   "pass": -0.008,
   "weak": 0.0203,
   "endOpen": 0.0038,
   "tuckWaste": 0.0081,
   "drain": 0.0038
  },
  "deck:Green|Support-area loop": {
   "koLv": 0.0038,
   "focus": -0.0028,
   "spread": -0.0074,
   "trapReady": -0.0055,
   "counter": -0.0114,
   "dmgWipe": -0.0042,
   "pass": -0.0068,
   "weak": 0.0061,
   "endOpen": 0.0086,
   "tuckWaste": -0.0212
  },
  "deck:Purple|Blocker wall": {
   "koLv": -0.0031,
   "focus": 0.0025,
   "spread": 0.007,
   "counter": 0.0095,
   "nextKo": 0.0038,
   "counterRush": -0.005,
   "weak": -0.0139,
   "endOpen": 0.1123
  },
  "deck:Purple|Sacrifice engine": {
   "focus": 0.0115,
   "spread": 0.0138,
   "counter": 0.0174,
   "nextKo": 0.0045,
   "dmgWipe": 0.0068,
   "counterRush": 0.0036,
   "pass": 0.0211,
   "weak": 0.0114,
   "endOpen": -0.0393,
   "tuckWaste": 0.0238
  },
  "deck:Red|All-out damage": {
   "koLv": 0.0105,
   "focus": 0.0025,
   "spread": -0.0044,
   "trapReady": 0.03,
   "counter": 0.0064,
   "dmgWipe": -0.0067,
   "counterRush": 0.0036,
   "pass": -0.0036,
   "weak": -0.0087,
   "endOpen": -0.0965,
   "tuckWaste": -0.0099,
   "drain": 0.0042
  },
  "deck:Red|Cake Hound sacrifice": {
   "koLv": 0.0041,
   "focus": 0.0038,
   "spread": 0.0041,
   "trapReady": 0.006,
   "counter": -0.0028,
   "nextKo": -0.0026,
   "counterRush": -0.0039,
   "pass": 0.0065,
   "weak": -0.0036,
   "endOpen": -0.0143,
   "leave": -0.0705
  },
  "deck:Red|LV.1 swarm": {
   "koLv": -0.0032,
   "trapReady": 0.0071,
   "nextKo": -0.0033,
   "counterRush": -0.0027,
   "pass": 0.0121,
   "weak": -0.0033,
   "endOpen": 0.0104,
   "drain": -0.0038
  },
  "deck:Yellow|Break-area engine": {
   "focus": 0.0029,
   "spread": 0.005,
   "nextKo": 0.0057,
   "dmgWipe": 0.002,
   "weak": 0.0105,
   "endOpen": -0.0269,
   "drain": -0.0024
  },
  "deck:Yellow|Break-area recycle": {
   "focus": -0.0023,
   "spread": -0.0023,
   "trapReady": 0.0084,
   "counter": -0.0039,
   "dmgWipe": -0.0031,
   "pass": 0.0068,
   "weak": -0.0064,
   "endOpen": 0.0631,
   "tuckWaste": 0.0059,
   "drain": -0.0025
  },
  "deck:Yellow|Face-up HP": {
   "koLv": 0.0022,
   "spread": -0.0029,
   "trapReady": 0.0027,
   "pass": 0.0028,
   "weak": 0.0148,
   "endOpen": -0.0034
  },
  "deck:Yellow|Heal engine": {
   "spread": -0.0027,
   "counter": 0.0038,
   "nextKo": 0.002,
   "pass": 0.006,
   "weak": -0.004,
   "endOpen": -0.0087
  },
  "deck:Yellow|Play from break area": {
   "trapReady": 0.0026,
   "counter": -0.0038,
   "nextKo": 0.006,
   "counterRush": -0.0023,
   "pass": 0.0047,
   "weak": 0.0207,
   "endOpen": 0.0085
  },
  "opp:All-out damage": {
   "koLv": 0.0094,
   "focus": 0.0048,
   "spread": 0.002,
   "trapReady": 0.0069,
   "counter": 0.0035,
   "counterRush": 0.0049,
   "pass": -0.0143,
   "endOpen": -0.0056,
   "drain": 0.007
  },
  "opp:Blocker wall": {
   "koLv": -0.0037,
   "focus": 0.0043,
   "spread": 0.008,
   "trapReady": 0.0136,
   "counter": 0.0129,
   "nextKo": 0.0075,
   "pass": 0.0091,
   "weak": 0.0249,
   "endOpen": 0.0459,
   "drain": -0.006
  },
  "opp:Break-area engine": {
   "spread": -0.0058,
   "counter": -0.0028,
   "nextKo": 0.0086,
   "dmgWipe": -0.0026,
   "pass": 0.0091,
   "weak": 0.0152,
   "endOpen": -0.0054
  },
  "opp:Break-area recycle": {
   "spread": 0.0037,
   "trapReady": 0.0062,
   "dmgWipe": 0.0033,
   "pass": 0.0034,
   "endOpen": 0.0192
  },
  "opp:Cake Hound sacrifice": {
   "koLv": 0.0077,
   "spread": -0.0054,
   "counter": -0.0043,
   "nextKo": -0.0051,
   "counterRush": -0.006,
   "endOpen": 0.011,
   "leave": -0.0705,
   "drain": 0.0023
  },
  "opp:FLIP flood": {
   "spread": 0.0025,
   "trapReady": -0.0026,
   "pass": 0.0028,
   "endOpen": -0.0076
  },
  "opp:Face-up HP": {
   "koLv": 0.0022,
   "spread": -0.0024,
   "trapReady": 0.0034,
   "endOpen": -0.0101
  },
  "opp:Fair fight": {
   "trapReady": -0.0071,
   "weak": -0.0095,
   "endOpen": -0.0267
  },
  "opp:Heal engine": {
   "spread": -0.0027,
   "counter": 0.0038,
   "nextKo": 0.002,
   "pass": 0.006,
   "weak": -0.004,
   "endOpen": -0.0087
  },
  "opp:LV.1 swarm": {
   "koLv": -0.0032,
   "trapReady": 0.0032,
   "nextKo": -0.0087,
   "counterRush": -0.0024,
   "pass": 0.0097,
   "weak": 0.0031,
   "endOpen": 0.0078,
   "drain": -0.0059
  },
  "opp:Play from break area": {
   "spread": 0.0028,
   "nextKo": 0.0023,
   "pass": 0.0055,
   "weak": 0.0074,
   "endOpen": 0.004
  },
  "opp:Sacrifice engine": {
   "koLv": -0.0037,
   "focus": 0.0059,
   "spread": 0.0056,
   "trapReady": 0.0102,
   "counter": 0.0077,
   "nextKo": 0.0068,
   "pass": 0.0033,
   "weak": -0.0064,
   "endOpen": -0.0491,
   "drain": 0.0024
  },
  "opp:Special Play bodies": {
   "spread": -0.0069,
   "nextKo": -0.0024,
   "weak": 0.008,
   "endOpen": 0.0627
  },
  "opp:Special Play boss": {
   "counter": -0.0022,
   "pass": -0.0044,
   "endOpen": 0.0091
  },
  "opp:Support-area loop": {
   "koLv": 0.0112,
   "spread": -0.0073,
   "counter": 0.0071,
   "pass": -0.0167,
   "endOpen": 0.052,
   "tuckWaste": 0.0068,
   "drain": 0.0083
  },
  "opp:Tuck and reveal": {
   "focus": -0.002,
   "trapReady": -0.0108,
   "counter": -0.0309,
   "nextKo": -0.0027,
   "dmgWipe": -0.0033,
   "pass": -0.0109,
   "weak": -0.0082,
   "endOpen": -0.0285,
   "drain": -0.0031
  },
  "style:All-out damage": {
   "koLv": 0.0105,
   "focus": 0.0025,
   "spread": -0.0044,
   "trapReady": 0.03,
   "counter": 0.0064,
   "dmgWipe": -0.0067,
   "counterRush": 0.0036,
   "pass": -0.0036,
   "weak": -0.0087,
   "endOpen": -0.0965,
   "tuckWaste": -0.0099,
   "drain": 0.0042
  },
  "style:Blocker wall": {
   "koLv": -0.0031,
   "focus": 0.0025,
   "spread": 0.007,
   "counter": 0.0095,
   "nextKo": 0.0038,
   "counterRush": -0.005,
   "weak": -0.0139,
   "endOpen": 0.1123
  },
  "style:Break-area engine": {
   "focus": 0.0029,
   "spread": 0.005,
   "nextKo": 0.0057,
   "dmgWipe": 0.002,
   "weak": 0.0105,
   "endOpen": -0.0269,
   "drain": -0.0024
  },
  "style:Break-area recycle": {
   "focus": -0.0023,
   "spread": -0.0023,
   "trapReady": 0.0084,
   "counter": -0.0039,
   "dmgWipe": -0.0031,
   "pass": 0.0068,
   "weak": -0.0064,
   "endOpen": 0.0631,
   "tuckWaste": 0.0059,
   "drain": -0.0025
  },
  "style:Cake Hound sacrifice": {
   "koLv": 0.0041,
   "focus": 0.0038,
   "spread": 0.0041,
   "trapReady": 0.006,
   "counter": -0.0028,
   "nextKo": -0.0026,
   "counterRush": -0.0039,
   "pass": 0.0065,
   "weak": -0.0036,
   "endOpen": -0.0143,
   "leave": -0.0705
  },
  "style:FLIP flood": {
   "spread": 0.0039,
   "trapReady": -0.0055,
   "nextKo": -0.0043,
   "counterRush": 0.0021,
   "pass": -0.0104,
   "weak": -0.0114,
   "endOpen": -0.0156
  },
  "style:Face-up HP": {
   "koLv": 0.0022,
   "spread": -0.0029,
   "trapReady": 0.0027,
   "pass": 0.0028,
   "weak": 0.0148,
   "endOpen": -0.0034
  },
  "style:Fair fight": {
   "koLv": 0.0052,
   "spread": -0.0074,
   "trapReady": -0.0023,
   "counter": 0.0061,
   "dmgWipe": 0.0048,
   "counterRush": 0.0023,
   "pass": -0.008,
   "weak": 0.0203,
   "endOpen": 0.0038,
   "tuckWaste": 0.0081,
   "drain": 0.0038
  },
  "style:Heal engine": {
   "spread": -0.0027,
   "counter": 0.0038,
   "nextKo": 0.002,
   "pass": 0.006,
   "weak": -0.004,
   "endOpen": -0.0087
  },
  "style:LV.1 swarm": {
   "koLv": -0.0032,
   "trapReady": 0.0071,
   "nextKo": -0.0033,
   "counterRush": -0.0027,
   "pass": 0.0121,
   "weak": -0.0033,
   "endOpen": 0.0104,
   "drain": -0.0038
  },
  "style:Play from break area": {
   "trapReady": 0.0026,
   "counter": -0.0038,
   "nextKo": 0.006,
   "counterRush": -0.0023,
   "pass": 0.0047,
   "weak": 0.0207,
   "endOpen": 0.0085
  },
  "style:Sacrifice engine": {
   "focus": 0.0115,
   "spread": 0.0138,
   "counter": 0.0174,
   "nextKo": 0.0045,
   "dmgWipe": 0.0068,
   "counterRush": 0.0036,
   "pass": 0.0211,
   "weak": 0.0114,
   "endOpen": -0.0393,
   "tuckWaste": 0.0238
  },
  "style:Special Play bodies": {
   "koLv": 0.0032,
   "focus": -0.0036,
   "spread": -0.0119,
   "trapReady": -0.0064,
   "counter": -0.0028,
   "nextKo": -0.007,
   "pass": -0.0146,
   "endOpen": 0.1058
  },
  "style:Support-area loop": {
   "koLv": 0.0038,
   "focus": -0.0028,
   "spread": -0.0074,
   "trapReady": -0.0055,
   "counter": -0.0114,
   "dmgWipe": -0.0042,
   "pass": -0.0068,
   "weak": 0.0061,
   "endOpen": 0.0086,
   "tuckWaste": -0.0212
  },
  "style:Tuck and reveal": {
   "koLv": 0.0028,
   "trapReady": -0.011,
   "counter": -0.0273,
   "nextKo": -0.0021,
   "dmgWipe": -0.0033,
   "pass": -0.0143,
   "weak": -0.0092,
   "endOpen": -0.0379
  }
 }
}
