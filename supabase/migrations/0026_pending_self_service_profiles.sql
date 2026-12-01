-- Guest learning is no longer a path into the course.
-- A profile created outside the service role or an admin stays pending
-- until an administrator approves it.

CREATE OR REPLACE FUNCTION public.protect_profile_privileges()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  request_role text := coalesce(auth.role(), '');
BEGIN
  IF request_role = 'service_role'
     OR request_role = ''
     OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.role := 'learner';
    NEW.account_status := 'pending';
    RETURN NEW;
  END IF;

  NEW.role := OLD.role;
  NEW.account_status := OLD.account_status;
  RETURN NEW;
END;
$$;
