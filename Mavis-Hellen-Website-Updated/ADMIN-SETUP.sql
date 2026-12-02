-- Run once in Supabase SQL Editor. This grants the named Gmail account admin access.
ALTER TABLE public.payout_submissions
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS selected_amount numeric,
  ADD COLUMN IF NOT EXISTS selected_currency text,
  ADD COLUMN IF NOT EXISTS phone_number text,
  ADD COLUMN IF NOT EXISTS alternative_phone text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Pending';

ALTER TABLE public.payout_submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payout_submissions FROM anon;
GRANT SELECT, UPDATE ON TABLE public.payout_submissions TO authenticated;

CREATE TABLE IF NOT EXISTS public.payout_admins (
  email text PRIMARY KEY CHECK (email = lower(email)),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payout_admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payout_admins FROM anon;
GRANT SELECT ON TABLE public.payout_admins TO authenticated;
DROP POLICY IF EXISTS "Admins can read their own allowlist row" ON public.payout_admins;
CREATE POLICY "Admins can read their own allowlist row"
  ON public.payout_admins FOR SELECT TO authenticated
  USING (email = lower(coalesce(auth.jwt()->>'email','')));

INSERT INTO public.payout_admins(email)
VALUES ('mavishellen012@gmail.com')
ON CONFLICT (email) DO NOTHING;

DROP POLICY IF EXISTS "Only listed admins can read payout submissions" ON public.payout_submissions;
CREATE POLICY "Only listed admins can read payout submissions"
  ON public.payout_submissions FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.payout_admins a WHERE a.email = lower(coalesce(auth.jwt()->>'email',''))));
DROP POLICY IF EXISTS "Only listed admins can update payout status" ON public.payout_submissions;
CREATE POLICY "Only listed admins can update payout status"
  ON public.payout_submissions FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.payout_admins a WHERE a.email = lower(coalesce(auth.jwt()->>'email',''))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.payout_admins a WHERE a.email = lower(coalesce(auth.jwt()->>'email',''))));

-- No participant-facing INSERT policy is created. The Edge Function inserts using the service-role key.
