// #28 The order screens' backend lives in orders/ (schema, service, router); this file keeps the import path.
export { mockOrdersRouter } from './orders/router.js';
export * from './orders/schema.js';
export { sameDecimal } from './pricing.js';
