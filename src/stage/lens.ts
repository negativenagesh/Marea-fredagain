/**
 * Lens and post: one cheap full-screen pass on the world container (barrel distortion with an
 * optional chromatic split and a dim for blackouts), then the painted vignette and film grain as
 * screen-space sprites above it.
 */
import { Container, Filter, GlProgram, Rectangle, Sprite, TilingSprite, type Texture } from 'pixi.js';
import { hash01 } from '../core/rng';

const vertex = /* glsl */ `
in vec2 aPosition;
out vec2 vUv;
out vec2 vMax;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
void main(void) {
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  gl_Position = vec4(position, 0.0, 1.0);
  vUv = aPosition;
  vMax = uOutputFrame.zw * uInputSize.zw;
}`;

// Barrel map that never samples outside the source: the corners stay put and everything else is
// pulled towards the centre, so the middle of the frame is magnified by (1 + k).
const fragment = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec2 vMax;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputClamp;
uniform float uK;
uniform float uChroma;
uniform float uDim;
vec2 warp(vec2 p, float r2, float k) {
  vec2 uv = 0.5 + 0.5 * p * (1.0 + k * r2) / (1.0 + k);
  return clamp(uv * vMax, uInputClamp.xy, uInputClamp.zw);
}
void main(void) {
  vec2 p = vUv * 2.0 - 1.0;
  float r2 = (p.x * p.x + 0.31640625 * p.y * p.y) / 1.31640625;
  vec4 c = texture(uTexture, warp(p, r2, uK));
  if (uChroma > 0.0005) {
    float d = uChroma * r2;
    c.r = texture(uTexture, warp(p * (1.0 - d), r2, uK)).r;
    c.b = texture(uTexture, warp(p * (1.0 + d), r2, uK)).b;
  }
  finalColor = vec4(c.rgb * uDim, c.a);
}`;

export function createLens(world: Container, k: number, vignetteTex: Texture | null, grainTex: Texture | null) {
  const filter = new Filter({
    glProgram: GlProgram.from({ vertex, fragment, name: 'starline-lens' }),
    resources: {
      lensUniforms: {
        uK: { value: k, type: 'f32' },
        uChroma: { value: 0, type: 'f32' },
        uDim: { value: 1, type: 'f32' },
      },
    },
  });
  filter.resolution = 1;
  filter.padding = 0;
  // Pixi maps filterArea through the container's world transform and then fits it to the
  // viewport, so a huge local rectangle always resolves to exactly the 1920x1080 screen,
  // whatever the camera does to the world container.
  world.filterArea = new Rectangle(-40000, -40000, 80000, 80000);
  world.filters = [filter];
  const u = filter.resources.lensUniforms.uniforms as { uK: number; uChroma: number; uDim: number };

  // screen-space overlays live in the scene's `screen` container (the world's sibling)
  const stage = world.parent;
  const screen = stage?.children.find((c) => c.label === 'screen') ?? stage ?? world;
  const overlay = new Container();
  overlay.label = 'stage:post';
  screen.addChild(overlay);
  let grain: TilingSprite | null = null;
  if (vignetteTex) {
    const v = new Sprite(vignetteTex);
    v.width = 1920; v.height = 1080;
    overlay.addChild(v);
  }
  if (grainTex) {
    grain = new TilingSprite({ texture: grainTex, width: 1920, height: 1080 });
    overlay.addChild(grain);
  }

  return {
    update(t: number, chroma: number, dim: number) {
      u.uChroma = chroma;
      u.uDim = dim;
      if (grain) {
        // new grain 24 times a second, picked by a hash of the frame number
        const f = Math.floor(t * 24 + 1e-6);
        grain.tilePosition.set(Math.floor(hash01(f, 71) * 256), Math.floor(hash01(f, 72) * 256));
      }
    },
  };
}
