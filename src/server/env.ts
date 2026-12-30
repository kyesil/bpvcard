/** Sitenin dışarıdan görünen adresi. */
export const appUrl = () => (process.env.APP_URL ?? 'https://bpv.tr').replace(/\/$/, '')
