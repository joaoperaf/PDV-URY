# Cardápio Digital Estático (`static-menu/`)

Vitrine pública leve do **Péricles Burger**, capaz de operar de dois modos a partir da mesma base de código:

1. **Integrada ao Frappe (`/menu`):** servida em `http://localhost:8000/menu` via `ury/www/menu.py` + `ury/www/menu.html` + `ury/public/static-menu/`, recebendo o cardápio ativo injetado no HTML inicial e criando pré-pedidos em rascunho no PDV.
2. **100% Estática (Cloudflare Pages / GitHub Pages / Netlify):** independente de Frappe, Docker, banco de dados ou notebook ligado, lendo `menu.json` e enviando o pedido formatado direto ao WhatsApp.

## Sincronizar com o Frappe (`/menu`)

Sempre que editar `static-menu/app.js`, `static-menu/styles.css`, `static-menu/index.html`, `static-menu/menu.json` ou `static-menu/assets/`, espelhe automaticamente para `ury/public/static-menu/` e `ury/www/menu.html` com:

```bash
yarn sync-static-menu
# ou diretamente:
./scripts/sync-static-menu.sh

# Para apenas verificar se há divergência:
yarn sync-static-menu:check
```

> O comando `yarn build` na raiz do repositório já executa `yarn sync-static-menu` automaticamente ao final.

## Alterar produtos no modo estático (`menu.json`)

Edite `menu.json`:
- Para pausar um item temporariamente, use `"available": false`.
- Para destacar na seção **Mais pedidos**, adicione `"featured": true`.
- Configure `whatsappPhone` com DDD + número (ex.: `"(71) 99110-1507"`).
- Configure `instagramHandle` com o usuário sem `@` (ex.: `"periclesburger"`).

## Publicar gratuitamente no Cloudflare Pages

### Opção A — Conectado ao GitHub (atualiza automaticamente a cada `git push`)
1. Acesse `https://dash.cloudflare.com` → **Workers & Pages** → **Create** → aba **Pages** → **Connect to Git**.
2. Selecione o repositório `PDV-URY` e a branch `version-2`.
3. Configure:
   - **Framework preset:** `None`
   - **Build command:** *(deixe em branco)*
   - **Build output directory:** `static-menu`
4. Clique em **Save and Deploy**.

### Opção B — Upload direto ou pelo terminal (`wrangler`)
- **Pelo navegador:** em **Workers & Pages** → **Create** → **Pages** → **Upload assets**, dê o nome `pericles-burger` e envie a pasta `static-menu/`.
- **Pelo terminal:** na raiz do projeto, execute `yarn deploy-static-menu` (na primeira vez ele abrirá o navegador para autenticar sua conta Cloudflare gratuita).

## Testar localmente sem Frappe

```bash
cd static-menu
python3 -m http.server 8080
```

Depois abra `http://localhost:8080`.
