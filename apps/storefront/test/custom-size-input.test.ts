import { describe, expect, it } from 'vitest'
import { parseCustomSizeQuery } from '../src/lib/custom-size-input'

describe('parseCustomSizeQuery', () => {
  it('returns an empty form when nothing was submitted', () => {
    expect(parseCustomSizeQuery({})).toEqual({})
  })

  it('accepts whole centimetres', () => {
    expect(parseCustomSizeQuery({ width: '120', length: '180' })).toEqual({
      widthCm: 120,
      lengthCm: 180,
    })
  })

  it('requires both measurements', () => {
    for (const params of [{ width: '120' }, { length: '180' }, { width: '', length: '' }]) {
      const result = parseCustomSizeQuery(params)
      if (params.width === '' && params.length === '') {
        expect(result).toEqual({})
      } else {
        expect(result.error).toMatch(/both width and length/i)
      }
    }
  })

  it('rejects a width below the minimum', () => {
    expect(parseCustomSizeQuery({ width: '20', length: '180' }).error).toBe(
      'Width must be at least 40 cm.',
    )
  })

  it('rejects a length above the maximum', () => {
    expect(parseCustomSizeQuery({ width: '120', length: '900' }).error).toBe(
      'Length must be at most 183 cm.',
    )
  })

  it('rejects fractions of a centimetre', () => {
    expect(parseCustomSizeQuery({ width: '120.5', length: '180' }).error).toMatch(
      /whole centimetres/i,
    )
  })

  it('rejects text', () => {
    expect(parseCustomSizeQuery({ width: 'wide', length: '180' }).error).toMatch(/number/i)
  })

  it('uses the limits it is given, not a hidden default', () => {
    expect(
      parseCustomSizeQuery({ width: '20', length: '180' }, {
        minWidthCm: 10,
        maxWidthCm: 300,
        minLengthCm: 60,
        maxLengthCm: 600,
      }).widthCm,
    ).toBe(20)
  })

  it('takes the first value when a parameter is repeated', () => {
    expect(parseCustomSizeQuery({ width: ['120', '999'], length: ['180'] })).toEqual({
      widthCm: 120,
      lengthCm: 180,
    })
  })
})
