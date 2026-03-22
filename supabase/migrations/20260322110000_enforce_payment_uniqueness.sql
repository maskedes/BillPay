-- Ensure unique constraints on payment tracking identifiers for robust idempotency
DO $$ 
BEGIN
    -- payment_transactions
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_transactions_order_tracking_id_key') THEN
        ALTER TABLE public.payment_transactions ADD CONSTRAINT payment_transactions_order_tracking_id_key UNIQUE (order_tracking_id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_transactions_merchant_ref_key') THEN
        ALTER TABLE public.payment_transactions ADD CONSTRAINT payment_transactions_merchant_ref_key UNIQUE (merchant_reference);
    END IF;

    -- donations
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'donations_merchant_ref_key') THEN
        ALTER TABLE public.donations ADD CONSTRAINT donations_merchant_ref_key UNIQUE (merchant_reference);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'donations_order_tracking_id_key') THEN
        ALTER TABLE public.donations ADD CONSTRAINT donations_order_tracking_id_key UNIQUE (order_tracking_id);
    END IF;
END $$;
