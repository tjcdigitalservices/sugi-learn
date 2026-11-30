-- Learner sign-in requires admin approval.
-- Existing profiles stay approved so current learners and admins are not locked out.
-- New guest profiles keep the default (approved) so anonymous learning still works.
-- Registration sets account_status to pending via the service role.

CREATE TYPE public.learner_account_status AS ENUM (
  'pending',
  'approved',
  'rejected'
);

ALTER TABLE public.profiles
  ADD COLUMN account_status public.learner_account_status NOT NULL DEFAULT 'approved';

CREATE INDEX profiles_account_status_idx
  ON public.profiles (account_status);

COMMENT ON COLUMN public.profiles.account_status IS
  'Permanent learners must be approved before sign-in. Pending and rejected accounts are excluded from learning analytics.';

-- Learners cannot approve themselves or change role.
-- Service role (registration + admin tools), admins, and direct SQL (no JWT) may change status.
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
    NEW.account_status := 'approved';
    RETURN NEW;
  END IF;

  NEW.role := OLD.role;
  NEW.account_status := OLD.account_status;
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_protect_privileges
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_privileges();
