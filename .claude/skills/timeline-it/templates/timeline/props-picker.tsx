'use client';

/* ─────────────────────────────────────────────────────────────────────
   PropsPicker — a row's props as chips, edited live (props.ts applies).
   Original props show ticked: click → struck through (removed), again →
   back. Added props are sky chips with an inline "to" value (Enter or
   blur commits, Esc reverts); click the name to drop one. `+` opens an
   inline list of common props not animated yet, plus a custom field
   (`prop` or `prop: to`). Esc or `+` again closes it.
   ──────────────────────────────────────────────────────────────────── */

import { useRef, useState, type KeyboardEvent } from 'react';
import { Check, Plus } from 'lucide-react';
import { Badge } from '@/ui/badge';
import { cn } from '@/ui/utils';
import type { Bar } from './capture';
import { missingProps, propsFor, sameProp, type PropsEdit } from './props';

const CHIP = 'h-5 gap-1 px-1.5 font-mono text-[11px] font-normal';
const ADDED = 'border-sky-400/40 bg-sky-400/10 text-sky-300';
const CUSTOM_TO = '0';

export function PropsPicker({
	kind,
	original,
	value,
	onChange,
	canRemove = () => true,
	disabled = false,
}: {
	kind: Bar['kind'];
	original: string[];
	value: PropsEdit;
	onChange: (next: PropsEdit) => void;
	canRemove?: (prop: string) => boolean;
	disabled?: boolean;
}) {
	const [open, setOpen] = useState(false);
	const added = Object.entries(value.add);
	const present = [...original, ...Object.keys(value.add)];
	const readOnly = disabled || kind === 'track';

	const toggle = (prop: string) => {
		const removed = value.remove.includes(prop);
		onChange({
			...value,
			remove: removed
				? value.remove.filter(p => p !== prop)
				: [...value.remove, prop],
		});
	};
	const setTo = (prop: string, to: string) =>
		onChange({ ...value, add: { ...value.add, [prop]: to } });
	const drop = (prop: string) =>
		onChange({
			...value,
			add: Object.fromEntries(added.filter(([p]) => p !== prop)),
		});
	const add = (prop: string, to: string) => {
		setOpen(false);
		if (present.some(p => sameProp(p, prop))) return;
		setTo(prop, to);
	};

	if (readOnly && !present.length)
		return <span className='text-muted-foreground text-[11px]'>—</span>;
	return (
		<span className='flex min-w-0 flex-wrap items-center gap-1 text-[11px]'>
			{original.map(prop => (
				<OriginalChip
					key={prop}
					prop={prop}
					removed={value.remove.includes(prop)}
					locked={readOnly || !canRemove(prop)}
					onToggle={() => toggle(prop)}
				/>
			))}
			{added.map(([prop, to]) => (
				<AddedChip
					key={prop}
					prop={prop}
					to={to}
					readOnly={readOnly}
					onTo={next => setTo(prop, next)}
					onDrop={() => drop(prop)}
				/>
			))}
			{!readOnly && (
				<Badge
					asChild
					variant='outline'
					className={cn(
						CHIP,
						'text-muted-foreground hover:text-foreground cursor-pointer',
						open && 'bg-muted text-foreground'
					)}
				>
					<button
						type='button'
						aria-label='Add a prop'
						aria-expanded={open}
						title='Add a prop'
						onClick={() => setOpen(o => !o)}
					>
						<Plus />
					</button>
				</Badge>
			)}
			{open && !readOnly && (
				<AddList
					kind={kind}
					present={present}
					onPick={add}
					onClose={() => setOpen(false)}
				/>
			)}
		</span>
	);
}

/* ── chips ─────────────────────────────────────────────────────────── */

function OriginalChip({
	prop,
	removed,
	locked,
	onToggle,
}: {
	prop: string;
	removed: boolean;
	locked: boolean;
	onToggle: () => void;
}) {
	const title = locked
		? "Can't be removed live — edit it in code"
		: removed
			? `Put ${prop} back`
			: `Remove ${prop}`;
	return (
		<Badge
			asChild
			variant='outline'
			className={cn(
				CHIP,
				removed && 'text-muted-foreground line-through opacity-60',
				locked ? 'cursor-default' : 'hover:bg-muted cursor-pointer'
			)}
		>
			{/* aria-disabled, not disabled: the title still shows on hover. */}
			<button
				type='button'
				role='checkbox'
				aria-checked={!removed}
				aria-disabled={locked}
				title={title}
				onClick={() => !locked && onToggle()}
			>
				{!removed && <Check className='text-muted-foreground' />}
				{prop}
			</button>
		</Badge>
	);
}

