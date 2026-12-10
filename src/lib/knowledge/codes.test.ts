import { expect, test } from 'vitest'
import { extractErrorCodes } from './codes'

test('pulls SMTP, COM/OLE DB and Oracle codes but not versions or plain numbers', () => {
  const text = 'מאז השדרוג ל-25.1 מתקבלת שגיאה 535 5.7.3 בשליחה, ובדוח 80040e14. גם ORA-28000 ו-5.7.57. הזמנה 123456.'
  expect(extractErrorCodes(text)).toEqual(['535 5.7.3', '5.7.57', '80040e14', 'ORA-28000'])
})

test('no codes gives an empty list', () => {
  expect(extractErrorCodes('emails are not sent since Monday')).toEqual([])
})
