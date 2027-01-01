# PyOrbe 2.0

Assistente de IA especializado em Python: dúvidas, aprendizado, desenvolvimento, depuração e revisão de código. A versão original CodeForge AI (Streamlit) continua intacta na raiz do repositório. O README original credita Miguel Henrique e Mateus Sousa; a reformulação 2.0 é uma iniciativa de Miguel, com assistência de IA.

## Arquitetura

- Interface responsiva sem dependências externas de UI; tema claro/escuro, modos de atendimento e código copiável.
- Worker JavaScript no Cloudflare, servindo os arquivos estáticos e a API de mesma origem; Groq gera as respostas. Não executamos código do visitante.
- Turnstile validado no servidor por solicitação, limites diários (15 por IP e 150 globais, ajustáveis), D1 armazena apenas contadores e identificadores de IP pseudonimizados com HMAC rotativo diário. Limites por dia UTC, compartilhados por pessoas na mesma rede. O limite global também protege a cota do provedor, mas não garante custo zero nem elimina abuso.
- Sem login, sem armazenamento servidor de conversas nesta aplicação. Histórico local opt-in, com opção de apagar. Mensagens são enviadas à Groq e a verificação utiliza Cloudflare; as políticas desses provedores também se aplicam. Não envie dados sensíveis.
- Prompt especializado e quatro modos. A IA pode errar; não tem acesso à internet nem executa código.

## Testes locais

Node.js 22.13+ (24 recomendado). Dentro de `pyorbe/`:

```sh
npm run check
npm test
```

Os testes usam SQLite local e requisições simuladas para Groq e Turnstile. A integração real, os limites do plano e a experiência visual devem ser homologados em ambiente separado antes de publicar.

## Implantação (não executada automaticamente)

1. Crie um banco D1 `pyorbe-quota` com `npx wrangler@4 d1 create pyorbe-quota`. Substitua o UUID de exemplo no `wrangler.jsonc` pelo UUID real.
2. Crie um widget Turnstile gerenciado, com o hostname de homologação autorizado; preencha `TURNSTILE_SITE_KEY` e `TURNSTILE_HOSTNAME` (sem protocolo) no arquivo de configuração. A chave pública não é secreta.
3. Configure os segredos `GROQ_API_KEY`, `TURNSTILE_SECRET` e `QUOTA_HASH_SECRET` por `npx wrangler@4 secret put NOME_DO_SEGREDO`. Use um segredo HMAC aleatório de pelo menos 32 bytes e nunca faça commit de chaves. Para testes locais, use `.dev.vars` ignorado pelo Git.
4. Execute `npx wrangler@4 d1 migrations apply pyorbe-quota --remote` e `npx wrangler@4 deploy` somente após revisar a configuração e os limites do plano. O alvo é o Worker definido no arquivo de configuração, não o app Streamlit.
5. Homologue em hostname de teste: resposta real, Turnstile, limites, celular, tema, histórico, ausência de segredos no cliente e tratamento de erros. Valide termos de privacidade e preços/limites atuais dos provedores.
6. Após aprovação explícita, associe o domínio personalizado desejado e ajuste hostname/Turnstile. A seção de aplicativos do site pessoal deverá apontar para o endereço final.

Não há recursos Cloudflare, DNS ou Groq criados por este código. As configurações do D1 e Turnstile são obrigatórias; a API recusa chamadas sem elas. A versão inicial usa `openai/gpt-oss-20b`; confirme disponibilidade e compatibilidade do modelo no ambiente real antes do lançamento.
