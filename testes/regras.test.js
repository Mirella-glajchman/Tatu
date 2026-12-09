// Testes das regras de prazo. Rode com: node --test testes/
const test = require('node:test');
const assert = require('node:assert');
const R = require('../js/regras.js');

const HOJE = '2026-12-09';

test('formata data no padrão brasileiro', () => {
  assert.strictEqual(R.formatarData('2026-03-05'), '05/03/2026');
  assert.strictEqual(R.formatarData(''), '—');
});

test('conta dias até um prazo', () => {
  assert.strictEqual(R.diasAte('2026-12-19', HOJE), 10);
  assert.strictEqual(R.diasAte('2026-12-08', HOJE), -1);
});

test('soma meses sem pular para o mês seguinte', () => {
  assert.strictEqual(R.somarMeses('2026-01-31', 1), '2026-02-28');
  assert.strictEqual(R.somarMeses('2026-11-15', 3), '2027-02-15');
});

test('classifica prazos', () => {
  assert.strictEqual(R.situacaoPrazo('2026-12-01', HOJE, 30), 'vencido');
  assert.strictEqual(R.situacaoPrazo('2026-12-09', HOJE, 30), 'vencendo');
  assert.strictEqual(R.situacaoPrazo('2027-01-08', HOJE, 30), 'vencendo');
  assert.strictEqual(R.situacaoPrazo('2027-01-09', HOJE, 30), 'em_dia');
  assert.strictEqual(R.situacaoPrazo('', HOJE, 30), 'sem_prazo');
});

test('prazo de renovação usa 120 dias por padrão', () => {
  assert.strictEqual(R.prazoRenovacao({ validade: '2027-04-08' }), '2026-12-09');
  assert.strictEqual(R.prazoRenovacao({ validade: '2027-04-08', antecedenciaRenovacao: 0 }), '2027-04-08');
});

test('situação da licença', () => {
  assert.strictEqual(R.situacaoLicenca({ validade: '2026-12-01' }, HOJE, 30), 'vencida');
  assert.strictEqual(R.situacaoLicenca({ validade: '2027-04-20' }, HOJE, 30), 'renovar');
  assert.strictEqual(R.situacaoLicenca({ validade: '2028-01-01' }, HOJE, 30), 'vigente');
  assert.strictEqual(R.situacaoLicenca({ validade: '2026-12-01', renovacaoProtocoladaEm: '2026-08-01' }, HOJE, 30), 'renovacao_protocolada');
});

test('entrega de condicionante periódica avança o prazo', () => {
  const c = { periodicidade: 'semestral', proximoPrazo: '2026-12-01' };
  const nova = R.registrarEntrega(c, { dataEntrega: '2026-12-05', protocolo: 'P-1' });
  assert.strictEqual(nova.proximoPrazo, '2027-06-01');
  assert.strictEqual(nova.entregas.length, 1);
  assert.strictEqual(nova.entregas[0].prazo, '2026-12-01');
  assert.ok(!nova.concluida);
  assert.strictEqual(c.entregas, undefined, 'não altera a original');
});

test('entrega de condicionante única conclui', () => {
  const nova = R.registrarEntrega({ periodicidade: 'unica', proximoPrazo: '2026-12-20' }, { dataEntrega: '2026-12-10' });
  assert.ok(nova.concluida);
  assert.strictEqual(R.situacaoCondicionante(nova, HOJE, 30), 'concluida');
});

test('condicionantes permanentes e não aplicáveis não vencem', () => {
  assert.strictEqual(R.situacaoCondicionante({ periodicidade: 'permanente' }, HOJE, 30), 'permanente');
  assert.strictEqual(R.situacaoCondicionante({ naoAplicavel: true, proximoPrazo: '2020-01-01' }, HOJE, 30), 'nao_aplicavel');
});
