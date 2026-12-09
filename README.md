# TATU · Gestão ambiental de empreendimentos

Sistema para acompanhar **licenças ambientais, condicionantes, prazos e entregas** de cada empreendimento.

## O que já faz (versão 0.1)

- **Empreendimentos**: cadastro do cliente (nome, razão social, CNPJ/CPF, município, atividade, contato).
- **Licenças** de cada empreendimento: tipo, número, órgão, processo, emissão, validade e prazo para pedir renovação
  (120 dias antes do vencimento por padrão, ajustável por licença).
- **Condicionantes** de cada licença: item, descrição, periodicidade, próximo prazo, responsável e andamento.
- **Registro de entregas** com data e protocolo. Se a condicionante é periódica, o próximo prazo é calculado sozinho;
  se é única, ela fica concluída. Cada licença mostra o histórico de entregas, marcando as feitas com atraso.
- **Painel de prazos**: condicionantes vencidas, vencendo nos próximos 30 dias (ajustável) e licenças para renovar.
- **Lista de condicionantes** com filtros por situação, empreendimento e responsável.
- **Cópia de segurança**: baixar e restaurar todos os dados em um arquivo.

## Como abrir

Basta abrir o arquivo `index.html` no navegador. Não precisa instalar nada.

> **Importante nesta versão:** os dados ficam salvos **só no navegador do computador onde foram digitados**.
> Use *Configurações → Baixar cópia* para guardar ou levar os dados para outro computador.
> Um servidor com login e dados compartilhados entre pessoas é o próximo passo.

## Para quem programa

- HTML, CSS e JavaScript puros, sem etapa de compilação.
- `js/regras.js`: regras de prazo e situação (sem dependência de tela, testadas).
- `js/dados.js`: único lugar que sabe onde os dados ficam. Para trocar o `localStorage` por uma API
  (ou pela plataforma Urbiverso), reescreva só este arquivo mantendo as mesmas funções.
- `js/app.js`: telas. `js/exemplo.js`: dados fictícios.
- Testes: `npm test` (precisa do Node 18 ou mais novo).
