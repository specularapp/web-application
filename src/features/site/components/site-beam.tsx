"use client";

import gsap from "gsap";
import { useEffect, useRef } from "react";
import styles from "./site-page.module.css";

/* O raio de luz da abertura, desenhado num canvas WebGL atrás do herói e da prévia. Ele desce do topo, bate na
   borda de cima da janela, abre um clarão ao longo dela e escorre pela lateral direita. Em volta ficam o halo
   colorido, as plumas e as nuvens de fumaça que sobem mudando a largura dele, as rajadas que descem pelo núcleo, os fios
   curvos que abrem ao pé dele e a poeira que cintila. As medidas (núcleo, halo, alcance do clarão) saíram do raio da OpenBot, a referência. A janela é recortada do desenho: a luz só existe fora dela.
   A cor passeia devagar pelas cores do sistema (roxo, rosa, vermelho, laranja, amarelo, menta, azul, índigo e
   de volta), lidas dos tokens. */

/** Teto de pontos desenhados por quadro. Acima disso o canvas perde resolução, não velocidade. */
const MAX_PIXELS = 2_400_000;
/** A distância entre o raio e a borda direita da janela, em rem. */
const BEAM_INSET = 1.75;
/** As cores por onde o raio passeia, na ordem do círculo de cores, lidas dos tokens do sistema. */
const PALETTE = ["--sys-purple", "--sys-pink", "--sys-red", "--sys-orange", "--sys-yellow", "--sys-mint", "--sys-blue", "--sys-indigo"];
/** Quantos segundos o raio fica em cada cor antes de chegar na seguinte. A volta inteira leva oito vezes isso. */
const COLOR_HOLD = 14;

