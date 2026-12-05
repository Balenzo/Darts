'use strict';

async function disableDartsPush() {
  const registration = await navigator.serviceWorker?.getRegistration('./');
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return;
  try {
    await dartsRpc('v7_push_remove',{p_endpoint:subscription.endpoint});
  } finally {
    await subscription.unsubscribe();
  }
}

async function renderPushSettings(root) {
  root.innerHTML = '<h2>Pushmeldingen</h2><p data-message role="status"></p>';
  const message = root.querySelector('[data-message]');
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    message.textContent = 'Open de geïnstalleerde webapp op je beginscherm om pushmeldingen te gebruiken.';
    return;
  }
  if (!dartsVapidPublicKey) {
    message.textContent = 'Pushmeldingen zijn nog niet geconfigureerd door de club.';
    return;
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration('./')
      || await navigator.serviceWorker.register('./sw.js');
    const active = await navigator.serviceWorker.ready;
    if (active.scope !== registration.scope || !root.isConnected) return;
    let subscription = await registration.pushManager.getSubscription();
    const enabled = subscription && await dartsRpc('v7_push_registered',{p_endpoint:subscription.endpoint});
    root.insertAdjacentHTML('beforeend',`<button class="auth-secondary" data-push>${enabled ? 'Meldingen uitschakelen' : 'Meldingen inschakelen'}</button>`);
    bindDartsAction(root,'[data-push]',async () => {
      if (enabled) {
        await disableDartsPush();
      } else {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') throw Error('Geef meldingen toestemming in de browserinstellingen.');
        if (!subscription) {
          const key = dartsVapidPublicKey.replace(/-/g,'+').replace(/_/g,'/');
          const bytes = Uint8Array.from(atob(key.padEnd(Math.ceil(key.length/4)*4,'=')),char => char.charCodeAt(0));
          subscription = await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
        }
        const data = subscription.toJSON();
        await dartsRpc('v7_push_save',{p_endpoint:subscription.endpoint,p_p256dh:data.keys.p256dh,p_auth:data.keys.auth});
      }
      await renderPushSettings(root);
    });
  } catch (error) {
    message.textContent = error.message;
  }
}
