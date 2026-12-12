# Family Museum — Eternizando memórias

> *"Conhecer o passado para vivenciar o futuro"*

PWA acolhedor e acessível (paleta **Retrato Sépia**) para guardar fotos, vídeos curtos e histórias em áudio de lembranças da família, vinculadas a cada familiar com foto de rosto.

## Arquitetura (100% Gratuita no MVP & Pronta para Produto)
- **Frontend / PWA:** Next.js (App Router) + TypeScript + Tailwind CSS v4 + `@phosphor-icons/react` (hospedagem gratuita na **Vercel**)
- **Backend / Auth / Storage:** **Supabase** (Plano Free: 1 GB de mídia + 500 MB PostgreSQL + Login por e-mail)
- **Multi-família desde o dia 1:** Todas as tabelas usam `family_id` com **Row Level Security (RLS)** e metadados de storage desacoplados (`storage_provider`, `file_size_bytes`) para migrar futuramente para Cloudflare R2 ou planos pagos sem reescrever o sistema.

---

## Como configurar e rodar (5 minutos)

### 1. Criar o projeto gratuito no Supabase
1. Acesse [supabase.com](https://supabase.com) e crie um projeto gratuito.
2. No menu **SQL Editor**, cole e execute o conteúdo de `supabase/migrations/001_initial_schema.sql`.
3. Em **Authentication → Providers → Email**, confirme que o login por e-mail está ativado *(dica para o MVP: você pode desativar "Confirm email" em Auth → Email para entrar na hora sem precisar confirmar link no e-mail)*.
4. Em **Project Settings → API**, copie **Project URL** e **anon public key**.

### 2. Configurar variáveis de ambiente
Copie `.env.local.example` para `.env.local` e preencha:

```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=SUA-CHAVE-ANON
```

### 3. Rodar localmente
```bash
npm install
npm run dev
```
Abra `http://localhost:3000`.

### 4. Publicar de graça na Vercel e instalar no celular dela
1. Suba o repositório no GitHub e importe na [vercel.com](https://vercel.com) (plano Hobby gratuito).
2. Adicione `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` em **Settings → Environment Variables**.
3. No celular dela (Chrome no Android ou Safari no iPhone), abra o link da Vercel, faça login uma única vez e toque em **"Adicionar à tela inicial"**.

### 5. Adicionar outro familiar na mesma família (opcional no MVP)
Se outra pessoa criar conta no app e você quiser dar acesso ao mesmo museu, execute no SQL Editor do Supabase:

```sql
insert into public.family_members (family_id, user_id, role, display_name)
values ('ID-DA-FAMILIA', 'ID-DO-USUARIO-NO-AUTH', 'contributor', 'Nome do Familiar');
```
