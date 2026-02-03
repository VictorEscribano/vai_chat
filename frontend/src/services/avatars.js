const AVATAR_TYPES = [
  { key: 'mago', label: 'Mago', color: '#7c3aed' },
  { key: 'guerrero', label: 'Guerrero', color: '#dc2626' },
  { key: 'sabio', label: 'Sabio', color: '#2563eb' },
  { key: 'caballero', label: 'Caballero', color: '#6b7280' },
  { key: 'picaro', label: 'Picaro', color: '#16a34a' },
  { key: 'druida', label: 'Druida', color: '#65a30d' },
  { key: 'monje', label: 'Monje', color: '#d97706' },
  { key: 'herrero', label: 'Herrero', color: '#92400e' },
  { key: 'bardo', label: 'Bardo', color: '#db2777' },
  { key: 'alquimista', label: 'Alquimista', color: '#0891b2' },
]

// Stable mapping: same model always gets same avatar
const cache = {}
let nextIndex = 0

export function getAvatar(modelName) {
  if (cache[modelName]) return cache[modelName]
  const avatar = AVATAR_TYPES[nextIndex % AVATAR_TYPES.length]
  cache[modelName] = avatar
  nextIndex++
  return avatar
}

export function getAllAvatars() {
  return { ...cache }
}
