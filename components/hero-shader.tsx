'use client';

import { useEffect, useRef } from 'react';

// Behind the hero headline: a few slow ribbons of light (fine threads that twist as they drift),
// drawn with a WebGL shader. White light in the dark theme, soft grey in the light theme; only the
// ribbons are painted, the page colour shows through everywhere else. Fades out above the words.
// No WebGL: nothing is drawn. Reduced motion: one still frame. Pauses when off screen.

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

const FRAG = `
precision highp float;
uniform vec2 res; uniform float t; uniform float dark;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<3;i++){ v+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
// A ribbon of fine threads along y = y0 - k (x - x0)^2, twisting (width to ~0 and back) as it goes.
float ribbon(vec2 uv, float x0, float y0, float k, float w, float ph, float T){
  float warp = (fbm(vec2(uv.x*.8 + ph, T)) - .5) * .35;
  float v = uv.y - (y0 - k*(uv.x - x0)*(uv.x - x0)) - warp;
  float tw = sin(uv.x*2.1 + ph + T*2.4);
  float width = w * (.18 + .82*abs(tw));
  float env = exp(-(v*v)/(width*width));
  float threads = pow(.5 + .5*cos(v/width*9.), 6.);
  float face = .55 + .45*tw;
  float glow = exp(-(v*v)/(width*width*10.)) * .1;
  return env*(.25 + .55*threads)*face + glow;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - .5*res) / res.y;
  uv.x *= max(1., 1.25 * res.y / res.x); // narrow screens: keep the arcs wide
  float T = t*.05;
  float I = 0.;
  I += ribbon(uv, -.35, .62, .55, .11, 0., T);
  I += ribbon(uv,  .45, .78, .75, .085, 2.4, T*1.1) * .85;
  I += ribbon(uv,  .0, .95, .35, .06, 4.1, T*.9) * .6;
  I *= smoothstep(.02, .42, uv.y + .18*abs(uv.x));
  I *= 1. - .65*exp(-pow(uv.x/.55, 2.)) * (1. - smoothstep(.12, .45, uv.y)); // clear behind the words
  float a = clamp(dark > .5 ? I : I*.42, 0., 1.);
  vec3 ink = dark > .5 ? vec3(1.) : vec3(.094,.094,.106);
  gl_FragColor = vec4(ink*a, a);
}`;

export function HeroShader() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;

    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(program, 'res');
    const uT = gl.getUniformLocation(program, 't');
    const uDark = gl.getUniformLocation(program, 'dark');

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now() - 12000; // start mid-drift, not at the same pose every time
    let raf = 0;
    let visible = true;

    const draw = () => {
      gl.uniform1f(uT, still ? 12 : (performance.now() - start) / 1000);
      gl.uniform1f(uDark, document.documentElement.dataset.theme === 'dark' ? 1 : 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = () => {
      draw();
      raf = visible && !still && !document.hidden ? requestAnimationFrame(loop) : 0;
    };
    const resume = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };
    // Rendered a little under full resolution: the ribbons are soft, so it can't be seen.
    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2) * 0.75;
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      draw();
    };

    resize();
    canvas.style.opacity = '1';
    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      resume();
    });
    seen.observe(canvas);
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    document.addEventListener('visibilitychange', resume);
    resume();

    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      seen.disconnect();
      theme.disconnect();
      document.removeEventListener('visibilitychange', resume);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className='pointer-events-none absolute inset-x-0 top-0 -z-10 h-[min(100svh,960px)] w-full opacity-0 transition-opacity duration-1000'
    />
  );
}