const VERTEX = `
attribute vec2 aPosition;

void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uSize;
uniform float uScale;
uniform float uTime;
uniform float uBeam;
uniform vec4 uWindow;
uniform vec3 uPalette[8];
uniform float uHue;
uniform vec4 uStage;
uniform float uFlash;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float gain = 0.5;
  for (int i = 0; i < 4; i++) {
    value += gain * noise(p);
    p = p * 2.03 + 17.1;
    gain *= 0.5;
  }
  return value;
}

/* A cor numa posição da volta pela paleta: a mistura das duas vizinhas, com passagem macia e emenda no fim. */
vec3 hue(float turn) {
  vec3 color = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float gap = abs(mod(turn - float(i) + 4.0, 8.0) - 4.0);
    color += uPalette[i] * smoothstep(0.0, 1.0, max(0.0, 1.0 - gap));
  }
  return color;
}

/* A poeira: uma grade em que só algumas casas têm um grão, que sobe devagar e cintila no próprio compasso. */
float dust(vec2 p, float cell, float time, float seed) {
  vec2 q = vec2(p.x, p.y + time * 16.0) / cell;
  vec2 id = floor(q);
  vec2 f = fract(q) - 0.5;
  float pick = hash(id + seed);
  vec2 offset = (vec2(hash(id + seed + 3.1), hash(id + seed + 7.7)) - 0.5) * 0.7;
  offset.x += 0.08 * sin(time * 0.6 + pick * 40.0);
  float gap = length(f - offset) * cell;
  float twinkle = 0.55 + 0.45 * sin(time * (1.0 + pick * 2.5) + pick * 90.0);
  float size = 1.1 + 1.3 * hash(id + seed + 11.3);
  return step(0.6, pick) * smoothstep(size, 0.15, gap) * twinkle;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uScale - gl_FragCoord.y) / uScale;
  float left = uWindow.x;
  float top = uWindow.y;
  float right = uWindow.z;
  float radius = uWindow.w;
  float time = uTime;

  /* Longe do raio e da borda da janela não há luz nenhuma: o ponto sai vazio, sem fazer conta. O halo apaga
     antes desse limite, para não ficar degrau. */
  float reach = smoothstep(-960.0, -640.0, p.x - uBeam);
  if (p.x < uBeam - 980.0 && p.y < top - 110.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  /* A distância até o contorno da janela, com os cantos arredondados: negativa por dentro. */
  vec2 halfSize = vec2((right - left) * 0.5, 4000.0);
  vec2 center = vec2((left + right) * 0.5, top + halfSize.y);
  vec2 corner = abs(p - center) - halfSize + radius;
  float signedDistance = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - radius;
  float outside = smoothstep(-0.75, 0.75, signedDistance);
  float edge = max(signedDistance, 0.0);

  float d = abs(p.x - uBeam);
  float rightSide = step(uBeam, p.x);
  float breath = 1.0 + 0.06 * sin(time * 1.3) + 0.07 * (noise(vec2(time * 2.6, 4.0)) - 0.5);

  /* As plumas: fumaça que sobe pelo raio e muda a largura dele, com frentes bem marcadas. O campo é dobrado por
     outro, mais lento, para a fumaça enrolar em vez de só deslizar. */
  vec2 flow = vec2(p.x * 0.0052, p.y * 0.0034 + time * 0.085);
  float warp = fbm(flow * 0.7 + vec2(4.0, time * 0.02));
  float plume = fbm(flow + vec2(warp * 1.7, warp * 0.6));
  float swell = smoothstep(0.3, 0.66, plume);

  /* A descida: o raio só existe acima da ponta, que cai do topo até a janela. */
  float head = uStage.x * (top + 80.0);
  float fall = 1.0 - smoothstep(head - 80.0, head, p.y);

  /* O halo em três camadas: o brilho denso colado ao núcleo, o corpo que a fumaça alarga (mais para a esquerda,
     para onde ela escapa) e o véu distante. Tudo abre em sino perto da janela. */
  /* Para a direita o raio fica fino e não abre: a luz mora sobre a janela, não no vazio ao lado dela. */
  float spread = mix(mix(0.9, 2.1, smoothstep(top - 400.0, top, p.y)), 1.0, rightSide);
  float lean = mix(1.0, 0.34, rightSide);
  float inner = exp(-d / (30.0 * mix(0.8, 1.5, swell) * mix(1.0, 0.6, rightSide) * spread));
  float body = exp(-d / (84.0 * mix(0.5, 1.75, swell) * lean * spread));
  float veil = exp(-d / (300.0 * mix(1.0, 0.3, rightSide) * spread));
  float below = 1.0 - smoothstep(top, top + 300.0, p.y);
  /* A fumaça solta: nuvens de borda macia que saem do raio para os dois lados e sobem com as plumas. */
  float puff = fbm(vec2(p.x * 0.0078 - 2.0, p.y * 0.0052 + time * 0.11) + vec2(warp * 2.2, plume * 1.3));
  float cloud = smoothstep(0.36, 0.7, puff) * exp(-d / (190.0 * spread * mix(1.0, 0.5, rightSide))) * (0.35 + 0.65 * smoothstep(0.25, 0.7, plume));
  float halo = (2.0 * inner + 1.05 * body * (0.5 + 0.65 * swell) + 0.2 * veil * (0.45 + 1.1 * warp) + 0.55 * cloud) * mix(0.4, 1.0, uStage.y) * breath * fall * below * reach;

  /* O núcleo branco, grosso, com a energia que desce por ele em rajadas. Perto da janela ele abre em curva, como
     a boca de uma corneta, e deita no clarão do topo sem quina. */
  float pulse = noise(vec2(p.y * 0.012 - time * 1.6, 9.0));
  float surge = pow(noise(vec2(7.0, p.y * 0.02 - time * 3.0)), 4.0);
  float rise = max(top - p.y, 0.0);
  float bell = (70.0 * exp(-rise / 30.0) + 26.0 * exp(-rise / 110.0)) * uStage.z * mix(1.0, 0.08, rightSide);
  float coreWidth = (10.0 + bell) * (0.92 + 0.2 * pulse);
  float core = (3.4 * exp(-pow(d / coreWidth, 2.0)) + 1.15 * exp(-d / (coreWidth * 1.9)) + 1.4 * surge * exp(-d / (coreWidth * 2.4))) * fall;

  /* A luz na borda da janela: o clarão que corre pelo topo e o fio que escorre pela lateral. */
  float alongTop = abs(min(p.x, right) - uBeam);
  float alongSide = max(p.y - top, 0.0);
  float reachTop = uStage.z * 1500.0;
  float reachSide = uStage.w * 700.0;
  float flare = 1.0 / (1.0 + pow(alongTop / 430.0, 2.0));
  flare *= 1.0 - smoothstep(620.0, 1180.0, alongTop);
  flare *= 1.0 - smoothstep(reachTop - 160.0, reachTop, alongTop);
  flare *= 0.86 + 0.3 * noise(vec2(alongTop * 0.011 - time * 0.9, 2.0));
  float side = exp(-pow(alongSide / 290.0, 2.0)) * (1.0 - smoothstep(reachSide, reachSide + 120.0, alongSide));
  float flicker = 0.62 + 0.5 * noise(vec2(alongSide * 0.018 - time * 1.5, time * 0.35));
  float lit = flare * side * mix(1.0, flicker, smoothstep(0.0, 140.0, alongSide)) * breath;
  float thickness = mix(mix(78.0, 9.0, smoothstep(0.0, 950.0, alongTop)), 24.0, smoothstep(0.0, 80.0, alongSide));
  thickness = mix(thickness, 24.0, smoothstep(right - 20.0, right + 60.0, p.x));
  float glow = exp(-edge / thickness);
  float whiteness = exp(-alongTop / 520.0) * exp(-alongSide / 320.0);

  /* O ponto do toque: um brilho branco e achatado que fica aceso, e o estalo da chegada por cima dele. */
  vec2 hit = p - vec2(uBeam, top);
  vec2 squash = vec2(mix(0.5, 2.2, rightSide), 1.4);
  float impact = uStage.z * 1.1 * exp(-length(hit * squash) / 70.0);
  float flash = uFlash * exp(-length(hit * vec2(mix(1.0, 2.2, rightSide), 1.0)) / 150.0);

  /* Os fios: linhas finas de luz que descem coladas ao raio e abrem em curva para a esquerda ao chegar na
     janela, como a corrente de um jato que bate numa parede (cada fio é uma hipérbole, distância vezes altura
     constante). Eles respiram para dentro e para fora, e um brilho corre por eles no sentido da corrente. */
  float away = uBeam - p.x;
  float height = top - p.y;
  float strands = 0.0;
  if (away > 0.0 && height > 0.0 && away < 520.0 && height < 620.0) {
    float stream = away * height;
    float slope = length(vec2(away, height));
    float along = log(away / height);
    for (int k = 0; k < 7; k++) {
      float fk = float(k);
      float radius2 = 30.0 + fk * 12.0 + fk * fk * 1.1;
      float level = radius2 * radius2 * (1.0 + 0.1 * sin(time * 0.45 + fk * 1.9));
      float line = smoothstep(1.25, 0.0, abs(stream - level) / slope);
      float run = 0.3 + 0.7 * smoothstep(0.15, 1.0, 0.5 + 0.5 * sin(along * 2.1 - time * 1.5 + fk * 2.1));
      strands += line * run * (1.0 - fk * 0.09);
    }
    strands *= smoothstep(600.0, 240.0, height) * (1.0 - smoothstep(240.0, 500.0, away)) * uStage.z * fall;
  }

  /* A poeira, em três tamanhos, sobe em volta do raio e aparece mais onde o halo é fino. */
  float specks = dust(p, 54.0, time, 1.0) + 0.7 * dust(p + 31.0, 87.0, time * 0.7, 5.0) + 1.4 * dust(p + 77.0, 131.0, time * 1.3, 9.0);
  specks *= exp(-d / mix(320.0, 120.0, rightSide)) * fall * (1.0 - smoothstep(top - 40.0, top + 200.0, p.y)) * uStage.y;

  float tintLight = halo + lit * glow * (1.0 - 0.9 * whiteness) + 0.45 * strands;
  float whiteLight = core + lit * (exp(-edge / 3.4) + 0.7 * exp(-edge / 14.0) + glow * whiteness) + impact + flash + specks + 0.5 * strands;

  /* A cor anda entre as duas do halo; o clarão da borda puxa para a fria, como a luz que bate numa superfície. */
  float edgeLight = lit * glow;
  float drift = 0.34 + 0.22 * sin(time * 0.17 + p.y * 0.0022) + (plume - 0.5) * 0.7 + 0.5 * smoothstep(0.0, 400.0, alongSide) + 0.75 * edgeLight / (halo + edgeLight + 0.001);
  /* O raio passeia devagar pela paleta. A cor de cima do raio está um pouco à frente da de baixo, e a segunda
     cor do halo é a vizinha seguinte, então ele nunca é de uma cor só. */
  float turn = uHue + p.y * 0.0005;
  vec3 tint = mix(hue(turn), hue(turn + 1.0), clamp(drift, 0.0, 1.0));
  /* A cor do token é pastel demais para luz: ela é saturada aqui, afastada do próprio cinza. */
  tint = clamp(mix(vec3(dot(tint, vec3(0.299, 0.587, 0.114))), tint, 1.55), 0.0, 1.0);

  /* O pontilhado: uma grade fina de pontos sobre o halo, que dá textura à luz onde ela é média. */
  vec2 cell = fract(p / 5.0) - 0.5;
  tintLight *= 1.0 + 0.2 * (smoothstep(0.42, 0.12, length(cell)) - 0.5);

  float tintAlpha = 1.0 - exp(-tintLight * 1.15);
  float whiteAlpha = 1.0 - exp(-whiteLight * 1.6);
  vec3 color = mix(tint * tintAlpha, vec3(1.0), whiteAlpha);
  float alpha = tintAlpha + whiteAlpha - tintAlpha * whiteAlpha;

  /* O topo some devagar para o raio nascer de trás do cabeçalho, e um grão fino evita degraus no degradê. */
  /* A luz também apaga antes da beirada direita da tela e não se afasta da janela, para nunca ser cortada. */
  float contained = (1.0 - smoothstep(right + 70.0, right + 230.0, p.x)) * smoothstep(0.0, 40.0, uSize.x - p.x);
  float fade = smoothstep(0.0, 130.0, p.y) * outside * contained;
  float grain = (hash(gl_FragCoord.xy + fract(time) * 61.0) - 0.5) * (2.0 / 255.0) * smoothstep(0.0, 0.03, alpha);
  gl_FragColor = vec4(color + grain, alpha) * fade;
}
`;

