-- ============================================================
-- Migration 024: Sync OAuth (Google) full/given/family names
-- to public.profiles on user signup and backfill existing rows.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full text;
  v_first text;
  v_last text;
BEGIN
  v_full := NULLIF(
    btrim(COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')),
    ''
  );
  v_first := COALESCE(
    NULLIF(btrim(new.raw_user_meta_data->>'first_name'), ''),
    NULLIF(btrim(new.raw_user_meta_data->>'given_name'), ''),
    NULLIF(split_part(v_full, ' ', 1), '')
  );
  v_last := COALESCE(
    NULLIF(btrim(new.raw_user_meta_data->>'last_name'), ''),
    NULLIF(btrim(new.raw_user_meta_data->>'family_name'), ''),
    CASE
      WHEN v_full IS NOT NULL AND position(' ' in v_full) > 0
        THEN NULLIF(btrim(substr(v_full, position(' ' in v_full) + 1)), '')
      ELSE NULL
    END
  );

  INSERT INTO public.profiles (id, email, first_name, last_name, avatar_url)
  VALUES (
    new.id,
    new.email,
    v_first,
    v_last,
    COALESCE(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN new;
END;
$$;

-- Backfill existing profiles that have blank names from auth.users metadata
UPDATE public.profiles p
SET
  first_name = COALESCE(
    NULLIF(btrim(u.raw_user_meta_data->>'first_name'), ''),
    NULLIF(btrim(u.raw_user_meta_data->>'given_name'), ''),
    NULLIF(
      split_part(
        btrim(COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '')),
        ' ',
        1
      ),
      ''
    )
  ),
  last_name = COALESCE(
    NULLIF(btrim(u.raw_user_meta_data->>'last_name'), ''),
    NULLIF(btrim(u.raw_user_meta_data->>'family_name'), ''),
    CASE
      WHEN position(
        ' ' in btrim(COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''))
      ) > 0
      THEN NULLIF(
        btrim(
          substr(
            btrim(COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '')),
            position(
              ' ' in btrim(COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''))
            ) + 1
          )
        ),
        ''
      )
      ELSE NULL
    END
  ),
  avatar_url = COALESCE(
    NULLIF(btrim(p.avatar_url), ''),
    u.raw_user_meta_data->>'avatar_url',
    u.raw_user_meta_data->>'picture'
  )
FROM auth.users u
WHERE u.id = p.id
  AND NULLIF(btrim(COALESCE(p.first_name, '')), '') IS NULL
  AND NULLIF(btrim(COALESCE(p.last_name, '')), '') IS NULL
  AND COALESCE(
    NULLIF(btrim(u.raw_user_meta_data->>'first_name'), ''),
    NULLIF(btrim(u.raw_user_meta_data->>'given_name'), ''),
    NULLIF(btrim(u.raw_user_meta_data->>'full_name'), ''),
    NULLIF(btrim(u.raw_user_meta_data->>'name'), '')
  ) IS NOT NULL;

COMMIT;
