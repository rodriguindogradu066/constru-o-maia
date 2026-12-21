# 🤖 Como ligar o Contador IA (uma vez só, ~15 minutos)

O Contador IA usa o Claude. Para a **chave da API ficar em segredo**, ela não fica no site: fica num "servidorzinho" grátis no Cloudflare (o *Worker*), que só responde quando **você** está logado no sistema com o seu Google.

```
Sistema (seu celular/PC)  →  Worker no Cloudflare (guarda a chave)  →  Claude
```

---

## Passo 1 — Pegar a chave da API do Claude

1. Entre em **https://console.anthropic.com** e crie a conta.
2. Em **Billing**, coloque créditos. US$ 5 já dá para muitas perguntas. Você paga só pelo que usar, sem mensalidade.
3. Ainda em Billing, coloque um **limite de gasto mensal** (ex.: US$ 10) para nunca ter surpresa.
4. Vá em **API Keys** → **Create Key** → dê o nome `contador-maia` → **copie a chave** (começa com `sk-ant-`).

> ⚠️ **Nunca** cole essa chave em chat, no site ou no GitHub. Ela só vai no Cloudflare (passo 3).

## Passo 2 — Criar o Worker no Cloudflare

1. Entre em **https://dash.cloudflare.com** e crie uma conta grátis.
2. Menu **Workers & Pages** → **Create** → **Create Worker** (modelo "Hello World").
3. Nome: `contador-maia` → **Deploy**.
4. Clique em **Edit code**, apague tudo e cole o conteúdo do arquivo **`contador-ia/worker.js`** (está nesta mesma pasta do GitHub).
5. Clique em **Deploy**.

## Passo 3 — Configurar os segredos do Worker

No Worker `contador-maia` → **Settings** → **Variables and Secrets** → **Add**:

| Nome | Tipo | Valor |
|---|---|---|
| `ANTHROPIC_API_KEY` | **Secret** | a chave `sk-ant-...` do passo 1 |
| `ALLOWED_EMAIL` | Text | o seu e-mail Google que você usa para entrar no sistema |
| `FIREBASE_PROJECT` | Text | `maiaconstrucaoo-9e7d0` |

Clique em **Deploy** de novo para salvar.

## Passo 4 — Ligar no sistema

1. Copie o endereço do Worker (aparece no topo, tipo `https://contador-maia.SEU-NOME.workers.dev`).
2. No sistema: **Financeiro → Contador → 🤖 Conversar com o Contador IA**.
3. Cole o endereço → **Salvar e abrir**.
4. Pergunte, por exemplo: *"Quanto posso retirar para mim este mês?"*

---

## Perguntas comuns

**É seguro?** A chave fica só no Cloudflare. O Worker confere o login do Google: só o e-mail que você colocou em `ALLOWED_EMAIL` consegue usar. Outra pessoa que tente usar o endereço recebe "Acesso negado".

**O que é enviado para o Claude?** A cada pergunta, o sistema manda um resumo da loja: vendas, lucro, estoque, despesas, fiado, caixas e limite do MEI. É isso que faz o contador "saber de tudo". Não vão senhas nem dados de cartão.

**Quanto custa?** Só o uso da API, cobrado pela Anthropic por pergunta. O Cloudflare Worker é grátis (até 100 mil chamadas por dia). Acompanhe o gasto no console da Anthropic.

**Deu erro "Acesso negado: e-mail sem permissão"?** Confira se `ALLOWED_EMAIL` é exatamente o e-mail com que você entra no sistema.

**Deu erro de modelo?** Em Variables, crie `MODEL` (Text) com o nome de um modelo atual da documentação da Anthropic.
