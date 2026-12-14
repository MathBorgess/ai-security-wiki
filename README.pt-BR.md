# AI Security Wiki

Uma wiki e um MCP para ajudar agentes e pessoas a **entender um sistema de IA, investigar seus riscos e propor correções com evidência**.

Criei este projeto para aprofundar meu aprendizado em segurança de IA e compartilhar uma referência prática de proteção em escala. A base é o Databricks AI Security Framework. O trabalho de organizar, testar e explicar esse conhecimento é uma contribuição independente de Matheus Borges, sem vínculo oficial com o Databricks.

[Explorar o site](https://mathborgess.github.io/ai-security-wiki/) · [Abrir a wiki](wiki/index.md) · [Instalar o MCP](docs/mcp.md) · [Conhecer os limites](docs/validation.md)

## Resultado em 5 minutos

Veja um resumo dos riscos e controles para um assistente de suporte com IA fictício. Você precisa de Git, Node.js 22 ou mais recente e npm. Não precisa de chave de API, conta no Databricks nem de outro aplicativo MCP.

```sh
git clone https://github.com/MathBorgess/ai-security-wiki.git
cd ai-security-wiki
npm ci --ignore-scripts
npm run demo
```

O cliente do SDK do MCP incluído no repositório inicia o servidor local via stdio e imprime um resumo em JSON: quatro modelos de implantação, **75 riscos** e **71 controles**. O resultado delimita o escopo de um exemplo sintético; não inspeciona nem altera um sistema real.

**Clientes MCP testados:** o cliente do SDK para Node.js incluído no repositório (`npm run demo`) e a CLI do [MCP Inspector](https://github.com/modelcontextprotocol/inspector) 2.19.0. Para experimentar o Inspector, use o Node.js 24.22.1 ou mais recente da série 24.x e execute este comando na pasta clonada:

```sh
npx --yes --package=@modelcontextprotocol/inspector@2.19.0 mcp-inspector \
  --cli node ./src/server.mjs --method tools/call \
  --tool-name get_control --tool-arg control_id=DASF-72
```

Procure por `DASF-72`, “Securely store and reuse agent state”, na resposta. Nenhum dos comandos exige configurar um caminho absoluto manualmente. Para outros clientes MCP locais, veja os [exemplos de configuração](docs/clients.md).

## Por onde começar

- [Checklist de segurança de agentes](guides/agent-security-checklist.md): arquitetura, permissões e evidências.
- [Segurança de MCP](guides/mcp-security.md): clientes, servidores, ferramentas e credenciais.
- [Investigar prompt injection](guides/prompt-injection.md): do conteúdo não confiável ao efeito no sistema.
- [PentAGI, Cloudflare e Red Blue Field](wiki/research/index.md): fontes para investigar por hipóteses, registrar cobertura e verificar achados.
- [Roteiro de investigação com evidências](guides/evidence-driven-audit.md): exemplo sintético, correção proposta e critérios de reteste.
- [Usar com Claude, Codex, ChatGPT e outros agentes](docs/clients.md): leitura pela web e instalação local são caminhos diferentes.

Os guias estão em inglês. Você pode pedir ao agente uma explicação em português, preservando os IDs, fontes e limites da evidência.

## Como funciona

1. **Identificar o sistema.** O agente pergunta sobre modelos, treinamento, RAG, provedores externos, memória e ferramentas. Um mesmo sistema pode combinar várias categorias.
2. **Selecionar riscos e controles.** O MCP usa os filtros da planilha oficial e mostra a origem de cada relação. Também destaca lacunas e casos que exigem revisão da arquitetura.
3. **Investigar.** O agente solicita configurações, permissões e rastros relevantes. Sem evidência, o resultado permanece não verificado.
4. **Propor correções.** Cada proposta aponta controles, responsáveis, critérios de teste e necessidade de reversão.
5. **Verificar e explicar.** O agente testa apenas dentro do escopo autorizado e explica o mecanismo, o impacto observado e o risco que permanece.

Exemplo: um assistente consulta documentos internos e pode abrir chamados por uma ferramenta MCP. Um documento contém uma instrução maliciosa para enviar dados a outro destino. O risco deve ser investigado na fronteira entre conteúdo recuperado, decisão do modelo e permissão da ferramenta. Uma correção possível é restringir destinos e operações no serviço que executa a ação. O teste precisa mostrar tanto o bloqueio da ação indevida quanto a continuidade do uso legítimo.

Isso não significa que essa falha existe no seu sistema. É um **exemplo sintético** do tipo de pergunta que a auditoria deve responder.

## O que a versão inclui

Snapshot de 22/10/2026: 97 riscos, 73 controles, 804 relações e sete modelos de implantação. O conteúdo reutilizável está em inglês; o prompt e a ferramenta de explicação orientam o agente a responder em português quando solicitado. Os trechos originais da fonte conservam seu idioma.

O MCP roda localmente e fornece conhecimento e planos; a inspeção do seu sistema depende das ferramentas e permissões do agente que o utiliza.

A biblioteca complementar foi consultada em 23/10/2026, com revisões fixadas e origem explícita. Busque `PentAGI` ou `Cloudflare` com `search_knowledge`, usando `kind: "reference"`, e leia o resultado com `get_reference`. Os seis novos guias aparecem também na busca do site. O catálogo DASF permanece separado; nenhuma instalação, execução de pentest ou auditoria de alvo foi realizada para essa adição.

## Um cuidado concreto com a fonte

A planilha tem células vazias, relações não recíprocas e marcações discutíveis. Por exemplo, a linha 9.1 de prompt injection está marcada como “No” para RAG. O projeto preserva esse dado e recomenda revisar o risco na arquitetura, sem fingir que a fonte disse outra coisa. [Veja o registro](wiki/source-issues.md).

## Estudar métodos públicos de segurança

O [estudo dos repositórios de Jason Haddix](wiki/research/jason-haddix.md) separa métodos, ferramentas, relatos e forks. A skill [map-attack-surface](skills/map-attack-surface/SKILL.md) transforma evidências em um mapa e perguntas de investigação. Ela complementa o DASF e não executa reconhecimento. Veja os [limites da validação](docs/jhaddix-study-validation.md).

A [ask-cyber-specialist](skills/ask-cyber-specialist/SKILL.md) funciona como um especialista de bolso: explica mecanismos, questiona hipóteses e ajuda a escolher estudos com uma entrevista curta. Veja os [posts e mídias do Jason](wiki/research/jason-haddix-media.md), o [guia de avaliação com spikee](wiki/research/spikee-evaluation.md) e os [resultados observados](docs/cyber-specialist-validation.md). O perfil se inspira em métodos públicos e não se apresenta como Jason.
