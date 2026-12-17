/* The WebGL2 side of glass: compiles the shader, keeps its uniform
   locations, sizes the backing store and draws one frame. No buffers:
   the fullscreen triangle comes from gl_VertexID, so an empty vertex
   array is all the state there is. Made again after a context loss. */

import { type Values } from '@juan/tweakit';

import { type CONTROLS } from './controls';
import { palette } from './palette';
import { DERIVED, FRAGMENT, SCALARS, VERTEX } from './shader';

type V = Values<typeof CONTROLS>;

/** The per-frame state the renderer reads besides the Tuner's values. */
export type Frame = {
	/** Seconds since the piece started. */
	time: number;
	/** Frame counter for the grain, wrapped. */
	frame: number;
	/** Smoothed pointer, CSS px from the canvas's top left. */
	pointer: { x: number; y: number };
	/** Lens openness, 0 closed to 1 open. */
	presence: number;
};

/** Highest device ratio drawn: past 2 the grain only costs. */
const MAX_RATIO = 2;

function compile(gl: WebGL2RenderingContext, type: GLenum, source: string) {
	const shader = gl.createShader(type);
	if (!shader) throw new Error('glass: no shader');
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
	const log = gl.getShaderInfoLog(shader);
	gl.deleteShader(shader);
	throw new Error(`glass: shader did not compile\n${log ?? ''}`);
}

function link(gl: WebGL2RenderingContext) {
	const program = gl.createProgram();
	const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
	const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
	gl.attachShader(program, vertex);
	gl.attachShader(program, fragment);
	gl.linkProgram(program);
	gl.deleteShader(vertex);
	gl.deleteShader(fragment);
	if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
	const log = gl.getProgramInfoLog(program);
	gl.deleteProgram(program);
	throw new Error(`glass: program did not link\n${log ?? ''}`);
}

export function createRenderer(
	gl: WebGL2RenderingContext,
	canvas: HTMLCanvasElement
) {
	const program = link(gl);
	const vao = gl.createVertexArray();
	const at = (name: string) => gl.getUniformLocation(program, `u_${name}`);
	const scalars = SCALARS.map(name => [name, at(name)] as const);
	const derived = Object.fromEntries(DERIVED.map(name => [name, at(name)]));

	/** Match the backing store to the box at the capped ratio. */
	const fit = () => {
		const ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
		const width = Math.round(canvas.offsetWidth * ratio);
		const height = Math.round(canvas.offsetHeight * ratio);
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		return { ratio, width, height };
	};

	const draw = (v: V, frame: Frame) => {
		const { ratio, width, height } = fit();
		const colours = palette(v);
		gl.viewport(0, 0, width, height);
		gl.useProgram(program);
		for (const [name, location] of scalars) gl.uniform1f(location, v[name]);
		gl.uniform2f(derived.resolution ?? null, width, height);
		gl.uniform1f(derived.ratio ?? null, ratio);
		gl.uniform1f(derived.time ?? null, frame.time);
		gl.uniform1f(derived.frame ?? null, frame.frame);
		gl.uniform2f(
			derived.pointer ?? null,
			frame.pointer.x * ratio,
			height - frame.pointer.y * ratio
		);
		gl.uniform1f(derived.presence ?? null, frame.presence);
		gl.uniform3f(derived.lamp ?? null, ...colours.lamp);
		gl.uniform3f(derived.cold ?? null, ...colours.cold);
		gl.bindVertexArray(vao);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};

	const dispose = () => {
		gl.deleteVertexArray(vao);
		gl.deleteProgram(program);
	};

	return { draw, dispose };
}
