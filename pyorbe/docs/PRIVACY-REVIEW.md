# Revisão de privacidade e critérios de liberação — PyOrbe 2.0

Status: **em homologação, não certifica conformidade LGPD**. Documento técnico de revisão, sem credenciais, dados pessoais de usuários ou registros de incidentes reais. A versão pública dos termos e do aviso é uma minuta até a aprovação do responsável legal.

## Registro preliminar de tratamento

| Operação | Dados | Finalidade | Base legal candidata (validar) | Destino / retenção |
|---|---|---|---|---|
| Entrega da aplicação | IP e sinais técnicos da conexão | Entregar página e proteger infraestrutura | Execução do serviço solicitado ou legítimo interesse devidamente avaliado | Cloudflare; verificar política e contrato |
| Resposta de IA | Mensagem e contexto recente | Responder à solicitação | Execução do serviço solicitado, se aplicável | Groq; confirmar retenção, ZDR e transferência internacional |
| Verificação Turnstile | IP, token, sinais do navegador | Segurança / prevenção de abuso | Legítimo interesse, após avaliação e salvaguardas | Cloudflare; verificar termos e contrato |
| Limites de uso | HMAC diário do IP, período, contador | Proteger recursos | Legítimo interesse a avaliar | D1; limpeza diária de períodos anteriores aos dois dias anteriores à data UTC |
| Chave pessoal | Credencial Groq | Autenticação pontual, solicitada pelo usuário | Execução do serviço solicitado, se aplicável | Memória da página e backend durante a requisição; cabeçalho Groq; não registrar |
| Histórico | Conteúdo recente | Conveniência da continuidade | Escolha voluntária; validar a base jurídica | Navegador; opt-in, exclusão via controle local |
| Preferências | Tema, opt-in, confirmação do aviso | Personalização e apresentação do aviso | Avaliar necessidade | Navegador/sessão; limpeza pelo usuário |

As hipóteses acima são candidatas, não conclusões jurídicas. Não se presume anonimização pelo HMAC. Não se deve tratar dados sensíveis como rotina. Não se deve publicar um consentimento genérico como solução para todas as operações.

## Critérios obrigatórios de liberação

- [ ] Definir e documentar identidade e capacidade do controlador/responsável pela operação; professor proponente e SENAI não são presumidos operadores ou controladores. Validar a responsabilidade e a titularidade da conta sem contornar requisitos de idade.
- [ ] Confirmar termos Groq sobre acesso a Cloud Services e disponibilização a usuários finais, incluindo idade mínima; verificar autorização contratual do operador, elegibilidade dos usuários, inclusive BYOK, e permissões de uso da conta.
- [ ] Avaliar LGPD art. 14 e ECA Digital: acesso provável por crianças/adolescentes, riscos, medidas de proteção, entregas do guia ANPD e necessidade de mecanismos de aferição de idade. Não considerar simples autodeclaração como prova suficiente se aferição for legalmente exigida.
- [ ] Validar bases legais (arts. 7/11 LGPD), necessidade, avaliação de legítimo interesse quando aplicável e registro das operações; considerar incidência do Marco Civil, art. 15, conforme natureza do operador e serviço.
- [ ] Verificar DPA/contratos e transferências internacionais de Cloudflare e Groq, incluindo mecanismo válido conforme Res. 19/2024 da ANPD; publicar as informações exigidas. Não presumir que cláusulas de outros países sejam suficientes.
- [ ] Confirmar configurações Groq ZDR para conta compartilhada; não prometer ZDR na conta pessoal. Desabilitar log de corpos e cabeçalhos sensíveis; avaliar backups, logs de plataforma e exclusão real.
- [ ] Revisar as minutas públicas; inserir controlador, bases legais definitivas, retenções, contato confirmado e mecanismo de transferência internacional. Disponibilizar atendimento dos direitos dos titulares, inclusive ANPD; confirmar se há obrigação de encarregado.
- [ ] Realizar avaliação de riscos e testes com dados fictícios; revisar segurança, respostas inadequadas, tentativas de prompt injection, exposição de chave, cotas e proteção de usuários vulneráveis.
- [ ] Registrar aprovação pelo responsável autorizado e revisão jurídica proporcional; somente então configurar acesso real explicitamente. `GROQ_ACCESS_APPROVED` é `false` por padrão e não deve ser marcado como verdadeiro para contornar os itens acima.

## Procedimento de solicitações e incidentes

1. Receber a solicitação no contato de privacidade; confirmar minimamente a identidade só quando necessário. Não solicitar segredos ou documentos sem necessidade.
2. Consultar o inventário e identificar o que o PyOrbe controla e o que depende dos fornecedores. Informar os meios locais de apagar dados e responder conforme os prazos legais aplicáveis.
3. Em caso de incidente: bloquear a origem, rotacionar/revogar credenciais afetadas, interromper o acesso real se necessário, preservar evidências mínimas em ambiente privado, avaliar alcance e risco, comunicar responsável e fornecedores.
4. Avaliar comunicação a titulares e ANPD conforme LGPD e regulamentação de incidentes em vigor. Manter registro privado de decisões, ações e prazos, nunca publicar dados de vítimas em GitHub.
5. Revisar a causa e testar correções antes de liberar novamente; atualizar avisos e inventário.

## Referências normativas e de fornecedor (revisar antes do lançamento)

- LGPD: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm
- Resolução CD/ANPD nº 19/2024: https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024
- ECA Digital: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm
- Groq Services Agreement: https://console.groq.com/docs/legal/services-agreement
- Groq Data Controls: https://console.groq.com/docs/your-data
- Cloudflare Turnstile Privacy: https://developers.cloudflare.com/turnstile/reference/turnstile-privacy-addendum/

O código de verificação de leitura do aviso é um controle de interface/protocolo; não constitui prova de consentimento informado nem substitui as bases legais e a revisão de contratos.
