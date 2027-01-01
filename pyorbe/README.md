# PyOrbe 2.0

Assistente de IA especializado em Python: dúvidas, aprendizado, desenvolvimento, depuração e revisão de código. A versão original CodeForge AI (Streamlit) continua intacta na raiz do repositório. O README original credita Miguel Henrique e Mateus Sousa; a reformulação 2.0 é um projeto educacional independente de Miguel Galvão, com assistência de IA. Não é um produto oficial do SENAI nem da Bloco Paralelo. Uma eventual demonstração ou recomendação por professores não implica endosso, operação institucional ou autorização para uso de IA por estudantes.

## Arquitetura

- Interface responsiva sem dependências externas de UI; tema claro/escuro, gaveta de configurações no celular, modos com exemplos contextualizados, compositor compacto e bloqueio visual em homologação. Código copiável.
- Worker JavaScript no Cloudflare, servindo os arquivos estáticos e a API de mesma origem; Groq gera as respostas. Não executamos código do visitante.
- Turnstile validado no servidor por solicitação, limites diários da chave compartilhada (15 por IP e 30 globais por padrão, ajustáveis), D1 armazena apenas contadores e identificadores de IP pseudonimizados com HMAC rotativo diário. Limites por dia UTC, compartilhados por pessoas na mesma rede. O limite global também protege a cota do provedor, mas não garante custo zero nem elimina abuso.
- **Chave pessoal Groq (BYOK):** o usuário pode usar sua própria chave sem consumir a cota diária compartilhada, inclusive quando ela estiver esgotada ou indisponível. A chave fica apenas na memória da página durante a sessão; não é salva em D1, armazenamento local, histórico, logs da aplicação ou no código. É encaminhada via HTTPS ao backend, que a utiliza exclusivamente no cabeçalho Authorization da Groq. Uso, limites e eventuais custos do provedor são responsabilidade da conta do usuário. Turnstile continua obrigatório, com proteção técnica independente de 10 solicitações por IP e 60 globais por minuto; não há cota diária do PyOrbe para BYOK. Uma chave pessoal inválida nunca aciona a chave compartilhada como fallback.
- Sem login, sem armazenamento servidor de conversas nesta aplicação. Histórico local opt-in, com opção de apagar. Quando a IA for liberada, mensagens serão enviadas à Groq e a verificação utiliza Cloudflare; as políticas desses provedores também se aplicam. Nesta homologação, não há envio de mensagens ou chaves à Groq. Não envie dados sensíveis.
- Prompt especializado e quatro modos. A IA pode errar; não tem acesso à internet nem executa código.

## Testes locais

Os documentos de privacidade e termos acessíveis pela interface são minutas de homologação. Consulte [a revisão de privacidade e os critérios de liberação](docs/PRIVACY-REVIEW.md). O backend bloqueia qualquer chamada real à Groq enquanto `GROQ_ACCESS_APPROVED` não estiver explicitamente aprovada; a aprovação deve depender da validação documental, contratual, de elegibilidade e privacidade, não da simples configuração de um segredo. O botão de leitura do aviso não representa consentimento genérico.

Node.js 22.13+ (24 recomendado). Dentro de `pyorbe/`:

```sh
npm run check
npm test
```

Os testes usam SQLite local e requisições simuladas para Groq e Turnstile. Também verificam estados da interface, modos e bloqueio do compositor. A prévia local foi inspecionada no Edge em desktop e na emulação de 400 × 744, em ambos os temas. A integração real, os limites do plano e a experiência visual devem ser homologados em ambiente separado antes de publicar.

## Implantação (não executada automaticamente)

1. Crie um banco D1 `pyorbe-quota` com `npx wrangler@4 d1 create pyorbe-quota`. Substitua o UUID de exemplo no `wrangler.jsonc` pelo UUID real.
2. Crie um widget Turnstile gerenciado, com o hostname de homologação autorizado; preencha `TURNSTILE_SITE_KEY` e `TURNSTILE_HOSTNAME` (sem protocolo) no arquivo de configuração. A chave pública não é secreta.
3. Configure os segredos `GROQ_API_KEY` (opcional para habilitar a cota compartilhada), `TURNSTILE_SECRET` e `QUOTA_HASH_SECRET` por `npx wrangler@4 secret put NOME_DO_SEGREDO`. Use um segredo HMAC aleatório de pelo menos 32 bytes e nunca faça commit de chaves. Para testes locais, use `.dev.vars` ignorado pelo Git. Mantenha observabilidade de cabeçalhos e corpos desabilitada. Para homologação, use `--config wrangler.qa.jsonc` nos comandos do Wrangler, sem alterar a configuração de produção.
4. Execute `npx wrangler@4 d1 migrations apply pyorbe-quota --remote` e `npx wrangler@4 deploy` somente após revisar a configuração e os limites do plano. O alvo é o Worker definido no arquivo de configuração, não o app Streamlit.
5. Homologue em hostname de teste: resposta real, Turnstile, limites, celular, tema, histórico, ausência de segredos no cliente e tratamento de erros. Valide termos de privacidade e preços/limites atuais dos provedores.
6. Após aprovação explícita, associe o domínio personalizado desejado e ajuste hostname/Turnstile. A seção de aplicativos do site pessoal deverá apontar para o endereço final.

O ambiente QA foi implantado separadamente; o domínio definitivo e a integração real não foram liberados. As configurações do D1 e Turnstile são obrigatórias; a API recusa chamadas sem elas. A versão inicial usa `openai/gpt-oss-20b`; confirme disponibilidade e compatibilidade do modelo no ambiente real antes do lançamento.
