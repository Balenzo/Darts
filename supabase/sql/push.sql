BEGIN;

CREATE TABLE IF NOT EXISTS public.darts_push_subscriptions (
  endpoint text PRIMARY KEY,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  p256dh text NOT NULL,
  auth_secret text NOT NULL
);
CREATE TABLE IF NOT EXISTS public.darts_push_outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  endpoint text NOT NULL REFERENCES public.darts_push_subscriptions(endpoint) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  route text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  lease_id uuid,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed'))
);
CREATE INDEX IF NOT EXISTS darts_push_subscriptions_profile ON public.darts_push_subscriptions(profile_id);
CREATE INDEX IF NOT EXISTS darts_push_outbox_queue ON public.darts_push_outbox(next_attempt_at,id) WHERE status='queued';
ALTER TABLE public.darts_push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.darts_push_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.darts_push_subscriptions, public.darts_push_outbox FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.v7_push_save(p_endpoint text, p_p256dh text, p_auth text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Log eerst in.'; END IF;
  IF p_endpoint IS NULL OR length(p_endpoint)>2048 OR
     p_endpoint !~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/[A-Za-z0-9._~:/?&=+%-]+$' OR
     p_p256dh IS NULL OR p_p256dh !~ '^[A-Za-z0-9_-]{87}$' OR p_auth IS NULL OR p_auth !~ '^[A-Za-z0-9_-]{22}$' THEN
    RAISE EXCEPTION 'Deze browserabonnementgegevens zijn ongeldig.';
  END IF;
  DELETE FROM public.darts_push_subscriptions WHERE endpoint=p_endpoint AND profile_id<>auth.uid();
  INSERT INTO public.darts_push_subscriptions(endpoint,profile_id,p256dh,auth_secret)
  VALUES (p_endpoint,auth.uid(),p_p256dh,p_auth)
  ON CONFLICT (endpoint) DO UPDATE SET p256dh=excluded.p256dh,auth_secret=excluded.auth_secret
  WHERE darts_push_subscriptions.profile_id=excluded.profile_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.v7_push_remove(p_endpoint text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM public.darts_push_subscriptions WHERE endpoint=p_endpoint AND profile_id=auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.v7_push_registered(p_endpoint text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.darts_push_subscriptions WHERE endpoint=p_endpoint AND profile_id=auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.v7_queue_push(p_players uuid[], p_title text, p_body text, p_route text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.darts_push_outbox(endpoint,title,body,route)
  SELECT DISTINCT subscription.endpoint,p_title,p_body,p_route
  FROM public.darts_push_subscriptions subscription
  WHERE subscription.profile_id IN (
    SELECT player.profile_id FROM public.club_players player
    WHERE player.active AND player.profile_id IS NOT NULL AND player.id=ANY(p_players)
    UNION
    SELECT player.profile_id FROM public.league_players player
    WHERE player.active AND player.profile_id IS NOT NULL AND player.id=ANY(p_players)
    UNION
    SELECT account.id FROM public.profiles account WHERE account.id=ANY(p_players)
  );
$$;

CREATE OR REPLACE FUNCTION public.v7_challenge_push()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP='INSERT' AND NEW.status='pending' THEN
    PERFORM public.v7_queue_push(ARRAY[NEW.opponent_id],'Nieuwe challenge','Iemand heeft je uitgedaagd. Open de app om te antwoorden.','#challenge');
  ELSIF TG_OP='UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    CASE NEW.status
      WHEN 'accepted' THEN
        PERFORM public.v7_queue_push(ARRAY[NEW.challenger_id],'Challenge aanvaard','Je kunt de wedstrijd starten aan een dartbord.','#challenge');
      WHEN 'declined' THEN
        PERFORM public.v7_queue_push(ARRAY[NEW.challenger_id],'Challenge geweigerd','Bekijk je challenges in de app.','#challenge');
      WHEN 'cancelled' THEN
        PERFORM public.v7_queue_push(ARRAY[NEW.opponent_id],'Challenge ingetrokken','Bekijk je challenges in de app.','#challenge');
      ELSE NULL;
    END CASE;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.v7_match_push()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  players uuid[] := ARRAY[NEW.player1_id,NEW.player2_id];
BEGIN
  IF NEW.competition NOT IN ('ladder','league','challenge') THEN RETURN NEW; END IF;
  IF TG_OP='INSERT' AND NEW.status='scheduled' AND NEW.competition IN ('ladder','league') THEN
    PERFORM public.v7_queue_push(players,'Nieuwe wedstrijd gepland','Bekijk je tegenstander en deadline.','#score');
  ELSIF TG_OP='UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status='postponed' THEN
      PERFORM public.v7_queue_push(players,'Wedstrijd uitgesteld','Bekijk de planning in de app.','#score');
    ELSIF NEW.status='in_progress' AND OLD.status='awaiting_start_confirmation' THEN
      PERFORM public.v7_queue_push(players,'Wedstrijd gestart','Volg de wedstrijd op het live scorebord.','#live');
    ELSIF NEW.status IN ('completed','forfeit') THEN
      PERFORM public.v7_queue_push(players,'Uitslag verwerkt','Bekijk de uitslag in je wedstrijdhistoriek.','#statistieken');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS v7_challenge_push ON public.challenges;
CREATE TRIGGER v7_challenge_push AFTER INSERT OR UPDATE OF status ON public.challenges
FOR EACH ROW EXECUTE FUNCTION public.v7_challenge_push();
DROP TRIGGER IF EXISTS v7_match_push ON public.darts_matches;
CREATE TRIGGER v7_match_push AFTER INSERT OR UPDATE OF status ON public.darts_matches
FOR EACH ROW EXECUTE FUNCTION public.v7_match_push();

CREATE OR REPLACE FUNCTION public.v7_push_claim()
RETURNS TABLE(id bigint, endpoint text, p256dh text, auth_secret text, title text, body text, route text, lease_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  WITH expired AS (
    DELETE FROM public.darts_push_outbox
    WHERE created_at<now()-interval '7 days'
      OR (status<>'queued' AND created_at<now()-interval '1 day')
  ), ready AS (
    SELECT o.id FROM public.darts_push_outbox o
    WHERE o.status='queued' AND o.next_attempt_at<=now() AND o.created_at>=now()-interval '7 days'
    ORDER BY o.next_attempt_at,o.id LIMIT 30 FOR UPDATE SKIP LOCKED
  ), leased AS (
    UPDATE public.darts_push_outbox o
    SET next_attempt_at=now()+interval '3 minutes', lease_id=gen_random_uuid()
    FROM ready WHERE o.id=ready.id
    RETURNING o.*
  )
  SELECT l.id,l.endpoint,s.p256dh,s.auth_secret,l.title,l.body,l.route,l.lease_id
  FROM leased l JOIN public.darts_push_subscriptions s USING (endpoint);
$$;

CREATE OR REPLACE FUNCTION public.v7_push_finish(p_id bigint, p_lease uuid, p_outcome text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  job public.darts_push_outbox%ROWTYPE;
BEGIN
  SELECT * INTO job FROM public.darts_push_outbox WHERE id=p_id AND lease_id=p_lease AND status='queued' FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF p_outcome='gone' THEN
    DELETE FROM public.darts_push_subscriptions WHERE endpoint=job.endpoint;
    RETURN;
  END IF;
  UPDATE public.darts_push_outbox
  SET status=CASE WHEN p_outcome='sent' THEN 'sent' WHEN p_outcome='retry' AND attempts<4 THEN 'queued' ELSE 'failed' END,
      attempts=attempts+1, next_attempt_at=now()+interval '1 minute'*(3^attempts), lease_id=NULL
  WHERE id=job.id;
END;
$$;

REVOKE ALL ON FUNCTION public.v7_push_save(text,text,text),public.v7_push_remove(text),public.v7_push_registered(text),
 public.v7_queue_push(uuid[],text,text,text),public.v7_challenge_push(),public.v7_match_push(),
 public.v7_push_claim(),public.v7_push_finish(bigint,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.v7_push_save(text,text,text),public.v7_push_remove(text),public.v7_push_registered(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.v7_push_claim(),public.v7_push_finish(bigint,uuid,text) TO service_role;
COMMIT;
NOTIFY pgrst, 'reload schema';
