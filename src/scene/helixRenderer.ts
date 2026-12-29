import { waveTravel, waveWidth, type Pulse } from './pulse'

// A single buffer of particles in cylindrical coordinates. Bundles of fine
// filaments share a winding axis with the bridges and suspended dust. Keeping
// the projection in the vertex shader lets the entire scene turn in one draw.
const vertex = (count: number) => `
precision highp float;
attribute vec4 position; // height, radius, angle offset, drift or signed 1-based rung index
attribute vec4 light;    // strand or packed rung color, diameter, energy, random phase
uniform float turn, time, scale, highlighted;
uniform float tilt;
uniform vec4 strandTint;
uniform vec4 impulse; // origin, radius, strength
uniform vec3 rungMotion[${count}];
varying vec3 color;
varying float softness;
void main() {
  float t = position.x;
  float phase = light.w;
  float a = t * .0077 + turn + position.z;
  float r = position.y;
  float wave = time * .48 + t * .012 + phase;
  if (light.x >= 0.) r += sin(wave) * position.w;
  float z = r * sin(a);
  vec2 p = mat2(.852,.524,-.524,.852) * vec2(r * cos(a), t + tilt*z);
  // Let a tap send a damped wave across the fibers.
  float ripple = 0.;
  if (impulse.w > 0.) {
    vec2 delta = p - impulse.xy;
    float distanceToWave = (length(delta) - impulse.z) * ${waveWidth};
    ripple = exp(-distanceToWave*distanceToWave) * impulse.w;
    vec2 shift = delta / max(1.,length(delta)) * ripple * (${waveTravel.toFixed(1)} + 8.*sin(phase));
    if (light.x < 0.) {
      // The inscription and its fibers move together. Let the two ends
      // flex back into the wave traveling along the outer strands.
      vec3 center = rungMotion[int(abs(position.w)) - 1];
      float flex = smoothstep(68., 190., abs(r));
      shift = mix(center.xy, shift, flex);
      ripple = mix(center.z, ripple, flex);
    }
    p += shift;
  }
  gl_Position = vec4(p.x*.002, -p.y*.002, 0., 1.);
  float defocus = min(1.5, abs(z - 65.) / 275.);
  float blur = pow(defocus, 3.) * 4.5;
  float selected = 1. - smoothstep(10., 15., abs(t - highlighted));
  // Negative values encode the exact RGB of one résumé item. All its
  // fibers run from -195 to +195 on the very same axis as the strands.
  if (light.x < 0.) {
    vec3 rgb = mod(floor(-light.x / vec3(65536., 256., 1.)), 256.) / 255.;
    float extent = length(vec2(cos(a), tilt*sin(a)));
    float shimmer = pow(.5 + .5*cos(r*.024 - time*2.5 + t), 8.);
    // Carry light along the rims, with a quieter center for the inscription.
    float edge = smoothstep(28., 165., abs(r));
    float rim = position.w < 0. ? 1. : 0.;
    float falloff = mix(.24 + .76*edge, .74 + .26*edge, rim);
    float energy = light.z * falloff * extent * (.89 + .13*shimmer + .09*sin(phase+time*2.));
    gl_PointSize = max(1., light.y * scale * (1. + selected*.28));
    softness = 0.;
    color = pow(rgb, vec3(1.35)) * energy * (1. + selected*(.74 + .46*shimmer) + ripple);
    return;
  }
  float diameter = light.y + blur + selected * 2.;
  gl_PointSize = max(1., diameter * scale);
  softness = min(1., blur * .65);
  float pulse = pow(.5 + .5*cos(.015*t - time * 1.5 + light.x * 2.), 10.);
  float brightness = light.z * (1. - .74*smoothstep(0., 1., defocus));
  brightness *= light.y / diameter;
  brightness *= 1. + 2.4*ripple + pulse*.9 + .19*sin(time*1.8 + 5.*phase);
  brightness *= 1. + selected * 1.4;
  vec3 copper = vec3(1.,.215,.042) + vec3(0.,.18,.09)*sin(phase)*sin(phase);
  vec3 silver = vec3(.66,.715,.8);
  // Keep a pearly highlight on one strand and a more saturated color on
  // the other. The phase belongs to a whole filament, not a single point.
  float dye = (.36 + .48*light.x + .14*sin(phase)) * strandTint.a;
  color = mix(mix(silver, copper, light.x), strandTint.rgb, dye) * brightness;
}`
const fragment = `
precision mediump float;
varying vec3 color;
varying float softness;
void main() {
  vec2 v = 2.*gl_PointCoord-1.;
  float d = dot(v,v);
  float core = mix(exp(-3.5*d), .58 * (1. - smoothstep(.22,1.,d)), softness);
  gl_FragColor = vec4(color * core, 1.);
}`

export type Rung = { height: number; color: string }

