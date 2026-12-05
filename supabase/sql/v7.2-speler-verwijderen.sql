BEGIN;

CREATE OR REPLACE FUNCTION public.admin_delete_club_player(p_player_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT coalesce(public.is_darts_admin(),false) THEN
    RAISE EXCEPTION 'Geen beheerdersrechten.';
  END IF;

  PERFORM pg_advisory_xact_lock(827364293::bigint);
  PERFORM 1 FROM public.club_players WHERE id = p_player_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Speler niet gevonden.';
  END IF;

  BEGIN
    UPDATE public.darts_admin_audit
    SET player_id = NULL,
        details = coalesce(details,'{}'::jsonb) || jsonb_build_object('deleted_player_id',p_player_id)
    WHERE player_id = p_player_id;
    DELETE FROM public.player_pins WHERE player_id = p_player_id;
    DELETE FROM public.club_players WHERE id = p_player_id;
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE EXCEPTION 'Deze speler heeft gekoppelde wedstrijden, inschrijvingen of historiek. Zet de speler op inactief om die gegevens te bewaren.';
  END;

  INSERT INTO public.darts_admin_audit (admin_id, action, details)
  VALUES (auth.uid(), 'club_player_deleted', jsonb_build_object('deleted_player_id',p_player_id));

  RETURN jsonb_build_object('success',true);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_club_player(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_club_player(uuid) TO authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';
