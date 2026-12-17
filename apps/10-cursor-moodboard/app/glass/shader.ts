/* The glass shader, GLSL ES 3.0. One fullscreen triangle; everything
   happens per pixel in the fragment stage:

   1. Screen space (CSS px, centred) turned by `angle` into u (along the
      planes) and v (across them), v bent by a slow noise field
      (`refract`) so edges waver like things seen through glass. The
      stack is a sawtooth in v: plane k owns the pitch [k, k+1), lit
      edge at its bottom, foot under plane k+1. Each plane hashes its own
      length, slide, width (some slivers) and streak of light.
   2. Shading, monochrome: dark glass by an ambient key, sunk toward
      each foot, a smeared streak along its length; a near-white rim
      whose channels split by `chroma`, a cold line outside it. Feet and
      tips fade with grain dithering the feather, so they stipple.
   3. The reveal, tiered like /type: m = lensT + noiseAmp·n, n three
      octaves of value noise. Under litUntil: the glass at full light; under
      mutedUntil: dim, grainier, punched with holes; past it, ghost.
      Every ring edge is torn by the noise and speckled by the grain.
   4. A lamp behind the planes at the pointer: through each plane,
      displaced by its own hash and the refraction; directly in the gaps;
      caught by the edges facing it. Its hue at its centre, white as it
      spreads; faint past the rings, a lamp behind a dark sheet.
   5. Grain over all of it, heavier in shadows, feathers and the muted
      ring.

   Output is premultiplied: the page's own dark shows through. */

