// SPDX-License-Identifier: MIT
import { iniciar, dados, el, copiar, glossar, falha } from '../../js/core/ui.js';
import { gerarQuestao, emitir, radar, SEMENTES } from '../engine/engine.js';
import { montarSimulador } from './simulador.js';

const $ = (id) => document.getElementById(id);
const aleatorio = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

function jogar(missao, catalogo) {
  const semente = 1 + aleatorio(SEMENTES);
  const q = gerarQuestao(missao, semente);
  const erros = [];
  let dica = false;
  const painel = $('jogo');
  const retorno = el('p', { role: 'alert' });
  const cartao = el('div', { class: 'card' }, el('span', { class: 'tag' }, `${catalogo[missao.cartucho]} · ${missao.pmm}`), el('h2', {}, missao.titulo));
  const passo = el('div');
  cartao.append(passo, retorno);
  painel.replaceChildren(cartao);
  painel.hidden = false;

  const alternativas = (lista, escolher) => el('div', { class: 'opcoes' }, lista.map((o) => el('button', { type: 'button', class: 'btn', onclick: (e) => escolher(o, e.currentTarget) }, o.texto)));
  const errar = (codigo, botao, mensagem) => {
    erros.push(codigo);
    botao.disabled = true;
    retorno.textContent = mensagem;
  };

  function seguranca() {
    passo.replaceChildren(el('h3', {}, 'Passo 1 de 2: segurança'), el('p', {}, missao.seguranca.pergunta),
      alternativas(q.seguranca, (o, b) => (o.erro ? errar(o.erro, b, 'Bloqueio de segurança. Pare e escolha a conduta segura.') : calculo())));
  }

  function calculo() {
    retorno.textContent = '';
    const textoDica = el('p', { class: 'aviso', hidden: true }, missao.dica);
    passo.replaceChildren(el('h3', {}, 'Passo 2 de 2: cálculo'), el('p', {}, q.enunciado),
      alternativas(q.opcoes.map((o) => ({ ...o, texto: `${o.texto} ${q.unidade}` })), (o, b) => (o.erro ? errar(o.erro, b, 'Ainda não. Revise o raciocínio e tente de novo.') : fim())),
      el('button', { type: 'button', class: 'btn', onclick: () => { dica = true; textoDica.hidden = false; } }, 'Ver dica'), textoDica);
  }

  function fim() {
    retorno.textContent = '';
    const resultado = erros.length ? 'R' : dica ? 'D' : 'A';
    const nonce = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstvwxyz23456789'[aleatorio(30)]).join('');
    const linha = emitir({ missao: missao.id, semente, resultado, erros, nonce });
    passo.replaceChildren(
      el('p', { class: 'tag ok' }, { A: 'Acerto autônomo', D: 'Acerto com dica', R: 'Concluída após revisão' }[resultado]),
      el('p', {}, el('strong', {}, 'Para discutir em dupla: '), missao.perguntaPares),
      el('p', {}, 'Seu recibo (copie a linha inteira):'), el('p', { class: 'recibo' }, linha),
      el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn pri', onclick: (e) => copiar(e.currentTarget, linha) }, 'Copiar recibo'),
        el('button', { type: 'button', class: 'btn', onclick: () => jogar(missao, catalogo) }, 'Jogar outra variação')));
  }

  seguranca();
  painel.focus();
}

function painelRadar(missoes, taxonomia) {
  const r = radar($('recibos').value);
  const linhas = Object.entries(r.erros).sort((a, b) => b[1] - a[1]);
  const perguntas = Object.keys(r.missoes).map((id) => missoes.find((m) => m.id === id)).filter(Boolean);
  $('painel').replaceChildren(
    el('p', {}, `${r.validos} recibo(s) válido(s) · ${r.autonomo} autônomo(s) · ${r.comDica} com dica · ${r.aposErro} após erro · ${r.invalidos} inválido(s) · ${r.repetidos} repetido(s)`),
    linhas.length ? el('div', { class: 'tabela' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Erro'), el('th', {}, 'Dimensão'), el('th', {}, 'Vezes'))),
      el('tbody', {}, linhas.map(([c, n]) => el('tr', {}, el('td', {}, c.replace('.', ' · ').replaceAll('_', ' ')), el('td', {}, taxonomia[c.split('.')[0]] || '—'), el('td', {}, n)))))) : el('p', {}, 'Nenhum erro registrado.'),
    el('h3', {}, 'Perguntas para as duplas'), el('ul', {}, perguntas.map((m) => el('li', {}, m.perguntaPares))));
}

try {
  if (await iniciar('gridmaster')) {
    const banco = await dados('data/gridmaster-missions.json');
    const pedido = new URLSearchParams(location.search).get('cartucho');
    let ativo = Object.hasOwn(banco.cartuchos, pedido) ? pedido : 'todos';
    if (pedido && ativo === 'todos') $('estado').textContent = 'Cartucho não encontrado. Mostrando todas as missões.';
    const desenhar = () => {
      $('filtros').replaceChildren(...Object.entries({ todos: 'Todos', ...banco.cartuchos }).map(([k, nome]) =>
        el('button', { type: 'button', class: 'btn', 'aria-pressed': String(k === ativo), onclick: () => { ativo = k; desenhar(); } }, nome)));
      $('missoes').replaceChildren(...banco.missoes.filter((m) => ativo === 'todos' || m.cartucho === ativo).map((m) => el('article', { class: 'card' },
        el('span', { class: 'tag' }, m.id), el('h3', {}, m.titulo), el('p', { class: 'muted' }, banco.cartuchos[m.cartucho]),
        m.status === 'publicada' ? null : el('p', { class: 'tag warn' }, 'Rascunho: aguarda revisão docente'),
        el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn pri', 'aria-label': `Começar ${m.titulo}`, onclick: () => jogar(m, banco.cartuchos) }, 'Começar')))));
    };
    desenhar();
    montarSimulador($('form-solar'), $('resultado-solar'));
    $('analisar').addEventListener('click', () => painelRadar(banco.missoes, banco.taxonomia));
    glossar(document.querySelector('main'));
  }
} catch (e) { falha(e); }
