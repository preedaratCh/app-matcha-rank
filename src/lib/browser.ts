/**
 * True inside LINE (a LIFF app or LINE's own browser). Saving files with a download
 * link does not work there, and Google refuses sign-in from such embedded browsers.
 */
export const inLine = () => typeof navigator !== 'undefined' && /\b(Line\/|LIFF\b)/.test(navigator.userAgent);
