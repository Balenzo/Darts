// Pushinstellingen voor Bal Enzo Darts. De private VAPID-sleutel blijft uitsluitend op de server.
(function () {
  const SUPABASE_URL = 'https://yqrmubeihisuasgnvahn.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_vxx5T3477wTrysXB2P7Srg_AAgsCASD';
  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY);

  function vapidBytes(value) {
    const normalized = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    return Uint8Array.from(atob(padded), ch => ch.charCodeAt(0));
  }

  window.renderDartsPushSettings = async function (root) {
    if (!root) return;
    root.innerHTML = '<h2>Pushmeldingen</h2><p data-push-status role="status">Pushinstellingen controleren…</p><button type="button" class="auth-secondary" data-push-toggle disabled>Pushmeldingen inschakelen</button>';
    const status = root.querySelector('[data-push-status]');
    const toggle = root.querySelector('[data-push-toggle]');
    const say = message => { if (status && root.isConnected) status.textContent = message; };

    if (!client) { say('Pushmeldingen konden niet worden geladen: Supabase is niet beschikbaar.'); return; }
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      say('Deze browser ondersteunt geen pushmeldingen. Open de geïnstalleerde webapp op je beginscherm.');
      return;
    }

    const publicKey = window.DARTS_VAPID_PUBLIC_KEY || '';
    if (!publicKey) {
      say('Pushmeldingen zijn nog niet geconfigureerd door de club. De pushserver en publieke VAPID-sleutel moeten eerst worden ingesteld.');
      toggle.textContent = 'Pushmeldingen inschakelen';
      toggle.disabled = true;
      return;
    }

    try {
      const registration = await navigator.serviceWorker.getRegistration('./')
        || await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      let enabled = false;
      if (subscription) {
        const check = await client.rpc('v7_push_registered', {p_endpoint: subscription.endpoint});
        if (check.error) throw check.error;
        enabled = check.data === true;
      }
      if (!root.isConnected) return;
      toggle.disabled = false;
      toggle.textContent = enabled ? 'Pushmeldingen uitschakelen' : 'Pushmeldingen inschakelen';
      say(enabled ? 'Pushmeldingen staan aan op dit toestel.' : 'Pushmeldingen staan uit op dit toestel.');
      toggle.onclick = async () => {
        toggle.disabled = true;
        try {
          if (enabled && subscription) {
            const removed = await client.rpc('v7_push_remove', {p_endpoint: subscription.endpoint});
            if (removed.error) throw removed.error;
            await subscription.unsubscribe();
            subscription = null;
            enabled = false;
            say('Pushmeldingen zijn uitgeschakeld op dit toestel.');
          } else {
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') throw Error('Geef Bal Enzo Darts toestemming voor meldingen in de browserinstellingen.');
            if (!subscription) {
              subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: vapidBytes(publicKey)
              });
            }
            const keys = subscription.toJSON().keys || {};
            const saved = await client.rpc('v7_push_save', {
              p_endpoint: subscription.endpoint,
              p_p256dh: keys.p256dh,
              p_auth: keys.auth
            });
            if (saved.error) throw saved.error;
            enabled = true;
            say('Pushmeldingen staan aan op dit toestel.');
          }
          toggle.textContent = enabled ? 'Pushmeldingen uitschakelen' : 'Pushmeldingen inschakelen';
        } catch (error) {
          say(error?.message || 'Pushinstelling kon niet worden opgeslagen.');
        } finally {
          toggle.disabled = false;
        }
      };
    } catch (error) {
      say('Pushinstellingen konden niet worden geladen: ' + (error?.message || String(error)));
    }
  };
})();
