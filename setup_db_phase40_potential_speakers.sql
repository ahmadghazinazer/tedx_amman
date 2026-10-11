-- Phase 40: potential 2027 speakers. Apply after phase 37 (admin_has_page).
-- Separate editorial proposals from the confirmed speakers table. Reruns preserve edits.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE IF NOT EXISTS public.potential_speakers_2027 (
 id text PRIMARY KEY CHECK(id ~ '^[a-z0-9-]{1,80}$'),
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 160),
 title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 300),
 bio text NOT NULL DEFAULT '' CHECK(length(bio)<=8000),
 connection text NOT NULL DEFAULT '' CHECK(length(connection)<=2000),
 pillars text[] NOT NULL CHECK(cardinality(pillars) BETWEEN 1 AND 3 AND pillars <@ ARRAY['tech','self','yps']::text[] AND array_position(pillars,NULL) IS NULL),
 image_key text NOT NULL DEFAULT '',
 image_url text NOT NULL DEFAULT '' CHECK(length(image_url)<=1200),
 is_visible boolean NOT NULL DEFAULT true,
 display_order integer NOT NULL DEFAULT 0 CHECK(display_order BETWEEN 0 AND 9999),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS potential_speakers_public_order ON public.potential_speakers_2027(display_order,id) WHERE is_visible;
ALTER TABLE public.potential_speakers_2027 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.potential_speakers_2027 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.potential_speakers_2027 TO service_role;
-- Public access is via a projected Netlify endpoint; no anonymous table access.
CREATE OR REPLACE FUNCTION public.admin_save_potential_speaker(p_admin uuid,p_id text,p_version integer,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE old_row public.potential_speakers_2027; new_row public.potential_speakers_2027;
BEGIN
 IF NOT public.admin_has_page(p_admin,'/admin/speakers') OR NOT EXISTS(SELECT 1 FROM public.admin_users WHERE id=p_admin AND role IN ('Super Admin','Content Manager') AND status='active') THEN
  RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';
 END IF;
 -- Serializes a single profile, including concurrent creation and retries.
 PERFORM pg_advisory_xact_lock(hashtextextended('potential-speaker:'||p_id,0));
 SELECT * INTO old_row FROM public.potential_speakers_2027 WHERE id=p_id FOR UPDATE;
 IF (old_row.id IS NULL AND p_version<>0) OR (old_row.id IS NOT NULL AND old_row.version<>p_version) THEN
  RAISE EXCEPTION 'This profile changed. Refresh before saving again.' USING ERRCODE='40001';
 END IF;
 IF p_data ? 'visibility_only' THEN
  IF old_row.id IS NULL THEN RAISE EXCEPTION 'Speaker not found' USING ERRCODE='P0002'; END IF;
  UPDATE public.potential_speakers_2027 SET is_visible=(p_data->>'is_visible')::boolean,version=version+1,updated_at=now() WHERE id=p_id RETURNING * INTO new_row;
 ELSE
  INSERT INTO public.potential_speakers_2027(id,name,title,bio,connection,pillars,image_key,image_url,is_visible,display_order,version)
  VALUES(p_id,trim(p_data->>'name'),trim(p_data->>'title'),p_data->>'bio',p_data->>'connection',ARRAY(SELECT jsonb_array_elements_text(p_data->'pillars')),p_data->>'image_key',p_data->>'image_url',(p_data->>'is_visible')::boolean,(p_data->>'display_order')::integer,coalesce(old_row.version,0)+1)
  ON CONFLICT(id) DO UPDATE SET name=excluded.name,title=excluded.title,bio=excluded.bio,connection=excluded.connection,pillars=excluded.pillars,image_key=excluded.image_key,image_url=excluded.image_url,is_visible=excluded.is_visible,display_order=excluded.display_order,version=excluded.version,updated_at=now()
  RETURNING * INTO new_row;
 END IF;
 INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,reason,new_value_json)
 VALUES(p_admin,CASE WHEN old_row.id IS NULL THEN 'CREATE_POTENTIAL_SPEAKER' ELSE 'UPDATE_POTENTIAL_SPEAKER' END,'POTENTIAL_SPEAKER',p_id,'Managed the proposed 2027 lineup',jsonb_build_object('before',to_jsonb(old_row),'after',to_jsonb(new_row)));
 RETURN to_jsonb(new_row);
