// Testes do módulo Financeiro. Rode com: npm test
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/financeiro-regras.js');
const R = require('../js/regras.js');

test('lê valores em formato brasileiro', () => {
  assert.strictEqual(F.lerValor('R$ 1.234.567,89'), 1234567.89);
  assert.strictEqual(F.lerValor('1234,5'), 1234.5);
  assert.strictEqual(F.lerValor('1.200.000'), 1200000);
  assert.strictEqual(F.lerValor(''), 0);
});

test('etapa da medição segue o que foi preenchido', () => {
  assert.strictEqual(F.etapaMedicao({ valorPrevisto: 10 }), 'prevista');
  assert.strictEqual(F.etapaMedicao({ valorMedido: 10 }), 'medida');
  assert.strictEqual(F.etapaMedicao({ valorMedido: 10, dataLiberacao: '2026-01-02' }), 'liberada');
  assert.strictEqual(F.etapaMedicao({ valorMedido: 10, dataLiberacao: '2026-01-02', nfNumero: '55' }), 'faturada');
  assert.strictEqual(F.etapaMedicao({ valorMedido: 10, dataPagamento: '2026-01-10' }), 'paga');
});

test('gera previsão de medições em parcelas iguais', () => {
  const p = F.gerarPrevisao({ id: 'c', valor: 100000, quantidade: 3 }, 3, '2026-01-31', 1, R.somarMeses);
  assert.deepStrictEqual(p.map(x => x.valorPrevisto), [33333.33, 33333.33, 33333.34]);
  assert.deepStrictEqual(p.map(x => x.dataPrevista), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.strictEqual(p[0].quantidadePrevista, 1);
});

const dados = {
  contratos: [
    { id: 'c1', empreendimentoId: 'e1', natureza: 'programa_obra', ato: 'LI', programa: 'Monitoramento de fauna', unidade: 'campanha', quantidade: 4, valor: 80000 },
    { id: 'c2', empreendimentoId: 'e1', natureza: 'condicionante', ato: 'LO', programa: 'PRAD', unidade: 'm²', quantidade: 1000, valor: 9000 },
    { id: 'c3', empreendimentoId: 'e1', natureza: 'estudos', ato: 'LP', valor: 5000, status: 'em_contratacao' }
  ],
  medicoes: [
    { id: 'm1', contratoId: 'c1', valorPrevisto: 20000, valorMedido: 20000, dataLiberacao: '2026-01-05', nfNumero: '10', nfValor: 20000, dataPagamento: '2026-01-20' },
    { id: 'm2', contratoId: 'c1', valorPrevisto: 20000, valorMedido: 19000, dataLiberacao: '2026-02-05', nfNumero: '11', nfValor: 19000, nfVencimento: '2026-02-25' },
    { id: 'm3', contratoId: 'c1', valorPrevisto: 20000, dataPrevista: '2026-03-10' }
  ],
  despesas: [
    { id: 'd1', empreendimentoId: 'e1', natureza: 'taxa', ato: 'LP', valor: 3500, vencimento: '2026-01-10', dataPagamento: '2026-01-09' },
    { id: 'd2', empreendimentoId: 'e1', natureza: 'publicacao', ato: 'LP', valor: 800, vencimento: '2026-03-01' },
    { id: 'd3', compensacaoId: 'k1', valor: 50000, dataPagamento: '2026-02-01', vencimento: '2026-02-01' },
    { id: 'd4', compensacaoId: 'k1', valor: 50000, vencimento: '2026-08-01' }
  ],
  compensacoes: [
    { id: 'k1', empreendimentoId: 'e1', tipo: 'florestal', ato: 'ASV', valorOriginal: 100000, valorAtualizado: 125000, situacao: 'em_cumprimento' }
  ]
};

test('resumo do contrato: pago abate o saldo devedor', () => {
  const r = F.resumoContrato(dados.contratos[0], dados.medicoes);
  assert.strictEqual(r.pago, 20000);
  assert.strictEqual(r.saldoDevedor, 60000);
  assert.strictEqual(r.medido, 39000);
  assert.strictEqual(r.aPagar, 19000);
  assert.strictEqual(r.previsto, 60000);
  assert.strictEqual(r.semPrevisao, 20000);
  assert.strictEqual(r.custoUnitario, 20000);
});

test('compensação: valor atualizado, pagos e saldo', () => {
  const r = F.resumoCompensacao(dados.compensacoes[0], dados.despesas);
  assert.deepStrictEqual([r.valor, r.pago, r.programado, r.saldo], [125000, 50000, 50000, 75000]);
  assert.strictEqual(r.correcao, 0.25);
});

test('lançamentos juntam contratos, despesas e compensações sem contar duas vezes', () => {
  const l = F.lancamentos(dados);
  assert.strictEqual(l.length, 5); // c1, c2, k1, d1, d2 (c3 em contratação; d3/d4 dentro de k1)
  const t = F.totais(l);
  assert.strictEqual(t.compromisso, 80000 + 9000 + 125000 + 3500 + 800);
  assert.strictEqual(t.pago, 20000 + 50000 + 3500);
  const nat = F.agrupar(l, 'natureza');
  assert.strictEqual(nat.find(x => x.chave === 'compensacao_florestal').saldo, 75000);
  const atos = F.agrupar(l, 'ato');
  assert.strictEqual(atos.find(x => x.chave === 'LP').compromisso, 4300);
  const fases = F.agrupar(l, 'fase');
  assert.strictEqual(fases.find(x => x.chave === 'instalacao').compromisso, 80000 + 125000);
});

test('cronograma de desembolso: pago e previsto por mês', () => {
  const c = F.cronograma(dados, {}, '2026-01', '2026-08');
  const jan = c.find(x => x.mes === '2026-01'), fev = c.find(x => x.mes === '2026-02'), mar = c.find(x => x.mes === '2026-03');
  assert.deepStrictEqual([jan.pago, jan.previsto], [23500, 0]);
  assert.deepStrictEqual([fev.pago, fev.previsto], [50000, 19000]);
  assert.deepStrictEqual([mar.previsto], [20800]);
  assert.strictEqual(c.find(x => x.mes === '2026-08').previsto, 50000);
  assert.strictEqual(c.length, 8);
  const soLp = F.cronograma(dados, { ato: 'LP' }, '2026-01', '2026-03');
  assert.deepStrictEqual(soLp.map(x => x.pago + x.previsto), [3500, 0, 800]);
});

test('custo ambiental sobre VGV e CFF', () => {
  const r = F.custoEmpreendimento({ id: 'e1', vgv: 21830000, cffCaucionado: 2183000, area: 10000 }, F.lancamentos(dados));
  assert.strictEqual(r.compromisso, 218300);
  assert.strictEqual(r.sobreVgv, 0.01);
  assert.strictEqual(r.sobreCff, 0.1);
  assert.strictEqual(r.porM2, 21.83);
});

test('indicadores de custo ignoram verba', () => {
  const ind = F.indicadoresCusto(dados.contratos.concat([{ id: 'x', programa: 'Monitoramento de fauna', unidade: 'campanha', quantidade: 2, valor: 50000 }, { id: 'y', unidade: 'verba (valor global)', quantidade: 1, valor: 9 }]));
  const fauna = ind.find(x => x.programa === 'Monitoramento de fauna');
  assert.deepStrictEqual([fauna.n, fauna.minimo, fauna.maximo, Math.round(fauna.mediaPonderada)], [2, 20000, 25000, 21667]);
  assert.ok(!ind.some(x => x.unidade.startsWith('verba')));
});

test('importa contratos, medições e despesas', () => {
  const c = F.importarContratos('Contrato;Fornecedor;Programa;Natureza;Ato;Unidade;Qtd;Valor\n12/2026;Bio;Fauna;condicionante;ASV;campanha;4;"80.000,00"\n');
  assert.deepStrictEqual([c[0].natureza, c[0].ato, c[0].fase, c[0].valor], ['condicionante', 'ASV', 'instalacao', 80000]);
  const m = F.importarMedicoes('Contrato\tParcela\tData prevista\tValor previsto\tNF\tValor NF\tData pagamento\n12/2026\t1\t10/02/2026\t20.000,00\t55\t20000\t20/02/2026\n');
  assert.deepStrictEqual([m[0].dataPrevista, m[0].valorPrevisto, m[0].nfNumero, m[0].dataPagamento], ['2026-02-10', 20000, '55', '2026-02-20']);
  const d = F.importarDespesas('Descrição;Natureza;Ato;Valor;Vencimento\nTaxa LP;Taxas;Licença Prévia;3.500,00;10/01/2026\nPublicação;publicação;LP;800;\n');
  assert.deepStrictEqual(d.map(x => [x.natureza, x.ato, x.valor]), [['taxa', 'LP', 3500], ['publicacao', 'LP', 800]]);
});
