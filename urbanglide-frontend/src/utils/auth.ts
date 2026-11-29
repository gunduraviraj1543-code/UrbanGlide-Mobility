// ============================================================
// Token storage helpers — uses sessionStorage (not localStorage)
// ============================================================

const TOKEN_KEY = 'ug_token';
const USER_KEY = 'ug_user';

export const saveToken = (token: string): void => {
  sessionStorage.setItem(TOKEN_KEY, token);
};

export const getToken = (): string | null => {
  return sessionStorage.getItem(TOKEN_KEY);
};

export const removeToken = (): void => {
  sessionStorage.removeItem(TOKEN_KEY);
};

export const saveUser = (user: object): void => {
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const getUser = <T>(): T | null => {
  const data = sessionStorage.getItem(USER_KEY);
  if (!data) return null;
  try {
    return JSON.parse(data) as T;
  } catch {
    return null;
  }
};

export const removeUser = (): void => {
  sessionStorage.removeItem(USER_KEY);
};

export const clearSession = (): void => {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
};