END $$;
REVOKE ALL ON FUNCTION public.admin_save_potential_speaker(uuid,text,integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_potential_speaker(uuid,text,integer,jsonb) TO service_role;

INSERT INTO public.potential_speakers_2027(id,name,title,bio,connection,pillars,image_key,image_url,is_visible,display_order)
SELECT id,name,title,bio,connection,pillars,image_key,image_url,is_visible,display_order
FROM jsonb_populate_recordset(NULL::public.potential_speakers_2027,$seed$[{"display_order":0,"is_visible":true,"id":"amjad","name":"Amjad Masad","title":"Founder & CEO, Replit","image_key":"amjad","image_url":"","pillars":["tech"],"bio":"Jordanian-born founder and CEO of Replit, an AI-powered software creation platform. His work makes software creation more accessible, helping more people turn their ideas into working products.","connection":"Turning a question about access to coding into tools that help more people build software."},{"display_order":1,"is_visible":true,"id":"daniela","name":"Daniela Amodei","title":"Co-founder & President, Anthropic","image_key":"daniela","image_url":"","pillars":["tech"],"bio":"Co-founder and President of Anthropic, the company behind Claude. She helps lead an organization developing AI with a focus on safety, reliability and broad benefit.","connection":"Moving from “Can we build it?” to “How should we build it, and who should benefit?”"},{"display_order":2,"is_visible":true,"id":"mo","name":"Mo Gawdat","title":"Author · Former Chief Business Officer, Google X","image_key":"mo","image_url":"","pillars":["tech","self"],"bio":"Former Chief Business Officer at Google X and author of Scary Smart and Solve for Happy. His work explores AI, happiness and human wellbeing, asking how we can live well as technology advances.","connection":"Understanding what AI means for humanity while protecting wellbeing, purpose and connection."},{"display_order":3,"is_visible":true,"id":"macklemore","name":"Macklemore","title":"Grammy-winning artist & storyteller","image_key":"macklemore","image_url":"","pillars":["self"],"bio":"Grammy-winning independent hip-hop artist known for socially conscious music. His work explores identity, personal struggle and social issues, connecting artistic expression with public conversation.","connection":"Using art and a global platform to speak about who we are and what we stand for."},{"display_order":4,"is_visible":true,"id":"alaa","name":"Alaa Murabit","title":"Physician, peacebuilder & inclusion advocate","image_key":"alaa","image_url":"","pillars":["yps"],"bio":"Physician, peacebuilder and founder of Voice of Libyan Women. She advocates for women’s and young people’s inclusion in peace, security and public decision-making.","connection":"Moving from advocating for inclusion to ensuring people help shape the decisions that affect them."},{"display_order":5,"is_visible":true,"id":"rana","name":"Dr. Rana Dajani","title":"Molecular biologist · Founder, We Love Reading","image_key":"rana","image_url":"","pillars":["self","yps"],"bio":"Jordanian molecular biologist and founder of We Love Reading, a community movement that nurtures children’s love of reading. Her work connects scientific curiosity with local leadership and community change.","connection":"Turning “Why don’t children read for pleasure?” into a global movement led by communities."},{"display_order":6,"is_visible":true,"id":"omar-hatamleh","name":"Dr. Omar Hatamleh","title":"AI author · Former Chief AI Officer, NASA Goddard","image_key":"omar-hatamleh","image_url":"","pillars":["tech"],"bio":"Former Chief AI Officer at NASA’s Goddard Space Flight Center and an author on artificial intelligence. His career connects engineering, space science and innovation with AI’s applications and wider impact.","connection":"Connecting space science and AI expertise with innovations people and communities can apply."},{"display_order":7,"is_visible":true,"id":"joe","name":"Joe Hattab","title":"Travel filmmaker & documentary storyteller","image_key":"joe","image_url":"","pillars":["self"],"bio":"Jordanian travel filmmaker and content creator known for cinematic documentaries about people, places and cultures. His storytelling brings audiences closer to communities and experiences around the world.","connection":"Building understanding across cultures and revealing the people behind unfamiliar places."},{"display_order":8,"is_visible":true,"id":"omar-farooq","name":"Omar Farooq","title":"Filmmaker & creator of Omar Tries","image_key":"omar-farooq","image_url":"","pillars":["self","yps"],"bio":"Bahraini filmmaker and content creator known for Omar Tries and documentaries exploring professions, cultures and communities. His work uses direct experience to make unfamiliar stories accessible.","connection":"Turning discovery into awareness, empathy and attention to stories that often go unheard."},{"display_order":9,"is_visible":true,"id":"hussam","name":"Hussam Hammo","title":"Founder & CEO, Tamatem Games","image_key":"hussam","image_url":"","pillars":["tech"],"bio":"Founder and CEO of Tamatem Games, a mobile games publisher serving Arabic-speaking audiences. He built the business around a gap in Arabic gaming content, connecting international games with the region’s language and culture.","connection":"Turning an overlooked audience into an opportunity for technology, entrepreneurship and regional innovation."},{"display_order":10,"is_visible":true,"id":"maan","name":"Maan Shamayleh","title":"Co-founder, MENA Coalition for Youth, Peace & Security","image_key":"maan","image_url":"","pillars":["yps"],"bio":"Co-founder of the MENA Coalition for Youth, Peace and Security. His work connects the international YPS agenda with local participation, regional partnerships and opportunities for young people to help build peace.","connection":"Turning Resolution 2250 from a policy commitment into participation and a regional youth movement."},{"display_order":11,"is_visible":true,"id":"rawaa","name":"Rawaa Al-Jallad","title":"Technology & AI storyteller","image_key":"rawaa","image_url":"","pillars":["tech"],"bio":"Technology and AI content creator who simplifies digital tools through storytelling. Her work makes technology easier to understand, helping people explore how it can be useful in everyday life.","connection":"Turning complex technology into knowledge people can understand, use and create with."},{"display_order":12,"is_visible":true,"id":"ronaldo","name":"Ronaldo Mouchawar","title":"Souq.com co-founder · Amazon regional Vice President","image_key":"ronaldo","image_url":"","pillars":["tech","self"],"bio":"Co-founder of Souq.com, acquired by Amazon in 2017, and Vice President at Amazon for the Middle East, Africa and Türkiye. His career connects regional entrepreneurship with technology, building businesses that change how people shop and sell.","connection":"Turning a gap in the region’s online marketplace into a business connecting local ambition with global opportunity."}]$seed$::jsonb)
ON CONFLICT(id) DO NOTHING;
COMMIT;
