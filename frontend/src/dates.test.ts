// Run with `npm test`. The checks are written for Indian time, whatever the computer uses.
import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.TZ = 'Asia/Kolkata'

// Loaded after the time zone is set, because the formatters read it once.
const {
  addDays, dayKey, dayText, daysBetween, daysLeftText, fromDayInput, fromLocalInput, isWholeDay, minutesText,
  monthGrid, sizeText, toDayInput, toLocalInput, weekOf, whenText,
} = await import('./dates.ts')

test('the suite runs in Indian time', () => {
  assert.equal(new Date('2026-12-24T00:00:00Z').getHours(), 5)
})

test('a date typed in India is stored in UTC and comes back unchanged', () => {
  assert.equal(fromLocalInput('2026-12-24T09:15'), '2026-12-24T03:45:00.000Z')
  assert.equal(toLocalInput('2026-12-24T03:45:00Z'), '2026-12-24T09:15')
  // Early morning in India is still the previous day in UTC.
  assert.equal(fromLocalInput('2026-12-24T02:00'), '2026-12-23T20:30:00.000Z')
  assert.equal(toLocalInput('2026-12-23T20:30:00Z'), '2026-12-24T02:00')
  assert.equal(fromLocalInput(''), null)
  assert.equal(toLocalInput(null), '')
})

test('a day without a time means the end of that day', () => {
  const iso = fromDayInput('2027-02-06')!
  assert.ok(isWholeDay(iso))
  assert.equal(toDayInput(iso), '2027-02-06')
  assert.equal(whenText(iso, new Date('2027-02-05T12:00:00')), 'Tomorrow')
  assert.match(whenText(fromLocalInput('2027-02-06T09:30')!, new Date('2027-02-05T12:00:00')), /^Tomorrow, 9:30/)
})

test('month grids are whole weeks from Sunday', () => {
  const december = monthGrid(2026, 11)
  assert.equal(december.length, 35)
  assert.equal(dayKey(december[0]), '2026-11-29')
  assert.equal(dayKey(december.at(-1)!), '2027-01-02')
  assert.equal(monthGrid(2026, 1).length, 28) // February 2026 starts on a Sunday
  assert.equal(monthGrid(2026, 7).length, 42) // August 2026 starts on a Saturday
  assert.deepEqual(weekOf(new Date(2026, 11, 24)).map((date) => date.getDate()), [20, 21, 22, 23, 24, 25, 26])
})

test('days are counted by the calendar, not by hours', () => {
  const lateEvening = new Date(2026, 11, 23, 23, 50)
  const nextMorning = new Date(2026, 11, 24, 0, 10)
  assert.equal(daysBetween(lateEvening, nextMorning), 1)
  assert.equal(dayText(nextMorning, lateEvening), 'Tomorrow')
  assert.equal(dayKey(addDays(new Date(2026, 11, 31), 1)), '2027-01-01')
  assert.equal(daysLeftText(new Date(2026, 11, 20).toISOString(), lateEvening), '3 days ago')
  assert.equal(daysLeftText(new Date(2027, 1, 6).toISOString(), lateEvening), 'in 45 days')
})

test('lengths and sizes read naturally', () => {
  assert.deepEqual([25, 60, 95].map(minutesText), ['25 min', '1 h', '1 h 35 min'])
  assert.deepEqual([900, 2048, 5 * 1024 * 1024].map(sizeText), ['900 bytes', '2 KB', '5.0 MB'])
})
