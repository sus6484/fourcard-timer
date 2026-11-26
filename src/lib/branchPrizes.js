import { doc, FieldPath, onSnapshot, setDoc, updateDoc } from 'firebase/firestore'
import { getFirebaseDb, isFirebaseConfigured } from './firebase.js'
import { createResilientSnapshot } from './resilientSnapshot.js'

const STORAGE_KEY = 'fourcard-timer-branch-prizes-v1'

function sanitizePrizes(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const next = {}
  for (const [key, prize] of Object.entries(value)) {
    if (!key || typeof prize !== 'string') continue
    next[key] = prize
  }
  return next
}

function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

export function loadBranchPrizes(branchId) {
  if (!branchId) return {}
  return sanitizePrizes(readStore()[branchId])
}

export function saveBranchPrizes(branchId, prizes) {
  if (!branchId) return
  try {
    const all = readStore()
    all[branchId] = sanitizePrizes(prizes)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    // 저장을 못 해도 이번 화면의 상금은 유지한다.
  }
}

/**
 * 지점이 이 블라인드에 직접 저장한 값이 있으면 그것을 쓰고,
 * 없으면 예전에 블라인드 설정에 적혀 있던 상금을 보여 준다.
 * 빈 문자열로 저장한 경우는 예전에 적힌 상금으로 되돌리지 않는다.
 */
export function resolveBranchPrize(prizes, gameId, legacyPrize = '') {
  if (prizes && gameId && Object.prototype.hasOwnProperty.call(prizes, gameId)) {
    return typeof prizes[gameId] === 'string' ? prizes[gameId] : ''
  }
  return typeof legacyPrize === 'string' ? legacyPrize : ''
}

/** 세션 문서에 prizes 필드가 없으면 null. 있으면 맵. */
export function readPrizesFromSessionData(data) {
  if (!data || typeof data !== 'object' || !Object.prototype.hasOwnProperty.call(data, 'prizes')) {
    return null
  }
  return sanitizePrizes(data.prizes)
}

function sessionRef(branchId) {
  return doc(getFirebaseDb(), 'sessions', branchId)
}

export async function publishBranchPrize(branchId, gameId, prize, { uid } = {}) {
  if (!branchId || !gameId) {
    throw new Error('지점 또는 블라인드가 없습니다.')
  }
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase 설정이 없습니다.')
  }

  const text = typeof prize === 'string' ? prize : ''
  const ref = sessionRef(branchId)
  const updatedAt = new Date().toISOString()

  try {
    await updateDoc(
      ref,
      new FieldPath('prizes', gameId),
      text,
      'prizesUpdatedAt',
      updatedAt,
      'prizesUpdatedBy',
      uid ?? null,
    )
  } catch (error) {
    if (error?.code !== 'not-found') throw error
    await setDoc(
      ref,
      {
        prizes: { [gameId]: text },
        prizesUpdatedAt: updatedAt,
        prizesUpdatedBy: uid ?? null,
      },
      { merge: true },
    )
  }
}

/**
 * 같은 지점의 다른 화면에도 블라인드별 상금을 맞춘다.
 * prizes 필드가 아직 없으면 null을 넘긴다.
 */
export function subscribeBranchPrizes(branchId, onData, onError) {
  if (!branchId || !isFirebaseConfigured()) {
    onData(null)
    return () => {}
  }

  let lastKey = ''

  return createResilientSnapshot(
    (onNext, onSnapError) =>
      onSnapshot(
        sessionRef(branchId),
        (snapshot) => {
          const prizes = snapshot.exists() ? readPrizesFromSessionData(snapshot.data()) : null
          const key = prizes == null ? 'missing' : JSON.stringify(prizes)
          if (key === lastKey) return
          lastKey = key
          onNext(prizes)
        },
        onSnapError,
      ),
    { onData, onError },
  )
}