function particles(rungs: Rung[]) {
  let seed = 1627
  const rand = () => ((seed = Math.imul(seed, 16807) >>> 0) / 4294967296)
  const noise = () => rand() + rand() + rand() - 1.5
  // Build the GPU buffer directly. Avoid a large intermediate array of doubles.
  const stride = 8
  let data = new Float32Array(stride * 300_000)
  let cursor = 0
  function add(t: number, r: number, angle: number, drift: number, heat: number, diameter: number, power: number, phase: number) {
    if (cursor === data.length) {
      const larger = new Float32Array(cursor * 2)
      larger.set(data)
      data = larger
    }
    data[cursor++] = t
    data[cursor++] = r
    data[cursor++] = angle
    data[cursor++] = drift
    data[cursor++] = heat
    data[cursor++] = diameter
    data[cursor++] = power
    data[cursor++] = phase
  }

  for (const side of [0, 1]) {
    const base = side * Math.PI
    for (let i = 0; i < 125; i++) {
      const phase = rand() * 6.28
      const spread = 15 + rand() ** 2 * 57
      const step = 1.15 + rand() * 3.7
      const weight = .16 + rand() ** 3 * .65
      const size = 1.1 + 1.9 * rand()
      for (let t = -780 + rand() * step; t < 780; t += step) {
        const f = phase + .008*t + Math.sin(t*.006)*.45
        const radius = 195 + spread * Math.cos(f) + noise() * 1.3
        const angle = base + spread * Math.sin(f) / 202 + noise() * .006
        add(t, radius, angle, spread*.15, side, size, (side ? 1.24 : .92)*weight*(.35+rand()), phase)
      }
    }
    // A few long unbroken fibers wind around the cloud.
    for (let i = 0; i < 19; i++) {
      const phase = rand() * 6.28
      const spread = 36 + rand()*70
      for (let t = -740; t < 740; t += .78) {
        const f = .006*t + phase
        const r = 195 + Math.cos(f)*spread
        add(t, r, base + Math.sin(f)*spread/212, spread*.14, side, 1.45, .25 + .13*Math.sin(t*.015+phase), phase)
      }
    }
    // Hot glints and a loose halo of sparks shed from each strand.
    for (let i = 0; i < 13400; i++) {
      const t = (rand() - .5)*1550
      const phase = rand()*6.28
      const spread = 28 + rand() ** 3 * 245
      const r = 195 + noise()*spread
      const a = base + noise()*spread/174
      const s = rand() ** 5
      add(t, r, a, spread*.18, side, 1.3+s*4.8, .15+rand()*.95, phase)
      if (s > .78) add(t, r, a, spread*.18, side, 22+s*16, .042, phase)
    }
    // Diffuse pools of light around the filaments.
    for (let t = -770; t < 770; t += 5) {
      add(t, 195, base, 0, side, 190, .012, 1)
    }
  }
  // A luminous core, fine filaments and a soft halo make a single bar.
  // There are no filler bars between the selectable ones.
  for (const [index, { height: t, color }] of rungs.entries()) {
    const rung = index + 1
    const pigment = -parseInt(color.slice(1), 16)
    for (let r = -195; r <= 195; r += 1.5) {
      add(t, r, 0, rung, pigment, 23, .067, 1)
      add(t, r, 0, rung, pigment, 50, .008, 2)
      for (const sign of [-1, 1]) {
        add(t + sign*10.5, r, 0, -rung, pigment, 2, .62, 1)
        add(t + sign*9, r, 0, -rung, pigment, 8, .068, 2)
        add(t + noise()*17, r, noise()*.016, rung, pigment, 1.6 + rand()*2.3, rand()*.86, rand()*6.28)
      }
    }
    for (const sign of [-1, 1]) {
      add(t, sign*195, 0, rung, pigment, 24, 1.5, 1)
      add(t, sign*195, 0, rung, pigment, 72, .38, 1)
    }
  }
  return data.subarray(0, cursor)
}

export function createHelix(canvas: OffscreenCanvas, rungs: Rung[]) {
  const gl = canvas.getContext('webgl', {
    alpha: false, antialias: false, depth: false, failIfMajorPerformanceCaveat: true,
  })
  if (!gl) return null
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  if (info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) return null

  const program = gl.createProgram()
  const buffer = gl.createBuffer()
  if (!program || !buffer) return null
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex(rungs.length)], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    gl.deleteBuffer(buffer)
    return null
  }
  gl.useProgram(program)
  const data = particles(rungs)
  const count = data.length / 8
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  for (const [index, name] of ['position', 'light'].entries()) {
    const attribute = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(attribute)
    gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 32, index * 16)
  }
  const turn = gl.getUniformLocation(program, 'turn')
  const highlighted = gl.getUniformLocation(program, 'highlighted')
  const strandTint = gl.getUniformLocation(program, 'strandTint')
  const clock = gl.getUniformLocation(program, 'time')
  const tilt = gl.getUniformLocation(program, 'tilt')
  const impulse = gl.getUniformLocation(program, 'impulse')
  const rungMotion = gl.getUniformLocation(program, 'rungMotion[0]')
  const scale = gl.getUniformLocation(program, 'scale')
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)
  return {
    resize(size: number) {
      canvas.width = canvas.height = size
      gl.viewport(0, 0, size, size)
      gl.uniform1f(scale, size/1000)
    },
    draw(time: number, angle: number, pitch: number, pulse: Pulse | null, highlight: number, light: number[]) {
      gl.uniform1f(turn, angle)
      gl.uniform4fv(strandTint, light)
      gl.uniform1f(highlighted, highlight)
      gl.uniform1f(clock, time)
      gl.uniform1f(tilt, pitch)
      if (pulse) {
        gl.uniform4f(impulse, pulse.x, pulse.y, pulse.radius, pulse.strength)
        gl.uniform3fv(rungMotion, pulse.offsets)
      } else gl.uniform4f(impulse, 0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, count)
    },
  }
}
