/* Firebase와 주고받는 부분. 설정값은 firebase-config.js에 있습니다. */
(() => {
  const SDK = 'https://www.gstatic.com/firebasejs/12.0.0/';
  const cfg = window.KOZIX_FIREBASE || {};

  function fireStore() {
    let A, F, AP, auth, db, odb;
    const ms = t => t && t.toMillis ? t.toMillis() : Date.now();
    const row = d => { const x = d.data(); return { ...x, id: d.id, createdAt: ms(x.createdAt), updatedAt: ms(x.updatedAt) }; };
    const list = async q => (await F.getDocs(q)).docs.map(row);
    const col = n => F.collection(db, n);

    /* 로그인한 Google 계정이 누구인지 확인한다.
       role: 'dev' 가입한 개발자 / 'join' 초대받았고 아직 가입 전 / null 초대받지 않음
       화면을 고르는 용도일 뿐이고, 실제로 막는 일은 firestore.rules가 한다. */
    let tell = () => {};
    async function identify(u) {
      const email = (u.email || '').toLowerCase(), base = { uid: u.uid, email, name: u.displayName || email.split('@')[0] };
      const dev = await F.getDoc(F.doc(db, 'developers', email));
      if (dev.exists()) return { ...base, name: dev.data().name, role: 'dev' };
      const inv = await F.getDoc(F.doc(db, 'invites', email));
      if (inv.exists()) return { ...base, role: 'join', invitedBy: inv.data().byName };
      // 규칙에 적힌 첫 개발자만 이 문서를 읽을 수 있다
      try { await F.getDoc(F.doc(db, 'starter', 'check')); return { ...base, role: 'join', invitedBy: '' }; }
      catch (e) { if (e.code === 'permission-denied') return { ...base, role: null }; throw e; }
    }
    return {
      async start(onUser) {
        tell = onUser;
        const [app, a, f] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`${SDK}firebase-${n}.js`)));
        A = a; F = f; AP = app;
        const inst = app.initializeApp(cfg);
        if (cfg.measurementId) import(`${SDK}firebase-analytics.js`).then(m => m.getAnalytics(inst)).catch(() => {});
        auth = A.getAuth(inst); db = F.getFirestore(inst);
        if (cfg.emulator) { // 개발용 에뮬레이터
          A.connectAuthEmulator(auth, `http://127.0.0.1:${cfg.emulator.auth}`, { disableWarnings: true });
          F.connectFirestoreEmulator(db, '127.0.0.1', cfg.emulator.firestore);
        }
        await new Promise(done => A.onAuthStateChanged(auth, async u => {
          try { onUser(u && u.emailVerified ? await identify(u) : null); } catch (e) { console.error(e); onUser(null, e); }
          done();
        }));
      },
      async login() { const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); await A.signInWithPopup(auth, p); },
      async emailLogin(email, pw, isNew) {
        const { user } = await (isNew ? A.createUserWithEmailAndPassword : A.signInWithEmailAndPassword)(auth, email, pw);
        if (user.emailVerified) return true;
        await A.sendEmailVerification(user); await A.signOut(auth); return false;
      },
      resetPw: email => A.sendPasswordResetEmail(auth, email),
      // 이전 프로젝트에서 누구나 볼 수 있는 자료(공개 게임, 화면 사진, 소식)만 복사. 이미 있는 것은 건너뜀
      async importOld() {
        odb ||= F.getFirestore(AP.initializeApp(window.KOZIX_OLD, 'old'));
        const read = async q => (await F.getDocs(q)).docs, n = [0, 0], ownerUid = auth.currentUser.uid;
        for (const d of await read(F.query(F.collection(odb, 'games'), F.where('status', '==', 'public')))) {
          const ref = F.doc(db, 'games', d.id); if ((await F.getDoc(ref)).exists()) continue;
          const s = await F.getDoc(F.doc(odb, 'shots', d.id)), b = F.writeBatch(db);
          b.set(ref, { ...d.data(), ownerUid }); if (s.exists()) b.set(F.doc(db, 'shots', d.id), s.data());
          await b.commit(); n[0]++;
        }
        for (const d of await read(F.collection(odb, 'news'))) {
          const ref = F.doc(db, 'news', d.id); if ((await F.getDoc(ref)).exists()) continue;
          await F.setDoc(ref, { ...d.data(), ownerUid }); n[1]++;
        }
        return n;
      },
      async logout() { await A.signOut(auth); },
      // 가입: 내 개발자 카드를 만들면서 초대장을 함께 지운다(한 번만 쓸 수 있음)
      async join(name) {
        const me = await identify(auth.currentUser);
        if (me.role === 'join') {
          const b = F.writeBatch(db);
          b.set(F.doc(db, 'developers', me.email), { name, invitedBy: me.invitedBy, joinedAt: F.serverTimestamp() });
          if (me.invitedBy) b.delete(F.doc(db, 'invites', me.email));
          await b.commit();
        }
        tell(await identify(auth.currentUser));
      },
      games: all => list(all ? col('games') : F.query(col('games'), F.where('status', '==', 'public'))),
      // 플레이 화면은 무거워서 shots/{게임 id}에 따로 두고 게임 페이지를 열 때만 읽는다
      shots: async id => (await F.getDoc(F.doc(db, 'shots', id))).data()?.list || [],
      async saveGame(id, d, pics) {
        const t = F.serverTimestamp(), b = F.writeBatch(db), ref = id ? F.doc(db, 'games', id) : F.doc(col('games'));
        id ? b.update(ref, { ...d, updatedAt: t }) : b.set(ref, { ...d, createdAt: t, updatedAt: t });
        if (pics) b.set(F.doc(db, 'shots', ref.id), { list: pics });
        await b.commit();
        return ref.id;
      },
      async deleteGame(id) { const b = F.writeBatch(db); b.delete(F.doc(db, 'shots', id)); b.delete(F.doc(db, 'games', id)); await b.commit(); },
      news: () => list(F.query(col('news'), F.orderBy('createdAt', 'desc'), F.limit(40))),
      addNews: async d => (await F.addDoc(col('news'), { ...d, createdAt: F.serverTimestamp() })).id,
      deleteNews: id => F.deleteDoc(F.doc(db, 'news', id)),
      async team() {
        const all = async n => (await F.getDocs(col(n))).docs.map(d => ({ email: d.id, ...d.data() }));
        const [devs, invites] = await Promise.all([all('developers'), all('invites')]);
        return { devs, invites };
      },
      invite: (email, byName) => F.setDoc(F.doc(db, 'invites', email), { byName, byUid: auth.currentUser.uid, createdAt: F.serverTimestamp() }),
      addDev: (email, name, by) => F.setDoc(F.doc(db, 'developers', email), { name, invitedBy: by, joinedAt: F.serverTimestamp() }),
      renameDev: (email, name) => F.updateDoc(F.doc(db, 'developers', email), { name }),
      removeDev: async email => { const b = F.writeBatch(db); b.delete(F.doc(db, 'developers', email)); b.delete(F.doc(db, 'invites', email)); await b.commit(); },
      uninvite: email => F.deleteDoc(F.doc(db, 'invites', email)),
    };
  }

  window.store = cfg.apiKey && cfg.projectId ? fireStore() : null; // 설정값이 비어 있으면 app.js가 안내를 띄운다
})();
