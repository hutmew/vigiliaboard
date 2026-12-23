/** "41,870 files", "1 candidate" */
export const countLabel = (n: number, unit: string): string => `${n.toLocaleString('en-US')} ${n === 1 ? unit : `${unit}s`}`
