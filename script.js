// ===================== CONFIGURAÇÕES =====================
const TAMANHO_CELULA = 20;   // cada quadradinho lógico tem 20x20 pixels
const COLUNAS = 20;          // o tabuleiro tem 20x20 quadradinhos (400 / 20)
const RAIO_CORPO = 9;        // raio dos círculos que formam o corpo da cobrinha

// Cada dificuldade é um objeto com suas próprias regras
const DIFICULDADES = {
  facil:   { multiplicador: 1,   pontosPorComida: 10 },
  dificil: { multiplicador: 1.8, pontosPorComida: 20 } // mais rápido e vale mais
};

// ===================== ELEMENTOS DA PÁGINA (DOM) =====================
const canvas = document.getElementById("tabuleiro");
const ctx = canvas.getContext("2d");   // "pincel" usado para desenhar
const elPontuacao = document.getElementById("pontuacao");
const elRecorde = document.getElementById("recorde");
const elMensagem = document.getElementById("mensagem");
const elDificuldade = document.getElementById("dificuldade");
const elVelocidade = document.getElementById("velocidade");
const elValorVelocidade = document.getElementById("valorVelocidade");
const btnReiniciar = document.getElementById("btnReiniciar");

// ===================== ESTADO DO JOGO =====================
let cobra;           // array de objetos {x, y}; o índice 0 é a cabeça
let cobraAnterior;   // posições da cobra no passo anterior (usadas na animação suave)
let direcao;         // direção atual: {x: 1, y: 0} = direita
let proximaDirecao;  // direção pedida pelo teclado (aplicada no próximo passo)
let ultimaDirecao;   // última direção não nula (os olhos olham para ela)
let comida;          // posição da comida {x, y, cor}
let pontuacao;
let recorde = 0;
let jogando;         // true enquanto a partida está rodando
let terminou;        // true depois de uma colisão
let temporizador;    // guarda o setTimeout para podermos cancelá-lo
let instanteUltimoPasso = 0;  // momento em que ocorreu o último passo lógico
let intervaloAtual = 200;     // duração (ms) do passo atual

// ===================== LÓGICA DO JOGO =====================

// Prepara uma nova partida
function iniciarJogo() {
  clearTimeout(temporizador);
  cobra = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  cobraAnterior = cobra.map(parte => ({ ...parte })); // cópia das posições
  direcao = { x: 0, y: 0 };          // parada até o jogador apertar uma seta
  proximaDirecao = { x: 0, y: 0 };
  ultimaDirecao = { x: 1, y: 0 };
  pontuacao = 0;
  jogando = false;
  terminou = false;
  elPontuacao.textContent = pontuacao;
  elMensagem.textContent = "Pressione uma seta do teclado para começar.";
  gerarComida();
}

// Calcula o tempo (em milissegundos) entre cada passo da cobrinha
function calcularIntervalo() {
  const nivel = Number(elVelocidade.value);                 // 1 a 10
  const base = 260 - nivel * 20;                            // nível 1 = 240ms, nível 10 = 60ms
  return base / DIFICULDADES[elDificuldade.value].multiplicador;
}

// Laço lógico: executa um passo e agenda o próximo
function loop() {
  if (!jogando) return;
  atualizar();
  if (jogando) {
    intervaloAtual = calcularIntervalo();
    temporizador = setTimeout(loop, intervaloAtual);
  }
}

// Move a cobrinha e verifica colisões e comida
function atualizar() {
  direcao = proximaDirecao;
  if (direcao.x !== 0 || direcao.y !== 0) ultimaDirecao = direcao;

  // Nova cabeça = cabeça atual + direção
  const cabeca = {
    x: cobra[0].x + direcao.x,
    y: cobra[0].y + direcao.y
  };

  // Colisão com as paredes
  const bateuParede = cabeca.x < 0 || cabeca.x >= COLUNAS ||
                      cabeca.y < 0 || cabeca.y >= COLUNAS;

  // Colisão com o próprio corpo
  const bateuCorpo = cobra.some(parte => parte.x === cabeca.x && parte.y === cabeca.y);

  if (bateuParede || bateuCorpo) {
    fimDeJogo();
    return;
  }

  // Guarda as posições antigas para a animação suave
  cobraAnterior = cobra.map(parte => ({ ...parte }));
  instanteUltimoPasso = performance.now();

  cobra.unshift(cabeca); // adiciona a nova cabeça no início do array

  if (cabeca.x === comida.x && cabeca.y === comida.y) {
    // Comeu: não remove a cauda (a cobra cresce) e soma pontos
    pontuacao += DIFICULDADES[elDificuldade.value].pontosPorComida;
    elPontuacao.textContent = pontuacao;
    gerarComida();
  } else {
    cobra.pop(); // não comeu: remove a cauda, então o tamanho não muda
  }
}

// Sorteia uma posição livre e uma cor para a comida (o "brilhinho")
function gerarComida() {
  do {
    comida = {
      x: Math.floor(Math.random() * COLUNAS),
      y: Math.floor(Math.random() * COLUNAS),
      cor: Math.floor(Math.random() * 360) // matiz HSL
    };
  } while (cobra.some(parte => parte.x === comida.x && parte.y === comida.y));
}

