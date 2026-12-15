/* 테스트 서버 (Firebase 무료 요금제 Spark)
   - js/config.js 의 firebase 설정이 있을 때만 켜져요. 없으면 앱은 지금처럼 이 휴대폰 안에서만 동작해요.
   - 로그인: 구글 계정 또는 '테스트 계정'(익명, 이 휴대폰에서만 유지)
   - 저장하는 것: 프로필(이름·상태 메시지·작은 프로필 사진), 친구 등록, 공개한 기억(줄인 사진 1장), 대화
   - 무료 요금제에서는 사진 저장소(Storage)를 쓸 수 없어, 공개한 사진은 줄여서(긴 변 960) 데이터베이스에 함께 넣어요.
   - 보안 규칙은 firestore.rules 파일에 있어요 (Firebase 콘솔에 붙여 넣기). */
window.Cloud = (() => {
  const V = '10.12.2', B = `https://www.gstatic.com/firebasejs/${V}/`;
  const cfg = () => (window.APP_CONFIG && window.APP_CONFIG.firebase) || null;
  let F = null, app = null, auth = null, db = null, booting = null;
  const subs = new Set();
  const state = { on: !!cfg(), ready: false, user: null, me: null, following: [], followers: 0, followerList: [], chats: [], unread: 0, error: '' };
  const emit = () => subs.forEach(fn => { try { fn(state); } catch (e) { console.warn(e); } });
  let unsubFollow = null, unsubChats = null, unsubFers = null;

  /* Firebase 모듈은 필요할 때 한 번만 불러와요 (설정이 없으면 아예 안 불러옴) */
  async function boot() {
    if (!cfg()) return false;
    if (booting) return booting;
    booting = (async () => {
      try {
        const [a, au, fs] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js')]);
        F = { ...a, ...au, ...fs };
        app = F.initializeApp(cfg());
        auth = F.getAuth(app); auth.languageCode = 'ko';
        db = F.getFirestore(app);
        try { await F.getRedirectResult(auth); } catch (e) { /* 리다이렉트 로그인이 아니었으면 무시 */ }
        F.onAuthStateChanged(auth, async u => {
          /* 예전 '테스트 계정'(익명)은 더 쓰지 않아요: 남아 있으면 로그아웃 → 구글 로그인 화면 */
          if (u && u.isAnonymous) { try { await F.signOut(auth); } catch (e) {} return; }
          state.user = u ? { uid: u.uid, anon: u.isAnonymous, email: u.email || '', name: u.displayName || '' } : null;
          state.me = null; state.following = []; state.followers = 0; state.followerList = []; state.chats = []; state.unread = 0;
          if (unsubFollow) { unsubFollow(); unsubFollow = null; }
          if (unsubChats) { unsubChats(); unsubChats = null; }
          if (unsubFers) { unsubFers(); unsubFers = null; }
          if (u) {
            try { state.me = await ensureMe(u); } catch (e) { state.error = errText(e); }
            listenMine(u.uid);
          }
          state.ready = true; emit();
        });
        return true;
      } catch (e) { state.error = errText(e); state.ready = true; emit(); return false; }
    })();
    return booting;
  }

  const errText = e => {
    const c = (e && e.code) || '';
    if (c.includes('api-key-not-valid') || c.includes('invalid-api-key')) return 'js/config.js 의 Firebase 설정 값이 맞지 않아요';
    if (c.includes('permission-denied')) return '권한이 없어요 (콘솔의 보안 규칙을 확인해 주세요)';
    if (c.includes('unauthorized-domain')) return '이 주소가 로그인 허용 도메인에 없어요 (콘솔 → Authentication → 설정 → 승인된 도메인)';
    if (c.includes('operation-not-allowed') || c.includes('admin-restricted-operation')) return '콘솔에서 이 로그인 방법이 꺼져 있어요 (Authentication → 로그인 방법)';
    if (c.includes('popup-closed') || c.includes('cancelled-popup')) return '로그인 창을 닫았어요';
    if (c.includes('network')) return '인터넷 연결을 확인해 주세요';
    if (c.includes('unavailable')) return '서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요';
    return (e && e.message) || String(e);
  };

  /* 내 프로필 문서: 처음 로그인하면 이 휴대폰의 프로필로 만들어요 */
  const codeOf = uid => uid.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase();
  async function ensureMe(u) {
    const ref = F.doc(db, 'users', u.uid), snap = await F.getDoc(ref);
    if (snap.exists()) return { uid: u.uid, ...snap.data() };
    const local = (window.Settings && Settings.get().profile) || {};
    const name = local.name || u.displayName || '은하수 사용자';
    const me = { name, nameLower: name.toLowerCase(), status: local.status || '', avatar: local.avatar || '', visible: local.visible !== false, code: codeOf(u.uid), createdAt: Date.now(), updatedAt: Date.now() };
    await F.setDoc(ref, me);
    return { uid: u.uid, ...me };
  }

  /* 내가 등록한 친구 목록·내 대화방은 바뀌면 바로 반영 */
  function listenMine(uid) {
    unsubFollow = F.onSnapshot(F.collection(db, 'users', uid, 'following'), qs => {
      state.following = qs.docs.map(d => ({ uid: d.id, ...d.data() })).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko'));
      emit();
    }, e => { state.error = errText(e); emit(); });
    unsubChats = F.onSnapshot(F.query(F.collection(db, 'chats'), F.where('members', 'array-contains', uid)), qs => {
      state.chats = qs.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => ((b.last && b.last.at) || 0) - ((a.last && a.last.at) || 0));
      state.unread = state.chats.filter(c => c.last && c.last.from !== uid && (c.last.at || 0) > ((c.read && c.read[uid]) || 0)).length;
      emit();
    }, e => { state.error = errText(e); emit(); });
    /* 나를 등록한 사람 수도 바로 반영 (테스트 규모라 목록을 그대로 지켜봐요) */
    unsubFers = F.onSnapshot(F.collection(db, 'users', uid, 'followers'), qs => {
      state.followers = qs.size;
      state.followerList = qs.docs.map(d => ({ uid: d.id, ...d.data() })).sort((a, b) => (b.at || 0) - (a.at || 0));
      emit();
    }, () => {});
  }
  const countFollowers = async uid => (await F.getCountFromServer(F.collection(db, 'users', uid, 'followers'))).data().count;
  const countFollowing = async uid => (await F.getCountFromServer(F.collection(db, 'users', uid, 'following'))).data().count;
  const need = () => { if (!state.user) throw new Error('로그인이 필요해요'); };

  return {
    state, on: fn => { subs.add(fn); return () => subs.delete(fn); },
    configured: () => !!cfg(),
    boot,
    errText,

    /* ── 로그인 ── */
    async signInGoogle() {
      await boot();
      const p = new F.GoogleAuthProvider();
      try { await F.signInWithPopup(auth, p); }
      catch (e) {
        if ((e.code || '').includes('popup-blocked')) return F.signInWithRedirect(auth, p);
        throw e;
      }
    },
    async signInGuest() { await boot(); await F.signInAnonymously(auth); },
    async signOut() { await boot(); await F.signOut(auth); },

    /* ── 프로필 ── */
    async saveProfile(pf) {
      need();
      const patch = { name: pf.name || '은하수 사용자', nameLower: (pf.name || '').toLowerCase(), status: pf.status || '', avatar: pf.avatar || '', visible: pf.visible !== false, updatedAt: Date.now() };
      await F.setDoc(F.doc(db, 'users', state.user.uid), patch, { merge: true });
      /* 보이기 설정이 바뀌면 내가 공개한 기억에도 반영 (친구 화면에서 숨김/보임) */
      if (state.me && state.me.visible !== patch.visible) {
        const qs = await F.getDocs(F.query(F.collection(db, 'memories'), F.where('uid', '==', state.user.uid)));
        const b = F.writeBatch(db); qs.docs.forEach(d => b.update(d.ref, { visible: patch.visible })); await b.commit();
      }
      state.me = { ...(state.me || {}), ...patch }; emit();
    },
    async getUser(uid) {
      await boot(); need();
      const snap = await F.getDoc(F.doc(db, 'users', uid));
      if (!snap.exists()) return null;
      const [following, followers] = await Promise.all([countFollowing(uid).catch(() => 0), countFollowers(uid).catch(() => 0)]);
      return { uid, ...snap.data(), following, followers };
    },
    /* 이름(앞부분) 또는 친구 코드로 찾기 */
    async findUsers(q) {
      need();
      q = q.trim(); if (!q) return [];
      const col = F.collection(db, 'users'), out = new Map();
      const code = q.replace(/\s/g, '').toUpperCase();
      if (/^[A-Z0-9]{6}$/.test(code)) (await F.getDocs(F.query(col, F.where('code', '==', code), F.limit(5)))).docs.forEach(d => out.set(d.id, { uid: d.id, ...d.data() }));
      const lo = q.toLowerCase();
      (await F.getDocs(F.query(col, F.where('nameLower', '>=', lo), F.where('nameLower', '<=', lo + ''), F.limit(20)))).docs.forEach(d => out.set(d.id, { uid: d.id, ...d.data() }));
      out.delete(state.user.uid);
      return [...out.values()];
    },

    /* ── 친구 등록 (팔로우) ── */
    isFollowing: uid => state.following.some(f => f.uid === uid),
    /* tok: 초대 링크의 표. 초대한 사람의 앱이 이 표를 알아보고 자동으로 나도 등록해요 */
    async follow(u, tok) {
      need();
      const me = state.user.uid, b = F.writeBatch(db);
      b.set(F.doc(db, 'users', me, 'following', u.uid), { name: u.name || '', at: Date.now() });
      b.set(F.doc(db, 'users', u.uid, 'followers', me), { name: (state.me && state.me.name) || '', at: Date.now(), ...(tok ? { t: tok } : {}) });
      await b.commit();
    },
    async unfollow(uid) {
      need();
      const me = state.user.uid, b = F.writeBatch(db);
      b.delete(F.doc(db, 'users', me, 'following', uid));
      b.delete(F.doc(db, 'users', uid, 'followers', me));
      await b.commit();
    },
    async myCounts() { need(); const u = state.user.uid; const [a, b] = await Promise.all([countFollowing(u), countFollowers(u)]); state.followers = b; return { following: a, followers: b }; },

    /* ── 공개한 기억 ── */
    memId: pid => state.user.uid + '_' + pid,
    /* to: 이 기억을 볼 수 있는 친구 번호들. 고른 사람만 봐요 (서버 규칙도 확인해요) */
    async publish(m, to) {
      need();
      const d = { ...m, to: [...new Set(to || [])], uid: state.user.uid, visible: !state.me || state.me.visible !== false, createdAt: Date.now() };
      await F.setDoc(F.doc(db, 'memories', state.user.uid + '_' + m.pid), d);
    },
    async setMemTo(pid, to) { need(); await F.updateDoc(F.doc(db, 'memories', state.user.uid + '_' + pid), { to: [...new Set(to)] }); },
    async unpublish(pid) { need(); await F.deleteDoc(F.doc(db, 'memories', state.user.uid + '_' + pid)); },
    async memories(uid) {
      await boot(); need();
      const col = F.collection(db, 'memories');
      const q = uid === state.user.uid ? F.query(col, F.where('uid', '==', uid))
        : F.query(col, F.where('uid', '==', uid), F.where('visible', '==', true), F.where('to', 'array-contains', state.user.uid));
      return (await F.getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.takenAt || b.createdAt || 0) - (a.takenAt || a.createdAt || 0));
    },

    /* ── 대화 (1:1) ── */
    chatId: other => [state.user.uid, other].sort().join('_'),
    async openChat(other) {
      need();
      const id = [state.user.uid, other.uid].sort().join('_'), ref = F.doc(db, 'chats', id);
      const snap = await F.getDoc(ref);
      if (!snap.exists()) await F.setDoc(ref, { members: [state.user.uid, other.uid].sort(), names: { [state.user.uid]: (state.me && state.me.name) || '', [other.uid]: other.name || '' }, read: {}, last: null, updatedAt: Date.now() });
      return id;
    },
    listen(chatId, cb) {
      const q = F.query(F.collection(db, 'chats', chatId, 'messages'), F.orderBy('at', 'asc'), F.limitToLast(200));
      return F.onSnapshot(q, qs => cb(qs.docs.map(d => ({ id: d.id, ...d.data() }))), e => cb(null, errText(e)));
    },
    async send(chatId, text) {
      need();
      const at = Date.now(), me = state.user.uid;
      await F.addDoc(F.collection(db, 'chats', chatId, 'messages'), { from: me, text, at });
      await F.updateDoc(F.doc(db, 'chats', chatId), { last: { text: text.slice(0, 80), from: me, at }, ['read.' + me]: at, updatedAt: at });
    },
    async markRead(chatId) {
      if (!state.user) return;
      const c = state.chats.find(x => x.id === chatId);
      if (!c || !c.last || ((c.read && c.read[state.user.uid]) || 0) >= c.last.at) return;
      await F.updateDoc(F.doc(db, 'chats', chatId), { ['read.' + state.user.uid]: Date.now() }).catch(() => {});
    }
  };
})();
