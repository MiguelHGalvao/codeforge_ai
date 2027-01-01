export const MODES = {
  general: {
    label: 'Assistente Python', description: 'Crie soluções e esclareça suas dúvidas.',
    title: 'O que vamos construir?', intro: 'Explore, aprenda e resolva problemas em Python, do seu jeito.',
    placeholder: 'Pergunte sobre Python…',
    suggestions: [
      ['?', 'Entender um conceito', 'Listas e dicionários', 'Explique listas e dicionários em Python, com exemplos.', 'learn'],
      ['>_', 'Construir um projeto', 'Da ideia ao código', 'Ajude-me a começar um projeto Python. Faça perguntas sobre meus requisitos.', 'general'],
      ['!', 'Resolver um erro', 'Diagnóstico passo a passo', 'Ajude-me a diagnosticar um erro no meu código Python. O que preciso enviar?', 'debug'],
      ['✓', 'Melhorar meu código', 'Qualidade e testes', 'Como posso melhorar a qualidade e os testes do meu código Python?', 'review']
    ]
  },
  learn: {
    label: 'Aprender Python', description: 'Explore conceitos e pratique no seu ritmo.',
    title: 'O que você quer aprender?', intro: 'Entenda o porquê do código com exemplos, exercícios e explicações no seu nível.',
    placeholder: 'Qual conceito você quer entender?',
    suggestions: [
      ['?', 'Começar pelo básico', 'Variáveis e tipos', 'Explique variáveis e tipos em Python para quem está começando.', 'learn'],
      ['>_', 'Praticar lógica', 'Condições e laços', 'Proponha um exercício de condições e laços em Python, sem revelar a solução de início.', 'learn'],
      ['≡', 'Entender funções', 'Parâmetros e retorno', 'Explique funções, parâmetros e retorno em Python, com um exemplo.', 'learn'],
      ['✓', 'Testar meu aprendizado', 'Perguntas e feedback', 'Faça perguntas de Python uma por vez e dê feedback sobre minhas respostas.', 'learn']
    ]
  },
  debug: {
    label: 'Depurar código', description: 'Investigue erros e entenda as causas.',
    title: 'Vamos encontrar o problema?', intro: 'Compartilhe um trecho de código e o erro, sem dados sensíveis. Explore causas e soluções.',
    placeholder: 'Descreva o erro ou cole um trecho de código…',
    suggestions: [
      ['!', 'Entender uma exceção', 'Traceback e mensagens', 'Como interpretar um traceback Python? Explique com um exemplo.', 'debug'],
      ['?', 'Investigar um bug', 'Resultado inesperado', 'Ajude-me a investigar um resultado inesperado. Que informações devo fornecer?', 'debug'],
      ['>_', 'Verificar minha lógica', 'Fluxo de execução', 'Mostre como inspecionar o fluxo de execução de um código Python.', 'debug'],
      ['✓', 'Reproduzir um erro', 'Caso mínimo', 'Explique como criar um exemplo mínimo reproduzível para depurar Python.', 'debug']
    ]
  },
  review: {
    label: 'Revisar código', description: 'Avalie clareza, manutenção e testes.',
    title: 'Como seu código pode evoluir?', intro: 'Revise soluções, identifique riscos e aprenda a justificar melhorias de código.',
    placeholder: 'Cole um trecho de Python para revisar…',
    suggestions: [
      ['✓', 'Revisar a legibilidade', 'Nomes e estrutura', 'Revise a legibilidade de um trecho Python. Peça o código e explique os critérios.', 'review'],
      ['>_', 'Planejar refatoração', 'Organização de funções', 'Ajude-me a identificar oportunidades de refatoração sem alterar o comportamento.', 'review'],
      ['!', 'Identificar riscos', 'Erros e dados de entrada', 'Quais riscos devo verificar em uma função Python que recebe dados de entrada?', 'review'],
      ['≡', 'Criar testes', 'Casos normais e limites', 'Ajude-me a definir testes para uma função Python, incluindo casos de borda.', 'review']
    ]
  }
};

export function composerState({config, failed=false, privacyAcknowledged, privacyVersion, funding, personalKey}) {
  if (failed) return {ready:false, text:'Não foi possível conectar ao serviço.', placeholder:'Serviço indisponível'};
  if (!config) return {ready:false, text:'Verificando disponibilidade do assistente…', placeholder:'Aguarde a conexão'};
  if (config.legalReviewPending) return {ready:false, text:'Homologação: a IA está desativada. Nenhuma pergunta será enviada.', placeholder:'Envio indisponível nesta prévia'};
  if (!config.ready) return {ready:false, text:'O serviço ainda não foi configurado.', placeholder:'Envio indisponível'};
  if (config.privacyVersion !== privacyVersion) return {ready:false, text:'Atualize a página para acessar o aviso de privacidade atual.', placeholder:'Atualize a página'};
  if (!privacyAcknowledged) return {ready:false, text:'Leia o aviso de privacidade para usar o assistente.', placeholder:'Leia o aviso de privacidade'};
  if (funding === 'personal' && (!config.personalAvailable || !personalKey)) return {ready:false, text:'Configure sua chave Groq nas configurações, se disponível.', placeholder:'Configure sua chave de acesso'};
  if (funding === 'shared' && !config.sharedAvailable) return {ready:false, text:'A cota compartilhada está indisponível. Veja as opções de acesso nas configurações.', placeholder:'Acesso compartilhado indisponível'};
  return {ready:true, text:'', placeholder:''};
}
