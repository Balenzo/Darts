// Pushinstellingen voor Bal Enzo Darts. Private VAPID-gegevens worden nooit naar de browser gestuurd.
(function () {
  const SUPABASE_URL = 'https://yqrmubeihisuasgnvahn.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_vxx5T3477wTrysXB2P7Srg_AAgsCASD';
  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY);

  function vapidBytes(value) {
    const normalized = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    return Uint8Array.from(atob(padded), ch => ch.charCodeAt(0));
  }

  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  window.renderDartsPushSettings = async function (root) {
    if (!root) return;
    root.innerHTML = `
      <h2>Pushmeldingen op dit toestel</h2>
      <p>Ontvang meldingen voor privéberichten, wedstrijdvoorstellen, nieuwe wedstrijden en belangrijke uitslagen.</p>
      <p data-push-status role="status" aria-live="polite">Pushinstellingen controleren…</p>
      <div class="push-actions">
        <button type="button" class="auth-secondary" data-push-toggle disabled>Pushmeldingen inschakelen</button>
        <button type="button" class="auth-primary" data-push-test disabled>Testmelding sturen</button>
      </div>`;
    const status = root.querySelector('[data-push-status]');
    const toggle = root.querySelector('[data-push-toggle]');
    const test = root.querySelector('[data-push-test]');
    const say = message => { if (status && root.isConnected) status.textContent = message; };
    const setButtons = (enabled, busy=false) => {
      if (!root.isConnected) return;
      toggle.disabled = busy;
      test.disabled = busy || !enabled;
      toggle.textContent = enabled ? 'Pushmeldingen uitschakelen' : 'Pushmeldingen inschakelen';
    };

    if (!client) { say('Pushmeldingen konden niet worden geladen: Supabase is niet beschikbaar.'); return; }
    if (!window.isSecureContext || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      say('Deze browser ondersteunt geen pushmeldingen op deze pagina. Gebruik de beveiligde, geïnstalleerde Bal Enzo Darts-app.');
      return;
    }
    if (isIOS() && !isStandalone()) {
      say('Op iPhone/iPad moet je Bal Enzo Darts eerst via Safari aan het beginscherm toevoegen en daarna via het app-icoon openen. In die geïnstalleerde app kun je meldingen inschakelen.');
      return;
    }

    const publicKey = window.DARTS_VAPID_PUBLIC_KEY || '';
    if (!publicKey) {
      say('De club heeft de publieke VAPID-sleutel nog niet ingesteld.');
      return;
    }

    let registration;
    let subscription;
    let enabled = false;
    try {
      registration = await navigator.serviceWorker.getRegistration('./')
        || await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
      subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const check = await client.rpc('v7_push_registered', {p_endpoint: subscription.endpoint});
        if (check.error) throw check.error;
        enabled = check.data === true;
      }
      if (!root.isConnected) return;
      setButtons(enabled);
      if (Notification.permission === 'denied') {
        say('Meldingen zijn geblokkeerd in de browserinstellingen. Zet meldingen voor Bal Enzo Darts daar eerst weer aan.');
      } else {
        say(enabled ? 'Pushmeldingen staan aan op dit toestel.' : 'Pushmeldingen staan uit op dit toestel.');
      }

      toggle.onclick = async () => {
        setButtons(enabled, true);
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
            if (permission !== 'granted') throw Error('Geen toestemming. Schakel meldingen voor Bal Enzo Darts in via de browserinstellingen.');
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
            say('Pushmeldingen staan aan op dit toestel. Stuur een testmelding om de volledige verbinding te controleren.');
          }
        } catch (error) {
          say(error?.message || 'Pushinstelling kon niet worden opgeslagen.');
        } finally {
          setButtons(enabled);
        }
      };

      test.onclick = async () => {
        setButtons(enabled, true);
        try {
          const result = await client.rpc('v7_push_test');
          if (result.error) throw result.error;
          const queued = Number(result.data?.queued || 0);
          if (!queued) throw Error('Er is geen actieve pushinschrijving op dit toestel gevonden. Schakel meldingen eerst in.');
          say('Testmelding in wachtrij gezet. Ze wordt normaal binnen ongeveer één minuut bezorgd.');
        } catch (error) {
          say(error?.message || 'De testmelding kon niet worden ingepland. Controleer de Supabase pushserver en Cron.');
        } finally {
          setButtons(enabled);
        }
      };
    } catch (error) {
      say('Pushinstellingen konden niet worden geladen: ' + (error?.message || String(error)));
      setButtons(false);
    }
  };
})();