function AddedChip({
	prop,
	to,
	readOnly,
	onTo,
	onDrop,
}: {
	prop: string;
	to: string;
	readOnly: boolean;
	onTo: (to: string) => void;
	onDrop: () => void;
}) {
	return (
		<Badge variant='outline' className={cn(CHIP, ADDED, 'pr-0.5')}>
			<button
				type='button'
				role='checkbox'
				aria-checked
				aria-disabled={readOnly}
				title={`Remove ${prop}`}
				onClick={() => !readOnly && onDrop()}
				className='flex cursor-pointer items-center gap-1'
			>
				<Check />
				{prop}
			</button>
			<span className='text-sky-300/60'>→</span>
			{/* Remounts on a committed value, so the draft starts from it. */}
			<ToInput
				key={to}
				value={to}
				label={`${prop} to`}
				readOnly={readOnly}
				onCommit={onTo}
			/>
		</Badge>
	);
}

/** Commits on Enter / blur, reverts on Esc; never per keystroke. */
function ToInput({
	value,
	label,
	readOnly,
	onCommit,
}: {
	value: string;
	label: string;
	readOnly: boolean;
	onCommit: (to: string) => void;
}) {
	const [draft, setDraft] = useState(value);
	const reverting = useRef(false);

	const commit = () => {
		const next = draft.trim();
		if (reverting.current || !next || next === value) {
			reverting.current = false;
			setDraft(value);
			return;
		}
		onCommit(next);
	};
	const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === 'Enter') e.currentTarget.blur();
		if (e.key !== 'Escape') return;
		e.stopPropagation();
		reverting.current = true;
		e.currentTarget.blur();
	};
	return (
		<input
			aria-label={label}
			value={draft}
			readOnly={readOnly}
			spellCheck={false}
			onChange={e => setDraft(e.target.value)}
			onKeyDown={handleKey}
			onBlur={commit}
			style={{ width: `${Math.max(draft.length, 1) + 1}ch` }}
			className='rounded-sm bg-transparent px-0.5 font-mono text-[11px] text-sky-300 outline-none focus:bg-sky-400/15'
		/>
	);
}

/* ── the add list ──────────────────────────────────────────────────── */

/** `opacity`, `opacity: 0.5` or `opacity 0.5` → [prop, to]. */
function parseCustom(text: string): [string, string] | null {
	const match = /^\s*([-\w]+)\s*(?:[:=\s]\s*(.+?))?\s*$/.exec(text);
	if (!match) return null;
	return [match[1], match[2] || CUSTOM_TO];
}

function AddList({
	kind,
	present,
	onPick,
	onClose,
}: {
	kind: Bar['kind'];
	present: string[];
	onPick: (prop: string, to: string) => void;
	onClose: () => void;
}) {
	const [custom, setCustom] = useState('');
	const options = missingProps(kind, present);

	const handleKey = (e: KeyboardEvent<HTMLElement>) => {
		if (e.key !== 'Escape') return;
		e.stopPropagation();
		onClose();
	};
	const handleCustom = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key !== 'Enter') return;
		const parsed = parseCustom(custom);
		if (parsed) onPick(...parsed);
	};
	return (
		<span
			onKeyDown={handleKey}
			className='bg-muted/30 border-border flex basis-full flex-wrap items-center gap-1 rounded-md border p-1'
		>
			{options.map(({ prop, to }) => (
				<button
					key={prop}
					type='button'
					title={`Add ${prop} → ${to}`}
					onClick={() => onPick(prop, to)}
					className='text-muted-foreground h-5 cursor-pointer rounded-sm px-1.5 font-mono text-[11px] hover:bg-sky-400/10 hover:text-sky-300'
				>
					{prop}
				</button>
			))}
			{!options.length && propsFor(kind).length > 0 && (
				<span className='text-muted-foreground px-1'>all common props in</span>
			)}
			<input
				autoFocus
				aria-label='Custom prop'
				placeholder='custom…'
				title='A prop name, or prop: to — Enter adds it'
				value={custom}
				spellCheck={false}
				onChange={e => setCustom(e.target.value)}
				onKeyDown={handleCustom}
				className='border-border placeholder:text-muted-foreground h-5 w-24 rounded-sm border bg-transparent px-1 font-mono text-[11px] outline-none focus:border-sky-400/50'
			/>
		</span>
	);
}
