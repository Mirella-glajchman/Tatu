/*
 * TATU - Dados fictícios para experimentar o sistema.
 * As datas são calculadas a partir de hoje, para o painel sempre ter o que mostrar.
 */
(function (raiz) {
  'use strict';
  var R = raiz.TatuRegras;
  var D = raiz.TatuDados;

  function emDias(n) { return R.somarDias(R.hojeTexto(), n); }

  function carregarExemplo() {
    var e1 = D.salvar('empreendimentos', {
      nome: 'Fazenda Boa Vista', razaoSocial: 'Agropecuária Boa Vista Ltda.', cnpj: '12.345.678/0001-90',
      municipio: 'Rio Verde', uf: 'GO', atividade: 'Criação de bovinos e cultivo de soja',
      contato: 'João Silva (64) 99999-0000', observacoes: 'Exemplo fictício.'
    });
    var e2 = D.salvar('empreendimentos', {
      nome: 'Posto Estrela', razaoSocial: 'Auto Posto Estrela Eireli', cnpj: '98.765.432/0001-10',
      municipio: 'Campinas', uf: 'SP', atividade: 'Comércio varejista de combustíveis',
      contato: 'Maria Souza (19) 98888-0000', observacoes: 'Exemplo fictício.'
    });

    var l1 = D.salvar('licencas', {
      empreendimentoId: e1.id, tipo: 'LO - Licença de Operação', numero: 'LO 1234/2023', orgao: 'SEMAD-GO',
      processo: '2023.000.123', emissao: emDias(-900), validade: emDias(100), antecedenciaRenovacao: 120
    });
    var l2 = D.salvar('licencas', {
      empreendimentoId: e1.id, tipo: 'Outorga de uso de recursos hídricos', numero: 'Outorga 567/2022',
      orgao: 'SEMAD-GO', emissao: emDias(-1200), validade: emDias(600), antecedenciaRenovacao: 90
    });
    var l3 = D.salvar('licencas', {
      empreendimentoId: e2.id, tipo: 'LO - Licença de Operação', numero: 'LO 89/2024', orgao: 'CETESB',
      processo: '45/2024', emissao: emDias(-400), validade: emDias(1400), antecedenciaRenovacao: 120
    });

    var conds = [
      { licencaId: l1.id, item: '1', descricao: 'Apresentar relatório de monitoramento de efluentes.',
        periodicidade: 'semestral', proximoPrazo: emDias(-5), responsavel: 'Mirella', status: 'em_andamento' },
      { licencaId: l1.id, item: '2', descricao: 'Manter cortina vegetal no entorno das instalações.',
        periodicidade: 'permanente', responsavel: 'Cliente', status: 'pendente' },
      { licencaId: l1.id, item: '3', descricao: 'Enviar relatório anual de atividades (RAA).',
        periodicidade: 'anual', proximoPrazo: emDias(20), responsavel: 'Mirella', status: 'pendente' },
      { licencaId: l2.id, item: '1', descricao: 'Enviar leituras do hidrômetro.',
        periodicidade: 'trimestral', proximoPrazo: emDias(12), responsavel: 'Cliente', status: 'pendente' },
      { licencaId: l3.id, item: '1', descricao: 'Apresentar laudo de estanqueidade dos tanques.',
        periodicidade: 'anual', proximoPrazo: emDias(75), responsavel: 'Equipe técnica', status: 'pendente' },
      { licencaId: l3.id, item: '2', descricao: 'Comprovar destinação dos resíduos oleosos (MTR).',
        periodicidade: 'mensal', proximoPrazo: emDias(-2), responsavel: 'Mirella', status: 'pendente' }
    ];
    conds.forEach(function (c) { D.salvar('condicionantes', c); });
  }

  raiz.TatuExemplo = { carregar: carregarExemplo };
})(this);
