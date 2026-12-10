import type { StandardSchemaV1 } from '@standard-schema/spec';

export type Schema<Input = unknown, Output = Input> = StandardSchemaV1<Input, Output>;

type InferIn<S> = S extends StandardSchemaV1<infer I, unknown> ? I : never;
type InferOut<S> = S extends StandardSchemaV1<unknown, infer O> ? O : never;

function makeSchema<Input, Output>(
	validate: (
		value: unknown
	) => StandardSchemaV1.Result<Output> | Promise<StandardSchemaV1.Result<Output>>
): StandardSchemaV1<Input, Output> {
	return {
		'~standard': {
			version: 1,
			vendor: 'facity-admin',
			validate
		}
	};
}

export function vStr(opts?: {
	min?: number;
	max?: number;
	trim?: boolean;
	label?: string;
}): Schema<string, string> {
	const label = opts?.label ?? 'Value';
	const shouldTrim = opts?.trim ?? true;
	return makeSchema<string, string>((value) => {
		if (typeof value !== 'string') {
			return { issues: [{ message: `${label} must be text` }] };
		}
		const v = shouldTrim ? value.trim() : value;
		if (opts?.min !== undefined && v.length < opts.min) {
			return {
				issues: [
					{
						message:
							opts.min === 1
								? `${label} is required`
								: `${label} must be at least ${opts.min} characters`
					}
				]
			};
		}
		if (opts?.max !== undefined && v.length > opts.max) {
			return { issues: [{ message: `${label} must be at most ${opts.max} characters` }] };
		}
		return { value: v };
	});
}

export function vEmail(label = 'Email address'): Schema<string, string> {
	const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
	return makeSchema<string, string>((value) => {
		if (typeof value !== 'string') {
			return { issues: [{ message: `${label} is required` }] };
		}
		const v = value.trim();
		if (!v || !re.test(v)) {
			return { issues: [{ message: `Enter a valid ${label.toLowerCase()}` }] };
		}
		return { value: v };
	});
}

export function vNum(opts?: {
	min?: number;
	max?: number;
	integer?: boolean;
	label?: string;
}): Schema<number, number> {
	const label = opts?.label ?? 'Number';
	return makeSchema<number, number>((value) => {
		const n =
			typeof value === 'number'
				? value
				: typeof value === 'string' && value.trim() !== ''
					? Number(value)
					: NaN;
		if (!Number.isFinite(n)) {
			return { issues: [{ message: `${label} must be a valid number` }] };
		}
		if (opts?.integer && !Number.isInteger(n)) {
			return { issues: [{ message: `${label} must be a whole number` }] };
		}
		if (opts?.min !== undefined && n < opts.min) {
			return { issues: [{ message: `${label} must be at least ${opts.min}` }] };
		}
		if (opts?.max !== undefined && n > opts.max) {
			return { issues: [{ message: `${label} must be at most ${opts.max}` }] };
		}
		return { value: n };
	});
}

export function vBool(defaultValue = false): Schema<boolean | undefined, boolean> {
	return makeSchema<boolean | undefined, boolean>((value) => {
		if (value === undefined || value === null || value === '') {
			return { value: defaultValue };
		}
		if (typeof value === 'boolean') return { value };
		if (value === 'true' || value === 'on' || value === '1') return { value: true };
		if (value === 'false' || value === 'off' || value === '0') return { value: false };
		return { issues: [{ message: 'Invalid boolean value' }] };
	});
}

export function vEnum<const T extends readonly string[]>(
	values: T,
	label = 'Selection'
): Schema<T[number], T[number]> {
	return makeSchema<T[number], T[number]>((value) => {
		if (typeof value !== 'string' || !values.includes(value)) {
			return { issues: [{ message: `${label} must be one of: ${values.join(', ')}` }] };
		}
		return { value: value as T[number] };
	});
}

export function vOpt<S extends StandardSchemaV1>(
	schema: S
): Schema<InferIn<S> | undefined, InferOut<S> | undefined> {
	return makeSchema<InferIn<S> | undefined, InferOut<S> | undefined>(async (value) => {
		if (value === undefined || value === null || value === '') {
			return { value: undefined };
		}
		return (await schema['~standard'].validate(value)) as StandardSchemaV1.Result<
			InferOut<S> | undefined
		>;
	});
}

export function vArr<S extends StandardSchemaV1>(
	itemSchema: S
): Schema<InferIn<S>[], InferOut<S>[]> {
	return makeSchema<InferIn<S>[], InferOut<S>[]>(async (value) => {
		if (!Array.isArray(value)) {
			return { issues: [{ message: 'Expected an array' }] };
		}
		const out: InferOut<S>[] = [];
		const issues: StandardSchemaV1.Issue[] = [];
		for (let i = 0; i < value.length; i++) {
			const res = await itemSchema['~standard'].validate(value[i]);
			if (res.issues) {
				for (const iss of res.issues) {
					issues.push({ message: iss.message, path: [i, ...(iss.path ?? [])] });
				}
			} else {
				out.push(res.value as InferOut<S>);
			}
		}
		return issues.length > 0 ? { issues } : { value: out };
	});
}

type OptionalKeys<T> = {
	[K in keyof T]-?: undefined extends T[K] ? K : never;
}[keyof T];
type RequiredKeys<T> = Exclude<keyof T, OptionalKeys<T>>;
type MakeOptional<T> = {
	[K in RequiredKeys<T>]: T[K];
} & {
	[K in OptionalKeys<T>]?: T[K];
};
type Prettify<T> = { [K in keyof T]: T[K] } & {};

export function vObj<Shape extends Record<string, StandardSchemaV1>>(
	shape: Shape
): Schema<
	Prettify<MakeOptional<{ [K in keyof Shape]: InferIn<Shape[K]> }>>,
	Prettify<MakeOptional<{ [K in keyof Shape]: InferOut<Shape[K]> }>>
> {
	type Out = Prettify<MakeOptional<{ [K in keyof Shape]: InferOut<Shape[K]> }>>;
	type In = Prettify<MakeOptional<{ [K in keyof Shape]: InferIn<Shape[K]> }>>;
	return makeSchema<In, Out>(async (value) => {
		if (typeof value !== 'object' || value === null || Array.isArray(value)) {
			return { issues: [{ message: 'Expected an object' }] };
		}
		const record = value as Record<string, unknown>;
		const out = {} as Out;
		const issues: StandardSchemaV1.Issue[] = [];
		for (const [key, fieldSchema] of Object.entries(shape)) {
			const res = await fieldSchema['~standard'].validate(record[key]);
			if (res.issues) {
				for (const iss of res.issues) {
					issues.push({
						message: iss.message,
						path: [key, ...(iss.path ?? [])]
					});
				}
			} else {
				(out as Record<string, unknown>)[key] = res.value;
			}
		}
		return issues.length > 0 ? { issues } : { value: out };
	});
}

export const vAny = <T = unknown>(): Schema<T, T> =>
	makeSchema<T, T>((value) => ({ value: value as T }));
