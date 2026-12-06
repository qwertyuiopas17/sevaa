import { verhoeffCheckDigit, withCheck } from './verhoeff'

// Every identifier here is synthetic. Aadhaar and VID values carry valid checksums so the detector is exercised realistically.
export const AADHAAR_A = withCheck('48217730519')
export const AADHAAR_B = withCheck('39572281604')
export const VID_A = withCheck('913422017745661')
export const AADHAAR_C = withCheck('63918402175')
export const AADHAAR_D = withCheck('57301948226')
export const PAN_A = 'AQBPM4821K'
export const PAN_B = 'BKRPS7314L'
const qPrefix = '26031904418'
export const QUERY_NO = qPrefix + ((verhoeffCheckDigit(qPrefix) + 3) % 10)

export const group4 = (d: string, sep = ' ') => d.replace(/(\d{4})(?=\d)/g, `$1${sep}`)
export const toBengali = (s: string) => s.replace(/\d/g, (d) => String.fromCharCode(0x09e6 + Number(d)))
export const toDevanagari = (s: string) => s.replace(/\d/g, (d) => String.fromCharCode(0x0966 + Number(d)))
