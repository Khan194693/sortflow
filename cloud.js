(() => {
  'use strict';
  window.cloud = null;
  const { url, publishableKey } = window.CLOUD_CONFIG || {};
  if (!url || !publishableKey) return;
  if (!/^https:\/\/[a-z0-9.-]+\/?$/i.test(url) || !/^sb_publishable_[\w-]+$/.test(publishableKey)) {
    console.warn('Check the Supabase HTTPS project URL and publishable key.');
    return;
  }
  const base = new URL(url).origin;
  const key = 'sortflow.auth.v1:' + base;
  const auth = '/auth/v1/', rest = '/rest/v1/';
  const fail = (code, message, status) => Object.assign(new Error(message), {code, status});
  const signedOut = () => fail('AUTH', 'Session changed. Please sign in again.');
  async function request(path, body, token, method = body === undefined ? 'GET' : 'POST') {
    const headers = {apikey: publishableKey};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (path.startsWith(rest + 'sortflow_workspaces') && method !== 'GET')
      headers.Prefer = 'return=representation';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const payload = JSON.stringify(body);
    let response, raw;
    try {
      response = await fetch(base + path, {headers, method, body:payload, signal:controller.signal,
        cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer', redirect:'error'});
      raw = await response.text();
    } catch {
      throw fail('OFFLINE', 'Cannot reach the cloud. Check your connection.');
    } finally { clearTimeout(timer); }
    let value;
    try { value = raw ? JSON.parse(raw) : null; } catch {
      throw fail('SERVER', 'Unexpected cloud response.', response.status);
    }
    if (!response.ok) {
      const status = response.status;
      if (value?.code === '23505') throw conflict();
      const message = (path.startsWith(auth) || path==='/functions/v1/pro') && (value?.msg || value?.error_description || value?.message);
      throw fail(status === 401 ? 'AUTH' : value?.error_code || value?.code || 'SERVER',
        message || 'Cloud request failed (' + status + ').', status);
    }
    return value;
  }
  const conflict = () => fail('CONFLICT', 'Another save changed this workspace. Reload before saving.');
  const read = () => {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  };
  let current = read();
  let epoch = 0;
  function check(s) {
    if (!s || s.tag !== current?.tag || s.tag !== read()?.tag) throw signedOut();
  }
  function clear(s) {
    ++epoch;
    current = null;
    if (s && read()?.tag === s.tag) localStorage.removeItem(key);
  }
  function persist(result, tag) {
    const {user, access_token, refresh_token, expires_in, expires_at} = result || {};
    if (!user?.id || !user.email || !access_token || !refresh_token) throw signedOut();
    const session = {tag, user:{id:user.id, email:user.email}, access_token, refresh_token,
      expires:expires_at * 1000 || Date.now() + expires_in * 1000};
    localStorage.setItem(key, JSON.stringify(session));
    current = session;
    return {...session.user};
  }
  const revoke = token => request(auth + 'logout?scope=local', {}, token).catch(() => {});
  function accept(result, ticket) {
    if (ticket !== epoch) {
      if (result?.access_token) void revoke(result.access_token);
      throw signedOut();
    }
    return persist(result, crypto.randomUUID());
  }
  const passwordLogin = (email, password) =>
    request(auth + 'token?grant_type=password', {email:email.trim(), password});
  let pending;
  async function refresh(s) {
    check(s);
    const latest = read();
    if (latest.access_token !== s.access_token) return current = latest;
    try {
      const next = await request(auth + 'token?grant_type=refresh_token', {refresh_token:s.refresh_token});
      check(s);
      if (next.user?.id !== s.user.id) throw signedOut();
      persist(next, s.tag);
      return current;
    } catch (e) {
      if ([400,401,403].includes(e.status) && current?.tag === s.tag && read()?.refresh_token === s.refresh_token) {
        clear(s);
        throw signedOut();
      }
      throw e;
    }
  }
  function renew(s) {
    if (pending?.tag === s.tag) return pending.promise;
    const promise = navigator.locks ? navigator.locks.request(key, () => refresh(s)) : refresh(s);
    pending = {tag:s.tag, promise};
    const done = () => { if (pending?.promise === promise) pending = null; };
    promise.then(done, done);
    return promise;
  }
  async function authorized(action) {
    let s = current;
    check(s);
    if (s.expires <= Date.now() + 60000) s = await renew(s);
    let result;
    try { result = await action(s); }
    catch (e) {
      if (e.status !== 401) throw e;
      s = await renew(s);
      result = await action(s);
    }
    check(s);
    return result;
  }
  const table = rest + 'sortflow_workspaces';
  const owner = s => '?owner_id=eq.' + encodeURIComponent(s.user.id);
  let recoverySession = null;
  window.cloud = Object.freeze({
    pro(body) {return authorized(s => request('/functions/v1/pro',{...body,mode:window.CLOUD_CONFIG.proTest?'sandbox':'live'},s.access_token));},
    async recoveryLink() {
      const hash = new URLSearchParams(location.hash.slice(1));
      if (!hash.has('access_token') && !hash.has('error')) return null;
      history.replaceState(null, '', location.pathname + location.search);
      if (hash.has('error')) throw fail('AUTH', 'This email link expired or is invalid. Request a new one.');
      if (hash.get('type') !== 'recovery') return null;
      const token = hash.get('access_token');
      const user = await request(auth + 'user', undefined, token);
      if (!user?.id || !user.email) throw signedOut();
      recoverySession = {token, email:user.email};
      return user.email;
    },
    hasRecoveryLink() {return !!recoverySession;},
    async resetLink(email,password) {
      const s=recoverySession;
      if (!s || s.email.toLowerCase() !== email.toLowerCase()) throw fail('AUTH','Open the password reset link again.');
      await request(auth + 'user', {password}, s.token, 'PUT');
      recoverySession=null;
      await revoke(s.token);
    },
    async login(email, password) {
      const ticket = ++epoch;
      return accept(await passwordLogin(email, password), ticket);
    },
    async changePassword(oldPassword,newPassword) {
      const s=current;
      check(s);
      if(!oldPassword||newPassword.length<12||newPassword.length>160||oldPassword===newPassword)
        throw Error('Use a different password of 12 to 160 characters.');
      const fresh=await passwordLogin(s.user.email,oldPassword);
      try {
        check(s);
        if(fresh.user?.id!==s.user.id)throw signedOut();
        await request(auth+'user',{password:newPassword},fresh.access_token,'PUT');
        check(s);
        persist(fresh,crypto.randomUUID());
      } catch(e) {void revoke(fresh.access_token);throw e}
      try {
        await request(auth+'logout?scope=others',{},fresh.access_token);
        return true;
      } catch {return false}
    },
    async signup(email, password) {
      const ticket = ++epoch;
      const result = await request(auth + 'signup', {email:email.trim(), password});
      return result?.access_token ? accept(result, ticket) : null;
    },
    async forgot(email) { await request(auth + 'recover', {email:email.trim()}); },
    async reset(email, code, password) {
      const ticket = ++epoch;
      const result = await request(auth + 'verify', {email:email.trim(), token:String(code).trim(), type:'recovery'});
      if (!result?.access_token) throw signedOut();
      try { await request(auth + 'user', {password}, result.access_token, 'PUT'); }
      catch (e) { void revoke(result.access_token); throw e; }
      return accept(result, ticket);
    },
    async resume() {
      if (!current) return null;
      try {
        const user = await authorized(s => request(auth + 'user', undefined, s.access_token));
        if (user?.id !== current?.user.id) throw signedOut();
        return {id:user.id, email:user.email};
      } catch (e) {
        if (e.code === 'OFFLINE' || e.status >= 500) {
          check(current);
          return {...current.user};
        }
        if (e.code === 'AUTH') return null;
        throw e;
      }
    },
    async logout() {
      const old = current;
      clear(old);
      if (old?.access_token) await revoke(old.access_token);
    },
    async remove(password) {
      const s = current;
      check(s);
      const fresh = await passwordLogin(s.user.email, password);
      try {
        check(s);
        if (fresh.user?.id !== s.user.id) throw signedOut();
        const removeAccount=()=>request(rest+'rpc/sortflow_delete_account',{},fresh.access_token);
        try { await removeAccount(); }
        catch(e) {
          // A billing customer row restricts deletion, including on the regular site.
          if(e.code!=='23503')throw e;
          check(s);
          // Retry after each release. Ordinary customers never need sandbox credentials.
          const modes=window.CLOUD_CONFIG.proLive?['live','sandbox']:['sandbox'];
          for(const mode of modes){
            check(s);
            await request('/functions/v1/pro',{action:'release',mode},fresh.access_token);
            check(s);
            try { await removeAccount(); break; }
            catch(err){ if(err.code!=='23503'||mode==='sandbox')throw err; }
          }
        }
        if (current?.tag === s.tag) clear(s);
      } catch (e) { void revoke(fresh.access_token); throw e; }
    },
    async load() {
      const rows = await authorized(s => request(table + owner(s) + '&select=data,version', undefined, s.access_token));
      if (!Array.isArray(rows)) throw fail('SERVER', 'Invalid workspace response.');
      return rows[0] || {data:null, version:0};
    },
    async save(data, version) {
      if (!Number.isSafeInteger(version) || version < 0) throw fail('VERSION', 'Invalid workspace version.');
      const next = version + 1;
      const rows = await authorized(s => version === 0
        ? request(table + '?select=version', {owner_id:s.user.id, data, version:next}, s.access_token)
        : request(table + owner(s) + '&version=eq.' + version + '&select=version',
          {data, version:next}, s.access_token, 'PATCH'));
      if (rows?.[0]?.version !== next) throw conflict();
      return next;
    }
  });
})();
