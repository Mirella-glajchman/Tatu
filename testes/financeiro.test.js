// Testes do módulo Financeiro. Rode com: npm test
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/financeiro-regras.js');

test('lê valores em formato brasileiro', () => {
  assert.strictEqual(F.lerValor('R$ 1.234.567,89'), 1234567.89);
  assert.strictEqual(F.lerValor('1234,5'), 1234.5);
  assert.strictEqual(F.lerValor('1234.50'), 1234.5);
  assert.strictEqual(F.lerValor('1.200.000'), 1200000);
  assert.strictEqual(F.lerValor(''), 0);
});

const contratos = [
  { id: 'c1', empreendimentoId: 'e1', programa: 'Monitoramento de fauna', fase: 'LI', unidade: 'campanha', quantidade: 4, valor: 80000 },
  { id: 'c2', empreendimentoId: 'e1', programa: 'Monitoramento de fauna', fase: 'Obra', unidade: 'campanha', quantidade: 2, valor: 50000 },
  { id: 'c3', empreendimentoId: 'e1', programa: 'Supressão vegetal', fase: 'Obra', unidade: 'ha', quantidade: 10, valor: 30000 },
  { id: 'c4', empreendimentoId: 'e2', programa: 'Taxas e publicações', fase: 'LP', unidade: 'verba (valor global)', valor: 5000 }
];
const medicoes = [
  { id: 'm1', contratoId: 'c1', quantidade: 1, valor: 20000, situacao: 'paga' },
  { id: 'm2', contratoId: 'c1', quantidade: 1, valor: 20000, situacao: 'aprovada' },
  { id: 'm3', contratoId: 'c3', quantidade: 5, valor: 15000, situacao: 'paga' }
];

test('resumo do contrato: medido, pago, saldo e custo unitário', () => {
  const r = F.resumoContrato(contratos[0], medicoes);
  assert.strictEqual(r.medido, 40000);
  assert.strictEqual(r.pago, 20000);
  assert.strictEqual(r.saldo, 40000);
  assert.strictEqual(r.percentualMedido, 0.5);
  assert.strictEqual(r.custoUnitario, 20000);
  assert.strictEqual(r.custoUnitarioMedido, 20000);
});

test('gasto por programa', () => {
  const g = F.agrupar(contratos, medicoes, 'programa');
  const fauna = g.find(x => x.nome === 'Monitoramento de fauna');
  assert.deepStrictEqual([fauna.contratos, fauna.contratado, fauna.medido, fauna.saldo], [2, 130000, 40000, 90000]);
  assert.strictEqual(g[0].nome, 'Monitoramento de fauna');
});

test('indicadores de custo: média ponderada, mínimo e máximo; ignora verba', () => {
  const ind = F.indicadoresCusto(contratos);
  assert.strictEqual(ind.length, 2);
  const fauna = ind.find(x => x.unidade === 'campanha');
  assert.strictEqual(fauna.n, 2);
  assert.strictEqual(fauna.minimo, 20000);
  assert.strictEqual(fauna.maximo, 25000);
  assert.strictEqual(fauna.media, 22500);
  assert.strictEqual(Math.round(fauna.mediaPonderada), 21667);
});

test('custo ambiental do empreendimento sobre VGV, CFF e área', () => {
  const r = F.custoEmpreendimento({ id: 'e1', vgv: '16.000.000,00', cffCaucionado: 1600000, cffDesembolsado: 800000, area: 80000 }, contratos, medicoes);
  assert.strictEqual(r.contratado, 160000);
  assert.strictEqual(r.sobreVgv, 0.01);
  assert.strictEqual(r.sobreCff, 0.1);
  assert.strictEqual(r.sobreCffDesembolsado, 0.2);
  assert.strictEqual(r.porM2, 2);
  assert.strictEqual(r.porFase.find(f => f.fase === 'Obra').contratado, 80000);
  assert.strictEqual(F.custoEmpreendimento({ id: 'e2' }, contratos, medicoes).sobreVgv, null);
});

test('importa planilha de contratos', () => {
  const csv = 'Contrato;Fornecedor;Programa;Fase;Unidade;Qtd;Valor;Início\n"12/2026";Bio Ltda;Fauna;Obra;campanha;4;"R$ 80.000,00";05/01/2026\n;;;;;;;\n';
  const r = F.importarContratos(csv);
  assert.strictEqual(r.length, 1);
  assert.deepStrictEqual([r[0].numero, r[0].fase, r[0].quantidade, r[0].valor, r[0].inicio, r[0].status],
    ['12/2026', 'Obra', 4, 80000, '2026-01-05', 'vigente']);
});

test('importa planilha de medições', () => {
  const csv = 'Contrato,Medição,Data,Quantidade,Valor,Situação\n12/2026,1,10/02/2026,1,"20.000,00",Paga\n12/2026,2,10/03/2026,1,20000,\n';
  const r = F.importarMedicoes(csv);
  assert.deepStrictEqual(r.map(x => [x.contrato, x.data, x.valor, x.situacao]),
    [['12/2026', '2026-02-10', 20000, 'paga'], ['12/2026', '2026-03-10', 20000, 'em_analise']]);
});
