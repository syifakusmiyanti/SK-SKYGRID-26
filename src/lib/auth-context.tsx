import { ref, update } from 'firebase/database';
import {
  createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword,
  signOut, updateProfile, type User,
} from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { auth, db, setActiveUid, userRoot } from '@/lib/firebase';

interface AuthCtx {
  user: User | null;
  displayName: string;
  initializing: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth harus di dalam <AuthProvider>');
  return v;
}

/** Pesan error Firebase Auth → Bahasa Indonesia */
export function authMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-email': return 'Format email tidak valid.';
    case 'auth/missing-email': return 'Email wajib diisi.';
    case 'auth/missing-password': return 'Password wajib diisi.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'Email atau password salah.';
    case 'auth/email-already-in-use': return 'Email ini sudah terdaftar. Silakan masuk.';
    case 'auth/weak-password': return 'Password terlalu lemah (minimal 6 karakter).';
    case 'auth/too-many-requests': return 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.';
    case 'auth/network-request-failed': return 'Tidak ada koneksi internet.';
    case 'auth/user-disabled': return 'Akun ini dinonaktifkan.';
    case 'auth/operation-not-allowed': return 'Login Email/Password belum diaktifkan di Firebase Console.';
    default: return 'Terjadi kesalahan. Coba lagi.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [, setRev] = useState(0); // paksa render ulang setelah updateProfile

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setActiveUid(u?.uid ?? null); // harus sebelum children dirender
      setUser(u);
      setInitializing(false);
      if (u) {
        // profil akun (merge) — rapi & mudah dijelaskan saat presentasi
        update(ref(db, `${userRoot(u.uid)}/profile`), {
          name: u.displayName ?? '', email: u.email ?? '', lastLogin: Date.now(),
        }).catch(() => {});
      }
    });
    return () => unsub();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    // nama pendaftar jadi Pilot 1 (PIC) default
    await update(ref(db, `${userRoot(cred.user.uid)}/settings`), { pilot: name.trim() }).catch(() => {});
    await update(ref(db, `${userRoot(cred.user.uid)}/profile`), {
      name: name.trim(), email: email.trim(), createdAt: Date.now(),
    }).catch(() => {});
    setRev((r) => r + 1);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      user, displayName: user?.displayName ?? '', initializing, login, register, logout, resetPassword,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, user?.displayName, initializing, login, register, logout, resetPassword],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
