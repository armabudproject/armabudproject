/* Firebase Auth for the static GitHub Pages client. The web configuration is
 * public by design; the server-side database rules enforce the owner ACL. */
(function (root) {
  'use strict';
  const owner = 'data@armabudproject.com';
  const config = {
    apiKey: 'AIzaSyDGp892mV-uBf9cogKGuwNsY4ysfSSdkd0',
    authDomain: 'armabudproject-d1573.firebaseapp.com',
    databaseURL: 'https://armabudproject-d1573-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'armabudproject-d1573',
    messagingSenderId: '86074541749',
    appId: '1:86074541749:web:e912f10213ffb3cdc1e0fc'
  };
  let auth, sdk, granted = false, user = null, activated = false;
  function isOwner(candidate) {
    return !!candidate && candidate.emailVerified === true &&
      candidate.email === owner &&
      candidate.providerData.some(p => p.providerId === 'google.com');
  }
  function message(text) {
    document.getElementById('auth-message').textContent = text;
  }
  function lock() {
    granted = false;
    document.body.classList.add('auth-locked');
    document.getElementById('auth-sign-in').disabled = !sdk;
    document.querySelector('.app').inert = true;
  }
  async function start(onGranted) {
    lock();
    try {
      const appSdk = await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js');
      sdk = await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js');
      auth = sdk.getAuth(appSdk.initializeApp(config));
      const button = document.getElementById('auth-sign-in');
      button.addEventListener('click', async () => {
        button.disabled = true;
        message('Відкриваємо вхід Google…');
        try {
          const provider = new sdk.GoogleAuthProvider();
          provider.setCustomParameters({prompt: 'select_account', login_hint: owner});
          await sdk.signInWithPopup(auth, provider);
        } catch (err) {
          message('Не вдалося увійти. Спробуйте ще раз у браузері Chrome або Safari.');
        } finally { button.disabled = false; }
      });
      sdk.onAuthStateChanged(auth, async candidate => {
        if (!isOwner(candidate)) {
          user = null;
          lock();
          if (candidate) {
            message('Цей обліковий запис не має доступу. Оберіть робочий Google-акаунт.');
            await sdk.signOut(auth);
          } else if (document.getElementById('auth-message').textContent !== 'Цей обліковий запис не має доступу. Оберіть робочий Google-акаунт.') {
            message('Увійдіть через свій робочий Google-акаунт.');
          }
          return;
        }
        try {
          user = candidate;
          await getVerifiedToken(candidate);
          if (auth.currentUser !== candidate) return;
          granted = true;
          // If this tab was signed out elsewhere and subsequently reauthorized,
          // reload instead of exposing stale in-memory data.
          if (activated) { location.reload(); return; }
          activated = true;
          message('Завантажуємо ваші дані…');
          await onGranted();
          if (granted && auth.currentUser === candidate) {
            document.body.classList.remove('auth-locked');
            document.querySelector('.app').inert = false;
          }
        } catch (_) {
          lock();
          message('Не вдалося підтвердити доступ. Оновіть сторінку та спробуйте ще раз.');
        }
      });
    } catch (_) {
      lock();
      message('Сервіс входу недоступний. Перевірте з’єднання та оновіть сторінку.');
    }
  }
  async function getVerifiedToken(candidate) {
    if (!isOwner(candidate)) throw new Error('Потрібен вхід через робочий Google-акаунт');
    const result = await candidate.getIdTokenResult();
    if (result.claims.email !== owner || result.claims.email_verified !== true ||
        result.signInProvider !== 'google.com') throw new Error('Доступ заборонено');
    return result.token;
  }
  async function token() {
    if (!granted || !user || auth.currentUser !== user) throw new Error('Потрібен вхід');
    return getVerifiedToken(user);
  }
  async function signOut() {
    lock();
    user = null;
    await sdk.signOut(auth);
    location.reload();
  }
  root.ArmabudAuth = Object.freeze({start, token, signOut});
})(window);
