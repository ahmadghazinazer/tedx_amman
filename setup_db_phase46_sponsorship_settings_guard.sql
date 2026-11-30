-- Supabase's safe-update extension requires an explicit singleton WHERE clause.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $patch$
DECLARE definition text;original text:='weekly_hour=(p_data->>''weekly_hour'')::integer,updated_at=clock_timestamp();summary:=';replacement text:='weekly_hour=(p_data->>''weekly_hour'')::integer,updated_at=clock_timestamp() WHERE id=true;summary:=';
BEGIN
 definition:=pg_get_functiondef('public.sponsor_mutate(uuid,uuid,text,jsonb)'::regprocedure);
 IF position(replacement IN definition)>0 THEN RETURN;END IF;
 IF position(original IN definition)=0 OR (length(definition)-length(replace(definition,original,'')))/length(original)<>1 THEN RAISE EXCEPTION 'Review the sponsorship settings function before applying this patch';END IF;
 EXECUTE replace(definition,original,replacement);
END $patch$;
COMMIT;
