const ngnFormatter = new Intl.NumberFormat('en-NG', {
	style: 'currency',
	currency: 'NGN',
	minimumFractionDigits: 0,
	maximumFractionDigits: 2
});

const compactFormatter = new Intl.NumberFormat('en-US', {
	notation: 'compact',
	maximumFractionDigits: 1
});

const numberFormatter = new Intl.NumberFormat('en-US');

export function formatNaira(value: number | string | null | undefined): string {
	const num = typeof value === 'string' ? Number(value) : value;
	if (num === null || num === undefined || Number.isNaN(num)) return '₦0';
	return ngnFormatter.format(num);
}

export function formatNumber(value: number | string | null | undefined): string {
	const num = typeof value === 'string' ? Number(value) : value;
	if (num === null || num === undefined || Number.isNaN(num)) return '0';
	return numberFormatter.format(num);
}

export function formatCompact(value: number | string | null | undefined): string {
	const num = typeof value === 'string' ? Number(value) : value;
	if (num === null || num === undefined || Number.isNaN(num)) return '0';
	return compactFormatter.format(num);
}

export function formatDate(value: string | Date | null | undefined): string {
	if (!value) return '—';
	const d = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(d.getTime())) return String(value);
	return d.toLocaleDateString('en-GB', {
		day: '2-digit',
		month: 'short',
		year: 'numeric'
	});
}

export function formatDateTime(value: string | Date | null | undefined): string {
	if (!value) return '—';
	const d = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(d.getTime())) return String(value);
	return d.toLocaleString('en-GB', {
		day: '2-digit',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	});
}

export function formatRelative(value: string | Date | null | undefined): string {
	if (!value) return '—';
	const d = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(d.getTime())) return '—';
	const diffSec = Math.round((d.getTime() - Date.now()) / 1000);
	const abs = Math.abs(diffSec);
	if (abs < 60) return 'just now';
	const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
	if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute');
	if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour');
	return rtf.format(Math.round(diffSec / 86400), 'day');
}
