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

  /** Exemplo do módulo Financeiro: dois loteamentos fictícios com contratos, medições, taxas e compensações. */
  function carregarFinanceiro() {
    var a = D.salvar('empreendimentos', {
      nome: 'Loteamento Jardim das Águas (exemplo)', municipio: 'Brasília', uf: 'DF', atividade: 'Parcelamento do solo urbano',
      vgv: 180000000, cffCaucionado: 22000000, cffDesembolsado: '', area: 420000, observacoes: 'Exemplo fictício.'
    });
    var b = D.salvar('empreendimentos', {
      nome: 'Residencial Vale Verde (exemplo)', municipio: 'Brasília', uf: 'DF', atividade: 'Parcelamento do solo urbano',
      vgv: 95000000, cffCaucionado: 12500000, cffDesembolsado: 11800000, area: 210000, observacoes: 'Exemplo fictício.'
    });
    var hoje = R.hojeTexto();
    function mes(n) { return R.somarMeses(hoje, n); }
    function arred(v) { return Math.round(v * 100) / 100; }

    // [empreendimento, nº, fornecedor, programa, natureza, ato, unidade, qtd, valor, início (meses a partir de hoje), parcelas, status]
    var contratos = [
      [a, '001/24', 'Fauna Viva Consultoria', 'Monitoramento de fauna', 'condicionante', 'LI', 'campanha', 4, 92000, -14, 4, 'vigente'],
      [a, '014/25', 'Fauna Viva Consultoria', 'Afugentamento e resgate de fauna', 'programa_obra', 'FAUNA', 'mês', 6, 147000, -4, 6, 'vigente'],
      [b, '022/24', 'BioCampo Ambiental', 'Monitoramento de fauna', 'condicionante', 'LI', 'campanha', 4, 104000, -12, 4, 'encerrado'],
      [a, '003/24', 'Verde Corte Florestal', 'Supressão vegetal', 'programa_obra', 'ASV', 'ha', 38, 285000, -9, 6, 'vigente'],
      [b, '019/24', 'Mata Nativa Serviços', 'Supressão vegetal', 'programa_obra', 'ASV', 'ha', 15, 127500, -13, 3, 'encerrado'],
      [a, '008/25', 'Raiz Forte Recuperação', 'Recuperação de áreas degradadas (PRAD)', 'condicionante', 'LO', 'm²', 25000, 212500, -2, 5, 'vigente'],
      [a, '005/24', 'Gestão Eco Engenharia', 'Gestão ambiental de obra', 'programa_obra', 'LI', 'mês', 18, 324000, -10, 18, 'vigente'],
      [b, '021/24', 'Gestão Eco Engenharia', 'Gestão ambiental de obra', 'programa_obra', 'LI', 'mês', 12, 198000, -12, 12, 'vigente'],
      [a, '002/23', 'Estudos Cerrado Ltda.', 'EIA/RIMA', 'estudos', 'LP', 'verba (valor global)', '', 186000, -26, 3, 'encerrado'],
      [b, '017/23', 'Estudos Cerrado Ltda.', 'RIAC / RCA / PCA (estudos)', 'estudos', 'LP', 'verba (valor global)', '', 98000, -24, 2, 'encerrado'],
      [a, '011/25', 'Hidro Análises', 'Monitoramento de recursos hídricos', 'condicionante', 'OUTORGA', 'campanha', 8, 52000, -3, 8, 'vigente'],
      [b, '030/25', 'Erosão Zero Engenharia', 'Controle de processos erosivos', 'emergencia', 'AA', 'verba (valor global)', '', 68000, -1, 2, 'vigente']
    ];
    contratos.forEach(function (x, i) {
      var c = D.salvar('contratos', {
        empreendimentoId: x[0].id, numero: x[1], fornecedor: x[2], programa: x[3], natureza: x[4], ato: x[5], unidade: x[6],
        quantidade: x[7], valor: x[8], inicio: mes(x[9]), fim: mes(x[9] + x[10]), status: x[11], objeto: x[3] + ' - ' + x[0].nome
      });
      var n = x[10], parcela = arred(x[8] / n);
      for (var p = 0; p < n; p++) {
        var prevista = mes(x[9] + p + 1);
        var m = { contratoId: c.id, numero: String(p + 1), dataPrevista: prevista, valorPrevisto: parcela, quantidadePrevista: x[7] ? x[7] / n : '' };
        var passou = prevista < hoje;
        if (passou || x[11] === 'encerrado') {
          var medido = arred(parcela * (i % 3 === 0 && p === 1 ? 0.95 : 1));
          Object.assign(m, { dataMedicao: prevista, valorMedido: medido, quantidade: m.quantidadePrevista, dataLiberacao: R.somarDias(prevista, 3) });
          var recente = R.somarMeses(prevista, 1) >= hoje;
          if (!recente || x[11] === 'encerrado') {
            Object.assign(m, { nfNumero: String(1000 + i * 20 + p), nfData: R.somarDias(prevista, 5), nfValor: medido,
              nfVencimento: R.somarDias(prevista, 20), dataPagamento: R.somarDias(prevista, 18), valorPago: medido });
          } else if (i % 2) {
            Object.assign(m, { nfNumero: String(1000 + i * 20 + p), nfData: R.somarDias(prevista, 5), nfValor: medido, nfVencimento: R.somarDias(prevista, 25) });
          }
        }
        D.salvar('medicoes', m);
      }
    });

    // Taxas, publicações e outras despesas: [empreendimento, descrição, natureza, ato, favorecido, valor, meses, pago?]
    var despesas = [
      [a, 'Taxa de análise da Licença Prévia', 'taxa', 'LP', 'Brasília Ambiental', 38650.40, -24, true],
      [a, 'Publicação do pedido de LP no DODF', 'publicacao', 'LP', 'DODF', 1180, -24, true],
      [a, 'Publicação do pedido de LP em jornal', 'publicacao', 'LP', 'Jornal de grande circulação', 2950, -24, true],
      [a, 'Taxa de análise da Licença de Instalação', 'taxa', 'LI', 'Brasília Ambiental', 41230.10, -15, true],
      [a, 'Publicação da concessão da LI (DODF e jornal)', 'publicacao', 'LI', 'DODF', 4200, -14, true],
      [a, 'Taxa de análise da ASV', 'taxa', 'ASV', 'Brasília Ambiental', 6840, -11, true],
      [a, 'Autorização de resgate de fauna', 'taxa', 'FAUNA', 'Brasília Ambiental', 1200, -5, true],
      [a, 'Taxa de análise da Licença de Operação', 'taxa', 'LO', 'Brasília Ambiental', 43100, 2, false],
      [a, 'Publicação do pedido de LO', 'publicacao', 'LO', 'DODF', 4300, 2, false],
      [b, 'Taxa de análise da LAS', 'taxa', 'LAS', 'Brasília Ambiental', 21500, -20, true],
      [b, 'Publicação da LAS (DODF e jornal)', 'publicacao', 'LAS', 'DODF', 3900, -20, true],
      [b, 'Taxa da Autorização Ambiental emergencial (erosão)', 'emergencia', 'AA', 'Brasília Ambiental', 3150, -1, true],
      [b, 'Outorga prévia de poço', 'taxa', 'OUTORGA', 'Adasa', 980, -6, true],
      [b, 'Auto de infração (deposição de resíduos)', 'multa', 'GERAL', 'Brasília Ambiental', 15000, 1, false]
    ];
    despesas.forEach(function (x) {
      var venc = mes(x[6]);
      D.salvar('despesas', { empreendimentoId: x[0].id, descricao: x[1], natureza: x[2], ato: x[3], favorecido: x[4], valor: x[5],
        vencimento: venc, dataPagamento: x[7] ? R.somarDias(venc, -2) : '', documento: x[2] === 'publicacao' ? '' : 'DAR' });
    });

    // Compensações
    var k1 = D.salvar('compensacoes', {
      empreendimentoId: a.id, tipo: 'florestal', instrumento: 'TCCF - Termo de Compromisso de Compensação Florestal', numero: '07/2024',
      processo: '00391-00000001/2024-11', ato: 'ASV', formaCumprimento: 'Pagamento em dinheiro', dataAssinatura: mes(-10),
      valorOriginal: 714271.15, dataBase: mes(-10), indice: 'INPC', valorAtualizado: 742842, dataAtualizacao: mes(-1),
      prazo: mes(14), situacao: 'em_cumprimento', descricao: 'Compensação florestal pela supressão de 38 ha de cerrado.'
    });
    for (var p = 0; p < 4; p++) {
      var v = mes(-9 + p * 6);
      D.salvar('despesas', { compensacaoId: k1.id, empreendimentoId: a.id, descricao: 'Parcela ' + (p + 1) + '/4', valor: 185710.50,
        vencimento: v, favorecido: 'Brasília Ambiental', documento: 'DAR', dataPagamento: v < hoje ? v : '' });
    }
    var k2 = D.salvar('compensacoes', {
      empreendimentoId: a.id, tipo: 'ambiental', instrumento: 'TCCA - Termo de Compromisso de Compensação Ambiental', numero: '13/2024',
      ato: 'LI', formaCumprimento: 'Regularização fundiária de UC', dataAssinatura: mes(-14), valorOriginal: 842666.71, dataBase: mes(-20),
      indice: 'IPCA-E', valorAtualizado: 912000, dataAtualizacao: mes(-1), prazo: mes(10), situacao: 'em_cumprimento',
      descricao: '50% para regularização fundiária de Unidade de Conservação.'
    });
    D.salvar('despesas', { compensacaoId: k2.id, empreendimentoId: a.id, descricao: 'Primeira metade', valor: 456000, vencimento: mes(-6),
      dataPagamento: mes(-6), favorecido: 'Brasília Ambiental' });
    D.salvar('despesas', { compensacaoId: k2.id, empreendimentoId: a.id, descricao: 'Segunda metade', valor: 456000, vencimento: mes(6),
      favorecido: 'Brasília Ambiental' });
    D.salvar('compensacoes', {
      empreendimentoId: b.id, tipo: 'florestal', instrumento: 'TCCF - Termo de Compromisso de Compensação Florestal', numero: '',
      ato: 'ASV', formaCumprimento: 'Plantio de mudas', valorOriginal: 260000, dataBase: mes(-2), indice: 'INPC',
      prazo: mes(24), situacao: 'a_assinar', descricao: 'Plantio de 4.000 mudas nativas (valor estimado).'
    });
  }

  raiz.TatuExemplo = { carregar: carregarExemplo, carregarFinanceiro: carregarFinanceiro };
})(this);
