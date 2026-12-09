/*
 * TATU - Regras do módulo Financeiro do meio ambiente.
 *
 * Reúne todos os custos ambientais de um empreendimento imobiliário. O orçamento geral
 * da empresa (orçado × realizado) fica no app de Orçamento, não aqui.
 *
 * Origens de custo:
 *  - Contrato (com fornecedor) e suas medições:
 *      prevista -> medida -> liberada -> nota fiscal -> paga. O pagamento abate o saldo devedor.
 *  - Despesa avulsa: taxa/preço público, publicação, multa, emergência, parcela de compensação...
 *  - Compensação ambiental ou florestal: obrigação gerada pelo licenciamento; os pagamentos
 *    dela são despesas avulsas ligadas a ela (compensacaoId).
 *
 * Toda origem é classificada por: empreendimento, natureza da despesa, ato autorizativo,
 * fase do empreendimento e programa ambiental.
 *
 * Sem dependência de tela: funciona no navegador (window.TatuFinanceiroRegras) e no Node (testes).
 */
(function (raiz) {
  'use strict';

  // ---------- Listas de classificação ----------

  /** Natureza da despesa: a resposta para "isto é custo de quê?". */
  var NATUREZAS = [
    { valor: 'taxa', rotulo: 'Taxas e preços públicos do licenciamento' },
    { valor: 'publicacao', rotulo: 'Publicações (DODF e jornal)' },
    { valor: 'estudos', rotulo: 'Estudos e projetos para o licenciamento' },
    { valor: 'condicionante', rotulo: 'Atendimento a condicionantes' },
    { valor: 'programa_obra', rotulo: 'Execução de programa ambiental de obra' },
    { valor: 'compensacao_ambiental', rotulo: 'Compensação ambiental' },
    { valor: 'compensacao_florestal', rotulo: 'Compensação florestal' },
    { valor: 'emergencia', rotulo: 'Emergência (autorização ou ação emergencial)' },
    { valor: 'multa', rotulo: 'Multas, autos de infração e TAC' },
    { valor: 'gestao', rotulo: 'Gestão, consultoria e equipe ambiental' },
    { valor: 'outros', rotulo: 'Outros' }
  ];

  /**
   * Atos autorizativos e serviços do Brasília Ambiental e de outros órgãos no DF.
   * Fonte: Carta de Serviços do Brasília Ambiental e Decreto distrital 36.992/2015 (preços públicos).
   */
  var ATOS = [
    { valor: 'CP', rotulo: 'Consulta Prévia', fase: 'planejamento' },
    { valor: 'LP', rotulo: 'LP - Licença Prévia', fase: 'planejamento' },
    { valor: 'LI', rotulo: 'LI - Licença de Instalação', fase: 'instalacao' },
    { valor: 'LO', rotulo: 'LO - Licença de Operação', fase: 'operacao' },
    { valor: 'LAS', rotulo: 'LAS - Licença Ambiental Simplificada', fase: 'instalacao' },
    { valor: 'LAC', rotulo: 'Licenciamento corretivo (LIC / LOC)', fase: 'instalacao' },
    { valor: 'AA', rotulo: 'AA - Autorização Ambiental (inclui obras emergenciais)', fase: 'instalacao' },
    { valor: 'ASV', rotulo: 'ASV - Autorização de Supressão de Vegetação', fase: 'instalacao' },
    { valor: 'CORTE', rotulo: 'Autorização de corte ou poda de árvores isoladas', fase: 'instalacao' },
    { valor: 'FAUNA', rotulo: 'Autorização de fauna (coleta, captura, transporte, resgate, monitoramento)', fase: 'instalacao' },
    { valor: 'PRAD', rotulo: 'Autorização para execução de PRAD', fase: 'operacao' },
    { valor: 'UC', rotulo: 'Autorização ou anuência em Unidade de Conservação', fase: 'planejamento' },
    { valor: 'OUTORGA', rotulo: 'Outorga de uso de recursos hídricos (Adasa)', fase: 'instalacao' },
    { valor: 'RENOV', rotulo: 'Renovação, prorrogação ou retificação de licença', fase: '' },
    { valor: 'DISPENSA', rotulo: 'Dispensa de licenciamento', fase: 'planejamento' },
    { valor: 'OUTRO_ORGAO', rotulo: 'Ato de outro órgão (IPHAN, Ibama etc.)', fase: '' },
    { valor: 'GERAL', rotulo: 'Geral / não ligado a um ato específico', fase: '' }
  ];

  var FASES = [
    { valor: 'planejamento', rotulo: 'Planejamento e projeto (LP)' },
    { valor: 'instalacao', rotulo: 'Instalação e obra (LI)' },
    { valor: 'operacao', rotulo: 'Operação e pós-obra (LO)' },
    { valor: 'geral', rotulo: 'Geral' }
  ];

  var UNIDADES = ['m²', 'ha', 'campanha', 'mês', 'relatório', 'unidade', 'muda', 'km', 'diária', 'verba (valor global)'];

  var PROGRAMAS_SUGERIDOS = [
    'PBA - Plano Básico Ambiental', 'PCA - Plano de Controle Ambiental', 'Monitoramento de fauna',
    'Afugentamento e resgate de fauna', 'Supressão vegetal', 'Inventário florestal', 'Recuperação de áreas degradadas (PRAD)',
    'Gestão ambiental de obra', 'Controle de processos erosivos', 'Monitoramento de recursos hídricos',
    'Gerenciamento de resíduos da construção (PGRCC)', 'Educação ambiental', 'Comunicação social',
    'Arqueologia e patrimônio', 'Plantio compensatório', 'EIA/RIMA', 'RIAC / RCA / PCA (estudos)'
  ];

  var STATUS_CONTRATO = { em_contratacao: 'Em contratação', vigente: 'Vigente', encerrado: 'Encerrado' };

  var ETAPAS_MEDICAO = [
    { valor: 'prevista', rotulo: 'Prevista' },
    { valor: 'medida', rotulo: 'Medida' },
    { valor: 'liberada', rotulo: 'Liberada' },
    { valor: 'faturada', rotulo: 'Nota fiscal recebida' },
    { valor: 'paga', rotulo: 'Paga' }
  ];

  var TIPOS_COMPENSACAO = { ambiental: 'Compensação ambiental', florestal: 'Compensação florestal' };
  var INSTRUMENTOS = ['TCCA - Termo de Compromisso de Compensação Ambiental', 'TCCF - Termo de Compromisso de Compensação Florestal',
    'TCA - Termo de Compromisso Ambiental', 'TC - Termo de Compromisso', 'Condicionante de licença', 'Outro'];
  var FORMAS_CUMPRIMENTO = ['Pagamento em dinheiro', 'Plantio de mudas', 'Regularização fundiária de UC', 'Doação de área',
    'Execução de obras ou serviços', 'Aquisição de bens', 'Misto'];
  var INDICES = ['IPCA-E', 'IPCA', 'INPC', 'IGP-M', 'Sem correção', 'Outro'];
  var SITUACOES_COMPENSACAO = { a_assinar: 'A assinar', em_cumprimento: 'Assinado / em cumprimento', quitada: 'Quitada / cumprida', cancelada: 'Cancelada' };

  function rotulo(lista, valor) {
    var x = lista.find(function (i) { return i.valor === valor; });
    return x ? x.rotulo : (valor || '');
  }

  function faseDoAto(ato) {
    var a = ATOS.find(function (x) { return x.valor === ato; });
    return (a && a.fase) || 'geral';
  }

  // ---------- Números ----------

  function arred(v) { return Math.round(v * 100) / 100; }

  /** Lê valores como "R$ 1.234,56", "1234,56", "1234.56" ou número. */
  function lerValor(v) {
    if (typeof v === 'number') return isNaN(v) ? 0 : v;
    var t = String(v == null ? '' : v).replace(/R\$|\s/g, '');
    if (!t) return 0;
    var negativo = /^\(.*\)$/.test(t) || t.indexOf('-') === 0;
    t = t.replace(/[()\-]/g, '');
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, '');
    var n = parseFloat(t);
    if (isNaN(n)) return 0;
    return negativo ? -n : n;
  }

  function formatarMoeda(v) {
    return 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function formatarNumero(v, casas) {
    return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas == null ? 2 : casas });
  }
  function formatarPercentual(v, casas) {
    if (v == null || !isFinite(v)) return '—';
    var c = casas == null ? 1 : casas;
    return (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }) + '%';
  }

  function soma(lista, fn) {
    return arred(lista.reduce(function (a, x) { return a + (fn ? fn(x) : lerValor(x)); }, 0));
  }

  // ---------- Medições ----------

  /** Etapa atual da medição, deduzida do que já foi preenchido. */
  function etapaMedicao(m) {
    if (m.dataPagamento) return 'paga';
    if (m.nfNumero) return 'faturada';
    if (m.dataLiberacao) return 'liberada';
    if (lerValor(m.valorMedido)) return 'medida';
    return 'prevista';
  }

  /** Valor efetivamente pago na medição (o informado; senão o da NF; senão o medido). */
  function valorPagoMedicao(m) {
    if (!m.dataPagamento) return 0;
    return lerValor(m.valorPago) || lerValor(m.nfValor) || lerValor(m.valorMedido) || lerValor(m.valorPrevisto);
  }

  /** Valor que a medição representa hoje: pago > NF > medido > previsto. */
  function valorAtualMedicao(m) {
    return valorPagoMedicao(m) || lerValor(m.nfValor) || lerValor(m.valorMedido) || lerValor(m.valorPrevisto);
  }

  /** Data em que a medição pesa no caixa: pagamento, ou vencimento da NF, ou previsão. */
  function dataCaixaMedicao(m) {
    return m.dataPagamento || m.nfVencimento || m.dataPrevista || m.dataMedicao || '';
  }

  /** Gera o cronograma de medições previstas: parcelas iguais (a última ajusta os centavos). */
  function gerarPrevisao(contrato, parcelas, primeiraData, intervaloMeses, somarMeses) {
    var total = lerValor(contrato.valor), n = Math.max(1, parcelas | 0);
    var qtd = lerValor(contrato.quantidade);
    var base = Math.floor(total / n * 100) / 100;
    var lista = [];
    for (var i = 0; i < n; i++) {
      lista.push({
        contratoId: contrato.id, numero: String(i + 1),
        dataPrevista: somarMeses(primeiraData, i * (intervaloMeses || 1)),
        valorPrevisto: i === n - 1 ? arred(total - base * (n - 1)) : base,
        quantidadePrevista: qtd ? arred(qtd / n) : ''
      });
    }
    return lista;
  }

  // ---------- Resumos ----------

  function resumoContrato(c, medicoes) {
    var ms = medicoes.filter(function (m) { return m.contratoId === c.id; });
    var valor = lerValor(c.valor), qtd = lerValor(c.quantidade);
    var medido = soma(ms, function (m) { return lerValor(m.valorMedido); });
    var qtdMedida = soma(ms, function (m) { return lerValor(m.quantidade); });
    var pago = soma(ms, valorPagoMedicao);
    var aPagar = soma(ms.filter(function (m) { return !m.dataPagamento && (m.dataLiberacao || m.nfNumero); }),
      function (m) { return lerValor(m.nfValor) || lerValor(m.valorMedido); });
    var previsto = soma(ms, function (m) { return lerValor(m.valorPrevisto); });
    return {
      contratado: valor, quantidade: qtd, previsto: previsto, medido: medido, quantidadeMedida: qtdMedida, pago: pago,
      aPagar: aPagar,
      saldoDevedor: arred(valor - pago),
      saldoAMedir: arred(valor - medido),
      semPrevisao: arred(valor - previsto),
      percentualPago: valor ? pago / valor : null,
      percentualMedido: valor ? medido / valor : null,
      custoUnitario: qtd ? valor / qtd : null,
      custoUnitarioMedido: qtdMedida ? medido / qtdMedida : null,
      medicoes: ms
    };
  }

  function resumoCompensacao(comp, despesas) {
    var ds = despesas.filter(function (d) { return d.compensacaoId === comp.id; });
    var valor = lerValor(comp.valorAtualizado) || lerValor(comp.valorOriginal);
    var pago = soma(ds.filter(function (d) { return d.dataPagamento; }), function (d) { return lerValor(d.valorPago) || lerValor(d.valor); });
    var programado = soma(ds.filter(function (d) { return !d.dataPagamento; }), function (d) { return lerValor(d.valor); });
    var correcao = lerValor(comp.valorAtualizado) && lerValor(comp.valorOriginal)
      ? lerValor(comp.valorAtualizado) / lerValor(comp.valorOriginal) - 1 : null;
    return {
      valor: valor, pago: pago, programado: programado, correcao: correcao,
      saldo: comp.situacao === 'cancelada' ? 0 : arred(valor - pago),
      percentualPago: valor ? pago / valor : null, pagamentos: ds
    };
  }

  /** Classificação de uma compensação, no formato usado pela análise. */
  function classeCompensacao(c) {
    return Object.assign({}, c, { natureza: c.tipo === 'florestal' ? 'compensacao_florestal' : 'compensacao_ambiental' });
  }

  /**
   * Transforma tudo em "lançamentos de custo" com a mesma classificação, para a análise.
   * Cada lançamento: { origem, origemId, empreendimentoId, natureza, ato, fase, programa, compromisso, pago, descricao }
   *  - compromisso: quanto aquela origem vai custar (valor do contrato, da despesa, da compensação)
   *  - pago: quanto já saiu do caixa
   * Contratos em contratação e compensações canceladas ficam de fora.
   */
  function lancamentos(dados) {
    var contratos = dados.contratos || [], medicoes = dados.medicoes || [];
    var despesas = dados.despesas || [], compensacoes = dados.compensacoes || [];
    var compPorId = {};
    compensacoes.forEach(function (c) { compPorId[c.id] = c; });
    var lista = [];

    function classe(x, extra) {
      return Object.assign({
        empreendimentoId: x.empreendimentoId || '', natureza: x.natureza || 'outros',
        ato: x.ato || 'GERAL', fase: x.fase || faseDoAto(x.ato), programa: x.programa || ''
      }, extra);
    }

    contratos.forEach(function (c) {
      if (c.status === 'em_contratacao') return;
      var r = resumoContrato(c, medicoes);
      lista.push(classe(c, { origem: 'contrato', origemId: c.id, compromisso: r.contratado, pago: r.pago,
        descricao: (c.numero ? 'Contrato ' + c.numero + ' · ' : '') + (c.fornecedor || '') }));
    });

    compensacoes.forEach(function (c) {
      if (c.situacao === 'cancelada') return;
      var r = resumoCompensacao(c, despesas);
      lista.push(classe(classeCompensacao(c), { origem: 'compensacao', origemId: c.id, compromisso: r.valor, pago: r.pago,
        descricao: c.instrumento || '' }));
    });

    despesas.forEach(function (d) {
      if (d.compensacaoId && compPorId[d.compensacaoId]) return; // já contada na compensação
      var pago = d.dataPagamento ? (lerValor(d.valorPago) || lerValor(d.valor)) : 0;
      lista.push(classe(d, { origem: 'despesa', origemId: d.id, compromisso: lerValor(d.valor), pago: pago, descricao: d.descricao || '' }));
    });
    return lista;
  }

  function passaFiltro(x, filtros) {
    return Object.keys(filtros || {}).every(function (k) { return !filtros[k] || x[k] === filtros[k]; });
  }

  function totais(lista) {
    var t = { compromisso: soma(lista, function (x) { return x.compromisso; }), pago: soma(lista, function (x) { return x.pago; }) };
    t.saldo = arred(t.compromisso - t.pago);
    t.quantidade = lista.length;
    return t;
  }

  /** Compromisso, pago e saldo agrupados por um campo (natureza, ato, fase, programa, empreendimentoId). */
  function agrupar(lista, campo) {
    var g = {};
    lista.forEach(function (x) {
      var k = x[campo] || '';
      if (!g[k]) g[k] = { chave: k, itens: 0, compromisso: 0, pago: 0 };
      g[k].itens++; g[k].compromisso += x.compromisso; g[k].pago += x.pago;
    });
    return Object.keys(g).map(function (k) {
      var x = g[k];
      x.compromisso = arred(x.compromisso); x.pago = arred(x.pago); x.saldo = arred(x.compromisso - x.pago);
      return x;
    }).sort(function (a, b) { return b.compromisso - a.compromisso; });
  }

  /**
   * Cronograma de desembolso mês a mês ('AAAA-MM'): pago (o que saiu) e previsto (o que ainda vai sair).
   * Previsto: medições não pagas pela previsão/vencimento da NF; despesas não pagas pelo vencimento.
   */
  function cronograma(dados, filtros, deMes, ateMes) {
    var meses = {};
    function mes(data) { return String(data || '').slice(0, 7); }
    function add(m, campo, v) {
      if (!m || m < deMes || m > ateMes) return;
      meses[m] = meses[m] || { mes: m, pago: 0, previsto: 0 };
      meses[m][campo] += v;
    }
    function passa(x) {
      return passaFiltro(Object.assign({}, x, { ato: x.ato || 'GERAL', fase: x.fase || faseDoAto(x.ato) }), filtros);
    }
    var contratos = {}, comps = {};
    (dados.contratos || []).forEach(function (c) { contratos[c.id] = c; });
    (dados.compensacoes || []).forEach(function (c) { comps[c.id] = c; });
    (dados.medicoes || []).forEach(function (m) {
      var c = contratos[m.contratoId];
      if (!c || c.status === 'em_contratacao' || !passa(c)) return;
      if (m.dataPagamento) add(mes(m.dataPagamento), 'pago', valorPagoMedicao(m));
      else add(mes(dataCaixaMedicao(m)), 'previsto', valorAtualMedicao(m));
    });
    (dados.despesas || []).forEach(function (d) {
      var base = d.compensacaoId && comps[d.compensacaoId] ? classeCompensacao(comps[d.compensacaoId]) : d;
      if (!passa(base)) return;
      if (d.dataPagamento) add(mes(d.dataPagamento), 'pago', lerValor(d.valorPago) || lerValor(d.valor));
      else add(mes(d.vencimento), 'previsto', lerValor(d.valor));
    });
    var r = [];
    var y = Number(deMes.slice(0, 4)), mm = Number(deMes.slice(5, 7));
    for (var guarda = 0; guarda < 240; guarda++) {
      var chave = y + '-' + String(mm).padStart(2, '0');
      if (chave > ateMes) break;
      var x = meses[chave] || { mes: chave, pago: 0, previsto: 0 };
      x.pago = arred(x.pago); x.previsto = arred(x.previsto);
      r.push(x);
      mm++; if (mm > 12) { mm = 1; y++; }
    }
    return r;
  }

  /** Indicadores de custo unitário (R$/campanha, R$/ha...) a partir dos contratos. */
  function indicadoresCusto(contratos, filtros) {
    var g = {};
    contratos.filter(function (c) { return passaFiltro(c, filtros); }).forEach(function (c) {
      var qtd = lerValor(c.quantidade), valor = lerValor(c.valor);
      if (!qtd || !valor || !c.unidade || /^verba/.test(c.unidade)) return;
      var chave = (c.programa || '(sem programa)') + '|' + c.unidade;
      if (!g[chave]) g[chave] = { programa: c.programa || '(sem programa)', unidade: c.unidade, contratos: [], valor: 0, quantidade: 0 };
      g[chave].contratos.push({ id: c.id, numero: c.numero, fornecedor: c.fornecedor, custo: valor / qtd, inicio: c.inicio, empreendimentoId: c.empreendimentoId });
      g[chave].valor += valor; g[chave].quantidade += qtd;
    });
    return Object.keys(g).map(function (k) {
      var x = g[k];
      var custos = x.contratos.map(function (c) { return c.custo; });
      return {
        programa: x.programa, unidade: x.unidade, n: custos.length,
        mediaPonderada: x.valor / x.quantidade,
        media: custos.reduce(function (a, b) { return a + b; }, 0) / custos.length,
        minimo: Math.min.apply(null, custos), maximo: Math.max.apply(null, custos),
        contratos: x.contratos
      };
    }).sort(function (a, b) { return a.programa.localeCompare(b.programa, 'pt') || a.unidade.localeCompare(b.unidade, 'pt'); });
  }

  /** Custo ambiental do empreendimento sobre VGV, CFF caucionado, CFF desembolsado e área. */
  function custoEmpreendimento(emp, lista) {
    var t = totais(lista.filter(function (x) { return x.empreendimentoId === emp.id; }));
    var vgv = lerValor(emp.vgv), cff = lerValor(emp.cffCaucionado), cffDes = lerValor(emp.cffDesembolsado), area = lerValor(emp.area);
    return {
      compromisso: t.compromisso, pago: t.pago, saldo: t.saldo,
      vgv: vgv, cff: cff, cffDesembolsado: cffDes, area: area,
      sobreVgv: vgv ? t.compromisso / vgv : null,
      sobreCff: cff ? t.compromisso / cff : null,
      sobreCffDesembolsado: cffDes ? t.compromisso / cffDes : null,
      porM2: area ? t.compromisso / area : null
    };
  }

  // ---------- Importação de planilha (CSV ou células coladas) ----------

  function lerCsv(texto) {
    texto = String(texto || '').replace(/^﻿/, '');
    var primeira = texto.split(/\r?\n/)[0] || '';
    var sep = (primeira.match(/;/g) || []).length >= (primeira.match(/,/g) || []).length ? ';' : ',';
    if (primeira.indexOf('\t') >= 0) sep = '\t';
    var linhas = [], linha = [], campo = '', aspas = false;
    for (var i = 0; i < texto.length; i++) {
      var ch = texto[i];
      if (aspas) {
        if (ch === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
        else if (ch === '"') aspas = false;
        else campo += ch;
      } else if (ch === '"') aspas = true;
      else if (ch === sep) { linha.push(campo); campo = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && texto[i + 1] === '\n') i++;
        linha.push(campo); linhas.push(linha); linha = []; campo = '';
      } else campo += ch;
    }
    if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
    return linhas.filter(function (l) { return l.some(function (c) { return String(c).trim(); }); });
  }

  function normalizar(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  }

  function lerDataBr(t) {
    t = String(t || '').trim();
    var m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : '';
  }

  /** Encontra o código de uma lista a partir do texto da planilha (código ou parte do rótulo). */
  function acharNaLista(lista, texto) {
    var n = normalizar(texto);
    if (!n) return '';
    var x = lista.find(function (i) { return normalizar(i.valor) === n; }) ||
      lista.find(function (i) { return normalizar(i.rotulo).indexOf(n) === 0; }) ||
      lista.find(function (i) { return normalizar(i.rotulo).indexOf(n) >= 0; });
    return x ? x.valor : '';
  }

  var COLUNAS = {
    contratos: {
      numero: ['numero', 'contrato', 'ncontrato'], empreendimento: ['empreendimento'],
      fornecedor: ['fornecedor', 'contratada', 'empresa'], objeto: ['objeto', 'descricao'], programa: ['programa'],
      natureza: ['natureza', 'classificacao', 'tipodedespesa'], ato: ['ato', 'atoautorizativo', 'licenca'], fase: ['fase', 'etapa'],
      unidade: ['unidade', 'un'], quantidade: ['quantidade', 'qtd', 'qtde'],
      valor: ['valor', 'valorcontratado', 'valortotal'], inicio: ['inicio', 'datainicio'], fim: ['fim', 'termino', 'datafim'],
      status: ['status', 'situacao']
    },
    medicoes: {
      contrato: ['contrato', 'ncontrato'], numero: ['medicao', 'numero', 'nmedicao', 'parcela'],
      dataPrevista: ['dataprevista', 'previsao'], valorPrevisto: ['valorprevisto', 'previsto'],
      dataMedicao: ['datamedicao', 'data'], quantidade: ['quantidade', 'qtd', 'qtde'], valorMedido: ['valormedido', 'valor', 'medido'],
      dataLiberacao: ['dataliberacao', 'liberacao', 'liberadaem'],
      nfNumero: ['nf', 'notafiscal', 'nnf', 'numeronf'], nfData: ['datanf', 'emissaonf'], nfValor: ['valornf'],
      nfVencimento: ['vencimento', 'vencimentonf'], dataPagamento: ['datapagamento', 'pagamento', 'pagaem'], valorPago: ['valorpago', 'pago']
    },
    despesas: {
      empreendimento: ['empreendimento'], descricao: ['descricao', 'historico'], natureza: ['natureza', 'classificacao', 'tipodedespesa'],
      ato: ['ato', 'atoautorizativo', 'licenca'], fase: ['fase', 'etapa'], programa: ['programa'],
      favorecido: ['favorecido', 'fornecedor', 'orgao', 'beneficiario'], documento: ['documento', 'guia', 'boleto', 'dar', 'nf'],
      valor: ['valor'], vencimento: ['vencimento', 'data'], dataPagamento: ['datapagamento', 'pagamento', 'pagaem'], valorPago: ['valorpago']
    }
  };

  function lerTabela(texto, mapa, obrigatorios) {
    var linhas = lerCsv(texto);
    if (linhas.length < 2) throw new Error('A planilha está vazia.');
    var pos = {};
    linhas[0].forEach(function (c, i) {
      var n = normalizar(c);
      Object.keys(mapa).forEach(function (campo) { if (pos[campo] == null && mapa[campo].indexOf(n) >= 0) pos[campo] = i; });
    });
    var faltam = obrigatorios.filter(function (o) { return pos[o] == null; });
    if (faltam.length) throw new Error('Não encontrei a(s) coluna(s): ' + faltam.join(', ') + '.');
    return linhas.slice(1).map(function (l) {
      var x = {};
      Object.keys(pos).forEach(function (campo) { x[campo] = String(l[pos[campo]] == null ? '' : l[pos[campo]]).trim(); });
      return x;
    });
  }

  function lerClassificacao(x) {
    x.natureza = acharNaLista(NATUREZAS, x.natureza) || (x.natureza ? 'outros' : '');
    x.ato = acharNaLista(ATOS, x.ato) || (x.ato ? 'OUTRO_ORGAO' : 'GERAL');
    x.fase = acharNaLista(FASES, x.fase) || faseDoAto(x.ato);
  }

  function importarContratos(texto) {
    return lerTabela(texto, COLUNAS.contratos, ['valor']).map(function (x) {
      x.valor = lerValor(x.valor);
      x.quantidade = lerValor(x.quantidade) || '';
      x.inicio = lerDataBr(x.inicio); x.fim = lerDataBr(x.fim);
      lerClassificacao(x);
      if (!x.natureza) x.natureza = 'programa_obra';
      var st = normalizar(x.status);
      x.status = st.indexOf('encerr') === 0 ? 'encerrado' : st === 'emcontratacao' ? 'em_contratacao' : 'vigente';
      return x;
    }).filter(function (x) { return x.valor && (x.numero || x.objeto || x.fornecedor); });
  }

  function importarMedicoes(texto) {
    return lerTabela(texto, COLUNAS.medicoes, ['contrato']).map(function (x) {
      ['dataPrevista', 'dataMedicao', 'dataLiberacao', 'nfData', 'nfVencimento', 'dataPagamento'].forEach(function (k) { if (k in x) x[k] = lerDataBr(x[k]); });
      ['valorPrevisto', 'valorMedido', 'nfValor', 'valorPago'].forEach(function (k) { if (k in x) x[k] = lerValor(x[k]) || ''; });
      if ('quantidade' in x) x.quantidade = lerValor(x.quantidade) || '';
      return x;
    }).filter(function (x) { return x.contrato && (x.valorPrevisto || x.valorMedido || x.nfValor || x.valorPago); });
  }

  function importarDespesas(texto) {
    return lerTabela(texto, COLUNAS.despesas, ['valor']).map(function (x) {
      x.valor = lerValor(x.valor);
      x.valorPago = lerValor(x.valorPago) || '';
      x.vencimento = lerDataBr(x.vencimento); x.dataPagamento = lerDataBr(x.dataPagamento);
      lerClassificacao(x);
      if (!x.natureza) x.natureza = 'taxa';
      return x;
    }).filter(function (x) { return x.valor; });
  }

  var API = {
    NATUREZAS: NATUREZAS, ATOS: ATOS, FASES: FASES, UNIDADES: UNIDADES, PROGRAMAS_SUGERIDOS: PROGRAMAS_SUGERIDOS,
    STATUS_CONTRATO: STATUS_CONTRATO, ETAPAS_MEDICAO: ETAPAS_MEDICAO, TIPOS_COMPENSACAO: TIPOS_COMPENSACAO,
    INSTRUMENTOS: INSTRUMENTOS, FORMAS_CUMPRIMENTO: FORMAS_CUMPRIMENTO, INDICES: INDICES, SITUACOES_COMPENSACAO: SITUACOES_COMPENSACAO,
    rotulo: rotulo, faseDoAto: faseDoAto,
    lerValor: lerValor, formatarMoeda: formatarMoeda, formatarNumero: formatarNumero, formatarPercentual: formatarPercentual,
    etapaMedicao: etapaMedicao, valorPagoMedicao: valorPagoMedicao, valorAtualMedicao: valorAtualMedicao, gerarPrevisao: gerarPrevisao,
    resumoContrato: resumoContrato, resumoCompensacao: resumoCompensacao,
    lancamentos: lancamentos, passaFiltro: passaFiltro, totais: totais, agrupar: agrupar, cronograma: cronograma,
    indicadoresCusto: indicadoresCusto, custoEmpreendimento: custoEmpreendimento,
    lerCsv: lerCsv, lerDataBr: lerDataBr, importarContratos: importarContratos, importarMedicoes: importarMedicoes,
    importarDespesas: importarDespesas
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else raiz.TatuFinanceiroRegras = API;
})(this);
