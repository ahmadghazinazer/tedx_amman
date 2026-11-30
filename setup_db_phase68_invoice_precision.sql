BEGIN;
-- Keep the original eight whole digits and add a third fractional digit for JOD.
ALTER TABLE public.invoices
  ALTER COLUMN subtotal TYPE numeric(11,3),
  ALTER COLUMN discount_amount TYPE numeric(11,3),
  ALTER COLUMN tax_amount TYPE numeric(11,3);
NOTIFY pgrst, 'reload schema';
COMMIT;
