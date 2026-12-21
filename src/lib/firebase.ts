import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getDatabase, onValue, push, ref, remove, set, update } from 'firebase/database';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

// Config yang sama dengan project PGPBL kamu. Ganti kalau mau pakai Firebase project lain.
const firebaseConfig = {
  apiKey: 'AIzaSyCXWYgPe7gljb4j85x6jVAntpBE71dt_h0',
  authDomain: 'pgpbl-2026-d0b3c.firebaseapp.com',
  databaseURL: 'https://pgpbl-2026-d0b3c-default-rtdb.firebaseio.com',
  projectId: 'pgpbl-2026-d0b3c',
  storageBucket: 'pgpbl-2026-d0b3c.firebasestorage.app',
  messagingSenderId: '616218951851',
  appId: '1:616218951851:web:337e7e418a12e003d7f7ee',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getDatabase(app);

function makeAuth() {
  if (Platform.OS === 'web') return FirebaseAuth.getAuth(app);
  try {
    // login tersimpan di perangkat (AsyncStorage) → tidak perlu login ulang tiap buka app
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const persistence = (FirebaseAuth as any).getReactNativePersistence(AsyncStorage);
    return FirebaseAuth.initializeAuth(app, { persistence });
  } catch {
    return FirebaseAuth.getAuth(app); // sudah diinisialisasi (fast refresh)
  }
}
export const auth = makeAuth();

let activeUid = '_';
/** dipanggil AuthProvider setiap status login berubah */
export const setActiveUid = (uid: string | null) => {
  activeUid = uid ?? '_';
};
export const userRoot = (uid: string) => `skygrid/users/${uid}`;

/**
 * Struktur database (mudah dijelaskan):
 * skygrid/users/<uid>/profile   → nama, email, waktu daftar
 * skygrid/users/<uid>/settings  → pilot 1, pilot 2, drone aktif
 * skygrid/users/<uid>/missions  → rencana terbang
 * skygrid/users/<uid>/flights   → log pre-flight & post-flight (+ tanda tangan)
 */
export const PATH = {
  get missions() { return `${userRoot(activeUid)}/missions`; },
  get flights() { return `${userRoot(activeUid)}/flights`; },
  get settings() { return `${userRoot(activeUid)}/settings`; },
  get profile() { return `${userRoot(activeUid)}/profile`; },
};

// Realtime DB menolak nilai `undefined` → bersihkan dulu
const clean = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export async function saveRecord(path: string, data: object, id?: string | null) {
  const r = id ? ref(db, `${path}/${id}`) : push(ref(db, path));
  await set(r, clean(data));
  return r.key as string;
}

export function patchRecord(path: string, id: string, data: object) {
  return update(ref(db, `${path}/${id}`), clean(data));
}

export function patchNode(path: string, data: object) {
  return update(ref(db, path), clean(data));
}

export function deleteRecord(path: string, id: string) {
  return remove(ref(db, `${path}/${id}`));
}

export type WithId<T> = T & { id: string };

/** Subscribe realtime ke satu koleksi, urut terbaru dulu. */
export function useCollection<T extends { createdAt?: number }>(path: string) {
  const [items, setItems] = useState<WithId<T>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onValue(
      ref(db, path),
      (snap) => {
        const val = snap.val() as Record<string, T> | null;
        const list = val ? Object.keys(val).map((k) => ({ ...val[k], id: k })) : [];
        list.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
        setItems(list);
        setLoading(false);
      },
      () => setLoading(false),
    );
    return () => unsub();
  }, [path]);

  return { items, loading };
}