// Encerra a partida
function fimDeJogo() {
  jogando = false;
  terminou = true;
  if (pontuacao > recorde) {
    recorde = pontuacao;
    elRecorde.textContent = recorde;
  }
  elMensagem.textContent = "Fim de jogo! Clique em Reiniciar.";
}

// ===================== DESENHO =====================

// Posição (em pixels) do centro de um segmento, entre a posição antiga e a nova.
// "t" vai de 0 a 1 e indica quanto do passo já foi percorrido.
function posicaoSuave(indice, t) {
  const atual = cobra[indice];
  // Se o segmento é novo (a cobra cresceu), usa a última posição antiga
  const antiga = cobraAnterior[indice] || cobraAnterior[cobraAnterior.length - 1];
  const x = antiga.x + (atual.x - antiga.x) * t;
  const y = antiga.y + (atual.y - antiga.y) * t;
  return {
    px: x * TAMANHO_CELULA + TAMANHO_CELULA / 2,
    py: y * TAMANHO_CELULA + TAMANHO_CELULA / 2
  };
}

function desenharComida() {
  const pulso = Math.sin(performance.now() / 200) * 1.5;  // varia o tamanho
  const cx = comida.x * TAMANHO_CELULA + TAMANHO_CELULA / 2;
  const cy = comida.y * TAMANHO_CELULA + TAMANHO_CELULA / 2;
  ctx.save();
  ctx.shadowColor = `hsl(${comida.cor}, 100%, 60%)`;  // brilho em volta
  ctx.shadowBlur = 14;
  ctx.fillStyle = `hsl(${comida.cor}, 100%, 65%)`;
  ctx.beginPath();
  ctx.arc(cx, cy, 5 + pulso, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function desenharCobra(t) {
  // Desenha da cauda para a cabeça, para a cabeça ficar por cima
  for (let i = cobra.length - 1; i >= 0; i--) {
    const { px, py } = posicaoSuave(i, t);
    // Degradê: da cabeça (verde-claro) até a cauda (verde-azulado escuro)
    const proporcao = i / Math.max(cobra.length - 1, 1);
    const raio = RAIO_CORPO - proporcao * 2;                // cauda mais fina
    ctx.fillStyle = `hsl(${150 + proporcao * 50}, 70%, ${60 - proporcao * 25}%)`;
    ctx.beginPath();
    ctx.arc(px, py, raio, 0, Math.PI * 2);
    ctx.fill();
  }

  // Olhos na cabeça, posicionados conforme a direção
  const cab = posicaoSuave(0, t);
  const dx = ultimaDirecao.x, dy = ultimaDirecao.y;
  [-1, 1].forEach(lado => {
    // (-dy, dx) é a direção perpendicular: separa um olho do outro
    const ox = cab.px + dx * 4 + -dy * lado * 4;
    const oy = cab.py + dy * 4 + dx * lado * 4;
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(ox, oy, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#111";
    ctx.beginPath(); ctx.arc(ox + dx * 1, oy + dy * 1, 1.4, 0, Math.PI * 2); ctx.fill();
  });
}

// Chamada a cada quadro (~60 vezes por segundo) pelo navegador
function animar() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Quanto do passo atual já passou (0 a 1)
  let t = 1;
  if (jogando) {
    t = Math.min((performance.now() - instanteUltimoPasso) / intervaloAtual, 1);
  }

  desenharComida();
  desenharCobra(t);
  requestAnimationFrame(animar);
}

// ===================== EVENTOS =====================

// Teclado: setas mudam a direção
document.addEventListener("keydown", (evento) => {
  const teclas = {
    ArrowUp:    { x: 0,  y: -1 },
    ArrowDown:  { x: 0,  y: 1 },
    ArrowLeft:  { x: -1, y: 0 },
    ArrowRight: { x: 1,  y: 0 }
  };
  const nova = teclas[evento.key];
  if (!nova) return;                 // ignora outras teclas

  evento.preventDefault();           // impede a página de rolar com as setas
  if (terminou) return;              // depois da colisão, só o botão reinicia

  // Não permite virar 180° (ir direto para trás)
  const voltaria = nova.x === -direcao.x && nova.y === -direcao.y;
  if (voltaria && (direcao.x !== 0 || direcao.y !== 0)) return;

  proximaDirecao = nova;
  if (!jogando) {                    // primeira seta da partida inicia o jogo
    jogando = true;
    elMensagem.textContent = "Boa sorte!";
    instanteUltimoPasso = performance.now();
    intervaloAtual = calcularIntervalo();
    loop();
  }
});

// Botão reiniciar
btnReiniciar.addEventListener("click", iniciarJogo);

// Controle de velocidade: atualiza o número exibido
elVelocidade.addEventListener("input", () => {
  elValorVelocidade.textContent = elVelocidade.value;
});

// Trocar a dificuldade reinicia a partida para ser justo com o placar
elDificuldade.addEventListener("change", iniciarJogo);

// ===================== INÍCIO =====================
iniciarJogo();
animar();