type Rgb = [number, number, number];

/** A cor calculada pelo navegador, em qualquer notação, vira três números de 0 a 1. */
function rgbOf(color: string): Rgb {
  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const context = probe.getContext("2d");
  if (!context) return [1, 1, 1];
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return [red / 255, green / 255, blue / 255];
}

/** A posição de um elemento dentro de um ancestral posicionado, sem contar as transformações da animação. */
function offsetWithin(node: HTMLElement, root: HTMLElement) {
  let x = 0;
  let y = 0;
  let current: HTMLElement | null = node;
  while (current && current !== root) {
    x += current.offsetLeft;
    y += current.offsetTop;
    current = current.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function link(gl: WebGLRenderingContext) {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

/**
 * O raio de luz do herói. Fica dentro do palco (`data-beam-stage` é o pai) e mira no elemento marcado com
 * `data-beam-landing`. `lead` é quanto esperar antes de descer, em segundos (a abertura da casa). Sem WebGL a caixa ganha `data-fallback` e o CSS desenha um feixe parado no lugar.
 */
export function SiteBeam({ lead }: { lead: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const box = canvas?.parentElement;
    const stage = box?.parentElement;
    const landing = stage?.querySelector<HTMLElement>("[data-beam-landing]");
    if (!canvas || !box || !stage || !landing) return;

    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    const program = gl ? link(gl) : null;
    if (!gl || !program) {
      box.setAttribute("data-fallback", "");
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.useProgram(program);
    const position = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.clearColor(0, 0, 0, 0);

    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const uniforms = { size: uniform("uSize"), scale: uniform("uScale"), time: uniform("uTime"), beam: uniform("uBeam"), window: uniform("uWindow"), palette: uniform("uPalette"), hue: uniform("uHue"), stage: uniform("uStage"), flash: uniform("uFlash") };

    /* Cada token é resolvido pelo navegador numa sonda dentro da caixa, que herda o tema escuro da página. */
    const probe = document.createElement("i");
    box.append(probe);
    const palette = PALETTE.flatMap((token) => {
      probe.style.color = `var(${token})`;
      return rgbOf(getComputedStyle(probe).color);
    });
    probe.remove();
    gl.uniform3fv(uniforms.palette, palette);

    /* O andamento da entrada: a descida, o halo que abre, o clarão no topo, o fio na lateral e o estalo do toque. */
    const state = { fall: 0, bloom: 0, flare: 0, side: 0, flash: 0 };
    const started = performance.now();
    let frame = 0;
    let visible = true;
    let still = false;

    const draw = () => {
      const seconds = still ? 2 : (performance.now() - started) / 1000;
      gl.uniform1f(uniforms.time, seconds);
      gl.uniform1f(uniforms.hue, seconds / COLOR_HOLD);
      gl.uniform4f(uniforms.stage, state.fall, state.bloom, state.flare, state.side);
      gl.uniform1f(uniforms.flash, state.flash);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const measure = () => {
      const width = box.clientWidth;
      const height = box.clientHeight;
      if (width === 0 || height === 0) return;

      const scale = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(MAX_PIXELS / (width * height)));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);

      const origin = offsetWithin(box, stage);
      const target = offsetWithin(landing, stage);
      const left = target.x - origin.x;
      const top = target.y - origin.y;
      const right = left + landing.offsetWidth;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const inset = Math.min(BEAM_INSET * rem, landing.offsetWidth * 0.12);

      gl.uniform2f(uniforms.size, width, canvas.height / scale);
      gl.uniform1f(uniforms.scale, scale);
      gl.uniform1f(uniforms.beam, right - inset);
      gl.uniform4f(uniforms.window, left, top, right, parseFloat(getComputedStyle(landing).borderTopRightRadius) || 0);
      draw();
    };

    const loop = () => {
      frame = 0;
      if (!visible || still || document.hidden) return;
      draw();
      frame = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (frame === 0) loop();
    };

    const resize = new ResizeObserver(measure);
    resize.observe(box);
    resize.observe(landing);
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      wake();
    });
    watch.observe(box);
    document.addEventListener("visibilitychange", wake);

    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const hit = 0.62;
      gsap
        .timeline({ delay: lead + 0.75 })
        .to(state, { fall: 1, duration: hit, ease: "power2.in" })
        .to(state, { bloom: 1, duration: 2.6, ease: "power2.out" }, hit - 0.25)
        .fromTo(state, { flash: 1 }, { flash: 0, duration: 0.9, ease: "power2.out", immediateRender: false }, hit)
        .to(state, { flare: 1, duration: 0.4, ease: "power3.out" }, hit + 0.1)
        .to(state, { side: 1, duration: 0.7, ease: "power2.out" }, hit + 0.38);
      still = false;
      wake();
    });
    media.add("(prefers-reduced-motion: reduce)", () => {
      Object.assign(state, { fall: 1, bloom: 1, flare: 1, side: 1, flash: 0 });
      still = true;
      draw();
    });

    return () => {
      media.revert();
      cancelAnimationFrame(frame);
      resize.disconnect();
      watch.disconnect();
      document.removeEventListener("visibilitychange", wake);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, [lead]);

  return (
    <div className={styles.beam} aria-hidden="true">
      <canvas ref={ref} className={styles.beamCanvas} />
    </div>
  );
}
