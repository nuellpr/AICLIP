export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  role: string;
  emailVerifiedAt?: string | null;
}

export const getStoredUser = (): AuthUser | null => {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('clipforge_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (_e) {
    return null;
  }
};

export const setAuthSession = (_token: string, user: AuthUser) => {
  if (typeof window === 'undefined') return;
  // Token disimpan di cookie HttpOnly; localStorage hanya untuk cache user.
  localStorage.removeItem('clipforge_token');
  localStorage.setItem('clipforge_user', JSON.stringify(user));
};

export const clearAuthSession = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('clipforge_token');
  localStorage.removeItem('clipforge_user');
};

export const isAuthenticated = (): boolean => {
  return !!getStoredUser();
};
