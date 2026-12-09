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

  /** Exemplo do módulo Financeiro: dois loteamentos fictícios com contratos e medições. */
  function carregarFinanceiro() {
    var a = D.salvar('empreendimentos', {
      nome: 'Loteamento Jardim das Águas (exemplo)', municipio: 'Goiânia', uf: 'GO', atividade: 'Parcelamento do solo urbano',
      vgv: 180000000, cffCaucionado: 22000000, cffDesembolsado: '', area: 420000, observacoes: 'Exemplo fictício.'
    });
    var b = D.salvar('empreendimentos', {
      nome: 'Residencial Vale Verde (exemplo)', municipio: 'Anápolis', uf: 'GO', atividade: 'Parcelamento do solo urbano',
      vgv: 95000000, cffCaucionado: 12500000, cffDesembolsado: 11800000, area: 210000, observacoes: 'Exemplo fictício.'
    });
    var ano = new Date().getFullYear();
    function data(mesesAtras) {
      var d = new Date(); d.setDate(10); d.setMonth(d.getMonth() - mesesAtras);
      return R.escreverData(d);
    }
    var contratos = [
      [a, '001/' + (ano - 1), 'Fauna Viva Consultoria', 'Monitoramento de fauna', 'LI', 'campanha', 4, 92000, 14, 'vigente'],
      [a, '014/' + ano, 'Fauna Viva Consultoria', 'Monitoramento de fauna', 'Obra', 'campanha', 6, 147000, 6, 'vigente'],
      [b, '022/' + (ano - 1), 'BioCampo Ambiental', 'Monitoramento de fauna', 'Obra', 'campanha', 4, 104000, 12, 'encerrado'],
      [a, '003/' + (ano - 1), 'Verde Corte Florestal', 'Supressão vegetal', 'Obra', 'ha', 38, 285000, 11, 'vigente'],
      [b, '019/' + (ano - 1), 'Mata Nativa Serviços', 'Supressão vegetal', 'Obra', 'ha', 15, 127500, 13, 'encerrado'],
      [a, '008/' + ano, 'Raiz Forte Recuperação', 'Recuperação de áreas degradadas (PRAD)', 'Pós-obra', 'm²', 25000, 212500, 3, 'vigente'],
      [b, '030/' + ano, 'Raiz Forte Recuperação', 'Recuperação de áreas degradadas (PRAD)', 'Pós-obra', 'm²', 12000, 96000, 2, 'em_contratacao'],
      [a, '005/' + (ano - 1), 'Gestão Eco Engenharia', 'Gestão ambiental de obra', 'Obra', 'mês', 18, 324000, 10, 'vigente'],
      [b, '021/' + (ano - 1), 'Gestão Eco Engenharia', 'Gestão ambiental de obra', 'Obra', 'mês', 12, 198000, 12, 'vigente'],
      [a, '002/' + (ano - 2), 'Estudos Cerrado Ltda.', 'Estudos e projetos', 'LP', 'verba (valor global)', '', 186000, 26, 'encerrado'],
      [b, '017/' + (ano - 2), 'Estudos Cerrado Ltda.', 'Estudos e projetos', 'LP', 'verba (valor global)', '', 142000, 24, 'encerrado'],
      [a, '011/' + ano, 'Hidro Análises', 'Monitoramento de recursos hídricos', 'LO', 'campanha', 8, 52000, 4, 'vigente']
    ];
    contratos.forEach(function (x, i) {
      var c = D.salvar('contratos', {
        empreendimentoId: x[0].id, numero: x[1], fornecedor: x[2], programa: x[3], fase: x[4], unidade: x[5],
        quantidade: x[6], valor: x[7], inicio: data(x[8]), status: x[9], objeto: x[3] + ' - ' + x[0].nome
      });
      // Medições mensais fictícias: avança mais nos contratos antigos.
      var parcelas = x[9] === 'encerrado' ? 4 : x[9] === 'em_contratacao' ? 0 : Math.min(4, Math.max(1, Math.floor(x[8] / 4)));
      var qtdParcela = x[6] ? x[6] / 4 : '';
      for (var p = 0; p < parcelas; p++) {
        D.salvar('medicoes', {
          contratoId: c.id, numero: String(p + 1), data: data(Math.max(0, x[8] - (p + 1) * 3)),
          quantidade: qtdParcela, valor: Math.round(x[7] / 4 * 100) / 100,
          situacao: p < parcelas - 1 || x[9] === 'encerrado' ? 'paga' : (i % 2 ? 'aprovada' : 'em_analise')
        });
      }
    });
  }

  raiz.TatuExemplo = { carregar: carregarExemplo, carregarFinanceiro: carregarFinanceiro };
})(this);