export const VERTEX = /* glsl */ `#version 300 es
void main() {
	vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
	gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

/** Scalar uniforms read straight from the Tuner's values, by name. */
export const SCALARS = [
	'angle',
	'bandWidth',
	'gap',
	'widthJitter',
	'refract',
	'bodyLight',
	'depth',
	'smear',
	'edgeSoftness',
	'planeCount',
	'planeLength',
	'lengthJitter',
	'stepOffset',
	'endFeather',
	'tipCut',
	'outerThin',
	'lightAngle',
	'shadow',
	'rimWidth',
	'highlight',
	'coldRim',
	'chroma',
	'grainAlpha',
	'grainSize',
	'featherGrain',
	'lensInner',
	'lensOuter',
	'falloffPower',
	'noiseScale',
	'noiseAmp',
	'noiseDetail',
	'noiseSpeed',
	'maskFeather',
	'ghostAlpha',
	'litUntil',
	'mutedUntil',
	'mutedLevel',
	'mutedHoles',
	'lightRadius',
	'lightPower',
	'lightIntensity',
	'gapBleed',
	'ghostLight',
] as const;

/** Uniforms the renderer computes each frame. */
export const DERIVED = [
	'resolution',
	'ratio',
	'time',
	'frame',
	'pointer',
	'presence',
	'lamp',
	'cold',
] as const;

const declarations = SCALARS.map(name => `uniform float u_${name};`).join('\n');

export const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

uniform vec2 u_resolution; // device px
uniform float u_ratio;     // device px per CSS px
uniform float u_time;      // s
uniform float u_frame;     // frame counter, wraps
uniform vec2 u_pointer;    // device px, origin bottom left
uniform float u_presence;  // 0 closed lens, 1 open
uniform vec3 u_lamp;      // the lamp's colour at its centre, unit luma
uniform vec3 u_cold;
${declarations}

out vec4 outColor;

// Hash without sine (Dave Hoskins): cheap, stable on every GPU.
float hash11(float p) {
	p = fract(p * 0.1031);
	p *= p + 33.33;
	p *= p + p;
	return fract(p);
}

float hash13(vec3 p) {
	p = fract(p * 0.1031);
	p += dot(p, p.zyx + 31.32);
	return fract((p.x + p.y) * p.z);
}

// Value noise in [-1, 1]: the same field the canvas pages tear with.
float valueNoise(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	vec3 w = f * f * (3.0 - 2.0 * f);
	float a = mix(hash13(i), hash13(i + vec3(1, 0, 0)), w.x);
	float b = mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), w.x);
	float c = mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), w.x);
	float d = mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), w.x);
	return mix(mix(a, b, w.y), mix(c, d, w.y), w.z) * 2.0 - 1.0;
}

// The refraction field's frequency, per px: long along the planes,
// shorter across, so the bending reads as the glass, not as wobble.
const float BEND_ALONG = 0.0035;
const float BEND_ACROSS = 0.007;

// Plane k of the stack, counted from the bottom (0) up: where it starts
// along u, how long it is, its width as a share of the pitch, its
// brightness, its streak of light (centre and length, as shares of its
// length), and whether it exists.
struct Plane {
	float start;
	float len;
	float width;
	float light;
	float smearAt;
	float smearLen;
	float shift;
	float on;
};

Plane plane(float k) {
	float count = max(floor(u_planeCount + 0.5), 1.0);
	float centred = k + 0.5 - 0.5 * count;
	float r = abs(centred) / max(0.5 * (count - 1.0), 0.5);
	float slide = hash11(k * 1.618 + 0.5) - 0.5;
	float stretch = hash11(k * 2.718 + 3.1) - 0.5;
	float tone = hash11(k * 0.577 + 7.3);
	float cut = hash11(k * 4.123 + 1.7);
	Plane p;
	p.len = u_planeLength * (1.0 + stretch * u_lengthJitter);
	p.start = -0.5 * p.len + centred * u_stepOffset
		+ slide * u_lengthJitter * u_planeLength * 0.5;
	float thin = mix(1.0, u_outerThin, r * r);
	// Most planes lose a little width, about one in three becomes a sliver.
	float sliver = smoothstep(0.6, 0.75, cut);
	float share = mix(0.7 + 0.3 * tone, 0.12, sliver);
	p.width = (1.0 - u_gap) * thin * mix(1.0, share, u_widthJitter);
	p.light = sqrt(thin) * (0.8 + 0.2 * tone);
	p.smearAt = hash11(k * 3.31 + 0.9);
	p.smearLen = mix(0.12, 0.4, hash11(k * 5.71 + 2.2));
	p.shift = hash11(k * 7.13 + 4.4) * 2.0 - 1.0;
	p.on = step(0.0, k) * step(k, count - 1.0);
	return p;
}

// A feather from 0 at 'from' to 1 at 'from + width', its edge dithered
// by the grain so it stipples instead of blurring.
float feather(float x, float width, float grain) {
	float w = max(width, 1e-3);
	return smoothstep(0.0, 1.0, x / w + grain * u_featherGrain);
}

// Both ends of a plane at u, faded over endFeather.
float ends(Plane p, float u, float grain) {
	float t = u - p.start;
	return feather(t, u_endFeather, grain) * feather(p.len - t, u_endFeather, grain);
}

// A rim line's profile: 1 at s = 0, falling off over the rim width.
float line(float s) {
	return exp(-abs(s) / max(u_rimWidth, 0.1));
}

// The lamp's strength d px from it: 1 at its centre, falling over
// lightRadius with the shape lightPower (1 a long soft tail, 2 a pool).
float glow(float d) {
	return u_presence * exp(-pow(d / max(u_lightRadius, 1.0), max(u_lightPower, 0.1)));
}

// The lamp's colour at a strength: its hue at the centre, white as it
// spreads.
vec3 lampColour(float g) {
	return mix(vec3(1.0), u_lamp, smoothstep(0.35, 1.0, g));
}

// 1 inside a mask ring (m under its edge), 0 past it.
float ring(float m, float edge) {
	return 1.0 - smoothstep(edge - u_maskFeather, edge, m);
}

void main() {
	vec2 frag = gl_FragCoord.xy;
	vec2 p = (frag - 0.5 * u_resolution) / u_ratio;
	float aa = 1.0 / u_ratio;
	float grain = hash13(vec3(floor(frag / (u_grainSize * u_ratio)), u_frame)) - 0.5;

	// Plane space: u down the planes (down and right), v across them,
	// bent by the refraction field.
	float a = radians(u_angle);
	vec2 along = vec2(cos(a), -sin(a));
	vec2 across = vec2(sin(a), cos(a));
	float u = dot(p, along);
	float w = dot(p, across);
	float pitch = max(u_bandWidth, 1.0);
	float count = max(floor(u_planeCount + 0.5), 1.0);
	float bend = valueNoise(vec3(u * BEND_ALONG, w * BEND_ACROSS, 3.7));
	// v counts from the stack's bottom edge, so plane k owns [k, k+1).
	float v = w + 0.5 * count * pitch + u_refract * bend;
	// Tips cut toward the horizontal: u slides by the height into a plane.
	float slant = u_tipCut * cos(a) / max(sin(a), 0.05);

	// The lamp behind the planes, at the smoothed pointer, CSS px.
	vec2 lampAt = (u_pointer - 0.5 * u_resolution) / u_ratio;

	// The ambient key: a broad gradient across the whole stack.
	float l = radians(u_lightAngle);
	float reach = 0.5 * length(u_resolution / u_ratio);
	float sheen = clamp(0.5 + dot(p, vec2(cos(l), sin(l))) / reach, 0.0, 1.0);

	// Body: the plane whose pitch holds the pixel.
	float k = floor(v / pitch);
	Plane pk = plane(k);
	float span = pitch * pk.width;
	float x = v - k * pitch;              // px up from the lit edge
	float foot = x / span;                // 0 lit edge, 1 foot
	float tips = ends(pk, u - slant * x, grain);
	float soft = min(u_edgeSoftness, span);
	float cover = smoothstep(0.0, aa, x)
		* (1.0 - feather(x - span + soft, soft, grain))
		* tips * pk.on;
	// The step's shadow gathers in the top half, under the plane above.
	float sunk = smoothstep(0.4, 1.0, foot);
	float t = (u - slant * x - pk.start) / pk.len;
	float streak = exp(-pow((t - pk.smearAt) / pk.smearLen, 2.0))
		* (1.0 - 0.7 * foot) * (0.75 + 0.25 * bend);
	float lum = u_bodyLight * mix(u_depth, 1.0, sheen) * (1.0 - u_shadow * sunk)
		+ u_smear * streak * mix(0.3, 1.0, sheen) * (1.0 - u_shadow * sunk)
		+ 0.25 * u_highlight * sheen * exp(-5.0 * foot);
	lum *= pk.light;
	// The lamp seen through plane k: displaced, each sheet bending it its
	// own way, and dimmed where the glass sinks into the step's shadow.
	vec2 seen = lampAt + (along * pk.shift * 2.0 + across * bend) * u_refract;
	float through = glow(length(p - seen));
	vec3 transmitted = lampColour(through) * through * u_lightIntensity
		* (1.0 - 0.5 * u_shadow * sunk) * pk.light;
	// The lamp seen directly, through the gaps and the thinning glass.
	float direct = glow(length(p - lampAt));
	vec3 haze = lampColour(direct) * direct * u_lightIntensity;

	// Rims: the nearest lit edge. A near-white line just inside it whose
	// channels split apart (red deeper in, blue out toward the dark), and
	// a cold line beyond it.
	float b = floor(v / pitch + 0.5);
	Plane pb = plane(b);
	float sd = v - b * pitch;             // > 0 inside plane b
	float core = sd - u_rimWidth;
	vec3 hot = vec3(line(core - 0.5 * u_chroma), line(core), line(core + 0.5 * u_chroma));
	float cold = line(sd + 0.5 * u_chroma + u_rimWidth) * (1.0 - step(0.0, sd));
	float edgeOn = ends(pb, u - slant * max(sd, 0.0), grain) * pb.on * pb.light;
	// The lamp catches the edges that face it (an edge looks down the
	// stack, along -across), so the glints travel with the pointer.
	vec2 edgeSeen = lampAt + (along * pb.shift * 2.0 + across * bend) * u_refract;
	vec2 toLamp = edgeSeen - p;
	float facing = max(0.0, dot(toLamp, -across) / (length(toLamp) + 1.0));
	float caught = glow(length(toLamp));
	vec3 catchLight = lampColour(caught) * caught * (0.3 + 0.7 * facing) * u_lightIntensity;
	vec3 rim = (hot * u_highlight * (0.3 * mix(0.3, 1.0, sheen) + catchLight)
		+ u_cold * cold * u_coldRim) * edgeOn;

	// The cold tint where the tips dissolve, strongest in their outer,
	// thinner reach (peak at a third of the way in).
	float thinning = 1.0 - tips;
	float fringe = tips * thinning * thinning * 6.75 * pk.on;
	vec3 glass = (vec3(lum) + transmitted) * cover + haze * u_gapBleed * (1.0 - cover)
		+ rim + u_cold * fringe * u_coldRim * 0.4;

	// The reveal, in rings.
	float inner = min(u_lensInner, u_lensOuter);
	float outer = max(max(u_lensInner, u_lensOuter), inner + 1.0);
	float dist = length(frag - u_pointer) / u_ratio;
	float lensT = pow(max(0.0, (dist - inner) / (outer - inner)), max(u_falloffPower, 0.01));
	vec2 q = p * u_noiseScale * 0.01;
	float z = u_time * u_noiseSpeed;
	float n1 = valueNoise(vec3(q, z));
	float n2 = valueNoise(vec3(q * 2.7 + 17.0, z * 1.3));
	float n3 = valueNoise(vec3(q * 6.3 - 9.0, z * 1.7));
	float n = (n1 + u_noiseDetail * (0.5 * n2 + 0.3 * n3)) / (1.0 + 0.8 * u_noiseDetail);
	float closed = (1.0 - u_presence) * (2.0 + u_noiseAmp);
	float m = lensT + u_noiseAmp * n + closed + grain * u_maskFeather * u_featherGrain;
	float litEdge = u_litUntil;
	float mutedEdge = max(litEdge, u_mutedUntil);
	float inLit = ring(m, litEdge);
	float inMuted = ring(m, mutedEdge);
	// The muted ring's holes: the fine octaves, dithered, under a level.
	float fine = 0.6 * n3 + 0.4 * n2 + 0.3 * grain * u_featherGrain;
	float kept = mix(step(mix(-0.7, 0.7, u_mutedHoles), fine), 1.0, inLit);
	float shown = mix(u_ghostAlpha, mix(u_mutedLevel, 1.0, inLit) * kept, inMuted);

	// The material through the rings, and past them the lamp still felt
	// through a dark sheet, so the field is never dead near the pointer.
	vec3 color = glass * shown + haze * u_ghostLight * (1.0 - inMuted);

	// Grain: darkens as much as it lifts, so the stipple reaches black;
	// heavier in the shadows, the feathers and the muted ring.
	float zone = clamp(4.0 * cover * (1.0 - cover) + sunk + thinning, 0.0, 1.0);
	float dirt = u_grainAlpha * (1.0 + 2.0 * zone + 1.5 * (1.0 - inLit));
	color *= max(0.0, 1.0 + 2.0 * grain * dirt);

	float alpha = clamp(max(cover * shown, max(color.r, max(color.g, color.b))), 0.0, 1.0);
	outColor = vec4(min(color, vec3(alpha)), alpha);
}
`;
