const NICKNAMES = [
  'Pepe',
  'Paco',
  'AitorTilla',
  'Manolo',
  'Churri',
  'ElCrack',
  'Borriquito',
  'Braulio',
  'Currito',
  'DonPimpon',
  'Eustaquio',
  'Filomeno',
  'Gorilón',
  'Herminio',
  'Iker',
  'Jacinto',
  'Lechuga',
  'Mortadelo',
  'Ñoño',
  'Orejas',
  'Pelanas',
  'Raulito',
  'Soplagaitas',
  'TioGilito',
  'Urdangarin',
]

// Stable mapping: same model always gets same nickname
const cache = {}
let nextIndex = 0

export function getNickname(modelName) {
  if (cache[modelName]) return cache[modelName]
  const nickname = NICKNAMES[nextIndex % NICKNAMES.length]
  cache[modelName] = nickname
  nextIndex++
  return nickname
}

export function getAllNicknames() {
  return { ...cache }
}
