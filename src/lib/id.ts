import { randomInt } from 'node:crypto'

const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

export const randomId = (length = 24) => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
