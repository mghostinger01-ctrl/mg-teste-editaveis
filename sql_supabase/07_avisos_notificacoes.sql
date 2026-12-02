-- ============================================================
-- 07: SISTEMA DE AVISOS & NOTIFICAÇÕES EM TEMPO REAL (ADM -> CLIENTE)
-- Execute no SQL Editor do Supabase para habilitar persistência dedicada
-- e transmissão instantânea via Supabase Realtime.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.avisos_admin (
    id TEXT PRIMARY KEY,
    titulo VARCHAR(180) NOT NULL,
    mensagem TEXT NOT NULL,
    tipo VARCHAR(30) NOT NULL DEFAULT 'aviso', -- 'aviso' | 'importante' | 'novidade' | 'urgente'
    autor VARCHAR(120) DEFAULT 'Administração MG',
    ativo BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Índice para ordenar avisos ativos por data mais recente
CREATE INDEX IF NOT EXISTS idx_avisos_admin_created_at
    ON public.avisos_admin (created_at DESC);

-- Habilita RLS com política compatível com o frontend estático
ALTER TABLE public.avisos_admin ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    DROP POLICY IF EXISTS "Anon acesso completo avisos_admin" ON public.avisos_admin;
    CREATE POLICY "Anon acesso completo avisos_admin"
        ON public.avisos_admin
        FOR ALL
        TO anon, authenticated
        USING (true)
        WITH CHECK (true);
END $$;

-- Garante publicação no Supabase Realtime para entrega imediata aos clientes
DO $$
BEGIN
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.avisos_admin;
    EXCEPTION WHEN duplicate_object THEN NULL;
    WHEN undefined_object THEN NULL;
    END;

    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.configuracoes;
    EXCEPTION WHEN duplicate_object THEN NULL;
    WHEN undefined_object THEN NULL;
    END;
END $$;
