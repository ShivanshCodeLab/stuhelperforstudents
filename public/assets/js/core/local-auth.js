// Sign-in against the local server (server.mjs).
async function call(path, body) {
  const res = await fetch(
    path,
    body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined,
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status, data });
  return data;
}
export const login = (id, password) => call('/api/login', { id, password });
export const signup = (email, password, profile) => call('/api/signup', { ...profile, email, password });
export const logout = () => call('/api/logout', {});
export const getUser = async () => {
  try {
    return (await call('/api/me')).user;
  } catch (e) {
    if (e.status === 401) return null;
    throw e;
  }
};
export const refreshSession = async () => {};
export const updateUser = async () => {};
