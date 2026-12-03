export function isValidCipcRegistrationNumber(value: string, currentYear = new Date().getFullYear()): boolean {
	const match = /^(\d{4})\/\d{6}\/(\d{2})$/.exec(value);
	if (!match) return false;

	const year = Number(match[1]);
	const month = Number(match[2]);
	return year >= 1 && year < currentYear && month >= 1 && month <= 12;
}
