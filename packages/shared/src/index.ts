/**
 * @tkm/shared — pure rules shared by the storefront, the backend and tests.
 *
 * Nothing here talks to a database or the network, so it is trivially testable
 * and safe to import on both the server and the client.
 */
export * from './money'
export * from './shipping'
export * from './custom-size'
export * from './claims'
export * from './color'
export * from './constants'

export * from './schemas/address'
export * from './schemas/cart'
export * from './schemas/upi'
export * from './schemas/quote'
export * from './schemas/review'
