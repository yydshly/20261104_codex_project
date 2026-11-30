import { clamp, world } from "./perspective.js";

// Each fragment casts a ray from the observer through the perspective camera.
// Convert ENU -> north/west/up -> J2000 before sampling the celestial panorama.
const vertex = `
attribute vec2 corner;
varying vec2 screen;
void main(){ screen=corner; gl_Position=vec4(corner,0.,1.); }`;
const fragment = `
precision highp float;
varying vec2 screen;
uniform vec3 rightAxis,upAxis,forwardAxis,sunAxis;
uniform mat3 toJ2000;
uniform vec2 extent;
uniform sampler2D panorama;
uniform float twilight,daylight;
const float PI=3.14159265359;
void main(){
  vec3 ray=normalize(forwardAxis + screen.x*extent.x*rightAxis + screen.y*extent.y*upAxis);
  vec3 eq=toJ2000*vec3(ray.y,-ray.x,ray.z);
  vec2 uv=vec2(fract(.5-atan(eq.y,eq.x)/(2.*PI)),.5-asin(clamp(eq.z,-1.,1.))/PI);
  vec3 dust=texture2D(panorama,uv).rgb;
  float haze=exp(-max(ray.z,0.)*4.8);
  float glow=4.*twilight*(1.-twilight)*pow(max(dot(ray,sunAxis),0.),5.);
  vec3 base=mix(vec3(.021,.034,.080),vec3(.145,.198,.272),haze);
  base+=twilight*vec3(.06,.09,.14)*(.35+.65*haze);
  base+=glow*vec3(.30,.12,.045);
  base=mix(base,mix(vec3(.13,.31,.55),vec3(.57,.67,.75),haze),daylight);
  vec3 sky=base+dust*vec3(.75,.83,.95)*(1.-.56*haze)*pow(1.-twilight,1.2);
  if(ray.z<0.)sky=mix(vec3(.035,.055,.083),vec3(.064,.092,.12),exp(ray.z*9.));
  gl_FragColor=vec4(sky,1.);
}`;
function shaders(gl) {
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGB,
    1,
    1,
    0,
    gl.RGB,
    gl.UNSIGNED_BYTE,
    new Uint8Array([0, 0, 0]),
  );
  const uniforms = Object.fromEntries(
    ["rightAxis", "upAxis", "forwardAxis", "sunAxis", "toJ2000", "extent", "twilight", "daylight"].map(
      (n) => [n, gl.getUniformLocation(program, n)],
    ),
  );
  return { uniforms, texture };
}
function softwareSky(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let pixels, tw, th;
  return {
    image(img) {
      const t = document.createElement("canvas");
      tw = t.width = Math.min(2048, img.width);
      th = t.height = tw / 2;
      const c = t.getContext("2d");
      c.drawImage(img, 0, 0, tw, th);
      pixels = c.getImageData(0, 0, tw, th).data;
    },
    draw(frame, m, twilight, daylight, sunAxis) {
      // Keep pixel work bounded on devices without WebGL; stars render at full resolution.
      const w = Math.min(460, Math.ceil(frame.width * 0.55)),
        h = Math.max(1, Math.round((w * frame.height) / frame.width));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const data = ctx.createImageData(w, h),
        out = data.data,
        f = (frame.focal * w) / frame.width,
        dusk = 4 * twilight * (1 - twilight),
        dust = Math.pow(1 - twilight, 1.2);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const dx = (x + 0.5 - w / 2) / f,
            dy = (h / 2 - y - 0.5) / f;
          const E = frame.forward[0] + dx * frame.right[0] + dy * frame.up[0];
          const N = frame.forward[1] + dx * frame.right[1] + dy * frame.up[1];
          const U = frame.forward[2] + dy * frame.up[2],
            len = Math.hypot(E, N, U),
            z = U / len;
          const haze = Math.exp(-Math.max(z, 0) * 4.8);
          const X = N * m[0] - E * m[3] + U * m[6],
            Y = N * m[1] - E * m[4] + U * m[7],
            Z = N * m[2] - E * m[5] + U * m[8];
          let ix = 0;
          if (pixels) {
            const u = 0.5 - Math.atan2(Y, X) / (2 * Math.PI),
              v = 0.5 - Math.asin(clamp(Z / len, -1, 1)) / Math.PI;
            ix =
              (Math.min(th - 1, Math.floor(v * th)) * tw +
                ((Math.floor(u * tw) + tw) % tw)) *
              4;
          }
          const p = (y * w + x) * 4,
            fade = (1 - 0.56 * haze) * dust,
            glow = dusk && dusk * Math.pow(Math.max((E * sunAxis[0] + N * sunAxis[1] + U * sunAxis[2]) / len, 0), 5),
            light = twilight * (0.35 + 0.65 * haze),
            skyRed = 5 + 32 * haze + light * 15 + glow * 77,
            skyGreen = 9 + 41 * haze + light * 23 + glow * 31,
            skyBlue = 20 + 49 * haze + light * 36 + glow * 11;
          out[p] =
            z < 0
              ? 13
              : skyRed * (1 - daylight) + daylight * (33 + 112 * haze) +
                (pixels?.[ix] || 0) * 0.75 * fade;
          out[p + 1] =
            z < 0
              ? 20
              : skyGreen * (1 - daylight) + daylight * (79 + 92 * haze) +
                (pixels?.[ix + 1] || 0) * 0.83 * fade;
          out[p + 2] =
            z < 0
              ? 30
              : skyBlue * (1 - daylight) + daylight * (140 + 51 * haze) +
                (pixels?.[ix + 2] || 0) * 0.95 * fade;
          out[p + 3] = 255;
        }
      ctx.putImageData(data, 0, 0);
    },
  };
}
export function createBackdrop(element, redraw) {
  let canvas = element,
    gl,
    program,
    soft,
    image;
  function useSoftware() {
    if (gl) {
      const replacement = canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      canvas = replacement;
      gl = null;
    }
    soft = softwareSky(canvas);
    if (image) soft.image(image);
  }
  function upload() {
    if (!image) return;
    if (soft) {
      soft.image(image);
      return;
    }
    gl.bindTexture(gl.TEXTURE_2D, program.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  }
  try {
    gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
    });
    if (gl) {
      program = shaders(gl);
      canvas.addEventListener(
        "webglcontextlost",
        (e) => {
          e.preventDefault();
          useSoftware();
          redraw();
        },
        { once: true },
      );
    } else useSoftware();
  } catch {
    useSoftware();
  }
  const asset = new Image();
  asset.onload = () => {
    image = asset;
    upload();
    redraw();
  };
  asset.src = new URL("./assets/milkyway-j2000.webp", import.meta.url).href;
  return (frame, sky) => {
    const twilight = clamp((sky.sunAlt + 16) / 18, 0, 1),
      daylight = clamp((sky.sunAlt + 1) / 10, 0, 1),
      sunAxis = world(sky.sun.az, sky.sun.alt),
      m = sky.toJ2000;
    if (soft) {
      soft.draw(frame, m, twilight, daylight, sunAxis);
      return;
    }
    const scale = Math.min(
      1.3,
      window.devicePixelRatio || 1,
      1600 / frame.width,
    );
    const w = Math.round(frame.width * scale),
      h = Math.round(frame.height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    const u = program.uniforms;
    gl.uniform3fv(u.rightAxis, frame.right);
    gl.uniform3fv(u.upAxis, frame.up);
    gl.uniform3fv(u.forwardAxis, frame.forward);
    gl.uniform3fv(u.sunAxis, sunAxis);
    gl.uniformMatrix3fv(u.toJ2000, false, m);
    gl.uniform2f(
      u.extent,
      frame.width / (2 * frame.focal),
      frame.height / (2 * frame.focal),
    );
    gl.uniform1f(u.twilight, twilight);
    gl.uniform1f(u.daylight, daylight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
