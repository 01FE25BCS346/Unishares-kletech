import { useEffect, useState } from 'react';
import AuthPage from '@/AuthPage';
import Dashboard from '@/Dashboard';
import type { User } from '@/types';

const SESSION_KEY = 'unishares-session';

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (user) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  }, [user]);

  return user ? (
    <Dashboard user={user} onLogout={() => setUser(null)} />
  ) : (
    <AuthPage onAuth={setUser} />
  );
}
